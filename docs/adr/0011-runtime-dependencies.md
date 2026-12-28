# 0011. Runtime dependencies

- Status: accepted
- Date: 2026-12-17
- Supersedes: the consequence "The library has no runtime dependencies" of
  [0007](0007-architecture-and-public-api.md)

## Context

ADR 0007 promised no runtime dependencies, and `AGENTS.md` required an ADR for
each new one. The 0.1 requirements
([§15](../basic-analysis-0.1.md#15-wymagania-niefunkcjonalne)) change the rule:
ready libraries are preferred over own code when possible, only under the MIT
licence, and the project owner approves every new dependency before it is
added. An ADR per dependency is more process than one approval needs.

## Decision

- **Prefer a ready library** to own code when one covers the need, in both
  packages (`flow-charter`, `flow-charter-react`).
- **MIT licence only.**
- **The owner approves every new runtime dependency before it is added.**
  The agent or contributor asks first, with the package name, the version, the
  licence, the bundle size (minified and brotlied, as `size-limit` measures
  it) and the reason. No ADR per dependency.
- **Dev dependencies keep the existing rules:** exact pins (ADR 0003,
  ADR 0008).

## Consequences

- `size-limit` (ADR 0009) measures `dist/index.js` with its dependencies, so
  every runtime dependency shows in the size check; a limit raise goes in the
  same pull request, with the reason.
- A dependency is shipped code: like `src/`, it must run in Node and the
  browsers of ADR 0010 without polyfills.
- `AGENTS.md` and ADR 0009 no longer promise no runtime dependencies.
