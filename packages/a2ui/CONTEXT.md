# packages/a2ui: the A2UI runtime

`packages/a2ui/` is the npm package `@nowind-ui/a2ui`, published as `nowind-a2ui` until 0.47.0: the A2UI runtime (`packages/a2ui/src/`), and what it ships (`packages/a2ui/dist/`: the runtime, its catalogs and the components manifest), apart from `nowind-ui` so a site that wants only the CSS doesn't install them. Using it: [`packages/a2ui/README.md`](README.md). In the repository the runtime imports `packages/components/lib/` and loads `packages/catalogs/dist/a2ui.catalog.json` by relative paths, so the site needs no install.

| Task | Read next | Load when |
|---|---|---|
| Change the runtime | Its row in [Files](INDEX.md#files) | Before any edit here |
| Change what the runtime ships | [`tooling/build/CONTEXT.md`](../../tooling/build/CONTEXT.md) | Before the edit: `packages/a2ui/dist/` is `tooling/build/runtime.mjs`'s |

## First publish

`@nowind-ui/a2ui`'s first publish is by hand, as `nowind-ui`'s was: trusted publishing needs the package to exist on npm first. From a clean tree at the release tag, `cd packages/a2ui && npm publish --access public`, then the owner approves it on npmjs.com and sets its trusted publisher (`kimgranlund/nowind`, `publish.yml`); later tags publish it from the workflow.
