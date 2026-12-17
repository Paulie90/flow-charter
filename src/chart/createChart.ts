import type { Diagram } from "model/types";
import { createRenderer } from "renderer/createRenderer";
import { createEmitter } from "utils/createEmitter";
import { copyDiagram } from "./copyDiagram";
import { createChartState } from "./createChartState";
import type { Chart, ChartEvents, ChartOptions } from "./types";

/**
 * Creates a chart in `container`, which must be attached to the document (text is measured with `getBBox()`).
 * The initial diagram is drawn before the function returns.
 * @throws {DiagramValidationError} when `options.diagram` is invalid or uses an unknown node or edge type.
 */
export function createChart(container: HTMLElement, options: ChartOptions): Chart {
  const { nodeTypes, edgeTypes = {} } = options;
  // one copy for the renderer and the state, so a caller mutating its object before the next frame changes neither
  const diagram: Diagram = copyDiagram(options.diagram ?? { version: 1, nodes: [], edges: [] });
  const renderer = createRenderer({ nodeTypes, edgeTypes });
  const emitter = createEmitter<ChartEvents>();
  let destroyed = false;

  renderer.mount(container);

  try {
    renderer.update(diagram);
  } catch (error) {
    // no half-created chart left in the container
    renderer.destroy();
    throw error;
  }

  renderer.flush();

  const state = createChartState(diagram);

  const assertAlive = (): void => {
    if (destroyed) throw new Error("Chart is destroyed");
  };

  const update = (next: Diagram): void => {
    assertAlive();

    const copy = copyDiagram(next);

    // throws before the state changes
    renderer.update(copy);
    state.replace(copy);
  };

  const on: Chart["on"] = (type, listener) => {
    assertAlive();

    return emitter.on(type, listener);
  };

  const destroy = (): void => {
    renderer.destroy();
    emitter.clear();
    destroyed = true;
  };

  return {
    update,
    getDiagram: state.get,
    toJSON: state.get,
    on,
    destroy,
  };
}
