# tooling/build: the generators

`tooling/build/` holds the one build (`build.mjs`, `npm run build`) and the scripts it runs, which write `packages/core/generated/`, `packages/core/dist/`, `packages/catalogs/dist/`, `packages/a2ui/dist/`, `packages/components/dist/`, `packages/patterns/dist/`, the example pages and every package's entry files from the sources in `packages/core/src/`, `packages/components/` and `packages/patterns/`, and the package list they share. Each package's contract holds the rows of what the scripts write into it, under [What the scripts write](#what-the-scripts-write); this folder contract holds the order to run the scripts in, under [After a change](#after-a-change). The checks that compare their output are in [`tooling/checks/CONTEXT.md`](../checks/CONTEXT.md).

Contents: [Scripts](#scripts) · [What the scripts write](#what-the-scripts-write) · [After a change](#after-a-change)

| Task | Read next | Load when |
|---|---|---|
| Change a generator | Its row in [Scripts](#scripts), or its line in [After a change](#after-a-change) | Before any edit here |
| Find what writes a generated file | [What the scripts write](#what-the-scripts-write) | Before you'd edit a built file in a package: change its script instead |
| Regenerate after a change | [After a change](#after-a-change) | After any change to a source |

## Scripts

A script with no row here is described by its line in [After a change](#after-a-change).

| Path | What it is | Edit by hand? |
|---|---|---|
| `tooling/build/build.mjs` | The one build (`npm run build`): runs every generator below in the order [After a change](#after-a-change) gives (`STEPS`: `alpha.mjs` to `tokens.mjs`, then `apps/docs/build/templates.mjs`, then `runtime.mjs`, then `agents.mjs`), each from the tree's own copy with the tree as its working directory, and stops at the first that fails. It runs neither `fonts.mjs` nor `icons.mjs` (both online) nor the copying in of the colour library, whose outputs are committed sources. `OUTPUTS` is the build's manifest: an anchored `.gitignore` pattern for everything it writes, each a line of `.gitignore`, so no built file is committed; `isOutput(path)` tests one, and `sourceFiles(root)` lists every other file (all but `.git` and what root's `.gitignore` ignores, read by `ignoreRules` and `isIgnored`, so a source is what a clean checkout has; a `!` negation there throws), what `tooling/checks/check.mjs` copies to build fresh `allFiles` lists the sources and the built files, and skips what an ignore rule that is not an `OUTPUTS` pattern covers (`.DS_Store`), inside a built folder too (checked: `tooling/checks/repo.mjs`) | yes |
| `tooling/build/pages.mjs` | Stages what GitHub Pages serves (`node tooling/build/pages.mjs <out>`, `.github/workflows/pages.yml`): each pair of `MOUNTS` in `apps/mounts.mjs` copied from its folder to its URL path under `<out>` (`apps/docs/` to `<out>/site/`, `apps/playground/` to `<out>/site/playground/`, `packages/` to `<out>/packages/`, and the root's `index.html` and `llms.txt`), skipping `UNSERVED`, `node_modules` and `__pycache__`. `<out>` must be absent or empty; it stages the built tree as it is, so `npm run build` comes first, and it fails when `<out>/index.html` or `<out>/site/index.html` is missing | yes |
| `tooling/build/alpha.mjs` | Re-solves every family's alpha steps in `packages/core/generated/theme/colors-raw/` (`.json`, `.dtcg.json`, `.css`) with Radix's method: light over white, dark over the dark page (slate step 1), so each composites to its solid step and the light a1-a8 are translucent. Run it after copying the library in | yes |
| `tooling/build/fonts.mjs` | Online: fetches the stylesheet `packages/core/src/fonts.css` imports from Google Fonts, keeps its latin and latin-ext faces, downloads each file and the fonts' SIL Open Font Licences into `packages/core/generated/fonts/`, and writes `packages/core/generated/fonts.local.css` (the same faces from `./fonts/`, then Inter Field on its local file). Run it after changing the import or Inter Field's pinned file; `check.mjs` fails when the local faces' families or Inter Field differ from `packages/core/src/fonts.css` | yes |
| `tooling/build/recipes.mjs` | The recipes: `RECIPES`, each read from the contract that lists it (btn, its tones and its sizes from Button; icon-btn and its sizes from Icon button; field and its sizes from Text field; card, badge and its tones, segmented and segment, select and its sizes, textarea, tab, menu-item, and alert and its tones from theirs), a stack of utility classes, written by copying every rule the stack uses under the new class: its reset, defaults (any rule keyed on one of its classes) and utility rules, and a rule between two classes of one contract's stacks (`.h-control > .h-full` becomes `.segmented > .segment`); a compound of a size recipe's class with its base's (`.select-base.h-7`) holds on the pair (`.select.select-sm`). A size recipe (`of` and `replaces` in its contract entry) goes with its base (`btn btn-lg`) and stands for the base's stack with its md size classes swapped for its own; it reverts (`revert-layer`) whatever those md classes set that its own don't | yes |
| `tooling/build/packages.mjs` | The one place the npm packages are named: `SCOPE` (`@nowind-ui`) and `PACKAGES`, each folder under `packages/` with its name, in publish order, dependencies first. `check.mjs`, `pack-smoke.mjs`, the release and the generators read names here, never from a literal; run as a script it prints one `<dir> <name>` line per package | yes |
| `tooling/build/a2ui.mjs` | Writes the A2UI catalogs into `packages/catalogs/dist/` from the contracts, with the pattern trees as `patterns`, the block trees, expanded, as `blocks` and the widgets' trees by size as `widgets`: worked surfaces in the catalog's names for an agent to start from. `a2ui.catalog.json` names each contract by its path, `nowind.catalog.json` embeds each one, and `nowind.catalog.runtime.json` keeps only what drawing reads ([`packages/catalogs/CONTEXT.md`](../../packages/catalogs/CONTEXT.md)) | yes |
| `tooling/build/runtime.mjs` | Writes `packages/core/dist/js/`, `packages/core/dist/manifests/` and `packages/core/dist/vscode/` for `@nowind-ui/core`, assembles `packages/nowind-ui/` (a copy of `packages/core/dist/` with the tools' copies in `packages/nowind-ui/dist/js/`, the root README and CHANGELOG (each relative link rewritten to its GitHub URL), the brand example), and writes `packages/a2ui/dist/` for `@nowind-ui/a2ui` (the runtime, and copies of the catalogs and the components manifest from `packages/catalogs/dist/`), and `packages/core/dist/nowind.tokens.json` (a copy of `packages/core/generated/nowind.tokens.json`) from their sources; fails when the runtime imports a module `packages/a2ui/dist/js` doesn't ship. Run it after `tokens.mjs` and `templates.mjs` | yes |
| `tooling/build/agents.mjs` | Writes what a coding agent reads to use Nowind from npm or a CDN with no clone, from the contracts, the trees, the catalogs, the manifests and the README's agent route: the components index (`packages/catalogs/dist/components.index.json`, under 96 KiB) and the chooser (`packages/catalogs/dist/chooser.json`), with copies in `packages/a2ui/dist/manifests/`; `packages/components/dist/` (index, `types.d.ts`, one module per inline icon) and `packages/patterns/dist/index.json`; the example pages (`packages/nowind-ui/examples/*.html`, `EXAMPLES`); and `llms.txt` and `agents.json` at every package's root, the rules copied from the README's "Rules that keep generated markup on the system". Run it after `runtime.mjs` | yes |
| `tooling/build/icons.mjs` | Online: fetches Phosphor's SVG for every icon the contracts and trees can draw (`usedIcons` in `tooling/checks/contracts.mjs`) from `@phosphor-icons/core` on jsDelivr into `packages/components/icons/phosphor.json`. Run it after a contract or tree names a new icon (the components suite fails one the file lacks) | yes |

## What the scripts write

Each package's contract has a row for every file the scripts write into it, naming the script: [`packages/core/CONTEXT.md`](../../packages/core/CONTEXT.md#built-files) (`packages/core/generated/`, `packages/core/dist/`), [`packages/catalogs/CONTEXT.md`](../../packages/catalogs/CONTEXT.md) (`packages/catalogs/dist/`), [`packages/a2ui/CONTEXT.md`](../../packages/a2ui/CONTEXT.md) (`packages/a2ui/dist/`) and [`packages/nowind-ui/CONTEXT.md`](../../packages/nowind-ui/CONTEXT.md) (the copies `tooling/build/runtime.mjs` assembles).

## After a change

`npm run build` runs every generator below in order and is the one build: a fresh checkout has no built file until it runs. The built files are ignored and never committed. For a partial run, run the scripts in this order, as far down as the change reaches:

```bash
node tooling/build/alpha.mjs                 # only after copying packages/core/generated/theme/colors-raw/ in
node tooling/build/utopia.mjs                # only if the type or space scale changed
node tooling/build/shadows.mjs               # only if the shadow constants or levels changed
node tooling/build/motion.mjs                # only if the springs or curves changed
node tooling/build/materials.mjs             # only if the paint roles or glass faces changed
node tooling/build/utilities.mjs             # after any token change, so classes follow
node tooling/build/fonts.mjs                 # online, only after changing packages/core/src/fonts.css's import or Inter Field's file
node tooling/build/icons.mjs                 # online, only after a contract or tree names a new icon
node tooling/build/bundle.mjs                # always last
node tooling/build/recipes.mjs               # after bundle.mjs: the recipes follow the utilities
node tooling/build/a2ui.mjs                  # after a contract changes: the A2UI catalogs follow the contracts
node tooling/build/tokens.mjs                # after any token, manifest or lock change: the DTCG tokens and the token registry follow the theme
node apps/docs/build/templates.mjs           # after a release (it reads CHANGELOG.md), a class change (it reads packages/core/generated/classes.md) or a change to the templates
node tooling/build/runtime.mjs               # after templates.mjs: dist/js, dist/manifests and packages/a2ui/dist (the runtime and its catalogs) follow their sources
node tooling/build/agents.mjs                # after runtime.mjs: the components index, the chooser, the types, the icon modules, the example pages and every package's llms.txt and agents.json
node tooling/checks/check.mjs --lock-tokens  # after marking a new input or public token: adds it to packages/core/src/theme/tokens.lock.json; then run tokens.mjs and runtime.mjs again
node tooling/checks/check.mjs                # before every commit
npm test                                     # before landing: check.mjs and its self-test, every suite; npm test -w <package> for one package's own
node tooling/checks/review.mjs all           # before a release (release.mjs runs it): every review domain in strict mode, then its self-test
```
