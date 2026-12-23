import { collectIdIssues } from "./collectIdIssues";
import { collectLinkIssues } from "./collectLinkIssues";
import { createIssue } from "./createIssue";
import type { Diagram, DiagramNode, DiagramValidationIssue, NodeType, Viewport } from "./types";

const AXES = ["x", "y"] as const;

export function collectDiagramIssues(
  { nodes, links, viewport }: Diagram,
  nodeTypes: readonly NodeType[],
): DiagramValidationIssue[] {
  const typeIds = new Set(nodeTypes.map(({ id }) => id));
  const nodeIds = new Set(nodes.map(({ id }) => id));

  return [
    ...collectIdIssues([
      ...nodes.map(({ id }, index) => ({ id, path: `nodes[${index}]` })),
      ...links.map(({ id }, index) => ({ id, path: `links[${index}]` })),
    ]),
    ...nodes.flatMap((node, index) => collectNodeIssues(node, `nodes[${index}]`, typeIds)),
    ...collectLinkIssues(links, nodeIds),
    ...(viewport ? collectViewportIssues(viewport) : []),
  ];
}

function collectNodeIssues(node: DiagramNode, path: string, typeIds: ReadonlySet<string>): DiagramValidationIssue[] {
  const positionIssues = AXES.filter((axis) => !Number.isFinite(node[axis])).map((axis) =>
    createIssue(`${path}.${axis}`, `${axis} must be a finite number`, node.id),
  );

  if (typeIds.has(node.type)) return positionIssues;

  return [createIssue(`${path}.type`, `unknown node type ${JSON.stringify(node.type)}`, node.id), ...positionIssues];
}

function collectViewportIssues({ pan, zoom }: Viewport): DiagramValidationIssue[] {
  const values = [
    ["pan.x", pan.x],
    ["pan.y", pan.y],
    ["zoom", zoom],
  ] as const;

  return values
    .filter(([, value]) => !Number.isFinite(value))
    .map(([key]) => createIssue(`viewport.${key}`, `${key} must be a finite number`));
}
