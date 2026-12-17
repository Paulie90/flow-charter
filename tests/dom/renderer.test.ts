import type { Diagram, DiagramNode } from "index";
import { DiagramValidationError } from "index";
import { createRenderer } from "renderer/createRenderer";
import type { NodeType, RenderContext, Renderer } from "renderer/types";
import { createSvgElement } from "utils/createSvgElement";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const context: RenderContext = { measureText: () => ({ width: 0, height: 0 }) };

const box: NodeType<{ text?: string }> = {
  render: (node) => {
    const group = createSvgElement("g");
    const text = createSvgElement("text");

    text.textContent = node.data?.text ?? node.label ?? "";
    group.append(createSvgElement("rect", { width: `${node.width}`, height: `${node.height}` }), text);

    return group;
  },
};

function createNode(id: string, patch: Partial<DiagramNode> = {}): DiagramNode {
  return { id, type: "box", x: 0, y: 0, width: 100, height: 40, ...patch };
}

function createDiagram(nodes: DiagramNode[]): Diagram {
  return { version: 1, nodes, edges: [] };
}

interface Setup {
  container: HTMLDivElement;
  renderer: Renderer;
}

function setup(nodeType: NodeType = box): Setup {
  const container = document.createElement("div");
  document.body.append(container);

  const renderer = createRenderer({ nodeTypes: { box: nodeType }, context });
  renderer.mount(container);

  return { container, renderer };
}

function nodeIds(container: Element): (string | null)[] {
  return [...container.querySelectorAll("[data-node-id]")].map((element) => element.getAttribute("data-node-id"));
}

