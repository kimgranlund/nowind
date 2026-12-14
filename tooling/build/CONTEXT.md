# tooling/build: the generators

`tooling/build/` holds the scripts that write `generated/`, `dist/`, `packages/catalogs/dist/` and `packages/a2ui/dist/` from the sources in `src/`, `packages/components/` and `packages/patterns/`, and the package list they share. This contract also holds the rows of `generated/` and `dist/`, under [What the scripts write](#what-the-scripts-write), and the order to run the scripts in, under [After a change](#after-a-change). The checks that compare their output are in [`tooling/checks/CONTEXT.md`](../checks/CONTEXT.md).

Contents: [Scripts](#scripts) · [What the scripts write](#what-the-scripts-write) · [After a change](#after-a-change)

| Task | Read next | Load when |
|---|---|---|
| Change a generator | Its row in [Scripts](#scripts), or its line in [After a change](#after-a-change) | Before any edit here |
| Find what writes a generated file | [What the scripts write](#what-the-scripts-write) | Before you'd edit a file in `generated/` or `dist/`: change its script instead |
| Regenerate after a change | [After a change](#after-a-change) | After any change to a source |

## Scripts

A script with no row here is described by its line in [After a change](#after-a-change).

| Path | What it is | Edit by hand? |
|---|---|---|
| `tooling/build/alpha.mjs` | Re-solves every family's alpha steps in `generated/theme/colors-raw/` (`.json`, `.dtcg.json`, `.css`) with Radix's method: light over white, dark over the dark page (slate step 1), so each composites to its solid step and the light a1-a8 are translucent. Run it after copying the library in | yes |
| `tooling/build/fonts.mjs` | Online: fetches the stylesheet `src/fonts.css` imports from Google Fonts, keeps its latin and latin-ext faces, downloads each file and the fonts' SIL Open Font Licences into `generated/fonts/`, and writes `generated/fonts.local.css` (the same faces from `./fonts/`, then Inter Field on its local file). Run it after changing the import or Inter Field's pinned file; `check.mjs` fails when the local faces' families or Inter Field differ from `src/fonts.css` | yes |
| `tooling/build/recipes.mjs` | The recipes: `RECIPES`, each read from the contract that lists it (btn, its tones and its sizes from Button; icon-btn and its sizes from Icon button; field and its sizes from Text field; card, badge and its tones, segmented and segment, select and its sizes, textarea, tab, menu-item, and alert and its tones from theirs), a stack of utility classes, written by copying every rule the stack uses under the new class: its reset, defaults (any rule keyed on one of its classes) and utility rules, and a rule between two classes of one contract's stacks (`.h-control > .h-full` becomes `.segmented > .segment`); a compound of a size recipe's class with its base's (`.select-base.h-7`) holds on the pair (`.select.select-sm`). A size recipe (`of` and `replaces` in its contract entry) goes with its base (`btn btn-lg`) and stands for the base's stack with its md size classes swapped for its own; it reverts (`revert-layer`) whatever those md classes set that its own don't | yes |
| `tooling/build/packages.mjs` | The one place the npm packages are named: `SCOPE` (`@nowind-ui`) and `PACKAGES`, each folder under `packages/` with its name, in publish order, dependencies first. `check.mjs`, `pack-smoke.mjs`, the release and the generators read names here, never from a literal; run as a script it prints one `<dir> <name>` line per package | yes |
| `tooling/build/a2ui.mjs` | Writes the A2UI catalogs into `packages/catalogs/dist/` from the contracts, with the pattern trees as `patterns`, the block trees, expanded, as `blocks` and the widgets' trees by size as `widgets`: worked surfaces in the catalog's names for an agent to start from. `a2ui.catalog.json` names each contract by its path, `nowind.catalog.json` embeds each one, and `nowind.catalog.runtime.json` keeps only what drawing reads ([`packages/catalogs/CONTEXT.md`](../../packages/catalogs/CONTEXT.md)) | yes |
| `tooling/build/runtime.mjs` | Writes `dist/js/`, `dist/manifests/` and `dist/vscode/` for `nowind-ui`, and `packages/a2ui/dist/` for `@nowind-ui/a2ui` (the runtime, and copies of the catalogs and the components manifest from `packages/catalogs/dist/`), and `dist/nowind.tokens.json` (a copy of `generated/nowind.tokens.json`) from their sources; fails when the runtime imports a module `packages/a2ui/dist/js` doesn't ship. Run it after `tokens.mjs` and `templates.py` | yes |

## What the scripts write

| Path | What it is | Edit by hand? |
|---|---|---|
| `dist/` | One-file bundle and its minified copy, and each part minified on its own (`nowind.theme`, `.reset`, `.defaults`, `.utilities`.min.css), and the fonts, `nowind.fonts.css`, and their self-hosted twin, `nowind.fonts.local.css` with `dist/fonts/` (copies of `generated/fonts.local.css` and `generated/fonts/`), and the opt-in packs, `nowind.roles` and `nowind.shorthands` (`.css` and `.min.css`) (`tooling/build/bundle.mjs`); the optional recipes, `dist/nowind.recipes.css` and its minified copy, and `nowind.all.min.css`, the core with every pack in one file (`tooling/build/recipes.mjs`). `nowind.min.css` is the core alone: theme, reset, defaults, utilities and scopes; `nowind.classless.min.css` is theme, reset and defaults in one file, for classless pages. The shorthands pack is deprecated and goes in 1.0.0 | no |
| `dist/js/`, `dist/manifests/`, `dist/vscode/` | What `nowind-ui` ships beside the CSS for pages and tools outside this repository (`tooling/build/runtime.mjs`): the glass lens (`dist/js/nowind.lens.js`, a copy of `src/lens.js`), VS Code's HTML custom data (`dist/vscode/nowind.html-data.json`: every base class from `generated/classes.manifest.json` as a value of `class`, with what it declares and its docs page), the purge (`dist/js/nowind.purge.mjs`, a copy of `scripts/purge.mjs`), the build plugins (`dist/js/nowind.plugins.mjs` and `nowind.plugins.d.ts`, from `scripts/plugins.mjs` and `scripts/plugins.d.ts`), the lint (`dist/js/nowind.lint.mjs`, a copy of `scripts/lint.mjs`), and every manifest a tool reads but the components manifest, with `index.json` naming them. The A2UI runtime and its catalogs are in `packages/a2ui/` and `packages/catalogs/`; `check.mjs` fails one of them left in `dist/` | no, `tooling/build/runtime.mjs` |
| `generated/reset.css` | The `nowind.reset` layer | no, `tooling/build/utilities.mjs` |
| `generated/defaults.css` | The `nowind.defaults` layer: element defaults | no, `tooling/build/utilities.mjs` |
| `generated/nowind.css` | The `nowind.utilities` layer, the core: utility classes and the scopes (`tier-*`, `material-*`, `relief-*`, `text-chrome`, `caret`), in its sublayers | no, `tooling/build/utilities.mjs` |
| `generated/roles.css` | The roles pack: every role class but the scopes (colour, type and font roles, container levels, the shell, motion, marks) and their variants, in `nowind.utilities`' sublayers; opt-in, `dist/nowind.roles.min.css` | no, `tooling/build/utilities.mjs` |
| `generated/shorthands.css` | The shorthands pack: one class for what numeric utilities write out (`control-sm`, `control-square-*`, `rounded-control-*`, `h-`/`size-`/`min-w-`/`px-control` and `-nested`, `gap-gutter`, `size-feature`, `ps-glyph`), with every rule that names them, in `nowind.utilities`' sublayers, and their label trim in `nowind.reset`; opt-in, `dist/nowind.shorthands.min.css`. The named space steps (`p-md`, `gap-sm`) stay in the core: they are aliases, so they cascade with the numeric steps | no, `tooling/build/utilities.mjs` |
| `generated/fonts/`, `generated/fonts.local.css` | The self-hosted fonts and their stylesheet | no, `tooling/build/fonts.mjs` |
| `generated/nowind.defaults.manifest.json` | The element defaults: every token the `nowind.defaults` layer reads, its fallback and its use | no, `tooling/build/utilities.mjs` (`DEFAULT_TOKENS`) |
| `generated/nowind.recipes.manifest.json` | Every recipe, its utility stack and its use; a size recipe also names its base (`of`) and the classes it swaps out (`replaces`) | no, `tooling/build/recipes.mjs` |
| `generated/classes.md` | Every class and its declarations | no, `tooling/build/utilities.mjs` |
| `generated/classes.manifest.json` | Every base class as a record: category, `role` or regular, what it declares, its docs page | no, `python3 scripts/templates.py` |

## After a change

Run the scripts in this order, as far down as the change reaches:

```bash
node tooling/build/alpha.mjs                 # only after copying generated/theme/colors-raw/ in
node tooling/build/utopia.mjs                # only if the type or space scale changed
node tooling/build/shadows.mjs               # only if the shadow constants or levels changed
node tooling/build/motion.mjs                # only if the springs or curves changed
node tooling/build/materials.mjs             # only if the paint roles or glass faces changed
node tooling/build/utilities.mjs             # after any token change, so classes follow
node tooling/build/fonts.mjs                 # online, only after changing src/fonts.css's import or Inter Field's file
node tooling/build/bundle.mjs                # always last
node tooling/build/recipes.mjs               # after bundle.mjs: the recipes follow the utilities
node tooling/build/a2ui.mjs                  # after a contract changes: the A2UI catalogs follow the contracts
node tooling/build/tokens.mjs                # after any token, manifest or lock change: the DTCG tokens follow the theme
python3 scripts/templates.py                 # after a release (it reads CHANGELOG.md), a class change (it reads generated/classes.md) or a change to the templates
node tooling/build/runtime.mjs               # after templates.py: dist/js, dist/manifests and packages/a2ui/dist (the runtime and its catalogs) follow their sources
node tooling/checks/check.mjs --lock-tokens  # after marking a new input or public token: adds it to src/theme/tokens.lock.json; then run tokens.mjs and runtime.mjs again
node tooling/checks/check.mjs                # before every commit
node tooling/checks/review.mjs all           # before a release (release.mjs runs it): every review domain in strict mode, then its self-test
```
