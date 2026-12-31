import { copyDiagram } from "model/copyDiagram";
import { normalizeDiagram } from "model/normalizeDiagram";
import type { Diagram, DiagramRules, Viewport } from "model/types";

const DEFAULT_VIEWPORT: Viewport = {
  pan: { x: 0, y: 0 },
  zoom: 1,
};

/**
 * Returns the diagram a chart can keep: a validated copy with a viewport inside the zoom limits.
 *
 * @throws {DiagramValidationError} listing every problem found.
 */
export function prepareDiagram(diagram: Diagram, rules: DiagramRules): Diagram {
  return normalizeDiagram(copyDiagram({ ...diagram, viewport: diagram.viewport ?? DEFAULT_VIEWPORT }), rules);
}
