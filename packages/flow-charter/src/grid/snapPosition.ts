import type { Point } from "model/types";

/** Snaps to the nearest grid point; exactly half a cell goes to the larger coordinate. */
export function snapPosition({ x, y }: Point, gridSize: number): Point {
  return {
    x: snapCoordinate(x, gridSize),
    y: snapCoordinate(y, gridSize),
  };
}

function snapCoordinate(value: number, gridSize: number): number {
  // `+ 0` turns -0 into 0.
  return Math.round(value / gridSize) * gridSize + 0;
}
