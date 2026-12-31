import { copyDiagram } from "model/copyDiagram";
import type { Diagram, DiagramRules } from "model/types";
import { createRenderer } from "renderer/createRenderer";
import { createEmitter } from "utils/createEmitter";
import { assertAlive } from "./assertAlive";
import { createDataMethods } from "./createDataMethods";
import { createGestureSlot } from "./createGestureSlot";
import { emitSelection } from "./emitSelection";
import { findSelection } from "./findSelection";
import { prepareDiagram } from "./prepareDiagram";
import type { Chart, ChartContext, ChartEvents, ChartOptions, Selection } from "./types";

const DEFAULT_GRID_SIZE = 20;
const DEFAULT_MIN_ZOOM = 0.25;
const DEFAULT_MAX_ZOOM = 4;
const EMPTY_DIAGRAM: Diagram = {
  version: 1,
  nodes: [],
  links: [],
};

/**
 * Creates a chart in the container and draws the diagram at once.
 *
 * @throws {DiagramValidationError} listing every problem of the node types and the diagram.
 * @throws Error when the container is not attached to the document.
 */
export function createChart(options: ChartOptions): Chart {
  const {
    container,
    gridSize = DEFAULT_GRID_SIZE,
    minZoom = DEFAULT_MIN_ZOOM,
    maxZoom = DEFAULT_MAX_ZOOM,
    readOnly = false,
  } = options;
  // a copy: the types are fixed for the instance, whatever the host does with its list later
  const nodeTypes = options.nodeTypes.map((type) => ({ ...type }));
  const rules: DiagramRules = { nodeTypes, gridSize, minZoom, maxZoom };
  // validated before the DOM is touched
  const diagram = prepareDiagram(options.diagram ?? EMPTY_DIAGRAM, rules);
  const renderer = createRenderer({ container, nodeTypes, gridSize });

  try {
    renderer.root.classList.toggle("fc-chart--readonly", readOnly);
    renderer.update(diagram);
    renderer.flush();
  } catch (error) {
    renderer.destroy();
    throw error;
  }

  const context: ChartContext = {
    diagram,
    selection: null,
    destroyed: false,
    rules,
    renderer,
    emitter: createEmitter<ChartEvents>(),
    gestures: createGestureSlot(),
  };

  const getState = (): Diagram => {
    assertAlive(context.destroyed);

    return copyDiagram(context.diagram);
  };

  const getSelection = (): Selection => {
    assertAlive(context.destroyed);

    return context.selection && { ...context.selection };
  };

  const select = (id: string | null): void => {
    assertAlive(context.destroyed);
    const selection = id === null ? null : findSelection(context.diagram, id);
    // unknown id, or nothing changes; ids are unique among nodes and links, so they are enough to compare
    if (selection === undefined || selection?.id === context.selection?.id) return;

    context.selection = selection;
    emitSelection(context);
  };

  const setReadOnly = (value: boolean): void => {
    assertAlive(context.destroyed);
    renderer.root.classList.toggle("fc-chart--readonly", value);
    if (value) context.gestures.cancel();
  };

  const on: Chart["on"] = <K extends keyof ChartEvents>(
    event: K,
    listener: (payload: ChartEvents[K]) => void,
  ): (() => void) => {
    assertAlive(context.destroyed);

    return context.emitter.on(event, listener);
  };

  const destroy = (): void => {
    if (context.destroyed) return;

    context.destroyed = true;
    context.gestures.cancel();
    renderer.destroy();
    context.emitter.clear();
  };

  return {
    ...createDataMethods(context),
    getState,
    getSelection,
    select,
    setReadOnly,
    on,
    destroy,
  };
}
