import type { NodeShape } from "model/types";
import type { Size } from "./types";

/** Returns the width of the shape along the top and bottom edges of a line of text centred in it. */
export function getLineWidth({ width, height }: Size, shape: NodeShape, lineHeight: number): number {
  switch (shape) {
    case "rect":
    case "rounded-rect": {
      return width;
    }
    case "diamond": {
      return Math.max(0, width * (1 - lineHeight / height));
    }
    default: {
      const _exhaustive: never = shape;
      throw new Error(`Unknown node shape: ${String(_exhaustive)}`);
    }
  }
}
