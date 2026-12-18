# flow-charter

TypeScript library for drawing flowcharts.

> Status: repository skeleton (`0.0.0`, `private`). No library code yet.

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
| `npm run build`         | Build `dist/` (ESM, CJS, types, CSS) with tsdown.              |
| `npm run build:watch`   | Build in watch mode.                                           |
| `npm run check:package` | After `npm run build`: publint, attw, file list, install test. |
| `npm run clean`         | Remove `dist/`.                                                |
| `npm run dev`           | Start the playground dev server with HMR on `src/`.            |
| `npm run typecheck`     | Type-check `src/` and `tests/` (`tsc --noEmit`).               |
| `npm test`              | Run all test layers (unit, dom, browser) once.                 |
| `npm run test:watch`    | Run tests in watch mode.                                       |
| `npm run test:coverage` | Run tests with a coverage report in `coverage/`.               |
| `npm run lint`          | Lint and check import order with Biome.                        |
| `npm run format`        | Format files with Biome.                                       |
| `npm run format:check`  | Check formatting with Biome.                                   |

Decisions and details: `docs/adr/` (package manager, TypeScript, build, lint and
format, package name and license, package validation, architecture and public
API, runtime dependencies) and [docs/testing.md](docs/testing.md).

## Playground

`npm run dev` starts a Vite dev server for `playground/` (http://localhost:5173).
The playground imports `flow-charter` the way a consumer does; an alias in
`playground/vite.config.ts` resolves it to `src/`, so no build is needed. Editing
any file in `src/` re-runs `playground/main.ts` without a page reload (HMR), and
source maps let you debug the TypeScript sources in the browser. The playground is
not type-checked by `npm run typecheck` and is not published.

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
