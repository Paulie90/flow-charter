import type { Rect } from "geometry/types";

/** Rectangles collide when the gap between them is less than one grid cell on both axes. */
export function isColliding(first: Rect, second: Rect, gridSize: number): boolean {
  const gapX = Math.max(second.x - (first.x + first.width), first.x - (second.x + second.width));
  const gapY = Math.max(second.y - (first.y + first.height), first.y - (second.y + second.height));
  // Fractional grids leave rounding errors in a gap of exactly one cell.
  const minGap = gridSize - gridSize * 1e-9;

  return gapX < minGap && gapY < minGap;
}
