import type { Rect } from "geometry/types";
import { isColliding } from "./isColliding";

/** Returns the ids of the items that collide with any other item. */
export function findOverlappingIds(items: readonly (Rect & { id: string })[], gridSize: number): Set<string> {
  const ids = new Set<string>();

  items.forEach((first, index) => {
    for (const second of items.slice(index + 1)) {
      if (!isColliding(first, second, gridSize)) continue;

      ids.add(first.id);
      ids.add(second.id);
    }
  });

  return ids;
}
