import { DiagramValidationError } from "./DiagramValidationError";
import type { Diagram, DiagramValidationIssue } from "./types";

/**
 * Checks the rules the types cannot express: non-empty unique ids, edge references, finite positions and sizes.
 * @throws {DiagramValidationError} listing every problem found.
 */
export function validateDiagram(diagram: Diagram): void {
  const issues = collectIssues(diagram);
  if (issues.length > 0) throw new DiagramValidationError(issues);
}

function collectIssues({ nodes, edges }: Diagram): DiagramValidationIssue[] {
  const issues: DiagramValidationIssue[] = [];
  // id -> path of its first use, shared by nodes and edges
  const usedIds = new Map<string, string>();
  const nodeIds = new Set(nodes.map((node) => node.id).filter((id) => id !== ""));

  nodes.forEach((node, index) => {
    const path = `nodes[${index}]`;
    // an empty id is reported once by checkId, not repeated in other issues of the node
    const id = node.id || undefined;

    checkId(issues, usedIds, path, node.id);

    if (node.type === "") report(issues, `${path}.type`, "type must be a non-empty string", id);

    for (const key of ["x", "y"] as const) {
      if (!Number.isFinite(node[key])) report(issues, `${path}.${key}`, `${key} must be a finite number`, id);
    }

    for (const key of ["width", "height"] as const) {
      const value = node[key];

      if (!Number.isFinite(value) || value <= 0) {
        report(issues, `${path}.${key}`, `${key} must be a finite number greater than 0`, id);
      }
    }
  });

  edges.forEach((edge, index) => {
    const path = `edges[${index}]`;
    const id = edge.id || undefined;

    checkId(issues, usedIds, path, edge.id);

    for (const key of ["source", "target"] as const) {
      const value = edge[key];

      if (!nodeIds.has(value)) {
        report(issues, `${path}.${key}`, `${key} ${JSON.stringify(value)} does not match any node`, id);
      }
    }
  });

  return issues;
}

function report(issues: DiagramValidationIssue[], path: string, message: string, id?: string): void {
  const owner = path.split(".")[0]; // `nodes[2]` of `nodes[2].width`

  issues.push({
    path,
    ...(id === undefined ? {} : { id }),
    message: `${owner}${id === undefined ? "" : ` (id ${JSON.stringify(id)})`}: ${message}`,
  });
}

function checkId(issues: DiagramValidationIssue[], usedIds: Map<string, string>, path: string, id: string): void {
  if (id === "") {
    report(issues, `${path}.id`, "id must be a non-empty string");
    return;
  }

  const first = usedIds.get(id);
  if (first === undefined) usedIds.set(id, path);
  else report(issues, `${path}.id`, `duplicate id, already used by ${first}`, id);
}
