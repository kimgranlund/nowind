# Nowind: agent guide

Nowind is a plain-CSS design system: theme tokens plus Prewind-style utility classes with Tailwind v4 names where they overlap. People link `packages/core/dist/nowind.min.css`, and `packages/core/dist/nowind.fonts.css` for the default faces. There is no build step for them; the scripts here are for maintaining Nowind.

Read `README.md` for what Nowind is and how people use it. This file says how to change it. Read the folder contract a route names before the first edit in its folder.

Three things here are called contracts, and each is written with its qualifier: a **folder contract** is a folder's `CONTEXT.md` (with the `INDEX.md` beside it and the `INSTRUCTIONS.md` and `CONTRIBUTING.md` it routes to), the routes, files and rules for working there; a **component contract** is a JSON file in `packages/components/components/` (a pattern, block or widget tree in `packages/patterns/` is built from them), what a part accepts and renders; a **manifest contract** (the geometry, size, layout, alignment, paint and behaviour contracts) is a rule set in a theme manifest (`geometryContract`, `sizeContract`, `layoutContract`, `alignmentContract`, `paintContract`, and the behaviour manifest) that the examples lint and the audits measure against. A bare "contract" means a component contract.

Contents: [Routes](#routes) · [Files at the root](#files-at-the-root) · [Rules for every task](#rules-for-every-task) · [After a change](#after-a-change) · [Lanes and merging](#lanes-and-merging) · [Keep the context current](#keep-the-context-current) · [Git](#git) · [Cloud sessions](#cloud-sessions)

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
| Change the purge, the lint, the lookup, the `nowind` command or the build plugins | [`packages/tools/CONTEXT.md`](packages/tools/CONTEXT.md) | Before the first edit in `packages/tools/` |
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
| Change the lanes, the CI or the merge rules | [Lanes and merging](#lanes-and-merging), then [`tooling/checks/CONTEXT.md`](tooling/checks/CONTEXT.md) for `tooling/checks/lane.mjs` | Before editing `.github/workflows/ci.yml`, `.github/workflows/lane.yml`, `.github/rulesets/main.json`, `.github/pull_request_template.md`, `.claude/agents/reviewer.md` or `.codex/agents/reviewer.toml` |
| Cut a release | [`tooling/release/CONTEXT.md`, Releasing](tooling/release/CONTEXT.md#releasing) | The owner asks for one |

## Files at the root

Files no folder contract holds, and folders with no contract.

| Path | What it is | Edit by hand? |
|---|---|---|
| `AGENTS.md`, `CLAUDE.md` | Entry files: how to change Nowind (`CLAUDE.md` imports this file) | yes, in the same change as what they describe |
| `README.md` | How people use Nowind | yes, in the same change as what it describes |
| `INSTRUCTIONS.md` | The owner's standing rules for Claude Code sessions (threads, lanes, merging, models, what needs the owner), copied verbatim from the Claude project's instructions; read it after this file | yes, when the owner changes the project's instructions |
| `CHANGELOG.md` | Releases, newest first; a release writes its section from `changes/` | only to correct a released entry |
| `changes/` | The next release's changelog entries, one file per PR, so PRs don't conflict on `CHANGELOG.md`: `changes/README.md` says how to write one, and `tooling/release/changes.mjs` folds them in at a release (checked: `tooling/checks/repo.mjs`) | yes, a new file with every change people would notice |
| `package-lock.json` | The workspace's lockfile, so `npm ci` installs (the start check under [Cloud sessions](#cloud-sessions)). The packages have no outside dependencies and the workspace has one, TypeScript (`typescript` in the root `package.json`, an exact version, only for the type check), so it holds TypeScript, the workspace links and each package's version and its ranges on the others, which match its `package.json` (checked: `tooling/checks/repo.mjs`). A release sets them with `setVersion` (`tooling/build/packages.mjs`) | only through `npm install --package-lock-only` |
| `tsconfig.json` | What the type check (`tooling/checks/types.mjs`) and an editor read: every script in each package's `src` folder and in `packages/components/lib/`, on TypeScript's loose setting. A script with a `.d.mts` beside it is listed in `files`, or TypeScript leaves it out (checked) | yes |
| `LICENSE` | MIT | yes |
| `llms.txt` | The repository's pointer for agents using Nowind: the pinned CDN `llms.txt` and `agents.json` of the current release, which `tooling/build/agents.mjs` writes into every package; served at the site's root (`apps/mounts.mjs`), and `tooling/release/release.mjs` moves its links with each release | yes |
| `.claude/settings.json` | Claude Code's shared permissions: the build and check commands it may run, and a deny of `Edit` on every built file, one `Edit(./{pattern})` per `OUTPUTS` pattern (a folder as `**`), plus the colour library (checked: `tooling/checks/repo.mjs`) | yes, with `OUTPUTS` |
| `.claude/launch.json` | Claude Code's launch configuration for the dev server | yes |
| `.claude/agents/reviewer.md` | The reviewer agent: the one independent review of a standard or deep PR, on Fable at high effort, read-only, reading the result of GitHub's `gates` instead of running the gates again, answering `Verdict: pass` or `Verdict: fail` ([Lanes and merging](#lanes-and-merging)) | yes, with `.codex/agents/reviewer.toml`, in a deep PR |
| `.codex/config.toml` | Codex's settings for this repository: which of the shell's environment a command gets, and the variable that turns on Claude Code's agent teams | yes, in a deep PR |
| `.codex/agents/reviewer.toml` | The reviewer agent for Codex: the description and instructions of `.claude/agents/reviewer.md`, word for word (checked: `tooling/checks/repo.mjs`) | yes, with `.claude/agents/reviewer.md`, in a deep PR |
| `.github/workflows/ci.yml` | The required check `gates`: on every PR, `npm ci` and the three gates: `npm run build`, `node tooling/checks/check.mjs` and its self-test, `--force --since origin/main`; the only run of the whole self-test before a merge ([After a change](#after-a-change)) | yes, in a deep PR |
| `.github/workflows/lane.yml` | The required status `lane`: on every PR event (an edit, a label, a push), from `main`'s copy (`pull_request_target`, so a PR can't loosen its own gate; checked), reads the PR's live body, labels and files (a renamed file's old path too) and runs `tooling/checks/lane.mjs` on them, then posts its answer on the PR's head: pending while the PR waits (its review, `hold`, a draft), failure when it has something to fix. The run fails on something to fix, when it decides nothing or when a read or a post fails. Its job isn't named `lane`, its first step posts pending, no other workflow may write a status, and the file is the one that was reviewed: a change to it sets `LANE_WORKFLOW` in `tooling/checks/repo.mjs` (checked) | yes, in a deep PR |
| `.github/workflows/studio-server.yml` | Deploys the design studio's public server (`apps/playground/server/`) to Cloudflare, only when the owner starts it and only from `main`, whose environment `cloudflare` holds its three secrets and the pass in the owner's own link ([`apps/playground/CONTEXT.md`, The public server](apps/playground/CONTEXT.md#the-public-server)) | yes, in a deep PR |
| `.github/rulesets/main.json` | The ruleset for `main`: a PR to change it, squash merges, `gates` and `lane` required, no force push or deletion, the repository's admins bypass it (the owner's release push). GitHub applies it only once the owner imports it (Settings, Rules, Rulesets, New ruleset, Import; Enforcement status Active; Create); `tooling/checks/repo.mjs` holds every check it requires to a workflow job or a status a workflow posts, and the job that runs the three gates to being required | yes, then the owner imports it again |
| `.github/pull_request_template.md` | Every PR's body: the `Lane:` and `Review:` lines `tooling/checks/lane.mjs` reads, the results of the checks run before the PR and follow-ups | yes |
| `.gitignore` | What git ignores: installs, local settings, the `.sdlc`, `review` and `.worktrees` folders, every `OUTPUTS` pattern (checked), and what the public server's bundle step writes. `sourceFiles` in `tooling/build/build.mjs` reads it, so a source is what a clean checkout has | yes |
| `index.html`, `apps/docs/index.html` | In local development the root redirects to the hand page at site/ (`apps/mounts.mjs`). GitHub Pages serves the product from `apps/docs/build/home.html` at the root and redirects site/ there, keeping the query and fragment | yes, except between the `<!--nowind:top-->` and `<!--nowind:bottom-->` markers |
| `evals/` | The design studio's eval and its test set: their rows are in [`tooling/checks/INDEX.md`, Evals](tooling/checks/INDEX.md#evals), reached from [`tooling/checks/CONTEXT.md`](tooling/checks/CONTEXT.md#evals) | yes |

## Rules for every task

Each names its check, or says it is judgement. A folder's own rules are in its `INSTRUCTIONS.md`.

- **No comments in the CSS.** Notes, reasons and formulas go in the manifests. (checked) Check: `packages/core/test/check.mjs` 1.
- **Every theme value uses a token.** Utilities read tokens; tokens read other tokens or a palette. Colours are checked: no rule in the reset, the defaults, the utilities or the packs sets a colour that reads no token (a mask and the `debug` class aside). Lengths are judgement, since hairlines and Tailwind's fixed pixel steps (`-px`, `border-2`, `blur-sm`) are pixels by name. Check: `packages/core/test/check.mjs` 2c.
- **The token interface holds.** Each token manifest (the colour, geometry and type-role manifests, the typography, space, shadow and motion manifests through their scripts, and the defaults manifest through `tooling/build/utilities.mjs`) carries an `interface` block: `inputs` (tokens people set), `public` (tokens people read) as names or patterns, every other token internal. A new input or public token goes into `packages/core/src/theme/tokens.lock.json` with `node tooling/checks/check.mjs --lock-tokens`; one in the lock leaves (from the CSS or from the marks) only through a deprecation entry there, and stays declared until the major release `removeIn` names. A mark that matches no token fails. (checked) Check: `packages/core/test/check.mjs` 4b.
- **Stable names hold.** The owner's decision for 1.0.0: breaking means names, not looks. No class, variant, attribute, export, shipped file or command of `nowind-ui`, `@nowind-ui/core` and `@nowind-ui/tools` leaves or is renamed outside a major release; it is deprecated first (`{kind, name, since, use, removeIn}` in `packages/core/src/names.lock.json`) and ships until the major release `removeIn` names. The functions and flags of the tools hold too, by review. A new name goes into the lock with `node tooling/checks/check.mjs --lock-names`. A changed look needs a changelog line. `@nowind-ui/a2ui`, `catalogs`, `components` and `patterns` are experimental and may break in a minor release ([README, Stability](README.md#stability)). (checked) Check: `tooling/checks/repo.mjs` 0a (`tooling/checks/names.mjs`).
- **Every radius says its curve.** A rule that sets a `border-radius` sets `corner-shape: var(--corner-shape)` beside it, a pill or a circle `round`, an inherited radius `inherit` (`corner-shape` doesn't inherit by itself); nothing sets it on every element, so an author's own circle on a plain element stays round (on one a default rounds, such as a button, it adds `corner-shape: round`). What a person presses, sets or reads as a name takes `--font-control`. (checked) Check: `packages/core/test/check.mjs` 2d.
- **Colours are `light-dark()`.** Never add a separate dark theme or a `dark:` variant. Check: `check.mjs`, `dark:*` omitted.
- **`color-mix()` only in the palette steps.** `tooling/build/palettes.mjs` mixes each palette from its seed; nothing else writes one. Use the alpha steps (`--{palette}-a{1..12}`) for transparency. (checked) Check: `packages/core/test/check.mjs` 2.
- **Layers.** Every Nowind rule sits in a sublayer under one `nowind` layer (`nowind.theme, nowind.packs, nowind.reset, nowind.defaults, nowind.styles, nowind.recipes, nowind.utilities`, and the utilities' own sublayers), every layer file opens with the full order, and no Nowind CSS declares a bare `theme`, `packs`, `reset`, `defaults`, `styles`, `recipes` or `utilities` layer, so an app's own layers never merge with Nowind's. Authors' own CSS goes in `@layer nowind.styles` or stays unlayered. Which file holds which layer, the sublayers and which rule goes in which: [`packages/core/CONTEXT.md`, Layers](packages/core/CONTEXT.md#layers). Check: `tooling/checks/repo.mjs` 0b, `packages/core/test/check.mjs` 2b.
- **Contrast is out of scope.** Don't add contrast checks. Judgement.
- **The shipped scripts hold their types.** TypeScript reads every script in each package's `src` folder and in `packages/components/lib/` as plain JavaScript, so a name that doesn't exist, an argument against a written type or a wrong type fails. A type it can't work out is written in JSDoc, from the `.d.ts` beside the file where there is one; `@ts-ignore` and its kind are refused, in the type files too. Nothing is compiled, and nothing extra ships. (checked) Check: `tooling/checks/types.mjs`, which `tooling/checks/repo.mjs` runs.
- **Logical sides.** Examples and the site say start and end, not left and right: `ps-`, `pe-`, `ms-`, `me-`, `start-`, `end-`, `text-start`, `text-end`, `border-s`, `border-e`, `rounded-s-*`, `rounded-e-*`. The physical classes exist for authors who need them; the examples lint rejects them. (checked) Check: the examples lint (`tooling/checks/apps.mjs` 6).

## After a change

`npm run build` is the one build: it runs every generator in order and assembles each package's dist and the docs site. No built file is committed, so a fresh checkout has none until it runs. For a partial run, run the scripts in the order [`tooling/build/CONTEXT.md`, After a change](tooling/build/CONTEXT.md#after-a-change) gives, as far down as the change reaches; what each check covers is in [`tooling/checks/CONTEXT.md`](tooling/checks/CONTEXT.md#checks-and-audits). `npm test` runs `node tooling/checks/check.mjs` and its self-test, every check suite; `npm test -w <package>` runs one package's own suite and its breaks (`packages/<dir>/test/check.mjs`).

Before a PR, run these on your machine, on the final commit:

1. `npm run build` and `node tooling/checks/check.mjs`.
2. `npm test -w <package>` for each package whose files changed. For the suites in `tooling/checks/`, each break you added or changed instead (`node tooling/checks/repo.mjs --self-test-break <index>`; `--list-breaks` prints the indexes).
3. `node tooling/checks/review.mjs all`, only when the change can alter how something looks: the theme, a component, a pattern, an example, a page or the site's chrome.

The whole self-test isn't one of them: GitHub runs it as part of `gates` on every PR, and nothing merges without it. When `gates` fails there, fix it and push, as for any other failure. A release still runs everything on the owner's machine (`tooling/release/release.mjs`).

## Lanes and merging

Every PR names its lane in its body, a line `Lane: quick`, `Lane: standard` or `Lane: deep`, and its review in a line `Review: ...` (`.github/pull_request_template.md`). Take the smallest lane that fits.

| Lane | What | Plan and review | Merges |
|---|---|---|---|
| quick | A doc line, a copy fix, a one-file fix outside the paths with a smallest lane (below): at most 4 files with its entry in `changes/` and the contracts | None; `Review: none` | On green |
| standard | One component, pattern, script or check, behind contracts that stay as they are | A three-line plan in the thread; one review by the `reviewer` agent | On green, once `Review: pass` |
| deep | A token, a manifest contract, the layers, the build's order, the A2UI runtime's kernel or format, a public name, a breaking change, an open decision | A written plan; one review by the `reviewer` agent | On green, once `Review: pass` |

- **The review.** For a standard or deep PR, once the PR is open and its check `gates` passes, run the `reviewer` agent (`.claude/agents/reviewer.md`, Fable) on the branch. A review before that is lost when `gates` fails, since the fix is a new commit. The reviewer doesn't run the gates again: it reads `gates` from GitHub and tests the change itself. A PR that touches `.github/workflows/ci.yml` ran its own copy of that job, so there the reviewer runs them. On `Verdict: pass`, set the body's line to `Review: pass (fable) <sha>`, the head commit it reviewed (7 or more hex digits), with nothing else on it and the model as one word (`fable`, `claude-opus-5-5`); `lane` counts a review only for the PR's current head. On a fail, fix what it found and run it once more; a second fail stops the PR, and the thread asks the owner. When Fable's limit is reached, the thread asks the owner too: wait for it, or run that one review on another model, never the one that built the change, which the `Review:` line then names. The line takes a Claude model's name only, so a review run in Codex doesn't count for it.
- **The smallest lane a path takes.** `lane` refuses a smaller one (`LANE_FLOORS` in `tooling/checks/lane.mjs`, checked).
  - Deep: `.github/`, `.claude/`, `.codex/`, any `package.json`, `package-lock.json`, `tooling/release/`, `tooling/checks/lane.mjs`, the CSS and JSON in `packages/core/src/theme/` (the token lock with them) and `packages/core/generated/theme/`, `packages/core/src/theme.css`, the name lock (`packages/core/src/names.lock.json`), and the A2UI kernel (`packages/a2ui/src/kernel.js`, `packages/a2ui/src/kernel.d.ts`).
  - Standard: the rest of `packages/a2ui/src/`, the component contracts, the pattern, block and widget trees, the contract schemas, `packages/core/src/fonts.css`, `packages/core/src/lens.js`, `packages/core/examples/`, `packages/components/lib/`, `packages/tools/src/`, any other script or type file in a package's `src` folder, the scripts in `tooling/build/` and `apps/docs/build/templates.mjs`, and the checks (the scripts in `tooling/checks/`, each package's own suite, and the type check's `tsconfig.json` and `tooling/checks/ambient.d.ts`). One of these that changes a token, the layers, the build's order or a public name is still deep: the reviewer checks that the lane fits.
- **The owner approves no PR.** The owner's decision: no PR waits for the owner's approval or merge. The review and the checks decide, and the `hold` label is how the owner stops one. An open decision is asked and settled before its PR; releases, tags and the repository's settings stay the owner's.
- **Merging.** Once the PR is open, the thread turns on GitHub's auto-merge (squash). GitHub merges when the required checks `gates` (`.github/workflows/ci.yml`) and `lane` (`.github/workflows/lane.yml`, which runs `tooling/checks/lane.mjs` on the PR as it is now) pass. A `lane` that is pending is waiting, and one that failed names what to fix. One that stays at "reading the PR" lost its last post: edit the body to run it again. The `hold` label stops a merge, and a draft never merges. On a PR whose `lane` already passed, `hold` or an edit to the body counts only once the workflow has posted, usually within half a minute, and not at all while its run can't start or post: to stop such a PR for certain, turn its auto-merge off (the owner's decision, 2026-12-30). A thread merges only through auto-merge, never directly: the ruleset lets admins bypass it, and a thread acts with the owner's account. A push after `Review: pass` needs the review again, since the review names the commit it read (checked).
- **One at a time.** Two PRs never change the same files. PRs that share no file run side by side, since each writes its changelog entry in a file of its own. A PR that conflicts with `main` merges `main` in, runs the checks of [After a change](#after-a-change) again and pushes.

## Keep the context current

Every change updates, in the same commit, what describes it:

- **Manifests.** A hand-written manifest changes with its CSS. A generated one (`packages/core/generated/nowind.manifest.json`, `packages/catalogs/dist/components.manifest.json`, the typography, space, shadow, motion and materials manifests) changes through its script's text, never by hand.
- **Entry files.** `AGENTS.md`, or the folder's `INDEX.md` (a file's row) or `CONTEXT.md` (a route or rule), when a file, script, rule or naming pattern changes; `README.md` when how people use Nowind changes.
- **Docs.** The docs page that covers it (most read the manifests, so they follow by themselves) and the changelog entry, a new file in `changes/`.
- **Checks.** A new rule gets a check in the suite of the package whose files it reads (`packages/<dir>/test/check.mjs`), or in `tooling/checks/repo.mjs` when it spans packages, or in `tooling/checks/apps.mjs` for the docs and the playground, or in the examples lint. A self-test break beside it, in that suite's `BREAKS`, proves the check fires. What a function or a command does gets a named unit test (`packages/a2ui/test/a2ui.test.mjs`, `packages/tools/test/tools.test.mjs`, `tooling/checks/markdown.test.mjs`, `tooling/checks/gateway.test.mjs`, `tooling/checks/studio-server.test.mjs`), which its suite runs through `unitErrors`; it takes a break where the test could pass by reading the wrong thing.

`node tooling/checks/check.mjs` fails when neither this file nor a folder contract of the file's folder names a repo file, or names a path that doesn't exist or that a clean checkout lacks (an ignored file).

## Git

The repository is `github.com/kimgranlund/nowind`, branch `main`. Built files (every package's dist folder, the generated CSS and manifests, the built docs pages and `search.json`: `OUTPUTS` in `tooling/build/build.mjs`) are ignored and never committed. Commit sources only, after `npm run build` and `node tooling/checks/check.mjs` pass.

Worktrees live inside the main checkout, in `.worktrees/<name>/` on the branch `claude/<name>`. The folder is ignored, so the build and the checks of the main checkout never read it. Never run `git clean` with `-x` or `-ff` there: it deletes what the folder holds.

## Cloud sessions

A Claude Code cloud session (`CLAUDE_CODE_REMOTE=true`) starts from a fresh clone, with nothing from `~/.claude` loaded.

- **Start check:** `npm ci && npm run build && node tooling/checks/check.mjs`. Report the last line of each. If one fails, report it and stop before editing.
- **Push rule:** work on a branch, commit and push as you go, and open a PR when the checks in [After a change](#after-a-change) pass, then follow [Lanes and merging](#lanes-and-merging). Never push `main`, never tag, never `npm publish`, never `--no-verify`. Releases and tags are cut locally by the owner ([`tooling/release/CONTEXT.md`](tooling/release/CONTEXT.md#releasing)).
- **Proxy limits:** a cloud session's GitHub proxy refuses tag pushes and the repository's settings (auto-merge, rulesets, Pages). Say which step needs the owner instead of working around it.
- **Local only:** the `.sdlc` folder (tickets, notes, lanes) and the `review` folder (review output) are ignored, never committed, and are absent here. Don't create them; ask the owner for anything they hold.
- **Browser:** `tooling/checks/review.mjs` and `tooling/checks/stats.mjs` drive a browser. Staging Pages and checking the staged share card with `tooling/checks/links.mjs --staged` also use one. The regular check uses a test renderer. If one can't start a browser, report it as NOT RUN, never as a pass.
