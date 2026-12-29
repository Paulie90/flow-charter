import type { NodeShape } from "model/types";
import { fitLinkName } from "renderer/fitLinkName";
import { fitNodeName } from "renderer/fitNodeName";
import type { LinkName, TextLimits, TextStyle } from "renderer/types";
import { describe, expect, it } from "vitest";
import { createFakeTextMeasurer, LINE_HEIGHT } from "../createFakeTextMeasurer";

const NODE_STYLE: TextStyle = { groupClass: "fc-node", textClass: "fc-node__name" };
const LINK_STYLE: TextStyle = { groupClass: "fc-link", textClass: "fc-link__name" };
const NODE_LIMITS: TextLimits = { padding: { width: 16, height: 0 }, maxWidth: Number.POSITIVE_INFINITY };
const LINK_PADDING = { width: 8, height: 4 };
const NAME = "abcdefghijklmnop";

describe("fitNodeName", () => {
  it.each<[NodeShape, string]>([
    ["rect", "abcdefghi…"],
    ["rounded-rect", "abcdefghi…"],
    ["diamond", "abcde…"],
  ])("should cut the name of a %s to its width at the height of the text", (shape, expected) => {
    const type = { shape, width: 120, height: 3 * LINE_HEIGHT };

    expect(fitNodeName(NAME, type, NODE_STYLE, createFakeTextMeasurer(NODE_LIMITS))).toBe(expected);
  });

  it("should keep an empty name empty", () => {
    const type = { shape: "rect" as const, width: 120, height: 60 };

    expect(fitNodeName("", type, NODE_STYLE, createFakeTextMeasurer(NODE_LIMITS))).toBe("");
  });
});

describe("fitLinkName", () => {
  it.each<[string, number, string, LinkName]>([
    ["cut a name over the limit", 50, "abcdefgh", { text: "abcd…", background: { width: 58, height: 24 } }],
    [
      "keep a name without a limit",
      Number.POSITIVE_INFINITY,
      "abcdefgh",
      { text: "abcdefgh", background: { width: 88, height: 24 } },
    ],
    ["have no background without a name", 50, "", { text: "", background: { width: 0, height: 0 } }],
  ])("should %s", (_, maxWidth, name, expected) => {
    const measurer = createFakeTextMeasurer({ padding: LINK_PADDING, maxWidth });

    expect(fitLinkName(name, LINK_STYLE, measurer)).toEqual(expected);
  });
});
