interface Point {
  x: number;
  y: number;
}

/** Moves an SVG element to `x`, `y` with a `translate` transform; writes nothing when it is there already. */
export function setTranslate(element: SVGElement, { x, y }: Point): void {
  const transform = `translate(${x} ${y})`;
  if (element.getAttribute("transform") !== transform) element.setAttribute("transform", transform);
}
