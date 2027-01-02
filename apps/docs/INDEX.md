# apps/docs: index

What each file in `apps/docs/` is, and whether it is edited by hand. The routes and rules for working here are in [`apps/docs/CONTEXT.md`](CONTEXT.md).

## Files

| Path | What it is | Edit by hand? |
|---|---|---|
| `apps/docs/shared/` | Site scripts, shared example media and search data: `site.js` and `search.json` below (the A2UI runtime the demos import is in [`packages/a2ui/CONTEXT.md`](../../packages/a2ui/CONTEXT.md)). Put any new shared file here | yes |
| `apps/docs/shared/media/sunrise.svg` | First frame shared by the Image and Video examples | original asset |
| `apps/docs/shared/media/sunrise.webm` | Silent sunrise clip for Video | original asset |
| `apps/docs/shared/media/knock.wav` | Short door knock for Audio player | original asset |
| `apps/docs/shared/class-filter.js` | Treats a single period literally. Filters the built Classes and Role classes rows by name, declaration and optional stylesheet. Restores linked rows, URL filters and history. | yes |
| `apps/docs/shared/theme-lab.js` | The theme controls on Palette seeds: put the chosen colors, fonts, size and corners on the preview and in the CSS under it. The page shows every example without it | yes |
| `apps/docs/shared/component-nav.css` | Responsive component navigation, in-flow compact menu without JavaScript and wrapping for narrow examples | yes |
| `apps/docs/shared/component-nav.js` | Enables sticky compact navigation and tracks the current section and the space occupied by the header and menu | yes |
| `apps/docs/shared/site.js` | The geometry audit reads the winning viewport or container gap on the measured axis even when a base gap is present and checks linked part, label, row, group and joined gaps against the local tokens using the control’s font metrics, content box excluding reserved scrollbar gutters and query containers. It measures lengths with a private typed property without inserting DOM nodes. It checks percentage gaps using in-flow items in flex columns and accounts for the effect of forced gaps on intrinsic row widths. It verifies the measured size change when styles lock an item’s margins, flex basis or dimensions. Field-group spacing applies to direct fields and fields inside an immediate A2UI wrapper. Ordinary wrappers keep the layout’s numeric gap. The audit compares neighboring flex items on the same line in layout order (including parts with different cross-axis alignment), counting zero-width boxes and skipping hidden and out-of-flow siblings. The script keeps keyboard focus visible in scrolling example tab strips. On generated pages the script adds a Copy action to each marked Docs code frame, with manual selection if the clipboard is unavailable. The one script every page loads: the ⌘K command palette over `apps/docs/shared/search.json` (filter chips, grouped one-line results), the display settings panel (theme light, dark or system; base size 12 to 18px on the root; fluid scale on or off (`--fluid` on the root, copied into example frames); tier product, content or brand on the main region and example frames, each region keeping its own until one is chosen; a fixed 14px `scope text-chrome` panel; each saved in `localStorage` once chosen, the theme, size and fluid scale applied before paint by a head script; a page may start from its own size and fluid scale through `style` on its root, as the design studio does) and loads the glass lens (`packages/core/src/lens.js`) | yes |
| `apps/docs/shared/site-map.js` | The site map page: tiles or a list (the choice is remembered in the browser), one search for both, a picture made when its tile comes near, and the X that goes back to the page the reader came from. Without it the page is a list of links | yes |
| `apps/docs/shared/site-map.css` | The site map page's layout: tiles, columns, the groups at the side and the bars that stay in view | yes |
| `apps/docs/shared/search.json` | Search index for pages, sections, components, patterns, blocks, widgets and classes | no, `node apps/docs/build/templates.mjs` |
| `apps/docs/specimen.html` | Every token, the reset and every class, read live from the stylesheets | yes, except between the `<!--nowind:` markers, which `apps/docs/build/templates.mjs` stamps |
| `apps/docs/utilities.html` | Demo page built only from classes | yes, except between the `<!--nowind:` markers, which `apps/docs/build/templates.mjs` stamps |
| `apps/docs/docs/*.md` | Markdown for component, pattern, block and widget pages, from the same records as their HTML | no, `node apps/docs/build/templates.mjs` |
| `apps/docs/docs/*.html` | Docs site, in the one page template every page shares (shared header, section links and label-column blocks; section map in `SECTIONS` in `apps/docs/build/templates.mjs`): home, guide, reference, control layouts (its examples are `LAYOUT_DEMOS` there), regular and role class lists (`classes.html`, `roles.html`, read from `packages/core/generated/classes.md` and sorted by `is_role` in `apps/docs/build/templates.mjs`), changelog, a `c-*.html` page per component and a `p-*.html` page per pattern and a `b-*.html` page per block, and a `w-*.html` page per widget (a group of its own in the site map), with their indexes (`components-index.html`, `patterns-index.html`, `blocks-index.html`, `widgets-index.html`) | no, `node apps/docs/build/templates.mjs` |
| `apps/docs/components.html` | Component showcase built only from classes: no `<style>`, and `style=` only for data properties ([`apps/docs/INSTRUCTIONS.md`](INSTRUCTIONS.md#rules)) | yes, except between the `<!--nowind:` markers, which `apps/docs/build/templates.mjs` stamps |

## Builder

| Path | What it is | Edit by hand? |
|---|---|---|
| `apps/docs/build/guide-install.mjs` | Package choices, stylesheet setup, CLI and build plugins | yes |
| `apps/docs/build/guide-theme.mjs` | Theme overrides, palette seeds and migration examples | yes |
| `apps/docs/build/theme-preview.mjs` | The previews on the Themes and Palette seeds pages: one small screen in light and dark, the palettes a theme generates, the six example themes and the controls that change one | yes |
| `apps/docs/build/guide-agents.mjs` | Coding agents, Playground demos, templates and local setup | yes |
| `apps/docs/build/guide-runtime.mjs` | A2UI messages, file editing, proposals and browser tools | yes |
| `apps/docs/build/site-map.mjs` | The site map page (`site-map.html`): its groups, tiles and search field, the small drawings for guides, and each other page's example made still. `map_groups` in `apps/docs/build/templates.mjs` hands it the pages of `SECTIONS`, so a new page is on it by itself | yes |
| `apps/docs/build/page-metadata.json` | Browser descriptions, optional title and introduction overrides and notes on what the examples do keyed by the generated docs filename. The template adds the Nowind suffix. | yes |
| `apps/docs/build/home.mjs` | Keeps copied homepage and guide snippets compatible with the pinned stylesheet. Supplies `brandMark` and the header's controls: the link to the site map (an X on that page), search, display settings and GitHub. Builds the product and card from the site shell, local fonts, utility CSS, and the approved record | yes |
| `apps/docs/build/home.json` | Approved product, social and identity values, starter theme inputs, sample prompt and the agent's returned HTML | yes |
| `apps/docs/build/home.html`, `apps/docs/build/home.css`, `apps/docs/build/home.js` | Product template with links to the brand and design guides, Search Console verification, layout, theme switch, code views and copy actions | yes |
| `apps/docs/build/share.html`, `apps/docs/build/nowind.svg` | Card template and the cut N master derived from the owner's sketch | yes |
| `apps/docs/build/composition-reference.mjs` | Builds the example, complete document, second instance with a prefix derived from the original example for identifiers, local HTML and ARIA references, SVG and CSS fragment URLs, radio groups and CSS anchors, adaptation and catalog sections for HTML and Markdown | yes |
| `apps/docs/build/reference-pages.test.mjs` | Checks decimal filtering, layout audit exceptions and reference pages against class and scale manifests, the changelog including unique breaking links, guide links and widget search. | yes |
| `apps/docs/build/composition-reference.test.mjs` | Checks HTML, Markdown, search, copy, App shell toolbar wiring, repeat isolation, quoted and unquoted attributes, whitespace in ID lists, command and ARIA targets, local SVG and CSS references, textarea samples and anchor collisions, slot identity and component links against catalogs and the agent index | yes |
| `apps/docs/build/composition-tree.mjs` | Resolves the catalog parts, slots, counts, bindings and inherited settings before the agent index exists | yes |
| `apps/docs/build/pattern-guidance.mjs` | One task, edit, visible result and any behavior beyond the metadata for each pattern preview | yes |
| `apps/docs/build/component-record.mjs` | Resolves each component page from its authored examples, contract, metadata and registry entries. Records the primary Setup’s controls dependency separately from scripted examples | yes |
| `apps/docs/build/component-reference.mjs` | Writes the reference article and Markdown from the same ordered sections and variants | yes |
| `apps/docs/build/component-nav.mjs` | Builds the grouped reference rail and compact topic menu | yes |
| `apps/docs/build/component-actions.test.mjs` | Tests Text trigger, Link, Toolbar, Icon button and Context menu examples, accessible labels, copyable code, catalog entries, Action menu option order and Link type sizes through `tooling/checks/component-reference.test.mjs` | yes |
| `apps/docs/build/field-reference.mjs` | Builds the component family picker, scoped example scripts and matching Utility, Props and A2UI snippets for HTML and Markdown | yes |
| `apps/docs/build/field-reference.test.mjs` | Tests the 74 references that use named cases, including markup, controls dependencies, Agent toolbar navigation, model picker focus, selection and dismissal, lint locations and catalog slots via `tooling/checks/component-reference.test.mjs` | yes |
| `apps/docs/build/field-geometry.mjs` | Measures the selected control and its icon cells, insets and dimensions for the diagram and table | yes |
| `apps/docs/build/examples-choices.mjs` | Form controls, Choice group, Select and Combobox examples, measurements and theme inputs | yes |
| `apps/docs/build/examples-wayfinding.mjs` | Breadcrumbs, Steps and Pagination examples, measurements and theme inputs | yes |
| `apps/docs/build/examples-navigation.mjs` | Navbar, Sidebar navigation and Navigation menu examples, measurements and theme inputs | yes |
| `apps/docs/build/examples-composites.mjs` | Tree, Tabs, Menubar and Accordion examples, measurements and theme inputs | yes |
| `apps/docs/build/examples-conversation.mjs` | Composer, Attachment, Suggestions and Chat list examples, measurements, theme inputs and local toolbar navigation and model picker behavior shared by Agent examples | yes |
| `apps/docs/build/examples-evidence.mjs` | Citation, Sources and Response actions examples, measurements and theme inputs | yes |
| `apps/docs/build/examples-activity.mjs` | Trace, Approval and Tool call examples, measurements and theme inputs | yes |
| `apps/docs/build/examples-status.mjs` | Alert, Badge, Meter, Tag and Toast examples, measurements and theme inputs | yes |
| `apps/docs/build/examples-feedback.mjs` | Banner, Callout, Empty state and Loading examples, measurements and theme inputs | yes |
| `apps/docs/build/examples-layout.mjs` | Card, Media card and Resizable split examples, measurements and theme inputs | yes |
| `apps/docs/build/examples-data.mjs` | Chart, Progress bar, Stat and Timeline examples, measurements and theme inputs | yes |
| `apps/docs/build/examples-content.mjs` | Description list, List, Table and Divider examples, measurements and theme inputs | yes |
| `apps/docs/build/examples-graphics.mjs` | Avatar, Icon, Keyboard key and Code block examples, measurements and theme inputs | yes |
| `apps/docs/build/examples-gallery.mjs` | Carousel and the example-only Rich text and Sortable table examples, measurements and theme inputs | yes |
| `apps/docs/build/examples-playback.mjs` | Video, Audio player and Image examples, measurements and theme inputs | yes |
| `apps/docs/build/examples-dates.mjs` | Date range, Date time field and Calendar examples, measurements and theme inputs | yes |
| `apps/docs/build/examples-fields.mjs` | Text field and Password field examples, measurements and theme inputs | yes |
| `apps/docs/build/examples-inputs.mjs` | Textarea, Tag input and OTP examples, measurements and theme inputs | yes |
| `apps/docs/build/examples-numbers.mjs` | Slider, Range slider, Number field and Rating examples, measurements and theme inputs | yes |
| `apps/docs/build/examples-media.mjs` | Color picker and File upload examples, measurements and theme inputs | yes |
| `apps/docs/build/examples-overlays.mjs` | Menu, Dialog and Drawer examples, measurements and theme inputs | yes |
| `apps/docs/build/examples-popups.mjs` | Tooltip, Popover card and Command palette examples, measurements and theme inputs | yes |
| `apps/docs/build/component-picker.mjs` | Selects matching CSS for unreleased control examples and shares the picker frame with the other component families. Builds interactive Button, Split button, Icon button, Button group, Segmented control, Action menu, Text trigger, Link, Toolbar and Context menu examples with copyable code and static fallbacks | yes |
| `apps/docs/build/component-geometry.mjs` | Derives dimensions from component classes and measures the diagram in the browser | yes |
| `apps/docs/build/templates.mjs` | Generates linked examples, search terms and catalog roles from the geometry manifest. All generated pages include section navigation. Section IDs take priority over the default main ID. Code frames support copying. Directory cards link to examples and the class lists support filtering and deep links. Guide, Reference, Type and Color examples share their source with the example audits. The Resets comparison shows native defaults. Background colors show a leading swatch and stack the CSS under the name in narrow lists. Examples load and list the Phosphor weights they use. The docs title map distinguishes the two calendar pages. The docs builder (`node apps/docs/build/templates.mjs [output folder]`): writes the docs pages in `apps/docs/docs/` from the manifests, `packages/core/generated/classes.md`, `CHANGELOG.md` and the `*_docs.mjs` data, the marked parts of the hand pages, `apps/docs/shared/search.json`, `packages/catalogs/dist/components.manifest.json` and `packages/core/generated/classes.manifest.json`. `--lint` and `--lint-file` are the examples lint; `--geometry-report`, `--type-report` and `--paint-report` are the reports in [Checks and audits](../../tooling/checks/CONTEXT.md#checks-and-audits) | yes |
| `apps/docs/build/component_docs.mjs` | Shares a keyboard fallback between copied toolbar examples. Joins component examples to pages by Docs slug and requires three or more cases outside Actions and Action menu. `itemExamples` collects the starting snippet, extra examples and picker cases with source locations for the audits. An optional `exampleNote` labels a static example. `drawnWith` draws a contract with page-specific properties, including the labeled separators in provider forms. Each component's snippet (rendered live and shown as code), summary, use and avoid; `drawn(id, example)` draws a contract's example with `packages/components/lib/render.mjs`, so a snippet can be written once, in the contract | yes |
| `apps/docs/build/widget-guidance.mjs` | Tasks and expected results for the small, medium and large previews | yes |
| `apps/docs/build/widget_docs.mjs` | Each widget (a glanceable card at three sizes: small, medium, large): slug, `since`, name, icon, group, summary, `components`, use and avoid. Its examples are its trees in `packages/patterns/widgets/{slug}.json`, which `tooling/checks/contracts.mjs --docs-extras` draws at each size for `apps/docs/build/templates.mjs`, so the markup is never written twice | yes |
| `apps/docs/build/block-guidance.mjs` | Task, edit, result and setup notes for each block | yes |
| `apps/docs/build/block_docs.mjs` | Each block (a whole section of a page: hero, footer, app shell, dashboard): the same shape as a pattern, plus `patterns`, the pattern slugs it is built from | yes |
| `apps/docs/build/pattern_docs.mjs` | Each pattern (a task put together from components: sign in, settings, filtering, confirming): the same shape as a component, plus `components`, the slugs it is built from | yes |
