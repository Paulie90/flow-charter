# 0010. Architecture and public API of 0.1

- Status: accepted; amended 2026-12-29 (CHA-15): decision 5, `NodeShape` in the API sketch, "Not verified";
  amended 2026-12-29 (CHA-17): decisions 9 and 10, "Not verified";
  amended 2026-12-31 (CHA-16): decisions 9 and 10, "Not verified";
  amended 2026-12-31 (CHA-32): decisions 7 and 8, "Not verified";
  amended 2026-12-31 (CHA-33): decision 7, "Not verified"
- Date: 2026-12-17
- Supersedes: [0007](0007-architecture-and-public-api.md) in part

## Context

ADR 0007 (CHA-4) was written for a model that the 0.1 requirements
([docs/basic-analysis-0.1.md](../basic-analysis-0.1.md)) replaced: a render
function per node type, node sizes in the data, edges from node to node and a
declarative `update(diagram)`. The requirements are the source of truth for
the 0.1 business rules. The model (CHA-30), the instance API (CHA-32) and the
tasks after them need the technical decisions and the public API of the core
package fixed before any 0.1 code (CHA-28). CHA-39 removes the code built on
ADR 0007. Section numbers (§) refer to the requirements file.

## Decision

1. **Rendering: SVG, input through Pointer Events.** SVG as in ADR 0007
   decision 1. Mouse, pen and touch input goes through Pointer Events; touch
   only pans and zooms in 0.1, so touch editing can be added later without a
   second input path. [§8.12], [§15]
2. **Model: `Diagram { version: 1, nodes, links, viewport? }`.** A Node
   (`DiagramNode`) has `id`, `type`, optional `name`, `x`, `y` (top-left
   corner) and optional host `data`, but no size. A `NodeType` (`id`, `label`,
   `shape`, `width`, `height`, `className?`) gives the shape and the size; the
   list of types is fixed for the instance. Every Node has 8 Ports with fixed
   ids (`top-1` … `left-2`); Ports are not data. A Link (`DiagramLink`) goes
   from a source Port to a target Port (`{ nodeId, portId }`), and the
   connection rules of §4.4 hold in the UI, the API and the input data. Ids
   are unique across Nodes and Links. The data types are `DiagramNode` and
   `DiagramLink` because a `Node` export would shadow the DOM `Node`; the prose
   keeps "Node" and "Link". `version` is the literal `1`; a breaking schema
   change bumps it and adds a migration. [§4]
3. **Validation is internal.** `createChart` validates `nodeTypes` and
   `diagram` and throws one `DiagramValidationError` with every issue of §4.8,
   which lists only rules the types cannot express; `load()` rejects with it
   and loads nothing. There is no public
   `validateDiagram` and no separate parse step. An off-grid position and
   overlapping Nodes are not errors: they are loaded unchanged. [§4.8], [§11]
4. **No layout in the library.** The host supplies `x` and `y` of every Node;
   the size comes from its type and is a multiple of `gridSize`. No
   auto-layout and no layout dependency. [§1], [§4.1], [§4.2]
5. **Links: cubic Bézier curves from Port to Port.** The shapes are `rect`,
   `rounded-rect` and `diamond`; 0.1 has no ellipse. Each end leaves
   perpendicular to the side named by its Port id (`top-…` upwards), for every
   shape; a diamond has its Ports on the 4 vertices and the 4 edge midpoints.
   Each control point is `max(gridSize, d / 2)` away from its end, `d` being
   the Euclidean distance of the ends. An end without a Port (the cursor in a
   preview) takes the side opposite to the Port at the other end. A Link
   between two Ports of one Node follows the same rules: it forms a loop for
   the same or adjacent sides and goes through the Node for opposite sides,
   which 0.1 accepts. No routing. The geometry is internal pure functions, not
   exported, so the control point rule can change without breaking the API.
   [§4.3], [§7.2]
6. **Grid, snapping and collisions are pure functions.** Snapping the top-left
   corner, the collision test (bounding rectangles grown by one grid cell) and
   the nearest free grid position (smallest Euclidean distance; on a tie the
   smaller `y`, then the smaller `x`) do not touch the DOM and run in Node,
   like the model and the Link geometry. [§6], [§9]
