# src: the theme

`src/` holds what is written by hand: the theme entry, the fonts, the glass lens and `src/theme/` (colours, geometry, type roles, their manifests and the token lock). This contract also holds the rows of `generated/theme/`, which the theme scripts write from it. Rules for every task are in the root [`AGENTS.md`](../AGENTS.md#rules-for-every-task).

| Task | Read next | Load when |
|---|---|---|
| Change a token, a palette, a font or a manifest | Its row below, then [`src/INSTRUCTIONS.md`](INSTRUCTIONS.md) | Before any edit here |
| Name a token, class or variant | [`src/INSTRUCTIONS.md`, Naming](INSTRUCTIONS.md#naming) | Adding or renaming one |
| Add a palette or a type role, or change faces, weights, tracking or leading | [`src/CONTRIBUTING.md`](CONTRIBUTING.md) | Doing one of those |
| Regenerate what follows the theme | [After a change](../tooling/build/CONTEXT.md#after-a-change) | After any token change |

Then check the result in `site/specimen.html` through the dev server (`node scripts/serve.mjs`, port 8765); browsers block reading stylesheets from `file://`, and the server turns caching off so an edited stylesheet and its imports reload fresh. The `specimen` entry in `.claude/launch.json` starts it.

## Files

| Path | What it is | Edit by hand? |
|---|---|---|
| `src/`, `generated/` | The two source folders. `src/` holds what is written by hand: the theme entry, the fonts and `src/theme/` (colours, geometry, type roles, their manifests). `generated/` holds what the scripts write: the layers and packs, `generated/classes.md`, the class and component manifests, the DTCG tokens (`generated/nowind.tokens.json`), and `generated/theme/` (the scales, shadows, motion and materials, and the copied colour library). Nothing in `generated/` is edited by hand; `dist/` is what people link | see each row |
| `src/theme.css` | Entry: imports the theme groups from `src/theme/` and `generated/theme/` | yes |
| `src/fonts.css` | The web fonts: the Google Fonts import and the Inter Field face, kept out of the theme so the bundle makes no external request; copied to `dist/nowind.fonts.css` | yes |
| `src/theme/theme.colors.css` | Colour usage roles for every palette, Radix companions, shadows | yes |
| `src/theme/colors-semantic/*.css` | One file per palette: steps, alpha steps, contrast | yes |
| `src/theme/theme.geometry.css` | `--F` geometry, radius, container, breakpoints. At the root `--F` is `var(--text-base)`, so geometry is fluid; `.scope` sets `--F: 1em` | yes |
| `src/theme/theme.type-roles.css` | Type roles (`--heading-md`, `--heading-md--line-height`, …) | yes |
| `src/theme/tokens.lock.json` | The released token interface, append-only: every input and public token the manifests' `interface` blocks have marked, and `deprecated` (`{token, since, use, removeIn}`), the only way one leaves. `node tooling/checks/check.mjs --lock-tokens` adds what is newly marked and never removes a name; `tooling/build/runtime.mjs` ships it in `dist/manifests/` | yes: only `deprecated` by hand |
| `src/lens.js` | The glass lens: a displacement map per `.lens` element at its size and corner radius, following elements added or resized later, with `data-lens` on the root (on in Chromium, off where the reader asks for less transparency). Every site page loads it from `site/shared/site.js`; people link its copy, `dist/js/nowind.lens.js` | yes |
| `src/theme/*.manifest.json`, `generated/theme/*.manifest.json`, `generated/nowind.manifest.json` | What each token or class is, how it is derived, what to use it for | see [Manifests](#manifests) |
| `generated/theme/colors-raw/` | The radix-hct-colors library; its alpha steps re-solved by `tooling/build/alpha.mjs` | no, copied in, then `tooling/build/alpha.mjs` |
| `generated/theme/theme.shadows.css` | Compound shadows (casts and recesses) after Massimo | no, `tooling/build/shadows.mjs` |
| `generated/theme/theme.motion.css` | Spring easings (CSS `linear()`) and durations after Massimo | no, `tooling/build/motion.mjs` |
| `generated/theme/theme.materials.css` | Material paint roles and glass faces after Massimo | no, `tooling/build/materials.mjs` |
| `generated/theme/theme.typography.css`, `generated/theme/theme.space.css` | Fluid Utopia scales, faces, weights, leading, tracking | no, `tooling/build/utopia.mjs` |

## Manifests

Manifests: [`generated/theme/theme.typography.manifest.json`](../generated/theme/theme.typography.manifest.json), [`generated/theme/theme.space.manifest.json`](../generated/theme/theme.space.manifest.json), [`generated/theme/theme.shadows.manifest.json`](../generated/theme/theme.shadows.manifest.json), [`generated/nowind.manifest.json`](../generated/nowind.manifest.json) and [`packages/catalogs/dist/components.manifest.json`](../packages/catalogs/dist/components.manifest.json) are written by their scripts; change the script, not the file. These are hand-written; update them in the same change as their CSS:

- [`src/theme/theme.colors.manifest.json`](theme/theme.colors.manifest.json): palettes, families, contrast, roles, and each library family's `solidLabel`.
- [`src/theme/theme.geometry.manifest.json`](theme/theme.geometry.manifest.json): `--F` inputs, derived lengths, radius, container, breakpoints.
- [`src/theme/theme.type-roles.manifest.json`](theme/theme.type-roles.manifest.json): every type role, its size, line-height factor and Massimo source.
- [`src/theme/theme.behaviour.manifest.json`](theme/theme.behaviour.manifest.json): the behaviour contract, what each interactive element does in each state and how the change moves.

`node tooling/checks/check.mjs` also fails when a theme token is in no manifest: name it, or give its family a pattern (`{a,b}` for a set, `{name}` for any part, `-N` for a number) as the colour and type manifests do.
