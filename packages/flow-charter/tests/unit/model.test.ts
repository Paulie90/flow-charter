import { PORT_IDS } from "model/constants";
import { DiagramValidationError } from "model/DiagramValidationError";
import { normalizeDiagram } from "model/normalizeDiagram";
import type {
  Diagram,
  DiagramLink,
  DiagramNode,
  DiagramRules,
  DiagramValidationIssue,
  NodeType,
  PortRef,
} from "model/types";
import { describe, expect, it } from "vitest";

const A_RIGHT: PortRef = { nodeId: "a", portId: "right-1" };
const B_LEFT: PortRef = { nodeId: "b", portId: "left-1" };

function createRules(typePatch: object = {}): DiagramRules {
  const task: NodeType = { id: "task", label: "Task", shape: "rect", width: 120, height: 40, ...typePatch };
  const decision: NodeType = {
    id: "decision",
    label: "Decision",
    shape: "diamond",
    width: 80,
    height: 80,
    className: "wide",
  };

  return { nodeTypes: [task, decision], gridSize: 20, minZoom: 0.25, maxZoom: 4 };
}

function createDiagram(): Diagram {
  return {
    version: 1,
    nodes: [
      { id: "a", type: "task", name: "A", x: 0, y: 0, data: { n: 1 } },
      { id: "b", type: "decision", x: 200, y: 0 },
    ],
    links: [
      { id: "l1", source: A_RIGHT, target: B_LEFT, name: "yes", data: ["host"] },
      { id: "l2", source: { nodeId: "b", portId: "top-1" }, target: { nodeId: "b", portId: "right-1" } },
    ],
    viewport: { pan: { x: -10, y: 5.5 }, zoom: 1.5 },
  };
}

// `object` patches: broken data stands for untyped JSON, which the types would reject here
function patchNode(patch: object): Diagram {
  const diagram = createDiagram();

  return { ...diagram, nodes: diagram.nodes.map((node, index): DiagramNode => (index ? node : { ...node, ...patch })) };
}

function patchLink(patch: object): Diagram {
  const diagram = createDiagram();

  return { ...diagram, links: diagram.links.map((link, index): DiagramLink => (index ? link : { ...link, ...patch })) };
}

function addLink(source: PortRef, target: PortRef): Diagram {
  const diagram = createDiagram();

  return { ...diagram, links: [...diagram.links, { id: "l3", source, target }] };
}

function getError(diagram: Diagram, rules: DiagramRules = createRules()): DiagramValidationError {
  try {
    normalizeDiagram(diagram, rules);
  } catch (error) {
    if (error instanceof DiagramValidationError) return error;
    throw error;
  }

  throw new Error("expected a DiagramValidationError");
}

function getIssues(diagram: Diagram, rules?: DiagramRules): readonly DiagramValidationIssue[] {
  return getError(diagram, rules).issues;
}

