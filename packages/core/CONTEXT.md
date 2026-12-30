# packages/core: the CSS, the theme and what they build

`packages/core/` is the npm package `@nowind-ui/core`: the theme (`packages/core/src/`, written by hand), what the generators write from it (`packages/core/generated/` and `packages/core/dist/`, never by hand) and the brand example. The theme's own contract is [`packages/core/src/CONTEXT.md`](src/CONTEXT.md); the generators are in [`tooling/build/CONTEXT.md`](../../tooling/build/CONTEXT.md).

| Task | Read next | Load when |
|---|---|---|
| Change a token, palette, font, type role or manifest | [`packages/core/src/CONTEXT.md`](src/CONTEXT.md), then [`packages/core/src/INSTRUCTIONS.md`](src/INSTRUCTIONS.md) | Before the first edit in `packages/core/src/` |
| Find what writes a built file | [Built files](INDEX.md#built-files) | Before you'd edit a file in `packages/core/generated/` or `packages/core/dist/`: change its script instead |
| Change the layer order, or which layer a rule goes in | [Layers](#layers) | Before an edit that adds a layer file or moves a rule between layers |
| Change what the package ships | [Files](INDEX.md#files), then [`tooling/release/CONTEXT.md`, Packaging](../../tooling/release/CONTEXT.md#packaging) | Before editing `packages/core/package.json` |

## Layers

The rule for every task in [`AGENTS.md`](../../AGENTS.md#rules-for-every-task) in full. Check: `tooling/checks/repo.mjs` 0b, `packages/core/test/check.mjs` 2b.

- **The order.** Every layer sits under one `nowind` layer, so an app's own `reset` or `styles` layer (or Tailwind's) never merges with one of Nowind's: `nowind.theme, nowind.packs, nowind.reset, nowind.defaults, nowind.styles, nowind.recipes, nowind.utilities`, one source file each (`packages/core/src/theme.css`, whose imports put each token group in `nowind.theme`; `packages/core/generated/reset.css`, `packages/core/generated/defaults.css`, `packages/core/generated/nowind.css`; `nowind.recipes` ships in `packages/core/dist/`), every file opening with the full order so parts linked in any order cascade the same; `nowind.recipes` is empty unless `packages/core/dist/nowind.recipes.css` is linked, so any utility beats a recipe.
- **The tokens.** Every token the theme declares sits in `nowind.theme`, so on one element an author's unlayered value beats a palette pack (`nowind.packs`, empty in core) and a pack beats the theme. An author's `nowind.styles` beats both. A layer settles two declarations on one element only: a region's own value beats what it would inherit, whatever the layers (checked).
- **Authors' CSS.** Authors' own CSS goes in `@layer nowind.styles` (beats the defaults, loses to the utilities) or stays unlayered (beats everything).
- **The utilities' sublayers.** `nowind.utilities` has sublayers, declared in a second statement every file opens with: `nowind.utilities.base, .bp-sm … .bp-2xl, .cq-sm … .cq-2xl, .scroll, .state`. Every rule goes in the sublayer of its kind (a base class in `base`, a breakpoint variant in its `bp-*`, hover, focus, the aria states and group variants in `state`), so the core and the roles pack (`packages/core/generated/roles.css`), linked after it, cascade as one file did (a pack's base rules came late in it); nothing sits in `nowind.utilities` outside a sublayer.
- **Every file opens with it.** Every layer file and `packages/core/dist/*.css` but the fonts opens with the nested order, and no Nowind CSS declares a bare `theme`, `packs`, `reset`, `defaults`, `styles`, `recipes` or `utilities` layer (checked).
- **The packs.** The core names no pack class (checked).
- **The reset.** The reset wraps every selector in `:where()`. Its heading roles apply only to headings without a `text-{size}` class; a sized heading reads as text at that size. It comes after the theme, whose rules set the page's mode, so a `color-scheme` it or the defaults set leaves out a root with `data-color-mode`, `.light` or `.dark` (checked: 2k).
