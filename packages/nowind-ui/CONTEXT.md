# packages/nowind-ui: the easy install

`packages/nowind-ui/` is the npm package `nowind-ui`, the one most people install or link from a CDN. Its export surface and tarball are 0.47.0's, plus the agent entry files and the example pages. Its files are copies, not re-exports: an export can't point into a dependency, and jsDelivr serves only the package's own tarball. `tooling/build/runtime.mjs` assembles them from [`packages/core/CONTEXT.md`](../core/CONTEXT.md) and [`packages/tools/CONTEXT.md`](../tools/CONTEXT.md); its `dependencies` on both are for installs.

| Task | Read next | Load when |
|---|---|---|
| Change a file here | The package it is copied from | Before the edit: change the source, then run `node tooling/build/runtime.mjs` |
| Change what the package ships | [Files](#files), then [`tooling/release/CONTEXT.md`, Packaging](../../tooling/release/CONTEXT.md#packaging) | Before editing `packages/nowind-ui/package.json` |

## Files

| Path | What it is | Edit by hand? |
|---|---|---|
| `packages/nowind-ui/package.json`, `packages/nowind-ui/LICENSE` | The package: 0.47.0's `nowind-ui` (`name`, `exports`, `bin`, `style`, `files`, `sideEffects` and peers unchanged, but `files` ships all of `packages/nowind-ui/examples/` and `exports` adds `./examples/*`, `./llms.txt` and `./agents.json`), at the shared version, with `repository.directory` `packages/nowind-ui` and `dependencies` exactly `@nowind-ui/core` and `@nowind-ui/tools` at it; never an A2UI file or export, which `@nowind-ui/a2ui` ships (checked). The LICENSE is a copy of the root's | yes |
| `packages/nowind-ui/test/check.mjs` | The package's own checks (`npm test -w nowind-ui`): its name, the repository URL provenance needs, every path it exports, ships or runs, and none of the A2UI files, with the `BREAKS` that prove each fires (`tooling/checks/breaks.mjs`) | yes |
| `packages/nowind-ui/dist/` | Ignored and built by `npm run build`, never committed, like the README, CHANGELOG and `packages/nowind-ui/examples/` beside it: every file of `packages/core/dist/`, and the tools in `packages/nowind-ui/dist/js/`: the purge (`nowind.purge.mjs`, a copy of `packages/tools/src/purge.mjs`), the build plugins (`nowind.plugins.mjs` and `nowind.plugins.d.ts`, from `packages/tools/src/plugins.mjs`, importing the purge beside it, and `packages/tools/src/plugins.d.ts`) and the lint (`nowind.lint.mjs`, a copy of `packages/tools/src/lint.mjs`) | no, `tooling/build/runtime.mjs` |
| `packages/nowind-ui/README.md`, `packages/nowind-ui/CHANGELOG.md`, `packages/nowind-ui/examples/brand.css` | Copies of the root `README.md` and `CHANGELOG.md`, so the npm page stays the full guide, and of `packages/core/examples/brand.css` | no, `tooling/build/runtime.mjs` |
| `packages/nowind-ui/examples/*.html` | Whole example pages by kind (`form`, `settings`, `dashboard`, `report`, `app-frame`), each drawn from pattern and block trees with `renderTree`, linking only pinned CDN URLs and wiring its scripted parts with the A2UI bundle's `controls`; the nowind-ui suite runs the page lint on each | no, `tooling/build/agents.mjs` |
| `packages/nowind-ui/llms.txt`, `packages/nowind-ui/agents.json` | The agent entry files at the package's root, so its CDN root has them: `llms.txt` (load lines, the registries, the example pages, the rules from the README's agent route, the lint) and the same as data in `agents.json` (CDN roots, load map and load model, hosts, a whole-page recipe, registries, examples, rules, check). Every package carries the same two, naming itself | no, `tooling/build/agents.mjs` |
