# @nowind-ui/a2ui

The A2UI runtime for [Nowind](https://kimgranlund.github.io/nowind/): a `Surface` takes A2UI messages, checks them against the catalog, draws each component from its Nowind contract, writes bound fields back to the data model and sends actions. It ships with its catalog and the components manifest, and installs `@nowind-ui/components` and `@nowind-ui/catalogs`, which they come from. It was `nowind-a2ui` until 0.47.0.

**Agents:** start at [`llms.txt`](https://cdn.jsdelivr.net/npm/@nowind-ui/a2ui@0.48.0/llms.txt) (and [`agents.json`](https://cdn.jsdelivr.net/npm/@nowind-ui/a2ui@0.48.0/agents.json), the same as data): what to load, every registry, whole example pages, the rules and the lint, with no install.

The runtime draws Nowind classes, so the page needs Nowind's CSS: install `nowind-ui` (or `@nowind-ui/core`, its optional peer) beside it, or link the stylesheet from the CDN.

```bash
npm install @nowind-ui/a2ui nowind-ui
```

```js
import "nowind-ui";
import { loadCatalog, Surface } from "@nowind-ui/a2ui";
const lib = await loadCatalog();
const surface = new Surface(document.querySelector("#app"), lib, { onAction: (a) => console.log(a) });
```

Or from the CDN, with no install:

```js
import { loadCatalog, Surface } from "https://cdn.jsdelivr.net/npm/@nowind-ui/a2ui@0.48.0/dist/js/a2ui.bundle.js";
```

| Import | File |
|---|---|
| `@nowind-ui/a2ui` | The runtime in one file with no imports (`dist/js/a2ui.bundle.js`), with its types |
| `@nowind-ui/a2ui/modules` | The same runtime as separate modules (`dist/js/a2ui.js`), with its types |
| `@nowind-ui/a2ui/components.index.json`, `/chooser.json` | The components index and the chooser, for an agent picking a part |
| `@nowind-ui/a2ui/components.d.ts` | Each A2UI node and each contract's props, as TypeScript |
| `@nowind-ui/a2ui/catalog.json` | The full catalog, every contract embedded, with the pattern, block and widget surfaces and each contract's docs, for an agent writing surfaces |
| `@nowind-ui/a2ui/catalog.runtime.json` | Only what drawing reads; `loadCatalog()` loads it by default, from beside the runtime |
| `@nowind-ui/a2ui/components.manifest.json` | Every component, pattern and block: summary, use, avoid, docs page and the classes its examples use |

`loadCatalog()` finds its catalog one folder up from the runtime, so keep `dist/` as it is. Pass the full catalog's URL to `loadCatalog` when a page needs the patterns, blocks and widgets.

Its source is in the [Nowind repository](https://github.com/kimgranlund/nowind) (`packages/a2ui/src/a2ui.js`); [CHANGELOG.md](https://github.com/kimgranlund/nowind/blob/main/CHANGELOG.md) lists what changed. MIT.
