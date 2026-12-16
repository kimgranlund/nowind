# packages/core/src: the theme

`packages/core/src/` holds what is written by hand: the theme entry, the fonts, the glass lens and `packages/core/src/theme/` (colours, geometry, type roles, their manifests and the token lock). The rows of `packages/core/generated/theme/`, which the theme scripts write from it, are in [`packages/core/CONTEXT.md`](../CONTEXT.md#built-files). Rules for every task are in the root [`AGENTS.md`](../../../AGENTS.md#rules-for-every-task).

| Task | Read next | Load when |
|---|---|---|
| Change a token, a palette, a font or a manifest | Its row below, then [`packages/core/src/INSTRUCTIONS.md`](INSTRUCTIONS.md) | Before any edit here |
| Name a token, class or variant | [`packages/core/src/INSTRUCTIONS.md`, Naming](INSTRUCTIONS.md#naming) | Adding or renaming one |
| Add a palette or a type role, or change faces, weights, tracking or leading | [`packages/core/src/CONTRIBUTING.md`](CONTRIBUTING.md) | Doing one of those |
| Give a new token its utility classes (`rounded-*`, `shadow-*`) | `tooling/build/utilities.mjs`, which writes every utility class from the tokens (run as [After a change](../../../tooling/build/CONTEXT.md#after-a-change) says), then [Naming](INSTRUCTIONS.md#naming) for the class name | Adding a token people use from a class |
| Regenerate what follows the theme | [After a change](../../../tooling/build/CONTEXT.md#after-a-change) | After any token change |

Then check the result in `apps/docs/specimen.html` through the dev server (`node apps/playground/serve.mjs`, port 8765); browsers block reading stylesheets from `file://`, and the server turns caching off so an edited stylesheet and its imports reload fresh. The `specimen` entry in `.claude/launch.json` starts it.

## Files

| Path | What it is | Edit by hand? |
|---|---|---|
| `packages/core/src/`, `packages/core/generated/` | The two source folders. `packages/core/src/` holds what is written by hand: the theme entry, the fonts and `packages/core/src/theme/` (colours, geometry, type roles, their manifests). `packages/core/generated/` holds what the scripts write: the layers and packs, `packages/core/generated/classes.md`, the class and component manifests, the DTCG tokens (`packages/core/generated/nowind.tokens.json`), and `packages/core/generated/theme/` (the scales, shadows, motion and materials, and the copied colour library). Nothing in `packages/core/generated/` is edited by hand; `packages/core/dist/` is what people link | see each row |
| `packages/core/src/theme.css` | Entry: imports the theme groups from `packages/core/src/theme/` and `packages/core/generated/theme/` | yes |
| `packages/core/src/fonts.css` | The web fonts: the Google Fonts import and the Inter Field face, kept out of the theme so the bundle makes no external request; copied to `packages/core/dist/nowind.fonts.css` | yes |
| `packages/core/src/theme/theme.colors.css` | Colour usage roles for every palette, Radix companions, shadows | yes |
| `packages/core/src/theme/colors-semantic/*.css` | One file per palette: steps, alpha steps, contrast | yes |
| `packages/core/src/theme/theme.geometry.css` | `--F` geometry, radius, container, breakpoints. At the root `--F` is `var(--text-base)`, so geometry is fluid; `.scope` sets `--F: 1em` | yes |
| `packages/core/src/theme/theme.type-roles.css` | Type roles (`--heading-md`, `--heading-md--line-height`, …) | yes |
| `packages/core/src/theme/tokens.lock.json` | The released token interface, append-only: every input and public token the manifests' `interface` blocks have marked, and `deprecated` (`{token, since, use, removeIn}`), the only way one leaves. `node tooling/checks/check.mjs --lock-tokens` adds what is newly marked and never removes a name; `tooling/build/runtime.mjs` ships it in `packages/core/dist/manifests/` | yes: only `deprecated` by hand |
| `packages/core/src/lens.js` | The glass lens: a displacement map per `.lens` element at its size and corner radius, following elements added or resized later, with `data-lens` on the root (on in Chromium, off where the reader asks for less transparency). Every site page loads it from `apps/docs/shared/site.js`; people link its copy, `packages/core/dist/js/nowind.lens.js` | yes |
| `packages/core/src/theme/*.manifest.json`, `packages/core/generated/theme/*.manifest.json`, `packages/core/generated/nowind.manifest.json` | What each token or class is, how it is derived, what to use it for | see [Manifests](#manifests) |

## Manifests

Manifests: [`packages/core/generated/theme/theme.typography.manifest.json`](../generated/theme/theme.typography.manifest.json), [`packages/core/generated/theme/theme.space.manifest.json`](../generated/theme/theme.space.manifest.json), [`packages/core/generated/theme/theme.shadows.manifest.json`](../generated/theme/theme.shadows.manifest.json), [`packages/core/generated/nowind.manifest.json`](../generated/nowind.manifest.json) and [`packages/catalogs/dist/components.manifest.json`](../../catalogs/dist/components.manifest.json) are written by their scripts; change the script, not the file. These are hand-written; update them in the same change as their CSS:

- [`packages/core/src/theme/theme.colors.manifest.json`](theme/theme.colors.manifest.json): palettes, families, contrast, roles, and each library family's `solidLabel`.
- [`packages/core/src/theme/theme.geometry.manifest.json`](theme/theme.geometry.manifest.json): `--F` inputs, derived lengths, radius, container, breakpoints.
- [`packages/core/src/theme/theme.type-roles.manifest.json`](theme/theme.type-roles.manifest.json): every type role, its size, line-height factor and Massimo source.
- [`packages/core/src/theme/theme.behaviour.manifest.json`](theme/theme.behaviour.manifest.json): the behaviour contract, what each interactive element does in each state and how the change moves.

`node tooling/checks/check.mjs` also fails when a theme token is in no manifest: name it, or give its family a pattern (`{a,b}` for a set, `{name}` for any part, `-N` for a number) as the colour and type manifests do.
