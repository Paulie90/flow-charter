# 0001. Package manager and Node version

- Status: superseded by [0008](0008-npm.md) (package manager only; the Node decision stays)
- Date: 2026-12-15

## Context

The repository is created from scratch (CHA-3). We need a single package manager
and a single supported Node version, both recorded in `package.json`, so that
installs are reproducible for everyone and in CI.

## Decision

- **Package manager: pnpm.** The version is pinned in the `packageManager` field
  (`pnpm@12.29.0`) and run through corepack. Lockfile: `pnpm-lock.yaml`
  (committed to the repository).
- **Node: `>=26`** (`engines.node`), the active LTS release at the time of the
  decision. Locally installed version: 26.15.0.

## Rationale

- pnpm: fast installs, strict `node_modules` (no access to undeclared
  dependencies), exact version in `packageManager`.
- Node `>=26`: matches CHA-3 (active LTS). A new library has no reason to
  support older versions.

## Consequences

- Dependencies are installed with `pnpm install`; `npm` and `yarn` are not
  supported.
- Upgrading pnpm or Node requires changing `packageManager`/`engines` and
  adding a new ADR or updating this one.
