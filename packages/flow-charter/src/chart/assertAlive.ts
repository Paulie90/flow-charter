export function assertAlive(destroyed: boolean): void {
  if (destroyed) throw new Error("Chart is destroyed");
}
