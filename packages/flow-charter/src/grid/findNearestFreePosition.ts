import type { Rect } from "geometry/types";
import type { Point } from "model/types";
import { isColliding } from "./isColliding";
import { snapPosition } from "./snapPosition";

interface Candidate extends Point {
  distance: number;
}

/**
 * Returns the snapped position when it is free, otherwise the free grid point nearest to the requested one;
 * ties go to the smaller `y`, then the smaller `x`. `x` and `y` must be finite.
 */
export function findNearestFreePosition(requested: Rect, obstacles: readonly Rect[], gridSize: number): Point {
  const snapped = snapPosition(requested, gridSize);
  if (isFree({ ...requested, ...snapped }, obstacles, gridSize)) return snapped;

  const column = Math.round(snapped.x / gridSize);
  const row = Math.round(snapped.y / gridSize);
  let best: Candidate | undefined;

  // No point of ring `r` is closer to the requested position than `(r - 0.5) * gridSize`.
  for (let ring = 1; !best || ((ring - 0.5) * gridSize) ** 2 <= best.distance; ring++) {
    for (let dy = -ring; dy <= ring; dy++) {
      // Only the outline of the square: the inner points belong to the previous rings.
      const step = Math.abs(dy) === ring ? 1 : 2 * ring;

      for (let dx = -ring; dx <= ring; dx += step) {
        const x = (column + dx) * gridSize;
        const y = (row + dy) * gridSize;
        const distance = (x - requested.x) ** 2 + (y - requested.y) ** 2;
        const candidate: Candidate = { x, y, distance };
        if (best && !isBetter(candidate, best)) continue;
        if (isFree({ ...requested, x, y }, obstacles, gridSize)) best = candidate;
      }
    }
  }

  return {
    x: best.x,
    y: best.y,
  };
}

function isFree(rect: Rect, obstacles: readonly Rect[], gridSize: number): boolean {
  return obstacles.every((obstacle) => !isColliding(rect, obstacle, gridSize));
}

function isBetter(candidate: Candidate, best: Candidate): boolean {
  return (candidate.distance - best.distance || candidate.y - best.y || candidate.x - best.x) < 0;
}
