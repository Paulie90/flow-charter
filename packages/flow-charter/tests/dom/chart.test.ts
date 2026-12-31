import type { GestureSlot } from "chart/createGestureSlot";
import {
  type Chart,
  type ChartEvents,
  type ChartOptions,
  createChart,
  type Diagram,
  type DiagramLink,
  type DiagramNode,
  DiagramValidationError,
  type NewLink,
  type NewNode,
  type NodeType,
  type PortRef,
  type VetoAction,
  VetoError,
} from "flow-charter";
import { createTextMeasurer } from "renderer/createTextMeasurer";
import { afterEach, describe, expect, it, type Mock, vi } from "vitest";
import { createFakeTextMeasurer } from "../createFakeTextMeasurer";

const slots = vi.hoisted((): GestureSlot[] => []);

vi.mock("renderer/createTextMeasurer", () => ({
  createTextMeasurer: vi.fn(() => createFakeTextMeasurer()),
}));
// no gesture of the user exists yet, so the tests start one in the slot of the chart
vi.mock("chart/createGestureSlot", async (importOriginal) => {
  const original = await importOriginal<typeof import("chart/createGestureSlot")>();

  return {
    createGestureSlot: (): GestureSlot => {
      const slot = original.createGestureSlot();
      slots.push(slot);

      return slot;
    },
  };
});

const NODE_TYPES: NodeType[] = [{ id: "task", label: "Task", shape: "rect", width: 120, height: 60 }];
const DEFAULT_VIEWPORT = { pan: { x: 0, y: 0 }, zoom: 1 };
const DATA = { owner: "host" };
const A_RIGHT: PortRef = { nodeId: "a", portId: "right-1" };
const B_LEFT: PortRef = { nodeId: "b", portId: "left-1" };
const B_RIGHT: PortRef = { nodeId: "b", portId: "right-1" };
const C_LEFT: PortRef = { nodeId: "c", portId: "left-1" };
const C_TOP: PortRef = { nodeId: "c", portId: "top-1" };
const EVENTS: (keyof ChartEvents)[] = [
  "node:add",
  "node:remove",
  "node:drop",
  "node:rename",
  "link:add",
  "link:remove",
  "link:reconnect",
  "link:rename",
  "selection:change",
  "diagram:load",
];

interface Fixture {
  chart: Chart;
  container: HTMLDivElement;
  /** Name and payload of every event, in the order they were sent. */
  events: [keyof ChartEvents, unknown][];
}

const fixtures: Fixture[] = [];
const containers: HTMLDivElement[] = [];

/** a → b → c in a row; `b` has two links. */
function createDiagram(): Diagram {
  return {
    version: 1,
    nodes: [
      { id: "a", type: "task", name: "A", x: 0, y: 0, data: DATA },
      { id: "b", type: "task", name: "B", x: 200, y: 0 },
      { id: "c", type: "task", x: 400, y: 0 },
    ],
    links: [
      { id: "ab", source: A_RIGHT, target: B_LEFT, name: "yes", data: DATA },
      { id: "bc", source: B_RIGHT, target: C_LEFT },
    ],
  };
}

function createContainer(): HTMLDivElement {
  const container = document.createElement("div");
  document.body.append(container);
  containers.push(container);

  return container;
}

function createFixture(options: Partial<ChartOptions> = {}): Fixture {
  const container = createContainer();
  const chart = createChart({ container, nodeTypes: NODE_TYPES, diagram: createDiagram(), ...options });
  const fixture: Fixture = {
    chart,
    container,
    events: [],
  };

  for (const name of EVENTS) chart.on(name, (payload) => fixture.events.push([name, payload]));
  fixtures.push(fixture);

  return fixture;
}

function getNames({ events }: Fixture): (keyof ChartEvents)[] {
  return events.map(([name]) => name);
}

function getNode(chart: Chart, id: string): DiagramNode {
  const node = chart.getState().nodes.find((candidate) => candidate.id === id);
  if (!node) throw new Error(`No node ${id}`);

  return node;
}

function getLink(chart: Chart, id: string): DiagramLink {
  const link = chart.getState().links.find((candidate) => candidate.id === id);
  if (!link) throw new Error(`No link ${id}`);

  return link;
}

function getIds(items: { id: string }[]): string[] {
  return items.map(({ id }) => id);
}

/** The gesture slot of the newest chart. */
function getSlot(): GestureSlot {
  const slot = slots.at(-1);
  if (!slot) throw new Error("No chart");

  return slot;
}

/** Starts a gesture in the newest chart and returns its `cancel`. */
function startGesture(...ids: string[]): Mock<() => void> {
  const cancel = vi.fn<() => void>();

  getSlot().start({ ids, cancel });

  return cancel;
}

/** Overwrites every value a copy has to protect, also the nested ones; `data` belongs to the host. */
function spoil(value: unknown): void {
  if (typeof value !== "object" || value === null) return;

  for (const key of Object.keys(value)) {
    const entry: unknown = Reflect.get(value, key);
    if (key === "data") continue;

    if (typeof entry === "object") spoil(entry);
    else Reflect.set(value, key, "spoiled");
  }
}

/** Expects the change to reject and to leave the state and the listeners alone. */
async function expectRejected(fixture: Fixture, change: () => Promise<unknown>, message: string): Promise<void> {
  const before = fixture.chart.getState();

  await expect(change()).rejects.toThrow(message);

  expect(fixture.chart.getState()).toEqual(before);
  expect(fixture.events).toEqual([]);
}

