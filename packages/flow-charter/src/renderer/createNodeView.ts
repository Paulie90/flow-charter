import type { DiagramNode, NodeType } from "model/types";
import { createSvgElement } from "utils/createSvgElement";
import { setTranslate } from "utils/setTranslate";
import { createNodeShape } from "./createNodeShape";
import { fitNodeName } from "./fitNodeName";
import type { NamedView, TextMeasurer, TextStyle } from "./types";

/** Returns the view of a node: its shape and its name, centred and cut to fit. */
export function createNodeView(id: string, type: NodeType, measurer: TextMeasurer): NamedView<DiagramNode> {
  const className = [`fc-node fc-node--${type.id}`, type.className].filter(Boolean).join(" ");
  const style: TextStyle = { groupClass: className, textClass: "fc-node__name" };
  const element = createSvgElement("g", { class: className, "data-node-id": id });
  const title = createSvgElement("title");
  const text = createSvgElement("text", {
    class: "fc-node__name",
    x: type.width / 2,
    y: type.height / 2,
  });
  let name = "";

  element.append(title, createNodeShape(type), text);

  const fitName = (): void => {
    const fitted = fitNodeName(name, type, style, measurer);

    text.textContent = fitted;
    title.textContent = fitted === name ? "" : name;
  };

  const update = (node: DiagramNode): void => {
    setTranslate(element, node);

    const nextName = node.name ?? "";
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
