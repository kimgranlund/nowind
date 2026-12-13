# nowind-a2ui: agent guide

`a2ui/` is the npm package `nowind-a2ui`, a package root that ships on its own from inside the Nowind repository. Using it: [`a2ui/README.md`](README.md). Changing it: this file. The repository's rules, script order and release steps are in the root [`AGENTS.md`](../AGENTS.md).

| Path | What it is | Edit by hand? |
|---|---|---|
| `a2ui/` | The npm package `nowind-a2ui`: the A2UI runtime, its catalogs and the components manifest, apart from `nowind-ui` so a site that wants only the CSS doesn't install them. `a2ui/package.json` (the same version as `nowind-ui`, which it names as an optional peer at that version, since the CSS may come from a link; MIT, `type: module`, no dependencies; `repository.directory` `a2ui`; exports `.`, the bundle with types, `./modules`, `./catalog.json`, `./catalog.runtime.json`, `./components.manifest.json` and `./package.json`; every target checked), `a2ui/README.md` and `a2ui/LICENSE` (a copy of `LICENSE`) are by hand. `a2ui/dist/` is written by `tooling/build/runtime.mjs`: the runtime (`a2ui/dist/js/a2ui.js`, its imports rewritten to its siblings `render.mjs`, `chart-geometry.mjs` and `schema.mjs`, and its catalog found one folder up), the same runtime in one file (`a2ui/dist/js/a2ui.bundle.js`: each module a function scope returning its exports; it loads the runtime catalog, which drops the patterns, blocks, widgets, instructions and every contract's docs) with its types (`a2ui.d.ts` and `a2ui.bundle.d.ts`, copies of `site/shared/a2ui.d.ts`), the catalog with every contract embedded so the runtime loads it in one request (`a2ui/dist/nowind.catalog.json`), its runtime copy (`a2ui/dist/nowind.catalog.runtime.json`) and `a2ui/dist/manifests/components.manifest.json` | yes, but `a2ui/dist/` is `tooling/build/runtime.mjs`'s |
| `a2ui/AGENTS.md`, `a2ui/CLAUDE.md` | This package's entry files (`a2ui/CLAUDE.md` imports this file) | yes |

## First publish

`nowind-a2ui`'s first publish is by hand, as `nowind-ui`'s was: trusted publishing needs the package to exist on npm first. From a clean tree at the release tag, `cd a2ui && npm publish --access public`, then the owner approves it on npmjs.com and sets its trusted publisher (`kimgranlund/nowind`, `publish.yml`); later tags publish it from the workflow.
