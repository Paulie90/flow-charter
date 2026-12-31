import { createEmitter } from "utils/createEmitter";
import { afterEach, describe, expect, it, vi } from "vitest";

interface Events {
  ping: { count: number };
  pong: string;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("createEmitter", () => {
  it("should call listeners of the emitted event with the payload", () => {
    const emitter = createEmitter<Events>();
    const ping = vi.fn();
    const pong = vi.fn();

    emitter.on("ping", ping);
    emitter.on("pong", pong);
    emitter.emit("ping", { count: 1 });

    expect(ping).toHaveBeenCalledWith({ count: 1 });
    expect(pong).not.toHaveBeenCalled();
  });

  it("should stop calling a listener after unsubscribe", () => {
    const emitter = createEmitter<Events>();
    const listener = vi.fn();
    const off = emitter.on("pong", listener);

    off();
    emitter.emit("pong", "x");

    expect(listener).not.toHaveBeenCalled();
  });

  it("should call every listener once when one unsubscribes during emit", () => {
    const emitter = createEmitter<Events>();
    const second = vi.fn();
    const off = emitter.on("pong", () => off());

    emitter.on("pong", second);
    emitter.emit("pong", "x");

    expect(second).toHaveBeenCalledTimes(1);
  });

  it("should report the exception of a listener and call the next ones", () => {
    const emitter = createEmitter<Events>();
    const reportError = vi.fn();
    const second = vi.fn();
    const error = new Error("listener");
    vi.stubGlobal("reportError", reportError);
    emitter.on("pong", () => {
      throw error;
    });
    emitter.on("pong", second);

    emitter.emit("pong", "x");

    expect(reportError).toHaveBeenCalledWith(error);
    expect(second).toHaveBeenCalledWith("x");
  });

  it("should remove every listener on clear", () => {
    const emitter = createEmitter<Events>();
    const listener = vi.fn();

    emitter.on("pong", listener);
    emitter.clear();
    emitter.emit("pong", "x");

    expect(listener).not.toHaveBeenCalled();
  });

  it("should keep two emitters independent", () => {
    const first = createEmitter<Events>();
    const second = createEmitter<Events>();
    const listener = vi.fn();

    first.on("pong", listener);
    second.emit("pong", "x");

    expect(listener).not.toHaveBeenCalled();
  });
});
