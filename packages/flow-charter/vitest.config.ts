import { fileURLToPath } from "node:url";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

const src = (path: string) => fileURLToPath(new URL(`./src/${path}`, import.meta.url));

// Firefox and WebKit run only in CI, so a developer machine needs just Chromium.
const browsers: ("chromium" | "firefox" | "webkit")[] = process.env.CI
  ? ["chromium", "firefox", "webkit"]
  : ["chromium"];

export default defineConfig({
  resolve: {
    alias: [
      { find: /^index$/, replacement: src("index.ts") },
      { find: /^chart\//, replacement: `${src("chart")}/` },
      { find: /^geometry\//, replacement: `${src("geometry")}/` },
      { find: /^grid\//, replacement: `${src("grid")}/` },
      { find: /^model\//, replacement: `${src("model")}/` },
      { find: /^renderer\//, replacement: `${src("renderer")}/` },
      { find: /^utils\//, replacement: `${src("utils")}/` },
    ],
  },
  test: {
    coverage: { provider: "v8", include: ["src/**/*.ts"] },
    projects: [
      { test: { name: "unit", environment: "node", include: ["tests/unit/**/*.test.ts"] } },
      { test: { name: "dom", environment: "jsdom", include: ["tests/dom/**/*.test.ts"] } },
      {
        test: {
          name: "browser",
          include: ["tests/browser/**/*.test.ts"],
          browser: {
            enabled: true,
            headless: true,
            provider: playwright(),
            instances: browsers.map((browser) => ({ browser })),
          },
        },
      },
    ],
  },
});
