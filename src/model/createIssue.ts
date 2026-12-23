import type { DiagramValidationIssue } from "./types";

/** An empty `id` is left out: it identifies nothing and is reported as an issue of its own. */
export function createIssue(path: string, problem: string, id = ""): DiagramValidationIssue {
  if (!id) return { path, message: `${path}: ${problem}` };

  return { path, id, message: `${path} (id ${JSON.stringify(id)}): ${problem}` };
}
