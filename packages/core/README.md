# @nowind-ui/core

[Nowind](https://nowind.nonoun.io/)'s CSS: theme tokens and utility classes with Tailwind v4 names where they overlap, fluid geometry and Radix colours, with the fonts, the manifests, the DTCG tokens and VS Code's class data. No build step, no dependencies.

**Agents:** start at [`llms.txt`](https://cdn.jsdelivr.net/npm/@nowind-ui/core@1.11.1/llms.txt) (and [`agents.json`](https://cdn.jsdelivr.net/npm/@nowind-ui/core@1.11.1/agents.json), the same as data): what to load, every registry, whole example pages, the rules and the lint, with no install.

```bash
npm install @nowind-ui/core
```

```css
@import "@nowind-ui/core/fonts.css";
@import "@nowind-ui/core";
```

Or link it from a CDN:

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@nowind-ui/core@1.11.1/dist/nowind.fonts.css">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@nowind-ui/core@1.11.1/dist/nowind.min.css">
```

| Import | File |
|---|---|
| `@nowind-ui/core` or `/core.css` | The core stylesheet (`dist/nowind.min.css`) |
| `/fonts.css`, `/fonts.local.css` | The web fonts, from Google or from `dist/fonts/` |
| `/roles.css`, `/recipes.css`, `/all.css`, `/classless.css` | The packs, all in one, or the classless preset |
| `/manifests/*` | The manifests, with `index.json`; `tokens.registry.json` for agents |
| `/tokens.json` | The tokens as W3C DTCG JSON |
| `/signals` | Signals: values, computed values, effects, a checked store for a page's own state and lists that keep their rows. Optional, with types |
| `/llms.txt`, `/agents.json` | The agent entry files |

`/signals` is this package's alone. The rest of its exports are `nowind-ui`'s but the tools: the purge, the lint, the lookup (`find`), the `nowind` command and the build plugins are in `@nowind-ui/tools`. Most people install `nowind-ui`, which ships both.

**Stable** from 1.0.0: its names leave only in a major release, deprecated first ([Stability](https://github.com/kimgranlund/nowind#stability)).

Its source is in the [Nowind repository](https://github.com/kimgranlund/nowind) (`packages/core/`); the [README](https://github.com/kimgranlund/nowind#readme) is the full guide and [CHANGELOG.md](https://github.com/kimgranlund/nowind/blob/main/CHANGELOG.md) lists what changed. MIT.
