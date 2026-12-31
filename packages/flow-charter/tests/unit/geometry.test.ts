import { createLinkGeometry } from "geometry/createLinkGeometry";
import { getLineWidth } from "geometry/getLineWidth";
import { getOppositeSide } from "geometry/getOppositeSide";
import { getPortEnd } from "geometry/getPortEnd";
import { getPortPosition } from "geometry/getPortPosition";
import { getPortSide } from "geometry/getPortSide";
import type { LinkEnd, Side } from "geometry/types";
import type { Rect } from "grid/types";
import type { NodeShape, Point, PortId } from "model/types";
import { describe, expect, it } from "vitest";

const GRID = 20;
const NODE: Rect = { x: 100, y: 200, width: 120, height: 60 };
const PORT_IDS: readonly PortId[] = [
  "top-1",
  "top-2",
  "right-1",
  "right-2",
  "bottom-1",
  "bottom-2",
  "left-1",
  "left-2",
];

const RECT_POSITIONS: Record<PortId, Point> = {
  "top-1": { x: 140, y: 200 },
  "top-2": { x: 180, y: 200 },
  "right-1": { x: 220, y: 220 },
  "right-2": { x: 220, y: 240 },
  "bottom-1": { x: 140, y: 260 },
  "bottom-2": { x: 180, y: 260 },
  "left-1": { x: 100, y: 220 },
  "left-2": { x: 100, y: 240 },
};

const DIAMOND_POSITIONS: Record<PortId, Point> = {
  "top-1": { x: 130, y: 215 },
  "top-2": { x: 160, y: 200 },
  "right-1": { x: 190, y: 215 },
  "right-2": { x: 220, y: 230 },
  "bottom-1": { x: 160, y: 260 },
  "bottom-2": { x: 190, y: 245 },
  "left-1": { x: 100, y: 230 },
  "left-2": { x: 130, y: 245 },
};

function createEnd(x: number, y: number, side: Side): LinkEnd {
  return { x, y, side };
}

function createPortEnd(node: Rect, portId: PortId): LinkEnd {
  return { ...getPortPosition(node, "rect", portId), side: getPortSide(portId) };
}

describe("getPortSide", () => {
  it.each<[PortId, Side]>([
    ["top-1", "top"],
    ["top-2", "top"],
    ["right-1", "right"],
    ["right-2", "right"],
    ["bottom-1", "bottom"],
    ["bottom-2", "bottom"],
    ["left-1", "left"],
    ["left-2", "left"],
  ])("should return the side of %s", (portId, expected) => {
    expect(getPortSide(portId)).toBe(expected);
  });
});

describe("getOppositeSide", () => {
  it.each<[Side, Side]>([
    ["top", "bottom"],
    ["right", "left"],
    ["bottom", "top"],
    ["left", "right"],
  ])("should return the side opposite to %s", (side, expected) => {
    expect(getOppositeSide(side)).toBe(expected);
  });
});

describe("getPortPosition", () => {
  it.each<[NodeShape, Record<PortId, Point>]>([
    ["rect", RECT_POSITIONS],
    ["rounded-rect", RECT_POSITIONS],
    ["diamond", DIAMOND_POSITIONS],
  ])("should place the ports of a %s", (shape, expected) => {
    const positions = Object.fromEntries(PORT_IDS.map((portId) => [portId, getPortPosition(NODE, shape, portId)]));

    expect(positions).toEqual(expected);
  });
});

describe("getPortEnd", () => {
  it.each<[NodeShape, PortId, LinkEnd]>([
    ["rect", "right-2", { x: 220, y: 240, side: "right" }],
    ["rounded-rect", "bottom-1", { x: 140, y: 260, side: "bottom" }],
    ["diamond", "top-1", { x: 130, y: 215, side: "top" }],
    ["diamond", "left-2", { x: 130, y: 245, side: "left" }],
  ])("should return the place and the side of a port of a %s, %s", (shape, portId, expected) => {
    expect(getPortEnd(NODE, shape, portId)).toEqual(expected);
  });
});

describe("getLineWidth", () => {
  it.each<[NodeShape, number]>([
    ["rect", 120],
    ["rounded-rect", 120],
    ["diamond", 90],
  ])("should return the width of a %s at the height of a line", (shape, expected) => {
    expect(getLineWidth(NODE, shape, 15)).toBe(expected);
  });

  it("should return zero for a line taller than a diamond", () => {
    expect(getLineWidth(NODE, "diamond", 80)).toBe(0);
  });
});

