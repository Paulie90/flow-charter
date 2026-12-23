import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const own = (path: string) => fileURLToPath(new URL(`./src/${path}`, import.meta.url));
const core = (path: string) => fileURLToPath(new URL(`../flow-charter/src/${path}`, import.meta.url));

export default defineConfig({
  resolve: {
    alias: [
      { find: /^index$/, replacement: own("index.ts") },
      { find: /^flow-charter$/, replacement: core("index.ts") },
      // flow-charter sources import each other through these aliases
      { find: /^chart\//, replacement: `${core("chart")}/` },
      { find: /^model\//, replacement: `${core("model")}/` },
      { find: /^renderer\//, replacement: `${core("renderer")}/` },
      { find: /^utils\//, replacement: `${core("utils")}/` },
    ],
  },
  test: {
    coverage: { provider: "v8", include: ["src/**/*.ts"] },
    projects: [{ test: { name: "unit", environment: "node", include: ["tests/unit/**/*.test.ts"] } }],
  },
});
