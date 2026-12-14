# apps/docs: how to add a page or a playground project

Contents: [Adding a component page](#adding-a-component-page) · [Adding a playground project](#adding-a-playground-project)

## Adding a component page

Add an entry to `COMPONENTS` in `apps/docs/build/component_docs.mjs`: a `slug`, `"since": "unreleased"` (`release.mjs` replaces it with the version), `name`, Phosphor `icon`, `group`, `summary`, one `html` snippet using utility classes only, and `use` and `avoid` lists. A component with a contract can take its snippet from it: `"html": drawn("{id}", "{example id}")`. Then run `node apps/docs/build/templates.mjs` and `node tooling/checks/check.mjs`. The page, its sidebar entry, its index card and its class list are generated.

A pattern is the same: an entry in `PATTERNS` in `apps/docs/build/pattern_docs.mjs`, with `components` naming the component slugs it is built from (the lint fails on a slug no entry has). Its page is `p-<slug>.html`, under Patterns in the site map, and the examples lint and audits check it like a component. Give it a tree too, `packages/patterns/patterns/<slug>.json` (the same `since`), made from the component contracts, so an agent can draw it; `node tooling/build/a2ui.mjs` adds it to the catalog. A block is an entry in `BLOCKS` in `apps/docs/build/block_docs.mjs`, with `components` and `patterns`; its page is `b-<slug>.html`, under Blocks. Give it a tree, `packages/patterns/blocks/<slug>.json`: Section for each part of a page that has a heading or a band, and each pattern it names embedded as a node (`{"id": "plans", "pattern": "pricing", "set": {…}, "drop": […]}`) and changed where the block differs, never copied in.

## Adding a playground project

Make `apps/playground/{id}/` with `session.json`, `gateway.json` and `context.json` (each names its schema in `$schema`), a `replay.jsonl` (one line per turn: `{prompt, events}`, the events the gateway streams) and an `index.html` copied from `agent-chat` with the stamping markers. Add the page to `HAND_PAGES` and to the Playground section in `SECTIONS` (`apps/docs/build/templates.mjs`), a card to `apps/playground/index.html`, and the folder to the list in `tooling/checks/apps.mjs` that names stamped pages (5b, the site's chrome). `check.mjs` validates the three files against their schemas and each other (models, thinking levels, context sources, files) and parses the replay. `node apps/playground/serve.mjs` serves the gateway; put `ANTHROPIC_API_KEY` (and `ANTHROPIC_WORKSPACE_ID` if the key needs one) in `.env`, which git ignores.
