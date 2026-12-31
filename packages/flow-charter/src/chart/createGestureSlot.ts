/** A running edit gesture of the user. */
export interface Gesture {
  /** Ids of the elements the gesture edits. */
  ids: readonly string[];
  /** Undoes what the gesture has shown. */
  cancel(): void;
}

/** Holds the one edit gesture that may run at a time. */
export interface GestureSlot {
  /**
   * Cancels the running gesture and takes its place; the returned function ends the new one without cancelling it.
   * Returns `undefined` and takes nothing while the slot is locked.
   */
  start(gesture: Gesture): (() => void) | undefined;
  cancel(): void;
  /** Cancels the running gesture when it edits one of the elements. */
  cancelFor(ids: readonly string[]): void;
  /** Cancels the running gesture and refuses new ones until the returned function is called. */
  lock(): () => void;
}

export function createGestureSlot(): GestureSlot {
  let current: Gesture | undefined;
  let isLocked = false;

  const cancel = (): void => {
    const gesture = current;

    // cleared first, so a `cancel` that comes back here does not run twice
    current = undefined;
    gesture?.cancel();
  };

  const start = (gesture: Gesture): (() => void) | undefined => {
    if (isLocked) return undefined;

    cancel();
    current = gesture;

    return () => {
      if (current === gesture) current = undefined;
    };
  };

  const cancelFor = (ids: readonly string[]): void => {
    if (current?.ids.some((id) => ids.includes(id))) cancel();
  };

  const lock = (): (() => void) => {
    // locked first, so the cancelled gesture cannot start another one
    isLocked = true;
    cancel();

    return () => {
      isLocked = false;
    };
  };

  return {
    start,
    cancel,
    cancelFor,
    lock,
  };
}
