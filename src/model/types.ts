export interface Point {
  x: number;
  y: number;
}

export interface Size {
  width: number;
  height: number;
}

export type Box = Point & Size;

export interface Diagram {
  version: 1;
  nodes: DiagramNode[];
  edges: Edge[];
}

/** `x`, `y` are the top-left corner; `x`, `y`, `width` and `height` are required. */
export interface DiagramNode<Data = unknown> extends Box {
  id: string;
  type: string;
  label?: string;
  /** User data, passed to render. */
  data?: Data;
}

/** Edges are always cubic Bézier curves: there is no line shape option. */
export interface EdgeStyle {
  arrow?: "none" | "arrow";
  className?: string;
}

export interface Edge {
  id: string;
  /** Id of the source node. */
  source: string;
  /** Id of the target node; `source === target` is a self-loop. */
  target: string;
  label?: string;
  /** Key in `ChartOptions.edgeTypes`. */
  type?: string;
  /** Overrides the edge type. */
  style?: EdgeStyle;
}

export interface DiagramValidationIssue {
  /** Location of the problem, e.g. `nodes[2].width`, `edges[0].target`. */
  path: string;
  /** Id of the node or edge, when known. */
  id?: string;
  message: string;
}
