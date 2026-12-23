// Type-level checks of the public API, run by `npm run typecheck` (not by vitest: no runtime code).
import type { Chart, ChartOptions, NodeType } from "index";

declare const chart: Chart;
declare const element: SVGElement;

const task: NodeType<{ done: boolean }> = {
  render: (node) => {
    const done: boolean | undefined = node.data?.done;

    return done ? element : element;
  },
  anchor: (_node, toward) => toward,
};

export const options: ChartOptions = { nodeTypes: { task }, readOnly: true };

export const off: () => void = chart.on("node:move", ({ node, x, y }) => {
  const position: [string, number, number] = [node.id, x, y];

  return position;
});

// @ts-expect-error unknown event name
chart.on("node:unknown", () => {});

// @ts-expect-error wrong payload: `node:move` has no `event`
chart.on("node:move", ({ event }) => event);

export const broken: NodeType<{ done: boolean }> = {
  // @ts-expect-error `data.done` is boolean, not string
  render: (node) => (node.data?.done.toUpperCase() ? element : element),
};

// @ts-expect-error fitView is not in 0.1 (CHA-18)
chart.fitView();
