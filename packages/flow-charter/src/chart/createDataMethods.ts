import { collectDiagramIssues } from "model/collectDiagramIssues";
import { copyDiagram } from "model/copyDiagram";
import { copyLink } from "model/copyLink";
import { copyNode } from "model/copyNode";
import type { Diagram, DiagramLink, DiagramNode, NodeType, Point, PortRef } from "model/types";
import { createId } from "utils/createId";
import { replaceById } from "utils/replaceById";
import { confirmChange } from "./confirmChange";
import { createQueue } from "./createQueue";
import { emitSelection } from "./emitSelection";
import { findSelection } from "./findSelection";
import { placeNode } from "./placeNode";
import { prepareDiagram } from "./prepareDiagram";
import type {
  Chart,
  ChartContext,
  ChartEvents,
  LinkChange,
  LinkUpdate,
  NewLink,
  NewNode,
  NodeChange,
  NodeRemoval,
  NodeUpdate,
  VetoAction,
  VetoCallback,
} from "./types";

type DataMethods = Pick<
  Chart,
  | "createNode"
  | "removeNode"
  | "moveNode"
  | "renameNode"
  | "createLink"
  | "removeLink"
  | "reconnectLink"
  | "renameLink"
  | "load"
>;

/**
 * Returns the methods that change the data. They copy their arguments at once and then run in one queue. A change goes
 * in this order: checks, payload, veto, cancelled gesture, new state, drawing, events, result. The callback and the
 * event get copies of their own.
 */
export function createDataMethods(context: ChartContext): DataMethods {
  const { rules, emitter, gestures, options } = context;
  const queue = createQueue();
  const change = <Result>(task: () => Result | Promise<Result>): Promise<Result> =>
    queue.add(() => {
      context.signal.throwIfAborted();

      return task();
    });

  const createNode = async (node: NewNode): Promise<DiagramNode> => {
    const input = copyNode(node);

    return change(async () => {
      const { nodes } = context.diagram;
      const requested: DiagramNode = { ...input, id: input.id ?? createId() };
      checkDiagram({ ...context.diagram, nodes: [...nodes, requested] }, rules.nodeTypes);

      const created = placeNode(requested, nodes, rules);
      const createPayload = (): NodeChange => ({ node: copyNode(created), source: "api" });

      await confirmChange(context, options.beforeNodeAdd, createPayload(), {
        action: "createNode",
        id: created.id,
        pendingIds: [],
      });
      commit(context, { ...context.diagram, nodes: [...nodes, created] });
      emitter.emit("node:add", createPayload());

      return copyNode(created);
    });
  };

  const removeNode = async (id: string): Promise<void> =>
    change(async () => {
      const { nodes, links } = context.diagram;
      const node = getById(nodes, "node", id);
      const attached = links.filter(({ source, target }) => source.nodeId === id || target.nodeId === id);
      const linkPayloads = attached.map((link): LinkChange => ({ link: copyLink(link), source: "api" }));
      const payload: NodeChange = { node: copyNode(node), source: "api" };
      const removal: NodeRemoval = { node: copyNode(node), links: attached.map(copyLink), source: "api" };
      const ids = [id, ...attached.map((link) => link.id)];

      await confirmChange(context, options.beforeNodeRemove, removal, { action: "removeNode", id, pendingIds: ids });
      gestures.cancelFor(ids);
      const isDeselected = deselect(context, ids);
      commit(context, {
        ...context.diagram,
        nodes: nodes.filter((other) => other !== node),
        links: links.filter((link) => !attached.includes(link)),
      });

      for (const linkPayload of linkPayloads) emitter.emit("link:remove", linkPayload);
      emitter.emit("node:remove", payload);
      if (isDeselected) emitSelection(context);
    });

  const moveNode = async (id: string, position: Point): Promise<DiagramNode> => {
    // only these two: a whole node also passes as a position
    const { x, y } = position;

    return change(() => {
      const { nodes } = context.diagram;
      const previous = getById(nodes, "node", id);
      const requested = { ...previous, x, y };
      checkDiagram({ ...context.diagram, nodes: replaceById(nodes, requested) }, rules.nodeTypes);

      const moved = placeNode(requested, nodes, rules);
      if (moved.x === previous.x && moved.y === previous.y) return copyNode(previous);

      const update = { action: "moveNode", event: "node:drop", callback: options.beforeNodeMove } as const;

      return updateNode(context, update, moved, previous);
    });
  };

  const renameNode = async (id: string, name: string): Promise<DiagramNode> =>
    change(() => {
      const previous = getById(context.diagram.nodes, "node", id);
      if ((previous.name ?? "") === name) return copyNode(previous);

      const update = { action: "renameNode", event: "node:rename", callback: options.beforeNodeRename } as const;

      return updateNode(context, update, { ...previous, name }, previous);
    });

  const createLink = async (link: NewLink): Promise<DiagramLink> => {
    const input = copyLink(link);

    return change(async () => {
      const created: DiagramLink = { ...input, id: input.id ?? createId() };
      const links = [...context.diagram.links, created];
      checkDiagram({ ...context.diagram, links }, rules.nodeTypes);

      const createPayload = (): LinkChange => ({ link: copyLink(created), source: "api" });

      await confirmChange(context, options.beforeLinkAdd, createPayload(), {
        action: "createLink",
        id: created.id,
        pendingIds: [],
      });
      commit(context, { ...context.diagram, links });
      emitter.emit("link:add", createPayload());

      return copyLink(created);
    });
  };

  const removeLink = async (id: string): Promise<void> =>
    change(async () => {
      const { links } = context.diagram;
      const link = getById(links, "link", id);
      const payload: LinkChange = { link: copyLink(link), source: "api" };
      const removal: LinkChange = { link: copyLink(link), source: "api" };

      await confirmChange(context, options.beforeLinkRemove, removal, { action: "removeLink", id, pendingIds: [id] });
      gestures.cancelFor([id]);
      const isDeselected = deselect(context, [id]);
      commit(context, { ...context.diagram, links: links.filter((other) => other !== link) });

      emitter.emit("link:remove", payload);
      if (isDeselected) emitSelection(context);
    });

  const reconnectLink = async (
    id: string,
    ends: Partial<Pick<DiagramLink, "source" | "target">>,
  ): Promise<DiagramLink> => {
    const source = ends.source && { ...ends.source };
    const target = ends.target && { ...ends.target };

    return change(() => {
      const { links } = context.diagram;
      const previous = getById(links, "link", id);
      const link = { ...previous, source: source ?? previous.source, target: target ?? previous.target };
      if (isSamePort(link.source, previous.source) && isSamePort(link.target, previous.target)) {
        return copyLink(previous);
      }

      checkDiagram({ ...context.diagram, links: replaceById(links, link) }, rules.nodeTypes);

      const update = {
        action: "reconnectLink",
        event: "link:reconnect",
        callback: options.beforeLinkReconnect,
      } as const;

      return updateLink(context, update, link, previous);
    });
  };

  const renameLink = async (id: string, name: string): Promise<DiagramLink> =>
    change(() => {
      const previous = getById(context.diagram.links, "link", id);
      if ((previous.name ?? "") === name) return copyLink(previous);

      const update = { action: "renameLink", event: "link:rename", callback: options.beforeLinkRename } as const;

      return updateLink(context, update, { ...previous, name }, previous);
    });

  const load = async (diagram: Diagram): Promise<void> => {
    const input = copyDiagram(diagram);

    return change(() => {
      const next = prepareDiagram(input, rules);
      const payload: ChartEvents["diagram:load"] = {
        diagram: copyDiagram(next),
        previous: copyDiagram(context.diagram),
        source: "api",
      };

      gestures.cancel();
      const { selection } = context;
      // the selection stays when the new diagram has an element of the same id and kind
      const isDeselected = selection !== null && findSelection(next, selection.id)?.kind !== selection.kind;
      if (isDeselected) context.selection = null;
      commit(context, next);

      emitter.emit("diagram:load", payload);
      if (isDeselected) emitSelection(context);
    });
  };

  return {
    createNode,
    removeNode,
    moveNode,
    renameNode,
    createLink,
    removeLink,
    reconnectLink,
    renameLink,
    load,
  };
}

