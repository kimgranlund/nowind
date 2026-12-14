# packages/a2ui: the A2UI runtime

`packages/a2ui/` is the npm package `@nowind-ui/a2ui`, published as `nowind-a2ui` until 0.47.0: the A2UI runtime (`packages/a2ui/src/`), and what it ships (`packages/a2ui/dist/`: the runtime, its catalogs and the components manifest), apart from `nowind-ui` so a site that wants only the CSS doesn't install them. Using it: [`packages/a2ui/README.md`](README.md). In the repository the runtime imports `packages/components/lib/` and loads `packages/catalogs/dist/a2ui.catalog.json` by relative paths, so the site needs no install.

| Task | Read next | Load when |
|---|---|---|
| Change the runtime | Its row in [Files](#files) | Before any edit here |
| Change what the runtime ships | [`tooling/build/CONTEXT.md`](../../tooling/build/CONTEXT.md) | Before the edit: `packages/a2ui/dist/` is `tooling/build/runtime.mjs`'s |

## Files

| Path | What it is | Edit by hand? |
|---|---|---|
| `packages/a2ui/package.json`, `packages/a2ui/README.md`, `packages/a2ui/LICENSE` | The package: `@nowind-ui/a2ui`, the shared version, MIT, `type: module`, `repository.directory` `packages/a2ui`; it depends on exactly `@nowind-ui/catalogs` and `@nowind-ui/components` at the shared version and names `@nowind-ui/core` as an optional peer at it, since the CSS may come from a link (checked); exports `.`, the bundle with types, `./modules`, `./catalog.json`, `./catalog.runtime.json`, `./components.manifest.json` and `./package.json` (`nowind-a2ui` 0.47.0's exports, files and types), every target checked. The README is its npm page; the LICENSE a copy of the root's | yes |
| `packages/a2ui/test/check.mjs` | The A2UI runtime's own checks (`npm test -w @nowind-ui/a2ui`): a sortable table sorts its cells by value (`compareCells`), with the `BREAKS` that prove it fires (`tooling/checks/breaks.mjs`) | yes |
| `packages/a2ui/src/a2ui.d.ts` | The A2UI runtime's types, by hand: update them with any change to what `a2ui.js` exports | yes |
| `packages/a2ui/src/a2ui.js` | The A2UI runtime (an ES module): a `Surface` takes A2UI messages, checks them against the catalog, renders each component from its contract with `packages/components/lib/render.mjs`, writes bound fields back to the data model, sorts a sortable table's rows by each cell's value (a duration by its length, a figure by its size: `compareCells` from `packages/components/lib/chart-geometry.mjs`) and sends actions; `controls(el)`, exported too, wires a toolbar's arrow keys and toggles and a resizable split's handle, for a surface or a docs page | yes |
| `packages/a2ui/dist/` | What the package ships (`tooling/build/runtime.mjs`; ignored and built by `npm run build`, never committed): the runtime (`packages/a2ui/dist/js/a2ui.js`, its imports rewritten to its siblings `render.mjs`, `chart-geometry.mjs` and `schema.mjs`, copies of `packages/components/lib/`, and its catalog found one folder up), the same runtime in one file (`packages/a2ui/dist/js/a2ui.bundle.js`: each module a function scope returning its exports; it loads the runtime catalog) with its types (`a2ui.d.ts` and `a2ui.bundle.d.ts`, copies of `packages/a2ui/src/a2ui.d.ts`), and copies of `packages/catalogs/dist/`'s `nowind.catalog.json`, `nowind.catalog.runtime.json` and `components.manifest.json` (as `packages/a2ui/dist/manifests/components.manifest.json`), since jsDelivr serves only a package's own tarball | no, `node tooling/build/runtime.mjs` |

## First publish

`@nowind-ui/a2ui`'s first publish is by hand, as `nowind-ui`'s was: trusted publishing needs the package to exist on npm first. From a clean tree at the release tag, `cd packages/a2ui && npm publish --access public`, then the owner approves it on npmjs.com and sets its trusted publisher (`kimgranlund/nowind`, `publish.yml`); later tags publish it from the workflow.
