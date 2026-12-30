# packages/nowind-ui: the easy install

`packages/nowind-ui/` is the npm package `nowind-ui`, the one most people install or link from a CDN. Its export surface and tarball are 0.47.0's without the shorthands pack (`./shorthands.css` and its files, removed in 1.0.0), plus the agent entry files, the example pages, the lint and the purge as browser modules with types, the `nowind` command with its lookup, and core's Signals files in `packages/nowind-ui/dist/js/`, which only `@nowind-ui/core` exports (`./signals`). Its files are copies, not re-exports: an export can't point into a dependency, and jsDelivr serves only the package's own tarball. `tooling/build/runtime.mjs` assembles them from [`packages/core/CONTEXT.md`](../core/CONTEXT.md) and [`packages/tools/CONTEXT.md`](../tools/CONTEXT.md); its `dependencies` on both are for installs.

| Task | Read next | Load when |
|---|---|---|
| Change a file here | The package it is copied from | Before the edit: change the source, then run `node tooling/build/runtime.mjs` |
| Change what the package ships | [Files](INDEX.md#files), then [`tooling/release/CONTEXT.md`, Packaging](../../tooling/release/CONTEXT.md#packaging) | Before editing `packages/nowind-ui/package.json` |
