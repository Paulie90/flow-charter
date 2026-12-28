import type { Diagram, DiagramNode, Edge, EdgeStyle } from "model/types";
import type { NodeType } from "renderer/types";

/** Options of `createChart`. */
export interface ChartOptions {
  /** Node types by `DiagramNode.type`; a node with a type missing here is a validation error. */
  nodeTypes: Record<string, NodeType>;
  /** Edge styles by `Edge.type`; an edge with a type missing here is a validation error. */
  edgeTypes?: Record<string, EdgeStyle>;
  /** @default { version: 1, nodes: [], edges: [] } */
  diagram?: Diagram;
  /**
   * Disables editing (dragging) of the diagram. Accepted but without effect until dragging exists (CHA-19).
   * @default false
   */
  readOnly?: boolean;
}

/** Payloads of chart events by event name. */
export interface ChartEvents {
  "node:click": { node: DiagramNode; event: MouseEvent };
  /** Enter on a focused node. */
  "node:activate": { node: DiagramNode; event: KeyboardEvent };
  /** Every position change during a drag. */
  "node:move": { node: DiagramNode; x: number; y: number };
  /** Once at the end of a drag; the position is already in the state. */
  "node:dragend": { node: DiagramNode; x: number; y: number };
  "edge:click": { edge: Edge; event: MouseEvent };
  "selection:change": { nodes: string[]; edges: string[] };
  "viewport:change": { x: number; y: number; zoom: number };
}

/** A chart instance created by `createChart`. */
export interface Chart {
  /**
   * Validates the diagram synchronously and draws it in the next animation frame. An invalid diagram leaves the
   * state unchanged.
   * @throws {DiagramValidationError} when the diagram is invalid or uses an unknown node or edge type.
   */
  update(diagram: Diagram): void;
  /** Returns a copy of the current diagram, including positions changed by dragging. */
  getDiagram(): Diagram;
  /** Same as `getDiagram()`; used by `JSON.stringify(chart)`. */
  toJSON(): Diagram;
  /** Adds a typed event listener; the returned function removes it. */
  on<K extends keyof ChartEvents>(type: K, listener: (payload: ChartEvents[K]) => void): () => void;
  /** Removes the chart from the container and drops all listeners. Safe to call more than once. */
  destroy(): void;
}
