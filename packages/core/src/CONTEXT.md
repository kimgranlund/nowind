# packages/core/src: the theme

`packages/core/src/` holds what is written by hand: the theme entry, the fonts, the glass lens, Signals (`packages/core/src/signals.js`) and `packages/core/src/theme/` (colours, geometry, type roles, their manifests and the token lock). The rows of `packages/core/generated/theme/`, which the theme scripts write from it, are in [`packages/core/INDEX.md`](../INDEX.md#built-files). Rules for every task are in the root [`AGENTS.md`](../../../AGENTS.md#rules-for-every-task).

| Task | Read next | Load when |
|---|---|---|
| Change a token, a palette, a font or a manifest | Its row in [`INDEX.md`](INDEX.md#files), then [`packages/core/src/INSTRUCTIONS.md`](INSTRUCTIONS.md) | Before any edit here |
| Name a token, class or variant | [`packages/core/src/INSTRUCTIONS.md`, Naming](INSTRUCTIONS.md#naming) | Adding or renaming one |
| Add a palette or a type role, or change faces, weights, tracking or leading | [`packages/core/src/CONTRIBUTING.md`](CONTRIBUTING.md) | Doing one of those |
| Give a new token its utility classes (`rounded-*`, `shadow-*`) | `tooling/build/utilities.mjs`, which writes every utility class from the tokens (run as [After a change](../../../tooling/build/CONTEXT.md#after-a-change) says), then [Naming](INSTRUCTIONS.md#naming) for the class name | Adding a token people use from a class |
| Regenerate what follows the theme | [After a change](../../../tooling/build/CONTEXT.md#after-a-change) | After any token change |

Then check the result in `apps/docs/specimen.html` through the dev server (`node apps/playground/serve.mjs`, port 8765); browsers block reading stylesheets from `file://`, and the server turns caching off so an edited stylesheet and its imports reload fresh. The `specimen` entry in `.claude/launch.json` starts it.

## Linked controls

Use `data-spacing="linked"` for a new theme. The geometry manifest's `linked` record owns the vocabulary, input defaults and classic equivalents. Recompute derived lengths on the control, scope or tier that changes the inputs. Keep unconfigured layouts and literal step utilities stable. Verify the shared cases with the built stylesheet (see the core index).

## Manifests

Manifests: [`packages/core/generated/theme/theme.typography.manifest.json`](../generated/theme/theme.typography.manifest.json), [`packages/core/generated/theme/theme.space.manifest.json`](../generated/theme/theme.space.manifest.json), [`packages/core/generated/theme/theme.shadows.manifest.json`](../generated/theme/theme.shadows.manifest.json), [`packages/core/generated/nowind.manifest.json`](../generated/nowind.manifest.json) and [`packages/catalogs/dist/components.manifest.json`](../../catalogs/dist/components.manifest.json) are written by their scripts; change the script, not the file. These are hand-written; update them in the same change as their CSS:

- [`packages/core/src/theme/theme.colors.manifest.json`](theme/theme.colors.manifest.json): palettes, families, contrast, roles, and each library family's `solidLabel`.
- [`packages/core/src/theme/theme.geometry.manifest.json`](theme/theme.geometry.manifest.json): `--F` inputs, derived lengths, radius, container, breakpoints.
- [`packages/core/src/theme/theme.type-roles.manifest.json`](theme/theme.type-roles.manifest.json): every type role, its size, line-height factor and Massimo source.
- [`packages/core/src/theme/theme.behaviour.manifest.json`](theme/theme.behaviour.manifest.json): the behaviour contract, what each interactive element does in each state and how the change moves.

`node tooling/checks/check.mjs` also fails when a theme token is in no manifest: name it, or give its family a pattern (`{a,b}` for a set, `{name}` for any part, `-N` for a number) as the colour and type manifests do.
