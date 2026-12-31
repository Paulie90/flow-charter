import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    coverage: { provider: "v8", include: ["src/**/*.ts"] },
    projects: [{ test: { name: "unit", environment: "node", include: ["tests/unit/**/*.test.ts"] } }],
  },
});
