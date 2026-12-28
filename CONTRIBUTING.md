# Contributing

## Requirements

- Node 26 or newer. npm is bundled with Node; the exact version is pinned in
  `packageManager` (see [ADR 0008](docs/adr/0008-npm.md)).
- Playwright's Chromium for the browser test layer.

```bash
npm install
npx playwright install chromium
```

Do not pass `--with-deps` locally; it calls `sudo`. CI installs the system
libraries itself.

## Checks

CI runs the checks below in this order. Run them locally before opening a pull request (from the repo root; they cover both packages):

```bash
npm run typecheck
npm run lint
npm run format:check
npm test
npm run build
npm run check:package
```

All at once:

```bash
npm run typecheck && npm run lint && npm run format:check && npm test && npm run build && npm run check:package
```

`npm run check:package` ends with `size-limit` in each package: the minified and brotlied
`dist/index.js` must stay under the limit in the package's `package.json`
([ADR 0009](docs/adr/0009-size-limit.md)). Raise the limit only on purpose, in
the pull request that adds the code.

`npm run format` fixes formatting. Test layers are described in
[docs/testing.md](docs/testing.md).

## Commits

Start the message with the Linear issue key, then a short imperative description:

```
CHA-14 Add CI workflow
```

## CI

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs on pull requests and
on pushes to `main`, on Ubuntu with Node 26 (check name `ci (26)`). A new push to
the same ref cancels the previous run. Every run uploads the packed tarballs as
the `package-tarballs` artifact (kept 14 days) so the exact package can be inspected.

`ci (26)` is meant to be a required check for `main`. Branch protection can be
enabled once the repository is public.

## Decisions

Architecture and tooling decisions are recorded in [docs/adr/](docs/adr/).
