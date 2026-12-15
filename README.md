# flow-charter

TypeScript library for drawing flowcharts.

> Status: repository skeleton (`0.0.0`, `private`). No library code yet.

## Requirements

- Node.js `>=26`
- pnpm `12.29.0` (pinned in `packageManager`, run through corepack)

## Installation

```bash
corepack enable
pnpm install
pnpm exec playwright install chromium
```

`pnpm install` also installs the pre-commit hook (`prepare`). The last command
downloads the browser for the browser test layer ([docs/testing.md](docs/testing.md)).

## Scripts

| Script                | Purpose                                                      |
| --------------------- | ------------------------------------------------------------ |
| `pnpm build`          | Build `dist/` (ESM, CJS, types, CSS) with tsdown.            |
| `pnpm build:watch`    | Build in watch mode.                                         |
| `pnpm check:package`  | After `pnpm build`: publint, attw, file list, install test.  |
| `pnpm clean`          | Remove `dist/`.                                              |
| `pnpm dev`            | Start the playground dev server with HMR on `src/`.          |
| `pnpm typecheck`      | Type-check `src/` and `tests/` (`tsc --noEmit`).             |
| `pnpm test`           | Run all test layers (unit, dom, browser) once.               |
| `pnpm test:watch`     | Run tests in watch mode.                                     |
| `pnpm test:coverage`  | Run tests with a coverage report in `coverage/`.             |
| `pnpm lint`           | Lint and check import order with Biome.                      |
| `pnpm format`         | Format files with Biome.                                     |
| `pnpm format:check`   | Check formatting with Biome.                                 |

Decisions and details: `docs/adr/` (package manager, TypeScript, build, lint and
format, package name and license, package validation, architecture and public
API) and [docs/testing.md](docs/testing.md).

## Playground

`pnpm dev` starts a Vite dev server for `playground/` (http://localhost:5173).
The playground imports `flow-charter` the way a consumer does; an alias in
`playground/vite.config.ts` resolves it to `src/`, so no build is needed. Editing
any file in `src/` re-runs `playground/main.ts` without a page reload (HMR), and
source maps let you debug the TypeScript sources in the browser. The playground is
not type-checked by `pnpm typecheck` and is not published.

## Directory structure

| Path          | Contents                                                      |
| ------------- | ------------------------------------------------------------- |
| `src/`        | Library code (entry point: `src/index.ts`).                   |
| `playground/` | Development demo. **Not included in the package.**            |
| `tests/`      | Tests in three layers: `unit/`, `dom/`, `browser/`.           |
| `docs/`       | Documentation; architecture decisions live in `docs/adr/`.    |

Only the `dist/` directory (the `files` field in `package.json`) is published,
together with `package.json`, `README.md` and `LICENSE`.

## License

[MIT](LICENSE)
