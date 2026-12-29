import type { Rect } from "grid/types";
import type { NodeShape, Point, PortId } from "model/types";

// Port positions as fractions of the node's width and height.
const RECT_PORTS: Record<PortId, Point> = {
  "top-1": { x: 1 / 3, y: 0 },
  "top-2": { x: 2 / 3, y: 0 },
  "right-1": { x: 1, y: 1 / 3 },
  "right-2": { x: 1, y: 2 / 3 },
  "bottom-1": { x: 1 / 3, y: 1 },
  "bottom-2": { x: 2 / 3, y: 1 },
  "left-1": { x: 0, y: 1 / 3 },
  "left-2": { x: 0, y: 2 / 3 },
};

// The four vertices and the four edge midpoints.
const DIAMOND_PORTS: Record<PortId, Point> = {
  "top-1": { x: 0.25, y: 0.25 },
  "top-2": { x: 0.5, y: 0 },
  "right-1": { x: 0.75, y: 0.25 },
  "right-2": { x: 1, y: 0.5 },
  "bottom-1": { x: 0.5, y: 1 },
  "bottom-2": { x: 0.75, y: 0.75 },
  "left-1": { x: 0, y: 0.5 },
  "left-2": { x: 0.25, y: 0.75 },
};

/** Returns the workspace position of a port on the outline of the node's shape. */
export function getPortPosition({ x, y, width, height }: Rect, shape: NodeShape, portId: PortId): Point {
  const fraction = getPortFractions(shape)[portId];

  return {
    x: x + width * fraction.x,
    y: y + height * fraction.y,
  };
}

function getPortFractions(shape: NodeShape): Record<PortId, Point> {
  switch (shape) {
    case "rect":
    case "rounded-rect": {
      return RECT_PORTS;
    }
    case "diamond": {
      return DIAMOND_PORTS;
    }
    default: {
      const _exhaustive: never = shape;
      throw new Error(`Unknown node shape: ${String(_exhaustive)}`);
    }
  }
}