afterEach(() => {
  for (const { chart } of fixtures.splice(0)) chart.destroy();
  for (const container of containers.splice(0)) container.remove();

  slots.length = 0;
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("createChart", () => {
  it("should draw the diagram at once", () => {
    const { container } = createFixture();

    expect(container.querySelectorAll(".fc-chart > svg .fc-node")).toHaveLength(3);
    expect(container.querySelectorAll(".fc-link")).toHaveLength(2);
    expect(container.querySelector(".fc-chart--readonly")).toBeNull();
  });

  it("should start empty with the default viewport", () => {
    const container = createContainer();

    const chart = createChart({ container, nodeTypes: NODE_TYPES });

    expect(chart.getState()).toEqual({ version: 1, nodes: [], links: [], viewport: DEFAULT_VIEWPORT });
    expect(chart.getSelection()).toBeNull();
    chart.destroy();
  });

  it.each<[string, Partial<ChartOptions>, number]>([
    [
      "the zoom of the diagram",
      { maxZoom: 2, diagram: { ...createDiagram(), viewport: { pan: { x: 5, y: 6 }, zoom: 9 } } },
      2,
    ],
    ["the default zoom", { minZoom: 1.5 }, 1.5],
    [
      "a high zoom without given limits",
      { diagram: { ...createDiagram(), viewport: { pan: { x: 0, y: 0 }, zoom: 9 } } },
      4,
    ],
    [
      "a low zoom without given limits",
      { diagram: { ...createDiagram(), viewport: { pan: { x: 0, y: 0 }, zoom: 0.01 } } },
      0.25,
    ],
  ])("should clamp %s to the limits", (_name, options, zoom) => {
    const { chart } = createFixture(options);

    expect(chart.getState().viewport?.zoom).toBe(zoom);
  });

  it("should throw every problem and draw nothing", () => {
    const container = createContainer();
    const diagram: Diagram = { ...createDiagram(), links: [{ id: "a", source: A_RIGHT, target: A_RIGHT }] };
    const create = (): Chart =>
      createChart({
        container,
        nodeTypes: [{ id: "task", label: "Task", shape: "rect", width: 7, height: 60 }],
        diagram,
      });

    expect(create).toThrow(DiagramValidationError);
    expect(create).toThrow("Invalid diagram (3 issues)");
    expect(container.childElementCount).toBe(0);
  });

  it("should throw for a container outside the document", () => {
    const container = document.createElement("div");

    expect(() => createChart({ container, nodeTypes: NODE_TYPES })).toThrow(
      "Container must be attached to the document",
    );
    expect(container.childElementCount).toBe(0);
  });

  it("should remove its element when the first drawing fails", () => {
    const container = createContainer();
    vi.mocked(createTextMeasurer).mockReturnValueOnce({
      ...createFakeTextMeasurer(),
      measureText: () => {
        throw new Error("no layout");
      },
    });

    expect(() => createChart({ container, nodeTypes: NODE_TYPES, diagram: createDiagram() })).toThrow("no layout");
    expect(container.childElementCount).toBe(0);
  });

  it("should keep the node types it was created with", async () => {
    const nodeTypes = NODE_TYPES.map((type) => ({ ...type }));
    const fixture = createFixture({ nodeTypes });

    for (const type of nodeTypes) type.id = "renamed";
    nodeTypes.push({ id: "late", label: "Late", shape: "rect", width: 120, height: 60 });

    await expectRejected(
      fixture,
      () => fixture.chart.createNode({ type: "late", x: 0, y: 200 }),
      'unknown node type "late"',
    );
    await expect(fixture.chart.createNode({ type: "task", x: 0, y: 200 })).resolves.toMatchObject({ type: "task" });
  });

  it("should keep two charts independent", async () => {
    const first = createFixture();
    const second = createFixture();

    await first.chart.removeNode("a");
    first.chart.select("b");

    expect(getIds(second.chart.getState().nodes)).toEqual(["a", "b", "c"]);
    expect(second.chart.getSelection()).toBeNull();
    expect(second.events).toEqual([]);
  });
});

describe("createNode", () => {
  it("should add a snapped node and send node:add", async () => {
    const { chart, events } = createFixture();

    const node = await chart.createNode({ id: "d", type: "task", name: "D", x: 11, y: 191, data: DATA });

    expect(node).toEqual({ id: "d", type: "task", name: "D", x: 20, y: 200, data: DATA });
    expect(node.data).toBe(DATA);
    expect(getNode(chart, "d")).toEqual(node);
    expect(events).toEqual([["node:add", { node, source: "api" }]]);
  });

  it("should generate an id", async () => {
    const { chart } = createFixture();
    vi.stubGlobal("crypto", { randomUUID: () => "generated" });

    await expect(chart.createNode({ type: "task", x: 0, y: 200 })).resolves.toMatchObject({ id: "generated" });
  });

  it("should put the node on the nearest free position", async () => {
    const { chart, events } = createFixture();

    const node = await chart.createNode({ id: "d", type: "task", x: 0, y: 0 });

    expect(node).toMatchObject({ x: 0, y: -80 });
    expect(events).toEqual([["node:add", { node, source: "api" }]]);
  });

  it.each<[string, NewNode, string]>([
    ["an unknown type", { type: "nope", x: 0, y: 0 }, 'unknown node type "nope"'],
    ["the id of a node", { id: "a", type: "task", x: 0, y: 0 }, "duplicate id"],
    ["the id of a link", { id: "ab", type: "task", x: 0, y: 0 }, "duplicate id"],
    ["an empty id", { id: "", type: "task", x: 0, y: 0 }, "id must be a non-empty string"],
    ["x of NaN", { type: "task", x: Number.NaN, y: 0 }, "x must be a finite number"],
    ["an infinite y", { type: "task", x: 0, y: Number.POSITIVE_INFINITY }, "y must be a finite number"],
  ])("should reject %s", async (_name, node, message) => {
    const fixture = createFixture();

    await expectRejected(fixture, () => fixture.chart.createNode(node), message);
  });
});

describe("moveNode", () => {
  it("should move the node to the snapped position and send node:drop", async () => {
    const { chart, events } = createFixture();
    const previous = getNode(chart, "a");

    const node = await chart.moveNode("a", { x: 9, y: 111 });

    expect(node).toEqual({ ...previous, x: 0, y: 120 });
    expect(getNode(chart, "a")).toEqual(node);
    expect(events).toEqual([["node:drop", { node, previous, source: "api" }]]);
  });

  it("should put the node on the nearest free position", async () => {
    const { chart } = createFixture();

    await expect(chart.moveNode("a", { x: 200, y: 0 })).resolves.toMatchObject({ x: 200, y: -80 });
  });

  it("should send nothing when the node stays", async () => {
    const { chart, events } = createFixture();

    const node = await chart.moveNode("a", { x: 4, y: -3 });

    expect(node).toEqual(getNode(chart, "a"));
    expect(events).toEqual([]);
  });

  it("should take only x and y of the position", async () => {
    const { chart } = createFixture();

    const node = await chart.moveNode("a", { ...getNode(chart, "b"), y: 200 });

    expect(node).toEqual({ id: "a", type: "task", name: "A", x: 200, y: 200, data: DATA });
  });

  it.each<[string, string, number, string]>([
    ["an unknown node", "x", 0, 'Unknown node "x"'],
    ["a link", "ab", 0, 'Unknown node "ab"'],
    ["x of NaN", "a", Number.NaN, "x must be a finite number"],
  ])("should reject %s", async (_name, id, x, message) => {
    const fixture = createFixture();

    await expectRejected(fixture, () => fixture.chart.moveNode(id, { x, y: 0 }), message);
  });
});

describe("renameNode", () => {
  it("should rename the node and send node:rename", async () => {
    const { chart, events } = createFixture();
    const previous = getNode(chart, "a");

    const node = await chart.renameNode("a", "Start");

    expect(node).toEqual({ ...previous, name: "Start" });
    expect(getNode(chart, "a")).toEqual(node);
    expect(events).toEqual([["node:rename", { node, previous, source: "api" }]]);
  });

  it.each([
    ["a", "A"],
    // no name is the same as an empty one
    ["c", ""],
  ])("should send nothing when the name of %s does not change", async (id, name) => {
    const { chart, events } = createFixture();

    const node = await chart.renameNode(id, name);

    expect(node).toEqual(getNode(chart, id));
    expect(events).toEqual([]);
  });

  it("should reject an unknown node", async () => {
    const fixture = createFixture();

    await expectRejected(fixture, () => fixture.chart.renameNode("x", "X"), 'Unknown node "x"');
  });
});

describe("removeNode", () => {
  it("should remove the node with its links and send link:remove before node:remove", async () => {
    const { chart, container, events } = createFixture();
    const node = getNode(chart, "b");
    const [ab, bc] = chart.getState().links;

    await expect(chart.removeNode("b")).resolves.toBeUndefined();

    expect(getIds(chart.getState().nodes)).toEqual(["a", "c"]);
    expect(chart.getState().links).toEqual([]);
    expect(events).toEqual([
      ["link:remove", { link: ab, source: "api" }],
      ["link:remove", { link: bc, source: "api" }],
      ["node:remove", { node, source: "api" }],
    ]);
    await vi.waitFor(() => expect(container.querySelectorAll(".fc-node, .fc-link")).toHaveLength(2));
  });

  it("should reject an unknown node", async () => {
    const fixture = createFixture();

    await expectRejected(fixture, () => fixture.chart.removeNode("ab"), 'Unknown node "ab"');
  });
});

describe("createLink", () => {
  it("should add a link and send link:add", async () => {
    const { chart, events } = createFixture();

    const link = await chart.createLink({ id: "ac", source: A_RIGHT, target: C_TOP, name: "no", data: DATA });

    expect(link).toEqual({ id: "ac", source: A_RIGHT, target: C_TOP, name: "no", data: DATA });
    expect(link.data).toBe(DATA);
    expect(getLink(chart, "ac")).toEqual(link);
    expect(events).toEqual([["link:add", { link, source: "api" }]]);
  });

  it("should generate an id", async () => {
    const { chart } = createFixture();
    vi.stubGlobal("crypto", { randomUUID: () => "generated" });

    await expect(chart.createLink({ source: A_RIGHT, target: C_TOP })).resolves.toMatchObject({ id: "generated" });
  });

  it.each<[string, NewLink, string]>([
    ["the same ports", { source: A_RIGHT, target: B_LEFT }, "duplicate link"],
    ["the same ports the other way", { source: B_LEFT, target: A_RIGHT }, "duplicate link"],
    ["one port twice", { source: A_RIGHT, target: A_RIGHT }, "a port cannot be linked to itself"],
    ["an unknown node", { source: A_RIGHT, target: { nodeId: "x", portId: "top-1" } }, '"x" does not match any node'],
    ["the id of a node", { id: "a", source: A_RIGHT, target: C_TOP }, "duplicate id"],
  ])("should reject %s", async (_name, link, message) => {
    const fixture = createFixture();

    await expectRejected(fixture, () => fixture.chart.createLink(link), message);
  });
});

describe("removeLink", () => {
  it("should remove the link and send link:remove", async () => {
    const { chart, events } = createFixture();
    const link = getLink(chart, "ab");

    await expect(chart.removeLink("ab")).resolves.toBeUndefined();

    expect(getIds(chart.getState().links)).toEqual(["bc"]);
    expect(events).toEqual([["link:remove", { link, source: "api" }]]);
  });

  it("should reject an unknown link", async () => {
    const fixture = createFixture();

    await expectRejected(fixture, () => fixture.chart.removeLink("a"), 'Unknown link "a"');
  });
});

describe("reconnectLink", () => {
  it.each<[string, Partial<Pick<DiagramLink, "source" | "target">>]>([
    ["the source", { source: C_TOP }],
    ["the target", { target: C_TOP }],
    ["both ends, swapped", { source: B_LEFT, target: A_RIGHT }],
    ["the target to another port of its node", { target: { nodeId: "b", portId: "top-1" } }],
    ["the target to the same port of another node", { target: C_LEFT }],
  ])("should move %s and send link:reconnect", async (_name, ends) => {
    const { chart, events } = createFixture();
    const previous = getLink(chart, "ab");

    const link = await chart.reconnectLink("ab", ends);

    expect(link).toEqual({ ...previous, ...ends });
    expect(getLink(chart, "ab")).toEqual(link);
    expect(events).toEqual([["link:reconnect", { link, previous, source: "api" }]]);
  });

  it.each<[string, Partial<Pick<DiagramLink, "source" | "target">>]>([
    ["no ends", {}],
    ["the same ends", { source: { ...A_RIGHT }, target: { ...B_LEFT } }],
  ])("should send nothing for %s", async (_name, ends) => {
    const { chart, events } = createFixture();

    const link = await chart.reconnectLink("ab", ends);

    expect(link).toEqual(getLink(chart, "ab"));
    expect(events).toEqual([]);
  });

  it.each<[string, string, Partial<Pick<DiagramLink, "source" | "target">>, string]>([
    ["an unknown link", "x", {}, 'Unknown link "x"'],
    ["ports of another link", "ab", { source: C_LEFT, target: B_RIGHT }, "duplicate link"],
    ["one port twice", "ab", { target: A_RIGHT }, "a port cannot be linked to itself"],
    ["an unknown node", "ab", { target: { nodeId: "x", portId: "top-1" } }, '"x" does not match any node'],
  ])("should reject %s", async (_name, id, ends, message) => {
    const fixture = createFixture();

    await expectRejected(fixture, () => fixture.chart.reconnectLink(id, ends), message);
  });
});

describe("renameLink", () => {
  it("should rename the link and send link:rename", async () => {
    const { chart, events } = createFixture();
    const previous = getLink(chart, "ab");

    const link = await chart.renameLink("ab", "");

    expect(link).toEqual({ ...previous, name: "" });
    expect(getLink(chart, "ab")).toEqual(link);
    expect(events).toEqual([["link:rename", { link, previous, source: "api" }]]);
  });

  it.each([
    ["ab", "yes"],
    ["bc", ""],
  ])("should send nothing when the name of %s does not change", async (id, name) => {
    const { chart, events } = createFixture();

    const link = await chart.renameLink(id, name);

    expect(link).toEqual(getLink(chart, id));
    expect(events).toEqual([]);
  });

  it("should reject an unknown link", async () => {
    const fixture = createFixture();

    await expectRejected(fixture, () => fixture.chart.renameLink("x", "X"), 'Unknown link "x"');
  });
});

describe("queue of changes", () => {
  it("should apply a change only after the call returns", async () => {
    const { chart } = createFixture();

    const change = chart.removeNode("a");

    expect(getIds(chart.getState().nodes)).toEqual(["a", "b", "c"]);
    await change;
    expect(getIds(chart.getState().nodes)).toEqual(["b", "c"]);
  });

  it("should run the changes in the order of the calls, also after a rejected one", async () => {
    const fixture = createFixture();
    const { chart } = fixture;

    const changes = [
      chart.createNode({ id: "d", type: "task", x: 0, y: 200 }),
      chart.renameNode("x", "X"),
      chart.renameNode("d", "D"),
      chart.removeNode("a"),
    ];
    const results = await Promise.allSettled(changes);

    expect(results.map(({ status }) => status)).toEqual(["fulfilled", "rejected", "fulfilled", "fulfilled"]);
    expect(getNames(fixture)).toEqual(["node:add", "node:rename", "link:remove", "node:remove"]);
    expect(getNode(chart, "d").name).toBe("D");
  });

  it("should take the arguments as they were at the call", async () => {
    const { chart } = createFixture();
    const node: NewNode = { id: "d", type: "task", x: 0, y: 200 };
    const position = { x: 200, y: 200 };
    const link: NewLink = { id: "ac", source: { ...A_RIGHT }, target: { ...C_TOP } };
    const ends: { source: PortRef; target: PortRef } = {
      source: { nodeId: "b", portId: "top-2" },
      target: { nodeId: "a", portId: "top-2" },
    };
    const diagram = createDiagram();

    const changes = [
      chart.createNode(node),
      chart.moveNode("a", position),
      chart.createLink(link),
      chart.reconnectLink("bc", ends),
    ];
    node.x = 600;
    position.x = 600;
    link.target.nodeId = "x";
    ends.source.nodeId = "x";
    ends.target.nodeId = "x";
    await Promise.all(changes);

    expect(getNode(chart, "d").x).toBe(0);
    expect(getNode(chart, "a").x).toBe(200);
    expect(getLink(chart, "ac").target).toEqual(C_TOP);
    expect(getLink(chart, "bc")).toMatchObject({
      source: { nodeId: "b", portId: "top-2" },
      target: { nodeId: "a", portId: "top-2" },
    });

    const loaded = chart.load(diagram);
    diagram.nodes.length = 0;
    await loaded;

    expect(getIds(chart.getState().nodes)).toEqual(["a", "b", "c"]);
  });
});

describe("copies", () => {
  it("should not let the state be changed through results, payloads or getState()", async () => {
    const { chart } = createFixture();
    const payloads: DiagramLink[] = [];
    chart.on("link:reconnect", ({ link, previous }) => payloads.push(link, previous));

    const node = await chart.renameNode("a", "Start");
    const link = await chart.reconnectLink("ab", { target: C_TOP });
    const state = chart.getState();
    const expected = structuredClone(state);
    node.x = 999;
    for (const changed of [link, ...payloads, ...state.links]) changed.source.nodeId = "x";
    for (const changed of state.nodes) changed.x = 999;
    state.nodes.length = 0;
    if (state.viewport) state.viewport.pan.x = 999;

    expect(chart.getState()).toEqual(expected);
  });

  it("should not let the state be changed through the payload of diagram:load", async () => {
    const { chart } = createFixture();
    chart.on("diagram:load", spoil);

    await chart.load(createDiagram());

    expect(chart.getState()).toEqual({ ...createDiagram(), viewport: DEFAULT_VIEWPORT });
  });

  it("should hand the data of the host on by reference", async () => {
    const { chart } = createFixture();

    await chart.renameNode("a", "Start");

    expect(getNode(chart, "a").data).toBe(DATA);
    expect(getLink(chart, "ab").data).toBe(DATA);
  });
});

describe("select", () => {
  it("should select a node, a link and nothing", () => {
    const { chart, events } = createFixture();

    chart.select("a");
    expect(chart.getSelection()).toEqual({ kind: "node", id: "a" });
    chart.select("ab");
    expect(chart.getSelection()).toEqual({ kind: "link", id: "ab" });
    chart.select(null);
    expect(chart.getSelection()).toBeNull();

    expect(events).toEqual([
      ["selection:change", { selection: { kind: "node", id: "a" }, source: "api" }],
      ["selection:change", { selection: { kind: "link", id: "ab" }, source: "api" }],
      ["selection:change", { selection: null, source: "api" }],
    ]);
  });

  it("should send nothing for the selected element, an unknown id or nothing twice", () => {
    const { chart, events } = createFixture();

    chart.select(null);
    chart.select("x");
    chart.select("a");
    chart.select("a");
    chart.select("x");

    expect(chart.getSelection()).toEqual({ kind: "node", id: "a" });
    expect(events).toHaveLength(1);
  });

  it("should return a copy of the selection", () => {
    const { chart } = createFixture();
    chart.select("a");

    const selection = chart.getSelection();
    if (selection) selection.id = "x";

    expect(chart.getSelection()).toEqual({ kind: "node", id: "a" });
  });

  it.each<[string, (chart: Chart) => Promise<void>, (keyof ChartEvents)[]]>([
    ["a", (chart) => chart.removeNode("a"), ["link:remove", "node:remove", "selection:change"]],
    ["ab", (chart) => chart.removeLink("ab"), ["link:remove", "selection:change"]],
    ["bc", (chart) => chart.removeNode("c"), ["link:remove", "node:remove", "selection:change"]],
  ])("should clear the selection of %s when it is removed", async (id, remove, names) => {
    const fixture = createFixture();
    fixture.chart.select(id);
    fixture.events.length = 0;

    await remove(fixture.chart);

    expect(fixture.chart.getSelection()).toBeNull();
    expect(getNames(fixture)).toEqual(names);
    expect(fixture.events.at(-1)).toEqual(["selection:change", { selection: null, source: "api" }]);
  });

  it("should keep the selection when another element is removed", async () => {
    const fixture = createFixture();
    fixture.chart.select("c");
    fixture.events.length = 0;

    await fixture.chart.removeNode("a");
    await fixture.chart.removeLink("bc");

    expect(fixture.chart.getSelection()).toEqual({ kind: "node", id: "c" });
    expect(getNames(fixture)).not.toContain("selection:change");
  });

  it("should send the selection of the moment after the removal events", async () => {
    const { chart, events } = createFixture();
    chart.select("a");
    chart.on("node:remove", () => chart.select("b"));
    events.length = 0;

    await chart.removeNode("a");

    expect(events.at(-1)).toEqual(["selection:change", { selection: { kind: "node", id: "b" }, source: "api" }]);
  });
});

describe("load", () => {
  it("should replace the diagram and send diagram:load", async () => {
    const { chart, events } = createFixture();
    const previous = chart.getState();
    const next: Diagram = {
      version: 1,
      nodes: [{ id: "z", type: "task", x: 7, y: 7, data: DATA }],
      links: [],
      viewport: { pan: { x: 1, y: 2 }, zoom: 2 },
    };

    await chart.load(next);

    expect(chart.getState()).toEqual(next);
    expect(chart.getState().nodes[0]?.data).toBe(DATA);
    expect(events).toEqual([["diagram:load", { diagram: next, previous, source: "api" }]]);
  });

  it("should load what getState() returns", async () => {
    const { chart } = createFixture();
    const state = chart.getState();

    await chart.load(state);

    expect(chart.getState()).toEqual(state);
  });

  it("should use the default viewport and clamp the zoom", async () => {
    const { chart } = createFixture({ maxZoom: 2 });

    await chart.load({ ...createDiagram(), viewport: { pan: { x: 1, y: 2 }, zoom: 9 } });
    expect(chart.getState().viewport).toEqual({ pan: { x: 1, y: 2 }, zoom: 2 });

    await chart.load(createDiagram());
    expect(chart.getState().viewport).toEqual(DEFAULT_VIEWPORT);
  });

  it("should reject an invalid diagram, keep the old one and not cancel the gesture", async () => {
    const fixture = createFixture();
    const cancel = startGesture("a");
    const invalid: Diagram = { ...createDiagram(), nodes: [] };

    await expectRejected(fixture, () => fixture.chart.load(invalid), "does not match any node");
    await expect(fixture.chart.load(invalid)).rejects.toThrow(DiagramValidationError);
    expect(cancel).not.toHaveBeenCalled();
  });

  it.each(["a", "ab"])("should keep the selection of %s when the new diagram has it", async (id) => {
    const fixture = createFixture();
    fixture.chart.select(id);
    const selection = fixture.chart.getSelection();
    fixture.events.length = 0;

    await fixture.chart.load(createDiagram());

    expect(fixture.chart.getSelection()).toEqual(selection);
    expect(getNames(fixture)).toEqual(["diagram:load"]);
  });

  it.each<[string, Diagram]>([
    ["it is gone", { version: 1, nodes: [], links: [] }],
    ["its id belongs to another kind", { version: 1, nodes: [{ id: "ab", type: "task", x: 0, y: 0 }], links: [] }],
  ])("should clear the selection when %s", async (_name, diagram) => {
    const fixture = createFixture();
    fixture.chart.select("ab");
    fixture.events.length = 0;

    await fixture.chart.load(diagram);

    expect(fixture.chart.getSelection()).toBeNull();
    expect(getNames(fixture)).toEqual(["diagram:load", "selection:change"]);
  });
});

describe("events", () => {
  it("should report the exception of a listener and go on", async () => {
    const reportError = vi.fn();
    vi.stubGlobal("reportError", reportError);
    const { chart, events } = createFixture();
    const error = new Error("listener");
    const second = vi.fn();
    chart.on("link:remove", () => {
      throw error;
    });
    chart.on("link:remove", second);

    await expect(chart.removeNode("a")).resolves.toBeUndefined();

    expect(reportError).toHaveBeenCalledWith(error);
    expect(second).toHaveBeenCalledTimes(1);
    expect(events.map(([name]) => name)).toEqual(["link:remove", "node:remove"]);
  });

  it("should not call a removed listener", async () => {
    const { chart } = createFixture();
    const listener = vi.fn();
    const off = chart.on("node:rename", listener);

    off();
    await chart.renameNode("a", "Start");

    expect(listener).not.toHaveBeenCalled();
  });
});

describe("setReadOnly", () => {
  it("should set the class of the chart, not of the container of the host", () => {
    const { chart, container } = createFixture({ readOnly: true });
    const root = container.firstElementChild;

    expect(root?.classList).toContain("fc-chart--readonly");
    chart.setReadOnly(false);
    expect(root?.classList).not.toContain("fc-chart--readonly");
    chart.setReadOnly(true);
    expect(root?.classList).toContain("fc-chart--readonly");
    expect(container.className).toBe("");
  });

  it("should leave the methods working", async () => {
    const { chart } = createFixture({ readOnly: true });

    await chart.removeNode("a");

    expect(getIds(chart.getState().nodes)).toEqual(["b", "c"]);
  });
});

describe("gesture of the user", () => {
  it.each<[string, string, (chart: Chart) => unknown]>([
    ["removeNode() of its node", "a", (chart) => chart.removeNode("a")],
    ["removeNode() of a node of its link", "ab", (chart) => chart.removeNode("a")],
    ["removeLink() of its link", "ab", (chart) => chart.removeLink("ab")],
    ["moveNode() of its node", "a", (chart) => chart.moveNode("a", { x: 0, y: 200 })],
    ["load()", "a", (chart) => chart.load(createDiagram())],
    ["setReadOnly(true)", "a", (chart) => chart.setReadOnly(true)],
    ["destroy()", "a", (chart) => chart.destroy()],
  ])("should be cancelled by %s", async (_name, id, call) => {
    const { chart } = createFixture();
    const cancel = startGesture(id);

    await call(chart);

    expect(cancel).toHaveBeenCalledTimes(1);
  });

  it("should not be cancelled by changes that leave its element in place", async () => {
    const { chart } = createFixture();
    const cancel = startGesture("a", "ab");

    await chart.createNode({ id: "d", type: "task", x: 0, y: 200 });
    await chart.moveNode("a", { x: 0, y: 0 });
    await chart.moveNode("c", { x: 400, y: 200 });
    await chart.renameNode("a", "Start");
    await chart.renameLink("ab", "no");
    await chart.reconnectLink("ab", { target: C_TOP });
    await chart.removeLink("bc");
    await chart.removeNode("d");
    chart.setReadOnly(false);
    chart.select("a");

    expect(cancel).not.toHaveBeenCalled();
  });
});

describe("destroy", () => {
  it("should reject the queued and later changes", async () => {
    const { chart } = createFixture();

    const queued = chart.removeNode("a");
    chart.destroy();
    const later = [
      chart.createNode({ type: "task", x: 0, y: 0 }),
      chart.removeNode("a"),
      chart.moveNode("a", { x: 0, y: 0 }),
      chart.renameNode("a", "A"),
      chart.createLink({ source: A_RIGHT, target: C_TOP }),
      chart.removeLink("ab"),
      chart.reconnectLink("ab", {}),
      chart.renameLink("ab", ""),
      chart.load(createDiagram()),
    ];

    await Promise.all([queued, ...later].map((change) => expect(change).rejects.toThrow("Chart is destroyed")));
  });

  it.each<[string, (chart: Chart) => unknown]>([
    ["getState", (chart) => chart.getState()],
    ["getSelection", (chart) => chart.getSelection()],
    ["select", (chart) => chart.select("a")],
    ["setReadOnly", (chart) => chart.setReadOnly(true)],
    ["on", (chart) => chart.on("node:add", () => {})],
  ])("should make %s() throw", (_name, call) => {
    const { chart } = createFixture();

    chart.destroy();

    expect(() => call(chart)).toThrow("Chart is destroyed");
  });

  it("should remove only its element, once", () => {
    const container = createContainer();
    container.append(document.createElement("span"));
    const before = container.outerHTML;
    const chart = createChart({ container, nodeTypes: NODE_TYPES, diagram: createDiagram() });
    const off = chart.on("node:add", () => {});

    chart.destroy();

    expect(container.outerHTML).toBe(before);
    expect(() => chart.destroy()).not.toThrow();
    expect(off).not.toThrow();
  });

  it("should let a listener destroy the chart during a change", async () => {
    const fixture = createFixture();
    const { chart, container, events } = fixture;
    chart.select("a");
    events.length = 0;
    chart.on("link:remove", () => chart.destroy());

    await expect(chart.removeNode("a")).resolves.toBeUndefined();

    expect(getNames(fixture)).toEqual(["link:remove"]);
    expect(container.childElementCount).toBe(0);
  });
});

type CallbackName = Extract<keyof ChartOptions, `before${string}`>;

/** One change of each method, on the diagram of `createDiagram()`. */
interface VetoedChange {
  action: VetoAction;
  callback: CallbackName;
  run: (chart: Chart) => Promise<unknown>;
  /** The element of the change. */
  id: string;
  /** What the callback gets. */
  argument: unknown;
  /** The elements marked while the callback answers; none for a new element, which is not drawn yet. */
  pending: string[];
  events: (keyof ChartEvents)[];
}

const {
  nodes: [NODE_A, NODE_B],
  links: [LINK_AB, LINK_BC],
} = createDiagram();

const CHANGES: VetoedChange[] = [
  {
    action: "createNode",
    callback: "beforeNodeAdd",
    run: (chart) => chart.createNode({ id: "d", type: "task", x: 0, y: 0 }),
    id: "d",
    // the free position, not the requested one
    argument: { node: { id: "d", type: "task", x: 0, y: -80 }, source: "api" },
    pending: [],
    events: ["node:add"],
  },
  {
    action: "removeNode",
    callback: "beforeNodeRemove",
    run: (chart) => chart.removeNode("b"),
    id: "b",
    argument: { node: NODE_B, links: [LINK_AB, LINK_BC], source: "api" },
    pending: ["b", "ab", "bc"],
    events: ["link:remove", "link:remove", "node:remove"],
  },
  {
    action: "moveNode",
    callback: "beforeNodeMove",
    run: (chart) => chart.moveNode("a", { x: 9, y: 111 }),
    id: "a",
    argument: { node: { ...NODE_A, y: 120 }, previous: NODE_A, source: "api" },
    pending: ["a"],
    events: ["node:drop"],
  },
  {
    action: "renameNode",
    callback: "beforeNodeRename",
    run: (chart) => chart.renameNode("a", "Start"),
    id: "a",
    argument: { node: { ...NODE_A, name: "Start" }, previous: NODE_A, source: "api" },
    pending: ["a"],
    events: ["node:rename"],
  },
  {
    action: "createLink",
    callback: "beforeLinkAdd",
    run: (chart) => chart.createLink({ id: "ac", source: A_RIGHT, target: C_TOP }),
    id: "ac",
    argument: { link: { id: "ac", source: A_RIGHT, target: C_TOP }, source: "api" },
    pending: [],
    events: ["link:add"],
  },
  {
    action: "removeLink",
    callback: "beforeLinkRemove",
    run: (chart) => chart.removeLink("ab"),
    id: "ab",
    argument: { link: LINK_AB, source: "api" },
    pending: ["ab"],
    events: ["link:remove"],
  },
  {
    action: "reconnectLink",
    callback: "beforeLinkReconnect",
    run: (chart) => chart.reconnectLink("ab", { target: C_TOP }),
    id: "ab",
    argument: { link: { ...LINK_AB, target: C_TOP }, previous: LINK_AB, source: "api" },
    pending: ["ab"],
    events: ["link:reconnect"],
  },
  {
    action: "renameLink",
    callback: "beforeLinkRename",
    run: (chart) => chart.renameLink("ab", "no"),
    id: "ab",
    argument: { link: { ...LINK_AB, name: "no" }, previous: LINK_AB, source: "api" },
    pending: ["ab"],
    events: ["link:rename"],
  },
];

/** A `before*` callback that answers when the test tells it to. */
function createVeto(): {
  callback: Mock<(change: unknown) => Promise<boolean>>;
  /** Resolves when the callback is called. */
  asked: Promise<void>;
  answer: (value: boolean) => void;
} {
  let resolveAnswer = (_value: boolean): void => {};
  let resolveAsked = (): void => {};
  const asked = new Promise<void>((resolve) => {
    resolveAsked = resolve;
  });
  const callback = vi.fn((_change: unknown) => {
    resolveAsked();

    return new Promise<boolean>((resolve) => {
      resolveAnswer = resolve;
    });
  });

  return {
    callback,
    asked,
    answer: (value) => resolveAnswer(value),
  };
}

function waitForFrame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => resolve());
  });
}

