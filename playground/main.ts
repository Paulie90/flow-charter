/// <reference types="vite/client" />
import "flow-charter/style.css";
import * as flowCharter from "flow-charter";
import * as flowChartReact from "flow-charter-react";

const app = document.querySelector<HTMLElement>("#app");
if (!app) throw new Error("#app not found");

for (const [name, exports] of Object.entries({ "flow-charter": flowCharter, "flow-charter-react": flowChartReact })) {
  const item = document.createElement("p");
  item.textContent = `${name} exports: ${Object.keys(exports).join(", ") || "none"}`;
  app.append(item);
}

import.meta.hot?.dispose(() => app.replaceChildren());
import.meta.hot?.accept();
