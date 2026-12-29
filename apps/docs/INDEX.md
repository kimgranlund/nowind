# apps/docs: index

What each file in `apps/docs/` is, and whether it is edited by hand. The routes and rules for working here are in [`apps/docs/CONTEXT.md`](CONTEXT.md).

## Files

| Path | What it is | Edit by hand? |
|---|---|---|
| `apps/docs/shared/` | Files every page or demo shares, and nothing else: `site.js` and `search.json` below (the A2UI runtime the demos import is in [`packages/a2ui/CONTEXT.md`](../../packages/a2ui/CONTEXT.md)). Put any new shared file here | yes |
| `apps/docs/shared/site.js` | The one script every page loads: the ⌘K command palette over `apps/docs/shared/search.json` (filter chips, grouped one-line results), the site map dialog (one section's pages at a time, chosen by its tabs), the display settings panel (theme light, dark or system; base size 12 to 18px on the root; fluid scale on or off (`--fluid` on the root, copied into example frames); tier product, content or brand on the main region and example frames, each region keeping its own until one is chosen; a fixed 14px `scope text-chrome` panel; each saved in `localStorage` once chosen, the theme, size and fluid scale applied before paint by a head script; a page may start from its own size and fluid scale through `style` on its root, as the design studio does) and loads the glass lens (`packages/core/src/lens.js`) | yes |
| `apps/docs/shared/search.json` | Search index: every page, block heading, component and class | no, `node apps/docs/build/templates.mjs` |
| `apps/docs/specimen.html` | Every token, the reset and every class, read live from the stylesheets | yes, except between the `<!--nowind:` markers, which `apps/docs/build/templates.mjs` stamps |
| `apps/docs/utilities.html` | Demo page built only from classes | yes, except between the `<!--nowind:` markers, which `apps/docs/build/templates.mjs` stamps |
| `apps/docs/docs/*.html` | Docs site, in the one page template every page shares (band, section row, label-column blocks; section map in `SECTIONS` in `apps/docs/build/templates.mjs`): home, guide, reference, control layouts (its examples are `LAYOUT_DEMOS` there), regular and role class lists (`classes.html`, `roles.html`, read from `packages/core/generated/classes.md` and sorted by `is_role` in `apps/docs/build/templates.mjs`), changelog, a `c-*.html` page per component and a `p-*.html` page per pattern and a `b-*.html` page per block, and a `w-*.html` page per widget (listed under Blocks in the site map), with their indexes (`components-index.html`, `patterns-index.html`, `blocks-index.html`, `widgets-index.html`) | no, `node apps/docs/build/templates.mjs` |
| `apps/docs/components.html` | Component showcase built only from classes: no `<style>`, and `style=` only for data properties ([`apps/docs/INSTRUCTIONS.md`](INSTRUCTIONS.md#rules)) | yes, except between the `<!--nowind:` markers, which `apps/docs/build/templates.mjs` stamps |

## Builder

| Path | What it is | Edit by hand? |
|---|---|---|
| `apps/docs/build/page-metadata.json` | Browser descriptions and optional title and introduction overrides keyed by the generated docs filename. The template adds the Nowind suffix. | yes |
| `apps/docs/build/home.mjs` | Shares the settings and GitHub controls with the docs builder. Builds the product and card from the site shell, local fonts, utility CSS, and the approved record | yes |
| `apps/docs/build/home.json` | Approved product, social and identity values, starter theme inputs, sample prompt and the agent's returned HTML | yes |
| `apps/docs/build/home.html`, `apps/docs/build/home.css`, `apps/docs/build/home.js` | Product template with Search Console verification, layout, theme switch, code views and copy actions | yes |
| `apps/docs/build/share.html`, `apps/docs/build/nowind.svg` | Card template and the cut N master derived from the owner's sketch | yes |
| `apps/docs/build/templates.mjs` | The docs title map distinguishes the two calendar pages. The docs builder (`node apps/docs/build/templates.mjs [output folder]`): writes the docs pages in `apps/docs/docs/` from the manifests, `packages/core/generated/classes.md`, `CHANGELOG.md` and the `*_docs.mjs` data, the marked parts of the hand pages, `apps/docs/shared/search.json`, `packages/catalogs/dist/components.manifest.json` and `packages/core/generated/classes.manifest.json`. `--lint` and `--lint-file` are the examples lint; `--geometry-report`, `--type-report` and `--paint-report` are the reports in [Checks and audits](../../tooling/checks/CONTEXT.md#checks-and-audits) | yes |
| `apps/docs/build/component_docs.mjs` | An optional `exampleNote` labels a static example. `drawnWith` draws a contract with page-specific properties, including the labeled separators in provider forms. Each component's snippet (rendered live and shown as code), summary, use and avoid; `drawn(id, example)` draws a contract's example with `packages/components/lib/render.mjs`, so a snippet can be written once, in the contract | yes |
| `apps/docs/build/widget_docs.mjs` | Each widget (a glanceable card at three sizes: small, medium, large): slug, `since`, name, icon, group, summary, `components`, use and avoid. Its examples are its trees in `packages/patterns/widgets/{slug}.json`, which `tooling/checks/contracts.mjs --docs-extras` draws at each size for `apps/docs/build/templates.mjs`, so the markup is never written twice | yes |
| `apps/docs/build/block_docs.mjs` | Each block (a whole section of a page: hero, footer, app shell, dashboard): the same shape as a pattern, plus `patterns`, the pattern slugs it is built from | yes |
| `apps/docs/build/pattern_docs.mjs` | Each pattern (a task put together from components: sign in, settings, filtering, confirming): the same shape as a component, plus `components`, the slugs it is built from | yes |