/** The ids of the elements marked as pending, nodes first. */
function getPending({ container }: Fixture): (string | null)[] {
  const elements = container.querySelectorAll(".fc-node--pending, .fc-link--pending");

  return Array.from(
    elements,
    (element) => element.getAttribute("data-node-id") ?? element.getAttribute("data-link-id"),
  );
}

function isBusy({ container }: Fixture): boolean {
  return container.querySelector(".fc-chart--busy") !== null;
}

describe("veto", () => {
  it.each(CHANGES)("should ask $callback and apply the change it agrees to", async (change) => {
    const callback = vi.fn((_change: unknown) => true);
    const fixture = createFixture({ [change.callback]: callback });

    await change.run(fixture.chart);

    expect(callback).toHaveBeenCalledExactlyOnceWith(change.argument);
    expect(getNames(fixture)).toEqual(change.events);
  });

  it.each(CHANGES)("should reject $action and change nothing when $callback refuses", async (change) => {
    const fixture = createFixture({ [change.callback]: () => Promise.resolve(false) });
    const before = fixture.chart.getState();

    const result = change.run(fixture.chart);

    await expect(result).rejects.toBeInstanceOf(VetoError);
    await expect(result).rejects.toMatchObject({ action: change.action, id: change.id });
    expect(fixture.chart.getState()).toEqual(before);
    expect(fixture.events).toEqual([]);
  });

  it.each(CHANGES.flatMap((change) => [true, false].map((isAgreed) => ({ ...change, isAgreed }))))(
    "should mark the chart busy while $callback answers $isAgreed",
    async (change) => {
      const veto = createVeto();
      const fixture = createFixture({ [change.callback]: veto.callback });
      const before = fixture.chart.getState();

      const result = Promise.allSettled([change.run(fixture.chart)]);
      await veto.asked;
      await waitForFrame();

      expect(isBusy(fixture)).toBe(true);
      expect(getPending(fixture)).toEqual(change.pending);
      expect(fixture.chart.getState()).toEqual(before);
      if (!change.pending.length) {
        expect(fixture.container.querySelector(`[data-node-id="d"], [data-link-id="ac"]`)).toBeNull();
      }

      veto.answer(change.isAgreed);
      await result;
      await waitForFrame();

      expect(isBusy(fixture)).toBe(false);
      expect(getPending(fixture)).toEqual([]);
    },
  );

  it("should not ask for calls that change nothing, invalid arguments and load()", async () => {
    const callback = vi.fn(() => true);
    const { chart } = createFixture(Object.fromEntries(CHANGES.map((change) => [change.callback, callback])));
    const cancel = startGesture("c");

    await chart.moveNode("a", { x: 4, y: -3 });
    await chart.renameNode("a", "A");
    await chart.reconnectLink("ab", {});
    await chart.renameLink("ab", "yes");
    await expect(chart.removeNode("x")).rejects.toThrow('Unknown node "x"');
    await expect(chart.createNode({ type: "nope", x: 0, y: 0 })).rejects.toThrow("unknown node type");
    await expect(chart.createLink({ source: A_RIGHT, target: B_LEFT })).rejects.toThrow("duplicate link");
    expect(cancel).not.toHaveBeenCalled();
    await chart.load(createDiagram());

    expect(callback).not.toHaveBeenCalled();
  });

  it("should leave the gesture and the classes alone for a change without a callback", async () => {
    const fixture = createFixture({ beforeNodeRemove: () => false });
    const cancel = startGesture("c");

    const result = fixture.chart.renameNode("a", "Start");
    await waitForFrame();
    await result;

    expect(cancel).not.toHaveBeenCalled();
    expect(isBusy(fixture)).toBe(false);
    expect(getPending(fixture)).toEqual([]);
  });

  it("should make the next changes and load() wait, and go on after a refusal", async () => {
    const veto = createVeto();
    const fixture = createFixture({ beforeNodeRemove: veto.callback });
    const { chart } = fixture;
    const before = chart.getState();

    const results = Promise.allSettled([
      chart.removeNode("a"),
      chart.renameNode("b", "Next"),
      chart.load(createDiagram()),
    ]);
    await veto.asked;
    await waitForFrame();

    expect(chart.getState()).toEqual(before);
    expect(fixture.events).toEqual([]);

    veto.answer(false);

    expect((await results).map(({ status }) => status)).toEqual(["rejected", "fulfilled", "fulfilled"]);
    expect(getNames(fixture)).toEqual(["node:rename", "diagram:load"]);
  });

  it("should clear the selection made while its removal waits", async () => {
    const veto = createVeto();
    const fixture = createFixture({ beforeNodeRemove: veto.callback });

    const result = fixture.chart.removeNode("a");
    await veto.asked;
    fixture.chart.select("a");
    veto.answer(true);
    await result;

    expect(fixture.chart.getSelection()).toBeNull();
    expect(fixture.events.at(-1)).toEqual(["selection:change", { selection: null, source: "api" }]);
  });

  it.each<[string, () => boolean | Promise<boolean>]>([
    ["a synchronous", () => true],
    ["an asynchronous", () => Promise.resolve(false)],
  ])("should cancel the gesture for %s callback, also when it edits another element", async (_name, callback) => {
    const { chart } = createFixture({ beforeNodeRemove: callback });
    const cancel = startGesture("c");

    await Promise.allSettled([chart.removeNode("a")]);

    expect(cancel).toHaveBeenCalledTimes(1);
  });

  it("should refuse new gestures until the answer", async () => {
    const veto = createVeto();
    const { chart } = createFixture({ beforeNodeRemove: veto.callback });
    const cancel = startGesture("c");
    const gesture = { ids: ["c"], cancel: vi.fn() };

    const result = chart.removeNode("a");
    await veto.asked;

    expect(cancel).toHaveBeenCalledTimes(1);
    expect(getSlot().start(gesture)).toBeUndefined();

    veto.answer(true);
    await result;

    expect(getSlot().start(gesture)).toBeDefined();
  });

  it("should leave select(), getState(), on() and setReadOnly() working while it waits", async () => {
    const veto = createVeto();
    const fixture = createFixture({ beforeNodeRemove: veto.callback });
    const { chart } = fixture;
    const listener = vi.fn();

    const result = chart.removeNode("a");
    await veto.asked;
    chart.on("node:remove", listener);
    chart.select("b");
    chart.setReadOnly(true);

    expect(getIds(chart.getState().nodes)).toEqual(["a", "b", "c"]);
    expect(chart.getSelection()).toEqual({ kind: "node", id: "b" });

    veto.answer(true);
    await result;

    expect(listener).toHaveBeenCalledTimes(1);
    expect(getIds(chart.getState().nodes)).toEqual(["b", "c"]);
  });

  it.each<[string, Partial<ChartOptions>, number]>([
    ["10000 ms by default", {}, 10000],
    ["the vetoTimeout", { vetoTimeout: 500 }, 500],
  ])("should refuse after %s", async (_name, options, timeout) => {
    vi.useFakeTimers();
    const veto = createVeto();
    const fixture = createFixture({ ...options, beforeNodeRemove: veto.callback });
    const refused = expect(fixture.chart.removeNode("a")).rejects.toThrow(`within ${timeout} ms`);

    await vi.advanceTimersByTimeAsync(timeout - 1);
    expect(isBusy(fixture)).toBe(true);
    await vi.advanceTimersByTimeAsync(1);
    await refused;

    expect(isBusy(fixture)).toBe(false);
    expect(getIds(fixture.chart.getState().nodes)).toEqual(["a", "b", "c"]);
  });

  it("should reject the waiting and the queued changes at once on destroy()", async () => {
    vi.useFakeTimers();
    const veto = createVeto();
    const fixture = createFixture({ beforeNodeRemove: veto.callback });
    const { chart, container, events } = fixture;

    const waiting = chart.removeNode("a");
    const results = Promise.allSettled([waiting, chart.renameNode("b", "Next")]);
    await veto.asked;
    chart.destroy();

    const reason = { status: "rejected", reason: new Error("Chart is destroyed") };
    expect(await results).toEqual([reason, reason]);
    await expect(waiting).rejects.not.toBeInstanceOf(VetoError);
    expect(vi.getTimerCount()).toBe(0);
    veto.answer(true);
    await vi.runAllTimersAsync();
    expect(events).toEqual([]);
    expect(container.childElementCount).toBe(0);
  });

  it("should let the callback destroy the chart", async () => {
    const fixture = createFixture({
      beforeNodeRemove: () => {
        fixture.chart.destroy();

        return true;
      },
    });

    await expect(fixture.chart.removeNode("a")).rejects.toThrow("Chart is destroyed");

    expect(fixture.events).toEqual([]);
  });

  it("should not apply a change agreed to just before destroy()", async () => {
    const veto = createVeto();
    const fixture = createFixture({ beforeNodeRemove: veto.callback });
    const rejected = expect(fixture.chart.removeNode("a")).rejects.toThrow("Chart is destroyed");
    await veto.asked;

    veto.answer(true);
    queueMicrotask(() => fixture.chart.destroy());

    await rejected;
    expect(fixture.events).toEqual([]);
  });

  it.each(CHANGES)(
    "should give $callback, the events and the result of $action copies of their own",
    async (change) => {
      const clean = createFixture();
      const cleanResult = await change.run(clean.chart);
      const fixture = createFixture({
        [change.callback]: (argument: unknown) => {
          spoil(argument);

          return true;
        },
      });
      // each payload as it came, before it is spoiled
      const received: [keyof ChartEvents, unknown][] = [];
      for (const name of EVENTS) {
        fixture.chart.on(name, (payload) => {
          received.push([name, structuredClone(payload)]);
          spoil(payload);
        });
      }

      const result = await change.run(fixture.chart);
      expect(result).toEqual(cleanResult);
      spoil(result);

      expect(received).toEqual(clean.events);
      expect(fixture.chart.getState()).toEqual(clean.chart.getState());
    },
  );

  it("should keep the callbacks it was created with", async () => {
    const container = createContainer();
    const options: ChartOptions = {
      container,
      nodeTypes: NODE_TYPES,
      diagram: createDiagram(),
      beforeNodeRemove: () => true,
    };
    const chart = createChart(options);

    options.beforeNodeRemove = () => false;

    await expect(chart.removeNode("a")).resolves.toBeUndefined();
    chart.destroy();
  });
});
