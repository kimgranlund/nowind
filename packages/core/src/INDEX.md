# packages/core/src: index

What each file in `packages/core/src/` is, and whether it is edited by hand. The routes and rules for working here are in [`packages/core/src/CONTEXT.md`](CONTEXT.md).

## Files

| Path | What it is | Edit by hand? |
|---|---|---|
| `packages/core/src/`, `packages/core/generated/` | The two source folders. `packages/core/src/` holds what is written by hand: the theme entry, the fonts and `packages/core/src/theme/` (colours, geometry, type roles, their manifests). `packages/core/generated/` holds what the scripts write: the layers and packs, `packages/core/generated/classes.md`, the class and component manifests, the DTCG tokens (`packages/core/generated/nowind.tokens.json`), and `packages/core/generated/theme/` (the scales, shadows, motion and materials, and the copied colour library). Nothing in `packages/core/generated/` is edited by hand; `packages/core/dist/` is what people link | see each row |
| `packages/core/src/theme.css` | Entry: the layer order, then the theme groups, each imported into the `nowind.theme` layer, from `packages/core/src/theme/` and `packages/core/generated/theme/` | yes |
| `packages/core/src/fonts/` | Paper Mono's variable file and its licence, which Google Fonts doesn't serve; `tooling/build/bundle.mjs` copies them to `packages/core/dist/fonts/` | no: a new version replaces both |
| `packages/core/src/fonts.css` | The web fonts: the Google Fonts import, the Inter Field face and the Paper Mono faces, kept out of the theme so the bundle makes no external request; copied to `packages/core/dist/nowind.fonts.css` | yes |
| `packages/core/src/theme/theme.colors.css` | The inherited default border and page background, colour usage roles for every palette, Radix companions, shadows | yes |
| `packages/core/src/theme/theme.geometry.css` | `--F` geometry, radius, container, breakpoints. At the root `--F` is `var(--text-base)`, so geometry is fluid; `.scope` sets `--F: 1em` | yes |
| `packages/core/src/theme/theme.type-roles.css` | Type roles (`--heading-md`, `--heading-md--line-height`, …) | yes |
| `packages/core/src/theme/tokens.lock.json` | The released token interface, append-only: every input and public token the manifests' `interface` blocks have marked, and `deprecated` (`{token, since, use, removeIn}`), the only way one leaves. `node tooling/checks/check.mjs --lock-tokens` adds what is newly marked and never removes a name; `tooling/build/runtime.mjs` ships it in `packages/core/dist/manifests/` | yes: only `deprecated` by hand |
| `packages/core/src/names.lock.json` | The stable packages' released names, append-only: every class with its variants, by the file that ships it, every export, attribute, `dist` file and command, and `deprecated` (`{kind, name, since, use, removeIn}`), the only way one leaves (README.md, Stability) | only through `node tooling/checks/check.mjs --lock-names`, and `deprecated` by hand |
| `packages/core/src/lens.js` | The glass lens: a displacement map per `.lens` element at its size and corner radius, following elements added or resized later, with `data-lens` on the root (on in Chromium, off where the reader asks for less transparency). Every site page loads it from `apps/docs/shared/site.js`; people link its copy, `packages/core/dist/js/nowind.lens.js` | yes |
| `packages/core/src/signals.js`, `packages/core/src/signals.d.ts` | Signals and their types: `signal`, `computed`, `effect`, `batch`, `adapt`, `createStore`, `each` and `hydrate`. The type file says when an effect runs. It imports nothing, the CSS never needs it, and people import its copy, `packages/core/dist/js/nowind.signals.js`, as `@nowind-ui/core/signals` | yes |
| `packages/core/src/theme/*.manifest.json`, `packages/core/generated/theme/*.manifest.json`, `packages/core/generated/nowind.manifest.json` | What each token or class is, how it is derived, what to use it for | see [Manifests](CONTEXT.md#manifests) |
