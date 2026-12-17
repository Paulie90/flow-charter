import type { Diagram, DiagramNode, NodeType } from "index";
import { createChart, DiagramValidationError } from "index";
import { createSvgElement } from "utils/createSvgElement";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const box: NodeType = {
  render: (node) => createSvgElement("rect", { width: `${node.width}`, height: `${node.height}` }),
};

function createNode(id: string, patch: Partial<DiagramNode> = {}): DiagramNode {
  return { id, type: "box", x: 0, y: 0, width: 100, height: 40, ...patch };
}

function createDiagram(nodes: DiagramNode[], edges: Diagram["edges"] = []): Diagram {
  return { version: 1, nodes, edges };
}

function createContainer(): HTMLDivElement {
  const container = document.createElement("div");
  document.body.append(container);

  return container;
}

function nodeIds(container: Element): (string | null)[] {
  return [...container.querySelectorAll("[data-node-id]")].map((element) => element.getAttribute("data-node-id"));
}

function catchError(action: () => void): unknown {
  try {
    action();
  } catch (error) {
    return error;
  }

  return undefined;
}

describe("createChart", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame"] });
  });

  afterEach(() => {
    vi.useRealTimers();
    document.body.replaceChildren();
  });

  it("should draw the initial diagram before returning", () => {
    const container = createContainer();

    createChart(container, { nodeTypes: { box }, diagram: createDiagram([createNode("a"), createNode("b")]) });

    expect(nodeIds(container)).toEqual(["a", "b"]);
  });

  it("should start with an empty diagram by default", () => {
    const chart = createChart(createContainer(), { nodeTypes: { box } });

    expect(chart.getDiagram()).toEqual(createDiagram([]));
  });

  it("should throw on an invalid initial diagram and leave the container empty", () => {
    const container = createContainer();

    expect(() =>
      createChart(container, { nodeTypes: { box }, diagram: createDiagram([createNode("a"), createNode("a")]) }),
    ).toThrow(DiagramValidationError);
    expect(container.children).toHaveLength(0);
  });

  it("should throw on an invalid update and keep the state", () => {
    const diagram = createDiagram([createNode("a")]);
    const chart = createChart(createContainer(), { nodeTypes: { box }, diagram });

    expect(() => chart.update(createDiagram([createNode("")]))).toThrow(DiagramValidationError);
    expect(chart.getDiagram()).toEqual(diagram);
  });

  it("should report unknown node and edge types with their ids", () => {
    const chart = createChart(createContainer(), { nodeTypes: { box }, edgeTypes: { dashed: {} } });
    const diagram = createDiagram(
      [createNode("a", { type: "missing" }), createNode("b")],
      [
        { id: "e1", source: "b", target: "b", type: "dashed" },
        { id: "e2", source: "b", target: "b", type: "dotted" },
        { id: "e3", source: "b", target: "b" },
      ],
    );

    const error = catchError(() => chart.update(diagram));

    if (!(error instanceof DiagramValidationError)) throw new Error("Expected DiagramValidationError");
    expect(error.issues).toEqual([
      expect.objectContaining({ path: "nodes[0].type", id: "a" }),
      expect.objectContaining({ path: "edges[1].type", id: "e2" }),
    ]);
  });

  it("should treat any edge type as unknown without edgeTypes", () => {
    const diagram = createDiagram([createNode("a")], [{ id: "e", source: "a", target: "a", type: "dashed" }]);

    const error = catchError(() => createChart(createContainer(), { nodeTypes: { box }, diagram }));

    if (!(error instanceof DiagramValidationError)) throw new Error("Expected DiagramValidationError");
    expect(error.issues).toEqual([expect.objectContaining({ path: "edges[0].type", id: "e" })]);
  });

  it("should store the updated diagram and draw it in the next frame", () => {
    const container = createContainer();
    const chart = createChart(container, { nodeTypes: { box } });
    const diagram = createDiagram([createNode("a", { x: 5 })]);

    chart.update(diagram);

    expect(chart.getDiagram()).toEqual(diagram);
    expect(nodeIds(container)).toEqual([]);

    vi.advanceTimersToNextFrame();

    expect(nodeIds(container)).toEqual(["a"]);
  });

  it("should draw the diagram as passed to update, not as mutated before the frame", () => {
    const container = createContainer();
    const chart = createChart(container, { nodeTypes: { box } });
    const node = createNode("a", { x: 5 });

    chart.update(createDiagram([node]));
    node.x = 50;
    vi.advanceTimersToNextFrame();

    expect(container.querySelector('[data-node-id="a"]')?.getAttribute("transform")).toBe("translate(5 0)");
    expect(chart.getDiagram().nodes[0]?.x).toBe(5);
  });

  it("should return copies from getDiagram and toJSON", () => {
    const chart = createChart(createContainer(), { nodeTypes: { box }, diagram: createDiagram([createNode("a")]) });
    const copy = chart.getDiagram();

    copy.nodes.pop();

    expect(chart.getDiagram().nodes).toHaveLength(1);
    expect(chart.toJSON()).not.toBe(chart.toJSON());
    expect(JSON.parse(JSON.stringify(chart))).toEqual(createDiagram([createNode("a")]));
  });

  it("should keep two instances independent", () => {
    const firstContainer = createContainer();
    const secondContainer = createContainer();
    const first = createChart(firstContainer, { nodeTypes: { box }, diagram: createDiagram([createNode("a")]) });
    const second = createChart(secondContainer, { nodeTypes: { box } });

    second.update(createDiagram([createNode("b")]));
    second.destroy();

    expect(first.getDiagram()).toEqual(createDiagram([createNode("a")]));
    expect(nodeIds(firstContainer)).toEqual(["a"]);
    expect(secondContainer.children).toHaveLength(0);
  });

  it("should remove the svg, reject update and on, and be idempotent on destroy", () => {
    const container = createContainer();
    const diagram = createDiagram([createNode("a")]);
    const chart = createChart(container, { nodeTypes: { box }, diagram });

    chart.destroy();
    chart.destroy();

    expect(container.children).toHaveLength(0);
    expect(() => chart.update(diagram)).toThrow("Chart is destroyed");
    expect(() => chart.on("node:click", () => {})).toThrow("Chart is destroyed");
    expect(chart.getDiagram()).toEqual(diagram);
  });

  it("should throw for a container outside the document", () => {
    expect(() => createChart(document.createElement("div"), { nodeTypes: { box } })).toThrow(
      "attached to the document",
    );
  });
});
