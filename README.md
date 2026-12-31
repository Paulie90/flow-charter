# flow-charter

TypeScript library for drawing flowcharts.

> Status: `0.0.0`, `private`. npm workspaces monorepo with two packages: [`flow-charter`](packages/flow-charter)
> (core) and [`flow-charter-react`](packages/flow-charter-react) ([ADR 0012](docs/adr/0012-monorepo.md)).

[![CI](https://github.com/Paulie90/flow-charter/actions/workflows/ci.yml/badge.svg)](https://github.com/Paulie90/flow-charter/actions/workflows/ci.yml)

## Requirements

- Node.js `>=26`
- npm `12.2.3` (pinned in `packageManager`)

## Installation

```bash
npm install
npx playwright install chromium
```

`npm install` also installs the pre-commit hook (`prepare`). The last command
downloads the browser for the browser test layer ([docs/testing.md](docs/testing.md)).

## Scripts

| Script                  | Purpose                                                        |
| ----------------------- | -------------------------------------------------------------- |
| `npm run build`         | Build `dist/` of every package with tsdown.                    |
| `npm run check:package` | After `npm run build`, per package: publint, attw, install test, size-limit. |
| `npm run clean`         | Remove `dist/` of every package.                               |
| `npm run dev`           | Start the playground dev server with HMR on package sources.    |
| `npm run typecheck`     | Type-check every package (`tsc --noEmit`).                     |
| `npm test`              | Run all test layers of every package once.                     |
| `npm run test:coverage` | Run tests with a coverage report in `coverage/`.               |
| `npm run lint`          | Lint and check import order with Biome.                        |
| `npm run format`        | Format files with Biome.                                       |
| `npm run format:check`  | Check formatting with Biome.                                   |

Scripts of one package run with `-w`, e.g. `npm run build:watch -w flow-charter` or
`npm run test:watch -w flow-charter`.

Decisions and details: `docs/adr/` (package manager, TypeScript, build, lint and
format, package name and license, package validation, architecture and public
API, runtime dependencies) and [docs/testing.md](docs/testing.md).

## Playground

`npm run dev` starts a Vite dev server for `playground/` (http://localhost:5173).
The playground imports `flow-charter` and `flow-charter-react` the way a consumer
does; aliases in `tsconfig.base.json` resolve them to `packages/*/src/`, so no build is needed.
Editing any file there re-runs `playground/main.ts` without a page reload (HMR), and
source maps let you debug the TypeScript sources in the browser. The playground is
not type-checked by `npm run typecheck` and is not published.

## Directory structure

| Path          | Contents                                                      |
| ------------- | ------------------------------------------------------------- |
| `packages/`   | `flow-charter` and `flow-charter-react`: `src/`, `tests/`, own `package.json`. |
| `playground/` | Development demo. **Not included in the package.**            |
| `docs/`       | Documentation; architecture decisions live in `docs/adr/`.    |

Only the `dist/` directory of each package (the `files` field) is published,
together with `package.json`, `README.md` and `LICENSE`.

## License

[MIT](LICENSE)
