# 0010. Architecture and public API for 0.1

- Status: proposed (draft for review, CHA-28)
- Date: 2026-12-23
- Supersedes: [0007](0007-architecture-and-public-api.md) in decisions 2, 2b,
  4, 5, 9 and 10 and in the API sketch; amends decisions 3 and 8

How to read this draft: a statement without a mark comes from
[the 0.1 requirements](../basic-analysis-0.1.md) (section in parentheses) or
from ADR 0007.

- **[linear]**: written only in the Linear copy of the requirements, edited
  after the repository file was committed. The copy itself says the repository
  file wins, so these need confirming.
- **[guess]**: written nowhere; chosen here so that the sketch is complete.

The marks are removed when the ADR is accepted.

## Context

ADR 0007 describes a viewer: the caller owns the diagram, passes it to
`update()`, and draws nodes with its own `render` function. The 0.1
requirements describe an editor: users create, reconnect, rename and delete
elements, the host can refuse every change, and the library draws a fixed set
of shapes. Nothing is published, so the code built on ADR 0007 is removed
(CHA-39) instead of migrated, and the API can change freely.

## Decision

1. **Kept from ADR 0007:** SVG rendering (1), styling through CSS classes and
   custom properties (6), ESM and CJS without IIFE (7), no layout in the
   library (3), and a DOM-free core (8). Two amendments: the host supplies only
   `x` and `y`, because the size comes from the node type; and validation is
   internal, `validateDiagram` is no longer exported (section 11).

2. **Model: `{ version: 1, nodes, links, viewport? }`** (section 4).
   - A **node type** is data, not code: `id`, `label`, `shape` (`rect`,
     `rounded-rect`, `diamond`, `ellipse`), `width`, `height`, `className?`.
     The list is fixed for the life of the instance. There is no `render`, no
     `anchor` and no `RenderContext`.
   - A **node** has `id`, `type`, `name?`, `x`, `y`, `data?` and no size.
   - Every node has the same 8 **ports** (`top-1` … `right-2`). Ports are not
     stored; a link refers to one as `{ nodeId, portId }`.
   - A **link** goes from port to port and has `name?` and `data?`. There are
     no link types or per-link styles (`edgeTypes` and `EdgeStyle` are gone).
     A port cannot link to itself, two ports of one node can be linked, and a
     pair of ports has at most one link, whatever its direction.
   - The public types are `DiagramNode` and `DiagramLink` **[linear]**, so they
     do not collide with the DOM `Node`.

   Rationale: with the size and ports known from the type, collisions, port
   positions and link curves are computed without the DOM, and a saved diagram
   stays plain JSON.

3. **Links: one cubic Bézier curve from port to port** (section 7.2), leaving
   each port perpendicular to its side of the bounding rectangle. The distance
   of the control points grows with the distance of the ends, at least one grid
   step; the exact rule belongs to CHA-15. A link within one node uses the same
   rule, so there is no special self-loop. No routing around nodes.

4. **Grid and collisions are pure functions** (sections 6 and 9), shared by the
   API and by dragging. Nodes collide when the gap between their bounding
   rectangles is smaller than `gridSize` on both axes. `createNode` and
   `moveNode` snap and then take the nearest free grid point (ties: smaller
   `y`, then smaller `x`). A drag stays at the last free position instead.
   Overlapping or off-grid nodes in loaded data are not errors.

5. **The instance owns the state; changes are commands, not `update()`**
   (sections 10 and 11). Every method that changes data returns a Promise and
   runs in one queue per instance, one at a time:

   validate arguments → compute the result (snap, free position, cascade) →
   ask the veto callback → commit → render → emit events → settle the Promise.

   - User gestures commit through the same steps, so UI and API cannot follow
     different rules **[guess]**.
   - Arguments are validated when the command starts, not when it is called,
     because earlier commands in the queue can change the answer **[guess]**.
   - `getState()` returns the committed state. A drag in progress is not in it.
   - `load()` replaces the whole state through the queue, without veto, and
     cancels the current gesture.
   - An API call that moves or removes the element under a gesture cancels that
     gesture.
   - Changes that are not data (`setViewport`, `fitView`, `select`,
     `setReadOnly`) are synchronous and skip the queue.

   Rationale: an asynchronous veto means a change can take seconds. One queue
   keeps every veto decision valid at commit time, because nothing else can
   change the data in between.

