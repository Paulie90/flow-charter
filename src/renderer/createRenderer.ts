import { validateDiagram } from "model/collectIssues";
import { DiagramValidationError } from "model/DiagramValidationError";
import type { Diagram, DiagramNode, DiagramValidationIssue } from "model/types";
import { createSvgElement } from "utils/createSvgElement";
import { setTranslate } from "utils/setTranslate";
import type { Renderer, RendererOptions } from "./types";

interface NodeEntry {
  element: SVGGElement;
  node: DiagramNode;
}

interface Mounted {
  svg: SVGSVGElement;
  nodesGroup: SVGGElement;
}

/**
 * Creates the internal renderer: `update` validates synchronously and writes the DOM in the next animation frame,
 * several updates in one frame coalesce to the last diagram. No globals: every instance keeps its own state.
 */
export function createRenderer(options: RendererOptions): Renderer {
  const entries = new Map<string, NodeEntry>();
  let mounted: Mounted | undefined;
  let pending: Diagram | undefined;
  let frame: number | undefined;
  let destroyed = false;

  const mount = (container: Element): void => {
    if (destroyed) throw new Error("Renderer is destroyed");
    if (mounted) throw new Error("Renderer is already mounted");
    // getBBox (text measurement) returns 0 × 0 outside the document
    if (!container.isConnected) throw new Error("Container must be attached to the document");

    const svg = createSvgElement("svg", { class: "fc-chart" });
    const nodesGroup = createSvgElement("g", { class: "fc-chart__nodes" });

    svg.append(nodesGroup);
    container.append(svg);
    mounted = { svg, nodesGroup };
  };

  const update = (diagram: Diagram): void => {
    if (destroyed) throw new Error("Renderer is destroyed");
    if (!mounted) throw new Error("Renderer is not mounted");

    validateDiagram(diagram);
    checkNodeTypes(diagram, options.nodeTypes);

    pending = diagram;
    frame ??= requestAnimationFrame(flush);
  };

  /** Writes the pending diagram now instead of in the next frame. */
  const flush = (): void => {
    cancelFrame();

    const diagram = pending;
    pending = undefined;
    if (!diagram || !mounted) return;

    write(mounted.nodesGroup, entries, options, diagram);
  };

  const destroy = (): void => {
    if (destroyed) return;

    cancelFrame();
    mounted?.svg.remove();
    mounted = undefined;
    pending = undefined;
    entries.clear();
    destroyed = true;
  };

  // nested: it resets the instance's `frame`
  const cancelFrame = (): void => {
    if (frame !== undefined) cancelAnimationFrame(frame);
    frame = undefined;
  };

  return {
    mount,
    update,
    flush,
    destroy,
  };
}

function write(
  nodesGroup: SVGGElement,
  entries: Map<string, NodeEntry>,
  options: RendererOptions,
  { nodes }: Diagram,
): void {
  const ids = new Set(nodes.map((node) => node.id));

  for (const [id, { element }] of entries) {
    if (ids.has(id)) continue;

    element.remove();
    entries.delete(id);
  }

  let previous: Element | null = null;

  for (const node of nodes) {
    const entry = entries.get(node.id);
    const element = entry ? updateNode(entry, options, node) : createNode(entries, options, node);

    // DOM order follows `nodes` (z-order); move only elements out of place
    const expected: Element | null = previous ? previous.nextElementSibling : nodesGroup.firstElementChild;
    if (expected !== element) nodesGroup.insertBefore(element, expected);

    previous = element;
  }
}

function createNode(entries: Map<string, NodeEntry>, options: RendererOptions, node: DiagramNode): SVGGElement {
  const element = createSvgElement("g", { "data-node-id": node.id });

  renderNode(element, options, node);
  setTranslate(element, node);
  entries.set(node.id, { element, node: { ...node } });

  return element;
}

function updateNode(entry: NodeEntry, options: RendererOptions, node: DiagramNode): SVGGElement {
  const { element, node: previous } = entry;

  if (isContentChanged(previous, node)) renderNode(element, options, node);
  if (previous.x !== node.x || previous.y !== node.y) setTranslate(element, node);

  // a copy, so a node mutated in place by the caller still differs from the stored one
  entry.node = { ...node };

  return element;
}

function renderNode(element: SVGGElement, { nodeTypes, context }: RendererOptions, node: DiagramNode): void {
  const nodeType = nodeTypes[node.type];
  // checked in update
  if (!nodeType) throw new Error(`Unknown node type ${JSON.stringify(node.type)}`);

  element.setAttribute("class", `fc-node fc-node--${node.type}`);
  element.replaceChildren(nodeType.render(node, context));
}

function checkNodeTypes({ nodes }: Diagram, nodeTypes: RendererOptions["nodeTypes"]): void {
  const issues: DiagramValidationIssue[] = [];

  nodes.forEach(({ id, type }, index) => {
    if (Object.hasOwn(nodeTypes, type)) return;

    issues.push({
      path: `nodes[${index}].type`,
      id,
      message: `nodes[${index}] (id ${JSON.stringify(id)}): unknown node type ${JSON.stringify(type)}`,
    });
  });

  if (issues.length > 0) throw new DiagramValidationError(issues);
}

function isContentChanged(previous: DiagramNode, node: DiagramNode): boolean {
  return (
    previous.type !== node.type ||
    previous.label !== node.label ||
    previous.width !== node.width ||
    previous.height !== node.height ||
    previous.data !== node.data
  );
}
