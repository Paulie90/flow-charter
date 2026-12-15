import { expect, test } from "vitest";

test("unit layer runs in Node without a DOM", () => {
  expect(typeof document).toBe("undefined");
});