6. **Veto: eight optional `before*` callbacks in the options** (section 10).
   Each gets the proposed element, the previous values and `source`, and
   returns `boolean` or `Promise<boolean>`. `false`, an exception, a rejection
   and no answer within `vetoTimeout` all refuse. An API call then rejects with
   `VetoError` (`action`, `id`) **[linear: class and field names]**; a gesture
   reverts without an event. Removing a node asks once, with the list of
   its links.
   - While a veto is pending, editing gestures are ignored; pan, zoom, clicks
     and selection work.
   - The link veto that runs while the user hovers a port does not take the
     queue. The library checks the connection rules again before the link is
     committed **[guess]**.

7. **Events: typed emitter per instance, `namespace:action`** (section 12).
   The list replaces the one in ADR 0007. Every payload has `source`; changes
   carry a copy of the element after the change and the previous values. Events
   for changes are sent only after the veto agrees. There is no event for a
   refused change or a cancelled gesture. Payload field names are in the sketch
   **[guess]**.

8. **Errors.**
   - `createChart` throws, and `load()` rejects with, one
     `DiagramValidationError` that lists every problem in `nodeTypes` and the
     diagram (section 4.8). The state does not change.
   - Wrong arguments (unknown id, broken connection rule) reject with a plain
     `Error` **[guess: no dedicated class]**.
   - After `destroy()`, queued and new data methods reject, and the other
     methods throw, except `destroy()` itself **[linear]**.

9. **Rendering: one SVG, one transformed group, fixed layers** (section 7.3):
   grid, nodes, links, ports, link handles, active layer. Pan and zoom change
   only the transform of the group. Nodes and links are updated by `id` and
   written in `requestAnimationFrame`, the approach of CHA-12. Text is measured
   with `getBBox()`, so the container must be in the document when
   `createChart` runs **[linear]**.

10. **Input: Pointer Events** (sections 8 and 15). Mouse edits; touch only pans
    and zooms in 0.1. Delete works only when the container has focus.

11. **Two packages, `flow-charter` and `flow-charter-react`** (sections 14 and
    15), in npm workspaces. The React component is uncontrolled and exposes the
    `Chart` instance through `ref`. The directory layout belongs to CHA-29.

12. **Support:** the last two versions of Chrome, Edge, Firefox and Safari on
    desktop; Safari on iOS and Chrome on Android for touch navigation only.
    **Performance target:** about 60 fps for pan, zoom and dragging with about
    200 nodes and 200 links (section 15), measured in CHA-38. This replaces
    ~1000 nodes from ADR 0007.

Runtime dependencies are covered by [ADR 0011](0011-runtime-dependencies.md).

## Module structure

All of this section is **[guess]**. An arrow means "may import from".

```
chart  →  interactions  →  renderer  →  geometry  →  model
```

| Module         | Contents                                              | DOM |
| -------------- | ----------------------------------------------------- | --- |
| `model`        | types, validation, connection rules                   | no  |
| `geometry`     | ports, Bézier curves, grid, collisions, coordinates   | no  |
| `renderer`     | SVG layers, text measurement, name editor element     | yes |
| `interactions` | pointer and keyboard gestures, cancelling             | yes |
| `chart`        | `createChart`, state, command queue, veto, events     | yes |

## API sketch

Types and signatures only. Fields without a mark follow the requirements;
CHA-30, CHA-32 and CHA-33 may still rename things.

