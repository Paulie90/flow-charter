# 0011. Runtime dependency policy

- Status: proposed (draft for review, CHA-28)
- Date: 2026-12-23
- Supersedes: [0007](0007-architecture-and-public-api.md) (the "no runtime
  dependencies" consequence only)

## Context

ADR 0007 and `AGENTS.md` rule out runtime dependencies. The 0.1 requirements
([section 15](../basic-analysis-0.1.md)) say the opposite: prefer an existing
library over our own code where possible.

## Decision

- Prefer an existing library to our own code when one fits.
- MIT licence only.
- The project owner approves every new runtime dependency before it is added.
- The approval is recorded in an ADR: what the library does, its version, its
  licence and its effect on the size limit (ADR 0009). **[guess]**: the
  requirements ask for approval, not for a record; `AGENTS.md` already asks for
  an ADR per dependency.
- Layout libraries stay out: auto-layout is outside 0.1 (section 16).

This ADR adds no dependency.

## Open choices

- Does "MIT only" cover transitive dependencies? Proposed: yes, because they
  are installed with the package too.

## Consequences

- `size-limit` counts dependencies, so a new one can require raising the limit
  in the same pull request.
- Tasks that could use a library compare it with own code and ask first.
