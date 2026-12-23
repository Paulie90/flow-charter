import { describe, expect, it } from "vitest";

describe("renderer/createRenderer", () => {
  it("should import in Node without touching the DOM", async () => {
    const { createRenderer } = await import("renderer/createRenderer");

    expect(typeof document).toBe("undefined");
    expect(typeof createRenderer).toBe("function");
  });
});
