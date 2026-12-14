# scripts: the docs builder and the dev server

`scripts/` holds the docs builder and its data, and the dev server with its playground gateway. The tools that ship to people (the purge, the lint, the build plugins) are in [`packages/tools/CONTEXT.md`](../packages/tools/CONTEXT.md). The generators are in [`tooling/build/CONTEXT.md`](../tooling/build/CONTEXT.md), the checks in [`tooling/checks/CONTEXT.md`](../tooling/checks/CONTEXT.md) and the release in [`tooling/release/CONTEXT.md`](../tooling/release/CONTEXT.md). The modules the checks and the A2UI runtime share (render, chart geometry, the schema validator) are in [`packages/components/CONTEXT.md`](../packages/components/CONTEXT.md).

Contents: [Scripts](#scripts)

| Task | Read next | Load when |
|---|---|---|
| Change a script | Its row in [Scripts](#scripts) | Before any edit here |
| Change an example snippet in `scripts/*_docs.py` | [`site/INSTRUCTIONS.md`](../site/INSTRUCTIONS.md) | Before the edit: the examples rules hold there |

## Scripts

| Path | What it is | Edit by hand? |
|---|---|---|
| `scripts/templates.py` | The docs builder (`python3 scripts/templates.py [output folder]`): writes the docs pages in `site/docs/` from the manifests, `packages/core/generated/classes.md`, `CHANGELOG.md` and the `*_docs.py` data, the marked parts of the hand pages, `site/shared/search.json`, `packages/catalogs/dist/components.manifest.json` and `packages/core/generated/classes.manifest.json`. `--lint` and `--lint-file` are the examples lint; `--geometry-report`, `--type-report` and `--paint-report` are the reports in [Checks and audits](../tooling/checks/CONTEXT.md#checks-and-audits) | yes |
| `scripts/component_docs.py` | Each component's snippet (rendered live and shown as code), summary, use and avoid; `drawn(id, example)` draws a contract's example with `packages/components/lib/render.mjs`, so a snippet can be written once, in the contract | yes |
| `scripts/widget_docs.py` | Each widget (a glanceable card at three sizes: small, medium, large): slug, `since`, name, icon, group, summary, `components`, use and avoid. Its examples are its trees in `packages/patterns/widgets/{slug}.json`, which `tooling/checks/contracts.mjs --docs-extras` draws at each size for `scripts/templates.py`, so the markup is never written twice | yes |
| `scripts/block_docs.py` | Each block (a whole section of a page: hero, footer, app shell, dashboard): the same shape as a pattern, plus `patterns`, the pattern slugs it is built from | yes |
| `scripts/pattern_docs.py` | Each pattern (a task put together from components: sign in, settings, filtering, confirming): the same shape as a component, plus `components`, the slugs it is built from | yes |
| `scripts/serve.mjs` | The dev server (`node scripts/serve.mjs [port]`, port 8765 by default): serves the repository with caching off, and mounts the playground gateway at `/api/playground/{project}/*` | yes |
| `scripts/playground-gateway.mjs` | The playground gateway `scripts/serve.mjs` mounts at `/api/playground/{id}/config`, `/context` and `/chat`: reads a project's files, takes the key from the environment or `.env` (never sent to the browser), builds the system prompt from the attached context sources and streams the answer as JSON lines. When the session's `a2ui.source` is attached it offers a `render_ui` tool, checks each call against the A2UI catalog and its composition rules (a chart in a widget; a shell's column regions each saying when they show, so a phone gets one column; a title and its supporting line in their own Column at the line gap; the page model: a Section holds Containers, a Container holds no Section or Container, and Sections stack with no gap), a navbar with at most one labelled button, so it fits a phone; Stats two to a row on a phone with a label and note of at most 15 characters, and no note most Stats in a Grid repeat, headline Stats a phone's full row with values of at most 7 characters (problems go back to the model, up to `a2ui.maxRounds`) and streams a surface that passes as a `ui` event. A page that sends its surfaces (`surfaces` in the request: the studio's frame) also gets `update_ui`, which takes only the components that change, the ids to remove and the data that changes, merges them into the surface as last drawn (`mergeSurface`) and checks the whole result the same way | yes |
