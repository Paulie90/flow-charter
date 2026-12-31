import type { Diagram, DiagramLink, DiagramNode, DiagramRules, NodeType, Point, Viewport } from "model/types";
import type { Renderer } from "renderer/types";
import type { Emitter } from "utils/createEmitter";
import type { GestureSlot } from "./createGestureSlot";

/** A node to create; without `id` the library generates a UUID. */
export interface NewNode extends Omit<DiagramNode, "id"> {
  id?: string;
}

/** A link to create; without `id` the library generates a UUID. */
export interface NewLink extends Omit<DiagramLink, "id"> {
  id?: string;
}

/** The selected element, or `null` when nothing is selected. */
export type Selection = { kind: "node" | "link"; id: string } | null;

/** Who made a change: the user in the UI or the host through the API. */
export type ChangeSource = "user" | "api";

/** A change of a node. The node is a copy. */
export interface NodeChange {
  node: DiagramNode;
  source: ChangeSource;
}

/** A change of an existing node, with the copy from before it. */
export interface NodeUpdate extends NodeChange {
  previous: DiagramNode;
}

/** A removal of a node, with the links removed with it. */
export interface NodeRemoval extends NodeChange {
  links: DiagramLink[];
}

/** A change of a link. The link is a copy. */
export interface LinkChange {
  link: DiagramLink;
  source: ChangeSource;
}

/** A change of an existing link, with the copy from before it. */
export interface LinkUpdate extends LinkChange {
  previous: DiagramLink;
}

/** The method a `before*` callback can refuse, in `VetoError.action`. */
export type VetoAction =
  | "createNode"
  | "removeNode"
  | "moveNode"
  | "renameNode"
  | "createLink"
  | "removeLink"
  | "reconnectLink"
  | "renameLink";

/**
 * A host callback that agrees to a change with `true` or refuses it. It gets a copy of the change.
 *
 * It must not wait for a method of the same chart that changes the data: the queue runs that method only after this
 * change, so the callback runs out of `vetoTimeout`.
 */
export type VetoCallback<Change> = (change: Change) => boolean | Promise<boolean>;

/** The options of `createChart`. Only `readOnly` can change later, with `setReadOnly()`. */
export interface ChartOptions {
  /** Element the chart draws in; it must be attached to the document. The host gives it its size. */
  container: HTMLElement;
  /** Fixed for the instance. */
  nodeTypes: readonly NodeType[];
  /** Initial data; default: an empty diagram. */
  diagram?: Diagram;
  /** Snapping grid step in workspace units; default: 20. */
  gridSize?: number;
  /** Lowest zoom; default: 0.25. */
  minZoom?: number;
  /** Highest zoom; default: 4. */
  maxZoom?: number;
  /** Zoom factor of one wheel notch; default: 1.1. No effect yet: CHA-18. */
  zoomStep?: number;
  /** Turns editing by the user off, not the methods; default: `false`. */
  readOnly?: boolean;
  /**
   * Time for a `before*` callback to answer, counted from its call; default: 10000 ms, at most 2147483647 ms (a longer
   * one, also `Infinity`, refuses at once).
   */
  vetoTimeout?: number;
  /** Agrees to adding a node, which has its id and free position. */
  beforeNodeAdd?: VetoCallback<NodeChange>;
  /** Agrees to removing a node with its links; `beforeLinkRemove` is not called for them. */
  beforeNodeRemove?: VetoCallback<NodeRemoval>;
  /** Agrees to moving a node to its free position. */
  beforeNodeMove?: VetoCallback<NodeUpdate>;
  /** Agrees to renaming a node. */
  beforeNodeRename?: VetoCallback<NodeUpdate>;
  /** Agrees to adding a link. */
  beforeLinkAdd?: VetoCallback<LinkChange>;
  /** Agrees to removing a link. */
  beforeLinkRemove?: VetoCallback<LinkChange>;
  /** Agrees to moving the ends of a link to other ports. */
  beforeLinkReconnect?: VetoCallback<LinkUpdate>;
  /** Agrees to renaming a link. */
  beforeLinkRename?: VetoCallback<LinkUpdate>;
}

