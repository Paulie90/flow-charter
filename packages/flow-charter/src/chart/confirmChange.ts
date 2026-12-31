import { askVeto } from "./askVeto";
import type { ChartContext, VetoAction, VetoCallback } from "./types";

interface Confirmation {
  action: VetoAction;
  id: string;
  /** The drawn elements the change touches. */
  pendingIds: readonly string[];
}

/**
 * Asks the callback of a change, when the host has given one. While it answers, the gestures of the user are locked, the
 * chart is marked busy and the elements pending.
 *
 * @throws as `askVeto`.
 */
export async function confirmChange<Change>(
  { renderer, gestures, vetoTimeout, signal }: ChartContext,
  callback: VetoCallback<Change> | undefined,
  change: Change,
  { action, id, pendingIds }: Confirmation,
): Promise<void> {
  if (!callback) return;

  const unlock = gestures.lock();
  renderer.root.classList.add("fc-chart--busy");
  renderer.setPending(pendingIds);

  try {
    await askVeto(callback, change, { action, id, vetoTimeout, signal });
  } finally {
    renderer.setPending([]);
    renderer.root.classList.remove("fc-chart--busy");
    unlock();
  }
}
