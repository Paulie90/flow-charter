import type { LinkEnd, Size } from "geometry/types";
import type { Diagram, DiagramLink, NodeType } from "model/types";

/** Classes that select the font and the limits, e.g. `fc-node fc-node--decision` and `fc-node__name`. */
export interface TextStyle {
  groupClass: string;
  textClass: string;
}

/** Total padding of both sides; `maxWidth` is `Infinity` without a limit. */
export interface TextLimits {
  padding: Size;
  maxWidth: number;
}

export interface TextMeasurer {
  measureText(text: string, style: TextStyle): Size;
  getLimits(style: TextStyle): TextLimits;
  destroy(): void;
}

/** `background` includes the padding; 0 × 0 for an empty name. */
export interface LinkName {
  text: string;
  background: Size;
}

export interface RendererOptions {
  /** Attached to the document; the renderer draws in an element of its own inside it. */
  container: HTMLElement;
  nodeTypes: readonly NodeType[];
  gridSize: number;
}

export interface Renderer {
  /** The `div.fc-chart` of the chart, for its state classes. */
  root: HTMLDivElement;
  /** Draws a validated diagram in the next animation frame; of several calls in one frame the last one wins. */
  update(diagram: Diagram): void;
  /**
   * Marks the nodes and links with these ids as waiting and the others as not, in the next animation frame. An element
   * may not be drawn yet.
   */
  setPending(ids: readonly string[]): void;
  /** Draws what waits for the next frame now. */
  flush(): void;
  destroy(): void;
}

/** The elements of the chart that the renderer writes to. */
export interface Layers {
  root: HTMLDivElement;
  svg: SVGSVGElement;
  nodes: SVGGElement;
  links: SVGGElement;
  ports: SVGGElement;
}

/** One element of a layer. It writes only what differs from what it has drawn. */
export interface View<Item> {
  element: SVGGElement;
  update(item: Item): void;
}

/** The name is cut to fit, so it is fitted again when the measurements change. */
export interface NamedView<Item> extends View<Item> {
  fitName(): void;
}

/** The views of one layer. */
export interface ViewList<Item, ItemView extends View<Item>> {
  views: ReadonlyMap<string, ItemView>;
  /** Removes the views without an item, creates the missing ones, updates all and moves those out of place. */
  update(items: readonly Item[]): void;
}

/** A link with the current places of its two ports. */
export interface LinkItem {
  link: DiagramLink;
  source: LinkEnd;
  target: LinkEnd;
}
