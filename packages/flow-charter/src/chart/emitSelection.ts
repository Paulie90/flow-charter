import type { ChartContext } from "./types";

/** Sends `selection:change` with the selection of this moment: a listener may have changed it since the change. */
export function emitSelection({ emitter, selection }: ChartContext): void {
  emitter.emit("selection:change", { selection: selection && { ...selection }, source: "api" });
}