```ts
// Model (CHA-30): no DOM, runs in Node
export interface Point { x: number; y: number }

export type NodeShape = "rect" | "rounded-rect" | "diamond" | "ellipse";
export interface NodeType {
  id: string;
  label: string; // for the host's palette; the library does not draw it
  shape: NodeShape;
  width: number; // positive multiple of gridSize
  height: number; // positive multiple of gridSize
  className?: string;
}

export type PortSide = "top" | "right" | "bottom" | "left";
export type PortId = `${PortSide}-${1 | 2}`;
export interface PortRef { nodeId: string; portId: PortId }

export interface DiagramNode {
  id: string;
  type: string; // NodeType.id
  name?: string;
  x: number; // top-left corner
  y: number;
  data?: unknown;
}
export interface DiagramLink {
  id: string;
  source: PortRef;
  target: PortRef;
  name?: string;
  data?: unknown;
}
export interface Viewport { pan: Point; zoom: number }
export interface Diagram {
  version: 1;
  nodes: DiagramNode[];
  links: DiagramLink[];
  viewport?: Viewport;
}

// Errors
export interface DiagramValidationIssue {
  path: string; // e.g. `nodeTypes[0].width`, `links[2].target.nodeId`
  id?: string;
  message: string;
}
export declare class DiagramValidationError extends Error {
  readonly issues: DiagramValidationIssue[];
}
export type VetoAction =
  | "node:add" | "node:remove" | "node:move" | "node:rename"
  | "link:add" | "link:remove" | "link:reconnect" | "link:rename"; // [guess: values]
export declare class VetoError extends Error {
  readonly action: VetoAction;
  readonly id: string;
}

// Veto (CHA-33); [guess: field names]
export type ChangeSource = "user" | "api";
export interface LinkEnds { source: PortRef; target: PortRef }
export interface NodeAddRequest { node: DiagramNode; source: ChangeSource }
export interface NodeRemoveRequest { node: DiagramNode; links: DiagramLink[]; source: ChangeSource }
export interface NodeMoveRequest { node: DiagramNode; previous: Point; source: ChangeSource }
export interface NodeRenameRequest { node: DiagramNode; previous: string; source: ChangeSource }
export interface LinkRequest { link: DiagramLink; source: ChangeSource }
export interface LinkReconnectRequest { link: DiagramLink; previous: LinkEnds; source: ChangeSource }
export interface LinkRenameRequest { link: DiagramLink; previous: string; source: ChangeSource }
export type Veto<Request> = (request: Request) => boolean | Promise<boolean>;

export interface VetoCallbacks {
  beforeNodeAdd?: Veto<NodeAddRequest>;
  beforeNodeRemove?: Veto<NodeRemoveRequest>;
  beforeNodeMove?: Veto<NodeMoveRequest>;
  beforeNodeRename?: Veto<NodeRenameRequest>;
  beforeLinkAdd?: Veto<LinkRequest>;
  beforeLinkRemove?: Veto<LinkRequest>;
  beforeLinkReconnect?: Veto<LinkReconnectRequest>;
  beforeLinkRename?: Veto<LinkRenameRequest>;
}

// Instance (CHA-32, CHA-18): browser only
export interface ChartOptions extends VetoCallbacks {
  container: HTMLElement;
  nodeTypes: NodeType[];
  diagram?: Diagram; // default: empty diagram
  gridSize?: number; // default: 20
  minZoom?: number; // default: 0.25
  maxZoom?: number; // default: 4
  zoomStep?: number; // default: 1.1
  readOnly?: boolean; // default: false
  vetoTimeout?: number; // default: 10000 ms
}

export interface Selection { kind: "node" | "link"; id: string }

// [guess: field names]
export interface ChartEvents {
  "node:add": NodeAddRequest;
  "node:remove": { node: DiagramNode; source: ChangeSource };
  "node:drag": { node: DiagramNode; previous: Point; source: "user" }; // displayed, not committed
  "node:drop": NodeMoveRequest;
  "node:rename": NodeRenameRequest;
  "node:click": { node: DiagramNode; event: MouseEvent; source: "user" };
  "link:add": LinkRequest;
  "link:remove": LinkRequest;
  "link:reconnect": LinkReconnectRequest;
  "link:rename": LinkRenameRequest;
  "link:click": { link: DiagramLink; event: MouseEvent; source: "user" };
  "workspace:click": { event: MouseEvent; source: "user" };
  "selection:change": { selection: Selection | null; source: ChangeSource };
  "viewport:pan": { viewport: Viewport; source: "user" };
  "viewport:panend": { viewport: Viewport; source: ChangeSource };
  "viewport:zoom": { viewport: Viewport; source: "user" };
  "viewport:zoomend": { viewport: Viewport; source: ChangeSource };
  "diagram:load": { diagram: Diagram; source: "api" };
}

export interface CreateNodeInput {
  type: string;
  x: number;
  y: number;
  name?: string;
  id?: string; // default: generated UUID
  data?: unknown;
}
export interface CreateLinkInput extends LinkEnds {
  name?: string;
  id?: string; // default: generated UUID
  data?: unknown;
}

export interface Chart {
  // Data: queued, with veto (load: queued, without veto)
  createNode(input: CreateNodeInput): Promise<DiagramNode>;
  removeNode(id: string): Promise<void>;
  moveNode(id: string, position: Point): Promise<DiagramNode>;
  renameNode(id: string, name: string): Promise<DiagramNode>;
  createLink(input: CreateLinkInput): Promise<DiagramLink>;
  removeLink(id: string): Promise<void>;
  reconnectLink(id: string, ends: Partial<LinkEnds>): Promise<DiagramLink>;
  renameLink(id: string, name: string): Promise<DiagramLink>;
  load(diagram: Diagram): Promise<void>;
  getState(): Diagram;

  // View: synchronous
  setViewport(viewport: Partial<Viewport>): void;
  fitView(): void;
  screenToWorkspace(clientX: number, clientY: number): Point; // [linear: signature]
  workspaceToScreen(x: number, y: number): Point; // [linear: signature]
  getSelection(): Selection | null; // [linear: return type]
  select(id: string | null): void;
  setReadOnly(value: boolean): void;

  on<K extends keyof ChartEvents>(type: K, listener: (payload: ChartEvents[K]) => void): () => void;
  destroy(): void;
}
export declare function createChart(options: ChartOptions): Chart;
```

