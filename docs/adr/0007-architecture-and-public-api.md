# 0007. Architecture and public API

- Status: Superseded in part by [ADR 0010](0010-architecture-and-public-api-0.1.md) (2026-12-17)
- Date: 2026-12-15

## Superseded (ADR 0010)

The 0.1 requirements ([docs/basic-analysis-0.1.md](../basic-analysis-0.1.md))
replaced the model this ADR was written for.

- Superseded by ADR 0010: decisions 2, 2b, 4, 5 and 9; the size part of
  decision 3 (the size comes from the node type); the public
  `validateDiagram` in decision 8; the performance target in decision 10; the
  factory `createChart(container, options)` and the API sketch; the amendment
  (CHA-24). The consequence "no runtime dependencies" is superseded by
  ADR 0011.
- Still valid: decisions 1 (SVG), 3 (no layout), 6 (styling), 7 (build), 8
  (the core runs in Node) and the browsers of decision 10.

## Context

The model (CHA-6), edge geometry (CHA-15), renderer (CHA-12, CHA-16), text
measurement (CHA-17), interactions (CHA-19) and public instance API (CHA-24)
are built by different tasks. They need one shared set of decisions about
rendering, the data model, edges, the instance lifecycle, events, styling and
the node type contract before any of them is implemented (CHA-4). A prototype
outside the repository checked the parts that depend on the browser.

## Decision

1. **Rendering: SVG.** Every node and edge is an SVG element with stable
   `data-node-id` / `data-edge-id` attributes. SVG gives crisp zoom, text that
   can be selected and read by assistive technology, CSS styling and DOM events
   per element without a hit-testing layer. Canvas would only pay off well above
   the target size (decision 10).
2. **Model: a flat graph `{ version: 1, nodes, edges }`.** Only nodes and the
   edges between them; **no groups** (not planned, not just deferred). Every
   node has the required `x`, `y` (top-left corner), `width` and `height`:
   finite numbers, `width` and `height` greater than 0. Self-loop edges
   (`source === target`) are allowed. Ports and re-attaching edges between
   ports are out of 0.1. `version` is the number literal `1`; a breaking schema
   change bumps it and adds a migration. Runtime validation (`validateDiagram`)
   checks only what the types cannot express: non-empty ids, unique across
   nodes and edges, edge references to existing nodes, finite positions and
   sizes; data that breaks the types is the caller's error and may fail with an
   internal error. `createChart` (`options.diagram`) and `update(diagram)` call
   `validateDiagram` and throw its `DiagramValidationError`; there is no
   separate parse step, JSON is read with `JSON.parse`. Rationale: the smallest model that covers
   flowcharts, easy to serialize and validate.

   **2b. Edges: cubic Bézier curves.** Every edge between two different nodes is
   one cubic Bézier curve from the source anchor point to the target anchor
   point; there is no other line shape and no per-edge choice in 0.1. A
   self-loop is a small Bézier loop at the node border. The geometry is
   deterministic; the exact rule for the control points belongs to CHA-15.
   Orthogonal routing and avoiding other nodes are out of 0.1. Rationale: one
   curve shape reads well for branches and loops without a routing engine.
3. **No layout in the library.** The client supplies the position and size of
   every node; there is no auto-layout and no layout dependency (dagre, ELK).
   Rationale: the client knows its own layout rules, and the library stays
   small and predictable.
4. **Instance: declarative `update(diagram)` and `destroy()`.** The state lives
   in the instance: a drag changes `x` / `y` in the state, `getDiagram()` and
   `toJSON()` return the current state. The caller does not have to mirror
   every change, and `JSON.stringify(chart)` saves the diagram.
5. **Events: own typed emitter per instance** with `namespace:action` names:
   `node:click`, `node:activate` (Enter on a focused node, CHA-22), `node:move`
   (every position change during a drag), `node:dragend` (once at the end of a
   drag, the position is already in the state), `edge:click`,
   `selection:change`, `viewport:change`. `on()` returns an unsubscribe
   function. No dependency, payloads are typed by the event name, and listeners
   die with the instance.
6. **Styling: CSS classes and custom properties** (`--fc-node-fill` and
   similar), with an optional default stylesheet `flow-charter/style.css`
   (ADR 0003). Users restyle with plain CSS; no styling options in the API.
7. **Build: ESM and CJS, no IIFE** (ADR 0003). Bundlers and Node cover the
   users; a CDN build can be added later without breaking anything.
8. **Core runs in Node, rendering only in the browser.** The model
   (`validateDiagram`, public) and the edge geometry (CHA-15,
   internal pure functions, not exported) do not touch the DOM, so they run and
   are unit-tested in Node. `createChart()` and node types need the DOM.
