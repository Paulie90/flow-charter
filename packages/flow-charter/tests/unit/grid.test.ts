import type { Rect } from "geometry/types";
import { findNearestFreePosition } from "grid/findNearestFreePosition";
import { findOverlappingIds } from "grid/findOverlappingIds";
import { isColliding } from "grid/isColliding";
import { snapPosition } from "grid/snapPosition";
import { describe, expect, it } from "vitest";

const GRID = 20;

function createRect(x: number, y: number, width = 20, height = 20): Rect {
  return { x, y, width, height };
}

describe("snapPosition", () => {
  it("should snap to the nearest grid point", () => {
    const position = snapPosition({ x: 29, y: 31 }, GRID);

    expect(position).toEqual({ x: 20, y: 40 });
  });

  it("should snap negative coordinates", () => {
    const position = snapPosition({ x: -29, y: -31 }, GRID);

    expect(position).toEqual({ x: -20, y: -40 });
  });

  it("should snap half a cell to the larger coordinate", () => {
    const positive = snapPosition({ x: 10, y: 30 }, GRID);
    const negative = snapPosition({ x: -10, y: -30 }, GRID);

    expect(positive).toEqual({ x: 20, y: 40 });
    expect(negative).toEqual({ x: 0, y: -20 });
  });

  it("should not return -0", () => {
    const position = snapPosition({ x: -1, y: -0 }, GRID);

    // `toEqual` tells -0 from 0.
    expect(position).toEqual({ x: 0, y: 0 });
  });
});

describe("isColliding", () => {
  const rect = createRect(0, 0);

  it("should not collide with a gap of exactly one cell on either axis", () => {
    expect(isColliding(rect, createRect(40, 0), GRID)).toBe(false);
    expect(isColliding(rect, createRect(-40, 0), GRID)).toBe(false);
    expect(isColliding(rect, createRect(0, 40), GRID)).toBe(false);
    expect(isColliding(rect, createRect(0, -40), GRID)).toBe(false);
  });

  it("should collide with a gap smaller than one cell", () => {
    expect(isColliding(rect, createRect(39, 0), GRID)).toBe(true);
    expect(isColliding(rect, createRect(0, -39), GRID)).toBe(true);
  });

  it("should collide with an overlapping rectangle", () => {
    expect(isColliding(rect, createRect(10, 10), GRID)).toBe(true);
  });

  it("should check both axes for a diagonal neighbour", () => {
    expect(isColliding(rect, createRect(39, 39), GRID)).toBe(true);
    expect(isColliding(rect, createRect(39, 40), GRID)).toBe(false);
  });

  it("should tolerate rounding errors of a fractional grid", () => {
    const first = createRect(0, 0, 0.2, 0.2);

    // 0.3 - 0.2 is slightly less than 0.1.
    expect(isColliding(first, createRect(0.3, 0, 0.2, 0.2), 0.1)).toBe(false);
  });
});

describe("findNearestFreePosition", () => {
  it("should return the snapped position when it is free", () => {
    const position = findNearestFreePosition(createRect(29, 0), [], GRID);

    expect(position).toEqual({ x: 20, y: 0 });
  });

  it("should measure the distance from the requested position", () => {
    const position = findNearestFreePosition(createRect(29, 0), [createRect(20, 0)], GRID);

    expect(position).toEqual({ x: 60, y: 0 });
  });

  it("should prefer the smaller y, then the smaller x, on a tie", () => {
    const position = findNearestFreePosition(createRect(0, 0), [createRect(0, 0)], GRID);

    expect(position).toEqual({ x: 0, y: -40 });
  });

  it("should prefer the smaller x on the same y", () => {
    const position = findNearestFreePosition(createRect(0, 0), [createRect(0, -100, 20, 200)], GRID);

    expect(position).toEqual({ x: -40, y: 0 });
  });

  it("should stay on the grid next to an obstacle off the grid", () => {
    const position = findNearestFreePosition(createRect(0, 0), [createRect(5, 5)], GRID);

    expect(position).toEqual({ x: 0, y: -40 });
  });

  it("should pick a point of a further ring over a corner of a nearer one", () => {
    // Leave only the far corner (-20, -20) of ring 1 free; (40, 0) on ring 2 is closer to x = 9.
    const obstacles = [createRect(0, 10, 1, 1), createRect(10, -20, 1, 1)];

    const position = findNearestFreePosition(createRect(9, 0, 1, 1), obstacles, GRID);

    expect(position).toEqual({ x: 40, y: 0 });
  });
});

describe("findOverlappingIds", () => {
  it("should return the ids of colliding items only", () => {
    const items = [
      { id: "a", ...createRect(0, 0) },
      { id: "b", ...createRect(30, 0) },
      { id: "c", ...createRect(200, 0) },
    ];

    const ids = findOverlappingIds(items, GRID);

    expect(ids).toEqual(new Set(["a", "b"]));
  });

  it("should return an empty set for no items", () => {
    expect(findOverlappingIds([], GRID)).toEqual(new Set());
  });
});
