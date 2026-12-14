# @nowind-ui/catalogs

[Nowind](https://kimgranlund.github.io/nowind/)'s A2UI catalogs, written from its contracts, and the components manifest an agent reads to pick a component. No dependencies.

```bash
npm install @nowind-ui/catalogs
```

| Import | File |
|---|---|
| `@nowind-ui/catalogs/catalog.json` | The full catalog, every contract embedded, with the pattern, block and widget surfaces and each contract's docs, for an agent writing surfaces |
| `@nowind-ui/catalogs/catalog.runtime.json` | Only what drawing reads |
| `@nowind-ui/catalogs/components.manifest.json` | Every component, pattern and block: summary, use, avoid, docs page and the classes its examples use |

The runtime that draws them is `@nowind-ui/a2ui`.

Its source is in the [Nowind repository](https://github.com/kimgranlund/nowind) (`packages/catalogs/`); [CHANGELOG.md](https://github.com/kimgranlund/nowind/blob/main/CHANGELOG.md) lists what changed. MIT.
