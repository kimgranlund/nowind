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
| `tooling/release/release.mjs` | Cuts a release locally: with `--reviewed`, dates the changelog, moves the links to the new tag (`nowind-ui@` and `nowind-a2ui@`, in `README.md`, `packages/a2ui/README.md` and the landing page), sets `package.json`'s version and `packages/a2ui/package.json`'s (and its `nowind-ui` peer), regenerates, runs `check.mjs --font-link` (online: Inter Field pins the Inter file Google serves), `check.mjs`, its self-test and `review.mjs all`, and only then commits and tags; on any failure it puts every file back. Never pushes | yes |

## Packaging

The root files that say what the npm packages ship and how they publish; `tooling/build/runtime.mjs`, `tooling/checks/pack-smoke.mjs` and `tooling/release/release.mjs` build, test and release them.

| Path | What it is | Edit by hand? |
|---|---|---|
| `package.json` | The workspace root, `nowind-workspace`: private, `type: module`, `workspaces` `packages/*`, Node 18 or later; no version, exports, bin or files. Each package's `package.json` is in its folder and its contract: [`packages/core/CONTEXT.md`](../../packages/core/CONTEXT.md), [`packages/components/CONTEXT.md`](../../packages/components/CONTEXT.md), [`packages/patterns/CONTEXT.md`](../../packages/patterns/CONTEXT.md), [`packages/catalogs/CONTEXT.md`](../../packages/catalogs/CONTEXT.md), [`packages/tools/CONTEXT.md`](../../packages/tools/CONTEXT.md), [`packages/a2ui/CONTEXT.md`](../../packages/a2ui/CONTEXT.md) and [`packages/nowind-ui/CONTEXT.md`](../../packages/nowind-ui/CONTEXT.md); `tooling/build/packages.mjs` names them in publish order. Every package's version is the newest release in `CHANGELOG.md`, its `repository.directory` its folder and every range on another package that version (checked); `nowind-ui`'s `repository.url` must stay `git+https://github.com/kimgranlund/nowind.git` for npm's provenance (checked), and `tooling/checks/pack-smoke.mjs` installs each packed tarball with the packages it depends on and resolves every export | yes |
| `.github/workflows/publish.yml` | Publishes `nowind-ui` and then `nowind-a2ui` (from `packages/a2ui/`) to npm when a `v*` tag is pushed, by npm's trusted publishing (GitHub's OIDC token, set on npmjs.com for `kimgranlund/nowind` and `publish.yml`, for each package; no `NPM_TOKEN`, npm 11.5.1 or later): checks the tag matches `package.json` and `packages/a2ui/package.json`, skips each package whose version is already on npm, lists its tarball, installs it and resolves every export (`tooling/checks/pack-smoke.mjs`, and `tooling/checks/pack-smoke.mjs a2ui`) and runs `npm publish --provenance`. It runs no other checks: `release.mjs` ran them before the tag existed | yes |

## Releasing

1. Review the changes since the last tag with `/code-review` in Claude Code (`node tooling/release/release.mjs X.Y.Z` without `--reviewed` prints the range), and fix what it finds.
2. `node tooling/release/release.mjs X.Y.Z --reviewed` runs every check, the pack smoke test on both packages and the review gate, then commits and tags, or stops and restores the tree.
3. Push only when the owner says so: `git push origin main && git push origin vX.Y.Z`. A new package's first publish from a laptop is staged: the owner approves it on npmjs.com before it is public. The checks run locally; the only CI is `.github/workflows/publish.yml`, which publishes the pushed tag to npm as `nowind-ui` and `nowind-a2ui` (both at the tag's version; `check.mjs` holds `packages/a2ui/package.json` to `package.json`'s). After the first publish, check `npm view nowind-ui versions` and `npm view nowind-a2ui versions` (the listing can lag the run by 10 to 25 minutes).
4. `nowind-a2ui`'s first publish: [`packages/a2ui/CONTEXT.md`, First publish](../../packages/a2ui/CONTEXT.md#first-publish).
