interface Point {
  x: number;
  y: number;
}

/** Moves an SVG element to `x`, `y` with a `translate` transform. */
export function setTranslate(element: SVGElement, { x, y }: Point): void {
  element.setAttribute("transform", `translate(${x} ${y})`);
}
