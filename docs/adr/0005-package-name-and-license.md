# 0005. Package name and license

- Status: accepted
- Date: 2026-12-15

## Context

The package name is used in `package.json`, the repository, the documentation
and CDN URLs, so it is hard to change after the first publish. The license has
to be chosen before anything is published (CHA-21). The name `charter` is
already taken on npm (`charter@0.0.2`).

## Decision

- **Name: `flow-charter`**, unscoped (`name` in `package.json`).
- **License: MIT** (`LICENSE`, `license` in `package.json`).
- **npm account: `paulie90`**, two-factor authentication mode
  `auth-and-writes` (checked with `npm whoami` and `npm profile get`).
- The package stays `private: true` until CHA-21. The name is confirmed (and
  reserved) only by the first publish in CHA-21. If npm rejects it, the
  fallback is the scoped name `@paulie90/flow-charter`.

## Rationale

- Unscoped name: shorter for users and in CDN URLs.
- MIT: permissive and the standard choice for JavaScript libraries.
- `auth-and-writes` 2FA: required for publishing from the CLI; CHA-21 may use
  trusted publishing or granular tokens instead.

## Availability check

Checked on 2026-12-15 with `npm view <name>`:

- `flow-charter`, `flow_charter`, `flow.charter`, `flowCharter`: 404 Not Found.
- `flowcharter`: 404, unpublished on 2025-12-07.

Risk: npm rejects a new unscoped name that equals an existing name after
removing punctuation. `flow-charter` becomes `flowcharter`, which has no live
package (it was unpublished), so it should pass. npm documents the similarity
check only partly, so only the first publish is authoritative.

Trademark note (web search, not legal advice): "FlowCharter" is a product name
of iGrafx (formerly Micrografx). The active iGrafx registration disclaims the
word "FLOWCHARTER" as descriptive; other "flowcharter" marks are cancelled or
abandoned. No software library named `flow-charter` was found.

## Consequences

- The name is reserved only by the first publish (CHA-21); until then it can
  still be taken or rejected.
- Fallback to `@paulie90/flow-charter` changes `name`, the README, imports in
  the documentation and the playground alias.
- Trademark clearance is not done; it is not covered by this decision.
