import { createIssue } from "./createIssue";
import type { DiagramValidationIssue } from "./types";

export interface IdEntry {
  id: string;
  /** Path of the element that has the id, e.g. `nodes[2]`. */
  path: string;
}

/** Reports empty ids and ids used more than once; all entries share one id space. */
export function collectIdIssues(entries: readonly IdEntry[]): DiagramValidationIssue[] {
  const firstPaths = new Map<string, string>();

  return entries.flatMap(({ id, path }) => {
    if (!id) return [createIssue(`${path}.id`, "id must be a non-empty string")];

    const firstPath = firstPaths.get(id);
    if (firstPath) return [createIssue(`${path}.id`, `duplicate id, already used by ${firstPath}`, id)];

    firstPaths.set(id, path);
    return [];
  });
}
