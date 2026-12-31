import { getPortPosition } from "geometry/getPortPosition";
import type { DiagramNode, NodeType, PortId } from "model/types";
import { createSvgElement } from "utils/createSvgElement";
import { setTranslate } from "utils/setTranslate";
import type { View } from "./types";

const PORT_IDS: readonly PortId[] = [
  "top-1",
  "top-2",
  "right-1",
  "right-2",
  "bottom-1",
  "bottom-2",
  "left-1",
  "left-2",
];
// A zero-length line with round caps draws a dot whose size `non-scaling-stroke` keeps on the screen; a `circle`
// scaled that way cannot be hit.
const DOT_PATH = "M 0 0 h 0.01";

/** Returns the view of the 8 ports of a node. */
export function createPortsView(id: string, { shape, width, height }: NodeType): View<DiagramNode> {
  const element = createSvgElement("g", { class: "fc-ports", "data-node-id": id });
  let x: number | undefined;
  let y: number | undefined;

  for (const portId of PORT_IDS) {
    const port = createSvgElement("g", { class: "fc-port", "data-port-id": portId });

    setTranslate(port, getPortPosition({ x: 0, y: 0, width, height }, shape, portId));
    port.append(
      createSvgElement("path", { class: "fc-port__hit", d: DOT_PATH }),
      createSvgElement("path", { class: "fc-port__dot", d: DOT_PATH }),
    );
    element.append(port);
  }

  const update = (node: DiagramNode): void => {
    if (node.x === x && node.y === y) return;

    ({ x, y } = node);
    setTranslate(element, node);
  };

  return {
    element,
    update,
  };
}
