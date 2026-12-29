const ELLIPSIS = "…";

/**
 * Returns `text` if it fits in `maxWidth`, else its longest beginning that fits with "…" after it, cut between
 * graphemes. Returns "…" when nothing else fits.
 */
export function truncateText(text: string, maxWidth: number, measureWidth: (text: string) => number): string {
  if (text === "" || measureWidth(text) <= maxWidth) return text;

  const graphemes = Array.from(new Intl.Segmenter().segment(text), ({ segment }) => segment);
  let result = ELLIPSIS;
  let low = 1;
  let high = graphemes.length - 1;

  while (low <= high) {
    const middle = Math.floor((low + high) / 2);
    const candidate = `${graphemes.slice(0, middle).join("").trimEnd()}${ELLIPSIS}`;

    if (measureWidth(candidate) <= maxWidth) {
      result = candidate;
      low = middle + 1;
    } else {
      high = middle - 1;
    }
  }

  return result;
}
