# src: how to add to the theme

Contents: [Adding a palette](#adding-a-palette) · [Adding a type role](#adding-a-type-role) · [Changing faces, weights, tracking or leading](#changing-faces-weights-tracking-or-leading)

## Adding a palette

1. Copy a file in `packages/core/src/theme/colors-semantic/`, rename the prefix and the family, and set `--{name}-contrast` from the family's `solidLabel`, recorded under `library.solidLabel.families` in [`packages/core/src/theme/theme.colors.manifest.json`](theme/theme.colors.manifest.json): light in both modes → `var(--{name}-contrast-white)`, dark in both → `var(--{name}-contrast-black)`, light then dark → `light-dark(var(--{name}-contrast-white), var(--{name}-contrast-black))`.
2. Import it in `packages/core/src/theme/theme.colors.css` and copy one palette's companion and role block with the new name.
3. Add it to `palettes` in `packages/core/src/theme/theme.colors.manifest.json`.
4. Run `node tooling/build/utilities.mjs`, `node tooling/build/bundle.mjs` and `node tooling/checks/check.mjs`. The specimen finds it by itself.

## Adding a type role

1. In `packages/core/src/theme/theme.type-roles.css`, add `--{role}` pointing at a size (`var(--text-lg)`), and its companions: `--{role}--line-height`, `--{role}--font-weight`, `--{role}--font-family`, plus `--{role}--letter-spacing`, `--font-variant-numeric`, `--text-transform` or `--font-style` when the role needs them. Line height follows `calc(var(--{role}) * (1 + k/2) - 3k px)`; the manifest lists each k.
2. Add the role to `roles` in [`packages/core/src/theme/theme.type-roles.manifest.json`](theme/theme.type-roles.manifest.json).
3. Run `node tooling/build/utilities.mjs`, `node tooling/build/bundle.mjs` and `node tooling/checks/check.mjs`. The generator finds any `--{role}--font-family` and writes `text-{role}`.

A role needs no entry in the size contract (`sizeContract`): the contract holds examples to sizes (`text-sm`, `text-lg`), and a role class names a role, so examples don't use it. Check first that the role isn't already there (`roles` in the manifest).

## Changing faces, weights, tracking or leading

These live in the CSS template inside `tooling/build/utopia.mjs`, not in `packages/core/generated/theme/theme.typography.css`, which that script overwrites. Edit the template, then run all four scripts in order.
