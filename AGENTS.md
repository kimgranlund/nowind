# Nowind: agent guide

Nowind is a plain-CSS design system: theme tokens plus Prewind-style utility classes with Tailwind v4 names where they overlap. People link one file, `dist/nowind.min.css`. There is no build step for them; the scripts here are for maintaining Nowind.

Read `README.md` for what Nowind is and how people use it. This file says how to change it.

## Where things live

| Path | What it is | Edit by hand? |
|---|---|---|
| `AGENTS.md`, `CLAUDE.md` | Entry files: how to change Nowind (`CLAUDE.md` imports this file) | yes, in the same change as what they describe |
| `README.md` | How people use Nowind | yes, in the same change as what it describes |
| `CHANGELOG.md` | Releases; `## Unreleased` collects changes until a release dates it | yes, with every change people would notice |
| `theme.css` | Entry: imports the four `theme/theme.*.css` groups | yes |
| `theme/theme.colors.css` | Colour usage roles for every palette, Radix companions, shadows | yes |
| `theme/colors-semantic/*.css` | One file per palette: steps, alpha steps, contrast | yes |
| `theme/colors-raw/` | The radix-hct-colors library | no, copied in |
| `theme/theme.geometry.css` | `--F` geometry, radius, container, breakpoints. At the root `--F` is `var(--text-base)`, so geometry is fluid; `.scope` sets `--F: 1em` | yes |
| `theme/theme.type-roles.css` | Semantic type roles (`--heading-md`, `--heading-md--line-height`, …) | yes |
| `theme/theme.shadows.css` | Compound shadows (casts and recesses) after Massimo | no, `scripts/shadows.mjs` |
| `theme/theme.motion.css` | Spring easings (CSS `linear()`) and durations after Massimo | no, `scripts/motion.mjs` |
| `theme/theme.materials.css` | Material paint roles and glass faces after Massimo | no, `scripts/materials.mjs` |
| `theme/theme.typography.css`, `theme/theme.space.css` | Fluid Utopia scales, faces, weights, leading, tracking | no, `scripts/utopia.mjs` |
| `reset.css` | The `reset` layer | no, `scripts/utilities.mjs` |
| `defaults.css` | The `defaults` layer: element defaults | no, `scripts/utilities.mjs` |
| `nowind.css` | The `nowind` layer: utility classes | no, `scripts/utilities.mjs` |
| `dist/` | One-file bundle and its minified copy, and each part minified on its own (`nowind.theme`, `.reset`, `.defaults`, `.utilities`.min.css) (`scripts/bundle.mjs`); and the optional convenience classes, `dist/nowind.components.css` and its minified copy (`scripts/components.mjs`) | no |
| `scripts/release.mjs` | Cuts a release locally: with `--reviewed`, dates the changelog, moves the links to the new tag, regenerates, runs `check.mjs`, its self-test and `review.mjs all`, and only then commits and tags; on any failure it puts every file back. Never pushes | yes |
| `scripts/components.mjs` | The convenience classes: `RECIPES` (btn and its tones, btn-sm, icon-btn, field and card from their contracts; badge and its tones, segmented, segment of its own), each a stack of utility classes, written by copying every rule the stack uses under the new class | yes |
| `nowind.defaults.manifest.json` | The element defaults: every token the `defaults` layer reads, its fallback and its use | no, `scripts/utilities.mjs` (`DEFAULT_TOKENS`) |
| `nowind.components.manifest.json` | Every convenience class, its recipe and its use | no, `scripts/components.mjs` |
| `theme/*.manifest.json`, `nowind.manifest.json` | What each token or class is, how it is derived, what to use it for | see below |
| `classes.md` | Every class and its declarations | no, `scripts/utilities.mjs` |
| `index.html`, `site/index.html` | The root redirects to `site/`; `site/index.html` is the GitHub Pages landing page | yes, except between the `<!--nowind:top-->` and `<!--nowind:bottom-->` markers |
| `site/site.js` | The one script every page loads: the ⌘K command palette over `site/search.json` (filter chips, grouped one-line results), the display settings panel (theme light, dark or system; base size 12 to 18px on the root; tier product, content or brand on the main region and example frames, each region keeping its own until one is chosen; a fixed 14px `scope text-chrome` panel; all three saved in `localStorage` and applied before paint by a head script) and lens detection (`data-lens` on the root) | yes |
| `scripts/review.mjs` | The theme review: loads every site page in headless Chromium over the DevTools protocol (no dependencies) across widths 375, 768, 1280 and roots 12, 16, 18, runs a domain's rendered audits and writes its findings, grouped by rule, to the `review` folder (not committed). Domains: `vocabulary` (each convenience class renders exactly as its utility stack, at rest and with hover, press and focus forced), `form` (type, geometry, layout), `paint` (colour by step, in light and dark) and `behaviour` (forces hover, press and focus-visible on every interactive element over the DevTools protocol, checks on-states, disabled, targets and motion tokens, and reduced motion); `paint` and `behaviour` run at one width and root; `all` runs every domain with `--strict` (fail on any finding) and then the self-test, as the release gate; `--self-test` breaks the showcase twenty-one ways and confirms the layout, paint, behaviour and vocabulary checks catch each. A page whose own stylesheet carries `data-page-css` (the specimen) is checked for page overflow only | yes |
| `components.manifest.json` | Every component, pattern and block as data: page, group, summary, use, avoid, example ids and the classes its examples use; `since` (the release it shipped in), `scripted` (its examples carry a script) and `convenience` (convenience classes whose recipe one of its elements uses); each pattern and block also lists what it is built from | no, `python3 scripts/templates.py` |
| `classes.manifest.json` | Every base class as a record: category, `semantic` or regular, what it declares, its docs page | no, `python3 scripts/templates.py` |
| `site/search.json` | Search index: every page, block heading, component and class | no, `python3 scripts/templates.py` |
| `site/specimen.html` | Every token, the reset and every class, read live from the stylesheets | yes, except between the `<!--nowind:` markers, which `scripts/templates.py` stamps |
| `site/utilities.html` | Demo page built only from classes | yes, except between the `<!--nowind:` markers, which `scripts/templates.py` stamps |
| `site/docs/*.html` | Docs site, in the one page template every page shares (band, section row, label-column blocks; section map in `SECTIONS` in `scripts/templates.py`): home, guide, reference, regular and semantic class lists (`classes.html`, `semantic.html`, read from `classes.md` and sorted by `is_semantic` in `scripts/templates.py`), changelog, a `c-*.html` page per component and a `p-*.html` page per pattern and a `b-*.html` page per block, with their indexes (`components-index.html`, `patterns-index.html`, `blocks-index.html`) | no, `python3 scripts/templates.py` |
| `components/*.manifest.json` | Component contracts (button, text-field, select, checkbox, card so far): props, the anatomy as parts with base classes and a class set per variant value, states, events, accessibility, examples, and the convenience classes the recipe makes. The machine-readable layer an A2UI catalog will be exported from | yes |
| `components/schema/component.schema.json` | The contract schema | yes |
| `scripts/render.mjs` | Renders a contract with props into markup (an HTML string, no DOM, for node and the browser) | yes |
| `scripts/contracts.mjs` | Checks the contracts: schema, props and variants agree, every combination and example renders lint-clean, and every element in the component's docs examples is a combination the recipe can make; builds the convenience classes a contract lists, for `scripts/components.mjs` | yes |
| `components/a2ui.catalog.json` | The A2UI catalog: each contract that names itself for A2UI (`a2ui.name`) as a JSON Schema (props as literals or `{path}` bindings, children as ids, an action when it has events), the message shapes, and the contract file behind each component | no, `node scripts/a2ui.mjs` |
| `scripts/a2ui.mjs` | Writes the A2UI catalog from the contracts | yes |
| `site/a2ui.js` | The A2UI runtime (an ES module): a `Surface` takes A2UI messages, checks them against the catalog, renders each component from its contract with `scripts/render.mjs`, writes bound fields back to the data model and sends actions | yes |
| `site/playground/a2ui/` | A2UI surface demo: `index.html`, `demo.js` and `surface.json`, sample messages for a contact form | yes |
| `scripts/schema.mjs` | The small JSON Schema validator `check.mjs` and `contracts.mjs` share | yes |
| `scripts/component_docs.py` | Each component's snippet (rendered live and shown as code), summary, use and avoid | yes |
| `scripts/block_docs.py` | Each block (a whole section of a page: hero, footer, app shell, dashboard): the same shape as a pattern, plus `patterns`, the pattern slugs it is built from | yes |
| `scripts/pattern_docs.py` | Each pattern (a task put together from components: sign in, settings, filtering, confirming): the same shape as a component, plus `components`, the slugs it is built from | yes |
| `site/playground/` | Playground: demos that do something, one project per folder (`site/playground/{id}/`), each with a hand-written `index.html` (stamped between the markers like the other hand pages), its own script and data. `index.html` lists them | yes |
| `site/playground/schemas/` | JSON Schemas for a project's three agent files, after maison-ui: `session` (what the page shows, which files it reads, the context attached at start), `gateway` (providers, the key's variable, models, thinking fragments) and `context` (sources: files plus a projection into text) | yes |
| `site/playground/agent-chat/` | Agent chat: `session.json`, `gateway.json`, `context.json`, `chat.js` and `replay.jsonl`, a sample conversation played where no gateway answers | yes |
| `scripts/playground-gateway.mjs` | The playground gateway `scripts/serve.mjs` mounts at `/api/playground/{id}/config`, `/context` and `/chat`: reads a project's files, takes the key from the environment or `.env` (never sent to the browser), builds the system prompt from the attached context sources and streams the answer as JSON lines | yes |
| `site/components.html` | Component showcase built only from classes: no `<style>`, no `style=` | yes, except between the `<!--nowind:` markers, which `scripts/templates.py` stamps |

