# apps: the docs site and the playground, behind one mount table

`apps/` holds what the site serves: the docs site in [`apps/docs/CONTEXT.md`](docs/CONTEXT.md) and the playground in [`apps/playground/CONTEXT.md`](playground/CONTEXT.md). The URL space is the published one (`kimgranlund.github.io/nowind/site/…`): pages link each other and the packages by those URLs, so a file's place on disk can change while every link stays as it is.

| Task | Read next | Load when |
|---|---|---|
| Change a docs page, the builder or the shared script | [`apps/docs/CONTEXT.md`](docs/CONTEXT.md) | Before any edit in `apps/docs/` |
| Change a demo, the dev server or the gateway | [`apps/playground/CONTEXT.md`](playground/CONTEXT.md) | Before any edit in `apps/playground/` |
| Move a folder the site serves, or add one | [Files](#files) | Before the move: the mount table changes with it |

## Files

| Path | What it is | Edit by hand? |
|---|---|---|
| `apps/mounts.mjs` | The mount table every reader of a URL resolves through (the dev server, `tooling/checks/review.mjs`, `tooling/checks/stats.mjs` and `tooling/checks/links.mjs`): `MOUNTS`, URL prefix to disk folder, longest first (/site/playground/ is `apps/playground/`, /site/ is `apps/docs/`, `/packages/` is `packages/`, `/index.html` is the root's redirect, `/llms.txt` the root's pointer for agents); `toDisk(url)` and `toUrl(file)`, each `null` outside the mounts; and `UNSERVED`, the server-side files under a mount (the docs builder, the server, the gateway), which no URL serves. `apps/docs/build/templates.mjs` copies the two /site/ mounts in `site_file` | yes |
