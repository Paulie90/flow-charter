import type { TextLimits, TextMeasurer } from "renderer/types";

export const GRAPHEME_WIDTH = 10;
export const LINE_HEIGHT = 20;

const NO_LIMITS: TextLimits = {
  padding: { width: 0, height: 0 },
  maxWidth: Number.POSITIVE_INFINITY,
};

/** A measurer without layout, for Node and jsdom: every grapheme has the same width. */
export function createFakeTextMeasurer(limits: TextLimits = NO_LIMITS): TextMeasurer {
  const segmenter = new Intl.Segmenter();

  return {
    measureText: (text) => ({
      width: [...segmenter.segment(text)].length * GRAPHEME_WIDTH,
      height: text === "" ? 0 : LINE_HEIGHT,
    }),
    getLimits: () => limits,
    destroy: () => {},
  };
}
