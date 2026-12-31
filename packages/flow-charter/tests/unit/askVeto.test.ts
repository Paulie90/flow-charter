import { askVeto } from "chart/askVeto";
import type { VetoCallback } from "chart/types";
import { VetoError } from "chart/VetoError";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const TIMEOUT = 1000;
const CHANGE = { name: "change" };
const DESTROYED = new Error("Chart is destroyed");
const REFUSAL = 'The callback refused removeNode of "a"';

type Answer = VetoCallback<typeof CHANGE>;

function ask(callback: Answer, signal: AbortSignal = new AbortController().signal): Promise<void> {
  return askVeto(callback, CHANGE, { action: "removeNode", id: "a", vetoTimeout: TIMEOUT, signal });
}

/** A callback that answers when the test settles it. */
function createDeferred(): { callback: Answer; agree: () => void; fail: (error: Error) => void } {
  let agree = (): void => {};
  let fail = (_error: Error): void => {};
  const answer = new Promise<boolean>((resolve, reject) => {
    agree = () => resolve(true);
    fail = reject;
  });

  return {
    callback: () => answer,
    agree,
    fail,
  };
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("askVeto", () => {
  it.each<[string, Answer]>([
    ["at once", () => true],
    ["in a promise", () => Promise.resolve(true)],
  ])("should resolve when the callback agrees %s", async (_name, answer) => {
    const callback = vi.fn(answer);

    await expect(ask(callback)).resolves.toBeUndefined();

    expect(callback).toHaveBeenCalledExactlyOnceWith(CHANGE);
    expect(vi.getTimerCount()).toBe(0);
  });

  it.each<[string, Answer]>([
    ["false", () => false],
    ["false in a promise", () => Promise.resolve(false)],
    // out of the type: what a callback without `return` gives
    ["undefined", vi.fn<() => boolean>()],
  ])("should refuse %s", async (_name, callback) => {
    const answer = ask(callback);

    await expect(answer).rejects.toBeInstanceOf(VetoError);
    await expect(answer).rejects.toMatchObject({ action: "removeNode", id: "a", message: REFUSAL });
    await expect(answer).rejects.not.toHaveProperty("cause");
    expect(vi.getTimerCount()).toBe(0);
  });

  it.each<[string, (error: Error) => Answer]>([
    [
      "an exception",
      (error) => () => {
        throw error;
      },
    ],
    ["a rejected promise", (error) => () => Promise.reject(error)],
  ])("should refuse with the cause on %s", async (_name, createCallback) => {
    const cause = new Error("host");

    const answer = ask(createCallback(cause));

    await expect(answer).rejects.toBeInstanceOf(VetoError);
    await expect(answer).rejects.toMatchObject({ message: REFUSAL, cause });
    expect(vi.getTimerCount()).toBe(0);
  });

  it("should refuse when there is no answer in time", async () => {
    const settled = vi.fn();
    const answer = ask(createDeferred().callback).finally(settled);
    const refused = expect(answer).rejects.toMatchObject({
      name: "VetoError",
      message: 'The callback did not answer removeNode of "a" within 1000 ms',
    });

    await vi.advanceTimersByTimeAsync(TIMEOUT - 1);
    expect(settled).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);

    await refused;
    expect(vi.getTimerCount()).toBe(0);
  });

  // the test run fails on an unhandled rejection
  it.each<[string, (deferred: ReturnType<typeof createDeferred>) => void]>([
    ["answer", ({ agree }) => agree()],
    ["rejection", ({ fail }) => fail(new Error("late"))],
  ])("should ignore a late %s", async (_name, settle) => {
    const deferred = createDeferred();
    const refused = expect(ask(deferred.callback)).rejects.toThrow("within 1000 ms");
    await vi.advanceTimersByTimeAsync(TIMEOUT);

    settle(deferred);
    await vi.runAllTimersAsync();

    await refused;
  });

  it("should reject with the reason of the signal at once when it aborts", async () => {
    const controller = new AbortController();
    const deferred = createDeferred();
    const removeListener = vi.spyOn(controller.signal, "removeEventListener");
    const answer = expect(ask(deferred.callback, controller.signal)).rejects.toBe(DESTROYED);

    controller.abort(DESTROYED);

    await answer;
    expect(vi.getTimerCount()).toBe(0);
    expect(removeListener).toHaveBeenCalledTimes(1);
    deferred.fail(new Error("late"));
    await vi.runAllTimersAsync();
  });

  it("should not call the callback after the signal has aborted", async () => {
    const callback = vi.fn(() => true);

    await expect(ask(callback, AbortSignal.abort(DESTROYED))).rejects.toBe(DESTROYED);

    expect(callback).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  it.each<[string, () => boolean]>([
    ["agrees", () => true],
    [
      "throws",
      () => {
        throw new Error("host");
      },
    ],
  ])("should reject with the reason when the callback aborts the signal and %s", async (_name, answer) => {
    const controller = new AbortController();
    const callback = (): boolean => {
      controller.abort(DESTROYED);

      return answer();
    };

    await expect(ask(callback, controller.signal)).rejects.toBe(DESTROYED);

    expect(vi.getTimerCount()).toBe(0);
  });

  it("should stop listening to the signal after an answer", async () => {
    const controller = new AbortController();
    const addListener = vi.spyOn(controller.signal, "addEventListener");
    const removeListener = vi.spyOn(controller.signal, "removeEventListener");

    await ask(() => true, controller.signal);

    expect(removeListener).toHaveBeenCalledExactlyOnceWith("abort", addListener.mock.calls[0]?.[1]);
  });
});
