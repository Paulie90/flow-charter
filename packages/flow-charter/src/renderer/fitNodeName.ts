import { getLineWidth } from "geometry/getLineWidth";
import type { NodeType } from "model/types";
import { truncateText } from "./truncateText";
import type { TextMeasurer, TextStyle } from "./types";

/** Returns the node name cut to the width of the shape at the height of the text, less the padding. */
export function fitNodeName(
  name: string,
  type: Pick<NodeType, "shape" | "width" | "height">,
  style: TextStyle,
  measurer: TextMeasurer,
): string {
  const { height } = measurer.measureText(name, style);
  const maxWidth = getLineWidth(type, type.shape, height) - measurer.getLimits(style).padding.width;

  return truncateText(name, maxWidth, (text) => measurer.measureText(text, style).width);
}
