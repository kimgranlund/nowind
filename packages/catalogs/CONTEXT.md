# packages/catalogs: the A2UI catalogs and the components manifest

`packages/catalogs/` is the npm package `@nowind-ui/catalogs`. Everything under `packages/catalogs/dist/` is written by the scripts, never by hand, and never committed (`npm run build` builds it): `tooling/build/a2ui.mjs` writes the three catalogs from the contracts in [`packages/components/CONTEXT.md`](../components/CONTEXT.md) and [`packages/patterns/CONTEXT.md`](../patterns/CONTEXT.md), and `apps/docs/build/templates.mjs` the components manifest, and `tooling/build/agents.mjs` the components index and the chooser.

| Task | Read next | Load when |
|---|---|---|
| Change what a catalog holds | [`tooling/build/CONTEXT.md`](../../tooling/build/CONTEXT.md) | Before the edit: change `tooling/build/a2ui.mjs` or the contracts, never a file here |
| Find what a file here is | [Files](INDEX.md#files) | Before editing it |
