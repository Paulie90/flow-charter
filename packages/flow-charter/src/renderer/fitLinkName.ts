import { truncateText } from "./truncateText";
import type { LinkName, TextMeasurer, TextStyle } from "./types";

/** Returns the link name cut to the maximum width of its style and the size of the background under it. */
export function fitLinkName(name: string, style: TextStyle, measurer: TextMeasurer): LinkName {
  if (name === "") {
    return {
      text: "",
      background: { width: 0, height: 0 },
    };
  }

  const { padding, maxWidth } = measurer.getLimits(style);
  const text = truncateText(name, maxWidth, (candidate) => measurer.measureText(candidate, style).width);
  const { width, height } = measurer.measureText(text, style);

  return {
    text,
    background: {
      width: width + padding.width,
      height: height + padding.height,
    },
  };
}
