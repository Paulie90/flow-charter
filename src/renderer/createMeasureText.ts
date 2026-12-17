import type { Size } from "model/types";
import { createSvgElement } from "utils/createSvgElement";

/**
 * Creates `measureText` for a chart: a `<text>` in a hidden group of the chart SVG, measured with `getBBox()`.
 * `visibility: hidden`, not `display: none`, because `getBBox()` needs a rendered element.
 */
export function createMeasureText(svg: SVGSVGElement): (text: string, className?: string) => Size {
  const group = createSvgElement("g", { class: "fc-chart__measure", visibility: "hidden", "aria-hidden": "true" });
  const element = createSvgElement("text");

  group.append(element);
  svg.append(group);

  return (text, className) => {
    if (className === undefined) element.removeAttribute("class");
    else element.setAttribute("class", className);
    element.textContent = text;

    const { width, height } = element.getBBox();

    return {
      width,
      height,
    };
  };
}
