import type { DiagramLink } from "./types";

/** Copies the fields of a link and its ends; the host's `data` stays the same reference. */
export function copyLink<Link extends Omit<DiagramLink, "id">>(link: Link): Link {
  return {
    ...link,
    source: { ...link.source },
    target: { ...link.target },
  };
}
