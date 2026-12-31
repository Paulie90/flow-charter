import type { View, ViewList } from "./types";

/** Returns the views of one layer, keyed by `getKey`; the elements in the layer follow the order of the items. */
export function createViewList<Item, ItemView extends View<Item>>(
  layer: SVGGElement,
  getKey: (item: Item) => string,
  createView: (item: Item) => ItemView,
): ViewList<Item, ItemView> {
  const views = new Map<string, ItemView>();

  const update = (items: readonly Item[]): void => {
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
  };

  return {
    views,
    update,
  };
}
