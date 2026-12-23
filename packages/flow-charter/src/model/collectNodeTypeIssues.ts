import { collectIdIssues } from "./collectIdIssues";
import { NODE_SHAPES } from "./constants";
import { createIssue } from "./createIssue";
import type { DiagramValidationIssue, NodeType } from "./types";

const SIZE_KEYS = ["width", "height"] as const;
// fractional grids: 0.3 / 0.1 is 2.9999999999999996
const MULTIPLE_TOLERANCE = 1e-9;

export function collectNodeTypeIssues(nodeTypes: readonly NodeType[], gridSize: number): DiagramValidationIssue[] {
  const entries = nodeTypes.map(({ id }, index) => ({ id, path: `nodeTypes[${index}]` }));

  return [
    ...collectIdIssues(entries),
    ...nodeTypes.flatMap((nodeType, index) => collectShapeAndSizeIssues(nodeType, `nodeTypes[${index}]`, gridSize)),
  ];
}

function collectShapeAndSizeIssues(nodeType: NodeType, path: string, gridSize: number): DiagramValidationIssue[] {
  const { id, shape } = nodeType;
  const sizeIssues = SIZE_KEYS.filter((key) => !isPositiveMultiple(nodeType[key], gridSize)).map((key) =>
    createIssue(`${path}.${key}`, `${key} must be a positive multiple of gridSize (${gridSize})`, id),
  );

  if (NODE_SHAPES.includes(shape)) return sizeIssues;

  const problem = `unknown shape ${JSON.stringify(shape)}, expected one of: ${NODE_SHAPES.join(", ")}`;

  return [createIssue(`${path}.shape`, problem, id), ...sizeIssues];
}

function isPositiveMultiple(value: number, step: number): boolean {
  const ratio = value / step;

  return Number.isFinite(ratio) && Math.round(ratio) >= 1 && Math.abs(ratio - Math.round(ratio)) < MULTIPLE_TOLERANCE;
}
