# AGENTS.md

Instructions for coding agents working on flow-charter, a TypeScript library for drawing flowcharts in SVG. The repo is
an npm workspaces monorepo ([ADR 0012](docs/adr/0012-monorepo.md)): `packages/flow-charter` (core) and
`packages/flow-charter-react` (React component).
Architecture and public API of 0.1: [ADR 0010](docs/adr/0010-architecture-and-public-api-0.1.md), built on the
requirements below; it supersedes [ADR 0007](docs/adr/0007-architecture-and-public-api.md) in part. Other decisions:
[docs/adr/](docs/adr/). Read ADR 0010 before changing the model, renderer or public API.

## Requirements 0.1

[docs/basic-analysis-0.1.md](docs/basic-analysis-0.1.md) is the source of truth for the 0.1 business requirements.

- Before every plan and every implementation, check the planned change against this file.
- On any difference (with the task, an ADR, existing code or a new decision), stop and ask the user whether to follow
  the file or to update the file with the new guideline. Do not resolve it yourself.
- Every change to this file also updates its copy in Linear, in the same task: the document "Założenia biznesowe 0.1"
  of the project "Biblioteka schematów przepływu (npm, TypeScript)" (P-CHA-1). Below its "Kopia" note the copy
  matches the file exactly.

## Commands

Run the checks from the repo root, in CI order, before handing work over (they cover every package):

```bash
npm run typecheck      # tsc --noEmit per package and for playground/
npm run lint           # biome check without the formatter
npm run format:check   # npm run format fixes it
npm test               # vitest per package: unit, dom and browser projects
npm run build          # tsdown per package: ESM + CJS + .d.ts
npm run check:package  # per package: publint, attw, scripts/check-package.mjs, size-limit
```

Run one test file from its package: `npm exec -w flow-charter -- vitest run <file>`. The `browser` layer needs `npx playwright install chromium`.

## Architecture constraints

- No layout in the library: the host supplies `x` and `y` of every node; the size comes from the node type. Do not add
  auto-layout or layout dependencies.
- The model, Link geometry, grid and collisions do not touch the DOM and run in Node. Only rendering needs the browser.
- Pointer input goes through Pointer Events, not `mouse*` or `touch*` events, so touch editing can be added later.
- Supported browsers: the last two versions of Chrome, Edge, Firefox and Safari on desktop; Safari iOS and Chrome
  Android for touch navigation only.
- The public API of each package is exactly what its `src/index.ts` exports. Everything else is internal; do not export it to make a test
  easier.
- `packages/*/src/` never imports from `playground/` or `tests/`; `flow-charter` never imports `flow-charter-react`.
- Imports in the core go one way: `model/`, `geometry/`, `grid/` and `utils/` never import from `chart/` or `renderer/`
  (Biome enforces it).
- Runtime dependencies: MIT only, preferred to own code when one covers the need. Ask the owner before adding any,
  with the name, version, licence, bundle size and reason (ADR 0011).

## TypeScript rules for this library

- `tsconfig.json` is strict with `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `verbatimModuleSyntax` and
  `isolatedDeclarations`. Never weaken these flags to make code compile.
- Explicit return types on every function, method and function-valued `const` (exported or not). Exported objects
  and factories return a named interface (`createRenderer(): Renderer`), never an inferred object literal type.
  Inline callbacks (`map`, `forEach`, event listeners) may stay inferred.
- Never use `any` (`: any`, `as any`, `<any>`). Use a precise type, a generic or `unknown` with narrowing.
  No non-null assertions (`!`) and no `as` casts to silence errors; narrow instead.
- Type-only imports with `import type`. Named exports only, no default exports.
- No `enum` and no `namespace`. Use a union of string literals, or an `as const` object when values are needed at
  runtime.
- `interface` for object shapes, `type` for unions and function types. Data models are interfaces, never classes.
- Do not re-check at runtime what the types guarantee. Runtime validation only for rules the types cannot express
  (unique ids, references, finite numbers) and for data entering as `unknown`.
- Errors: `throw new Error("<English message>")` or a dedicated `Error` subclass for errors callers handle
  (`DiagramValidationError`). No empty `catch`, no `catch` that only rethrows.
- Modules have no side effects on import (`sideEffects` in `package.json` lists only CSS). No globals and no
  module-level mutable state: every instance keeps its own state.
- Code must run in Node and browsers without polyfills (target ES2022). No Node built-ins in `packages/*/src/`.
- Every export from a package's `src/index.ts` has a JSDoc summary; add `@param` / `@returns` / `@throws` only when the name and
  type do not say it. Changing an exported type is a public API change: update the package's `src/index.ts`, the ADR if it changes a
  decision, and run `npm run build && npm run check:package`.

## Code style

Biome (`biome.json`) owns formatting and lint: run `npm run format` on changed files, never hand-wrap. Beyond that:

- Imports: path aliases (`model/types`, `renderer/createRenderer`) across top-level modules, relative only inside the
  same folder. Order: external, blank line, project.
- Module-level functions are `function` declarations; private helpers below the exported function that uses them.
  Nest an arrow `const` only when it needs a closure (factory members, callbacks).
- One exported function per file, named after it. Generic helpers go to the package's `src/utils/`. Types in `types.ts` next to
  the feature.
- Prefer factory functions returning an interface over classes; a class only for a stateful object or an `Error`.
- Guard clauses with early `return` / `throw`; a single-statement guard on one line without braces.
- A `switch` over a union handles every member and ends with
  `default: { const _exhaustive: never = value; throw new Error(...); }`.
- Naming: functions verb-first camelCase, constants UPPER_SNAKE, types PascalCase without `I` / `T` prefixes,
  events `namespace:action`, CSS classes BEM with the `fc-` prefix (`fc-node`, `fc-node--${type}`).
- Comments in English, only the why. No commented-out code.

## Tests

Layers are described in [docs/testing.md](docs/testing.md); each package has its own `tests/`.
Put a test in the cheapest layer that proves the behaviour:

- `tests/unit/` (Node): model, geometry, pure logic.
- `tests/dom/` (jsdom): DOM/SVG structure and events. jsdom has no layout; never mock geometry there.
- `tests/browser/` (Playwright Chromium): text measurement, `getBBox()`, pointer events.

Files are `*.test.ts` in the layer directory, not next to the source. Use `describe("<unit>")` with
`it("should ...")`. Test through the public API where possible. New logic comes with tests for every branch.

## Git and docs

- Do not commit or push unless asked.
- Commit messages: `CHA-<n> <Imperative summary>` (Linear issue key first).
- Record new architecture or tooling decisions as a new ADR in `docs/adr/`. Task plans live in `.plans/`.
