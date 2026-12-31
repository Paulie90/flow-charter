/// <reference types="vite/client" />
import "flow-charter/style.css";
import * as flowCharter from "flow-charter";
import {
  type Chart,
  type ChartEvents,
  type ChartOptions,
  createChart,
  type Diagram,
  type DiagramLink,
  type DiagramNode,
  type NodeType,
  type PortId,
} from "flow-charter";
import * as flowChartReact from "flow-charter-react";

const NODE_TYPES: readonly NodeType[] = [
  { id: "start", label: "Start", shape: "rounded-rect", width: 120, height: 60 },
  { id: "task", label: "Task", shape: "rect", width: 160, height: 60 },
  { id: "decision", label: "Decision", shape: "diamond", width: 160, height: 100 },
  { id: "service", label: "Service", shape: "rounded-rect", width: 160, height: 80, className: "demo-service" },
];
const DEMO_STYLES = `
  .demo-chart { height: 480px; border: 1px solid #cbd5e1; }
  .demo-service { --fc-node-fill: #ecfdf5; --fc-node-stroke: #059669; --fc-node-radius: 30px; --fc-text-color: #065f46; }
`;
const SHAPES: Diagram = {
  version: 1,
  nodes: [
    { id: "start", type: "start", name: "Start", x: 40, y: 80 },
    { id: "check", type: "task", name: "Check the order", x: 240, y: 80 },
    { id: "stock", type: "decision", name: "In stock?", x: 480, y: 60 },
    { id: "reserve", type: "service", name: "Reserve the items in the remote warehouse", x: 480, y: 280 },
    { id: "notify", type: "task", name: "Notify", x: 200, y: 280 },
  ],
  links: [
    createLink("start", "right-1", "check", "left-1", "begin"),
    createLink("check", "right-1", "stock", "left-1"),
    createLink("stock", "bottom-1", "reserve", "top-2", "The customer asked for an express delivery"),
    createLink("reserve", "left-1", "notify", "right-1", "done"),
    // a loop: two ports of adjacent sides; a name would cover a loop this small
    createLink("reserve", "right-2", "reserve", "bottom-2"),
    // opposite sides: the link goes through the node
    createLink("notify", "top-1", "notify", "bottom-2"),
  ],
};
const STATES = ["normal", "selected", "dragging", "blocked", "overlap", "pending", "editing"] as const;
const LINK_STATES = ["normal", "selected", "pending", "reconnecting", "editing"] as const;
const PORT_STATES: readonly [PortId, string][] = [
  ["top-1", "active"],
  ["top-2", "allowed"],
  ["right-1", "denied"],
  ["right-2", "pending"],
];
const STATE_NODES: DiagramNode[] = STATES.map((state, index) => ({
  id: state,
  type: "task",
  name: state,
  x: 40 + (index % 4) * 200,
  y: 40 + Math.floor(index / 4) * 100,
}));
const STATE_DIAGRAM: Diagram = {
  version: 1,
  nodes: [
    ...STATE_NODES,
    { id: "ports", type: "decision", name: "ports", x: 640, y: 120 },
    ...LINK_STATES.flatMap((state, index): DiagramNode[] => [
      { id: `${state}-from`, type: "start", x: 40 + index * 160, y: 260 },
      { id: `${state}-to`, type: "start", x: 40 + index * 160, y: 380 },
    ]),
  ],
  links: LINK_STATES.map((state) => createLink(`${state}-from`, "bottom-1", `${state}-to`, "top-2", state)),
};
const LOGGED_EVENTS: (keyof ChartEvents)[] = [
  "node:add",
  "node:remove",
  "node:drop",
  "node:rename",
  "link:add",
  "link:remove",
  "link:reconnect",
  "link:rename",
  "selection:change",
  "diagram:load",
];
const VETO_DELAY_MS = 1000;
let isRefusing = false;

const app = document.querySelector<HTMLElement>("#app");
if (!app) throw new Error("#app not found");

for (const [name, exports] of Object.entries({ "flow-charter": flowCharter, "flow-charter-react": flowChartReact })) {
  const item = document.createElement("p");
  item.textContent = `${name} exports: ${Object.keys(exports).join(", ") || "none"}`;
  app.append(item);
}

