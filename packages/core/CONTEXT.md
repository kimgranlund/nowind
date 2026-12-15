# packages/core: the CSS, the theme and what they build

`packages/core/` is the npm package `@nowind-ui/core`: the theme (`packages/core/src/`, written by hand), what the generators write from it (`packages/core/generated/` and `packages/core/dist/`, never by hand) and the brand example. The theme's own contract is [`packages/core/src/CONTEXT.md`](src/CONTEXT.md); the generators are in [`tooling/build/CONTEXT.md`](../../tooling/build/CONTEXT.md).

| Task | Read next | Load when |
|---|---|---|
| Change a token, palette, font, type role or manifest | [`packages/core/src/CONTEXT.md`](src/CONTEXT.md), then [`packages/core/src/INSTRUCTIONS.md`](src/INSTRUCTIONS.md) | Before the first edit in `packages/core/src/` |
| Find what writes a built file | [Built files](#built-files) | Before you'd edit a file in `packages/core/generated/` or `packages/core/dist/`: change its script instead |
| Change the layer order, or which layer a rule goes in | [Layers](#layers) | Before an edit that adds a layer file or moves a rule between layers |
| Change what the package ships | [Files](#files), then [`tooling/release/CONTEXT.md`, Packaging](../../tooling/release/CONTEXT.md#packaging) | Before editing `packages/core/package.json` |

## Files

| Path | What it is | Edit by hand? |
|---|---|---|
| `packages/core/package.json`, `packages/core/README.md`, `packages/core/LICENSE` | The package: `@nowind-ui/core`, the shared version, MIT, `repository.directory` `packages/core`; `style` the minified core (`packages/core/dist/nowind.min.css`); `exports` are `nowind-ui`'s 0.47.0 subpaths but the tools' (`./purge`, `./vite`, `./postcss`, `./lint`), `./dist/*` among them, so `@nowind-ui/core@<version>/dist/…` works on a CDN; `files` are `nowind-ui`'s 0.47.0 list but the changelog; `sideEffects` and the optional Phosphor peer; no `bin`, no dependencies. The README is its npm page; the LICENSE a copy of the root's | yes |
| `packages/core/test/check.mjs` | The core's own checks (`npm test -w @nowind-ui/core`): no comments and no `color-mix()` in its CSS, no colour outside the theme that reads no token, the layer order of every layer file, every token a manifest names defined and every token declared in a manifest, the token interface and its lock, the DTCG tokens, the Inter Field face and the colour roles on every scope; it also exports `lockTokens` and `fieldFaceLinkErrors`, which `tooling/checks/check.mjs --lock-tokens` and `--font-link` run. Its `BREAKS` prove each check fires (`tooling/checks/breaks.mjs`) | yes |
| `packages/core/examples/brand.css` | A brand override that sets inputs only (crimson as the brand, fonts, corners, a button default), exported as `./brand.example.css`; `check.mjs` fails a token it sets that isn't an input | yes |

## Built files

Everything in `packages/core/generated/` and `packages/core/dist/` is written by a script in `tooling/build/` (each row names it). The built files are ignored (`OUTPUTS` in `tooling/build/build.mjs`, and `.gitignore`) and built by `npm run build`, never committed. The committed inputs here are `packages/core/generated/theme/colors-raw/` (copied in, then re-solved by `tooling/build/alpha.mjs`, which the build runs) and `packages/core/generated/fonts/` with `packages/core/generated/fonts.local.css` (written by the online `tooling/build/fonts.mjs`, which the build doesn't run).

| Path | What it is | Edit by hand? |
|---|---|---|
| `packages/core/dist/` | One-file bundle and its minified copy, and each part minified on its own (`nowind.theme`, `.reset`, `.defaults`, `.utilities`.min.css), and the fonts, `nowind.fonts.css`, and their self-hosted twin, `nowind.fonts.local.css` with `packages/core/dist/fonts/` (copies of `packages/core/generated/fonts.local.css` and `packages/core/generated/fonts/`), and the opt-in packs, `nowind.roles` and `nowind.shorthands` (`.css` and `.min.css`) (`tooling/build/bundle.mjs`); the optional recipes, `packages/core/dist/nowind.recipes.css` and its minified copy, and `nowind.all.min.css`, the core with every pack in one file (`tooling/build/recipes.mjs`). `nowind.min.css` is the core alone: theme, reset, defaults, utilities and scopes; `nowind.classless.min.css` is theme, reset and defaults in one file, for classless pages. The shorthands pack is deprecated and goes in 1.0.0 | no |
| `packages/core/dist/js/`, `packages/core/dist/manifests/`, `packages/core/dist/vscode/` | What core ships beside the CSS for pages and tools outside this repository (`tooling/build/runtime.mjs`): the glass lens (`packages/core/dist/js/nowind.lens.js`, a copy of `packages/core/src/lens.js`), VS Code's HTML custom data (`packages/core/dist/vscode/nowind.html-data.json`: every base class from `packages/core/generated/classes.manifest.json` as a value of `class`, with what it declares and its docs page), and every manifest a tool reads but the components manifest, with `index.json` naming them. The A2UI runtime and its catalogs are in `packages/a2ui/` and `packages/catalogs/`; `check.mjs` fails one of them left in `packages/core/dist/` | no, `tooling/build/runtime.mjs` |
| `packages/core/generated/reset.css` | The `nowind.reset` layer | no, `tooling/build/utilities.mjs` |
| `packages/core/generated/defaults.css` | The `nowind.defaults` layer: element defaults | no, `tooling/build/utilities.mjs` |
| `packages/core/generated/nowind.css` | The `nowind.utilities` layer, the core: utility classes and the scopes (`tier-*`, `material-*`, `relief-*`, `text-chrome`, `caret`), in its sublayers | no, `tooling/build/utilities.mjs` |
| `packages/core/generated/roles.css` | The roles pack: every role class but the scopes (colour, type and font roles, container levels, the shell, motion, marks) and their variants, in `nowind.utilities`' sublayers; opt-in, `packages/core/dist/nowind.roles.min.css` | no, `tooling/build/utilities.mjs` |
| `packages/core/generated/shorthands.css` | The shorthands pack: one class for what numeric utilities write out (`control-sm`, `control-square-*`, `rounded-control-*`, `h-`/`size-`/`min-w-`/`px-control` and `-nested`, `gap-gutter`, `size-feature`, `ps-glyph`), with every rule that names them, in `nowind.utilities`' sublayers, and their label trim in `nowind.reset`; opt-in, `packages/core/dist/nowind.shorthands.min.css`. The named space steps (`p-md`, `gap-sm`) stay in the core: they are aliases, so they cascade with the numeric steps | no, `tooling/build/utilities.mjs` |
| `packages/core/generated/fonts/`, `packages/core/generated/fonts.local.css` | The self-hosted fonts and their stylesheet | no, `tooling/build/fonts.mjs` |
| `packages/core/generated/nowind.defaults.manifest.json` | The element defaults: every token the `nowind.defaults` layer reads, its fallback and its use | no, `tooling/build/utilities.mjs` (`DEFAULT_TOKENS`) |
| `packages/core/generated/nowind.recipes.manifest.json` | Every recipe, its utility stack and its use; a size recipe also names its base (`of`) and the classes it swaps out (`replaces`) | no, `tooling/build/recipes.mjs` |
| `packages/core/generated/classes.md` | Every class and its declarations | no, `tooling/build/utilities.mjs` |
| `packages/core/generated/classes.manifest.json` | Every base class as a record: category, `role` or regular, what it declares, its docs page | no, `node apps/docs/build/templates.mjs` |
| `packages/core/generated/theme/colors-raw/` | The radix-hct-colors library; its alpha steps re-solved by `tooling/build/alpha.mjs` | no, copied in, then `tooling/build/alpha.mjs` |
| `packages/core/generated/theme/theme.shadows.css` | Compound shadows (casts and recesses) after Massimo | no, `tooling/build/shadows.mjs` |
| `packages/core/generated/theme/theme.motion.css` | Spring easings (CSS `linear()`) and durations after Massimo | no, `tooling/build/motion.mjs` |
| `packages/core/generated/theme/theme.materials.css` | Material paint roles and glass faces after Massimo | no, `tooling/build/materials.mjs` |
| `packages/core/generated/nowind.manifest.json`, `packages/core/generated/theme/*.manifest.json` | The generated manifests: the classes (`tooling/build/utilities.mjs`), the type and space scales (`tooling/build/utopia.mjs`), the shadows, the motion and the materials (`tooling/build/shadows.mjs`, `motion.mjs`, `materials.mjs`); what each holds is in [`packages/core/src/CONTEXT.md`, Manifests](src/CONTEXT.md#manifests) | no, each one's script |
| `packages/core/generated/nowind.tokens.json` | The token interface as DTCG tokens | no, `tooling/build/tokens.mjs` |
| `packages/core/generated/theme/theme.typography.css`, `packages/core/generated/theme/theme.space.css` | Fluid Utopia scales, faces, weights, leading, tracking | no, `tooling/build/utopia.mjs` |

## Layers

The rule for every task in [`AGENTS.md`](../../AGENTS.md#rules-for-every-task) in full. Check: `tooling/checks/repo.mjs` 0b, `packages/core/test/check.mjs` 2b.

- **The order.** Every layer sits under one `nowind` layer, so an app's own `reset` or `styles` layer (or Tailwind's) never merges with one of Nowind's: `nowind.reset, nowind.defaults, nowind.styles, nowind.recipes, nowind.utilities`, one source file each (`packages/core/generated/reset.css`, `packages/core/generated/defaults.css`, `packages/core/generated/nowind.css`; `nowind.recipes` ships in `packages/core/dist/`), every file opening with the full order so parts linked in any order cascade the same; `nowind.recipes` is empty unless `packages/core/dist/nowind.recipes.css` is linked, so any utility beats a recipe.
- **Authors' CSS.** Authors' own CSS goes in `@layer nowind.styles` (beats the defaults, loses to the utilities) or stays unlayered (beats everything).
- **The utilities' sublayers.** `nowind.utilities` has sublayers, declared in a second statement every file opens with: `nowind.utilities.base, .bp-sm … .bp-2xl, .cq-sm … .cq-2xl, .scroll, .state`. Every rule goes in the sublayer of its kind (a base class in `base`, a breakpoint variant in its `bp-*`, hover, focus, the aria states and group variants in `state`), so the core and the packs (`packages/core/generated/roles.css`, `packages/core/generated/shorthands.css`), linked after it, cascade as one file did (a pack's base rules came late in it); nothing sits in `nowind.utilities` outside a sublayer.
- **Every file opens with it.** Every layer file and `packages/core/dist/*.css` but the theme and fonts opens with the nested order, and no Nowind CSS declares a bare `reset`, `defaults`, `styles`, `recipes` or `utilities` layer (checked).
- **The packs.** The core names no pack class (checked).
- **The reset.** The reset wraps every selector in `:where()`. Its heading roles apply only to headings without a `text-{size}` class; a sized heading reads as text at that size.
