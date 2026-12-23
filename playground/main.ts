/// <reference types="vite/client" />
import "flow-charter/style.css";
import * as flowCharter from "flow-charter";

const app = document.querySelector<HTMLElement>("#app");
if (!app) throw new Error("#app not found");

const exports = Object.keys(flowCharter);
const item = document.createElement("p");
item.textContent = exports.length ? `Exports: ${exports.join(", ")}` : "No exports yet (CHA-32).";
app.append(item);

import.meta.hot?.dispose(() => app.replaceChildren());
import.meta.hot?.accept();