const styles = document.createElement("style");
styles.textContent = DEMO_STYLES;
app.append(styles);

const shapes = addDemo(app, "Shapes and links", SHAPES, {
  beforeNodeAdd: answerLater,
  beforeNodeRemove: answerLater,
});
for (const event of LOGGED_EVENTS) shapes.chart.on(event, (payload) => console.log(event, payload));
addButton(app, "Add a node on top of Start", () => {
  logRefusal(shapes.chart.createNode({ type: "task", name: "New", x: 40, y: 80 }));
});
addButton(app, "Remove Reserve", () => logRefusal(shapes.chart.removeNode("reserve")));
addToggle(app, "refuse changes", (checked) => {
  isRefusing = checked;
});
addToggle(app, "read-only", (checked) => shapes.chart.setReadOnly(checked));
addToggle(app, "fc-chart--linking", (checked) => shapes.root.classList.toggle("fc-chart--linking", checked));
const states = addDemo(app, "States (classes added by hand)", STATE_DIAGRAM);
addStateClasses(states.root);

import.meta.hot?.dispose(() => {
  shapes.chart.destroy();
  states.chart.destroy();
  app.replaceChildren();
});
import.meta.hot?.accept();

function createLink(from: string, fromPort: PortId, to: string, toPort: PortId, name = ""): DiagramLink {
  return {
    id: `${from}.${fromPort}-${to}.${toPort}`,
    source: { nodeId: from, portId: fromPort },
    target: { nodeId: to, portId: toPort },
    name,
  };
}

/** A slow host, so the waiting for the veto can be seen. */
function answerLater(): Promise<boolean> {
  return new Promise((resolve) => {
    setTimeout(() => resolve(!isRefusing), VETO_DELAY_MS);
  });
}

/** A refused or invalid change rejects; the demo only prints why. */
function logRefusal(change: Promise<unknown>): void {
  void change.catch((error: unknown) => console.log(String(error)));
}

/** Creates a chart under a heading; `root` is the element it draws in. */
function addDemo(
  parent: HTMLElement,
  title: string,
  diagram: Diagram,
  options: Pick<ChartOptions, "beforeNodeAdd" | "beforeNodeRemove"> = {},
): { chart: Chart; root: Element } {
  const heading = document.createElement("h2");
  const container = document.createElement("div");

  heading.textContent = title;
  container.className = "demo-chart";
  parent.append(heading, container);

  const chart = createChart({ container, nodeTypes: NODE_TYPES, diagram, ...options });
  const root = container.firstElementChild;
  if (!root) throw new Error("The chart has added no element");

  return {
    chart,
    root,
  };
}

// the controls are appended before the heading of the next demo
function addButton(parent: HTMLElement, text: string, onClick: () => void): void {
  const button = document.createElement("button");

  button.type = "button";
  button.textContent = text;
  button.addEventListener("click", onClick);
  parent.append(button);
}

function addToggle(parent: HTMLElement, text: string, onChange: (checked: boolean) => void): void {
  const label = document.createElement("label");
  const checkbox = document.createElement("input");

  checkbox.type = "checkbox";
  checkbox.addEventListener("change", () => onChange(checkbox.checked));
  label.append(checkbox, ` ${text} `);
  parent.append(label);
}

function addStateClasses(chart: Element): void {
  for (const state of STATES) {
    chart.querySelector(`.fc-chart__nodes [data-node-id="${state}"]`)?.classList.add(`fc-node--${state}`);
  }

  for (const state of LINK_STATES) {
    chart.querySelector(`.fc-chart__links [data-link-id^="${state}-from"]`)?.classList.add(`fc-link--${state}`);
  }

  const ports = chart.querySelector('.fc-chart__ports [data-node-id="ports"]');
  ports?.classList.add("fc-ports--hover");

  for (const [portId, state] of PORT_STATES) {
    ports?.querySelector(`[data-port-id="${portId}"]`)?.classList.add(`fc-port--${state}`);
  }
}
