const SVG_NS = "http://www.w3.org/2000/svg";

/** Creates an element in the SVG namespace. Set user text through `textContent`, never `innerHTML`. */
export function createSvgElement<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attributes: Record<string, string> = {},
): SVGElementTagNameMap[K] {
  const element = document.createElementNS(SVG_NS, tag);

  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);

  return element;
}
