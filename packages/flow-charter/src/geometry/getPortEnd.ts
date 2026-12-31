import type { Rect } from "grid/types";
import type { NodeShape, PortId } from "model/types";
import { getPortPosition } from "./getPortPosition";
import { getPortSide } from "./getPortSide";
import type { LinkEnd } from "./types";

/** Returns the link end at a port: its place on the outline and the side the link leaves it by. */
export function getPortEnd(rect: Rect, shape: NodeShape, portId: PortId): LinkEnd {
  return {
    ...getPortPosition(rect, shape, portId),
    side: getPortSide(portId),
  };
}