7. **Instance: `createChart(options)`, data changes asynchronous in one
   queue.** Every data-changing method returns a Promise; calls run one after
   another in a FIFO queue per instance, also while a veto is pending. Every
   data change, from the UI or the API, first calls the host's `before*`
   callback for it, if given. `false`, an exception, a rejected Promise or no
   answer within `vetoTimeout` refuses the change: an API call rejects with
   `VetoError` (`action`: the method name, `id`: the element id), a UI change
   is undone without an event. The error of an exception or a rejection is in
   `VetoError.cause`; for a UI change it goes to `reportError`. The time counts
   from the call of the callback and a later answer is ignored. While the
   callback answers, the container is `--busy` and the elements of the change
   are `--pending` (a removed Node with its Links); `createNode` and
   `createLink` show nothing new before the agreement. The start of the waiting
   cancels the running edit gesture, also one of another element, and no new one
   starts until the answer; the veto of a candidate Port (§8.3, §8.4) is part of
   its gesture and does not cancel it. A callback that waits for a data-changing
   method of its own instance blocks the queue until `vetoTimeout`. `destroy()`
   rejects the waiting change at once with the `Error` of decision 9, not with
   `VetoError`. Invalid arguments reject with an `Error`. Pan,
   zoom, selection, clicks and `load()` have no veto. A change is applied
   asynchronously, also when the queue is empty. A call that changes nothing (a
   move or rename to the current value, a reconnect to the current ports)
   resolves with the element, without a veto and without an event. [§10], [§11]
8. **State and events.** The instance owns the state: `getState()` returns a
   copy in the `Diagram` format, ready for `JSON.stringify`, and `load()`
   replaces it (no veto, queued, one `diagram:load`). One typed emitter per
   instance emits exactly the events of §12, named `namespace:action`; `on()`
   returns the unsubscribe function. Every payload has
   `source: "user" | "api"`. Data events carry copies of the element after the
   change and, when it existed before, the previous copy (`previous`); click
   events carry the original `PointerEvent`. A `before*` callback gets the
   same payload as the event that follows it. Change events go out only after
   the veto agrees; a cancelled gesture or a refused veto sends nothing. `data`
   is not copied: the state, the payloads and the results share the host's
   reference. `load()` keeps the selection when the new diagram has an element
   of the same id and kind, else it clears it. `selection:change` follows the
   removal events and `diagram:load`, and carries the selection of that moment.
   `select()` with an unknown id does nothing. An exception of a listener goes
   to `reportError`; the other listeners and events still run and the call
   succeeds. [§8.5], [§12]
9. **Lifecycle.** The container must be attached to the document when
   `createChart` runs, because text is measured with `getBBox()`. It may be
   hidden (`display: none`) then: names are measured once it is shown. They
   are also measured again when a font loads (`loadingdone` on
   `document.fonts`). `destroy()` removes the element the library added to the
   container (decision 10) and leaves the rest of the container as it was. After
   `destroy()`, queued and later calls of data-changing methods reject with an
   `Error`, other methods except `destroy()` throw, and `destroy()` again does
   nothing. Instances on one page are independent: no global and no
   module-level mutable state. [§4.7], [§5], [§11], [§15]
10. **Styling: CSS only.** BEM classes with the `fc-` prefix and the state
    modifiers of §13, colours and sizes in `--fc-*` custom properties, a
    default light theme in `flow-charter/style.css`. No styling options and no
    Link types in the API. Names are measured with the classes of the type and
    without state modifiers, so a state modifier must not change the font of a
    name. A CSS change at run time does not trigger a new measurement. The
    library draws in its own `div.fc-chart` inside the host's container, and
    the container modifiers are set on it, never on the host's element. The
    arrow of a Link is a `<path>` in its group, not a shared `<marker>`, so the
    state classes of the Link style it. Hit areas and the Port dot keep their
    size on the screen through `vector-effect: non-scaling-stroke`, without
    work in JavaScript at every zoom. [§13], [§16]
11. **Packages.** `flow-charter` (core) and `flow-charter-react` (React 18 and
    19 as a peer dependency, an uncontrolled component whose `ref` gives the
    `Chart` API). The React props follow §14 and are designed in CHA-37; the
    repository layout (npm workspaces) is decided in CHA-29. [§14], [§15]
12. **Build: ESM + CJS + `.d.ts`, no IIFE**, the stylesheet as a separate
    export. Unchanged from ADR 0003 and ADR 0007 decision 7. [§15]
13. **Support and performance.** The last two versions of Chrome, Edge,
    Firefox and Safari on desktop; Safari iOS and Chrome Android for touch
    navigation only. Pan, zoom and dragging at about 60 fps with about 200
    Nodes and 200 Links, measured in CHA-38. [§15]

Runtime dependencies: ADR 0011.

## API sketch

The core package only: types and signatures, which `src/index.ts` exports
(nothing else is public). Doc comments come with the code.

