import type { Diagram } from "model/types";
import { copyDiagram } from "./copyDiagram";

export interface ChartState {
  /** Returns a copy of the current diagram. */
  get(): Diagram;
  /** Stores a copy of an already validated diagram. */
  replace(diagram: Diagram): void;
  /** Changes the position of a node in the state (called by dragging, CHA-19). */
  moveNode(id: string, x: number, y: number): void;
}

/** Creates the instance state; stored and returned diagrams are copies, `data` is kept by reference. */
export function createChartState(diagram: Diagram): ChartState {
  let current = copyDiagram(diagram);

  const get = (): Diagram => copyDiagram(current);

  const replace = (next: Diagram): void => {
    current = copyDiagram(next);
  };

  const moveNode = (id: string, x: number, y: number): void => {
    const node = current.nodes.find((candidate) => candidate.id === id);
    if (!node) throw new Error(`Unknown node ${JSON.stringify(id)}`);

    node.x = x;
    node.y = y;
  };

  return {
    get,
    replace,
    moveNode,
  };
}
