import type { Point } from "model/types";
import type { LinkEnd, LinkGeometry, Side } from "./types";

const OUTWARDS: Record<Side, Point> = {
  top: { x: 0, y: -1 },
  right: { x: 1, y: 0 },
  bottom: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
};

/**
 * Returns the cubic Bézier curve of a link. It leaves each end perpendicular to its side, with the control points
 * `max(gridSize, distance / 2)` away from the ends.
 */
export function createLinkGeometry(source: LinkEnd, target: LinkEnd, gridSize: number): LinkGeometry {
  const offset = Math.max(gridSize, Math.hypot(target.x - source.x, target.y - source.y) / 2);
  const start: Point = { x: source.x, y: source.y };
  const control1 = moveOutwards(source, offset);
  const control2 = moveOutwards(target, offset);
  const end: Point = { x: target.x, y: target.y };

  return {
    start,
    control1,
    control2,
    end,
    path: `M ${start.x} ${start.y} C ${control1.x} ${control1.y}, ${control2.x} ${control2.y}, ${end.x} ${end.y}`,
    labelPosition: {
      x: (start.x + 3 * control1.x + 3 * control2.x + end.x) / 8,
      y: (start.y + 3 * control1.y + 3 * control2.y + end.y) / 8,
    },
  };
}

function moveOutwards({ x, y, side }: LinkEnd, distance: number): Point {
  const direction = OUTWARDS[side];

  return {
    x: x + direction.x * distance,
    y: y + direction.y * distance,
  };
}
