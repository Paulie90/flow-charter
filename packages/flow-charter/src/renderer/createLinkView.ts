import { createLinkGeometry } from "geometry/createLinkGeometry";
import type { Side } from "geometry/types";
import { createSvgElement } from "utils/createSvgElement";
import { setTranslate } from "utils/setTranslate";
import { fitLinkName } from "./fitLinkName";
import type { LinkItem, NamedView, TextMeasurer, TextStyle } from "./types";

const NAME_STYLE: TextStyle = { groupClass: "fc-link", textClass: "fc-link__name" };
// the tip is at 0, 0 and points to the right
const ARROW_PATH = "M 0 0 L -10 -5 L -10 5 Z";
/** Turns the arrow into the port on this side of the target node. */
const ARROW_ANGLES: Record<Side, number> = {
  left: 0,
  top: 90,
  right: 180,
  bottom: 270,
};

/** Returns the view of a link: the curve, the arrow, the hit area and the name in the middle of the curve. */
export function createLinkView(id: string, gridSize: number, measurer: TextMeasurer): NamedView<LinkItem> {
  const element = createSvgElement("g", { class: "fc-link", "data-link-id": id });
  const title = createSvgElement("title");
  const line = createSvgElement("path", { class: "fc-link__path" });
  const arrow = createSvgElement("path", { class: "fc-link__arrow", d: ARROW_PATH });
  const hit = createSvgElement("path", { class: "fc-link__hit" });
  const label = createSvgElement("g", { class: "fc-link__label" });
  const background = createSvgElement("rect", { class: "fc-link__name-background" });
  const text = createSvgElement("text", { class: "fc-link__name" });
  let name = "";
  let path = "";

  label.append(background, text);
  element.append(title, line, arrow, hit, label);

  const fitName = (): void => {
    const fitted = fitLinkName(name, NAME_STYLE, measurer);
    const { width, height } = fitted.background;

    background.setAttribute("x", String(-width / 2));
    background.setAttribute("y", String(-height / 2));
    background.setAttribute("width", String(width));
    background.setAttribute("height", String(height));
    text.textContent = fitted.text;
    title.textContent = fitted.text === name ? "" : name;
  };

  const update = ({ link, source, target }: LinkItem): void => {
    const geometry = createLinkGeometry(source, target, gridSize);

    // the path changes with every change of an end, so the arrow and the name are moved with it
    if (geometry.path !== path) {
      path = geometry.path;
      line.setAttribute("d", path);
      hit.setAttribute("d", path);
      arrow.setAttribute("transform", `translate(${target.x} ${target.y}) rotate(${ARROW_ANGLES[target.side]})`);
      setTranslate(label, geometry.labelPosition);
    }

    const nextName = link.name ?? "";
    if (nextName === name) return;

    name = nextName;
    fitName();
  };

  return {
    element,
    update,
    fitName,
  };
}
