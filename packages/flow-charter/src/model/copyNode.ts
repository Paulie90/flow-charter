import type { DiagramNode } from "./types";

/** Copies the fields of a node; the host's `data` stays the same reference. */
export function copyNode<Node extends Omit<DiagramNode, "id">>(node: Node): Node {
  return { ...node };
}
