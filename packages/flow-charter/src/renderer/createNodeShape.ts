import type { NodeType } from "model/types";
import { createSvgElement } from "utils/createSvgElement";

/** Returns the outline of a node of this type, with the top-left corner of its bounding rectangle at 0, 0. */
export function createNodeShape({ shape, width, height }: NodeType): SVGElement {
  switch (shape) {
    case "rect": {
      return createRect(width, height);
    }
    case "rounded-rect": {
      const rect = createRect(width, height);

      // the CSS property, not a `style` attribute, which a content security policy blocks
      rect.style.setProperty("--fc-node-max-radius", `${Math.min(width, height) / 3}px`);
      return rect;
    }
    case "diamond": {
      return createSvgElement("polygon", {
        class: "fc-node__shape",
        points: `${width / 2},0 ${width},${height / 2} ${width / 2},${height} 0,${height / 2}`,
      });
    }
    default: {
      const _exhaustive: never = shape;
      throw new Error(`Unknown node shape: ${String(_exhaustive)}`);
    }
  }
}

function createRect(width: number, height: number): SVGRectElement {
  return createSvgElement("rect", { class: "fc-node__shape", width: String(width), height: String(height) });
}
