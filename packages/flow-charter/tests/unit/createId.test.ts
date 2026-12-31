import { createId } from "utils/createId";
import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("createId", () => {
  it("should use crypto.randomUUID", () => {
    vi.stubGlobal("crypto", { randomUUID: () => "native" });

    expect(createId()).toBe("native");
  });

  it.each([
    [0x00, "00000000-0000-4000-8000-000000000000"],
    [0xff, "ffffffff-ffff-4fff-bfff-ffffffffffff"],
  ])("should build a UUID v4 from bytes of %d without randomUUID", (byte, uuid) => {
    vi.stubGlobal("crypto", { getRandomValues: (bytes: Uint8Array) => bytes.fill(byte) });

    expect(createId()).toBe(uuid);
  });
});
