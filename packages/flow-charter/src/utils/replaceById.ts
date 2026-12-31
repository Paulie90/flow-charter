/** Returns a new list with the item of the same id replaced by `item`. */
export function replaceById<Item extends { id: string }>(items: readonly Item[], item: Item): Item[] {
  return items.map((candidate) => (candidate.id === item.id ? item : candidate));
}
