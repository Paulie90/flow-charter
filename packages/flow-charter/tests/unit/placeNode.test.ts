import { placeNode } from "chart/placeNode";
import type { DiagramNode, NodeType } from "model/types";
import { describe, expect, it } from "vitest";

const NODE_TYPES: NodeType[] = [
  { id: "task", label: "Task", shape: "rect", width: 120, height: 60 },
  { id: "tall", label: "Tall", shape: "diamond", width: 120, height: 200 },
];
const RULES = { nodeTypes: NODE_TYPES, gridSize: 20 };
const A: DiagramNode = { id: "a", type: "task", x: 0, y: 0 };

describe("placeNode", () => {
  it("should snap a free node to the grid and keep its other fields", () => {
    const data = { n: 1 };
    const node: DiagramNode = { id: "b", type: "task", name: "B", x: 311, y: 49, data };

    const placed = placeNode(node, [A], RULES);

    expect(placed).toEqual({ ...node, x: 320, y: 40 });
    expect(placed.data).toBe(data);
    expect(node.x).toBe(311);
  });

  it("should move a colliding node to the nearest free position, by the sizes of both types", () => {
    const tall: DiagramNode = { id: "tall", type: "tall", x: 0, y: 0 };

    expect(placeNode({ id: "b", type: "task", x: 0, y: 100 }, [tall], RULES)).toMatchObject({ x: 0, y: 220 });
  });

  it("should not count the node itself as an obstacle", () => {
    expect(placeNode({ ...A, x: 20 }, [A], RULES)).toMatchObject({ x: 20, y: 0 });
  });

  it("should throw for an unknown type", () => {
    expect(() => placeNode({ ...A, type: "nope" }, [], RULES)).toThrow('Unknown id "nope"');
  });
});
