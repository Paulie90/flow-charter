# 0002. TypeScript version and compiler configuration

- Status: accepted
- Date: 2026-12-15

## Context

The library is written in TypeScript and published for browser/bundler
consumers (CHA-5). We need one pinned compiler version and a strict
`tsconfig.json` that the later tooling (build CHA-8, tests CHA-9, lint CHA-10)
can share. At the time of the decision `typescript@latest` is 7.0.2.

## Decision

- **TypeScript `6.0.3`**, pinned exactly (`devDependencies`, no caret), via
  `pnpm add -D -E typescript@6.0.3`.
- `pnpm typecheck` runs `tsc --noEmit` using the root `tsconfig.json`.
- Compiler options:

| Option | Value | Reason |
| --- | --- | --- |
| `strict` | `true` | Full strict family; baseline for a new library. |
| `target` | `ES2022` | Supported by the last two versions of Chrome, Edge, Firefox and Safari; no down-levelling needed. |
| `lib` | `ES2022`, `DOM`, `DOM.Iterable` | Browser library that draws to the DOM. |
| `module` | `ESNext` | ESM-only output for bundler consumers (`"type": "module"`). |
| `moduleResolution` | `Bundler` | Extensionless relative imports, as resolved by bundlers and Vite/Vitest. |
| `noUncheckedIndexedAccess` | `true` | Indexed access (`arr[i]`, records) includes `undefined`; catches off-by-one and missing-key bugs. |
| `exactOptionalPropertyTypes` | `true` | `p?: T` does not accept an explicit `undefined`; keeps "absent" and "undefined" distinct in the public API. |
| `verbatimModuleSyntax` | `true` | Forces `import type` for types; required by the lint rule planned in CHA-10 and keeps emit predictable. |
| `declaration` | `true` | Declaration-related errors (e.g. TS4094) are reported already by `typecheck`, not only by the build. |
| `skipLibCheck` | `true` | Do not type-check third-party `.d.ts` files; faster, avoids errors outside our control. |
| `noEmit` | `true` | `typecheck` never writes files. No `outDir` is set, so a bare `tsc` without it would write `.js`/`.d.ts` into `src/`. The build (CHA-8) may override it. |

- `include`: `src` and `tests`. `playground/` is not included yet (no
  bundler/DOM demo configuration exists).

## Rationale

### Why TypeScript 6.0.3 and not 7.0.2

- `typescript-eslint` 8.76.0 declares the peer range `typescript >=4.8.4 <6.1.0`
  and TypeDoc 0.28.20 supports `5.0.x … 6.0.x`; neither accepts TS 7.
- It is not only a peer range. Checked on 2026-12-15: the main export of
  `typescript@7.0.2` (`require('typescript')`) only exposes `version` and
  `versionMajorMinor`, without `createProgram` and the rest of the classic API
  (that lives under `typescript/unstable/*`). typescript-eslint and TypeDoc
  need the classic API, so they cannot use TS 7 yet.
- `tsc` 7.0.2 itself accepted this `tsconfig.json` and reported the same errors
  as 6.0.3 (TS2322, TS2375, TS1484, TS4094), so the compiler is not the
  problem.
- typescript-eslint `canary` 8.76.1-alpha.3 still has `<6.1.0`; TypeDoc has no
  beta/next for TS 7.
- Rejected alternative: a hybrid (TS 6.0.3 as `typescript`, TS 7 under an alias
  used only for `typecheck`). It means two compilers, a conflicting `tsc` bin
  and a possible drift between lint and typecheck, with no gain on a skeleton.
- Revisit when typescript-eslint and TypeDoc declare TS 7 support and work
  against it.

### Tool compatibility

Checked on 2026-12-15 with `npm view <pkg> version peerDependencies`. **Only npm
metadata was checked, not real runs**; real runs happen in CHA-8 (build),
CHA-9 (tests) and CHA-10 (lint).

| Tool | Version | TypeScript range | TS 6.0.3 | TS 7 |
| --- | --- | --- | --- | --- |
| typescript-eslint | 8.76.0 | `>=4.8.4 <6.1.0` (peer) | OK | no |
| TypeDoc | 0.28.20 | `5.0.x … 6.0.x` (peer) | OK | no |
| tsdown | 0.23.10 | `^5 \|\| ^6 \|\| ^7` (peer) | OK | OK |
| rolldown-plugin-dts (d.ts in tsdown) | 0.31.0 | `^5 \|\| ^6 \|\| ~7.0 \|\| ~7.1` (peer) | OK | OK |
| vite-plugin-dts | 5.1.2 | via `@microsoft/api-extractor` 7.61.0, which depends on `typescript` 6.0.3 | OK | own copy |
| Vitest | 5.1.2 | no TypeScript peer (transpiles without type checks) | OK | OK |

### TypeScript 6 notes

- `types` defaults to `[]`: ambient types (Vitest, Node) are no longer picked up
  from `node_modules/@types` automatically. CHA-9 must add them explicitly.
- `DOM.Iterable` is merged into `DOM` in TS 6; listing it is a no-op, kept as
  the issue asks.

## Consequences

- `typescript` is upgraded manually. Moving to 7 requires a new ADR (or an
  update of this one) once the tools above support it.
- The strict flags (`noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`)
  make the code slightly more verbose (explicit `undefined` handling) in return
  for stricter public types.
- Build, test and lint configurations build on this `tsconfig.json`; changes to
  it (e.g. a separate `tsconfig.build.json`) belong to those issues.
