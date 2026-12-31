import { getPortEnd } from "geometry/getPortEnd";
import type { LinkEnd } from "geometry/types";
import type { Diagram, DiagramNode, NodeType, PortRef } from "model/types";
import { getExisting } from "utils/getExisting";
import { createLayers } from "./createLayers";
import { createLinkView } from "./createLinkView";
import { createNodeView } from "./createNodeView";
import { createPortsView } from "./createPortsView";
import { createTextMeasurer } from "./createTextMeasurer";
import { createViewList } from "./createViewList";
import { showPortsOnHover } from "./showPortsOnHover";
import { toggleStateClass } from "./toggleStateClass";
import type { LinkItem, Renderer, RendererOptions } from "./types";

/**
 * Creates the internal renderer of a chart.
 *
 * @throws Error when the container is not attached to the document, where text cannot be measured.
 */
export function createRenderer({ container, nodeTypes, gridSize }: RendererOptions): Renderer {
  if (!container.isConnected) throw new Error("Container must be attached to the document");

  const layers = createLayers();
  const types = new Map(nodeTypes.map((type) => [type.id, type]));
  // kept after it is drawn, for the next drawing of the state classes
  let latest: Diagram | undefined;
  let pendingIds: ReadonlySet<string> = new Set();
  let frame: number | undefined;

  // appended first: the measurer reads at once whether it is shown
  container.append(layers.root);
  const measurer = createTextMeasurer(layers.root, layers.svg, () => {
    for (const view of [...nodes.views.values(), ...links.views.values()]) view.fitName();
  });
  const nodes = createViewList(layers.nodes, getNodeKey, (node: DiagramNode) =>
    createNodeView(node.id, getExisting(types, node.type), measurer),
  );
  const ports = createViewList(layers.ports, getNodeKey, (node: DiagramNode) =>
    createPortsView(node.id, getExisting(types, node.type)),
  );
  const links = createViewList(
    layers.links,
    ({ link }: LinkItem) => link.id,
    ({ link }: LinkItem) => createLinkView(link.id, gridSize, measurer),
  );
  showPortsOnHover(layers.svg, layers.ports);

  const cancelFrame = (): void => {
    if (frame !== undefined) cancelAnimationFrame(frame);
    frame = undefined;
  };

  const flush = (): void => {
    if (frame === undefined) return;

    cancelFrame();
    if (!latest) return;

    nodes.update(latest.nodes);
    ports.update(latest.nodes);
    links.update(getLinkItems(latest, types));
    // part of the drawing: an element may be drawn for the first time after `setPending`
    toggleStateClass(layers.nodes, "data-node-id", "fc-node--pending", pendingIds);
    toggleStateClass(layers.links, "data-link-id", "fc-link--pending", pendingIds);
  };

  const scheduleDrawing = (): void => {
    frame ??= requestAnimationFrame(flush);
  };

  const update = (diagram: Diagram): void => {
    latest = diagram;
    scheduleDrawing();
  };

  const setPending = (ids: readonly string[]): void => {
    pendingIds = new Set(ids);
    // without a diagram there is nothing to mark; a destroyed renderer has none
    if (latest) scheduleDrawing();
  };

  const destroy = (): void => {
    cancelFrame();
    latest = undefined;
    measurer.destroy();
    layers.root.remove();
  };

  return {
    root: layers.root,
    update,
    setPending,
    flush,
    destroy,
  };
}

/** A node that changes its type gets new elements. */
function getNodeKey({ id, type }: DiagramNode): string {
  return JSON.stringify([id, type]);
}

function getLinkItems({ nodes, links }: Diagram, types: ReadonlyMap<string, NodeType>): LinkItem[] {
  const nodesById = new Map(nodes.map((node) => [node.id, node]));

  return links.map((link) => ({
    link,
    source: getEnd(nodesById, types, link.source),
    target: getEnd(nodesById, types, link.target),
  }));
}

function getEnd(
  nodes: ReadonlyMap<string, DiagramNode>,
  types: ReadonlyMap<string, NodeType>,
  { nodeId, portId }: PortRef,
): LinkEnd {
  const { x, y, type } = getExisting(nodes, nodeId);
  const { width, height, shape } = getExisting(types, type);

  return getPortEnd({ x, y, width, height }, shape, portId);
}
