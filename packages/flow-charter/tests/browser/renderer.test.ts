import type { Diagram, NodeType, Point } from "model/types";
import { createRenderer } from "renderer/createRenderer";
import type { Renderer } from "renderer/types";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";

const NODE_TYPES: readonly NodeType[] = [
  { id: "task", label: "Task", shape: "rect", width: 120, height: 60 },
  { id: "step", label: "Step", shape: "rounded-rect", width: 120, height: 40 },
];
// far from each other, so only one element is near each tested point
const DIAGRAM: Diagram = {
  version: 1,
  nodes: [
    { id: "a", type: "task", name: "A", x: 0, y: 0 },
    { id: "b", type: "step", name: "B", x: 400, y: 0 },
  ],
  links: [{ id: "ab", source: { nodeId: "a", portId: "right-1" }, target: { nodeId: "b", portId: "left-1" } }],
};
const LONG_NAME = "Approve the order and send the invoice to the customer";
// screen place, in the container, of the point under test
const TESTED: Point = { x: 200, y: 200 };

interface Fixture {
  container: HTMLDivElement;
  renderer: Renderer;
}

const fixtures: Fixture[] = [];

function createFixture(diagram: Diagram = DIAGRAM, display = "block"): Fixture {
  const container = document.createElement("div");

  container.style.cssText = `display: ${display}; position: fixed; top: 0; left: 0; width: 400px; height: 400px`;
  document.body.append(container);

  const renderer = createRenderer({ container, nodeTypes: NODE_TYPES, gridSize: 20 });
  const fixture: Fixture = {
    container,
    renderer,
  };

  fixtures.push(fixture);
  renderer.update(diagram);
  renderer.flush();

  return fixture;
}

function find(container: Element, selector: string): Element {
  const element = container.querySelector(selector);
  if (!element) throw new Error(`No element ${selector}`);

  return element;
}

/** Pans and zooms so that the workspace point is at `TESTED`. */
function zoomAt(container: Element, { x, y }: Point, zoom: number): void {
  find(container, ".fc-chart__viewport").setAttribute(
    "transform",
    `translate(${TESTED.x - x * zoom} ${TESTED.y - y * zoom}) scale(${zoom})`,
  );
}

/** Returns the element under the cursor, `dy` screen pixels below the tested point. */
function hitAt(dy: number): Element | null {
  return document.elementFromPoint(TESTED.x, TESTED.y + dy);
}

beforeAll(async () => {
  const stylesheet = document.createElement("link");

  stylesheet.rel = "stylesheet";
  stylesheet.href = new URL("../../src/style.css", import.meta.url).href;

  await new Promise((resolve, reject) => {
    stylesheet.addEventListener("load", resolve);
    stylesheet.addEventListener("error", reject);
    document.head.append(stylesheet);
  });
});

afterEach(() => {
  for (const { container, renderer } of fixtures.splice(0)) {
    renderer.destroy();
    container.remove();
  }
});

