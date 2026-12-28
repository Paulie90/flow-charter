import type { NodeType, Size } from "index";
import { createChart } from "index";
import { afterEach, describe, expect, it } from "vitest";

describe("RenderContext.measureText", () => {
  afterEach(() => {
    document.body.replaceChildren();
  });

  it("should measure text inside render", () => {
    const sizes: Size[] = [];
    const box: NodeType = {
      render: (node, ctx) => {
        sizes.push(ctx.measureText(node.label ?? ""), ctx.measureText(node.label ?? "", "big"));

        return document.createElementNS("http://www.w3.org/2000/svg", "g");
      },
    };
    const style = document.createElement("style");
    const container = document.createElement("div");

    style.textContent = ".big { font-size: 40px; }";
    document.body.append(style, container);
    createChart(container, {
      nodeTypes: { box },
      diagram: {
        version: 1,
        nodes: [{ id: "a", type: "box", label: "Zażółć", x: 0, y: 0, width: 1, height: 1 }],
        edges: [],
      },
    });

    const [plain, big] = sizes;
    expect(plain?.width).toBeGreaterThan(0);
    expect(plain?.height).toBeGreaterThan(0);
    expect(big?.width).toBeGreaterThan(plain?.width ?? Number.POSITIVE_INFINITY);
    expect(container.querySelector(".fc-chart__measure")?.getAttribute("visibility")).toBe("hidden");
  });
});
