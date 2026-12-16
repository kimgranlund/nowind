# Nowind: agent guide

Nowind is a plain-CSS design system: theme tokens plus Prewind-style utility classes with Tailwind v4 names where they overlap. People link `packages/core/dist/nowind.min.css`, and `packages/core/dist/nowind.fonts.css` for the default faces. There is no build step for them; the scripts here are for maintaining Nowind.

Read `README.md` for what Nowind is and how people use it. This file says how to change it. Read the folder contract a route names before the first edit in its folder.

Three things here are called contracts, and each is written with its qualifier: a **folder contract** is a folder's `CONTEXT.md` (with the `INDEX.md` beside it and the `INSTRUCTIONS.md` and `CONTRIBUTING.md` it routes to), the routes, files and rules for working there; a **component contract** is a JSON file in `packages/components/components/` (a pattern, block or widget tree in `packages/patterns/` is built from them), what a part accepts and renders; a **manifest contract** (the geometry, size, layout, alignment, paint and behaviour contracts) is a rule set in a theme manifest (`geometryContract`, `sizeContract`, `layoutContract`, `alignmentContract`, `paintContract`, and the behaviour manifest) that the examples lint and the audits measure against. A bare "contract" means a component contract.

Contents: [Routes](#routes) · [Files at the root](#files-at-the-root) · [Rules for every task](#rules-for-every-task) · [After a change](#after-a-change) · [Keep the context current](#keep-the-context-current) · [Git](#git) · [Cloud sessions](#cloud-sessions)

## Routes

Every folder with its own routes, files and rules has a `CONTEXT.md`, its routes and rules, and an `INDEX.md` beside it, the table of what each file there is; no folder but the root has an `AGENTS.md` or `CLAUDE.md` (checked: `tooling/checks/repo.mjs` 7). Each row below names the `CONTEXT.md` to read first. When no row names the folder you are about to edit, read the `CONTEXT.md` nearest above the file, and its `INDEX.md` before you edit or add a file there; a file at the root is in [Files at the root](#files-at-the-root).

| Task | Read next | Load when |
|---|---|---|
| Use Nowind in a page or an app | [`README.md`](README.md) | You aren't changing Nowind: stop there |
| Change a token, palette, font, type role or manifest | [`packages/core/src/CONTEXT.md`](packages/core/src/CONTEXT.md), then [`packages/core/src/INSTRUCTIONS.md`](packages/core/src/INSTRUCTIONS.md) | Before the first edit in `packages/core/src/` or `packages/core/generated/theme/` |
| Name a token, class or variant | [`packages/core/src/INSTRUCTIONS.md`, Naming](packages/core/src/INSTRUCTIONS.md#naming) | Adding or renaming one |
| Add a palette or a type role, or change faces | [`packages/core/src/CONTRIBUTING.md`](packages/core/src/CONTRIBUTING.md) | Doing one |
| Change a generator or a generated file | [`tooling/build/CONTEXT.md`](tooling/build/CONTEXT.md), then [`packages/core/CONTEXT.md`](packages/core/CONTEXT.md) for core's built files | Before the first edit in `tooling/build/` or a file a script writes |
| Change a check, the review or the studio eval | [`tooling/checks/CONTEXT.md`](tooling/checks/CONTEXT.md) | Before the first edit in `tooling/checks/` or `evals/`, or when a check fails |
| Change the purge, the lint or the build plugins | [`packages/tools/CONTEXT.md`](packages/tools/CONTEXT.md) | Before the first edit in `packages/tools/` |
| Change the mount table, or move a folder the site serves | [`apps/CONTEXT.md`](apps/CONTEXT.md) | Before the first edit of `apps/mounts.mjs` |
| Change the docs builder | [`apps/docs/CONTEXT.md`, Builder](apps/docs/CONTEXT.md#builder) | Before the first edit in `apps/docs/build/` |
| Change a playground demo, the dev server or the gateway | [`apps/playground/CONTEXT.md`](apps/playground/CONTEXT.md) | Before the first edit in `apps/playground/` |
| Change the `nowind-ui` package | [`packages/nowind-ui/CONTEXT.md`](packages/nowind-ui/CONTEXT.md) | Before the first edit in `packages/nowind-ui/` |
| Change what the packages ship or how they publish | [`tooling/release/CONTEXT.md`, Packaging](tooling/release/CONTEXT.md#packaging) | Before editing `package.json`, `.github/workflows/publish.yml` or `.github/workflows/pages.yml` |
| Add or change a component, pattern, block or widget | [`packages/components/CONTEXT.md`](packages/components/CONTEXT.md) or [`packages/patterns/CONTEXT.md`](packages/patterns/CONTEXT.md), then [`packages/components/CONTRIBUTING.md`](packages/components/CONTRIBUTING.md), whose [Adding a component](packages/components/CONTRIBUTING.md#adding-a-component) lists every file a new one touches | Before the first edit in `packages/components/` or `packages/patterns/` |
| Change the A2UI catalogs | [`packages/catalogs/CONTEXT.md`](packages/catalogs/CONTEXT.md) | Before the first edit in `packages/catalogs/` |
| Write an example, a page or the site's chrome | [`apps/docs/CONTEXT.md`](apps/docs/CONTEXT.md), then [`apps/docs/INSTRUCTIONS.md`](apps/docs/INSTRUCTIONS.md) | Before the first edit in `apps/docs/`, a component contract's classes or an `apps/docs/build/*_docs.mjs` snippet |
| Add a docs page or a playground project | [`apps/docs/CONTRIBUTING.md`](apps/docs/CONTRIBUTING.md) | Doing one |
| Change the A2UI runtime | [`packages/a2ui/CONTEXT.md`](packages/a2ui/CONTEXT.md) | Before the first edit in `packages/a2ui/` |
| Cut a release | [`tooling/release/CONTEXT.md`, Releasing](tooling/release/CONTEXT.md#releasing) | The owner asks for one |

## Files at the root

Files no folder contract holds, and folders with no contract.

| Path | What it is | Edit by hand? |
|---|---|---|
| `AGENTS.md`, `CLAUDE.md` | Entry files: how to change Nowind (`CLAUDE.md` imports this file) | yes, in the same change as what they describe |
| `README.md` | How people use Nowind | yes, in the same change as what it describes |
| `CHANGELOG.md` | Releases; `## Unreleased` collects changes until a release dates it | yes, with every change people would notice |
| `package-lock.json` | The workspace's lockfile, so `npm ci` installs (the start check under [Cloud sessions](#cloud-sessions)). Nowind has no outside dependencies, so it holds the workspace links and each package's version and its ranges on the others, which match its `package.json` (checked: `tooling/checks/repo.mjs`). A release sets them with `setVersion` (`tooling/build/packages.mjs`) | only through `npm install --package-lock-only` |
| `LICENSE` | MIT | yes |
| `llms.txt` | The repository's pointer for agents using Nowind: the pinned CDN `llms.txt` and `agents.json` of the current release, which `tooling/build/agents.mjs` writes into every package; served at the site's root (`apps/mounts.mjs`), and `tooling/release/release.mjs` moves its links with each release | yes |
| `.claude/settings.json` | Claude Code's shared permissions: the build and check commands it may run, and a deny of `Edit` on every built file, one `Edit(./{pattern})` per `OUTPUTS` pattern (a folder as `**`), plus the colour library (checked: `tooling/checks/repo.mjs`) | yes, with `OUTPUTS` |
| `.claude/launch.json` | Claude Code's launch configuration for the dev server | yes |
| `.gitignore` | What git ignores: installs, local settings, the `.sdlc` and `review` folders, and every `OUTPUTS` pattern (checked). `sourceFiles` in `tooling/build/build.mjs` reads it, so a source is what a clean checkout has | yes |
| `index.html`, `apps/docs/index.html` | The root redirects to site/, the URL `apps/docs/index.html` is served at (`apps/mounts.mjs`); it is the GitHub Pages landing page | yes, except between the `<!--nowind:top-->` and `<!--nowind:bottom-->` markers |
| `evals/` | The design studio's eval and its test set: their rows are in [`tooling/checks/INDEX.md`, Evals](tooling/checks/INDEX.md#evals), reached from [`tooling/checks/CONTEXT.md`](tooling/checks/CONTEXT.md#evals) | yes |

## Rules for every task

Each names its check, or says it is judgement. A folder's own rules are in its `INSTRUCTIONS.md`.

- **No comments in the CSS.** Notes, reasons and formulas go in the manifests. (checked) Check: `packages/core/test/check.mjs` 1.
- **Every theme value uses a token.** Utilities read tokens; tokens read other tokens or a palette. Colours are checked: no rule in the reset, the defaults, the utilities or the packs sets a colour that reads no token (a mask and the `debug` class aside). Lengths are judgement, since hairlines and Tailwind's fixed pixel steps (`-px`, `border-2`, `blur-sm`) are pixels by name. Check: `packages/core/test/check.mjs` 2c.
- **The token interface holds.** Each token manifest (the colour, geometry and type-role manifests, the typography, space, shadow and motion manifests through their scripts, and the defaults manifest through `tooling/build/utilities.mjs`) carries an `interface` block: `inputs` (tokens people set), `public` (tokens people read) as names or patterns, every other token internal. A new input or public token goes into `packages/core/src/theme/tokens.lock.json` with `node tooling/checks/check.mjs --lock-tokens`; one in the lock leaves (from the CSS or from the marks) only through a deprecation entry there, and stays declared until its `removeIn` release. A mark that matches no token fails. (checked) Check: `packages/core/test/check.mjs` 4b.
- **Colours are `light-dark()`.** Never add a separate dark theme or a `dark:` variant. Check: `check.mjs`, `dark:*` omitted.
- **No `color-mix()`.** Use the alpha steps (`--{palette}-a{1..12}`) for transparency. (checked) Check: `packages/core/test/check.mjs` 2.
- **Layers.** Every Nowind rule sits in a sublayer under one `nowind` layer (`nowind.reset, nowind.defaults, nowind.styles, nowind.recipes, nowind.utilities`, and the utilities' own sublayers), every layer file opens with the full order, and no Nowind CSS declares a bare `reset`, `defaults`, `styles`, `recipes` or `utilities` layer, so an app's own layers never merge with Nowind's. Authors' own CSS goes in `@layer nowind.styles` or stays unlayered. Which file holds which layer, the sublayers and which rule goes in which: [`packages/core/CONTEXT.md`, Layers](packages/core/CONTEXT.md#layers). Check: `tooling/checks/repo.mjs` 0b, `packages/core/test/check.mjs` 2b.
- **Contrast is out of scope.** Don't add contrast checks. Judgement.
- **Logical sides.** Examples and the site say start and end, not left and right: `ps-`, `pe-`, `ms-`, `me-`, `start-`, `end-`, `text-start`, `text-end`, `border-s`, `border-e`, `rounded-s-*`, `rounded-e-*`. The physical classes exist for authors who need them; the examples lint rejects them. (checked) Check: the examples lint (`tooling/checks/apps.mjs` 6).

## After a change

`npm run build` is the one build: it runs every generator in order and assembles each package's dist and the docs site. No built file is committed, so a fresh checkout has none until it runs. For a partial run, run the scripts in the order [`tooling/build/CONTEXT.md`, After a change](tooling/build/CONTEXT.md#after-a-change) gives, as far down as the change reaches; what each check covers is in [`tooling/checks/CONTEXT.md`](tooling/checks/CONTEXT.md#checks-and-audits). `npm test` runs `node tooling/checks/check.mjs` and its self-test, every check suite; `npm test -w <package>` runs one package's own suite and its breaks (`packages/<dir>/test/check.mjs`). Land a lane after `npm run build`, `node tooling/checks/check.mjs` and `node tooling/checks/check.mjs --self-test --force --since main`.

## Keep the context current

Every change updates, in the same commit, what describes it:

- **Manifests.** A hand-written manifest changes with its CSS. A generated one (`packages/core/generated/nowind.manifest.json`, `packages/catalogs/dist/components.manifest.json`, the typography, space, shadow, motion and materials manifests) changes through its script's text, never by hand.
- **Entry files.** `AGENTS.md`, or the folder's `INDEX.md` (a file's row) or `CONTEXT.md` (a route or rule), when a file, script, rule or naming pattern changes; `README.md` when how people use Nowind changes.
- **Docs.** The docs page that covers it (most read the manifests, so they follow by themselves) and `CHANGELOG.md` under `## Unreleased`.
- **Checks.** A new rule gets a check in the suite of the package whose files it reads (`packages/<dir>/test/check.mjs`), or in `tooling/checks/repo.mjs` when it spans packages, or in `tooling/checks/apps.mjs` for the docs and the playground, or in the examples lint, and a self-test break beside it, in that suite's `BREAKS`, that proves the check fires.

`node tooling/checks/check.mjs` fails when neither this file nor a folder contract of the file's folder names a repo file, or names a path that doesn't exist or that a clean checkout lacks (an ignored file).

## Git

The repository is `github.com/kimgranlund/nowind`, branch `main`. Built files (every package's dist folder, the generated CSS and manifests, the built docs pages and `search.json`: `OUTPUTS` in `tooling/build/build.mjs`) are ignored and never committed. Commit sources only, after `npm run build` and `node tooling/checks/check.mjs` pass.

## Cloud sessions

A Claude Code cloud session (`CLAUDE_CODE_REMOTE=true`) starts from a fresh clone, with nothing from `~/.claude` loaded.

- **Start check:** `npm ci && npm run build && node tooling/checks/check.mjs`. Report the last line of each. If one fails, report it and stop before editing.
- **Push rule:** work on a branch, commit and push as you go, and open a PR when the gates in [After a change](#after-a-change) pass. Never push `main`, never tag, never `npm publish`, never `--no-verify`. Releases and tags are cut locally by the owner ([`tooling/release/CONTEXT.md`](tooling/release/CONTEXT.md#releasing)).
- **Local only:** the `.sdlc` folder (tickets, notes, lanes) and the `review` folder (review output) are ignored, never committed, and are absent here. Don't create them; ask the owner for anything they hold.
- **Browser:** `tooling/checks/review.mjs` and `tooling/checks/stats.mjs` drive a browser. If one can't start a browser, report it as NOT RUN, never as a pass.
