# Nowind: agent guide

Nowind is a plain-CSS design system: theme tokens plus Prewind-style utility classes with Tailwind v4 names where they overlap. People link `dist/nowind.min.css`, and `dist/nowind.fonts.css` for the default faces. There is no build step for them; the scripts here are for maintaining Nowind.

Read `README.md` for what Nowind is and how people use it. This file says how to change it. Read the contract a route names before the first edit in its folder.

Contents: [Routes](#routes) · [Files at the root](#files-at-the-root) · [Rules for every task](#rules-for-every-task) · [After a change](#after-a-change) · [Keep the context current](#keep-the-context-current) · [Releasing](#releasing) · [Git](#git)

## Routes

| Task | Read next | Load when |
|---|---|---|
| Use Nowind in a page or an app | [`README.md`](README.md) | You aren't changing Nowind: stop there |
| Change a token, palette, font, type role or manifest | [`src/CONTEXT.md`](src/CONTEXT.md), then [`src/INSTRUCTIONS.md`](src/INSTRUCTIONS.md) | Before the first edit in `src/` or `generated/theme/` |
| Name a token, class or variant | [`src/INSTRUCTIONS.md`, Naming](src/INSTRUCTIONS.md#naming) | Adding or renaming one |
| Add a palette or a type role, or change faces | [`src/CONTRIBUTING.md`](src/CONTRIBUTING.md) | Doing one |
| Change a script, a check, a tool or a generated file | [`scripts/CONTEXT.md`](scripts/CONTEXT.md) | Before the first edit in `scripts/`, `generated/` or `dist/`, or when a check fails |
| Change what the packages ship or how they publish | [`scripts/CONTEXT.md`, Packaging](scripts/CONTEXT.md#packaging) | Before editing `package.json` or `.github/workflows/publish.yml` |
| Change a contract or the A2UI catalog | [`contracts/CONTEXT.md`](contracts/CONTEXT.md), then [`contracts/CONTRIBUTING.md`](contracts/CONTRIBUTING.md) | Before the first edit in `contracts/` |
| Write an example, a page or the site's chrome | [`site/CONTEXT.md`](site/CONTEXT.md), then [`site/INSTRUCTIONS.md`](site/INSTRUCTIONS.md) | Before the first edit in `site/`, a contract's classes or a `scripts/*_docs.py` snippet |
| Add a docs page or a playground project | [`site/CONTRIBUTING.md`](site/CONTRIBUTING.md) | Doing one |
| Change the `nowind-a2ui` package | [`a2ui/AGENTS.md`](a2ui/AGENTS.md), its own entry | Before the first edit in `a2ui/` |
| Cut a release | [Releasing](#releasing) | The owner asks for one |

## Files at the root

Files no folder contract holds, and folders with no contract.

| Path | What it is | Edit by hand? |
|---|---|---|
| `AGENTS.md`, `CLAUDE.md` | Entry files: how to change Nowind (`CLAUDE.md` imports this file) | yes, in the same change as what they describe |
| `README.md` | How people use Nowind | yes, in the same change as what it describes |
| `CHANGELOG.md` | Releases; `## Unreleased` collects changes until a release dates it | yes, with every change people would notice |
| `LICENSE` | MIT | yes |
| `index.html`, `site/index.html` | The root redirects to `site/`; `site/index.html` is the GitHub Pages landing page | yes, except between the `<!--nowind:top-->` and `<!--nowind:bottom-->` markers |
| `examples/brand.css` | A brand override that sets inputs only (crimson as the brand, fonts, corners, a button default), exported from `package.json` as `./brand.example.css`; `check.mjs` fails a token it sets that isn't an input | yes |
| `evals/studio/prompts.json` | The studio eval's test set: 34 prompts, each with an id, a kind and `holdout` on about every third, which is never fixed against (a holdout that was fixed against loses the mark, `retired` says when, and a fresh one takes its place); the widths to draw at | yes |
| `generated/`, `dist/` | Written by the scripts, never by hand: their rows are in [`scripts/CONTEXT.md`](scripts/CONTEXT.md#what-the-scripts-write) | no |
| `generated/theme/` | The generated theme and the copied colour library: their rows are in [`src/CONTEXT.md`](src/CONTEXT.md) | no |

## Rules for every task

Each names its check, or says it is judgement. A folder's own rules are in its `INSTRUCTIONS.md`.

- **No comments in the CSS.** Notes, reasons and formulas go in the manifests. (checked) Check: `check.mjs` 1.
- **Every theme value uses a token.** Utilities read tokens; tokens read other tokens or a palette. Judgement: no check.
- **The token interface holds.** Each token manifest (the colour, geometry and type-role manifests, the typography, space, shadow and motion manifests through their scripts, and the defaults manifest through `scripts/utilities.mjs`) carries an `interface` block: `inputs` (tokens people set), `public` (tokens people read) as names or patterns, every other token internal. A new input or public token goes into `src/theme/tokens.lock.json` with `node scripts/check.mjs --lock-tokens`; one in the lock leaves (from the CSS or from the marks) only through a deprecation entry there, and stays declared until its `removeIn` release. A mark that matches no token fails. (checked) Check: `check.mjs` 4b.
- **Colours are `light-dark()`.** Never add a separate dark theme or a `dark:` variant. Check: `check.mjs`, `dark:*` omitted.
- **No `color-mix()`.** Use the alpha steps (`--{palette}-a{1..12}`) for transparency. (checked) Check: `check.mjs` 2.
- **Layers:** every layer sits under one `nowind` layer, so an app's own `reset` or `styles` layer (or Tailwind's) never merges with one of Nowind's: `nowind.reset, nowind.defaults, nowind.styles, nowind.recipes, nowind.utilities`, one source file each (`generated/reset.css`, `generated/defaults.css`, `generated/nowind.css`; `nowind.recipes` ships in `dist/`), every file opening with the full order so parts linked in any order cascade the same; `nowind.recipes` is empty unless `dist/nowind.recipes.css` is linked, so any utility beats a recipe. Authors' own CSS goes in `@layer nowind.styles` (beats the defaults, loses to the utilities) or stays unlayered (beats everything). `nowind.utilities` has sublayers, declared in a second statement every file opens with: `nowind.utilities.base, .bp-sm … .bp-2xl, .cq-sm … .cq-2xl, .scroll, .state`. Every rule goes in the sublayer of its kind (a base class in `base`, a breakpoint variant in its `bp-*`, hover, focus, the aria states and group variants in `state`), so the core and the packs (`generated/roles.css`, `generated/shorthands.css`), linked after it, cascade as one file did (a pack's base rules came late in it); nothing sits in `nowind.utilities` outside a sublayer. Every layer file and `dist/*.css` but the theme and fonts opens with the nested order, and no Nowind CSS declares a bare `reset`, `defaults`, `styles`, `recipes` or `utilities` layer (checked). The core names no pack class (checked). The reset wraps every selector in `:where()`. Its heading roles apply only to headings without a `text-{size}` class; a sized heading reads as text at that size. Check: `check.mjs` 0b, 2b.
- **Contrast is out of scope.** Don't add contrast checks. Judgement.
- **Logical sides.** Examples and the site say start and end, not left and right: `ps-`, `pe-`, `ms-`, `me-`, `start-`, `end-`, `text-start`, `text-end`, `border-s`, `border-e`, `rounded-s-*`, `rounded-e-*`. The physical classes exist for authors who need them; the examples lint rejects them. (checked) Check: the examples lint (`check.mjs` 6).

## After a change

Run the scripts in this order, as far down as the change reaches:

```bash
node scripts/alpha.mjs       # only after copying generated/theme/colors-raw/ in
node scripts/utopia.mjs      # only if the type or space scale changed
node scripts/shadows.mjs     # only if the shadow constants or levels changed
node scripts/motion.mjs      # only if the springs or curves changed
node scripts/materials.mjs   # only if the paint roles or glass faces changed
node scripts/utilities.mjs   # after any token change, so classes follow
node scripts/fonts.mjs       # online, only after changing src/fonts.css's import or Inter Field's file
node scripts/bundle.mjs      # always last
node scripts/recipes.mjs  # after bundle.mjs: the recipes follow the utilities
node scripts/a2ui.mjs        # after a contract changes: the A2UI catalog follows the contracts
node scripts/tokens.mjs      # after any token, manifest or lock change: the DTCG tokens follow the theme
python3 scripts/templates.py # after a release (it reads CHANGELOG.md), a class change (it reads generated/classes.md) or a change to the templates
node scripts/runtime.mjs     # after templates.py: dist/js, dist/manifests and a2ui/dist (the runtime and its catalogs) follow their sources
node scripts/check.mjs --lock-tokens  # after marking a new input or public token: adds it to src/theme/tokens.lock.json; then run tokens.mjs and runtime.mjs again
node scripts/check.mjs       # before every commit
node scripts/review.mjs all  # before a release (release.mjs runs it): every review domain in strict mode, then its self-test
```

What `scripts/check.mjs` enforces, and every other check, audit and report: [`scripts/CONTEXT.md`, Checks and audits](scripts/CONTEXT.md#checks-and-audits). `node scripts/check.mjs --self-test` breaks a copy over ninety ways (and runs controls, changes it must accept), several at once, and confirms each is caught by the error it names; it skips itself when no file in the repository (all but `.git`, `node_modules`, `review` and `.claude`) has changed since it last passed on this machine, and `--force` (which `release.mjs` passes) runs it anyway. `--since <ref>` is a lane's gate: it runs every break when a file the checks are made of (`SELF_TEST_CHECKERS` in `scripts/check.mjs`: the check itself, the lint, the contracts and the schema, render, purge and build plugin modules) changed since `<ref>`, only the breaks whose target file changed otherwise, and none when no break's target changed; land a lane after `node scripts/check.mjs` and `node scripts/check.mjs --self-test --force --since main`.

## Keep the context current

Every change updates, in the same commit, what describes it:

- **Manifests.** A hand-written manifest changes with its CSS. A generated one (`generated/nowind.manifest.json`, `generated/components.manifest.json`, the typography, space, shadow, motion and materials manifests) changes through its script's text, never by hand.
- **Entry files.** `AGENTS.md`, or the folder contract that holds the row or rule, when a file, script, rule or naming pattern changes; `README.md` when how people use Nowind changes.
- **Docs.** The docs page that covers it (most read the manifests, so they follow by themselves) and `CHANGELOG.md` under `## Unreleased`.
- **Checks.** A new rule gets a check in `scripts/check.mjs` or the examples lint, and a self-test break that proves the check fires.

`node scripts/check.mjs` fails when neither this file nor a contract of the file's folder names a repo file, or names a path that doesn't exist.

## Releasing

1. Review the changes since the last tag with `/code-review` in Claude Code (`node scripts/release.mjs X.Y.Z` without `--reviewed` prints the range), and fix what it finds.
2. `node scripts/release.mjs X.Y.Z --reviewed` runs every check, the pack smoke test on both packages and the review gate, then commits and tags, or stops and restores the tree.
3. Push only when the owner says so: `git push origin main && git push origin vX.Y.Z`. A new package's first publish from a laptop is staged: the owner approves it on npmjs.com before it is public. The checks run locally; the only CI is `.github/workflows/publish.yml`, which publishes the pushed tag to npm as `nowind-ui` and `nowind-a2ui` (both at the tag's version; `check.mjs` holds `a2ui/package.json` to `package.json`'s). After the first publish, check `npm view nowind-ui versions` and `npm view nowind-a2ui versions` (the listing can lag the run by 10 to 25 minutes).
4. `nowind-a2ui`'s first publish: [`a2ui/AGENTS.md`, First publish](a2ui/AGENTS.md#first-publish).

## Git

The repository is `github.com/kimgranlund/nowind`, branch `main`. Commit generated files (`generated/nowind.css`, `generated/classes.md`, `dist/`, the generated manifests) with the change that produced them, after `node scripts/check.mjs` passes.
