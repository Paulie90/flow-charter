import { collectDiagramIssues } from "model/collectDiagramIssues";
import { copyDiagram } from "model/copyDiagram";
import { copyLink } from "model/copyLink";
import { copyNode } from "model/copyNode";
import type { Diagram, DiagramLink, DiagramNode, NodeType, Point, PortRef } from "model/types";
import { createId } from "utils/createId";
import { replaceById } from "utils/replaceById";
import { assertAlive } from "./assertAlive";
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
  NodeUpdate,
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
 * in this order: checks, payload, cancelled gesture, new state, drawing, events, result.
 */
export function createDataMethods(context: ChartContext): DataMethods {
  const { rules, emitter, gestures } = context;
  const queue = createQueue();
  const change = <Result>(task: () => Result): Promise<Result> =>
    queue.add(() => {
      assertAlive(context.destroyed);

      return task();
    });

  const createNode = async (node: NewNode): Promise<DiagramNode> => {
    const input = copyNode(node);

    return change(() => {
      const { nodes } = context.diagram;
      const requested: DiagramNode = { ...input, id: input.id ?? createId() };
      checkDiagram({ ...context.diagram, nodes: [...nodes, requested] }, rules.nodeTypes);

      const created = placeNode(requested, nodes, rules);
      const payload: NodeChange = { node: copyNode(created), source: "api" };

      commit(context, { ...context.diagram, nodes: [...nodes, created] });
      emitter.emit("node:add", payload);

      return copyNode(created);
    });
  };

  const removeNode = async (id: string): Promise<void> =>
    change(() => {
      const { nodes, links } = context.diagram;
      const node = getById(nodes, "node", id);
      const attached = links.filter(({ source, target }) => source.nodeId === id || target.nodeId === id);
      const linkPayloads = attached.map((link): LinkChange => ({ link: copyLink(link), source: "api" }));
      const payload: NodeChange = { node: copyNode(node), source: "api" };
      const ids = [id, ...attached.map((link) => link.id)];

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

      return updateNode(context, "node:drop", moved, previous);
    });
  };

  const renameNode = async (id: string, name: string): Promise<DiagramNode> =>
    change(() => {
      const previous = getById(context.diagram.nodes, "node", id);
      if ((previous.name ?? "") === name) return copyNode(previous);

      return updateNode(context, "node:rename", { ...previous, name }, previous);
    });

  const createLink = async (link: NewLink): Promise<DiagramLink> => {
    const input = copyLink(link);

    return change(() => {
      const created: DiagramLink = { ...input, id: input.id ?? createId() };
      const links = [...context.diagram.links, created];
      checkDiagram({ ...context.diagram, links }, rules.nodeTypes);

      const payload: LinkChange = { link: copyLink(created), source: "api" };

      commit(context, { ...context.diagram, links });
      emitter.emit("link:add", payload);

      return copyLink(created);
    });
  };

  const removeLink = async (id: string): Promise<void> =>
    change(() => {
      const { links } = context.diagram;
      const link = getById(links, "link", id);
      const payload: LinkChange = { link: copyLink(link), source: "api" };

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

      return updateLink(context, "link:reconnect", link, previous);
    });
  };

  const renameLink = async (id: string, name: string): Promise<DiagramLink> =>
    change(() => {
      const previous = getById(context.diagram.links, "link", id);
      if ((previous.name ?? "") === name) return copyLink(previous);

      return updateLink(context, "link:rename", { ...previous, name }, previous);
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
  context.diagram = diagram;
  context.renderer.update(diagram);
}

function updateNode(
  context: ChartContext,
  event: "node:drop" | "node:rename",
  node: DiagramNode,
  previous: DiagramNode,
): DiagramNode {
  const payload: NodeUpdate = { node: copyNode(node), previous: copyNode(previous), source: "api" };

  if (event === "node:drop") context.gestures.cancelFor([node.id]);
  commit(context, { ...context.diagram, nodes: replaceById(context.diagram.nodes, node) });
  context.emitter.emit(event, payload);

  return copyNode(node);
}

function updateLink(
  context: ChartContext,
  event: "link:reconnect" | "link:rename",
  link: DiagramLink,
  previous: DiagramLink,
): DiagramLink {
  const payload: LinkUpdate = { link: copyLink(link), previous: copyLink(previous), source: "api" };

  commit(context, { ...context.diagram, links: replaceById(context.diagram.links, link) });
  context.emitter.emit(event, payload);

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
