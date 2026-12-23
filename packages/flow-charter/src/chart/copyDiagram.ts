import type { Diagram, Edge } from "model/types";

/** Copies the diagram, its nodes, edges and edge styles; `data` is kept by reference. */
export function copyDiagram({ version, nodes, edges }: Diagram): Diagram {
  return {
    version,
    nodes: nodes.map((node) => ({ ...node })),
    edges: edges.map(copyEdge),
  };
}

function copyEdge(edge: Edge): Edge {
  return edge.style ? { ...edge, style: { ...edge.style } } : { ...edge };
}