Manifests: [`theme/theme.typography.manifest.json`](theme/theme.typography.manifest.json), [`theme/theme.space.manifest.json`](theme/theme.space.manifest.json), [`theme/theme.shadows.manifest.json`](theme/theme.shadows.manifest.json), [`nowind.manifest.json`](nowind.manifest.json) and [`components.manifest.json`](components.manifest.json) are written by their scripts; change the script, not the file. These are hand-written; update them in the same change as their CSS:

- [`theme/theme.colors.manifest.json`](theme/theme.colors.manifest.json): palettes, families, contrast, roles, and each library family's `solidLabel`.
- [`theme/theme.geometry.manifest.json`](theme/theme.geometry.manifest.json): `--F` inputs, derived lengths, radius, container, breakpoints.
- [`theme/theme.type-roles.manifest.json`](theme/theme.type-roles.manifest.json): every type role, its size, line-height factor and Massimo source.
- [`theme/theme.behaviour.manifest.json`](theme/theme.behaviour.manifest.json): the behaviour contract, what each interactive element does in each state and how the change moves.

## After a change

Run the scripts in this order, as far down as the change reaches:

```bash
node scripts/utopia.mjs      # only if the type or space scale changed
node scripts/shadows.mjs     # only if the shadow constants or levels changed
node scripts/motion.mjs      # only if the springs or curves changed
node scripts/materials.mjs   # only if the paint roles or glass faces changed
node scripts/utilities.mjs   # after any token change, so classes follow
node scripts/bundle.mjs      # always last
node scripts/components.mjs  # after bundle.mjs: the convenience classes follow the utilities
node scripts/a2ui.mjs        # after a contract changes: the A2UI catalog follows the contracts
python3 scripts/templates.py # after a release (it reads CHANGELOG.md), a class change (it reads classes.md) or a change to the templates
node scripts/check.mjs       # before every commit
node scripts/review.mjs all  # before a release (release.mjs runs it): every review domain in strict mode, then its self-test
```

