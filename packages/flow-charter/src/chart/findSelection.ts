import type { Diagram } from "model/types";
import type { Selection } from "./types";

/** Returns the selection of the node or link with this id, or `undefined` when the diagram has none. */
export function findSelection({ nodes, links }: Diagram, id: string): Selection | undefined {
  if (nodes.some((node) => node.id === id)) return { kind: "node", id };
  if (links.some((link) => link.id === id)) return { kind: "link", id };

  return undefined;
}
