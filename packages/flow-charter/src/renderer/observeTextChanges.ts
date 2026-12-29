/**
 * Calls `onChange` when names have to be measured again: a font has loaded or the hidden container has been shown.
 * Returns a function that stops observing.
 */
export function observeTextChanges(container: HTMLElement, onChange: () => void): () => void {
  const { fonts } = container.ownerDocument;
  // read now: the first report of the observer may come after the container has been shown
  let isHidden = container.getClientRects().length === 0;
  const observer = new ResizeObserver(() => {
    const wasHidden = isHidden;
    isHidden = container.getClientRects().length === 0;
    if (wasHidden && !isHidden) onChange();
  });

  // `fonts.ready` settles before a font that is first used later
  fonts.addEventListener("loadingdone", onChange);
  observer.observe(container);

  return () => {
    fonts.removeEventListener("loadingdone", onChange);
    observer.disconnect();
  };
}
