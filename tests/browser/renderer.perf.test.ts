import type { Diagram, DiagramNode } from "index";
import { createRenderer } from "renderer/createRenderer";
import type { NodeType } from "renderer/types";
import { createSvgElement } from "utils/createSvgElement";
import { describe, expect, it } from "vitest";

const NODE_COUNT = 1000;
const FRAME_COUNT = 60;
const COLUMNS = 40;

const box: NodeType = {
  render: (node) => {
    const group = createSvgElement("g");
    const text = createSvgElement("text", { x: "8", y: "24" });

    text.textContent = node.label ?? "";
    group.append(createSvgElement("rect", { width: `${node.width}`, height: `${node.height}` }), text);

    return group;
  },
};

function createDiagram(offset: number, label: string): Diagram {
  const nodes = Array.from(
    { length: NODE_COUNT },
    (_, index): DiagramNode => ({
      id: `n${index}`,
      type: "box",
      label: `${label} ${index}`,
      x: (index % COLUMNS) * 140 + offset,
      y: Math.floor(index / COLUMNS) * 60 + offset,
      width: 120,
      height: 40,
    }),
  );

  return { version: 1, nodes, edges: [] };
}

function time(action: () => void): number {
  const start = performance.now();

  action();

  return performance.now() - start;
}

function nextFrame(): Promise<number> {
  return new Promise<number>((resolve) => requestAnimationFrame(resolve));
}

describe("createRenderer performance", () => {
  it(`should render and update ${NODE_COUNT} nodes`, async () => {
    const container = document.createElement("div");
    document.body.append(container);

    const renderer = createRenderer({
      nodeTypes: { box },
      context: { measureText: () => ({ width: 0, height: 0 }) },
    });
    renderer.mount(container);

    const firstFlush = time(() => {
      renderer.update(createDiagram(0, "Node"));
      renderer.flush();
    });
    const moveAll = time(() => {
      renderer.update(createDiagram(10, "Node"));
      renderer.flush();
    });
    const rerenderAll = time(() => {
      renderer.update(createDiagram(10, "Step"));
      renderer.flush();
    });

    // pan proxy: one transform per frame on the nodes group (real pan and zoom come in CHA-18)
    const nodesGroup = container.querySelector("g.fc-chart__nodes");
    if (!nodesGroup) throw new Error("Nodes group not found");
    const frames: number[] = [];
    let last = await nextFrame();

    for (let frame = 1; frame <= FRAME_COUNT; frame++) {
      nodesGroup.setAttribute("transform", `translate(${-frame * 5} ${-frame * 2}) scale(${1 + frame / 100})`);
      const now = await nextFrame();
      frames.push(now - last);
      last = now;
    }

    const averageFrame = frames.reduce((sum, value) => sum + value, 0) / frames.length;
    const maxFrame = Math.max(...frames);

    console.info(
      `[perf] ${NODE_COUNT} nodes: first flush ${firstFlush.toFixed(1)} ms, move all ${moveAll.toFixed(1)} ms, ` +
        `re-render all ${rerenderAll.toFixed(1)} ms, pan ${FRAME_COUNT} frames avg ${averageFrame.toFixed(1)} ms, ` +
        `max ${maxFrame.toFixed(1)} ms`,
    );

    expect(container.querySelectorAll("[data-node-id]")).toHaveLength(NODE_COUNT);
    // generous bounds: catch only gross regressions, not machine noise
    expect(firstFlush).toBeLessThan(2000);
    expect(moveAll).toBeLessThan(1000);
    expect(rerenderAll).toBeLessThan(2000);
    expect(averageFrame).toBeLessThan(100);

    renderer.destroy();
  });
});
