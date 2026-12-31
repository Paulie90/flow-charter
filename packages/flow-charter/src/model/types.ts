/** A point; in the diagram, in workspace units. */
export interface Point {
  x: number;
  y: number;
}

/** The built-in shapes of a node. */
export type NodeShape = "rect" | "rounded-rect" | "diamond";

/** Supplied by the host when the chart is created; fixed for the life of the instance. */
export interface NodeType {
  /** Unique in the list of types; `DiagramNode.type` points to it. */
  id: string;
  /** Display name for the host, e.g. in a palette. The library does not draw it. */
  label: string;
  shape: NodeShape;
  /** Workspace units, a positive multiple of `gridSize`. */
  width: number;
  /** Workspace units, a positive multiple of `gridSize`. */
  height: number;
  /** Extra CSS class on every node of this type. */
  className?: string;
}

/** The size comes from the node type and is not part of the data. */
export interface DiagramNode {
  /** Unique in the diagram, among nodes and links together. */
  id: string;
  /** Id of a node type. */
  type: string;
  name?: string;
  /** Left edge of the bounding rectangle; may be negative or off the grid. */
  x: number;
  /** Top edge of the bounding rectangle; may be negative or off the grid. */
  y: number;
  /** Host data, never interpreted by the library. */
  data?: unknown;
}

/** Every node has these ports, whatever its type: `top` / `bottom` from the left, `left` / `right` from the top. */
export type PortId = "top-1" | "top-2" | "right-1" | "right-2" | "bottom-1" | "bottom-2" | "left-1" | "left-2";

/** A port of one node, as an end of a link. */
export interface PortRef {
  nodeId: string;
  portId: PortId;
}

/** Directed connection from the `source` port to the `target` port. */
export interface DiagramLink {
  /** Unique in the diagram, among nodes and links together. */
  id: string;
  source: PortRef;
  target: PortRef;
  name?: string;
  /** Host data, never interpreted by the library. */
  data?: unknown;
}

/** The part of the workspace that is shown. */
export interface Viewport {
  /** Position of the workspace point (0, 0) in container pixels. */
  pan: Point;
  zoom: number;
}

/** The data of a chart, the format of its input and output. */
export interface Diagram {
  /** Version of the data schema. */
  version: 1;
  nodes: DiagramNode[];
  links: DiagramLink[];
  viewport?: Viewport;
}

/** The instance options that the data is checked against. */
export interface DiagramRules {
  nodeTypes: readonly NodeType[];
  gridSize: number;
  minZoom: number;
  maxZoom: number;
}

/** One problem of the node types or the diagram. */
export interface DiagramValidationIssue {
  /** Location of the problem, e.g. `nodeTypes[0].width`, `links[2].source.portId`. */
  path: string;
  /** Id of the node type, node or link, when known. */
  id?: string;
  message: string;
}
