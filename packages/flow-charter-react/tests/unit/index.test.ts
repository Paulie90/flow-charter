import * as flowCharter from "flow-charter";
import { CORE_MODULE } from "flow-charter-react";
import { describe, expect, it } from "vitest";

describe("flow-charter-react", () => {
  it("should resolve the flow-charter dependency", () => {
    expect(CORE_MODULE).toBe(flowCharter);
  });
});
