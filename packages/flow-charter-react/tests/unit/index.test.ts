import { createChart } from "flow-charter";
import { CREATE_CHART } from "index";
import { describe, expect, it } from "vitest";

describe("flow-charter-react", () => {
  it("should re-export createChart from flow-charter", () => {
    expect(CREATE_CHART).toBe(createChart);
  });
});
