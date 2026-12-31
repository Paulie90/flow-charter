import { type Chart, createChart, type Diagram, type NodeType } from "flow-charter";
import { afterEach, beforeAll, describe, expect, it } from "vitest";

const NODE_TYPES: NodeType[] = [{ id: "task", label: "Task", shape: "rect", width: 120, height: 60 }];
const LONG_NAME = "Approve the order and send the invoice to the customer";
const DIAGRAM: Diagram = {
  version: 1,
  nodes: [{ id: "a", type: "task", name: LONG_NAME, x: 0, y: 0 }],
  links: [],
};

interface Fixture {
  chart: Chart;
  container: HTMLDivElement;
}

const fixtures: Fixture[] = [];

function createFixture(): Fixture {
  const container = document.createElement("div");

  container.style.cssText = "width: 400px; height: 400px";
  document.body.append(container);

  const fixture: Fixture = {
    chart: createChart({ container, nodeTypes: NODE_TYPES, diagram: DIAGRAM }),
    container,
  };

  fixtures.push(fixture);

  return fixture;
}

function find(container: Element, selector: string): Element {
  const element = container.querySelector(selector);
  if (!element) throw new Error(`No element ${selector}`);

  return element;
}

function waitForFrame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => resolve());
  });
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
  for (const { chart, container } of fixtures.splice(0)) {
    chart.destroy();
    container.remove();
  }
});

describe("createChart", () => {
  it("should have the diagram drawn and the names cut when it returns", () => {
    const { container } = createFixture();
    const name = find(container, ".fc-node__name");
    const shape = find(container, ".fc-node__shape");

    expect(name.textContent?.endsWith("…")).toBe(true);
    expect(name.getBoundingClientRect().width).toBeGreaterThan(0);
    expect(name.getBoundingClientRect().width).toBeLessThan(shape.getBoundingClientRect().width);
  });

  it("should draw a created node in the next frame", async () => {
    const { chart, container } = createFixture();

    await chart.createNode({ id: "b", type: "task", name: "B", x: 0, y: 200 });
    await waitForFrame();

    const node = find(container, '.fc-chart__nodes [data-node-id="b"]');

    expect(node.getAttribute("transform")).toBe("translate(0 200)");
    expect(node.getBoundingClientRect().width).toBeGreaterThan(0);
  });
});
