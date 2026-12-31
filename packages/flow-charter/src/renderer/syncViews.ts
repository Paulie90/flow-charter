import type { View } from "./types";

/**
 * Makes the layer hold one view per item, in the order of the items: removes the views without an item, creates the
 * missing ones and updates all. Moves only the elements that are out of place.
 */
export function syncViews<Item, ItemView extends View<Item>>(
  layer: SVGGElement,
  views: Map<string, ItemView>,
  items: readonly Item[],
  getKey: (item: Item) => string,
  createView: (item: Item) => ItemView,
): void {
  const keys = new Set(items.map(getKey));

  for (const [key, view] of views) {
    if (keys.has(key)) continue;

    view.element.remove();
    views.delete(key);
  }

  items.forEach((item, index) => {
    const key = getKey(item);
    const view = views.get(key) ?? createView(item);

    views.set(key, view);
    view.update(item);

    const current = layer.children.item(index);
    if (current !== view.element) layer.insertBefore(view.element, current);
  });
}
