# tooling/release: cutting a release

`tooling/release/` holds `release.mjs`, which cuts a release locally. This contract also holds the root files that say what the npm packages ship and how they publish, under [Packaging](#packaging), and the steps of a release, under [Releasing](#releasing).

Contents: [Scripts](#scripts) · [Packaging](#packaging) · [Releasing](#releasing)

| Task | Read next | Load when |
|---|---|---|
| Cut a release | [Releasing](#releasing) | The owner asks for one |
| Change what the packages ship or how they publish | [Packaging](#packaging) | Before editing `package.json` or `.github/workflows/publish.yml` |

## Scripts

| Path | What it is | Edit by hand? |
|---|---|---|
| `tooling/release/release.mjs` | Cuts a release locally: with `--reviewed`, dates the changelog, moves the CDN links to the new tag (`nowind-ui@`, `nowind-a2ui@` and each `@nowind-ui/<dir>@`, in `README.md`, every `packages/<dir>/README.md` and the landing page), stamps `since` in the docs scripts and the contracts (`packages/components/components/`, `packages/patterns/{patterns,blocks,widgets}/`), sets every package's version and its ranges on the others (`setVersion` in `tooling/build/packages.mjs`), regenerates, runs `check.mjs --font-link` (online: Inter Field pins the Inter file Google serves), `check.mjs`, its self-test, the pack smoke of each package in `tooling/build/packages.mjs` and `review.mjs all`, and only then commits and tags; on any failure it puts every file back. Never pushes | yes |

## Packaging

The root files that say what the npm packages ship and how they publish; `tooling/build/runtime.mjs`, `tooling/checks/pack-smoke.mjs` and `tooling/release/release.mjs` build, test and release them.

| Path | What it is | Edit by hand? |
|---|---|---|
| `package.json` | The workspace root, `nowind-workspace`: private, `type: module`, `workspaces` `packages/*`, Node 18 or later; no version, exports, bin or files. Each package's `package.json` is in its folder and its contract: [`packages/core/CONTEXT.md`](../../packages/core/CONTEXT.md), [`packages/components/CONTEXT.md`](../../packages/components/CONTEXT.md), [`packages/patterns/CONTEXT.md`](../../packages/patterns/CONTEXT.md), [`packages/catalogs/CONTEXT.md`](../../packages/catalogs/CONTEXT.md), [`packages/tools/CONTEXT.md`](../../packages/tools/CONTEXT.md), [`packages/a2ui/CONTEXT.md`](../../packages/a2ui/CONTEXT.md) and [`packages/nowind-ui/CONTEXT.md`](../../packages/nowind-ui/CONTEXT.md); `tooling/build/packages.mjs` names them in publish order. Every package's version is the newest release in `CHANGELOG.md`, its `repository.directory` its folder and every range on another package that version (checked); `nowind-ui`'s `repository.url` must stay `git+https://github.com/kimgranlund/nowind.git` for npm's provenance (checked), and `tooling/checks/pack-smoke.mjs` installs each packed tarball with the packages it depends on and resolves every export | yes |
| `.github/workflows/publish.yml` | Publishes every package to npm when a `v*` tag is pushed, by npm's trusted publishing (GitHub's OIDC token, set on npmjs.com for `kimgranlund/nowind` and `publish.yml`, for each package; no `NPM_TOKEN`, npm 11.5.1 or later): reads `node tooling/build/packages.mjs` and fails unless the tag equals every `packages/<dir>/package.json` version, then, for each package in that order, skips it when its version is already on npm, lists its tarball (`npm pack --dry-run` in its folder), installs it with the packages it depends on and resolves every export (`node tooling/checks/pack-smoke.mjs packages/<dir>`) and runs `npm publish --provenance --access public` there. It runs no other checks: `release.mjs` ran them before the tag existed | yes |

## Releasing

1. Review the changes since the last tag with `/code-review` in Claude Code (`node tooling/release/release.mjs X.Y.Z` without `--reviewed` prints the range), and fix what it finds.
2. `node tooling/release/release.mjs X.Y.Z --reviewed` runs every check, the pack smoke test on every package and the review gate, then commits and tags, or stops and restores the tree.
3. Push only when the owner says so: `git push origin main && git push origin vX.Y.Z`. The checks run locally; the only CI is `.github/workflows/publish.yml`, which publishes the pushed tag to npm as every package in `tooling/build/packages.mjs`, all at the tag's version (`check.mjs` holds each to the newest release in `CHANGELOG.md`). After a publish, check `npm view nowind-ui versions` and `npm view @nowind-ui/core versions` (the listing can lag the run by 10 to 25 minutes).
4. The owner's one-time steps, before the first tag that publishes the scoped packages: publish each `@nowind-ui/*` package by hand once, in `tooling/build/packages.mjs` order (`npm publish --access public` in `packages/<dir>`; a first publish from a laptop is staged, and the owner approves it on npmjs.com before it is public), then set its trusted publisher on npmjs.com (`kimgranlund/nowind`, `publish.yml`). Retiring `nowind-a2ui` (a deprecation on npm pointing at `@nowind-ui/a2ui`) stays the owner's. The A2UI package's own notes: [`packages/a2ui/CONTEXT.md`, First publish](../../packages/a2ui/CONTEXT.md#first-publish).
