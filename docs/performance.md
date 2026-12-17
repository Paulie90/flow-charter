# Performance

Baseline for the renderer core (CHA-12), the target from ADR 0007 decision 10:
pan and zoom stay smooth with ~1000 nodes.

## Baseline

Measured by `tests/browser/renderer.perf.test.ts`: 1000 nodes of one simple
type (`<rect>` + `<text>`), no edges.

| Step | Time |
| --- | --- |
| First `update` + `flush` (create 1000 nodes) | 6.1–6.7 ms |
| `update` + `flush` moving every node (only `transform`) | 1.6–1.9 ms |
| `update` + `flush` re-rendering every node (new labels) | 4.2–4.6 ms |
| Pan proxy: 60 frames, one `transform` on `g.fc-chart__nodes` per frame | avg 16.7 ms, max 16.8 ms per frame |

The `flush` times are the synchronous DOM writes only; style, layout and paint
happen later and are part of the frame times. 16.7 ms per frame is the 60 Hz
display rate, so no frame was dropped.

Machine: AMD Ryzen 7 7700 (16 threads), Linux, Node 26.15.0, headless
Chromium from Playwright 1.66.0. Three runs, 2026-12-16.

## Rerun

```bash
npx vitest run tests/browser/renderer.perf.test.ts --silent=false
```

The test prints one `[perf]` line and asserts only generous upper bounds, so it
catches gross regressions without flaking on slower machines.

## Not measured yet

- Real pan and zoom with pointer and wheel input (CHA-18), measured again there.
- Edges (CHA-16) and real text measurement (CHA-17).
- Firefox, WebKit and Safari; headed browsers and slower hardware.
