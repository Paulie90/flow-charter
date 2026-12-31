import type { VetoAction, VetoCallback } from "./types";
import { VetoError } from "./VetoError";

interface VetoRequest {
  action: VetoAction;
  id: string;
  /** Time for the callback to answer, in ms, counted from its call. */
  vetoTimeout: number;
  /** Ends the waiting at once. */
  signal: AbortSignal;
}

/**
 * Calls the `before*` callback and resolves when it agrees. It knows nothing of the queue, the classes and the gestures.
 *
 * @throws {VetoError} when the callback answers anything but `true`, throws, rejects or does not answer in time.
 * @throws the reason of the signal, when it aborts before the answer.
 */
export async function askVeto<Change>(
  callback: VetoCallback<Change>,
  change: Change,
  { action, id, vetoTimeout, signal }: VetoRequest,
): Promise<void> {
  signal.throwIfAborted();

  const target = `${action} of ${JSON.stringify(id)}`;
  const refusal = `The callback refused ${target}`;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let onAbort = (): void => {};

  // set up before the callback runs, which may abort the signal itself
  const interruption = new Promise<never>((_resolve, reject) => {
    const message = `The callback did not answer ${target} within ${vetoTimeout} ms`;

    timer = setTimeout(() => reject(new VetoError(action, id, message)), vetoTimeout);
    onAbort = () => reject(signal.reason);
    signal.addEventListener("abort", onAbort);
  });

  // `async`, so an exception and a rejection end the same way, also after the waiting has ended
  const getAnswer = async (): Promise<boolean> => {
    try {
      return await callback(change);
    } catch (cause) {
      throw new VetoError(action, id, refusal, { cause });
    }
  };

  try {
    // the interruption first: it wins over an answer that is ready at the same moment
    const answer = await Promise.race([interruption, getAnswer()]);
    if (answer !== true) throw new VetoError(action, id, refusal);
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", onAbort);
  }
}
