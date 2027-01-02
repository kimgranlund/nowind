# @nowind-ui/catalogs

> **Experimental.** This package may break in a minor release; the [changelog](https://github.com/kimgranlund/nowind/blob/main/CHANGELOG.md) says what changed. Pin an exact version. The CSS it draws with, `nowind-ui`, is stable ([Stability](https://github.com/kimgranlund/nowind#stability)).

[Nowind](https://nowind.nonoun.io/)'s A2UI catalogs, written from its contracts, and the components manifest an agent reads to pick a component. No dependencies.

**Agents:** start at [`llms.txt`](https://cdn.jsdelivr.net/npm/@nowind-ui/catalogs@1.13.0/llms.txt) (and [`agents.json`](https://cdn.jsdelivr.net/npm/@nowind-ui/catalogs@1.13.0/agents.json), the same as data): what to load, every registry, whole example pages, the rules and the lint, with no install.

```bash
npm install @nowind-ui/catalogs
```

| Import | File |
|---|---|
| `@nowind-ui/catalogs/catalog.json` | The full catalog, every contract embedded, with the pattern, block and widget surfaces and each contract's docs, for an agent writing surfaces |
| `@nowind-ui/catalogs/catalog.runtime.json` | Only what drawing reads |
| `@nowind-ui/catalogs/components.index.json` | One short record per component, pattern, block and widget, small enough for a prompt: purpose, props, an example root node and its children, what to load, links |
| `@nowind-ui/catalogs/chooser.json` | Which part for which job, by kind of page |
| `@nowind-ui/catalogs/components.manifest.json` | Each component, pattern, block and widget with its summary, usage guidance, Docs page and example classes |

Match each chooser job’s `kind` and `use` to `kind` and `id` in the index. For example, the Calendar component and Calendar widget both use `calendar`. The kind tells you which one to load. Read `when` on each entry in `instead` to decide whether to switch.

- For a component, use its mapped `a2ui` name when drawing it. The component ID `checkbox` maps to `CheckBox` and its Docs page is `form-controls`.
- For a pattern, follow its index entry to the catalog surface.
- If `kind` is `docs`, resolve `docs` against the index’s `roots.docs`. For example, Textarea points to Rich text for further reading. Keep that link out of the component list.

Use `[item.example, ...(item.exampleChildren ?? [])]` as the flat components array for one component example. It starts at `root`. Rename IDs and their references when combining examples. An `icons` flag means at least one rendered example uses Phosphor.

## Run a pattern, block or widget

Open the full catalog for the same version as the index. The smaller runtime catalog omits examples. Select by kind and ID, then follow the entry’s `surface` pointer. This Node example prepares the input for Sign in.

```js
const index = require("@nowind-ui/catalogs/components.index.json");
const catalog = require("@nowind-ui/catalogs/catalog.json");
const item = index.items.find(x => x.kind === "pattern" && x.id === "sign-in");
const { components, data } = catalog.patterns[item.id];
const input = { surfaceId: item.id, components, data };
```

Dashboard works the same way with `catalog.blocks.dashboard`. Its page header has already expanded into individual nodes. For a weather card, take `components` from `catalog.widgets.weather.sizes.medium` and `data` from `catalog.widgets.weather`. The other sizes are `small` and `large`.

To edit Sign in, resolve `item.contract` against `index.roots.contract.pattern`. That source tree uses component contract IDs. To find the components a surface actually uses, read each expanded node’s `component` and match it to the index’s `a2ui` field. For example, `CheckBox` maps to the contract ID `checkbox`. A node’s `id` names one instance within a surface. HTML IDs connect elements within a document.

Each slug in `uses` opens a reading link under `roots.docs`. For example, `form-controls` opens `site/docs/c-form-controls.html`, which covers several controls.

From the CDN, with no install: `https://cdn.jsdelivr.net/npm/@nowind-ui/catalogs@1.13.0/dist/components.index.json`, `https://cdn.jsdelivr.net/npm/@nowind-ui/catalogs@1.13.0/dist/chooser.json` and `https://cdn.jsdelivr.net/npm/@nowind-ui/catalogs@1.13.0/dist/nowind.catalog.json`.

The runtime that draws them is `@nowind-ui/a2ui`.

Its source is in the [Nowind repository](https://github.com/kimgranlund/nowind) (`packages/catalogs/`); [CHANGELOG.md](https://github.com/kimgranlund/nowind/blob/main/CHANGELOG.md) lists what changed. MIT.
