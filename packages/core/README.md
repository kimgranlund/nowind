# @nowind-ui/core

[Nowind](https://kimgranlund.github.io/nowind/)'s CSS: theme tokens and utility classes with Tailwind v4 names where they overlap, fluid geometry and Radix colours, with the fonts, the manifests, the DTCG tokens and VS Code's class data. No build step, no dependencies.

```bash
npm install @nowind-ui/core
```

```css
@import "@nowind-ui/core/fonts.css";
@import "@nowind-ui/core";
```

Or link it from a CDN:

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@nowind-ui/core@0.47.0/dist/nowind.fonts.css">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@nowind-ui/core@0.47.0/dist/nowind.min.css">
```

Its exports are `nowind-ui`'s but the tools: the purge, the lint and the build plugins are in `@nowind-ui/tools`. Most people install `nowind-ui`, which ships both.

Its source is in the [Nowind repository](https://github.com/kimgranlund/nowind) (`packages/core/`); the [README](https://github.com/kimgranlund/nowind#readme) is the full guide and [CHANGELOG.md](https://github.com/kimgranlund/nowind/blob/main/CHANGELOG.md) lists what changed. MIT.