9. **Node type contract:** `render(node, ctx) → SVGElement` and an optional
   `anchor(node, toward) → Point` that clips edges at the node border. The size
   comes from the node data, so a node type has no `size`. The default anchor
   is the intersection of the line from the node centre toward the other end
   with the bounding rectangle `x`, `y`, `width`, `height`. `ctx.measureText`
   measures text for the content of `render`. The user owns the content
   returned by `render`; the library positions it, wires events and draws
   edges.
10. **Support: the last two versions of Chrome, Edge, Firefox and Safari**;
    pan and zoom stay smooth with ~1000 nodes. Measured in CHA-12.

The factory is `createChart(container, options): Chart`. The read-only mode
(CHA-19) is the `readOnly` option.

## API sketch

Types and signatures only; the implementation comes in CHA-6, CHA-12, CHA-16,
CHA-17, CHA-19 and CHA-24, which may still rename things.

```ts
// Model (CHA-6): no DOM, runs in Node
export interface Point { x: number; y: number }
export interface Size { width: number; height: number }
export type Box = Point & Size;

export interface Diagram {
  version: 1;
  nodes: DiagramNode[];
  edges: Edge[];
}
export interface DiagramNode<Data = unknown> extends Box {
  // x, y = top-left corner; x, y, width, height are required
  id: string;
  type: string;
  label?: string;
  data?: Data; // user data, passed to render
}
export interface EdgeStyle {
  // edges are always cubic Bézier curves: no line shape option
  arrow?: 'none' | 'arrow';
  className?: string;
}
export interface Edge {
  id: string;
  source: string; // node id
  target: string; // node id; source === target is a self-loop
  label?: string;
  type?: string; // key in ChartOptions.edgeTypes
  style?: EdgeStyle; // overrides the edge type
}
export declare function validateDiagram(diagram: Diagram): void;

// Node types and the chart instance (CHA-24, CHA-12, CHA-16, CHA-17, CHA-19): browser only
export interface RenderContext {
  measureText(text: string, className?: string): Size;
}
export interface NodeType<Data = unknown> {
  render(node: DiagramNode<Data>, ctx: RenderContext): SVGElement;
  anchor?(node: DiagramNode<Data>, toward: Point): Point; // default: bounding rectangle
}
export interface ChartOptions {
  nodeTypes: Record<string, NodeType<any>>; // any: node types with different Data in one record
  edgeTypes?: Record<string, EdgeStyle>;
  diagram?: Diagram;
  readOnly?: boolean;
}
export interface ChartEvents {
  'node:click': { node: DiagramNode; event: MouseEvent };
  'node:activate': { node: DiagramNode; event: KeyboardEvent }; // Enter on a focused node
  'node:move': { node: DiagramNode; x: number; y: number }; // every position change during a drag
  'node:dragend': { node: DiagramNode; x: number; y: number }; // once; the position is already in the state
  'edge:click': { edge: Edge; event: MouseEvent };
  'selection:change': { nodes: string[]; edges: string[] };
  'viewport:change': { x: number; y: number; zoom: number };
}
export interface Chart {
  update(diagram: Diagram): void;
  getDiagram(): Diagram; // current state, including positions changed by drag
  toJSON(): Diagram; // same as getDiagram(), used by JSON.stringify(chart)
  on<K extends keyof ChartEvents>(type: K, listener: (payload: ChartEvents[K]) => void): () => void;
  fitView(): void;
  destroy(): void;
}
export declare function createChart(container: HTMLElement, options: ChartOptions): Chart;
```

The edge geometry (CHA-15) is internal and not part of this sketch: pure
functions without the DOM that return, for each edge, the cubic Bézier curve
(start point, two control points, end point), the SVG path `d` and the label
position.

The sketch type-checks with `tsc` 6.0.3 (`--strict --noUncheckedIndexedAccess
--exactOptionalPropertyTypes --verbatimModuleSyntax`, `lib: ES2022, DOM`),
together with a usage file: a typed `NodeType<{ done: boolean }>` with `anchor`
in `nodeTypes`, `readOnly`, typed `node:move` and `node:activate` listeners, and
`@ts-expect-error` for a node without `width`, an unknown event name,
`version: 2`, `label: undefined`, `size` on a node type and an import of the
internal edge geometry.

## Prototype

A single HTML page with an inline ES module, outside the repository, run in
headless Chromium 160 (Playwright): 3 nodes of two types with positions and
sizes from the data, 2 edges between different nodes, one self-loop, two edge
labels.

