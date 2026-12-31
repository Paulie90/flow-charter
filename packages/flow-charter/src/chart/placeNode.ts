import type { Rect } from "geometry/types";
import { findNearestFreePosition } from "grid/findNearestFreePosition";
import type { DiagramNode, DiagramRules, NodeType } from "model/types";
import { getExisting } from "utils/getExisting";

/**
 * Returns the node on the grid position nearest to its own that does not collide with the other nodes. `x`, `y` and
 * the type must be valid.
 */
export function placeNode(
  node: DiagramNode,
  nodes: readonly DiagramNode[],
  { nodeTypes, gridSize }: Pick<DiagramRules, "nodeTypes" | "gridSize">,
): DiagramNode {
  const types = new Map(nodeTypes.map((type) => [type.id, type]));
  const obstacles = nodes.filter(({ id }) => id !== node.id).map((other) => getRect(other, types));
  const { x, y } = findNearestFreePosition(getRect(node, types), obstacles, gridSize);

  return {
    ...node,
    x,
    y,
  };
}

function getRect({ x, y, type }: DiagramNode, types: ReadonlyMap<string, NodeType>): Rect {
  const { width, height } = getExisting(types, type);

  return {
    x,
    y,
    width,
    height,
  };
}