`scripts/check.mjs` enforces the rules below: no comments and no `color-mix()` in Nowind's CSS, every token a manifest names exists, every generated file (CSS, manifests, `classes.md`, the docs pages, `site/search.json`) matches what the scripts write, the site's controls follow the control recipe, the examples pass `python3 scripts/templates.py --lint`, no page stylesheet (`data-page-css`) redefines a Nowind class, and this file names every file in the repo. `node scripts/check.mjs --self-test` breaks a copy twenty-four ways and confirms each is caught. `python3 scripts/templates.py --geometry-report` lists every example part whose height, padding, gap or corner breaks the geometry contract (`geometryContract` in the geometry manifest). `python3 scripts/templates.py --type-report` lists every example element whose text size breaks the size contract (`sizeContract` in the type-roles manifest), by kind. `?audit=geometry` does the same for the geometry contract's rules (nesting, insets, text edges, shared heights, squares and circles, clipping), into `window.nowindGeometryAudit`. Open any page with `?audit=type` on the dev server and `site/site.js` checks the rendered examples (the `data-example` frames, or the showcase's sections) against the contract's rules for rows, order and icons, logging the result and leaving it in `window.nowindTypeAudit`. `?audit=layout` measures the page against the layout contract (`layoutContract` in the geometry manifest: page overflow, text overflow, padding symmetry, start edges, a border doubled on its container's border, a margin on top of a parent's gap, cards and tables stacked in a column whose content insets differ) and the alignment contract (`alignmentContract` in the type-roles manifest: baselines, optical centring and measure, from the font's own metrics), into `window.nowindLayoutAudit`; `?audit=form` runs type, geometry and layout together. `?audit=paint` checks the paint contract (`paintContract` in the colors manifest): a part that stands apart from its surface by half a step in one mode does in the other (each fill composited and mapped to the nearest neutral step, so it counts steps, not contrast), and every `relief-*` sits in a `material-*`. `python3 scripts/templates.py --paint-report` lists every palette class whose step doesn't suit its job (fills 1–5 and 9–10, borders 5–8, text 11–12 or 8, icons 6–12) and text on a solid that isn't its contrast token; the examples lint enforces both. The lint also rejects an on-state variant without the attribute that fires it (`pressed:` without `aria-pressed`, and so on; the behaviour contract in `theme/theme.behaviour.manifest.json`), and any class the bundle doesn't define. The reset trims a control's label to its cap height (`text-box: trim-both cap alphabetic`), so a label centres optically; wrap a control's or badge's text in a `<span>` for the trim to reach it. `node scripts/review.mjs form` runs them over every page and every width and root (`--quick` for one of each, `--pages` to pick pages). `python3 scripts/templates.py --lint-file page.html` runs the examples lint on any page, for authors and agents, and adds notes (not failures) naming what a partly styled button or field takes from the defaults layer: it expands convenience classes into their stacks (an author's own utility wins where both set a property) and skips the examples-only rules (semantic classes, physical sides); `check.mjs` lints a good and a faulty fixture to keep it honest. `node scripts/serve.mjs` serves the site on port 8765.

## Keep the context current

Every change updates, in the same commit, what describes it:

- **Manifests.** A hand-written manifest changes with its CSS. A generated one (`nowind.manifest.json`, `components.manifest.json`, the typography, space, shadow, motion and materials manifests) changes through its script's text, never by hand.
- **Entry files.** `AGENTS.md` when a file, script, rule or naming pattern changes; `README.md` when how people use Nowind changes.
- **Docs.** The docs page that covers it (most read the manifests, so they follow by themselves) and `CHANGELOG.md` under `## Unreleased`.
- **Checks.** A new rule gets a check in `scripts/check.mjs` or the examples lint, and a self-test break that proves the check fires.

`node scripts/check.mjs` fails when this file stops naming a repo file, or names a path that doesn't exist. It also fails when a theme token is in no manifest: name it, or give its family a pattern (`{a,b}` for a set, `{name}` for any part, `-N` for a number) as the colour and type manifests do.

Then check the result in `site/specimen.html` through the dev server (`node scripts/serve.mjs`, port 8765); browsers block reading stylesheets from `file://`, and the server turns caching off so an edited stylesheet and its imports reload fresh. The `specimen` entry in `.claude/launch.json` starts it.

## Rules

- **No comments in the CSS.** Notes, reasons and formulas go in the manifests. (checked)
- **Every theme value uses a token.** Utilities read tokens; tokens read other tokens or a palette.
- **Fonts load in `theme.css`.** Its first line imports Inter, Inter Tight and IBM Plex Mono from Google Fonts; `scripts/bundle.mjs` keeps that remote import and moves it to the top of the bundle. The stacks live in the `scripts/utopia.mjs` template.
- **Colours are `light-dark()`.** Never add a separate dark theme or a `dark:` variant.
- **No `color-mix()`.** Use the alpha steps (`--{palette}-a{1..12}`) for transparency. (checked)
- **Text on a solid uses `--on-solid-{palette}`.** The library's `solidLabel` is the starting point, but Nowind overrides it where the owner chose: the accents and every status (danger, warning, success, info) take light text in both modes; only neutral follows the library (light, then dark). Each palette's choice is in `palettes[].contrast` in the colors manifest.
- **Layers:** `reset, defaults, styles, components, nowind`, one source file each (`reset.css`, `defaults.css`, `nowind.css`; `components` ships in `dist/`), every file opening with the full order so parts linked in any order cascade the same; `components` is empty unless `dist/nowind.components.css` is linked, so any utility beats a convenience class. The reset wraps every selector in `:where()`. Its heading roles apply only to headings without a `text-{size}` class; a sized heading reads as text at that size.
- **Contrast is out of scope.** Don't add contrast checks.
- **Radii nest.** A container that holds items against its padding pairs by name: `rounded-md p-inset border` holds `rounded-sm`, `rounded-sm p-inset` holds `rounded-xs`, one step per margin after Affine. Any other padding uses `rounded-inner` on the item. The scale and the rule live in `theme/theme.geometry.css` and its manifest (`nesting`).
- **Logical sides.** Examples and the site say start and end, not left and right: `ps-`, `pe-`, `ms-`, `me-`, `start-`, `end-`, `text-start`, `text-end`, `border-s`, `border-e`, `rounded-s-*`, `rounded-e-*`. The physical classes exist for authors who need them; the examples lint rejects them. (checked)
- **Element defaults are a layer.** The `defaults` layer, after `reset`, gives buttons, fields, checks, sliders, links, labels and table cells styled defaults from tokens with fallbacks (`var(--button-radius, var(--radius-sm))`), all under `:where()`, everywhere. The tokens are never declared, so a token set anywhere takes effect and the fallback follows the element's scope. A utility stack gets a default for every property it leaves unset, so examples set the properties they depend on (the review catches a stack that changes). A new default is a row in `DEFAULT_TOKENS` and a rule in `DEFAULTS_CSS` in `scripts/utilities.mjs`.
- **Convenience classes stay out of the examples.** `btn`, `field`, `badge` and the rest are generated from utility recipes for people writing markup; the examples and the site show the utilities, and the lint rejects any class the main bundle doesn't define. A new convenience class is a recipe in `scripts/components.mjs`, chosen because its stack repeats in the examples.
- **Examples use regular classes only.** Component snippets and the showcase's blocks are written in primitives: palette steps (`bg-neutral-3`, `fg-accent-1-contrast`), the space scale, `p-inset`, the radius steps, the icon sizes (`icon`, `icon-sm`, `icon-lg`: every Phosphor icon sits in an `icon` box), and the control lengths (`h-control px-control`, `h-nested px-nested`, `size-control`, `size-nested`: Affine's control height, 4n − 26 at base size n, so every button, field, select and menu item is one height, a minimum, so a row of controls takes `items-center` or a control stretches to the row; `gap-gutter` and `gap-gutter-half` space a control's icon and label, one margin; `gap-px`, one border width, joins the buttons of a group or a split button), type sizes and weights. Raw steps of neutral, accent-1 to accent-4 and danger take hover and state variants for this. Showcase blocks that demonstrate a semantic feature carry `data-semantic-demo`. (checked by `scripts/templates.py --lint`) An example's state indicators move with state (a caret takes `icon icon-sm transition group-open:rotate-180` inside a `group`), and any non-interactive element with a state or hover variant carries a `transition` class (interactive elements get one from the reset). `px-control` and `px-nested` drop to the icon padding at a leading or trailing icon by themselves; anything else padded `px-sm` with an icon at its edge pads that edge at its block padding (`ps-xs pe-sm`). The small size (`h-nested`, `size-nested`, `rounded-xs`) sits only inside an inset container (`p-inset rounded-sm`: a toolbar, field or segmented control), never beside full-size controls. No element carries two classes that set the same property (which wins would depend on stylesheet order; `icon` with its `icon-sm`/`icon-lg` modifier is the exception). A round marker holding text or initials is sized (`size-nested`, `size-control`, with `shrink-0`), never padded into an oval; when its text needs more room it grows and stays square (`aspect-ratio: 1`), so an avatar group may differ in size at a small root, and the geometry audit allows it. Every part's height, padding, gap and corner follows the geometry contract (`geometryContract` in `theme/theme.geometry.manifest.json`): controls `h-control px-control gap-gutter rounded-sm`, small controls `h-nested px-nested gap-gutter-half rounded-inner`, badges `h-nested px-nested rounded-full`, cards `p-md rounded-md`, and so on. (checked; `?audit=geometry` measures the rendered rules) Every text size follows the size contract (`sizeContract` in `theme/theme.type-roles.manifest.json`): controls, cells and body `text-base`; labels, table headers, supporting lines and badges `text-sm`; titles `text-lg font-semibold`, the next size up from the body; an icon takes the step of its text. (checked; `?audit=type` checks the rendered rules) Hover and press tints use `state`, not `hover:`/`active:` bg variants; those stay only on an element whose selected, pressed, current or open state changes its surface.
- **The site's own controls share one recipe.** In the band, bar and other chrome, every control sized `h-control` or `size-control` has `px-control` (unless `size-control` or `w-full`), a border width (`border`, plus `border-transparent` on a fill), a radius and a control type role. A field with slots is a box around a bare input; its slots run leading icon, prefix, input, suffix, trailing. (checked)

## Naming

- **Palettes:** `accent-1` (blue), `accent-2` (violet), `accent-3` (plum), `accent-4` (crimson), `neutral` (slate), `danger` (red), `warning` (amber), `success` (green), `info` (indigo). Steps: `--accent-1-9`, `--neutral-a4`.
- **Colour roles:** `--{group}[-{palette}][-weak|-strong]`, where the bare name is the middle of its group. Groups: `bg` (1–2), `component` (3–5), `border` (6–8), `solid` (9–10), `fg` (8, 11, 12 and a strong value). No palette name means neutral.
- **Semantic classes (the Medium set):** a semantic class names a decision a raw step can't: a value that changes with mode, tier, material or brand, several properties that move together (a type role), or a container level. A role that would only alias one step stays a token, not a class. Colour role classes come for neutral, `accent-1` (the brand) and the four statuses, one ladder each (`bg-{p}`, `bg-component-{p}-weak`, `bg-component-{p}`, `bg-solid-{p}`, `bg-solid-{p}-strong`, `fg-{p}-weak`, `fg-{p}`, `border-{p}`, `fg-on-solid-{p}`); `accent-2` to `accent-4` are decorative and use raw steps. Levels take `p-`, `px-`, `py-` (and `pt-page`, `pb-page`). The retired names are listed in `RETIRED` in `scripts/utilities.mjs`; every token behind them stays. A new semantic class needs a job no raw step does.
- **Type:** `--text-{xs…6xl}` and `--text-{size}--line-height` (Tailwind v4). Roles are `--{role}` with `--{role}--{property}` companions, outside `--text-*`, so they never clash with sizes.
- **Space:** `--space-{3xs…4xl}` (Prewind names), each `multiplier × var(--F)`, declared on `:root, .scope`. At the root that equals a Utopia space scale, because `--F` is the fluid `--text-base`.
- **Classes:** `property-value`; colour classes are the prefix plus the token name without `--`, dropping the role group when it matches the prefix (`fg-weak`, `bg-accent-1`, `border-weak`, `bg-solid-accent-1`); `--border` is `border-default`, since `border` is the width class. Tailwind v4 names where Tailwind has the same thing: `rounded-xs/sm`, `shadow-xs/sm`, `h-dvh`, `2xl:`.
- **Shadows:** `--shadow-{xs…xl}` and `--inset-shadow-{xs,sm}` (Tailwind v4 names) for Massimo's levels, each a stack of 4–6 generated layers in multiples of `--q`. Change the constants in `scripts/shadows.mjs`, never a layer by hand.
- **Levels and tiers:** `p-surface`, `p-dialog`, `p-region`, `p-page`, `gap-field`, `gap-row`, `gap-group`, `gap-section` after Affine's container levels; `tier-product`, `tier-content`, `tier-brand` are scopes, listed beside `.scope` in the selectors of `theme.geometry.css`, `scripts/utopia.mjs` and `scripts/shadows.mjs`. A new scope-like class goes in all three.
- **Materials:** `material-*` on a region, `relief-*` on a part. A lit material paints a raised part's bevel on its own border, so a raised part needs a border width (`border`, `border-transparent` on a fill). The paint lives in `scripts/materials.mjs`; how each material paints each relief lives in `scripts/utilities.mjs` as `@scope` blocks, so the nearest material wins.
- **Controls and icons:** utilities only (`h-control`, `px-control`, `gap-gutter`, `icon`, …), after Affine UI's button and icon geometry. The icon-edge padding is a `:has(> .icon:first-child)` rule in the generator, so labels must be wrapped in a `<span>`. Glyphs come from Phosphor's web font, linked by the page, not bundled.
- **Variants:** `hover:` (inside `@media (hover: hover)`) and the state variants `active:`, `focus-visible:`, `focus-within:`, `selected:`, `current:`, `pressed:`, `expanded:`, `open:`, `invalid:`, `has-invalid:`, `disabled:` change colors only (plus opacity and cursor for disabled, and `shadow-xs`, `shadow-sm`, `shadow-none` for `selected:`, `current:`, `pressed:`, `open:` and `has-checked:`, so a chosen segment can lift) for the neutral and accent roles and the raw steps of neutral, accent-1 to accent-4 and danger; `sm:` to `2xl:` (viewport) and `@sm:` to `@2xl:` (the nearest `@container`, widths from `--container-*`) for layout only. Group variants (`group-hover:`, `group-focus-within:`, `group-open:`) cover opacity, visibility, rotation and `fg-*` only. `state` is the alternative to colour variants: one class, a currentColor wash at the `--state-*` opacities (in `theme/theme.colors.css`). No `dark:`.

## Adding a palette

1. Copy a file in `theme/colors-semantic/`, rename the prefix and the family, and set `--{name}-contrast` from the family's `solidLabel`, recorded under `library.solidLabel.families` in [`theme/theme.colors.manifest.json`](theme/theme.colors.manifest.json): light in both modes → `var(--{name}-contrast-white)`, dark in both → `var(--{name}-contrast-black)`, light then dark → `light-dark(var(--{name}-contrast-white), var(--{name}-contrast-black))`.
2. Import it in `theme/theme.colors.css` and copy one palette's companion and role block with the new name.
3. Add it to `palettes` in `theme/theme.colors.manifest.json`.
4. Run `node scripts/utilities.mjs`, `node scripts/bundle.mjs` and `node scripts/check.mjs`. The specimen finds it by itself.

## Component contracts

A contract (`components/{id}.manifest.json`, schema in `components/schema/`) says what a component accepts and renders: `props` (string, boolean, icon, id, options, enum with `values`), and `root`, the anatomy as nested parts. Each part has an element, base `class`, `variants` (prop → value → classes; every value of an enum and both values of a boolean need a set, empty when it adds nothing; a key may carry a condition, `inheritSize|size!=icon`), `attrs` and `text` with `{prop}` templates, and `when` to render only for some props. `node scripts/contracts.mjs` (and `check.mjs`) render every combination of the enum and boolean props and the contract's examples and lint them, and check that each element in the component's docs examples that has a part's base classes is a combination the recipe makes, plus layout classes (widths, margins, grow and shrink). A convenience class listed in `convenience` is built from the recipe, so changing a tone in the contract changes `btn-primary` too. Change a component's classes in its contract and its docs examples together. A contract with `a2ui.name` is in the A2UI catalog (`node scripts/a2ui.mjs` rewrites it); `a2ui.bind` names the props a field writes back, and a prop with `"a2ui": "omit"` (an id the runtime derives) stays out. Layout primitives (column, row, text) have `"docs": "none"` and a `slot` part for their children.

## Adding a playground project

Make `site/playground/{id}/` with `session.json`, `gateway.json` and `context.json` (each names its schema in `$schema`), a `replay.jsonl` (one line per turn: `{prompt, events}`, the events the gateway streams) and an `index.html` copied from `agent-chat` with the stamping markers. Add the page to `HAND_PAGES` and to the Playground section in `SECTIONS` (`scripts/templates.py`), a card to `site/playground/index.html`, and the folder to the list in `scripts/check.mjs` that names stamped pages. `check.mjs` validates the three files against their schemas and each other (models, thinking levels, context sources, files) and parses the replay. `node scripts/serve.mjs` serves the gateway; put `ANTHROPIC_API_KEY` (and `ANTHROPIC_WORKSPACE_ID` if the key needs one) in `.env`, which git ignores.

## Adding a component page

Add an entry to `COMPONENTS` in `scripts/component_docs.py`: a `slug`, `"since": "unreleased"` (`release.mjs` replaces it with the version), `name`, Phosphor `icon`, `group`, `summary`, one `html` snippet using utility classes only, and `use` and `avoid` lists. Then run `python3 scripts/templates.py` and `node scripts/check.mjs`. The page, its sidebar entry, its index card and its class list are generated.

A pattern is the same: an entry in `PATTERNS` in `scripts/pattern_docs.py`, with `components` naming the component slugs it is built from (the lint fails on a slug no entry has). Its page is `p-<slug>.html`, under Patterns in the site map, and the examples lint and audits check it like a component. A block is an entry in `BLOCKS` in `scripts/block_docs.py`, with `components` and `patterns`; its page is `b-<slug>.html`, under Blocks.

## Adding a type role

1. In `theme/theme.type-roles.css`, add `--{role}` pointing at a size (`var(--text-lg)`), and its companions: `--{role}--line-height`, `--{role}--font-weight`, `--{role}--font-family`, plus `--{role}--letter-spacing`, `--font-variant-numeric`, `--text-transform` or `--font-style` when the role needs them. Line height follows `calc(var(--{role}) * (1 + k/2) - 3k px)`; the manifest lists each k.
2. Add the role to `roles` in [`theme/theme.type-roles.manifest.json`](theme/theme.type-roles.manifest.json).
3. Run `node scripts/utilities.mjs`, `node scripts/bundle.mjs` and `node scripts/check.mjs`. The generator finds any `--{role}--font-family` and writes `text-{role}`.

## Changing faces, weights, tracking or leading

These live in the CSS template inside `scripts/utopia.mjs`, not in `theme/theme.typography.css`, which that script overwrites. Edit the template, then run all four scripts in order.

## Releasing

1. Review the changes since the last tag with `/code-review` in Claude Code (`node scripts/release.mjs X.Y.Z` without `--reviewed` prints the range), and fix what it finds.
2. `node scripts/release.mjs X.Y.Z --reviewed` runs every check and the review gate, then commits and tags, or stops and restores the tree.
3. Push only when the owner says so: `git push origin main && git push origin vX.Y.Z`. The checks run locally; there is no CI.

## Git

The repository is `github.com/kimgranlund/nowind`, branch `main`. Commit generated files (`nowind.css`, `classes.md`, `dist/`, the generated manifests) with the change that produced them, after `node scripts/check.mjs` passes.
