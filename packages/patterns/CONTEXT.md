# packages/patterns: the pattern, block and widget trees

`packages/patterns/` is the npm package `@nowind-ui/patterns`: every pattern, block and widget as a tree of component contracts, with their schemas. Its trees name the contracts in [`packages/components/CONTEXT.md`](../components/CONTEXT.md), and their schemas `$ref` its `common.schema.json` by file name (`tooling/checks/contracts.mjs` builds one registry from both schema folders). How to write one: [`packages/components/CONTRIBUTING.md`](../components/CONTRIBUTING.md).

| Task | Read next | Load when |
|---|---|---|
| Change or add a pattern, block or widget | [`packages/components/CONTRIBUTING.md`](../components/CONTRIBUTING.md) | Before any edit here |
| Find what a file here is | [Files](#files) | Before editing it |

## Files

| Path | What it is | Edit by hand? |
|---|---|---|
| `packages/patterns/package.json`, `packages/patterns/README.md`, `packages/patterns/LICENSE` | The package: `@nowind-ui/patterns`, the shared version, MIT, `type: module`, `repository.directory` `packages/patterns`; exports `./patterns/*`, `./blocks/*`, `./widgets/*`, `./schema/*`, `./index.json`, `./llms.txt`, `./agents.json` and `./package.json`, ships those four folders, `packages/patterns/dist/index.json` and the entry files, and depends on exactly `@nowind-ui/components` at the shared version. The README is its npm page; the LICENSE a copy of the root's | yes |
| `packages/patterns/test/check.mjs` | The patterns' own checks (`npm test -w @nowind-ui/patterns`): the trees part of `tooling/checks/contracts.mjs` (every pattern, block and widget tree against its schema, its docs entry and the catalog, rendered lint-clean), with the `BREAKS` that prove it fires (`tooling/checks/breaks.mjs`) | yes |
| `packages/patterns/schema/pattern.schema.json` | The pattern contract schema: a pattern as a component tree (the flat node list A2UI uses) with the data it opens with | yes |
| `packages/patterns/schema/block.schema.json` | The block contract schema: a block as a component tree whose nodes may embed a pattern (`{id, pattern, set, drop}`: its root takes the node's id, `set` changes a pattern node's props by id, `null` clearing one, `drop` leaves nodes out) | yes |
| `packages/patterns/blocks/*.json` | Block contracts: every block (a whole section of a page) as a component tree, built from Section, the layout primitives and its components, embedding the patterns its docs entry names. `expandBlock` in `tooling/checks/contracts.mjs` expands each embedded pattern into the flat list (ids prefixed with the node's id, its data and bound paths moved under it); the expanded tree is checked like a pattern's, and the tree must embed exactly the patterns its docs entry names. All 9 are trees | yes |
| `packages/patterns/patterns/*.json` | Pattern contracts: every pattern as a component tree, each node a component contract and its props, with `data` for every bound path. `tooling/checks/contracts.mjs` renders and lints each, runs the gateway's A2UI surface check on it, fails a node root can't reach, and matches the components it uses to its docs entry (`DRAWN_BY` maps form-controls, sortable-table and rich-text to the contracts that draw them; layout and text primitives need no naming). All 28 are trees | yes |
| `packages/patterns/widgets/*.json` | Widget contracts: one component tree per size (`sizes.small`, `.medium`, `.large`), each rooted in a Widget at that size, over one data model. `tooling/checks/contracts.mjs` checks each tree as it checks a pattern's and matches the components they use to the docs entry | yes |
| `packages/patterns/schema/widget.schema.json` | The widget contract schema: `sizes` with a tree for each size, and the data they share | yes |
| `packages/patterns/llms.txt`, `packages/patterns/agents.json` | The agent entry files at the package's root, so its CDN root has them: `llms.txt` (load lines, the registries, the example pages, the rules from the README's agent route, the lint) and the same as data in `agents.json` (CDN roots, load map and load model, hosts, a whole-page recipe, registries, examples, rules, check). Every package carries the same two, naming itself | no, `tooling/build/agents.mjs` |
| `packages/patterns/dist/index.json` | Every pattern, block and widget id the package ships, with its file, and the schemas; ignored and built by `npm run build` | no, `tooling/build/agents.mjs` |
