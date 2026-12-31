import { getPortEnd } from "geometry/getPortEnd";
import type { LinkEnd } from "geometry/types";
import type { Diagram, DiagramNode, NodeType, PortRef } from "model/types";
import { getExisting } from "utils/getExisting";
import { createLayers } from "./createLayers";
import { createLinkView } from "./createLinkView";
import { createNodeView } from "./createNodeView";
import { createPortsView } from "./createPortsView";
import { createTextMeasurer } from "./createTextMeasurer";
import { showPortsOnHover } from "./showPortsOnHover";
import { syncViews } from "./syncViews";
import { toggleStateClass } from "./toggleStateClass";
import type { Layers, LinkItem, NamedView, Renderer, RendererOptions, TextMeasurer, View } from "./types";

/** What one renderer draws with; the views are keyed as `drawDiagram` keys them. */
interface Scene {
  layers: Layers;
  types: ReadonlyMap<string, NodeType>;
  gridSize: number;
  measurer: TextMeasurer;
  nodeViews: Map<string, NamedView<DiagramNode>>;
  portViews: Map<string, View<DiagramNode>>;
  linkViews: Map<string, NamedView<LinkItem>>;
}

/**
 * Creates the internal renderer of a chart. `createMeasurer` is replaced only in tests without layout.
 *
 * @throws Error when the container is not attached to the document, where text cannot be measured.
 */
export function createRenderer(
  { container, nodeTypes, gridSize }: RendererOptions,
  createMeasurer: typeof createTextMeasurer = createTextMeasurer,
): Renderer {
  if (!container.isConnected) throw new Error("Container must be attached to the document");

  const layers = createLayers();
  const nodeViews: Scene["nodeViews"] = new Map();
  const portViews: Scene["portViews"] = new Map();
  const linkViews: Scene["linkViews"] = new Map();
  // kept after it is drawn, for the next drawing of the state classes
  let latest: Diagram | undefined;
  let pendingIds: ReadonlySet<string> = new Set();
  let frame: number | undefined;

  // appended first: the measurer reads at once whether it is shown
  container.append(layers.root);
  const measurer = createMeasurer(layers.root, layers.svg, () => {
    for (const view of [...nodeViews.values(), ...linkViews.values()]) view.fitName();
  });
  const scene: Scene = {
    layers,
    types: new Map(nodeTypes.map((type) => [type.id, type])),
    gridSize,
    measurer,
    nodeViews,
    portViews,
    linkViews,
  };
  showPortsOnHover(layers.svg, layers.ports);

  const cancelFrame = (): void => {
    if (frame !== undefined) cancelAnimationFrame(frame);
    frame = undefined;
  };

  const flush = (): void => {
    if (frame === undefined) return;

    cancelFrame();
    if (!latest) return;

    drawDiagram(scene, latest);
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

function drawDiagram(
  { layers, types, gridSize, measurer, nodeViews, portViews, linkViews }: Scene,
  { nodes, links }: Diagram,
): void {
  const nodesById = new Map(nodes.map((node) => [node.id, node]));

  syncViews(layers.nodes, nodeViews, nodes, getNodeKey, (node) =>
    createNodeView(node.id, getExisting(types, node.type), measurer),
  );
  syncViews(layers.ports, portViews, nodes, getNodeKey, (node) =>
    createPortsView(node.id, getExisting(types, node.type)),
  );
  syncViews(
    layers.links,
    linkViews,
    links.map((link) => ({
      link,
      source: getEnd(nodesById, types, link.source),
      target: getEnd(nodesById, types, link.target),
    })),
    ({ link }) => link.id,
    ({ link }) => createLinkView(link.id, gridSize, measurer),
  );
}

/** A node that changes its type gets new elements. */
function getNodeKey({ id, type }: DiagramNode): string {
  return JSON.stringify([id, type]);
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
