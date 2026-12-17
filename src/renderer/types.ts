import type { Diagram, DiagramNode, Point, Size } from "model/types";

export interface RenderContext {
  measureText(text: string, className?: string): Size;
}

export interface NodeType<Data = unknown> {
  render(node: DiagramNode<Data>, ctx: RenderContext): SVGElement;
  /** Default: the intersection with the bounding rectangle. */
  anchor?(node: DiagramNode<Data>, toward: Point): Point;
}

export interface RendererOptions {
  nodeTypes: Record<string, NodeType>;
  context: RenderContext;
}

export interface Renderer {
  mount(container: Element): void;
  update(diagram: Diagram): void;
  /** Writes the pending diagram now instead of in the next frame. */
  flush(): void;
  destroy(): void;
}
