import { createSvgElement } from "utils/createSvgElement";
import { setTranslate } from "utils/setTranslate";
import { describe, expect, it } from "vitest";

describe("createSvgElement", () => {
  it("should create an element in the SVG namespace with attributes", () => {
    const element = createSvgElement("rect", { width: "10", class: "box" });

    expect(element.namespaceURI).toBe("http://www.w3.org/2000/svg");
    expect(element.getAttribute("width")).toBe("10");
    expect(element.getAttribute("class")).toBe("box");
  });
});

describe("setTranslate", () => {
  it("should set a translate transform", () => {
    const element = createSvgElement("g");

    setTranslate(element, { x: 5, y: -7 });

    expect(element.getAttribute("transform")).toBe("translate(5 -7)");
  });
});
