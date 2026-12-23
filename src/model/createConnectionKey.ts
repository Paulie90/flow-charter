import type { Link, PortRef } from "./types";

/** Returns the same key for A→B and B→A: only one link may join a pair of ports, whatever its direction. */
export function createConnectionKey({ source, target }: Pick<Link, "source" | "target">): string {
  return JSON.stringify([createPortKey(source), createPortKey(target)].sort());
}

function createPortKey({ nodeId, portId }: PortRef): string {
  return JSON.stringify([nodeId, portId]);
}