describe("normalizeDiagram", () => {
  it("should accept a valid diagram and keep its data", () => {
    expect(normalizeDiagram(createDiagram(), createRules())).toEqual(createDiagram());
  });

  it("should accept an empty diagram without a viewport", () => {
    const empty: Diagram = { version: 1, nodes: [], links: [] };

    expect(normalizeDiagram(empty, createRules())).toEqual(empty);
  });

  it("should accept an equal diagram after a JSON round trip", () => {
    const restored: Diagram = JSON.parse(JSON.stringify(createDiagram()));

    expect(normalizeDiagram(restored, createRules())).toEqual(createDiagram());
  });

  it.each([
    ["off the grid", { x: 3.5, y: 7 }],
    ["negative", { x: -100, y: -40 }],
    ["overlapping another node", { x: 200, y: 0 }],
    ["with an empty name", { name: "" }],
  ])("should accept a node %s", (_name, patch) => {
    expect(normalizeDiagram(patchNode(patch), createRules()).nodes[0]).toMatchObject(patch);
  });

  it.each(PORT_IDS)("should accept the port %s", (portId) => {
    const diagram = patchLink({ source: { nodeId: "a", portId } });

    expect(() => normalizeDiagram(diagram, createRules())).not.toThrow();
  });

  it("should accept many links on one port", () => {
    const diagram = addLink(A_RIGHT, { nodeId: "b", portId: "left-2" });

    expect(() => normalizeDiagram(diagram, createRules())).not.toThrow();
  });

  it("should accept sizes that are multiples of a fractional gridSize", () => {
    const [task] = createRules({ width: 0.3, height: 0.7 }).nodeTypes;
    const rules = { ...createRules(), nodeTypes: task ? [task] : [], gridSize: 0.1 };

    expect(() => normalizeDiagram({ version: 1, nodes: [], links: [] }, rules)).not.toThrow();
  });

  it.each([
    ["empty id", { id: "" }, "nodeTypes[0].id"],
    ["unknown shape", { shape: "star" }, "nodeTypes[0].shape"],
    ["width off the grid", { width: 130 }, "nodeTypes[0].width"],
    ["zero width", { width: 0 }, "nodeTypes[0].width"],
    ["negative height", { height: -40 }, "nodeTypes[0].height"],
    ["NaN height", { height: Number.NaN }, "nodeTypes[0].height"],
    ["infinite width", { width: Number.POSITIVE_INFINITY }, "nodeTypes[0].width"],
  ])("should report a node type with %s", (_name, patch, path) => {
    const issues = getIssues({ version: 1, nodes: [], links: [] }, createRules(patch));

    expect(issues.map((issue) => issue.path)).toEqual([path]);
  });

  it("should report a duplicate node type id", () => {
    const issues = getIssues({ version: 1, nodes: [], links: [] }, createRules({ id: "decision" }));

    expect(issues).toEqual([
      {
        path: "nodeTypes[1].id",
        id: "decision",
        message: 'nodeTypes[1].id (id "decision"): duplicate id, already used by nodeTypes[0]',
      },
    ]);
  });

  it.each([
    ["unknown type", { type: "missing" }, "nodes[0].type"],
    ["NaN x", { x: Number.NaN }, "nodes[0].x"],
    ["infinite y", { y: Number.NEGATIVE_INFINITY }, "nodes[0].y"],
    ["null x, as JSON writes NaN", { x: null }, "nodes[0].x"],
  ])("should report a node with %s", (_name, patch, path) => {
    expect(getIssues(patchNode(patch))).toMatchObject([{ path, id: "a" }]);
  });

  it("should report an empty node id", () => {
    const diagram: Diagram = { version: 1, nodes: [{ id: "", type: "task", x: 0, y: 0 }], links: [] };

    expect(getIssues(diagram)).toEqual([
      { path: "nodes[0].id", message: "nodes[0].id: id must be a non-empty string" },
    ]);
  });

  it("should report an empty link id", () => {
    expect(getIssues(patchLink({ id: "" })).map((issue) => issue.path)).toEqual(["links[0].id"]);
  });

  it.each([
    ["two links", patchLink({ id: "l2" }), "links[1].id", "links[0]"],
    ["a node and a link", patchLink({ id: "b" }), "links[0].id", "nodes[1]"],
  ])("should report an id shared by %s", (_name, diagram, path, firstPath) => {
    const issues = getIssues(diagram);

    expect(issues.map((issue) => issue.path)).toEqual([path]);
    expect(issues[0]?.message).toContain(`already used by ${firstPath}`);
  });

  it("should report an id shared by two nodes", () => {
    const diagram: Diagram = { ...patchNode({ id: "b" }), links: [] };

    expect(getIssues(diagram)).toMatchObject([{ path: "nodes[1].id", id: "b" }]);
  });

  it.each([
    ["unknown source node", { source: { nodeId: "zzz", portId: "top-1" } }, "links[0].source.nodeId"],
    ["unknown target node", { target: { nodeId: "zzz", portId: "top-1" } }, "links[0].target.nodeId"],
    ["unknown source port", { source: { nodeId: "a", portId: "top-3" } }, "links[0].source.portId"],
    ["unknown target port", { target: { nodeId: "b", portId: "" } }, "links[0].target.portId"],
    ["a port linked to itself", { target: A_RIGHT }, "links[0].target"],
  ])("should report a link with %s", (_name, patch, path) => {
    expect(getIssues(patchLink(patch))).toMatchObject([{ path, id: "l1" }]);
  });

  it.each([
    ["the same direction", A_RIGHT, B_LEFT],
    ["the opposite direction", B_LEFT, A_RIGHT],
  ])("should report a second link between the same ports in %s", (_name, source, target) => {
    expect(getIssues(addLink(source, target))).toEqual([
      {
        path: "links[2]",
        id: "l3",
        message: 'links[2] (id "l3"): duplicate link, links[0] already joins these ports',
      },
    ]);
  });

  it.each([
    ["pan.x", { pan: { x: Number.NaN, y: 0 }, zoom: 1 }],
    ["pan.y", { pan: { x: 0, y: Number.POSITIVE_INFINITY }, zoom: 1 }],
    ["zoom", { pan: { x: 0, y: 0 }, zoom: Number.POSITIVE_INFINITY }],
  ])("should report a viewport with non-finite %s", (key, viewport) => {
    expect(getIssues({ ...createDiagram(), viewport }).map((issue) => issue.path)).toEqual([`viewport.${key}`]);
  });

  it.each([
    [0.1, 0.25],
    [-1, 0.25],
    [0.25, 0.25],
    [4, 4],
    [9, 4],
  ])("should turn zoom %d into %d without changing the input", (zoom, expected) => {
    const diagram: Diagram = { ...createDiagram(), viewport: { pan: { x: 1, y: 2 }, zoom } };

    expect(normalizeDiagram(diagram, createRules()).viewport).toEqual({ pan: { x: 1, y: 2 }, zoom: expected });
    expect(diagram.viewport?.zoom).toBe(zoom);
  });

  it("should list problems of the types, nodes, links and viewport in one error", () => {
    const diagram: Diagram = {
      ...patchNode({ type: "missing", x: Number.NaN }),
      links: [{ id: "a", source: { nodeId: "zzz", portId: "top-1" }, target: B_LEFT }],
      viewport: { pan: { x: Number.NaN, y: 0 }, zoom: 1 },
    };

    const { issues, message } = getError(diagram, createRules({ width: 7 }));

    expect(issues.map((issue) => issue.path)).toEqual([
      "nodeTypes[0].width",
      "links[0].id",
      "nodes[0].type",
      "nodes[0].x",
      "links[0].source.nodeId",
      "viewport.pan.x",
    ]);
    expect(message).toBe(`Invalid diagram (6 issues):\n${issues.map((issue) => `- ${issue.message}`).join("\n")}`);
  });

  it("should not pluralize a single issue", () => {
    expect(getError(patchNode({ type: "missing" })).message).toMatch("Invalid diagram (1 issue):");
  });
});
