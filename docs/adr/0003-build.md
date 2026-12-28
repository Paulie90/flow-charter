# 0003. Library build

- Status: accepted; amended by [ADR 0012](0012-monorepo.md): `src/` and `tsdown.config.ts` live in each package
- Date: 2026-12-15

## Context

The library is published for browser/bundler consumers as ESM and CJS with type
declarations and one stylesheet (CHA-8). We need one pinned bundler, a build
configuration that does not depend on the Node version of the developer machine,
and a `package.json` that resolves correctly for both module systems and for
TypeScript. The TypeScript setup comes from ADR 0002.

## Decision

- **Bundler: tsdown `0.23.10`**, pinned exactly (`devDependencies`, no caret), via
  `pnpm add -D -E tsdown@0.23.10`. Its `typescript` peer range
  (`^5 || ^6 || ^7`) includes TS 6.0.3; declarations are produced by
  `rolldown-plugin-dts` 0.31.0 (ADR 0002).
- Configuration in `tsdown.config.ts` (not part of the `tsconfig.json` `include`,
  so the `typecheck` scope is unchanged):

| Option | Value | Reason |
| --- | --- | --- |
| `entry` | `src/index.ts` | Single public entry point. |
| `format` | `esm`, `cjs` | Both module systems are required by CHA-8. |
| `platform` | `neutral` | The library runs in browsers; `neutral` makes tsdown build ESM + CJS without the "use ESM instead of CommonJS" warning. `browser` is ignored for CJS. |
| `target` | `es2022` | Set explicitly. Without it tsdown derives `node26` from `engines.node`, which is wrong for a browser library. Matches `target` in `tsconfig.json`. |
| `dts` | `true` | One declaration file per format (`.d.ts` for ESM, `.d.cts` for CJS). |
| `sourcemap` | `true` | `.map` files for both formats (empty entry produces none). |
| `copy` | `src/style.css` → `dist` | The stylesheet is shipped as `dist/style.css`. |

- Scripts: `build` (`tsdown`), `build:watch` (`tsdown --watch`), `clean`
  (removes `dist/` with `node -e`, no extra dependency, works on every OS).
- Output in `dist/`: `index.js` (ESM), `index.cjs`, `index.d.ts`, `index.d.cts`,
  source maps and `style.css`. `type: module` makes `.js` ESM and `.cjs` CJS.
- `package.json` entry points are **written by hand**:

```json
"main": "./dist/index.cjs",
"module": "./dist/index.js",
"types": "./dist/index.d.cts",
"exports": {
  ".": {
    "import": { "types": "./dist/index.d.ts", "default": "./dist/index.js" },
    "require": { "types": "./dist/index.d.cts", "default": "./dist/index.cjs" }
  },
  "./style.css": "./dist/style.css",
  "./package.json": "./package.json"
}
```

  - `types` is listed first inside each condition (the first matching condition
    wins; a later `types` would never be reached).
  - `main`, `module` and `types` are fallbacks for tools that do not read
    `exports`.
  - tsdown's `exports: true` generator is not used: its map has no `types`
    conditions.
- `src/style.css` currently contains one comment line; rules are added with the
  renderer (CHA-16). JavaScript never imports it.

## Rationale

- **Tree-shaking:** the public API uses named exports only, and
  `"sideEffects": ["*.css"]` tells bundlers that every file except CSS can be
  dropped when unused. The stylesheet stays a separate file imported by the
  consumer (`import 'flow-charter/style.css'`), so CSS is never pulled in by
  accident and never removed when needed.
- **Separate declarations per format:** CJS consumers under `nodenext` need
  `.d.cts` next to `.cjs`; sharing one `.d.ts` would make TypeScript treat the CJS
  entry as ESM.
- **Explicit `platform` and `target`:** the defaults depend on the environment
  (`engines.node`), so the output would change with unrelated `package.json` edits.

## Size baseline

Measured once on 2026-12-15, **on the empty skeleton** (`src/index.ts` has no
exports, CHA-4 adds the public API), with
`pnpm exec tsdown --minify -d <dir> --no-dts --no-sourcemap`. The gzip numbers
are `gzip -9` of the emitted file.

| Format | File | Minified | Gzip |
| --- | --- | --- | --- |
| ESM | `index.js` | 0 B | 29 B |
| CJS | `index.cjs` | 0 B | 30 B |

These are only the gzip header of an empty file, so the table is a baseline for
comparison, not a real size. Re-measure after CHA-6. A continuous size check
belongs to CI (CHA-14); `size-limit` is not added now.

## Verification

Done on 2026-12-15 with tsdown 0.23.10 and TypeScript 6.0.3:

- `pnpm build` exits 0 and produces `index.js`, `index.d.ts`, `index.cjs`,
  `index.d.cts` and `style.css`; `pnpm clean` removes `dist/`; `pnpm typecheck`
  still passes (`tsconfig.json` has `noEmit: true`, which does not block
  declaration generation by tsdown).
- In a scratch copy outside the repository, with a temporary export added to
  `src/index.ts`, the packed tarball (`pnpm pack`) was installed into clean ESM
  (`"type": "module"`) and CJS projects: `import` / `require` work at runtime,
  `flow-charter/style.css` resolves to `dist/style.css`, and
  `tsc --module nodenext --moduleResolution nodenext` resolves the types in both
  (a wrong-type assignment gives TS2322 against the library type). Nothing from
  this check is in the repository.

Not verified: real bundle size (needs the public API), CSS with real rules,
consumers behind bundlers (Vite, webpack), package-metadata linting
(`publint`, `attw`; CHA-13).

## Consequences

- With an empty entry tsdown prints two "Failed to emit declaration file"
  warnings from `rolldown-plugin-dts` (the output is `export {}`); they disappear
  once `src/index.ts` exports something (CHA-4).
- `exports` is maintained by hand: a new entry point or file must be added to it
  and to `tsdown.config.ts`.
- tsdown, `typescript` and the declaration plugin are upgraded together; a
  change of any of them needs the build and the consumer check above to be
  repeated.
- Publishing (CHA-21) removes `private: true`; until then the package cannot be
  published by accident.
