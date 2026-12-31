import { getPortEnd } from "geometry/getPortEnd";
import type { LinkEnd } from "geometry/types";
import type { Diagram, DiagramNode, NodeType, PortRef } from "model/types";
import { createLayers } from "./createLayers";
import { createLinkView } from "./createLinkView";
import { createNodeView } from "./createNodeView";
import { createPortsView } from "./createPortsView";
import { createTextMeasurer } from "./createTextMeasurer";
import { showPortsOnHover } from "./showPortsOnHover";
import { syncViews } from "./syncViews";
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
  let pending: Diagram | undefined;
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
    cancelFrame();
    if (!pending) return;

    drawDiagram(scene, pending);
    pending = undefined;
  };

  const update = (diagram: Diagram): void => {
    pending = diagram;
    frame ??= requestAnimationFrame(flush);
  };

  const destroy = (): void => {
    cancelFrame();
    pending = undefined;
    measurer.destroy();
    layers.root.remove();
  };

  return {
    update,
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

/** For references that validation has checked. */
function getExisting<Value>(map: ReadonlyMap<string, Value>, id: string): Value {
  const value = map.get(id);
  if (value === undefined) throw new Error(`Unknown id ${JSON.stringify(id)}`);

  return value;
}
