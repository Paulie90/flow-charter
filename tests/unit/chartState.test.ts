import { createChartState } from "chart/createChartState";
import type { Diagram } from "index";
import { describe, expect, it } from "vitest";

function createDiagram(): Diagram {
  return {
    version: 1,
    nodes: [{ id: "a", type: "box", x: 0, y: 0, width: 100, height: 40, data: { done: false } }],
    edges: [{ id: "e", source: "a", target: "a", style: { arrow: "arrow" } }],
  };
}

describe("createChartState", () => {
  it("should not be changed by mutating the input diagram", () => {
    const diagram = createDiagram();
    const [node] = diagram.nodes;
    const [edge] = diagram.edges;
    const state = createChartState(diagram);

    if (!node || !edge?.style) throw new Error("Fixture changed");
    node.x = 99;
    edge.style.arrow = "none";
    diagram.nodes.push({ id: "b", type: "box", x: 0, y: 0, width: 1, height: 1 });

    expect(state.get()).toEqual(createDiagram());
  });

  it("should return a new copy on every get, with data by reference", () => {
    const state = createChartState(createDiagram());
    const first = state.get();
    const second = state.get();

    expect(first).not.toBe(second);
    expect(first.nodes[0]).not.toBe(second.nodes[0]);
    expect(first.edges[0]?.style).not.toBe(second.edges[0]?.style);
    expect(first.nodes[0]?.data).toBe(second.nodes[0]?.data);
  });

  it("should store a copy on replace", () => {
    const state = createChartState(createDiagram());
    const next: Diagram = { version: 1, nodes: [], edges: [] };

    state.replace(next);
    next.nodes.push({ id: "b", type: "box", x: 0, y: 0, width: 1, height: 1 });

    expect(state.get()).toEqual({ version: 1, nodes: [], edges: [] });
  });

  it("should round-trip replace, moveNode and JSON", () => {
    const state = createChartState({ version: 1, nodes: [], edges: [] });

    state.replace(createDiagram());
    state.moveNode("a", 30, 40);

    const saved: unknown = JSON.parse(JSON.stringify(state.get()));
    expect(saved).toEqual({
      ...createDiagram(),
      nodes: [{ id: "a", type: "box", x: 30, y: 40, width: 100, height: 40, data: { done: false } }],
    });
  });

  it("should throw on moveNode with an unknown id", () => {
    const state = createChartState(createDiagram());

    expect(() => state.moveNode("missing", 0, 0)).toThrow('Unknown node "missing"');
  });
});