describe("createLinkGeometry", () => {
  it.each<[Side, Side, Point, Point]>([
    ["right", "left", { x: 50, y: 0 }, { x: 10, y: 80 }],
    ["left", "right", { x: -50, y: 0 }, { x: 110, y: 80 }],
    ["top", "bottom", { x: 0, y: -50 }, { x: 60, y: 130 }],
    ["bottom", "top", { x: 0, y: 50 }, { x: 60, y: 30 }],
  ])("should leave the %s side and enter the %s side perpendicularly", (from, to, control1, control2) => {
    const geometry = createLinkGeometry(createEnd(0, 0, from), createEnd(60, 80, to), GRID);

    expect(geometry.control1).toEqual(control1);
    expect(geometry.control2).toEqual(control2);
  });

  it("should keep the control points at least one grid cell away from the ends", () => {
    const geometry = createLinkGeometry(createEnd(0, 0, "right"), createEnd(10, 0, "left"), GRID);

    expect(geometry.control1).toEqual({ x: 20, y: 0 });
    expect(geometry.control2).toEqual({ x: -10, y: 0 });
  });

  it("should move the control points half of the distance away from distant ends", () => {
    const geometry = createLinkGeometry(createEnd(0, 0, "right"), createEnd(200, 0, "left"), GRID);

    expect(geometry.control1).toEqual({ x: 100, y: 0 });
    expect(geometry.control2).toEqual({ x: 100, y: 0 });
  });

  it("should not turn back between neighbour nodes one grid cell apart", () => {
    const first: Rect = { x: 0, y: 0, width: 120, height: 60 };
    const second: Rect = { ...first, x: 140 };

    const geometry = createLinkGeometry(createPortEnd(first, "right-1"), createPortEnd(second, "left-2"), GRID);

    expect(geometry.control1.x).toBeLessThanOrEqual(geometry.end.x);
    expect(geometry.control2.x).toBeGreaterThanOrEqual(geometry.start.x);
  });

  it("should loop outside the node between two ports of one side", () => {
    const geometry = createLinkGeometry(createPortEnd(NODE, "right-1"), createPortEnd(NODE, "right-2"), GRID);

    expect(geometry.control1).toEqual({ x: 240, y: 220 });
    expect(geometry.control2).toEqual({ x: 240, y: 240 });
  });

  it("should pass through the node between ports of opposite sides", () => {
    const geometry = createLinkGeometry(createPortEnd(NODE, "top-1"), createPortEnd(NODE, "bottom-1"), GRID);

    expect(geometry.control1).toEqual({ x: 140, y: 170 });
    expect(geometry.control2).toEqual({ x: 140, y: 290 });
    expect(geometry.labelPosition).toEqual({ x: 140, y: 230 });
  });

  it("should preview a link to the cursor", () => {
    const cursor = createEnd(220, 20, getOppositeSide("right"));

    const geometry = createLinkGeometry(createEnd(120, 20, "right"), cursor, GRID);

    expect(geometry.control1).toEqual({ x: 170, y: 20 });
    expect(geometry.control2).toEqual({ x: 170, y: 20 });
  });

  it("should preview a link from the cursor", () => {
    const cursor = createEnd(0, 0, getOppositeSide("left"));

    const geometry = createLinkGeometry(cursor, createEnd(100, 0, "left"), GRID);

    expect(geometry.control1).toEqual({ x: 50, y: 0 });
    expect(geometry.control2).toEqual({ x: 50, y: 0 });
  });

  it("should preview a link with the cursor on the port", () => {
    const cursor = createEnd(120, 20, getOppositeSide("right"));

    const geometry = createLinkGeometry(createEnd(120, 20, "right"), cursor, GRID);

    expect(geometry.path).toBe("M 120 20 C 140 20, 100 20, 120 20");
    expect(geometry.labelPosition).toEqual({ x: 120, y: 20 });
  });

  it("should return the points, the path and the label position at the middle of the curve", () => {
    const geometry = createLinkGeometry(createEnd(0, 0, "right"), createEnd(60, 80, "top"), GRID);

    expect(geometry).toEqual({
      start: { x: 0, y: 0 },
      control1: { x: 50, y: 0 },
      control2: { x: 60, y: 30 },
      end: { x: 60, y: 80 },
      path: "M 0 0 C 50 0, 60 30, 60 80",
      labelPosition: { x: 48.75, y: 21.25 },
    });
  });

  it("should return the same geometry for the same ends", () => {
    const source = createPortEnd(NODE, "right-2");
    const target = createPortEnd({ ...NODE, x: 400, y: 37 }, "top-2");

    const first = createLinkGeometry(source, target, GRID);
    const second = createLinkGeometry(source, target, GRID);

    expect(second).toEqual(first);
  });
});
