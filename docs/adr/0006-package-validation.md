# 0006. Package validation before publishing

- Status: accepted; amended by [ADR 0012](0012-monorepo.md): `check:package` runs per package
- Date: 2026-12-15

## Context

Typical package bugs are invisible in the repository and show up only in a
consumer's project: a wrong `exports` map, missing or mis-resolved types for
one module system, files that are missing from or extra in the tarball. The
package is built by tsdown (ADR 0003) and published in CHA-21; CI is CHA-14.
The validation has to run on the packed result, not on the source tree.

## Decision

- **Tools, pinned exactly** (`pnpm add -D -E`): `publint` `0.3.25` and
  `@arethetypeswrong/cli` `0.18.6` (`attw`).
- **`pnpm check:package`** validates the existing `dist/`; it does **not** build
  and fails with "run `pnpm build` first" when `dist/` is missing. CI (CHA-14)
  has a separate build step, so nothing is built twice. It runs, in order:
  1. `publint --strict` (warnings fail the check).
  2. `attw --pack . --exclude-entrypoints ./style.css` on a packed tarball,
     default profile (node10, node16 from CJS, node16 from ESM, bundler).
  3. `node scripts/check-package.mjs` (Node built-ins only, no new dependency):
     packs the package with `pnpm pack`, asserts the tarball contains only
     `dist/`, `package.json`, `README.md` and `LICENSE` and that every file in
     `exports` is in it, then installs the tarball with `npm` into clean
     projects in `os.tmpdir()` (removed afterwards, also on failure):
     ESM `import` and `import.meta.resolve('flow-charter/style.css')`, CJS
     `require` and `require.resolve('flow-charter/style.css')` (both in plain
     Node, so also without `window`), and `tsc` with `nodenext` on an `.mts`
     and a `.cts` file that import the package.
- **`prepublishOnly`** is `pnpm typecheck && pnpm test && pnpm build && pnpm check:package`.
- **attw excludes `./style.css`.** attw treats every entry in `exports` as a
  JavaScript or types module, so the stylesheet is always reported as
  "Resolution failed". The stylesheet is checked by `check-package.mjs`
  (file in the tarball, resolves from ESM and CJS) instead.

## Deferred

- **Real API call in the install test**: done in CHA-24. ESM and CJS check that
  `createChart` is a function; the TypeScript check compiles `createChart` with a
  typed node type and a typed listener.
- **size-limit**: done in CHA-24, see
  [ADR 0009](0009-size-limit.md).
- **CI**: CHA-14 runs `pnpm build` and then `pnpm check:package`.

## Verification

On the current empty package `pnpm build && pnpm check:package` exits 0. Two
deliberately broken `exports` maps were checked by hand and reverted; each makes
`check:package` fail (in publint, before the install test):

- `exports["."].import.default` set to `./dist/missing.js`: "the file does not
  exist".
- `exports["."].require` with `types` after `default`: "`types` should be the
  first in the object" and "`default` should be the last".

There is no permanent broken-package fixture.

## Consequences

- Publishing (CHA-21) goes through `prepublishOnly`, so a broken package is not
  published by mistake.
- The install test uses `npm` (the usual consumer tool) and needs the npm
  registry once the package gets dependencies; today the tarball has none.
- New entries in `exports` that are not JavaScript or types must be excluded
  from attw and covered in `check-package.mjs`.
