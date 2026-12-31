import { copyDiagram } from "model/copyDiagram";
import { normalizeDiagram } from "model/normalizeDiagram";
import type { Diagram, DiagramRules } from "model/types";
import { createRenderer } from "renderer/createRenderer";
import { createEmitter } from "utils/createEmitter";
import { createDataMethods } from "./createDataMethods";
import { createGestureSlot } from "./createGestureSlot";
import { emitSelection } from "./emitSelection";
import { findSelection } from "./findSelection";
import type { Chart, ChartContext, ChartEvents, ChartOptions, Selection } from "./types";

const DEFAULT_GRID_SIZE = 20;
const DEFAULT_MIN_ZOOM = 0.25;
const DEFAULT_MAX_ZOOM = 4;
const DEFAULT_VETO_TIMEOUT = 10000;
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
    vetoTimeout = DEFAULT_VETO_TIMEOUT,
  } = options;
  // a copy: the types are fixed for the instance, whatever the host does with its list later
  const nodeTypes = options.nodeTypes.map((type) => ({ ...type }));
  const rules: DiagramRules = { nodeTypes, gridSize, minZoom, maxZoom };
  // validated before the DOM is touched
  const diagram = normalizeDiagram(copyDiagram(options.diagram ?? EMPTY_DIAGRAM), rules);
  const renderer = createRenderer({ container, nodeTypes, gridSize });

  try {
    renderer.root.classList.toggle("fc-chart--readonly", readOnly);
    renderer.update(diagram);
    renderer.flush();
  } catch (error) {
    renderer.destroy();
    throw error;
  }

  const controller = new AbortController();
  const context: ChartContext = {
    diagram,
    selection: null,
    signal: controller.signal,
    vetoes: {
      createNode: options.beforeNodeAdd,
      removeNode: options.beforeNodeRemove,
      moveNode: options.beforeNodeMove,
      renameNode: options.beforeNodeRename,
      createLink: options.beforeLinkAdd,
      removeLink: options.beforeLinkRemove,
      reconnectLink: options.beforeLinkReconnect,
      renameLink: options.beforeLinkRename,
    },
    vetoTimeout,
    rules,
    renderer,
    emitter: createEmitter<ChartEvents>(),
    gestures: createGestureSlot(),
  };

  const getState = (): Diagram => {
    context.signal.throwIfAborted();

    return copyDiagram(context.diagram);
  };

  const getSelection = (): Selection => {
    context.signal.throwIfAborted();

    return context.selection && { ...context.selection };
  };

  const select = (id: string | null): void => {
    context.signal.throwIfAborted();
    const selection = id === null ? null : findSelection(context.diagram, id);
    // unknown id, or nothing changes; ids are unique among nodes and links, so they are enough to compare
    if (selection === undefined || selection?.id === context.selection?.id) return;

    context.selection = selection;
    emitSelection(context);
  };

  const setReadOnly = (value: boolean): void => {
    context.signal.throwIfAborted();
    renderer.root.classList.toggle("fc-chart--readonly", value);
    if (value) context.gestures.cancel();
  };

  const on: Chart["on"] = (event, listener) => {
    context.signal.throwIfAborted();

    return context.emitter.on(event, listener);
  };

  const destroy = (): void => {
    if (context.signal.aborted) return;

    controller.abort(new Error("Chart is destroyed"));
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
