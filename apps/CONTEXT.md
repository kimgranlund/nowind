# apps: the docs site and the playground, behind one mount table

`apps/` holds what the site serves: the docs site in [`apps/docs/CONTEXT.md`](docs/CONTEXT.md) and the playground in [`apps/playground/CONTEXT.md`](playground/CONTEXT.md). The URL space is the published one (`nowind.nonoun.io/site/…`): pages link each other and the packages by those URLs, so a file's place on disk can change while every link stays as it is.

| Task | Read next | Load when |
|---|---|---|
| Change a docs page, the builder or the shared script | [`apps/docs/CONTEXT.md`](docs/CONTEXT.md) | Before any edit in `apps/docs/` |
| Change a demo, the dev server or the gateway | [`apps/playground/CONTEXT.md`](playground/CONTEXT.md) | Before any edit in `apps/playground/` |
| Move a folder the site serves, or add one | [Files](INDEX.md#files) | Change the mount table for source folders. The dev server and Pages both stage the product, guides and Night Shift alongside the mounts. |
| Change the Brand System or Design System guide | [Guide files](INDEX.md#files) and [Pages preview](../tooling/build/CONTEXT.md#preview-the-published-site) | Stage and serve the Pages artifact. The two guides share assets and link to each other. Keep private review material outside the staged files. |
| Change Night Shift | [Guide and template files](INDEX.md#files) and [Pages preview](../tooling/build/CONTEXT.md#preview-the-published-site) | The Pages stage renders the fictional sites, poster gallery and ZIPs under the Playground URL. Check the two guides and the Playground together. |
| Run the approved Signals prototype | [Local instructions](signals-prototype/README.md) | Use the standalone loopback server. Run `apps/signals-prototype/tests/run.py` before and after a change: it is the regression fixture for the Signals phases. Keep it outside the site mounts and the packages. |
