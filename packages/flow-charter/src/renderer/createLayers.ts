import { createSvgElement } from "utils/createSvgElement";
import type { Layers } from "./types";

/** Returns a detached `div.fc-chart` with the layers of the chart, from the bottom up. */
export function createLayers(): Layers {
  const root = document.createElement("div");
  const svg = createSvgElement("svg", { class: "fc-chart__svg" });
  const viewport = createLayer("viewport");
  const nodes = createLayer("nodes");
  const links = createLayer("links");
  const ports = createLayer("ports");

  // the grid, handles and active layers stay empty until their tasks draw in them
  viewport.append(nodes, links, ports, createLayer("handles"), createLayer("active"));
  svg.append(createLayer("grid"), viewport);
  root.className = "fc-chart";
  root.append(svg);

  return {
    root,
    svg,
    nodes,
    links,
    ports,
  };
}

function createLayer(name: string): SVGGElement {
  return createSvgElement("g", { class: `fc-chart__${name}` });
}
