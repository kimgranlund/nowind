# apps/docs: how to add a page or a playground project

Contents: [Adding a task guide](#adding-a-task-guide) · [Adding a component page](#adding-a-component-page) · [Adding a playground project](#adding-a-playground-project)

## Adding a task guide

When a new capability ships, extend the guide for that task or add a guide in the appropriate `guide-*.mjs` module. Give it a unique `slug`, a `title`, a plain-text `description`, a Phosphor `icon` and `sections`. Each section has a stable `id`, a `title` that people can search for and `blocks` of paragraph HTML or copyable examples with `file`, `lang` and `source`. A block with `html` is drawn as it is: the theme guides show each rule's result with `preview` from `apps/docs/build/theme-preview.mjs`. Use `__VERSION__` for package pins. Label examples that need a source checkout explicitly.

Register the slug once in `docsGroups` in `apps/docs/build/templates.mjs`. A new module also needs an import, inclusion in `guides` and a folder index entry. Build the site, run the examples against the versions shown and check the guide from the Docs overview, menu and search. Run `node --test tooling/build/surfaces.test.mjs` and the staged link check before publishing.

## Adding a component page

A component page is one step of adding a component; the others (its contract, recipe, catalog and changelog) are in [`packages/components/CONTRIBUTING.md`, Adding a component](../../packages/components/CONTRIBUTING.md#adding-a-component). Add an entry to `COMPONENTS` in `apps/docs/build/component_docs.mjs`: a `slug`, `"since": "unreleased"` (`release.mjs` replaces it with the version), `name`, Phosphor `icon`, `group`, `summary`, one `html` snippet using utility classes only (or the first case below), and `use` and `avoid` lists. A component with a contract can take its snippet from it: `"html": drawn("{id}", "{example id}")`.

For every component page except Actions and Action menu, add its slug to the appropriate `apps/docs/build/examples-*.mjs` module. Register each new module in `component_docs.mjs` and the folder index. The exported function name supplies the file name in lint reports. For example, `fields` belongs in `examples-fields.mjs`.

- Supply at least three entries in `cases`. Each needs a `title`, a plain-text `note` explaining what to try, and either contract `props` or complete `html`. Use HTML alone on example-only pages. The first case supplies the starting snippet. Keep separate page-level `html` only where a guide embeds a different snippet.
- Give the picker a `measure` selector, `geometry` guidance and `tokens`. Set `panel: true` on the picker when an example blends into the usual gray frame. This removes the frame fill and uses a neutral border.
- Set `controls: true` on the picker when the primary example needs the A2UI controls helper. This adds the import to Setup and the live preview and declares the dependency for agents. If only a secondary case needs it, set `controls: true` on that case instead, as Avatar does for Picture. Include the import with that case’s code and preview. Update the required examples in `field-reference.test.mjs`.
- For local behavior, supply a standalone `enhance(root)` function on the picker or override it on a case. The builder serializes the function into the preview and the copied Utility snippet. Declare any helpers inside it, scope queries and handlers to `root`, and keep it independent of imports and surrounding variables.
- The builder skips A2UI for cases with HTML in child slots. Add `a2ui: false` when the catalog cannot express the case’s application actions.

Verify the preview, copied source and Markdown for each case. Test the starting state without scripts and keyboard interaction with scripts.

Then run `npm run build` and `node tooling/checks/check.mjs`. The page, its sidebar entry, its index card and its class list are generated.

The summary works on the page and its directory card until you have separate copy. To override it, add the output filename to [page metadata](build/page-metadata.json) with a plain-text `description`. Use `intro` for a different opening on the page and `exampleNote` to explain which controls need application code. Patterns, blocks and widgets follow the same convention.

For widgets, use `apps/docs/build/widget-guidance.mjs` and verify each size against the source tree. For blocks, supply the same fields in `apps/docs/build/block-guidance.mjs` and check embedded pattern links, omitted children and changed settings. For a pattern, add the task, edit, expected result and behavior to `apps/docs/build/pattern-guidance.mjs`. Describe the HTML the reader can copy. Use the shared drawing helper for previews that render the source tree. The builder recognizes its output. Put behavior shared with the page metadata in `exampleNote` and keep only complementary instructions in the guidance. Verify setup, the second instance and the links to the component examples in both formats.

A pattern needs an entry in `PATTERNS` in `apps/docs/build/pattern_docs.mjs`, with `components` naming the component slugs it is built from (the lint fails on a slug no entry has). Its page is `p-<slug>.html`, under Patterns in the site map, and the examples lint and audits check it like a component. Give it a tree too, `packages/patterns/patterns/<slug>.json` (the same `since`), made from the component contracts, so an agent can draw it; `node tooling/build/a2ui.mjs` adds it to the catalog. A block is an entry in `BLOCKS` in `apps/docs/build/block_docs.mjs`, with `components` and `patterns`; its page is `b-<slug>.html`, under Page sections. A widget is an entry in `WIDGETS` in `apps/docs/build/widget_docs.mjs`; its page is `w-<slug>.html`, under Widgets. Give it a tree, `packages/patterns/blocks/<slug>.json`: Section for each part of a page that has a heading or a band, and each pattern it names embedded as a node (`{"id": "plans", "pattern": "pricing", "set": {…}, "drop": […]}`) and changed where the block differs, never copied in.

## Adding a playground project

Make `apps/playground/{id}/` with `session.json`, `gateway.json` and `context.json` (each names its schema in `$schema`), a `replay.jsonl` (one line per turn: `{prompt, events}`, the events the gateway streams) and an `index.html` copied from `agent-chat` with the stamping markers. Add the page to `HAND_PAGES` and to the Playground section in `SECTIONS` (`apps/docs/build/templates.mjs`), a card to `apps/playground/index.html`, and the folder to the list in `tooling/checks/apps.mjs` that names stamped pages (5b, the site's chrome). `check.mjs` validates the three files against their schemas and each other (models, thinking levels, context sources, files) and parses the replay. `node apps/playground/serve.mjs` serves the gateway; put `NOWIND_ANTHROPIC_API_KEY` (and `ANTHROPIC_WORKSPACE_ID` if the key needs one) in `.env`, which git ignores.
