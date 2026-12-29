import type { Size } from "geometry/types";

/** Classes that select the font and the limits, e.g. `fc-node fc-node--decision` and `fc-node__name`. */
export interface TextStyle {
  groupClass: string;
  textClass: string;
}

/** Total padding of both sides; `maxWidth` is `Infinity` without a limit. */
export interface TextLimits {
  padding: Size;
  maxWidth: number;
}

export interface TextMeasurer {
  measureText(text: string, style: TextStyle): Size;
  getLimits(style: TextStyle): TextLimits;
  destroy(): void;
}

/** `background` includes the padding; 0 × 0 for an empty name. */
export interface LinkName {
  text: string;
  background: Size;
}
