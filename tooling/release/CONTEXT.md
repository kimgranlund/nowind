# tooling/release: cutting a release

`tooling/release/` holds `release.mjs`, which cuts a release locally. This folder contract also holds the root files that say what the npm packages ship and how they publish, under [Packaging](#packaging), and the steps of a release, under [Releasing](#releasing).

Contents: [Packaging](#packaging) · [Releasing](#releasing) · [Removing names](#removing-names)

| Task | Read next | Load when |
|---|---|---|
| Cut a release | [Releasing](#releasing) | The owner asks for one |
| Change what the packages ship or how they publish | [Packaging](#packaging) | Before editing `package.json` or `.github/workflows/publish.yml` |
| Find what a script here is | [`INDEX.md`](INDEX.md#scripts) | Before editing it |

## Packaging

The root files that say what the npm packages ship and how they publish; `tooling/build/runtime.mjs`, `tooling/checks/pack-smoke.mjs` and `tooling/release/release.mjs` build, test and release them.

Each file's row is in [`INDEX.md`, Packaging](INDEX.md#packaging).

## Releasing

1. Review the changes since the last tag with `/code-review` in Claude Code (`node tooling/release/release.mjs X.Y.Z` without `--reviewed` prints the range), and fix what it finds. `node tooling/release/release.mjs X.Y.Z --dry-run` shows what the release would commit, from a copy, at any time.
2. `node tooling/release/release.mjs X.Y.Z --reviewed` applies the version step (the entries in `changes/` become the version's section of `CHANGELOG.md`), builds (`npm run build`'s `tooling/build/build.mjs`), runs every check, the link check, the pack smoke test on every package and the review gate, then commits the sources (never a built file) and tags, or stops and restores the tree.
3. Push only when the owner says so: `git push origin main && git push origin vX.Y.Z`, from the owner's machine (a cloud session's proxy refuses tag pushes; the ruleset, `.github/rulesets/main.json`, lets the repository's admins push `main`). The checks run locally, and `.github/workflows/ci.yml` runs the gates on every PR; the CI is `.github/workflows/pages.yml`, which builds and deploys the site on every push to `main`, and `.github/workflows/publish.yml`, which builds from the tag and publishes the pushed tag to npm as every package in `tooling/build/packages.mjs`, all at the tag's version (`check.mjs` holds each to the newest release in `CHANGELOG.md`). After a publish, check `npm view nowind-ui versions` and `npm view @nowind-ui/core versions` (the listing can lag the run by 10 to 25 minutes).
4. The owner's one-time steps, before the first tag that publishes the scoped packages: publish each `@nowind-ui/*` package by hand once, in `tooling/build/packages.mjs` order (`npm publish --access public` in `packages/<dir>`; a first publish from a laptop is staged, and the owner approves it on npmjs.com before it is public), then set its trusted publisher on npmjs.com (`kimgranlund/nowind`, `publish.yml`). `nowind`, the command by its short name, is published (1.11.1) and needs its trusted publisher set the same way before the next tag, or that tag's publish stops at it, after the others. Retiring `nowind-a2ui` (a deprecation on npm pointing at `@nowind-ui/a2ui`) stays the owner's. The A2UI package's own notes: [`packages/a2ui/CONTEXT.md`, First publish](../../packages/a2ui/CONTEXT.md#first-publish).
5. The owner's one-time step for the site: in the repository's Settings, Pages, set the source to "GitHub Actions", so `.github/workflows/pages.yml` deploys it. Until then Pages serves the branch, whose built files (the CSS, the docs pages) are no longer committed, so the site breaks from the first push of this layout until the switch.

## Removing names

A stable name or token (README.md, Stability) is deprecated in a minor and leaves in the major its entry's `removeIn` names. Until `package.json` holds that version the checks fail a removal, and from then on they fail a deprecated name that still ships, so 2.0.0 can't be cut with anything deprecated for it. How its removals land is an open decision for the owner, to settle before 2.0.0; until then names can be deprecated, not removed.
