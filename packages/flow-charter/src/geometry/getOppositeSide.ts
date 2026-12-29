import type { Side } from "./types";

const OPPOSITE_SIDES: Record<Side, Side> = {
  top: "bottom",
  right: "left",
  bottom: "top",
  left: "right",
};

/** Returns the side facing `side`; a link end without a port takes the side opposite to the other end. */
export function getOppositeSide(side: Side): Side {
  return OPPOSITE_SIDES[side];
}
