import type { Diagram, DiagramNode, EdgeStyle, Point, Size } from "model/types";

/** Helpers passed to `NodeType.render`. */
export interface RenderContext {
  /**
   * Measures text as SVG text with the given CSS class (the class selects the font). Needs the chart container in
   * the document; the height is the line box.
   */
  measureText(text: string, className?: string): Size;
}

/**
 * Draws one node type. Methods (not function properties), so `NodeType<{ done: boolean }>` fits
 * `Record<string, NodeType>`.
 */
export interface NodeType<Data = unknown> {
  /**
   * Returns the node content in local coordinates (the library sets the position). The returned element is owned by
   * the caller's code: set user text through `textContent`, never `innerHTML`, to avoid script injection.
   */
  render(node: DiagramNode<Data>, ctx: RenderContext): SVGElement;
  /** Default: the intersection with the bounding rectangle. */
  anchor?(node: DiagramNode<Data>, toward: Point): Point;
}

export interface RendererOptions {
  nodeTypes: Record<string, NodeType>;
  edgeTypes?: Record<string, EdgeStyle>;
}

export interface Renderer {
  mount(container: Element): void;
  update(diagram: Diagram): void;
  /** Writes the pending diagram now instead of in the next frame. */
  flush(): void;
  destroy(): void;
}