![Prototype: three nodes, two Bézier edges, a self-loop and two labels](0007-prototype.png)

Results:

- **SVG and the `render` contract work.** Each type returns a `<g>` with a
  `<rect>` of `node.width × node.height` (120 × 44, 190 × 56, 200 × 44) and a
  `<text>`; the renderer sets `transform` and `data-node-id`. Text set through
  `textContent` stays literal (`Is the <input> valid?`), so labels need no
  escaping.
- **Bézier edges with rectangle anchors work.** The end points are on the
  bounding rectangle; in the prototype the control points move away from the
  side the curve leaves or enters by 40% of the distance between the end points
  (at least 30). That rule is only an example for CHA-15:

  | Edge             | Start            | Control 1        | Control 2        | End              | `d`                                                  | Label (t = 0.5)  |
  | ---------------- | ---------------- | ---------------- | ---------------- | ---------------- | ---------------------------------------------------- | ---------------- |
  | `e1` start→check | (136.98, 84)     | (136.98, 135.64) | (247.93, 98.36)  | (247.93, 150)    | `M136.98,84 C136.98,135.64 247.93,98.36 247.93,150`  | (192.46, 117)    |
  | `e2` check→save  | (257.74, 206)    | (257.74, 255.27) | (159.27, 230.73) | (159.27, 280)    | `M257.74,206 C257.74,255.27 159.27,230.73 159.27,280` | (208.51, 243)    |
  | `loop` check     | (348, 150)       | (330, 105)       | (390, 105)       | (372, 150)       | `M348,150 C330,105 390,105 372,150`                  | (360, 116.25)    |

- **Markers follow the curve.** One `<marker>` in `<defs>` with
  `orient="auto-start-reverse"`, coloured with a custom property, follows the
  tangent at the end of the curve: vertical (90°) for `e1` and `e2`, 111.8° for
  the self-loop.
- **Self-loop:** a small Bézier loop on the top side of the node, its label at
  the top of the loop (t = 0.5, placed above the curve).
- **`measureText` through `getBBox()` works** and is still needed for edge
  labels and inside `render`. A `<text>` in a hidden (`visibility: hidden`, not
  `display: none`) group inside the chart's SVG: 14 px system-ui `Start`
  31.44 × 19, `Is the <input> valid?` 131.45 × 19, `Save — zażółć gęślą jaźń`
  160.31 × 19 (Polish diacritics included); 12 px edge labels `yes`
  18.89 × 17, `retry` 27.77 × 17. The height is the line box, not the glyph
  outline. The font comes from the CSS class, so `className` selects it.
- **`getBBox()` needs a rendered element.** In an SVG that is not attached to
  the document it returns 0 × 0, so measuring needs the container in the
  document (and not `display: none`).
- **CSS custom properties work:** `--fc-node-fill` resolves to the computed
  `fill` of the node `<rect>`.

## Amendment (CHA-24, 2026-12-17)

- `fitView()` is not in the `Chart` interface of CHA-24; it comes with the
  viewport in CHA-18.
- The drag round-trip (drag → `getDiagram()` / `toJSON()`) is tested in
  CHA-19; CHA-24 tests the state round-trip through an internal `moveNode`.
- An edge whose `type` is not a key of `options.edgeTypes` is a
  `DiagramValidationError` issue (`edges[i].type`, with the edge id), like an
  unknown node type. An edge without `type` uses the default look.
- `ChartOptions.nodeTypes` is `Record<string, NodeType>` without `any`:
  `NodeType` uses method syntax, so `NodeType<{ done: boolean }>` fits.
- CHA-24 ships a minimal `ctx.measureText` (a `<text>` in a hidden group of
  the chart SVG, `getBBox()`); CHA-17 extends it.

## Not verified

- Pan and zoom performance with ~1000 nodes (CHA-12).
- Text measurement in Firefox and Safari (only Chromium was run).
- The final control point rule and edge cases of the geometry (overlapping
  nodes, nodes close to each other), which belong to CHA-15.

## Consequences

- The library has no runtime dependencies.
- Layout is the client's job: every node needs `x`, `y`, `width` and `height`.
- CHA-6 implements the model types and validation, CHA-15 the internal edge
  geometry, CHA-12 and CHA-16 the renderer, CHA-17 `measureText`, CHA-19 the
  interactions, CHA-24 `createChart` and the events, all against this sketch.
- Edge geometry is internal: changing the control point rule is not a breaking
  change of the public API.
- Groups need a new ADR and a schema version bump if they are ever wanted.
- `createChart` needs a container attached to the document, because text is
  measured with `getBBox()`.
