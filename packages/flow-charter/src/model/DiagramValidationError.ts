import type { DiagramValidationIssue } from "./types";

/** Thrown by `validateDiagram`; lists every problem found in the diagram. */
export class DiagramValidationError extends Error {
  readonly issues: DiagramValidationIssue[];

  constructor(issues: DiagramValidationIssue[]) {
    super(
      `Invalid diagram (${issues.length} ${issues.length === 1 ? "issue" : "issues"}):\n${issues
        .map((issue) => `- ${issue.message}`)
        .join("\n")}`,
    );
    this.name = "DiagramValidationError";
    this.issues = issues;
  }
}
