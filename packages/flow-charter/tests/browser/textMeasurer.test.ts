import { getLineWidth } from "geometry/getLineWidth";
import type { NodeShape } from "model/types";
import { createTextMeasurer } from "renderer/createTextMeasurer";
import { fitLinkName } from "renderer/fitLinkName";
import { fitNodeName } from "renderer/fitNodeName";
import type { TextMeasurer, TextStyle } from "renderer/types";
import { createSvgElement } from "utils/createSvgElement";
import { afterEach, beforeAll, describe, expect, it, type Mock, vi } from "vitest";

const NODE_STYLE: TextStyle = { groupClass: "fc-node", textClass: "fc-node__name" };
const LARGE_NODE_STYLE: TextStyle = { groupClass: "fc-node fc-node--large", textClass: "fc-node__name" };
const LINK_STYLE: TextStyle = { groupClass: "fc-link", textClass: "fc-link__name" };
const LONG_NAME = "Approve the order and send the invoice to the customer";

interface Fixture {
  container: HTMLDivElement;
  svg: SVGSVGElement;
  onChange: Mock<() => void>;
  measurer: TextMeasurer;
}

const fixtures: Fixture[] = [];

function createFixture(display = "block"): Fixture {
  const container = document.createElement("div");
  const svg = createSvgElement("svg");
  const onChange = vi.fn<() => void>();

  container.style.display = display;
  container.style.width = "400px";
  container.append(svg);
  document.body.append(container);

  const fixture: Fixture = {
    container,
    svg,
    onChange,
    measurer: createTextMeasurer(container, svg, onChange),
  };

  fixtures.push(fixture);

  return fixture;
}

// Resize observers report while a frame is rendered, so two frames are enough for them.
function waitForRender(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  });
}

beforeAll(async () => {
  const testStyles = document.createElement("style");
  const stylesheet = document.createElement("link");

  testStyles.textContent = ".fc-node--large .fc-node__name { font-size: 32px; }";
  stylesheet.rel = "stylesheet";
  stylesheet.href = new URL("../../src/style.css", import.meta.url).href;

  await new Promise((resolve, reject) => {
    stylesheet.addEventListener("load", resolve);
    stylesheet.addEventListener("error", reject);
    document.head.append(testStyles, stylesheet);
  });
});

afterEach(() => {
  for (const { container, measurer } of fixtures.splice(0)) {
    measurer.destroy();
    container.remove();
  }

  vi.restoreAllMocks();
});

describe("createTextMeasurer", () => {
  it.each<NodeShape>(["rect", "diamond"])("should fit a long name in a %s node", (shape) => {
    const { measurer } = createFixture();
    const type = { shape, width: 160, height: 60 };
    const { padding } = measurer.getLimits(NODE_STYLE);

    const text = fitNodeName(LONG_NAME, type, NODE_STYLE, measurer);
    const { width, height } = measurer.measureText(text, NODE_STYLE);

    expect(padding.width).toBeGreaterThan(0);
    expect(text.endsWith("…")).toBe(true);
    expect(width).toBeLessThanOrEqual(getLineWidth(type, shape, height) - padding.width);
  });

  it("should fit a long link name in its maximum width", () => {
    const { measurer } = createFixture();
    const { maxWidth } = measurer.getLimits(LINK_STYLE);

    const { text, background } = fitLinkName(LONG_NAME, LINK_STYLE, measurer);
    const { width } = measurer.measureText(text, LINK_STYLE);

    expect(maxWidth).toBeLessThan(Number.POSITIVE_INFINITY);
    expect(text.endsWith("…")).toBe(true);
    expect(width).toBeLessThanOrEqual(maxWidth);
    expect(background.width).toBeGreaterThan(width);
  });

  it("should measure a text once per style", () => {
    const { measurer } = createFixture();
    const getBBox = vi.spyOn(SVGGraphicsElement.prototype, "getBBox");

    const first = measurer.measureText("Start", NODE_STYLE);
    const second = measurer.measureText("Start", NODE_STYLE);
    measurer.measureText("Start", LINK_STYLE);

    expect(second).toEqual(first);
    expect(getBBox).toHaveBeenCalledTimes(2);
  });

  it("should measure with the classes of the node type", () => {
    const { measurer } = createFixture();

    const plain = measurer.measureText("Start", NODE_STYLE);
    const large = measurer.measureText("Start", LARGE_NODE_STYLE);

    expect(large.width).toBeGreaterThan(plain.width);
  });

  it("should read the limits from overridden CSS variables", () => {
    const { container, measurer } = createFixture();
    const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize);

    container.style.setProperty("--fc-node-name-padding", "calc(1rem + 4px)");
    container.style.setProperty("--fc-link-name-max-width", "5rem");

    expect(measurer.getLimits(NODE_STYLE).padding.width).toBe(2 * (rem + 4));
    expect(measurer.getLimits(LINK_STYLE).maxWidth).toBe(5 * rem);
  });

  it("should set no maximum width for a value other than a length", () => {
    const { container, measurer } = createFixture();

    container.style.setProperty("--fc-link-name-max-width", "none");

    expect(measurer.getLimits(LINK_STYLE).maxWidth).toBe(Number.POSITIVE_INFINITY);
  });

  it("should measure the names after a hidden container is shown", async () => {
    const { container, onChange, measurer } = createFixture("none");
    const hidden = measurer.measureText("Start", NODE_STYLE);
    await waitForRender();

    container.style.display = "block";
    // read before the observer reports: the 0 × 0 size must not come from the cache
    const shown = measurer.measureText("Start", NODE_STYLE);

    expect(hidden).toEqual({ width: 0, height: 0 });
    expect(shown.width).toBeGreaterThan(0);
    await vi.waitFor(() => expect(onChange).toHaveBeenCalledTimes(1));
  });

  it("should report only that a hidden container has been shown", async () => {
    const { container, onChange } = createFixture();
    await waitForRender();

    container.style.width = "200px";
    await waitForRender();
    container.style.display = "none";
    await waitForRender();

    expect(onChange).not.toHaveBeenCalled();

    container.style.display = "block";

    await vi.waitFor(() => expect(onChange).toHaveBeenCalledTimes(1));
  });

  // Dispatched by hand: a web font would need a font file.
  it("should measure again after a font has loaded", () => {
    const { onChange, measurer } = createFixture();
    const getBBox = vi.spyOn(SVGGraphicsElement.prototype, "getBBox");
    measurer.measureText("Start", NODE_STYLE);

    document.fonts.dispatchEvent(new Event("loadingdone"));
    measurer.measureText("Start", NODE_STYLE);

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(getBBox).toHaveBeenCalledTimes(2);
  });

  it("should remove its elements and stop reporting changes on destroy", async () => {
    const { container, svg, onChange, measurer } = createFixture();
    measurer.measureText("Start", NODE_STYLE);

    measurer.destroy();
    document.fonts.dispatchEvent(new Event("loadingdone"));
    container.style.display = "none";
    await waitForRender();
    container.style.display = "block";
    await waitForRender();

    expect(svg.childElementCount).toBe(0);
    expect(onChange).not.toHaveBeenCalled();
  });
});
