/**
 * Adds `fc-ports--hover` to the ports of the node under a mouse or pen cursor. A link over a node is not the node, so
 * the ports are hidden there.
 */
export function showPortsOnHover(svg: SVGSVGElement, ports: SVGGElement): void {
  svg.addEventListener("pointerover", (event) => {
    if (event.pointerType === "touch") return;

    // the node or its ports, which may stick out of its outline
    const owner = event.target instanceof Element ? event.target.closest("[data-node-id]") : null;

    showPorts(ports, owner?.getAttribute("data-node-id") ?? null);
  });
  svg.addEventListener("pointerleave", () => showPorts(ports, null));
}

function showPorts(ports: SVGGElement, nodeId: string | null): void {
  for (const group of ports.children) {
    group.classList.toggle("fc-ports--hover", group.getAttribute("data-node-id") === nodeId);
  }
}
