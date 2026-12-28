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
  return LINK_ENDS.filter((end) => !nodeIds.has(link[end].nodeId)).map((end) =>
    createIssue(`${path}.${end}.nodeId`, `${JSON.stringify(link[end].nodeId)} does not match any node`, link.id),
  );
}

function isSelfConnected({ source, target }: DiagramLink): boolean {
  return source.nodeId === target.nodeId && source.portId === target.portId;
}