```ts
// Model: no DOM, runs in Node
export interface Point {
  x: number;
  y: number;
}
export type NodeShape = "rect" | "rounded-rect" | "diamond";
export interface NodeType {
  id: string;
  label: string; // display name for the host's palette; not drawn
  shape: NodeShape;
  width: number; // > 0, a multiple of gridSize
  height: number;
  className?: string;
}
export type PortId = "top-1" | "top-2" | "right-1" | "right-2" | "bottom-1" | "bottom-2" | "left-1" | "left-2";
export interface PortRef {
  nodeId: string;
  portId: PortId;
}
export interface DiagramNode {
  id: string;
  type: string; // NodeType.id; the size comes from the type
  name?: string;
  x: number; // top-left corner
  y: number;
  data?: unknown;
}
export interface DiagramLink {
  id: string;
  source: PortRef;
  target: PortRef; // the arrow end
  name?: string;
  data?: unknown;
}
export interface Viewport {
  pan: Point;
  zoom: number;
}
export interface Diagram {
  version: 1;
  nodes: DiagramNode[];
  links: DiagramLink[];
  viewport?: Viewport;
}
export interface NewNode extends Omit<DiagramNode, "id"> {
  id?: string; // default: a generated UUID
}
export interface NewLink extends Omit<DiagramLink, "id"> {
  id?: string;
}
export type Selection = { kind: "node" | "link"; id: string } | null;
export type ChangeSource = "user" | "api";

// Change payloads: copies, shared by the before* callbacks and the events
export interface NodeChange {
  node: DiagramNode;
  source: ChangeSource;
}
export interface NodeUpdate extends NodeChange {
  previous: DiagramNode;
}
export interface NodeRemoval extends NodeChange {
  links: DiagramLink[]; // removed with the node
}
export interface LinkChange {
  link: DiagramLink;
  source: ChangeSource;
}
export interface LinkUpdate extends LinkChange {
  previous: DiagramLink;
}
export type VetoCallback<Change> = (change: Change) => boolean | Promise<boolean>;

export interface ChartOptions {
  container: HTMLElement; // attached to the document
  nodeTypes: NodeType[]; // fixed for the instance
  diagram?: Diagram;
  gridSize?: number; // 20
  minZoom?: number; // 0.25
  maxZoom?: number; // 4
  zoomStep?: number; // 1.1
  readOnly?: boolean; // false
  vetoTimeout?: number; // 10000 ms
  beforeNodeAdd?: VetoCallback<NodeChange>;
  beforeNodeRemove?: VetoCallback<NodeRemoval>;
  beforeNodeMove?: VetoCallback<NodeUpdate>;
  beforeNodeRename?: VetoCallback<NodeUpdate>;
  beforeLinkAdd?: VetoCallback<LinkChange>;
  beforeLinkRemove?: VetoCallback<LinkChange>;
  beforeLinkReconnect?: VetoCallback<LinkUpdate>;
  beforeLinkRename?: VetoCallback<LinkUpdate>;
}
export interface ChartEvents {
  "node:add": NodeChange;
  "node:remove": NodeChange;
  "node:drag": NodeChange; // displayed position, not the state
  "node:drop": NodeUpdate;
  "node:rename": NodeUpdate;
  "node:click": { node: DiagramNode; event: PointerEvent; source: ChangeSource };
  "link:add": LinkChange;
  "link:remove": LinkChange;
  "link:reconnect": LinkUpdate;
  "link:rename": LinkUpdate;
  "link:click": { link: DiagramLink; event: PointerEvent; source: ChangeSource };
  "workspace:click": { event: PointerEvent; source: ChangeSource };
  "selection:change": { selection: Selection; source: ChangeSource };
  "viewport:pan": { viewport: Viewport; source: ChangeSource };
  "viewport:panend": { viewport: Viewport; source: ChangeSource };
  "viewport:zoom": { viewport: Viewport; source: ChangeSource };
  "viewport:zoomend": { viewport: Viewport; source: ChangeSource };
  "diagram:load": { diagram: Diagram; previous: Diagram; source: ChangeSource };
}
export interface Chart {
  createNode(node: NewNode): Promise<DiagramNode>;
  removeNode(id: string): Promise<void>;
  moveNode(id: string, position: Point): Promise<DiagramNode>;
  renameNode(id: string, name: string): Promise<DiagramNode>;
  createLink(link: NewLink): Promise<DiagramLink>;
  removeLink(id: string): Promise<void>;
  reconnectLink(id: string, ends: Partial<Pick<DiagramLink, "source" | "target">>): Promise<DiagramLink>;
  renameLink(id: string, name: string): Promise<DiagramLink>;
  load(diagram: Diagram): Promise<void>;
  getState(): Diagram;
  setViewport(viewport: Partial<Viewport>): void;
  fitView(): void;
  screenToWorkspace(clientX: number, clientY: number): Point;
  workspaceToScreen(x: number, y: number): Point;
  getSelection(): Selection;
  select(id: string | null): void;
  setReadOnly(value: boolean): void;
  on<K extends keyof ChartEvents>(event: K, listener: (payload: ChartEvents[K]) => void): () => void;
  destroy(): void;
}

export interface DiagramValidationIssue {
  path: string; // e.g. `nodes[2].x`, `links[0].source.nodeId`, `nodeTypes[1].width`
  id?: string;
  message: string;
}
export declare class DiagramValidationError extends Error {
  readonly issues: DiagramValidationIssue[];
}
export type VetoAction =
  | "createNode"
  | "removeNode"
  | "moveNode"
  | "renameNode"
  | "createLink"
  | "removeLink"
  | "reconnectLink"
  | "renameLink";
export declare class VetoError extends Error {
  readonly action: VetoAction;
  readonly id: string;
}
export declare function createChart(options: ChartOptions): Chart;
```

