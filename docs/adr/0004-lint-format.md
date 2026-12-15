# 0004. Linting and formatting

- Status: accepted
- Date: 2026-12-15

## Context

The library needs one linter, one formatter and an automatic check before each
commit (CHA-10). The TypeScript setup comes from ADR 0002 (`strict`,
`verbatimModuleSyntax`), the build from ADR 0003.

## Decision

- **Biome `2.6.11`** for both linting and formatting, pinned exactly
  (`pnpm add -D -E @biomejs/biome@2.6.11`). ESLint, typescript-eslint and
  Prettier are not used.
- **simple-git-hooks `2.14.0`**, pinned exactly, for the pre-commit hook.
- Configuration in `biome.json` (`$schema` points to the installed package, so it
  always matches the installed version). Git ignore rules are respected
  (`vcs.useIgnoreFile`).

### Formatter

| Option | Value | Reason |
| --- | --- | --- |
| `useEditorconfig` | `true` | 2 spaces and LF come from `.editorconfig`, one source of truth. |
| `quoteStyle` | `double` | Project style chosen on 2026-12-15 (CHA-6); the repository was reformatted once. |
| `lineWidth` | `120` | Project style chosen on 2026-12-15 (CHA-6); fewer wrapped calls and object literals. |
| `includes` | `**`, `!**/*.md` | Markdown is not formatted by Biome; docs keep their hand formatting (Biome 2.6 would pad ADR tables very wide). |

The `biome init` default of tabs is not used; indentation comes from `.editorconfig`.

### Linter

| Rule | Level | Reason |
| --- | --- | --- |
| `recommended` preset | on | Baseline correctness and suspicious-code rules. |
| `style/useImportType` | `error` | Matches `verbatimModuleSyntax` from ADR 0002: types are imported with `import type`. |
| `nursery/noFloatingPromises` | `error` | Unhandled promises hide errors. |
| `style/noRestrictedImports` (`src/**` only) | `error` | `src/` must not import from `playground/` (the playground is a consumer of the library, not a part of it). |
| `assist/source/organizeImports` | on | Sorted imports, no manual ordering. |

- Type-aware rules: `noFloatingPromises` uses Biome's own type inference, **not**
  the TypeScript checker. It is a `nursery` rule and may change or be renamed
  between Biome versions, hence the exact pin. `tsc` remains the source of truth
  for types.
- The typescript-eslint constraint from ADR 0002 (TypeScript 7 support) no longer
  applies. TypeScript 7 is still held back by TypeDoc, not by linting.

### Scripts and hook

- `format` (`biome format --write .`), `format:check` (`biome format .`) and
  `lint` (`biome check --formatter-enabled=false .`: lint rules and organized
  imports; formatting is checked by `format:check`).
- Pre-commit: `pnpm exec biome check --staged --no-errors-on-unmatched`. The hook
  only checks, it never writes, so partially staged files are not rewritten.
- The hook is installed by the `prepare` script (`simple-git-hooks`), not by the
  package `postinstall`. pnpm 12 fails `pnpm install` (`ERR_PNPM_IGNORED_BUILDS`)
  while a build script is neither allowed nor denied, so `pnpm-workspace.yaml`
  denies it explicitly (`allowBuilds: simple-git-hooks: false`).

### Editor

`.vscode/settings.json` sets Biome as the default formatter, format on save, fix
and organize imports on save, and turns format on save off for Markdown.
`.vscode/extensions.json` recommends `biomejs.biome`. `.gitignore` ignores the
rest of `.vscode/`.

## Rationale

- **One tool:** Biome lints, formats and organizes imports in one fast binary,
  with one config and no dependency on the TypeScript compiler API, so a TypeScript
  upgrade does not block the linter.
- **Check-only hook:** failing the commit is predictable; automatic rewriting of
  staged files can drop unstaged changes of the same file.

## Line endings

There is no `.gitattributes` and Biome `lineEnding` is not set (the value comes
from `.editorconfig`: LF). With `core.autocrlf=true` a checkout yields CRLF files
and `biome format` fails on every file. This is fixed in the developer's git
configuration (for example `core.autocrlf=input` or `false`), not in the
repository.

## Verification

Done on 2026-12-15 with Biome 2.6.11:

- `pnpm format:check` and `pnpm lint` exit 0 on the current repository; no
  existing file was reformatted.
- Negative checks with temporary files (deleted afterwards): `useImportType`,
  `noFloatingPromises`, `noRestrictedImports` (playground import) and
  `organizeImports` each reported an error in `pnpm lint`; a file with tabs and
  double quotes failed `pnpm format:check`.
- `.git/hooks/pre-commit` run directly: exit 1 with a staged file that breaks the
  rules, exit 0 on a clean index. `git commit` was not run.
- `pnpm typecheck` and `pnpm test` still pass.

Not verified: behaviour with CRLF working copies, the VS Code extension, CI
(CHA-14).

## Consequences

- Rules from the `nursery` group can change between Biome versions; upgrades are
  deliberate and re-run the checks above.
- `pnpm install` does not run the `simple-git-hooks` build script (denied in
  `pnpm-workspace.yaml`), but `prepare` installs the hook (checked on a fresh
  install: exit 0, `.git/hooks/pre-commit` created); it can be skipped with
  `SKIP_SIMPLE_GIT_HOOKS=1`.
- Markdown is not linted or formatted by tooling.
