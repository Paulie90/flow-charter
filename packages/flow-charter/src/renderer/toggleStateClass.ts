/** Sets the class on the elements of the layer whose id is in the set and removes it from the others. */
export function toggleStateClass(
  layer: SVGGElement,
  idAttribute: "data-node-id" | "data-link-id",
  className: string,
  ids: ReadonlySet<string>,
): void {
  for (const element of layer.children) {
    element.classList.toggle(className, ids.has(element.getAttribute(idAttribute) ?? ""));
  }
}
