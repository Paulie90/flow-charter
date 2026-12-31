import type { Diagram, DiagramLink, DiagramNode, NodeType, PortId } from "model/types";
import { createRenderer } from "renderer/createRenderer";
import { createTextMeasurer } from "renderer/createTextMeasurer";
import type { Renderer, TextLimits, TextMeasurer } from "renderer/types";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createFakeTextMeasurer } from "../createFakeTextMeasurer";

vi.mock("renderer/createTextMeasurer", () => ({ createTextMeasurer: vi.fn() }));

const NODE_TYPES: readonly NodeType[] = [
  { id: "task", label: "Task", shape: "rect", width: 120, height: 60 },
  { id: "step", label: "Step", shape: "rounded-rect", width: 160, height: 60, className: "wide" },
  { id: "decision", label: "Decision", shape: "diamond", width: 120, height: 80 },
];
const LIMITS: TextLimits = {
  padding: { width: 8, height: 4 },
  maxWidth: 100,
};
const LAYERS = ["nodes", "links", "ports"] as const;
const LONG_NAME = "Approve the order and send the invoice";

const A: DiagramNode = { id: "a", type: "task", name: "A", x: 0, y: 0 };
const B: DiagramNode = { id: "b", type: "step", name: "B", x: 200, y: 100 };
const C: DiagramNode = { id: "c", type: "decision", x: 400, y: 0 };
const A_TO_B: DiagramLink = {
  id: "ab",
  source: { nodeId: "a", portId: "right-1" },
  target: { nodeId: "b", portId: "left-1" },
  name: "yes",
};

interface Fixture {
  container: HTMLDivElement;
  renderer: Renderer;
  draw: (nodes: DiagramNode[], links?: DiagramLink[]) => void;
}

const fixtures: Fixture[] = [];

function createFixture(createMeasurer: typeof createTextMeasurer = () => createFakeTextMeasurer(LIMITS)): Fixture {
  vi.mocked(createTextMeasurer).mockImplementation(createMeasurer);
  const container = document.createElement("div");
  document.body.append(container);

  const renderer = createRenderer({ container, nodeTypes: NODE_TYPES, gridSize: 20 });
  const draw = (nodes: DiagramNode[], links: DiagramLink[] = []): void => {
    renderer.update(createDiagram(nodes, links));
    renderer.flush();
  };
  const fixture: Fixture = {
    container,
    renderer,
    draw,
  };

  fixtures.push(fixture);

  return fixture;
}

function createDiagram(nodes: DiagramNode[], links: DiagramLink[] = []): Diagram {
  return {
    version: 1,
    nodes,
    links,
  };
}

function find(container: Element, selector: string): Element {
  const element = container.querySelector(selector);
  if (!element) throw new Error(`No element ${selector}`);

  return element;
}

function findNode(container: Element, id: string): Element {
  return find(container, `.fc-chart__nodes [data-node-id="${id}"]`);
}

function findPorts(container: Element, id: string): Element {
  return find(container, `.fc-chart__ports [data-node-id="${id}"]`);
}

function findLink(container: Element, id: string): Element {
  return find(container, `.fc-chart__links [data-link-id="${id}"]`);
}

/** The ids of the elements of a layer, in DOM order. */
function getIds(container: Element, layer: (typeof LAYERS)[number]): (string | null)[] {
  const attribute = layer === "links" ? "data-link-id" : "data-node-id";

  return Array.from(find(container, `.fc-chart__${layer}`).children, (child) => child.getAttribute(attribute));
}

function getClasses(element: Element): (string | null)[] {
  return Array.from(element.children, (child) => child.getAttribute("class"));
}

/** The ids of the elements marked as pending, nodes first. */
function getPending(container: Element): (string | null)[] {
  const elements = container.querySelectorAll(".fc-node--pending, .fc-link--pending");

  return Array.from(
    elements,
    (element) => element.getAttribute("data-node-id") ?? element.getAttribute("data-link-id"),
  );
}

function hover(element: Element, pointerType = "mouse"): void {
  element.dispatchEvent(new PointerEvent("pointerover", { bubbles: true, pointerType }));
}