/** The events of a chart and their payloads, for `on()`. */
export interface ChartEvents {
  /** A node has been added. */
  "node:add": NodeChange;
  /** A node has been removed, after `link:remove` of its links. */
  "node:remove": NodeChange;
  /** The position shown while a node is dragged, not the state. Not sent yet: CHA-19. */
  "node:drag": NodeChange;
  /** A node has been moved. */
  "node:drop": NodeUpdate;
  /** A node has been renamed. */
  "node:rename": NodeUpdate;
  /** Not sent yet: CHA-34. */
  "node:click": { node: DiagramNode; event: PointerEvent; source: ChangeSource };
  /** A link has been added. */
  "link:add": LinkChange;
  /** A link has been removed, also with its node. */
  "link:remove": LinkChange;
  /** A link has been moved to other ports. */
  "link:reconnect": LinkUpdate;
  /** A link has been renamed. */
  "link:rename": LinkUpdate;
  /** Not sent yet: CHA-34. */
  "link:click": { link: DiagramLink; event: PointerEvent; source: ChangeSource };
  /** Not sent yet: CHA-34. */
  "workspace:click": { event: PointerEvent; source: ChangeSource };
  /** Another element or nothing is selected. */
  "selection:change": { selection: Selection; source: ChangeSource };
  /** Not sent yet: CHA-18. */
  "viewport:pan": { viewport: Viewport; source: ChangeSource };
  /** Not sent yet: CHA-18. */
  "viewport:panend": { viewport: Viewport; source: ChangeSource };
  /** Not sent yet: CHA-18. */
  "viewport:zoom": { viewport: Viewport; source: ChangeSource };
  /** Not sent yet: CHA-18. */
  "viewport:zoomend": { viewport: Viewport; source: ChangeSource };
  /** `load()` has replaced the diagram. */
  "diagram:load": { diagram: Diagram; previous: Diagram; source: ChangeSource };
}

/**
 * One chart. The methods that change the data run one after another in the order of the calls, never at once, each after
 * the `before*` callback of its change has agreed. They reject with `VetoError` when it does not, and for invalid
 * arguments and after `destroy()`; the other methods except `destroy()` throw after it.
 */
export interface Chart {
  /** Adds a node on the free grid position nearest to the given one. */
  createNode(node: NewNode): Promise<DiagramNode>;
  /** Removes the node and its links. */
  removeNode(id: string): Promise<void>;
  /** Moves the node to the free grid position nearest to the given one. */
  moveNode(id: string, position: Point): Promise<DiagramNode>;
  /** Sets the name of the node; an empty one is allowed. */
  renameNode(id: string, name: string): Promise<DiagramNode>;
  /** Adds a link between two ports that no other link joins. */
  createLink(link: NewLink): Promise<DiagramLink>;
  /** Removes the link. */
  removeLink(id: string): Promise<void>;
  /** Moves one or both ends of the link to other ports, by the rules of `createLink`. */
  reconnectLink(id: string, ends: Partial<Pick<DiagramLink, "source" | "target">>): Promise<DiagramLink>;
  /** Sets the name of the link; an empty one is allowed. */
  renameLink(id: string, name: string): Promise<DiagramLink>;
  /** Replaces the whole diagram; rejects with `DiagramValidationError` and keeps the old one when it is invalid. */
  load(diagram: Diagram): Promise<void>;
  /** A copy of the diagram, ready for `JSON.stringify`. */
  getState(): Diagram;
  /** The selected node or link, as a copy. */
  getSelection(): Selection;
  /** Selects the node or link with this id, or nothing for `null`; an unknown id changes nothing. */
  select(id: string | null): void;
  /** Turns editing by the user off or on; the methods work either way. */
  setReadOnly(value: boolean): void;
  /** Adds a listener; the returned function removes it. An exception of a listener goes to `reportError`. */
  on<K extends keyof ChartEvents>(event: K, listener: (payload: ChartEvents[K]) => void): () => void;
  /** Removes the chart from the container; further calls do nothing. */
  destroy(): void;
}

/** Internal: what the `before*` callback of each method is asked about. */
export interface VetoedChanges {
  createNode: NodeChange;
  removeNode: NodeRemoval;
  moveNode: NodeUpdate;
  renameNode: NodeUpdate;
  createLink: LinkChange;
  removeLink: LinkChange;
  reconnectLink: LinkUpdate;
  renameLink: LinkUpdate;
}

/** Internal: the `before*` callbacks by the method they can refuse. */
export type Vetoes = { readonly [Action in VetoAction]: VetoCallback<VetoedChanges[Action]> | undefined };

/** Internal: the state of one chart, shared by its methods. */
export interface ChartContext {
  /** Never mutated: a change replaces the objects it touches. */
  diagram: Diagram;
  selection: Selection;
  /** Aborted by `destroy()`; its reason is the error of the calls made after it. */
  readonly signal: AbortSignal;
  readonly vetoes: Vetoes;
  readonly vetoTimeout: number;
  readonly rules: DiagramRules;
  readonly renderer: Renderer;
  readonly emitter: Emitter<ChartEvents>;
  readonly gestures: GestureSlot;
}
