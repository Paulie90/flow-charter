import { type Diagram, type DiagramNode, DiagramValidationError, type Edge, validateDiagram } from "index";
import { describe, expect, it } from "vitest";

interface Patch {
  nodes?: Record<number, Partial<DiagramNode>>;
  edges?: Record<number, Partial<Edge>>;
}

const INVALID_CASES: [name: string, patch: Patch, path: string][] = [
  ["empty node id", { nodes: { 0: { id: "" } } }, "nodes[0].id"],
  ["empty node type", { nodes: { 0: { type: "" } } }, "nodes[0].type"],
  ["NaN y", { nodes: { 0: { y: Number.NaN } } }, "nodes[0].y"],
  ["Infinity x", { nodes: { 0: { x: Number.POSITIVE_INFINITY } } }, "nodes[0].x"],
  ["NaN width", { nodes: { 0: { width: Number.NaN } } }, "nodes[0].width"],
  ["Infinity height", { nodes: { 0: { height: Number.POSITIVE_INFINITY } } }, "nodes[0].height"],
  ["zero width", { nodes: { 0: { width: 0 } } }, "nodes[0].width"],
  ["negative height", { nodes: { 0: { height: -1 } } }, "nodes[0].height"],
  ["empty edge id", { edges: { 0: { id: "" } } }, "edges[0].id"],
  ["unknown source", { edges: { 0: { source: "zzz" } } }, "edges[0].source"],
  ["unknown target", { edges: { 0: { target: "zzz" } } }, "edges[0].target"],
  ["empty source", { edges: { 0: { source: "" } } }, "edges[0].source"],
];

const DUPLICATE_ID_CASES: [name: string, patch: Patch, path: string, id: string, first: string][] = [
  ["node and node", { nodes: { 1: { id: "a" } } }, "nodes[1].id", "a", "nodes[0]"],
  ["edge and edge", { edges: { 1: { id: "e1" } } }, "edges[1].id", "e1", "edges[0]"],
  ["node and edge", { edges: { 0: { id: "b" } } }, "edges[0].id", "b", "nodes[1]"],
];

function createValidDiagram(): Diagram {
  return {
    version: 1,
    nodes: [
      {
        id: "a",
        type: "start",
        x: -10,
        y: -20.5,
        width: 100,
        height: 40,
        label: "A",
        data: { n: 1 },
      },
      { id: "b", type: "step", x: 200, y: 0, width: 120, height: 40 },
    ],
    edges: [
      { id: "e1", source: "a", target: "b", label: "yes", type: "main" },
      {
        id: "e2",
        source: "b",
        target: "b",
        style: { arrow: "none", className: "loop" },
      },
    ],
  };
}

function createBrokenDiagram({ nodes = {}, edges = {} }: Patch) {
  const diagram = createValidDiagram();

  return {
    ...diagram,
    nodes: diagram.nodes.map((node, index) => ({ ...node, ...nodes[index] })),
    edges: diagram.edges.map((edge, index) => ({ ...edge, ...edges[index] })),
  };
}

function catchError(action: () => unknown) {
  try {
    action();
  } catch (error) {
    return error;
  }

  throw new Error("expected the action to throw");
}

function getThrownIssues(diagram: Diagram) {
  const error = catchError(() => validateDiagram(diagram));

  expect(error).toBeInstanceOf(DiagramValidationError);

  return (error as DiagramValidationError).issues;
}

function noop(_value: unknown) {}

describe("validateDiagram", () => {
  it("should not throw for a valid diagram (self-loop, optional fields, negative x/y)", () => {
    expect(() => validateDiagram(createValidDiagram())).not.toThrow();
  });

  it("should accept an empty diagram", () => {
    const empty: Diagram = { version: 1, nodes: [], edges: [] };

    expect(() => validateDiagram(empty)).not.toThrow();
  });

  it.each(INVALID_CASES)("should report %s", (_name, patch, path) => {
    const issues = getThrownIssues(createBrokenDiagram(patch));

    // an empty node id also breaks the edges that point to it
    expect(issues.map((issue) => issue.path)).toContain(path);
  });

  it.each(DUPLICATE_ID_CASES)("should report duplicate id: %s", (_name, patch, path, id, first) => {
    const issue = getThrownIssues(createBrokenDiagram(patch)).find((candidate) => candidate.path === path);

    expect(issue).toMatchObject({ id });
    expect(issue?.message).toContain(`id "${id}"`);
    expect(issue?.message).toContain(first);
  });

  it("should put the path and the id in messages", () => {
    const [issue] = getThrownIssues(createBrokenDiagram({ nodes: { 1: { width: 0 } } }));

    expect(issue).toEqual({
      path: "nodes[1].width",
      id: "b",
      message: 'nodes[1] (id "b"): width must be a finite number greater than 0',
    });
  });

  it("should give one error with all issues for several problems", () => {
    const diagram = createBrokenDiagram({
      nodes: { 0: { width: -5 }, 1: { x: Number.NaN } },
      edges: { 0: { target: "missing" }, 1: { id: "a" } },
    });

    const error = catchError(() => validateDiagram(diagram));

    expect(error).toBeInstanceOf(DiagramValidationError);

    const { issues, message } = error as DiagramValidationError;

    expect(issues.map((issue) => issue.path)).toEqual([
      "nodes[0].width",
      "nodes[1].x",
      "edges[0].target",
      "edges[1].id",
    ]);
    expect(issues.map((issue) => issue.id)).toEqual(["a", "b", "e1", "a"]);
    expect(message.startsWith("Invalid diagram (4 issues):")).toBe(true);
    for (const issue of issues) expect(message).toContain(issue.message);
  });

  it("should not pluralize a single issue", () => {
    const diagram = createBrokenDiagram({ nodes: { 0: { width: 0 } } });

    expect(() => validateDiagram(diagram)).toThrow(/^Invalid diagram \(1 issue\):/);
  });

  it("should accept an equal diagram after a JSON round trip", () => {
    const diagram = createValidDiagram();

    const restored: Diagram = JSON.parse(JSON.stringify(diagram));

    expect(restored).toEqual(diagram);
    expect(() => validateDiagram(restored)).not.toThrow();
  });
});

describe("types", () => {
  it("should not compile wrong shapes", () => {
    // @ts-expect-error version must be 1
    noop({ version: 2, nodes: [], edges: [] } satisfies Diagram);
    // @ts-expect-error validateDiagram takes a Diagram, not any value
    noop(() => validateDiagram("text"));
    noop({
      version: 1,
      // @ts-expect-error node without width
      nodes: [{ id: "a", type: "t", x: 0, y: 0, height: 1 }],
      edges: [],
    } satisfies Diagram);
  });
});
