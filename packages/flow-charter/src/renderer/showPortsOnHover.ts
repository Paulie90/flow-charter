import { toggleStateClass } from "./toggleStateClass";

/**
 * Adds `fc-ports--hover` to the ports of the node under a mouse or pen cursor. A link over a node is not the node, so
 * the ports are hidden there.
 */
export function showPortsOnHover(svg: SVGSVGElement, ports: SVGGElement): void {
  const showPorts = (nodeId?: string | null): void =>
    toggleStateClass(ports, "data-node-id", "fc-ports--hover", new Set(nodeId ? [nodeId] : []));

  svg.addEventListener("pointerover", (event) => {
    if (event.pointerType === "touch") return;

    // the node or its ports, which may stick out of its outline
    const owner = event.target instanceof Element ? event.target.closest("[data-node-id]") : null;

    showPorts(owner?.getAttribute("data-node-id"));
  });
  svg.addEventListener("pointerleave", () => showPorts());
}