The sketch type-checks with `tsc` 6.0.3 and the strict flags from
`tsconfig.json`, together with a usage file: options with synchronous and
asynchronous veto callbacks, typed event listeners, a diagram literal, and
`@ts-expect-error` for a node with `width`, an unknown shape, an unknown port,
`version: 2`, an unknown event name and `name: undefined`.

## Open choices

Each has a proposed answer, used above where the sketch needs one.

1. **Does validation check `shape` and `portId` at runtime?** The repository
   requirements list an unknown `shape` and an unknown `portId` as errors
   (section 4.8, and section 11 for arguments). The Linear copy dropped both,
   and `AGENTS.md` says not to re-check what the types guarantee. Proposed:
   follow the repository file and check them, because diagrams usually arrive
   from `JSON.parse`, where the types guarantee nothing.
2. **Are the [linear] additions accepted?** Type names, coordinate signatures,
   behaviour after `destroy()`, the `getSelection()` result, `VetoError` and
   the attached container. Proposed: yes, and copy them into
   `docs/basic-analysis-0.1.md`.
3. **What does `load()` do to the selection?** Section 11 allows one event,
   `diagram:load`; section 8.5 says every selection change sends
   `selection:change`. Proposed: clear the selection and send only
   `diagram:load`.
4. **Do changes that change nothing ask and notify?** For example `moveNode`
   that ends at the current position, or `renameNode` with the same name.
   Proposed: no veto and no event, and the Promise resolves, like the same
   gesture in the UI (sections 8.2 and 8.7).
5. **How is `data` copied?** Section 12 says that changing a copy does not
   affect the state, but `data` is `unknown`. Proposed: `structuredClone`,
   which rejects functions and DOM nodes. The alternative is to share `data` by
   reference and document it, as `copyDiagram` does today.
6. **Do hosts need to tell connection-rule errors apart in code?** Proposed: a
   plain `Error` in 0.1; a dedicated class can be added later without breaking
   anything.
7. **Which end events does an API viewport change send?** Proposed: only the
   ones whose value changed, so `setViewport({ pan })` sends only
   `viewport:panend`.
8. **What does `fitView()` do with an empty diagram?** Proposed: reset to pan
   `(0, 0)` and zoom `1`.
9. **How are wrong numeric options handled**, such as `gridSize: 0` or
   `minZoom` above `maxZoom`? Section 4.8 does not list them. Proposed:
   `createChart` throws a plain `Error`.

## Not verified

- No prototype was built for this ADR. The results of ADR 0007 for SVG, Bézier
  curves, markers and `getBBox()` still apply; Firefox and Safari were not run.
- The performance target with real pan, zoom and dragging (CHA-38).
- The control point rule for close or overlapping nodes (CHA-15).

## Consequences

- CHA-39 removes `src/model/`, `src/renderer/` and `src/chart/`. CHA-15 to
  CHA-19 and CHA-29 to CHA-38 build against this ADR.
- Hosts cannot draw their own node content in 0.1. Custom shapes need a new
  decision.
- A veto callback must not wait for a data method of the same chart: that call
  waits in the queue behind the change the callback is deciding, so the change
  is refused after `vetoTimeout`. The API documentation has to say this.
- A slow host makes editing slow: with a pending veto, no other edit starts.
- `version` stays `1` although the format differs from ADR 0007, because no
  version of it was published.
