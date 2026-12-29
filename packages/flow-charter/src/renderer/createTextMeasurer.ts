import type { Size } from "geometry/types";
import { createSvgElement } from "utils/createSvgElement";
import { observeTextChanges } from "./observeTextChanges";
import type { TextLimits, TextMeasurer, TextStyle } from "./types";

/** The sample element of one style and what has been read from it. */
interface Sample {
  element: SVGTextElement;
  sizes: Map<string, Size>;
  limits?: TextLimits;
}

/**
 * Measures names with `getBBox()` in a hidden group of the chart SVG, under the classes of their node or link. Results
 * are cached until a font loads or the container is shown; `onChange` is called then.
 */
export function createTextMeasurer(container: HTMLElement, svg: SVGSVGElement, onChange: () => void): TextMeasurer {
  // `visibility: hidden`, not `display: none`: `getBBox()` needs a rendered element.
  const group = createSvgElement("g", { class: "fc-chart__measure", visibility: "hidden", "aria-hidden": "true" });
  const samples = new Map<string, Sample>();

  svg.append(group);
  const stopObserving = observeTextChanges(container, () => {
    samples.clear();
    group.replaceChildren();
    onChange();
  });

  const measureText = (text: string, style: TextStyle): Size => {
    const { element, sizes } = getSample(group, samples, style);
    const cached = sizes.get(text);
    if (cached) return cached;

    element.textContent = text;
    const { width, height } = element.getBBox();
    const size: Size = {
      width,
      height,
    };

    // 0 × 0 for a non-empty text means it was not rendered, e.g. in a hidden container.
    if (text === "" || width > 0 || height > 0) sizes.set(text, size);

    return size;
  };

  const getLimits = (style: TextStyle): TextLimits => {
    const sample = getSample(group, samples, style);
    sample.limits ??= readLimits(sample.element);

    return sample.limits;
  };

  const destroy = (): void => {
    stopObserving();
    group.remove();
  };

  return {
    measureText,
    getLimits,
    destroy,
  };
}

/** Returns the sample of the style, adding its element to the group on first use. */
function getSample(group: SVGGElement, samples: Map<string, Sample>, { groupClass, textClass }: TextStyle): Sample {
  const key = JSON.stringify([groupClass, textClass]);
  const cached = samples.get(key);
  if (cached) return cached;

  const wrapper = createSvgElement("g", { class: groupClass });
  const element = createSvgElement("text", { class: textClass });
  const sample: Sample = {
    element,
    sizes: new Map(),
  };

  wrapper.append(element);
  group.append(wrapper);
  samples.set(key, sample);

  return sample;
}

function readLimits(element: SVGTextElement): TextLimits {
  const style = getComputedStyle(element);

  return {
    padding: {
      width: parsePixels(style.paddingLeft, 0) + parsePixels(style.paddingRight, 0),
      height: parsePixels(style.paddingTop, 0) + parsePixels(style.paddingBottom, 0),
    },
    maxWidth: parsePixels(style.maxWidth, Number.POSITIVE_INFINITY),
  };
}

/** A computed value other than pixels (`none`, `%`) sets no limit. */
function parsePixels(value: string, fallback: number): number {
  return value.endsWith("px") ? Number.parseFloat(value) : fallback;
}
