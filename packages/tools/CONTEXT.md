# packages/tools: the purge, the lint and the build plugins

`packages/tools/` is the npm package `@nowind-ui/tools`: the tools that ship to people, as their sources (`packages/tools/src/`), with no build step, and their fixtures. `nowind-ui` ships copies of them in `packages/nowind-ui/dist/js/` (`tooling/build/runtime.mjs`, [`packages/nowind-ui/CONTEXT.md`](../nowind-ui/CONTEXT.md)). They read core's data: beside a copy, then the repository's `packages/core/`, then an installed `@nowind-ui/core`. The checks that run them are in [`tooling/checks/CONTEXT.md`](../../tooling/checks/CONTEXT.md).

| Task | Read next | Load when |
|---|---|---|
| Change a tool | Its row in [Files](INDEX.md#files) | Before any edit here |
| Change what the package ships | [Files](INDEX.md#files), then [`tooling/release/CONTEXT.md`, Packaging](../../tooling/release/CONTEXT.md#packaging) | Before editing `packages/tools/package.json` |
