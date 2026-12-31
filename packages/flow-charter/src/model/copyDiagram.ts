import { copyLink } from "./copyLink";
import { copyNode } from "./copyNode";
import type { Diagram } from "./types";

/** Copies the diagram, its nodes, links and viewport; the host's `data` stays the same reference. */
export function copyDiagram({ version, nodes, links, viewport }: Diagram): Diagram {
  return {
    version,
    nodes: nodes.map(copyNode),
    links: links.map(copyLink),
    ...(viewport && { viewport: { pan: { ...viewport.pan }, zoom: viewport.zoom } }),
  };
}
