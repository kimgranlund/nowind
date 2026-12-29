# @nowind-ui/catalogs

> **Experimental.** This package may break in a minor release; the [changelog](https://github.com/kimgranlund/nowind/blob/main/CHANGELOG.md) says what changed. Pin an exact version. The CSS it draws with, `nowind-ui`, is stable ([Stability](https://github.com/kimgranlund/nowind#stability)).

[Nowind](https://nowind.nonoun.io/)'s A2UI catalogs, written from its contracts, and the components manifest an agent reads to pick a component. No dependencies.

**Agents:** start at [`llms.txt`](https://cdn.jsdelivr.net/npm/@nowind-ui/catalogs@1.11.1/llms.txt) (and [`agents.json`](https://cdn.jsdelivr.net/npm/@nowind-ui/catalogs@1.11.1/agents.json), the same as data): what to load, every registry, whole example pages, the rules and the lint, with no install.

```bash
npm install @nowind-ui/catalogs
```

| Import | File |
|---|---|
| `@nowind-ui/catalogs/catalog.json` | The full catalog, every contract embedded, with the pattern, block and widget surfaces and each contract's docs, for an agent writing surfaces |
| `@nowind-ui/catalogs/catalog.runtime.json` | Only what drawing reads |
| `@nowind-ui/catalogs/components.index.json` | One short record per component, pattern, block and widget, small enough for a prompt: purpose, props, an example root node and its children, what to load, links |
| `@nowind-ui/catalogs/chooser.json` | Which part for which job, by kind of page |
| `@nowind-ui/catalogs/components.manifest.json` | Every component, pattern and block: summary, use, avoid, docs page and the classes its examples use |

Use `[item.example, ...(item.exampleChildren ?? [])]` as the flat components array for one component example. It starts at `root`. Rename IDs and their references when combining examples. An `icons` flag means at least one rendered example uses Phosphor.

From the CDN, with no install: `https://cdn.jsdelivr.net/npm/@nowind-ui/catalogs@1.11.1/dist/components.index.json`, `https://cdn.jsdelivr.net/npm/@nowind-ui/catalogs@1.11.1/dist/chooser.json` and `https://cdn.jsdelivr.net/npm/@nowind-ui/catalogs@1.11.1/dist/nowind.catalog.json`.

The runtime that draws them is `@nowind-ui/a2ui`.

Its source is in the [Nowind repository](https://github.com/kimgranlund/nowind) (`packages/catalogs/`); [CHANGELOG.md](https://github.com/kimgranlund/nowind/blob/main/CHANGELOG.md) lists what changed. MIT.
