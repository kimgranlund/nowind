# packages/catalogs: the A2UI catalogs and the components manifest

`packages/catalogs/` is the npm package `@nowind-ui/catalogs`. Everything under `packages/catalogs/dist/` is written by the scripts, never by hand, and never committed (`npm run build` builds it): `tooling/build/a2ui.mjs` writes the three catalogs from the contracts in [`packages/components/CONTEXT.md`](../components/CONTEXT.md) and [`packages/patterns/CONTEXT.md`](../patterns/CONTEXT.md), and `apps/docs/build/templates.py` the components manifest.

| Task | Read next | Load when |
|---|---|---|
| Change what a catalog holds | [`tooling/build/CONTEXT.md`](../../tooling/build/CONTEXT.md) | Before the edit: change `tooling/build/a2ui.mjs` or the contracts, never a file here |
| Find what a file here is | [Files](#files) | Before editing it |

## Files

| Path | What it is | Edit by hand? |
|---|---|---|
| `packages/catalogs/package.json`, `packages/catalogs/README.md`, `packages/catalogs/LICENSE` | The package: `@nowind-ui/catalogs`, the shared version, MIT, `type: module`, `repository.directory` `packages/catalogs`, no dependencies; exports `./catalog.json`, `./catalog.runtime.json`, `./components.manifest.json` (the keys `@nowind-ui/a2ui` exports too) and `./package.json`, and ships those three files. The README is its npm page; the LICENSE a copy of the root's | yes |
| `packages/catalogs/dist/a2ui.catalog.json` | The A2UI catalog for this repository, each contract named by its path from the catalog (`../../components/components/<n>.json`), so it is not in `files`: each contract that names itself for A2UI (`a2ui.name`) as a JSON Schema (props as literals or `{path}` bindings, children as ids, an action when it has events), the message shapes, the contract file behind each component, the pattern trees as `patterns`, the block trees, expanded, as `blocks`, and the widget trees, one per size, as `widgets` | no, `node tooling/build/a2ui.mjs` |
| `packages/catalogs/dist/nowind.catalog.json` | The same catalog with every contract embedded in place of its path, so a runtime loads it in one request | no, `node tooling/build/a2ui.mjs` |
| `packages/catalogs/dist/nowind.catalog.runtime.json` | The embedded catalog with only what drawing reads: no patterns, blocks, widgets or instructions, and no contract's docs (description, examples, don'ts, alternatives, states, events, a11y, recipes, since) | no, `node tooling/build/a2ui.mjs` |
| `packages/catalogs/dist/components.manifest.json` | Every component, pattern and block as data: page, group, summary, use, avoid, example ids and the classes its examples use; `since` (the release it shipped in), `scripted` (its examples carry a script) and `recipe` (recipes whose recipe one of its elements uses); each pattern and block also lists what it is built from | no, `python3 apps/docs/build/templates.py` |
