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
```

## Directory structure

| Path          | Contents                                                      |
| ------------- | ------------------------------------------------------------- |
| `src/`        | Library code (entry point: `src/index.ts`).                   |
| `playground/` | Development demo. **Not included in the package.**            |
| `tests/`      | Tests.                                                        |
| `docs/`       | Documentation; architecture decisions live in `docs/adr/`.    |

Only the `dist/` directory (the `files` field in `package.json`) is published,
together with `package.json`, `README.md` and `LICENSE`.

## License

[MIT](LICENSE)
