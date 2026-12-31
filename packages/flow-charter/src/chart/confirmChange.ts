import { askVeto } from "./askVeto";
import type { ChartContext, VetoAction, VetoedChanges } from "./types";

/**
 * Asks the callback of the action, when the host has given one. While it answers, the gestures of the user are locked,
 * the chart is marked busy and the drawn elements of the change are marked pending: by default the one with `id`.
 *
 * @throws as `askVeto`.
 */
export async function confirmChange<Action extends VetoAction>(
  { vetoes, renderer, gestures, vetoTimeout, signal }: ChartContext,
  action: Action,
  id: string,
  change: VetoedChanges[Action],
  pendingIds: readonly string[] = [id],
): Promise<void> {
  const callback = vetoes[action];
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
