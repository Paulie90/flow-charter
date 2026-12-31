# Testing

Test setup for flow-charter (CHA-9). Tests run with Vitest 5.1.2 in three layers,
configured as three Vitest `projects` in `vitest.config.ts`.

## Layers

| Layer | Directory | Environment | Use for |
| --- | --- | --- | --- |
| `unit` | `packages/*/tests/unit/` | Node, no DOM | Pure logic: model, geometry, grid and collisions. Anything that does not touch `document`. |
| `dom` | `packages/flow-charter/tests/dom/` | jsdom 31.3.0 | Code that creates or mutates DOM/SVG elements: renderer output, attributes, event wiring. |
| `browser` | `packages/flow-charter/tests/browser/` | Playwright Chromium (CI: also Firefox and WebKit), headless | Anything that needs real layout or rendering: `getBBox()`, text measurement, hit testing, pointer events. |

Rule of thumb: write the test in the cheapest layer that can prove the behaviour.
Test files are named `*.test.ts` and live in the directory of their layer.

### Why jsdom

jsdom was chosen over happy-dom because spec compliance matters for SVG
(namespaces, `createElementNS`, attribute handling). happy-dom is faster, but a
renderer that is wrong in a corner of the SVG spec would pass there and fail in a
browser.

### What jsdom cannot do

jsdom parses and builds the DOM but **computes no layout**: `getBoundingClientRect()`
returns zeros and `getBBox()` is not implemented. In the `dom` layer, replace
`renderer/createTextMeasurer` through `vi.mock` with the `TextMeasurer` from
`packages/flow-charter/tests/createFakeTextMeasurer.ts`, or move the test to the `browser`
layer. Do not mock geometry in jsdom to make a layout test pass.

### Browser layer

- Provider: `@vitest/browser-playwright` with Playwright's own browsers (not the
  system Chrome), so every machine and CI runs the same browser builds.
- Headless only. Locally the layer runs in Chromium; when `CI` is set, in Chromium,
  Firefox and WebKit.
- Install the browser once per machine (headless shell, Chromium and ffmpeg;
  about 720 MB in `~/.cache/ms-playwright`):

```bash
npx playwright install chromium
```

  CI also needs the other two browsers and the system libraries, so it runs
  `npx playwright install --with-deps chromium firefox webkit` (see `.github/workflows/ci.yml`).
  Do not use `--with-deps` locally; it calls `sudo`.
- Failing browser tests write screenshots to `.vitest/` (git-ignored).

## Scripts

| Script | Command | Purpose |
| --- | --- | --- |
| `npm test` | `vitest run` per package | All layers of every package once. |
| `npm run test:watch -w flow-charter` | `vitest` | Watch mode of one package. |
| `npm run test:coverage` | `vitest run --coverage` per package | As `test`, with a v8 coverage report in `coverage/` (git-ignored). |
| `npm run typecheck` | `tsc --noEmit` per package and for `playground/` | Type-checks `src`, `tests` and the playground. |

The packages are `private: true` until CHA-21, which also adds the publish guard (`prepublishOnly`).
Monorepo layout: [ADR 0012](adr/0012-monorepo.md).

## Conventions

- Import `describe`, `expect`, `test` explicitly from `vitest`; `globals` is off.
  This keeps `types` in `tsconfig.json` at its TypeScript 6 default (`[]`) and makes
  every test file self-describing.
- Tests are inside the package `tsconfig.json` `include`, so `npm run typecheck` checks them.
- Dependency versions are pinned exactly (`vitest`, `vite`, `jsdom`,
  `@vitest/browser-playwright`, `@vitest/coverage-v8`, `playwright`), like
  TypeScript and tsdown. `vite` is a peer dependency of Vitest and is installed
  explicitly. Upgrade `vitest`, `@vitest/*` and `playwright` together.

## Coverage

Provider v8, `include: ['src/**/*.ts']`. **No thresholds** are set yet.

## Current tests

The public API is tested through `createChart`: its behaviour in `dom` (with the
text measurer replaced by a `vi.mock`), real measurement in `browser`. The
helpers in `src/utils/` have tests in `unit` (`createEmitter`, `createId`) and
`dom` (`createSvgElement`, `setTranslate`). Three smoke tests document the
difference between the layers:

- `unit`: `document` is `undefined`.
- `dom`: an SVG element can be created in the SVG namespace, and its
  `getBoundingClientRect().width` is `0`.
- `browser`: an SVG `<text>` has `getBBox().width > 0`.

## Performance

The 0.1 target and the state of the measurements: [performance.md](performance.md).

## Not covered yet

- Real Safari (CI runs Playwright's WebKit).
- Visual regression tests.
