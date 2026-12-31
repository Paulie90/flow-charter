import type { Point } from "model/types";

export type Side = "top" | "right" | "bottom" | "left";

/** An end of a link: a port, or the cursor while a link is drawn. */
export interface LinkEnd extends Point {
  /** The curve leaves the end outwards, perpendicular to this side. */
  side: Side;
}

export interface LinkGeometry {
  start: Point;
  control1: Point;
  control2: Point;
  end: Point;
  /** SVG path data. */
  path: string;
  /** Point of the curve at t = 0.5. */
  labelPosition: Point;
}

export interface Size {
  width: number;
  height: number;
}

export interface Rect extends Point, Size {}