describe("createRenderer", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame"] });
  });

  afterEach(() => {
    vi.useRealTimers();
    document.body.replaceChildren();
  });

  it("should mount an svg with a nodes group", () => {
    const { container } = setup();

    expect(container.querySelector("svg.fc-chart > g.fc-chart__nodes")?.namespaceURI).toBe(
      "http://www.w3.org/2000/svg",
    );
  });

  it("should throw when mounted on a detached container", () => {
    const renderer = createRenderer({ nodeTypes: { box }, context });

    expect(() => renderer.mount(document.createElement("div"))).toThrow("attached to the document");
  });

  it("should throw when mounted twice or updated before mount", () => {
    const { container, renderer } = setup();
    const unmounted = createRenderer({ nodeTypes: { box }, context });

    expect(() => renderer.mount(container)).toThrow("already mounted");
    expect(() => unmounted.update(createDiagram([]))).toThrow("not mounted");
  });

  it("should render nodes with class, id, transform and z-order", () => {
    const { container, renderer } = setup();

    renderer.update(createDiagram([createNode("a", { x: 10, y: 20 }), createNode("b")]));
    renderer.flush();

    const element = container.querySelector('[data-node-id="a"]');
    expect(element?.getAttribute("class")).toBe("fc-node fc-node--box");
    expect(element?.getAttribute("transform")).toBe("translate(10 20)");
    expect(nodeIds(container)).toEqual(["a", "b"]);

    renderer.update(createDiagram([createNode("b"), createNode("a")]));
    renderer.flush();

    expect(nodeIds(container)).toEqual(["b", "a"]);
  });

  it("should leave no orphan elements after add, remove and re-add", () => {
    const { container, renderer } = setup();

    renderer.update(createDiagram([createNode("a"), createNode("b"), createNode("c")]));
    renderer.flush();
    renderer.update(createDiagram([createNode("b")]));
    renderer.flush();
    renderer.update(createDiagram([createNode("c"), createNode("b"), createNode("a")]));
    renderer.flush();

    expect(nodeIds(container)).toEqual(["c", "b", "a"]);
    expect(container.querySelectorAll("rect")).toHaveLength(3);
  });

  it("should write in the next frame and coalesce updates to the last diagram", () => {
    const render = vi.fn(box.render);
    const { container, renderer } = setup({ render });

    renderer.update(createDiagram([createNode("a")]));
    renderer.update(createDiagram([createNode("b")]));

    expect(nodeIds(container)).toEqual([]);

    vi.advanceTimersToNextFrame();

    expect(nodeIds(container)).toEqual(["b"]);
    expect(render).toHaveBeenCalledTimes(1);
  });

  it("should re-render content only when type, label, size or data reference changes", () => {
    const render = vi.fn(box.render);
    const { container, renderer } = setup({ render });
    const data = { text: "x" };
    const base = createNode("a", { label: "A", data });

    renderer.update(createDiagram([base]));
    renderer.flush();
    const content = container.querySelector('[data-node-id="a"] > g');

    renderer.update(createDiagram([{ ...base, x: 5, y: 7 }]));
    renderer.flush();

    expect(render).toHaveBeenCalledTimes(1);
    expect(container.querySelector('[data-node-id="a"] > g')).toBe(content);
    expect(container.querySelector('[data-node-id="a"]')?.getAttribute("transform")).toBe("translate(5 7)");

    const changes: Partial<DiagramNode>[] = [{ label: "B" }, { width: 200 }, { height: 80 }, { data: { text: "x" } }];

    for (const change of changes) {
      renderer.update(createDiagram([{ ...base, ...change }]));
      renderer.flush();
    }

    expect(render).toHaveBeenCalledTimes(1 + changes.length);
  });

  it("should apply changes to a node mutated in place", () => {
    const render = vi.fn(box.render);
    const { container, renderer } = setup({ render });
    const node = createNode("a", { label: "A" });
    const diagram = createDiagram([node]);

    renderer.update(diagram);
    renderer.flush();
    node.x = 5;
    node.label = "B";
    renderer.update(diagram);
    renderer.flush();

    expect(render).toHaveBeenCalledTimes(2);
    expect(container.querySelector('[data-node-id="a"]')?.getAttribute("transform")).toBe("translate(5 0)");
  });

  it("should set user text through textContent", () => {
    const { container, renderer } = setup();

    renderer.update(createDiagram([createNode("a", { label: "<b>bold</b>" })]));
    renderer.flush();

    expect(container.querySelector("text")?.textContent).toBe("<b>bold</b>");
    expect(container.querySelector("b")).toBeNull();
  });

  it("should throw validation errors synchronously", () => {
    const { container, renderer } = setup();

    expect(() => renderer.update(createDiagram([createNode("a"), createNode("a")]))).toThrow(DiagramValidationError);
    expect(nodeIds(container)).toEqual([]);
  });

  it("should report every unknown node type with its id", () => {
    const { renderer } = setup();
    const diagram = createDiagram([createNode("a", { type: "x" }), createNode("b"), createNode("c", { type: "y" })]);

    let error: unknown;
    try {
      renderer.update(diagram);
    } catch (caught) {
      error = caught;
    }

    expect(error).toBeInstanceOf(DiagramValidationError);
    if (!(error instanceof DiagramValidationError)) throw error;
    expect(error.issues).toEqual([
      expect.objectContaining({ path: "nodes[0].type", id: "a" }),
      expect.objectContaining({ path: "nodes[2].type", id: "c" }),
    ]);
  });

  it("should remove the svg, cancel the pending frame and be idempotent on destroy", () => {
    const render = vi.fn(box.render);
    const { container, renderer } = setup({ render });

    renderer.update(createDiagram([createNode("a")]));
    renderer.destroy();
    renderer.destroy();
    vi.advanceTimersToNextFrame();

    expect(container.querySelector("svg")).toBeNull();
    expect(render).not.toHaveBeenCalled();
    expect(() => renderer.update(createDiagram([]))).toThrow("destroyed");
  });

  it("should re-render and change the class when the node type changes", () => {
    const render = vi.fn(box.render);
    const container = document.createElement("div");
    document.body.append(container);
    const renderer = createRenderer({ nodeTypes: { box, other: { render } }, context });
    renderer.mount(container);

    renderer.update(createDiagram([createNode("a")]));
    renderer.flush();
    renderer.update(createDiagram([createNode("a", { type: "other" })]));
    renderer.flush();

    expect(render).toHaveBeenCalledTimes(1);
    expect(container.querySelector('[data-node-id="a"]')?.getAttribute("class")).toBe("fc-node fc-node--other");
  });

  it("should do nothing on flush without a pending update", () => {
    const { container, renderer } = setup();

    renderer.flush();

    expect(nodeIds(container)).toEqual([]);
  });

  it("should throw when mounted after destroy", () => {
    const container = document.createElement("div");
    document.body.append(container);
    const renderer = createRenderer({ nodeTypes: { box }, context });

    renderer.destroy();

    expect(() => renderer.mount(container)).toThrow("destroyed");
  });

  it("should keep two instances in one document independent", () => {
    const first = setup();
    const second = setup();

    first.renderer.update(createDiagram([createNode("a")]));
    second.renderer.update(createDiagram([createNode("a"), createNode("b")]));
    vi.advanceTimersToNextFrame();
    first.renderer.destroy();

    expect(nodeIds(first.container)).toEqual([]);
    expect(nodeIds(second.container)).toEqual(["a", "b"]);
  });
});
