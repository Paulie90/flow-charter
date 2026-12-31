import { collectDiagramIssues } from "./collectDiagramIssues";
import { collectNodeTypeIssues } from "./collectNodeTypeIssues";
import { DiagramValidationError } from "./DiagramValidationError";
import type { Diagram, DiagramRules, Viewport } from "./types";

const DEFAULT_VIEWPORT: Viewport = {
  pan: { x: 0, y: 0 },
  zoom: 1,
};

/**
 * Checks the node types and the diagram, then returns the diagram with a viewport, the default one when it has none, and
 * its `zoom` clamped to the zoom limits. The input is not changed; nodes and links are kept by reference.
 * @throws {DiagramValidationError} listing every problem found.
 */
export function normalizeDiagram(diagram: Diagram, rules: DiagramRules): Diagram {
  const { nodeTypes, gridSize, minZoom, maxZoom } = rules;
  const issues = [...collectNodeTypeIssues(nodeTypes, gridSize), ...collectDiagramIssues(diagram, nodeTypes)];
  if (issues.length) throw new DiagramValidationError(issues);

  const { pan, zoom } = diagram.viewport ?? DEFAULT_VIEWPORT;

  return { ...diagram, viewport: { pan: { ...pan }, zoom: Math.min(Math.max(zoom, minZoom), maxZoom) } };
}
