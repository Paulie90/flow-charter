import { truncateText } from "renderer/truncateText";
import { describe, expect, it } from "vitest";
import { createFakeTextMeasurer } from "../createFakeTextMeasurer";

const measurer = createFakeTextMeasurer();

function measureWidth(text: string): number {
  return measurer.measureText(text, { groupClass: "fc-node", textClass: "fc-node__name" }).width;
}

describe("truncateText", () => {
  it("should return a text that fits unchanged", () => {
    expect(truncateText("Start", 100, measureWidth)).toBe("Start");
  });

  it("should return a text exactly as wide as the limit unchanged", () => {
    expect(truncateText("Start", 50, measureWidth)).toBe("Start");
  });

  it("should cut a too long text to the longest beginning that fits with an ellipsis", () => {
    expect(truncateText("Approve order", 50, measureWidth)).toBe("Appr…");
  });

  it("should keep an empty text empty", () => {
    expect(truncateText("", -10, measureWidth)).toBe("");
  });

  it.each([5, 0, -10])("should return the ellipsis alone when the limit is %i", (maxWidth) => {
    expect(truncateText("Start", maxWidth, measureWidth)).toBe("…");
  });

  it.each([
    ["a joined emoji", "👨‍👩‍👧‍👦"],
    ["a flag", "🇵🇱"],
    ["a letter with a combining mark", "e\u0301"],
  ])("should not split %s", (_, grapheme) => {
    expect(truncateText(grapheme.repeat(3), 20, measureWidth)).toBe(`${grapheme}…`);
  });

  it("should not leave a space before the ellipsis", () => {
    expect(truncateText("ab cdef", 40, measureWidth)).toBe("ab…");
  });
});
