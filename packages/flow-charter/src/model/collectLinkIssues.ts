import { PORT_IDS } from "./constants";
import { createConnectionKey } from "./createConnectionKey";
import { createIssue } from "./createIssue";
import type { DiagramLink, DiagramValidationIssue } from "./types";

const LINK_ENDS = ["source", "target"] as const;

export function collectLinkIssues(
  links: readonly DiagramLink[],
  nodeIds: ReadonlySet<string>,
): DiagramValidationIssue[] {
  const firstPaths = new Map<string, string>();

  return links.flatMap((link, index) => {
    const path = `links[${index}]`;
    const endIssues = collectEndIssues(link, path, nodeIds);

    if (isSelfConnected(link)) {
      return [...endIssues, createIssue(`${path}.target`, "a port cannot be linked to itself", link.id)];
    }

    const key = createConnectionKey(link);
    const firstPath = firstPaths.get(key);
    if (firstPath) {
      return [...endIssues, createIssue(path, `duplicate link, ${firstPath} already joins these ports`, link.id)];
    }

    firstPaths.set(key, path);
    return endIssues;
  });
}

function collectEndIssues(link: DiagramLink, path: string, nodeIds: ReadonlySet<string>): DiagramValidationIssue[] {
  return LINK_ENDS.flatMap((end) => {
    const { nodeId, portId } = link[end];
    const issues: DiagramValidationIssue[] = [];

    if (!nodeIds.has(nodeId)) {
      issues.push(createIssue(`${path}.${end}.nodeId`, `${JSON.stringify(nodeId)} does not match any node`, link.id));
    }

    if (!PORT_IDS.includes(portId)) {
      const problem = `unknown port ${JSON.stringify(portId)}, expected one of: ${PORT_IDS.join(", ")}`;
      issues.push(createIssue(`${path}.${end}.portId`, problem, link.id));
    }

    return issues;
  });
}

function isSelfConnected({ source, target }: DiagramLink): boolean {
  return source.nodeId === target.nodeId && source.portId === target.portId;
}
