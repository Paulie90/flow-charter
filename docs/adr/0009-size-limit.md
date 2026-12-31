# 0009. Package size limit

- Status: accepted; amended by [ADR 0012](0012-monorepo.md): one limit per package;
  amended 2026-12-31 (CHA-32): limit
- Date: 2026-12-17

## Context

ADR 0006 deferred a size check until the package had real code. With the
public instance API (CHA-24) the package has `createChart`, the renderer and
the model. Runtime dependencies are added only with the owner's approval
(ADR 0011) and the limit measures the bundle with them, so the size should
still only grow on purpose.

## Decision

- **Tools, pinned exactly:** `size-limit` `14.3.0` and
  `@size-limit/preset-small-lib` `14.3.0` (dev dependencies).
- **What is measured:** `dist/index.js` with all dependencies, minified and
  brotlied (the preset's default). One entry in the `size-limit` field of
  `package.json`.
- **Limit: 7.2 kB.** Measured 6 kB (5999 B) after CHA-32, the first build with
  the 0.1 public API (`createChart`, the renderer and the model; no runtime
  dependencies), plus about 20 %, rounded. Before: 2.2 kB (1.82 kB after
  CHA-24). Raise it in the same pull request that adds the code, with the reason in the
  description.
- **`npm run check:package` runs `size-limit` last**, after the install test,
  on the existing `dist/` (it does not build). CI (CHA-14) runs it through
  `check:package`.

## Consequences

- A change that makes the package noticeably bigger fails `check:package`
  until the limit is raised on purpose.
- Only the ESM build is measured; the CJS build has the same code.
