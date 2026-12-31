import { collectIdIssues } from "./collectIdIssues";
import { createIssue } from "./createIssue";
import type { DiagramValidationIssue, NodeType } from "./types";

const SIZE_KEYS = ["width", "height"] as const;
// a type id becomes the class `fc-node--<id>`, which must not read as a node state (§13)
const NODE_STATES: ReadonlySet<string> = new Set(["selected", "dragging", "blocked", "overlap", "pending", "editing"]);
// fractional grids: 0.3 / 0.1 is 2.9999999999999996
const MULTIPLE_TOLERANCE = 1e-9;

export function collectNodeTypeIssues(nodeTypes: readonly NodeType[], gridSize: number): DiagramValidationIssue[] {
  const entries = nodeTypes.map(({ id }, index) => ({ id, path: `nodeTypes[${index}]` }));

  return [
    ...collectIdIssues(entries),
    ...nodeTypes.flatMap(({ id }, index) => collectClassNameIssues(id, `nodeTypes[${index}]`)),
    ...nodeTypes.flatMap((nodeType, index) => collectSizeIssues(nodeType, `nodeTypes[${index}]`, gridSize)),
  ];
}

function collectClassNameIssues(id: string, path: string): DiagramValidationIssue[] {
  if (/\s/.test(id)) return [createIssue(`${path}.id`, "id must not contain whitespace", id)];
  if (NODE_STATES.has(id)) return [createIssue(`${path}.id`, "id must not be the name of a node state", id)];

  return [];
}

function collectSizeIssues(nodeType: NodeType, path: string, gridSize: number): DiagramValidationIssue[] {
  return SIZE_KEYS.filter((key) => !isPositiveMultiple(nodeType[key], gridSize)).map((key) =>
    createIssue(`${path}.${key}`, `${key} must be a positive multiple of gridSize (${gridSize})`, nodeType.id),
  );
}

function isPositiveMultiple(value: number, step: number): boolean {
  const ratio = value / step;

  return Number.isFinite(ratio) && Math.round(ratio) >= 1 && Math.abs(ratio - Math.round(ratio)) < MULTIPLE_TOLERANCE;
}
