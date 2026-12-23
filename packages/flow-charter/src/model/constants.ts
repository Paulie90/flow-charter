export const NODE_SHAPES = ["rect", "rounded-rect", "diamond", "ellipse"] as const;

/** Every node has these ports, whatever its type: `top` / `bottom` from the left, `left` / `right` from the top. */
export const PORT_IDS = ["top-1", "top-2", "right-1", "right-2", "bottom-1", "bottom-2", "left-1", "left-2"] as const;
