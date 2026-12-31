import { copyDiagram } from "model/copyDiagram";
import type { Diagram } from "model/types";
import { describe, expect, it } from "vitest";

const DATA = { n: 1 };
const DIAGRAM: Diagram = {
  version: 1,
  nodes: [{ id: "a", type: "task", x: 0, y: 0, data: DATA }],
  links: [{ id: "l", source: { nodeId: "a", portId: "top-1" }, target: { nodeId: "a", portId: "top-2" }, data: DATA }],
  viewport: { pan: { x: 1, y: 2 }, zoom: 2 },
};

describe("copyDiagram", () => {
  it("should copy the nodes, links and viewport and keep the data", () => {
    const copy = copyDiagram(DIAGRAM);

    expect(copy).toEqual(DIAGRAM);
    expect(copy.nodes[0]).not.toBe(DIAGRAM.nodes[0]);
    expect(copy.links[0]).not.toBe(DIAGRAM.links[0]);
    expect(copy.links[0]?.source).not.toBe(DIAGRAM.links[0]?.source);
    expect(copy.links[0]?.target).not.toBe(DIAGRAM.links[0]?.target);
    expect(copy.viewport?.pan).not.toBe(DIAGRAM.viewport?.pan);
    expect(copy.nodes[0]?.data).toBe(DATA);
    expect(copy.links[0]?.data).toBe(DATA);
  });

  it("should not add a viewport", () => {
    expect(copyDiagram({ version: 1, nodes: [], links: [] })).toStrictEqual({ version: 1, nodes: [], links: [] });
  });
});
