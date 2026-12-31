# @nowind-ui/components

> **Experimental.** This package may break in a minor release; the [changelog](https://github.com/kimgranlund/nowind/blob/main/CHANGELOG.md) says what changed. Pin an exact version. The CSS it draws with, `nowind-ui`, is stable ([Stability](https://github.com/kimgranlund/nowind#stability)).

[Nowind](https://nowind.nonoun.io/)'s component contracts as data: what each component accepts (its props) and renders (its parts, with a class set per variant), with the JSON Schemas they pass and the modules that draw them. No dependencies.

**Agents:** start at [`llms.txt`](https://cdn.jsdelivr.net/npm/@nowind-ui/components@1.12.0/llms.txt) (and [`agents.json`](https://cdn.jsdelivr.net/npm/@nowind-ui/components@1.12.0/agents.json), the same as data): what to load, every registry, whole example pages, the rules and the lint, with no install.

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

Every Image needs an `alt` prop. Describe what the image tells the reader. For a decorative image, pass `alt: ""`. The raw HTML renderer still emits `alt=""` for callers that omit the prop. The generated types and A2UI validation require it.

## Load the component index

With npm, load `@nowind-ui/components/index.json`. The entries in `pathFields` describe the paths to contracts, schemas, modules, types and icons. For an npm specifier, use `index.npmOverrides?.[path] ?? index.package + "/" + path`. For example, `dist/icons/index.js` ships as `@nowind-ui/components/icons/index.js` and `dist/types.d.ts` as `@nowind-ui/components/types.d.ts`.

Each component has a versioned CDN `url` you can open directly. To load Button from the same host as the index, resolve its `file` from the package root.

```js
const response = await fetch("https://cdn.jsdelivr.net/npm/@nowind-ui/components@1.12.0/dist/index.json");
const index = await response.json();
const base = new URL(index.base ?? "../", response.url);
const button = index.components.find(item => item.id === "button");
const contract = await (await fetch(new URL(button.file, base))).json();
```

For earlier indexes without `base`, use `../` from `dist/index.json`. For npm, use the package name and the two exported subpaths above if the index omits them.

The markup uses Nowind's classes, so a page needs Nowind's CSS (`nowind-ui`).

From the CDN, with no install:

```js
const button = await (await fetch("https://cdn.jsdelivr.net/npm/@nowind-ui/components@1.12.0/components/button.json")).json();
import { render } from "https://cdn.jsdelivr.net/npm/@nowind-ui/components@1.12.0/lib/render.mjs";
document.querySelector("#app").innerHTML = render(button, { label: "Save", tone: "primary" });
```

Its source is in the [Nowind repository](https://github.com/kimgranlund/nowind) (`packages/components/`); [CHANGELOG.md](https://github.com/kimgranlund/nowind/blob/main/CHANGELOG.md) lists what changed. MIT.
