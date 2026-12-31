import { createGestureSlot, type Gesture } from "chart/createGestureSlot";
import { describe, expect, it, type Mock, vi } from "vitest";

function createGesture(...ids: string[]): Gesture & { cancel: Mock<() => void> } {
  return {
    ids,
    cancel: vi.fn<() => void>(),
  };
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
    const end = slot.start(gesture);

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
    const endFirst = slot.start(first);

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
});