afterEach(() => {
  for (const { container, renderer } of fixtures.splice(0)) {
    renderer.destroy();
    container.remove();
  }

  // before the timers: a spy would keep the fake `requestAnimationFrame` after them
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("createRenderer", () => {
  it("should create the layers from the bottom up in an element of its own", () => {
    const { container } = createFixture();

    expect(getClasses(container)).toEqual(["fc-chart"]);
    expect(getClasses(find(container, ".fc-chart"))).toEqual(["fc-chart__svg"]);
    expect(getClasses(find(container, ".fc-chart__svg"))).toEqual(["fc-chart__grid", "fc-chart__viewport"]);
    expect(getClasses(find(container, ".fc-chart__viewport"))).toEqual([
      "fc-chart__nodes",
      "fc-chart__links",
      "fc-chart__ports",
      "fc-chart__handles",
      "fc-chart__active",
    ]);
  });

  it("should throw for a container outside the document", () => {
    const container = document.createElement("div");

    expect(() => createRenderer({ container, nodeTypes: NODE_TYPES, gridSize: 20 })).toThrow(
      "Container must be attached to the document",
    );
    expect(container.childElementCount).toBe(0);
  });

  it("should draw a node and its 8 ports", () => {
    const { container, draw } = createFixture();

    draw([B]);

    const node = findNode(container, "b");
    const ports = findPorts(container, "b");

    expect(node.getAttribute("class")).toBe("fc-node fc-node--step wide");
    expect(node.getAttribute("transform")).toBe("translate(200 100)");
    expect(getClasses(node)).toEqual([null, "fc-node__shape", "fc-node__name"]);
    expect(find(node, "text").textContent).toBe("B");
    expect(find(node, "text").getAttribute("x")).toBe("80");
    expect(find(node, "text").getAttribute("y")).toBe("30");
    expect(ports.getAttribute("class")).toBe("fc-ports");
    expect(ports.getAttribute("transform")).toBe("translate(200 100)");
    expect(Array.from(ports.children, (port) => port.getAttribute("data-port-id"))).toEqual([
      "top-1",
      "top-2",
      "right-1",
      "right-2",
      "bottom-1",
      "bottom-2",
      "left-1",
      "left-2",
    ]);
    expect(find(ports, '[data-port-id="right-2"]').getAttribute("transform")).toBe("translate(160 40)");
    expect(getClasses(find(ports, '[data-port-id="right-2"]'))).toEqual(["fc-port__hit", "fc-port__dot"]);
  });

  it("should draw a rect", () => {
    const { container, draw } = createFixture();

    draw([A]);

    const shape = find(findNode(container, "a"), ".fc-node__shape");

    expect(shape.tagName).toBe("rect");
    expect(shape.getAttribute("width")).toBe("120");
    expect(shape.getAttribute("height")).toBe("60");
    expect(shape.getAttribute("style")).toBeNull();
  });

  it("should draw a rounded rect with the radius limited to a third of the shorter side", () => {
    const { container, draw } = createFixture();

    draw([B]);

    const shape = find(findNode(container, "b"), ".fc-node__shape");

    expect(shape.tagName).toBe("rect");
    expect(shape.getAttribute("style")).toContain("--fc-node-max-radius: 20px");
  });

  it("should draw a diamond through the middles of the sides", () => {
    const { container, draw } = createFixture();

    draw([C]);

    const shape = find(findNode(container, "c"), ".fc-node__shape");

    expect(shape.tagName).toBe("polygon");
    expect(shape.getAttribute("points")).toBe("60,0 120,40 60,80 0,40");
  });

  it("should draw a link from port to port", () => {
    const { container, draw } = createFixture();

    draw([A, B], [A_TO_B]);

    const link = findLink(container, "ab");

    expect(link.getAttribute("class")).toBe("fc-link");
    expect(getClasses(link)).toEqual([null, "fc-link__path", "fc-link__arrow", "fc-link__hit", "fc-link__label"]);
    expect(find(link, ".fc-link__path").getAttribute("d")).toMatch(/^M 120 20 C .+, 200 120$/);
    expect(find(link, ".fc-link__hit").getAttribute("d")).toBe(find(link, ".fc-link__path").getAttribute("d"));
    expect(find(link, ".fc-link__arrow").getAttribute("transform")).toBe("translate(200 120) rotate(0)");
    expect(find(link, ".fc-link__label").getAttribute("transform")).toBe("translate(160 70)");
    expect(find(link, ".fc-link__name").textContent).toBe("yes");
  });

  it.each<[PortId, number]>([
    ["left-1", 0],
    ["top-1", 90],
    ["right-1", 180],
    ["bottom-1", 270],
  ])("should turn the arrow into the %s port", (portId, angle) => {
    const { container, draw } = createFixture();

    draw([A, B], [{ ...A_TO_B, target: { nodeId: "b", portId } }]);

    const arrow = find(findLink(container, "ab"), ".fc-link__arrow");

    expect(arrow.getAttribute("transform")).toContain(`rotate(${angle})`);
  });

  it("should cut long names and put the full ones in the titles", () => {
    const { container, draw } = createFixture();

    draw([{ ...A, name: LONG_NAME }, B], [{ ...A_TO_B, name: LONG_NAME }]);

    const node = findNode(container, "a");
    const link = findLink(container, "ab");

    expect(find(node, "text").textContent).toBe("Approve th…");
    expect(find(node, "title").textContent).toBe(LONG_NAME);
    expect(find(link, "text").textContent).toBe("Approve t…");
    expect(find(link, "title").textContent).toBe(LONG_NAME);
    expect(find(link, "rect").getAttribute("x")).toBe("-54");
    expect(find(link, "rect").getAttribute("y")).toBe("-12");
    expect(find(link, "rect").getAttribute("width")).toBe("108");
    expect(find(link, "rect").getAttribute("height")).toBe("24");
  });

  it("should leave the titles of names that fit empty", () => {
    const { container, draw } = createFixture();

    draw([A, B], [A_TO_B]);

    expect(find(findNode(container, "a"), "title").textContent).toBe("");
    expect(find(findLink(container, "ab"), "title").textContent).toBe("");
  });

  it("should draw no text and no background for a link without a name", () => {
    const { container, draw } = createFixture();
    draw([A, B], [A_TO_B]);

    draw([A, B], [{ id: "ab", source: A_TO_B.source, target: A_TO_B.target }]);

    const link = findLink(container, "ab");

    expect(find(link, ".fc-link__name").textContent).toBe("");
    expect(find(link, ".fc-link__name-background").getAttribute("width")).toBe("0");
    expect(find(link, ".fc-link__name-background").getAttribute("height")).toBe("0");
  });

  it("should add and remove nodes and links in every layer", () => {
    const { container, draw } = createFixture();
    draw([A, B], [A_TO_B]);
    const cToA: DiagramLink = {
      id: "ca",
      source: { nodeId: "c", portId: "left-1" },
      target: { nodeId: "a", portId: "right-1" },
    };

    draw([A, C], [cToA]);

    expect(getIds(container, "nodes")).toEqual(["a", "c"]);
    expect(getIds(container, "ports")).toEqual(["a", "c"]);
    expect(getIds(container, "links")).toEqual(["ca"]);

    draw([]);

    for (const layer of LAYERS) expect(getIds(container, layer)).toEqual([]);
  });

  it("should follow the order of the data", () => {
    const { container, draw } = createFixture();
    const bToA: DiagramLink = { id: "ba", source: A_TO_B.target, target: { nodeId: "a", portId: "top-1" } };
    draw([A, B, C], [A_TO_B, bToA]);
    const first = findNode(container, "a");

    draw([B, C, A], [bToA, A_TO_B]);

    expect(getIds(container, "nodes")).toEqual(["b", "c", "a"]);
    expect(getIds(container, "ports")).toEqual(["b", "c", "a"]);
    expect(getIds(container, "links")).toEqual(["ba", "ab"]);
    expect(findNode(container, "a")).toBe(first);
  });

  it("should move the ports and links of a node moved in place and keep the elements", () => {
    const { container, draw } = createFixture();
    const node: DiagramNode = { ...B };
    draw([A, node], [A_TO_B]);
    const elements = [findNode(container, "b"), findPorts(container, "b"), findLink(container, "ab")];

    node.x = 300;
    node.name = "Moved";
    draw([A, node], [A_TO_B]);

    const [drawnNode, ports, link] = elements;

    expect([findNode(container, "b"), findPorts(container, "b"), findLink(container, "ab")]).toEqual(elements);
    expect(drawnNode?.getAttribute("transform")).toBe("translate(300 100)");
    expect(drawnNode?.querySelector("text")?.textContent).toBe("Moved");
    expect(ports?.getAttribute("transform")).toBe("translate(300 100)");
    expect(link?.querySelector(".fc-link__path")?.getAttribute("d")).toMatch(/, 300 120$/);
    expect(link?.querySelector(".fc-link__hit")?.getAttribute("d")).toMatch(/, 300 120$/);
    expect(link?.querySelector(".fc-link__arrow")?.getAttribute("transform")).toBe("translate(300 120) rotate(0)");
  });

  it("should move a node moved only down, with its ports and links", () => {
    const { container, draw } = createFixture();
    draw([A, B], [A_TO_B]);

    draw([A, { ...B, y: 200 }], [A_TO_B]);

    expect(findNode(container, "b").getAttribute("transform")).toBe("translate(200 200)");
    expect(findPorts(container, "b").getAttribute("transform")).toBe("translate(200 200)");
    expect(find(findLink(container, "ab"), ".fc-link__path").getAttribute("d")).toMatch(/, 200 220$/);
  });

  it("should not move any element when the same data is drawn again", () => {
    const { container, draw } = createFixture();
    draw([A, B], [A_TO_B]);
    const observer = new MutationObserver(() => {});
    for (const layer of LAYERS) observer.observe(find(container, `.fc-chart__${layer}`), { childList: true });

    draw([A, B], [A_TO_B]);

    expect(observer.takeRecords()).toEqual([]);
    observer.disconnect();
  });

  it("should build the elements again when the type of a node changes", () => {
    const { container, draw } = createFixture();
    draw([A, B], [A_TO_B]);
    const node = findNode(container, "a");
    const ports = findPorts(container, "a");

    draw([{ ...A, type: "decision" }, B], [A_TO_B]);

    expect(findNode(container, "a")).not.toBe(node);
    expect(findPorts(container, "a")).not.toBe(ports);
    expect(findNode(container, "a").getAttribute("class")).toBe("fc-node fc-node--decision");
    expect(getIds(container, "nodes")).toEqual(["a", "b"]);
    expect(getIds(container, "ports")).toEqual(["a", "b"]);
    expect(find(findLink(container, "ab"), ".fc-link__path").getAttribute("d")).toMatch(/^M 90 20 C /);
  });

  it("should fit the names again when the measurements change", () => {
    let maxWidth = Number.POSITIVE_INFINITY;
    const measurer: TextMeasurer = {
      ...createFakeTextMeasurer(),
      getLimits: () => ({ padding: { width: 0, height: 0 }, maxWidth }),
    };
    let remeasure = (): void => {};
    const { container, draw } = createFixture((_root, _svg, onChange) => {
      remeasure = onChange;
      return measurer;
    });
    draw([A, B], [A_TO_B]);

    maxWidth = 20;
    remeasure();

    expect(find(findLink(container, "ab"), "text").textContent).toBe("y…");
    expect(find(findLink(container, "ab"), "title").textContent).toBe("yes");
    expect(find(findNode(container, "a"), "text").textContent).toBe("A");
  });

  it("should draw the last of several updates in the next frame", () => {
    vi.useFakeTimers();
    const { container, renderer } = createFixture();
    const requestFrame = vi.spyOn(window, "requestAnimationFrame");

    renderer.update(createDiagram([A]));
    renderer.update(createDiagram([B]));

    expect(getIds(container, "nodes")).toEqual([]);

    vi.advanceTimersToNextFrame();

    expect(getIds(container, "nodes")).toEqual(["b"]);
    expect(requestFrame).toHaveBeenCalledTimes(1);

    renderer.update(createDiagram([C]));
    vi.advanceTimersToNextFrame();

    expect(getIds(container, "nodes")).toEqual(["c"]);
  });

  it("should show the ports of the node under the cursor", () => {
    const { container, draw } = createFixture();
    draw([A, B], [A_TO_B]);
    const ports = findPorts(container, "a");

    hover(find(findNode(container, "a"), ".fc-node__shape"));

    expect(ports.classList).toContain("fc-ports--hover");

    hover(find(ports, ".fc-port__hit"));

    expect(ports.classList).toContain("fc-ports--hover");

    hover(find(findNode(container, "b"), "text"));

    expect(ports.classList).not.toContain("fc-ports--hover");
    expect(findPorts(container, "b").classList).toContain("fc-ports--hover");

    hover(find(findLink(container, "ab"), ".fc-link__hit"));

    expect(container.querySelectorAll(".fc-ports--hover")).toHaveLength(0);
  });

  it("should hide the ports when the cursor leaves the chart", () => {
    const { container, draw } = createFixture();
    draw([A]);
    hover(findNode(container, "a"));

    find(container, ".fc-chart__svg").dispatchEvent(new PointerEvent("pointerleave", { pointerType: "mouse" }));

    expect(findPorts(container, "a").classList).not.toContain("fc-ports--hover");
  });

  it("should show the ports under a pen", () => {
    const { container, draw } = createFixture();
    draw([A]);

    hover(findNode(container, "a"), "pen");

    expect(findPorts(container, "a").classList).toContain("fc-ports--hover");
  });

  it("should not show the ports under a finger", () => {
    const { container, draw } = createFixture();
    draw([A]);

    hover(findNode(container, "a"), "touch");

    expect(findPorts(container, "a").classList).not.toContain("fc-ports--hover");
  });

  it("should mark the nodes and links with these ids as pending in the next frame", () => {
    vi.useFakeTimers();
    const { container, draw, renderer } = createFixture();
    draw([A, B], [A_TO_B]);

    renderer.setPending(["a", "ab"]);

    expect(getPending(container)).toEqual([]);

    vi.advanceTimersToNextFrame();

    expect(getPending(container)).toEqual(["a", "ab"]);
    expect(findPorts(container, "a").getAttribute("class")).toBe("fc-ports");

    renderer.setPending([]);
    vi.advanceTimersToNextFrame();

    expect(getPending(container)).toEqual([]);
  });

  it("should mark an element drawn after it was set as pending", () => {
    const { container, renderer } = createFixture();
    renderer.update(createDiagram([A, B]));
    renderer.setPending(["b", "ab"]);
    renderer.update(createDiagram([A, B], [A_TO_B]));

    renderer.flush();

    expect(getPending(container)).toEqual(["b", "ab"]);
  });

  it("should keep the mark through later drawings", () => {
    const { container, draw, renderer } = createFixture();
    renderer.setPending(["a"]);

    draw([A]);
    draw([{ ...A, type: "decision" }]);

    expect(getPending(container)).toEqual(["a"]);
  });

  it("should draw nothing for a mark set before the first diagram", () => {
    vi.useFakeTimers();
    const { container, renderer } = createFixture();

    renderer.setPending(["a"]);

    expect(vi.getTimerCount()).toBe(0);

    renderer.update(createDiagram([A]));
    vi.advanceTimersToNextFrame();

    expect(getPending(container)).toEqual(["a"]);
  });

  it("should ask for no frame when a mark is set after destroy", () => {
    vi.useFakeTimers();
    const { draw, renderer } = createFixture();
    draw([A]);
    renderer.destroy();

    renderer.setPending([]);

    expect(vi.getTimerCount()).toBe(0);
  });

  it("should remove its element and the pending frame on destroy, leaving the host element", () => {
    vi.useFakeTimers();
    const measurer = createFakeTextMeasurer();
    const destroyMeasurer = vi.spyOn(measurer, "destroy");
    const container = document.createElement("div");
    container.className = "host";
    container.append(document.createElement("span"));
    document.body.append(container);
    const before = container.outerHTML;
    vi.mocked(createTextMeasurer).mockImplementation(() => measurer);
    const renderer = createRenderer({ container, nodeTypes: NODE_TYPES, gridSize: 20 });
    renderer.update(createDiagram([A]));

    renderer.destroy();

    expect(container.outerHTML).toBe(before);
    expect(destroyMeasurer).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
    container.remove();
  });
});
