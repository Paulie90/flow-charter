import { createGestureSlot, type Gesture, type GestureSlot } from "chart/createGestureSlot";
import { describe, expect, it, type Mock, vi } from "vitest";

function createGesture(...ids: string[]): Gesture & { cancel: Mock<() => void> } {
  return {
    ids,
    cancel: vi.fn<() => void>(),
  };
}

/** Starts the gesture in a slot that is not locked. */
function startGesture(slot: GestureSlot, gesture: Gesture): () => void {
  const end = slot.start(gesture);
  if (!end) throw new Error("The slot is locked");

  return end;
}

describe("createGestureSlot", () => {
  it("should cancel the running gesture once", () => {
    const slot = createGestureSlot();
    const gesture = createGesture("a");
    slot.start(gesture);

    slot.cancel();
    slot.cancel();
    slot.cancelFor(["a"]);

    expect(gesture.cancel).toHaveBeenCalledTimes(1);
  });

  it("should not cancel an ended gesture", () => {
    const slot = createGestureSlot();
    const gesture = createGesture("a");
    const end = startGesture(slot, gesture);

    end();
    slot.cancel();

    expect(gesture.cancel).not.toHaveBeenCalled();
  });

  it("should cancel only a gesture that edits one of the elements", () => {
    const slot = createGestureSlot();
    const gesture = createGesture("a", "b");
    slot.start(gesture);

    slot.cancelFor(["c"]);

    expect(gesture.cancel).not.toHaveBeenCalled();

    slot.cancelFor(["c", "b"]);

    expect(gesture.cancel).toHaveBeenCalledTimes(1);
  });

  it("should cancel the running gesture when another one starts", () => {
    const slot = createGestureSlot();
    const first = createGesture("a");
    const second = createGesture("b");
    const endFirst = startGesture(slot, first);

    slot.start(second);
    endFirst();
    slot.cancel();

    expect(first.cancel).toHaveBeenCalledTimes(1);
    expect(second.cancel).toHaveBeenCalledTimes(1);
  });

  it("should not run a cancel again when it cancels itself", () => {
    const slot = createGestureSlot();
    const cancel = vi.fn(() => slot.cancel());
    slot.start({ ids: [], cancel });

    slot.cancel();

    expect(cancel).toHaveBeenCalledTimes(1);
  });

  it("should cancel the running gesture once when it is locked", () => {
    const slot = createGestureSlot();
    const gesture = createGesture("a");
    slot.start(gesture);

    const unlock = slot.lock();
    unlock();
    slot.cancel();

    expect(gesture.cancel).toHaveBeenCalledTimes(1);
  });

  it("should refuse new gestures until it is unlocked", () => {
    const slot = createGestureSlot();
    const refused = createGesture("a");
    const later = createGesture("b");
    const unlock = slot.lock();

    expect(slot.start(refused)).toBeUndefined();
    slot.cancel();
    unlock();
    startGesture(slot, later);
    slot.cancel();

    expect(refused.cancel).not.toHaveBeenCalled();
    expect(later.cancel).toHaveBeenCalledTimes(1);
  });

  it("should refuse a gesture started by the one it cancels", () => {
    const slot = createGestureSlot();
    const next = createGesture("b");
    let started: (() => void) | undefined;
    slot.start({
      ids: [],
      cancel: () => {
        started = slot.start(next);
      },
    });

    slot.lock();

    expect(started).toBeUndefined();
  });
});
