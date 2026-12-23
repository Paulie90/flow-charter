import { collectDiagramIssues } from "./collectDiagramIssues";
import { collectNodeTypeIssues } from "./collectNodeTypeIssues";
import { DiagramValidationError } from "./DiagramValidationError";
import type { Diagram, DiagramRules } from "./types";

/**
 * Checks the node types and the diagram, then returns the diagram with `viewport.zoom` clamped to the zoom limits.
 * The input is not changed; nodes and links are kept by reference.
 * @throws {DiagramValidationError} listing every problem found.
 */
export function normalizeDiagram(diagram: Diagram, rules: DiagramRules): Diagram {
  const { nodeTypes, gridSize, minZoom, maxZoom } = rules;
  const issues = [...collectNodeTypeIssues(nodeTypes, gridSize), ...collectDiagramIssues(diagram, nodeTypes)];
  if (issues.length) throw new DiagramValidationError(issues);

  const { viewport } = diagram;
  if (!viewport) return diagram;

  return { ...diagram, viewport: { ...viewport, zoom: Math.min(Math.max(viewport.zoom, minZoom), maxZoom) } };
}
