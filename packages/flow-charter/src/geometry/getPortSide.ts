import type { PortId } from "model/types";
import type { Side } from "./types";

const PORT_SIDES: Record<PortId, Side> = {
  "top-1": "top",
  "top-2": "top",
  "right-1": "right",
  "right-2": "right",
  "bottom-1": "bottom",
  "bottom-2": "bottom",
  "left-1": "left",
  "left-2": "left",
};

/** Returns the side named by the port id; a link leaves the port in that direction, whatever the shape. */
export function getPortSide(portId: PortId): Side {
  return PORT_SIDES[portId];
}