describe("createRenderer", () => {
  it.each([0.25, 1, 4])("should keep the hit area of a port 16 px wide at zoom %d", (zoom) => {
    const { container } = createFixture();
    const hit = find(container, '.fc-chart__ports [data-node-id="a"] [data-port-id="top-1"] .fc-port__hit');

    find(container, ".fc-chart").classList.add("fc-chart--linking");
    zoomAt(container, { x: 40, y: 0 }, zoom);

    expect(hitAt(0)).toBe(hit);
    expect(hitAt(-6)).toBe(hit);
    expect(hitAt(-11)).not.toBe(hit);
  });

  it.each([0.25, 1, 4])("should keep the hit area of a link 10 px wide at zoom %d", (zoom) => {
    const { container } = createFixture();
    const hit = find(container, '.fc-chart__links [data-link-id="ab"] .fc-link__hit');

    // the middle of the straight link from 120, 20 to 400, 13⅓
    zoomAt(container, { x: 260, y: 50 / 3 }, zoom);

    expect(hitAt(-3)).toBe(hit);
    expect(hitAt(3)).toBe(hit);
    expect(hitAt(-8)).not.toBe(hit);
    expect(hitAt(8)).not.toBe(hit);
  });

  it("should not let a hidden port catch the cursor, and show the ports of the hovered node", async () => {
    const { container } = createFixture();
    const ports = find(container, '.fc-chart__ports [data-node-id="a"]');
    const hit = find(ports, '[data-port-id="top-1"] .fc-port__hit');
    zoomAt(container, { x: 40, y: 0 }, 1);

    expect(getComputedStyle(ports).visibility).toBe("hidden");
    expect(hitAt(-4)).not.toBe(hit);

    // the node, not its shape, which the name covers in the middle
    await userEvent.hover(find(container, '.fc-chart__nodes [data-node-id="a"]'));

    expect(getComputedStyle(ports).visibility).toBe("visible");
    expect(hitAt(-4)).toBe(hit);

    await userEvent.unhover(find(container, '.fc-chart__nodes [data-node-id="a"]'));

    expect(getComputedStyle(ports).visibility).toBe("hidden");
  });

  it("should show all ports while a link is drawn and none in read-only", () => {
    const { container } = createFixture();
    const chart = find(container, ".fc-chart");
    const ports = find(container, '.fc-chart__ports [data-node-id="b"]');

    chart.classList.add("fc-chart--linking");

    expect(getComputedStyle(ports).visibility).toBe("visible");

    chart.classList.add("fc-chart--readonly");
    ports.classList.add("fc-ports--hover");

    expect(getComputedStyle(ports).visibility).toBe("hidden");
  });

  it("should limit the radius of a rounded rect to a third of its shorter side", () => {
    const { container } = createFixture();
    const rect = find(container, '.fc-chart__nodes [data-node-id="a"] .fc-node__shape');
    const rounded = find(container, '.fc-chart__nodes [data-node-id="b"] .fc-node__shape');
    const getRadius = (element: Element): number => Number.parseFloat(getComputedStyle(element).rx);

    expect(getRadius(rounded)).toBe(8);

    container.style.setProperty("--fc-node-radius", "30px");

    expect(getRadius(rounded)).toBeCloseTo(40 / 3, 1);
    expect(getRadius(rect)).toBe(0);
  });

  it("should take a colour from an overridden CSS variable", () => {
    const { container } = createFixture();
    const shape = find(container, '.fc-chart__nodes [data-node-id="a"] .fc-node__shape');

    container.style.setProperty("--fc-node-fill", "rgb(1, 2, 3)");

    expect(getComputedStyle(shape).fill).toBe("rgb(1, 2, 3)");
  });

  it("should cover the text of a link name with its background", () => {
    const diagram: Diagram = { ...DIAGRAM, links: DIAGRAM.links.map((link) => ({ ...link, name: "yes" })) };
    const { container } = createFixture(diagram);
    const background = find(container, ".fc-chart__links .fc-link__name-background");
    const text = find(container, ".fc-chart__links .fc-link__name");

    const outer = background.getBoundingClientRect();
    const inner = text.getBoundingClientRect();

    expect(inner.width).toBeGreaterThan(0);
    expect(outer.left).toBeLessThan(inner.left);
    expect(outer.right).toBeGreaterThan(inner.right);
    expect(outer.top).toBeLessThan(inner.top);
    expect(outer.bottom).toBeGreaterThan(inner.bottom);
  });

  it("should cut a name after its hidden container is shown", async () => {
    const diagram: Diagram = { ...DIAGRAM, nodes: DIAGRAM.nodes.map((node) => ({ ...node, name: LONG_NAME })) };
    const { container } = createFixture(diagram, "none");
    const text = find(container, '.fc-chart__nodes [data-node-id="a"] .fc-node__name');

    expect(text.textContent).toBe(LONG_NAME);

    container.style.display = "block";

    await vi.waitFor(() => expect(text.textContent?.endsWith("…")).toBe(true));
  });
});
