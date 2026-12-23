import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const src = (path: string) => fileURLToPath(new URL(`../packages/flow-charter/src/${path}`, import.meta.url));
const reactSrc = (path: string) =>
  fileURLToPath(new URL(`../packages/flow-charter-react/src/${path}`, import.meta.url));

export default defineConfig({
  resolve: {
    alias: [
      { find: /^flow-charter$/, replacement: src("index.ts") },
      { find: /^flow-charter-react$/, replacement: reactSrc("index.ts") },
      { find: /^flow-charter\/style\.css$/, replacement: src("style.css") },
      { find: /^chart\//, replacement: `${src("chart")}/` },
      { find: /^model\//, replacement: `${src("model")}/` },
      { find: /^renderer\//, replacement: `${src("renderer")}/` },
      { find: /^utils\//, replacement: `${src("utils")}/` },
    ],
  },
});
