# nowind-a2ui

The A2UI runtime for [Nowind](https://kimgranlund.github.io/nowind/): a `Surface` takes A2UI messages, checks them against the catalog, draws each component from its Nowind contract, writes bound fields back to the data model and sends actions. It ships with its catalog and the components manifest. No dependencies.

The runtime draws Nowind classes, so the page needs Nowind's CSS: install `nowind-ui` beside it, or link the stylesheet from the CDN.

```bash
npm install nowind-a2ui nowind-ui
```

```js
import "nowind-ui";
import { loadCatalog, Surface } from "nowind-a2ui";
const lib = await loadCatalog();
const surface = new Surface(document.querySelector("#app"), lib, { onAction: (a) => console.log(a) });
```

Or from the CDN, with no install:

```js
import { loadCatalog, Surface } from "https://cdn.jsdelivr.net/npm/nowind-a2ui@0.47.0/dist/js/a2ui.bundle.js";
```

| Import | File |
|---|---|
| `nowind-a2ui` | The runtime in one file with no imports (`dist/js/a2ui.bundle.js`), with its types |
| `nowind-a2ui/modules` | The same runtime as separate modules (`dist/js/a2ui.js`), with its types |
| `nowind-a2ui/catalog.json` | The full catalog, every contract embedded, with the pattern, block and widget surfaces and each contract's docs, for an agent writing surfaces |
| `nowind-a2ui/catalog.runtime.json` | Only what drawing reads; `loadCatalog()` loads it by default, from beside the runtime |
| `nowind-a2ui/components.manifest.json` | Every component, pattern and block: summary, use, avoid, docs page and the classes its examples use |

`loadCatalog()` finds its catalog one folder up from the runtime, so keep `dist/` as it is. Pass the full catalog's URL to `loadCatalog` when a page needs the patterns, blocks and widgets.

Its source is in the [Nowind repository](https://github.com/kimgranlund/nowind) (`packages/a2ui/src/a2ui.js`); [CHANGELOG.md](https://github.com/kimgranlund/nowind/blob/main/CHANGELOG.md) lists what changed. MIT.