Names the requirements leave open are set here: `PortRef`, `NewNode`,
`NewLink`, the payload types, `VetoCallback`, `VetoAction` (the names of the
methods that can be refused) and `DiagramValidationIssue` (the shape of the
current code). `selection:change` wraps the selection in
`{ selection, source }`, because `null` cannot carry `source`. The Link
geometry, grid and collision functions are internal and not in the sketch.

The sketch type-checks with `tsc` 6.0.3 (`--strict --noUncheckedIndexedAccess
--exactOptionalPropertyTypes --verbatimModuleSyntax --isolatedDeclarations
--declaration`, `lib: ES2022, DOM`), together with a usage file that creates a
chart with every option and all eight `before*` callbacks, awaits
`createNode`, `createLink` and `reconnectLink`, catches `VetoError` and
`DiagramValidationError`, and listens to `node:drop`, `selection:change` and
`node:click` with typed payloads. `@ts-expect-error` covers a Node with
`width`, a Link whose `source` is a string, an unknown `shape`, `version: 2`,
an unknown event name (`edge:click`), the removed `update` method, the
`edgeTypes` option and an import of `validateDiagram`.

## Not verified

Of the sketch, the viewport methods and events (CHA-18) and the gestures of the
user (CHA-19, CHA-34, CHA-35, CHA-36) do not run yet. The veto (`before*`,
`vetoTimeout`, `VetoError`, `VetoAction`; CHA-33) runs for changes from the API;
for changes from the UI and for a candidate Port it comes with the gestures. The
performance target (CHA-38) is checked by the task that implements it. The text
measurement tests (CHA-17) run in Chromium locally and also in Firefox and
WebKit in CI; real Safari is not verified. The same holds for the hit testing of
Links and Ports (CHA-16).

## Consequences

- CHA-30 implements the model types and validation, CHA-31 the grid, snapping
  and collisions, CHA-15 the Link geometry, CHA-16 and CHA-17 rendering and
  text measurement, CHA-32 `createChart`, the queue and the events, CHA-33 the
  veto, CHA-18, CHA-19, CHA-34, CHA-35 and CHA-36 the interactions, CHA-37 the
  React wrapper and CHA-38 the performance check, all against this sketch.
- The sketch is binding for these tasks: changing a public name or type needs
  an amendment of this ADR and, when it changes a requirement, of the
  requirements file, both with the owner's approval.
- Until CHA-39 removes the ADR 0007 code (`validateDiagram`, `Edge`,
  `EdgeStyle`, `update`, the `render` contract), `src/` does not match this
  ADR.
- The model, Link geometry, grid and collisions are unit-tested in Node; only
  rendering and interactions need the browser.
- Items of §16 (undo, multi-selection, custom shapes, Link types, groups and
  the rest) need a new decision, and a schema `version` bump when they change
  the data.

[§1]: ../basic-analysis-0.1.md#1-cel-i-zakres
[§4]: ../basic-analysis-0.1.md#4-model-danych
[§4.1]: ../basic-analysis-0.1.md#41-typ-node
[§4.2]: ../basic-analysis-0.1.md#42-node-typ-diagramnode
[§4.3]: ../basic-analysis-0.1.md#43-port
[§4.7]: ../basic-analysis-0.1.md#47-opcje-instancji
[§4.8]: ../basic-analysis-0.1.md#48-walidacja-danych-wejściowych
[§5]: ../basic-analysis-0.1.md#5-workspace
[§6]: ../basic-analysis-0.1.md#6-siatka
[§7.2]: ../basic-analysis-0.1.md#72-link
[§8.5]: ../basic-analysis-0.1.md#85-zaznaczanie
[§8.12]: ../basic-analysis-0.1.md#812-dotyk
[§9]: ../basic-analysis-0.1.md#9-kolizje-i-przyciąganie
[§10]: ../basic-analysis-0.1.md#10-veto-callbacki-before
[§11]: ../basic-analysis-0.1.md#11-api
[§12]: ../basic-analysis-0.1.md#12-eventy
[§13]: ../basic-analysis-0.1.md#13-stylowanie
[§14]: ../basic-analysis-0.1.md#14-wrapper-react
[§15]: ../basic-analysis-0.1.md#15-wymagania-niefunkcjonalne
[§16]: ../basic-analysis-0.1.md#16-poza-zakresem-01