/** Saves the new diagram and draws it; before the events, because a listener may destroy the chart. */
function commit(context: ChartContext, diagram: Diagram): void {
  // `destroy()` may come between the answer of the veto and here
  context.signal.throwIfAborted();
  context.diagram = diagram;
  context.renderer.update(diagram);
}

/** What differs between the changes of one existing element. */
interface Update<Event extends keyof ChartEvents> {
  action: VetoAction;
  event: Event;
  callback: VetoCallback<ChartEvents[Event]> | undefined;
}

async function updateNode(
  context: ChartContext,
  { action, event, callback }: Update<"node:drop" | "node:rename">,
  node: DiagramNode,
  previous: DiagramNode,
): Promise<DiagramNode> {
  const createPayload = (): NodeUpdate => ({ node: copyNode(node), previous: copyNode(previous), source: "api" });

  await confirmChange(context, callback, createPayload(), { action, id: node.id, pendingIds: [node.id] });
  if (event === "node:drop") context.gestures.cancelFor([node.id]);
  commit(context, { ...context.diagram, nodes: replaceById(context.diagram.nodes, node) });
  context.emitter.emit(event, createPayload());

  return copyNode(node);
}

async function updateLink(
  context: ChartContext,
  { action, event, callback }: Update<"link:reconnect" | "link:rename">,
  link: DiagramLink,
  previous: DiagramLink,
): Promise<DiagramLink> {
  const createPayload = (): LinkUpdate => ({ link: copyLink(link), previous: copyLink(previous), source: "api" });

  await confirmChange(context, callback, createPayload(), { action, id: link.id, pendingIds: [link.id] });
  commit(context, { ...context.diagram, links: replaceById(context.diagram.links, link) });
  context.emitter.emit(event, createPayload());

  return copyLink(link);
}

/** Throws the problems of the diagram as it would be after a change; the diagram before it has none. */
function checkDiagram(diagram: Diagram, nodeTypes: readonly NodeType[]): void {
  const issues = collectDiagramIssues(diagram, nodeTypes);
  if (issues.length) throw new Error(issues.map(({ message }) => message).join("\n"));
}

function getById<Item extends { id: string }>(items: readonly Item[], kind: "node" | "link", id: string): Item {
  const item = items.find((candidate) => candidate.id === id);
  if (!item) throw new Error(`Unknown ${kind} ${JSON.stringify(id)}`);

  return item;
}

/** Clears the selection when it is one of the ids; returns whether it was. */
function deselect(context: ChartContext, ids: readonly string[]): boolean {
  if (!context.selection || !ids.includes(context.selection.id)) return false;

  context.selection = null;

  return true;
}

function isSamePort(first: PortRef, second: PortRef): boolean {
  return first.nodeId === second.nodeId && first.portId === second.portId;
}
