# @nowind-ui/components

> **Experimental.** This package may break in a minor release; the [changelog](https://github.com/kimgranlund/nowind/blob/main/CHANGELOG.md) says what changed. Pin an exact version. The CSS it draws with, `nowind-ui`, is stable ([Stability](https://github.com/kimgranlund/nowind#stability)).

[Nowind](https://kimgranlund.github.io/nowind/)'s component contracts as data: what each component accepts (its props) and renders (its parts, with a class set per variant), with the JSON Schemas they pass and the modules that draw them. No dependencies.

**Agents:** start at [`llms.txt`](https://cdn.jsdelivr.net/npm/@nowind-ui/components@0.50.0/llms.txt) (and [`agents.json`](https://cdn.jsdelivr.net/npm/@nowind-ui/components@0.50.0/agents.json), the same as data): what to load, every registry, whole example pages, the rules and the lint, with no install.

```bash
npm install @nowind-ui/components
```

| Import | File |
|---|---|
| `@nowind-ui/components/components/<id>.json` | One contract per component |
| `@nowind-ui/components/schema/<kind>.schema.json` | The component schema and the definitions every kind shares |
| `@nowind-ui/components/lib/render.mjs` | `render(contract, props)`: a contract drawn as an HTML string, no DOM |
| `@nowind-ui/components/lib/chart-geometry.mjs` | The chart and table geometry a contract's `derive` reads |
| `@nowind-ui/components/lib/schema.mjs` | The small JSON Schema validator the contracts and the A2UI runtime share |
| `@nowind-ui/components/lib/icons.mjs` | `inlineIcons(html, icons)`: Phosphor font icons swapped for inline SVG, for pages where the font can't load |
| `@nowind-ui/components/icons/<name>.js`, `/icons/index.js` | One ES module per icon the contracts and trees draw, and all of them as `icons` |
| `@nowind-ui/components/index.json` | Every contract id with its file, the schemas, modules, types and icons |
| `@nowind-ui/components/types.d.ts` | Each contract's props and each A2UI node, as TypeScript |

The markup uses Nowind's classes, so a page needs Nowind's CSS (`nowind-ui`).

From the CDN, with no install:

```js
const button = await (await fetch("https://cdn.jsdelivr.net/npm/@nowind-ui/components@0.50.0/components/button.json")).json();
import { render } from "https://cdn.jsdelivr.net/npm/@nowind-ui/components@0.50.0/lib/render.mjs";
document.querySelector("#app").innerHTML = render(button, { label: "Save", tone: "primary" });
```

Its source is in the [Nowind repository](https://github.com/kimgranlund/nowind) (`packages/components/`); [CHANGELOG.md](https://github.com/kimgranlund/nowind/blob/main/CHANGELOG.md) lists what changed. MIT.
