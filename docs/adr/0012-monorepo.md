# 0012. Monorepo with npm workspaces

- Status: accepted
- Date: 2026-12-18

## Context

The 0.1 requirements ship two packages: `flow-charter` (framework-free core) and
`flow-charter-react` (React component, CHA-37). They are developed and released
together, so they live in one repository (CHA-29).

## Decision

- **Layout:** `packages/flow-charter` and `packages/flow-charter-react`. The root
  is a private package `flow-charter-monorepo` with `workspaces: ["packages/*"]`.
  `playground/`, `docs/`, `scripts/`, `biome.json` and `tsconfig.base.json` stay
  in the root.
- **Dev tooling** (TypeScript, Biome, Vitest, tsdown, publint, attw, size-limit,
  Playwright) is installed once, in the root `devDependencies`, with exact versions.
- **Scripts:** the root `typecheck`, `test`, `build` and `check:package` run the
  package script in every workspace (`npm run <name> --workspaces`, alphabetical
  order, so `flow-charter` goes first). `lint`, `format` and `dev` run once from the
  root. `build` must run before `check:package`, as in CI.
- **tsconfig:** each package extends `tsconfig.base.json` (strict flags,
  `isolatedDeclarations`) and declares its own `paths`. `flow-charter-react` maps
  `flow-charter` and the core aliases to `../flow-charter/src`, so typecheck and
  tests need no build of the core.
- **Dependency:** `flow-charter-react` depends on `flow-charter` at the exact
  current version (npm has no `workspace:*`; the workspace link satisfies it) and
  has `react` `^18 || ^19` as a peer dependency. Both are external in its bundle.
- **`check:package`** runs per package (`node scripts/check-package.mjs <dir>`):
  publint, attw, packed file list and install tests in clean projects. The React
  package is installed together with the tarball of `flow-charter`, which is not on
  the registry yet.
- **Size limit:** one `size-limit` entry per package; `flow-charter-react` ignores
  `flow-charter` and `react`, so only its own code counts.
- **Playground:** Vite aliases resolve `flow-charter` and `flow-charter-react` to
  the package sources (HMR, no build).
- **CI:** the steps stay; `npm pack --workspaces` uploads both tarballs.

## Consequences

- Amends the layout parts of ADR 0003 (`src/` and `tsdown.config.ts` now live in
  each package), ADR 0006 (`check:package` per package) and ADR 0009 (limit per
  package).
- Publishing and versioning of both packages are decided in CHA-21.
