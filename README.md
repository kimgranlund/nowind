# Nowind

A runtime CSS foundation with no build step and no dependencies. Link the core file for every utility. You can use the classes in new markup without compiling the CSS again. Nowind gives HTML a small, closed set of style tags over a token layer you can retune, so whoever writes the markup, a person, a CMS or an agent, never has to author a stylesheet or reach for inline styles.

**Agents:** start at [`llms.txt`](https://cdn.jsdelivr.net/npm/nowind-ui@1.13.0/llms.txt) (and [`agents.json`](https://cdn.jsdelivr.net/npm/nowind-ui@1.13.0/agents.json), the same as data): what to load, every registry, whole example pages, the rules and the lint, with no install. [For coding agents](#for-coding-agents) says the same in prose.

Contents: [Why Nowind](#why-nowind) · [Philosophy: classes first](#philosophy-classes-first) · [Getting started](#getting-started) · [For coding agents](#for-coding-agents) · [Theming](#theming) · [Fluid sizing](#fluid-sizing) · [Nowind, Prewind and Tailwind](#nowind-prewind-and-tailwind) · [Reference](#reference) · [Element defaults](#element-defaults) · [Recipes](#recipes) · [Look a name up](#look-a-name-up) · [Check your page](#check-your-page) · [Purge](#purge) · [Variants](#variants) · [Customise](#customise) · [Changing the theme](#changing-the-theme) · [Stability](#stability) · [Browser support](#browser-support) · [Credits](#credits)

If you know Tailwind, you know Nowind's layout, spacing and sizing: `flex`, `p-4`, `gap-2`, `rounded-md`, `shadow-sm`, `max-w-md`, `hover:`, `md:` have the same names. Colour does not: text is `fg-neutral-11`, not `text-gray-700` ([what Nowind leaves out](#what-nowind-leaves-out)). The differences: spacing is Tailwind's numeric scale (`p-4`, `h-9`, `gap-2.5`) and, beside it, t-shirt steps (`p-md`), both scaling fluidly with the base size, colors are Radix-style 12-step palettes, and lengths come from one geometric system instead of arbitrary numbers.

Nowind is directly derived from four systems, and brings its own math to tie them together:

- **[Prewind](https://github.com/codepilotsf/prewind)**: the no-build utility library Nowind grew from. Its shape (one CSS file, a reset layer before global styles before the utilities, t-shirt sizes, a theme file of CSS variables, global first) is Nowind's shape.
- **[Tailwind CSS](https://tailwindcss.com)**: the class vocabulary and the runtime tag system: `property-value` names, v4 names where they differ (`rounded-xs`, `shadow-xs`, `h-dvh`), `hover:`, state and breakpoint variants, `group-*`, `@container` queries.
- **[Radix Colors](https://www.radix-ui.com/colors)**: 12-step scales with alpha steps, regenerated in HCT, as the colour library and the default seeds, mapped to roles by contrast, light and dark through `light-dark()`.
- **[Utopia](https://utopia.fyi)**: fluid type and space scales that grow with the viewport between two sizes, with no media queries.
- **Nowind's own scaling**: one input, `--F` (the body size), drives every length after Affine UI's geometry: control heights (2n at base size n: 32px at 16), insets, gutters, icon boxes and a radius scale that nests concentrically. The fluid scale follows the root font size too, and three tiers (product, content, brand) re-run the whole system at a larger rhythm for a region.


## Why Nowind

**It is a runtime system.** Every class is in the file before the page loads, so it works with HTML that arrives at runtime: streamed responses, CMS output, server-rendered fragments and UI generated on the fly. There is nothing to compile and nothing to purge.

**It is built for agents and generative UI.** A model writing interface markup does best with a vocabulary it already knows, a small set of choices and defaults that look right without help. Nowind gives it exactly that: Tailwind names, a constrained scale, and no need to write CSS or `style=""`. Every class, token and component is also described as data, so an agent can look things up instead of guessing:

- [`nowind.manifest.json`](https://cdn.jsdelivr.net/npm/nowind-ui@1.13.0/dist/manifests/nowind.manifest.json): every class group, variant and count
- [`components.manifest.json`](https://cdn.jsdelivr.net/npm/@nowind-ui/catalogs@1.13.0/dist/components.manifest.json): every documented component (button, dialog, table…) pattern (sign in, settings section, filter bar…) and block (hero, footer, app shell…): its purpose, use, avoid and the utility classes its example uses
- [`nowind.recipes.manifest.json`](https://cdn.jsdelivr.net/npm/nowind-ui@1.13.0/dist/manifests/nowind.recipes.manifest.json): every recipe (`btn`, `field`, `badge`…) and the utility stack it stands for
- [`tokens.registry.json`](https://cdn.jsdelivr.net/npm/nowind-ui@1.13.0/dist/manifests/tokens.registry.json): every token you may set or read, one record each: what it is for, how it is derived, whether it scales with the base size and the viewport, its value in light and dark, when not to use it and what instead, and the switches (mode, tier, scope, material) that change the theme around it
- `packages/core/src/theme/*.manifest.json` and `packages/core/generated/theme/*.manifest.json`: every token, what it is for and how it is derived

**The defaults are the product.** Unstyled HTML already looks considered: the reset themes headings, links, fields, selects, checkboxes, radios, switches, sliders, file inputs, `progress`, `meter`, `mark` and the dialog backdrop, with focus rings, transitions and reduced-motion handling built in. A button is one control tall and a card pads to nest its children's corners without anyone choosing a number. Smaller and larger sizes are there when a design asks for them (nested controls, tiers, icon cells at other steps), but the default is always the sensible one.

**The tokens are yours.** Every class reads a CSS variable. Change a palette, the type scale, the viewport range or the corner curvature in the token layer and every class follows.

## Philosophy: classes first

Prewind works global first. Nowind keeps that order for people, and adds a rule for machines:

1. **Tokens and global CSS** for what should look the same everywhere: retune the theme, or put site-wide rules in `@layer nowind.styles`.
2. **Utility classes** for everything else. Markup carries its own look, so generated UI needs no stylesheet.
3. **No inline styles.** The scale has a step for every common case; if a value isn't on it, it belongs in the token layer.

Markup drives state, too: set `aria-pressed`, `aria-selected`, `aria-current`, `open` or `aria-invalid` and the `pressed:`, `selected:`, `current:`, `open:` and `invalid:` variants follow. No script swaps classes.

## Getting started

Link the fonts and the bundle:

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/nowind-ui@1.13.0/dist/nowind.fonts.css">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/nowind-ui@1.13.0/dist/nowind.min.css">
```

That is the core: the theme, reset, element defaults, every utility and the scopes (`tier-*`, `material-*`, `relief-*`, `scope`, `light`, `dark`, `prose`). Two packs are opt-in, each its own file, so a page that writes only utilities carries none of them:

| File | Link it for | Size (gzip) |
|---|---|---|
| `dist/nowind.min.css` | The core, always | 67 KiB |
| `dist/nowind.classless.min.css` | Plain HTML with no classes: the theme, reset and element defaults, without the utilities, in place of `nowind.min.css` | 19 KiB |
| `dist/nowind.roles.min.css` | Role classes: colour roles (`bg-component-accent-1`, `fg-weak`), type roles (`text-heading-md`), container levels (`p-surface`, `gap-row`), the shell (`w-sidebar`, `h-header`) | 6.3 KiB |
| `dist/nowind.recipes.min.css` | One class per repeated stack (`btn btn-primary`, `field`, `select`, `menu-item`, `alert alert-info`); [Recipes](#recipes) | 3.7 KiB |
| `dist/nowind.all.min.css` | The core, the role classes and the recipes in one file, for a demo or a CodePen | 76 KiB |

Run `nowind find scope p-surface btn` to see which stylesheets you need. The `role` flag describes what a class means. The `pack` field tells you which file to load. Both `scope` and `p-surface` are role classes. Core includes `scope`. Add the roles pack for `p-surface` and the recipes pack for `btn`.

Link core first, then the packs you use in either order. Every file declares the same layer order.

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/nowind-ui@1.13.0/dist/nowind.min.css">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/nowind-ui@1.13.0/dist/nowind.roles.min.css">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/nowind-ui@1.13.0/dist/nowind.recipes.min.css">

<div class="scope p-surface">
  <button class="btn btn-primary" type="button"><span>Save</span></button>
</div>
```

Add the lens script only for `.lens` and the A2UI runtime only to draw surfaces or wire scripted parts. Each part's record in the components index names what it needs beyond the core (`load`).

**Control spacing in this checkout.** The `px-cap`, `ps-cap` and `pe-cap` examples require a newer stylesheet than 1.13.0. For these examples, replace the core CDN link with `<link rel="stylesheet" href="https://nowind.nonoun.io/packages/core/dist/nowind.min.css">` to follow the documentation site’s stylesheet. The starter below uses the pinned release.

The links pin release `v1.13.0`. Or copy `dist/nowind.min.css` (and `dist/nowind.fonts.css`) into your project, from the npm package or, in a clone of this repository, after `npm run build` (the built files aren't committed, so a clone has no `dist/` until it builds). The fonts file is the only one that reaches another host: it imports Inter and Inter Tight from Google Fonts, and declares Inter Field on Google's file and Paper Mono, the face of controls, labels and code, on its own file in `dist/fonts/`, so copy that folder with it. To keep every request on your own host, link `dist/nowind.fonts.local.css` in its place: the same faces (latin and latin-ext) read from the `dist/fonts/` folder beside it, with their licences, so copy the folder with it or link both from the CDN. Leave both out to use other fonts (set `--font-body`, `--font-heading`, `--font-display`, `--font-mono` and `--font-field`); without them every face falls back to the system stack. Releases are in [CHANGELOG.md](CHANGELOG.md). Browse the [component docs](https://nowind.nonoun.io/site/docs/components-index.html), the [showcase](https://nowind.nonoun.io/site/components.html), the [specimen](https://nowind.nonoun.io/site/specimen.html) and the [class list](https://nowind.nonoun.io/site/docs/classes.html) on GitHub Pages.

Most pages want those two links. Nowind also ships each layer on its own, for pages that need only some:

```html
<!-- Classless: plain HTML looks finished (theme, reset, element defaults in one file; about 19 KiB gzipped) -->
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/nowind-ui@1.13.0/dist/nowind.fonts.css">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/nowind-ui@1.13.0/dist/nowind.classless.min.css">

<!-- With your own components: tokens and utilities, no element defaults to fight your buttons -->
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/nowind-ui@1.13.0/dist/nowind.fonts.css">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/nowind-ui@1.13.0/dist/nowind.theme.min.css">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/nowind-ui@1.13.0/dist/nowind.reset.min.css">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/nowind-ui@1.13.0/dist/nowind.utilities.min.css">
```

Always include the theme, or your own replacement for it: every other part reads its tokens. Each layer file declares the same layer order, so the parts can come in any order after it.

```html
<article class="max-w-form p-md rounded-md bg-neutral-1 border border-transparent shadow-sm">
  <span class="text-xs font-mono uppercase tracking-widest fg-neutral-11">Release</span>
  <h3 class="text-base font-semibold">Nowind 1.13</h3>
  <p class="fg-neutral-11">Fluid type, Radix palettes and one geometric system.</p>
  <button class="inline-flex items-center h-8 ps-0 pe-4 rounded-sm state border border-transparent bg-neutral-12 fg-neutral-1 font-medium">
    <i class="icon ph ph-arrow-right size-8 p-1.5 -ms-px"></i><span>Read more</span>
  </button>
</article>
```

Nowind declares its layers under one `nowind` layer: `nowind.theme, nowind.packs, nowind.reset, nowind.defaults, nowind.styles, nowind.recipes, nowind.utilities` (`nowind.theme` holds the tokens; `nowind.packs` is for a palette pack that replaces some of them, and ships empty; `nowind.defaults` styles bare elements; `nowind.recipes` holds the optional recipe classes, and stays empty unless you link them; the utilities sit in sublayers of `nowind.utilities`). Your own `reset` or `styles` layer, or Tailwind's, never merges with one of Nowind's. Put your own CSS in `@layer nowind.styles` and a utility class always wins over it:

```css
@layer nowind.styles {
  .site-nav { display: flex; gap: var(--space-md); }
}
```

### Use it in your project

Nowind is a stylesheet: there is nothing to build. It is on npm as `nowind-ui` too, with the minified files of a release (`npm install nowind-ui`), the one most people install. It installs `@nowind-ui/core` and `@nowind-ui/tools`, and ships their files itself, so every path below works from the CDN; its commands (`nowind`, `nowind-lint`, `nowind-purge`) need Node 18 or later, and Phosphor's icon font is an optional peer (`@phosphor-icons/web`), for pages that load the icons from the package rather than the CDN. Import its parts by name:

| Import | File |
|---|---|
| `nowind-ui` or `nowind-ui/core.css` | The core (`nowind.min.css`) |
| `nowind-ui/classless.css`, `nowind-ui/all.css` | The classless preset; the core with every pack |
| `nowind-ui/theme.css`, `/reset.css`, `/defaults.css`, `/utilities.css` | One layer each |
| `nowind-ui/roles.css`, `/recipes.css` | The packs |
| `nowind-ui/fonts.css`, `nowind-ui/fonts.local.css` | The web fonts from Google; the same faces from the package's own `dist/fonts/` |
| `nowind-ui/lens`, `nowind-ui/purge`, `nowind-ui/lint` | The glass lens; the purge (also `npx nowind-purge`); the lint for HTML, JSX and TSX (also `npx nowind-lint`), both with types |
| `nowind-ui/purge/browser`, `nowind-ui/lint/browser` | The same two on text, without Node, for a page, a worker or an editor ([In a page](#in-a-page)) |
| `nowind-ui/find` | What a class, recipe or token is, from the manifests, as a function with types (also `npx nowind find`; [Look a name up](#look-a-name-up)) |
| `nowind-ui/vite`, `nowind-ui/postcss` | The purge as a Vite or PostCSS plugin, run when the app builds ([Build with Vite or PostCSS](#build-with-vite-or-postcss)) |
| `nowind-ui/manifests/*` | The manifests: classes, recipes, defaults and the theme's |

Nowind is eight packages on npm at one shared version, built from the folders under `packages/` in its repository:

| Package | What it holds |
|---|---|
| `nowind-ui` | The easy install: the CSS, the fonts, the manifests and the tools, every path above |
| `nowind` | The `nowind` command alone, so `npx nowind` works without an install. It runs `nowind-ui`'s |
| `@nowind-ui/core` | The CSS, the fonts, the manifests, the DTCG tokens and VS Code's class data: `nowind-ui`'s exports but the tools, and [Signals](#signals) at `/signals` |
| `@nowind-ui/tools` | The purge (`nowind-purge`), the lint (`nowind-lint`), one command for both with a lookup (`nowind`) and the Vite and PostCSS plugins |
| `@nowind-ui/components` | The component contracts and their schema, with the render, chart-geometry and schema modules |
| `@nowind-ui/patterns` | The pattern, block and widget trees and their schemas |
| `@nowind-ui/catalogs` | The A2UI catalogs and the components manifest |
| `@nowind-ui/a2ui` | The A2UI runtime, with its catalogs ([Generating UI as data](#for-coding-agents)) |

The A2UI runtime, its catalogs, the component contracts and the patterns are experimental ([Stability](#stability)), and packages of their own, so a site that wants only the CSS doesn't install them. `nowind-a2ui` is now `@nowind-ui/a2ui`.

1. **Get the file.** Link it from the CDN as above, install it (`npm install nowind-ui`, then `import "nowind-ui";` for the core or `import "nowind-ui/fonts.css";` for a part), or download `dist/nowind.min.css` from a release tag into your project (`public/`, `static/` or a `vendor/` folder). To update, change the tag in the link or copy the newer file; [CHANGELOG.md](CHANGELOG.md) lists what changed.
2. **Load it once, before your own CSS.** In plain HTML, a `<link>` in the `<head>`. With a bundler, import the copied file from your entry point (`import "./vendor/nowind.min.css";` in Vite or webpack). Link or import `dist/nowind.fonts.css` before it for the default faces; it holds the one remote import (Google Fonts), which bundlers leave as it is.
3. **Add the icons if you use them.** Link Phosphor's web font ([Buttons, fields and icons](#buttons-fields-and-icons)).
4. **Write classes in your markup.** Frameworks need nothing special: `className` in React, `class` in Vue, Svelte and templates. State variants read ARIA attributes (`aria-pressed`, `aria-selected`, `aria-current`, `aria-expanded`, `open`), so set the attribute and the class follows.
5. **Optional packs.** Link `dist/nowind.recipes.min.css` after the bundle to write `btn btn-primary` instead of the utility stack ([Recipes](#recipes)), and `dist/nowind.roles.min.css` for classes marked `pack=roles`.
6. **Check a page or a component** with the linter ([Check your page](#check-your-page)); `npx nowind-lint src/` reads JSX and TSX too.
7. **Cut it to what you use** (optional). `dist/js/nowind.purge.mjs` keeps only the rules whose classes appear in your files; it needs Node and nothing else ([Purge](#purge)). With Vite or PostCSS, a plugin does it when the app builds ([Build with Vite or PostCSS](#build-with-vite-or-postcss)).

**Beside CSS you already have.** CSS outside any layer beats every layer, so an existing stylesheet overrides Nowind's utilities wherever both set a property. Move your rules into `@layer nowind.styles`, so a utility class wins over them; a layer of your own with another name, declared after Nowind loads, comes after the whole `nowind` layer and beats its utilities too. A reset of your own repeats Nowind's: drop it, or link only the theme and utilities.

**Beside Tailwind.** Don't load both on one page: the class names overlap (`p-4`, `h-8`, `rounded-sm`) but Nowind's lengths are fluid, and whichever stylesheet comes later wins. Move a page at a time, or keep Tailwind and link Nowind's tokens (`dist/nowind.theme.min.css`) only. Both name `--text-*`, `--font-*` and `--shadow-*`: Nowind's tokens sit in a layer, so the layer the page declares last wins.

### The theme

`packages/core/src/theme.css` holds the token layer: colors, type, space, geometry, radii, shadows, motion and materials, each a group of CSS variables in `packages/core/src/theme/` (written by hand) and `packages/core/generated/theme/` (written by the scripts). The bundle inlines it. To retune, override tokens in your own CSS on `:root` (see [Customise](#customise)), or edit the theme files and rebuild (see [Changing the theme](#changing-the-theme)).

Fonts load from their own file, `packages/core/src/fonts.css` (`dist/nowind.fonts.css`), not the theme: Inter (`--font-body`), Inter Tight (`--font-heading`, `--font-display`) from Google Fonts, and Paper Mono (`--font-mono`, and `--font-control` for buttons, fields' labels and other controls; `--font-field` is the same face with a caret as tall as the line) from the package's own `dist/fonts/`, each with a system fallback. For controls in the reading face, set `--font-control: var(--font-body)` and `--font-field: "Inter Field", var(--font-body)` (Inter with the same tall caret). Without it the theme makes no request to another host. `dist/nowind.fonts.local.css` is the self-hosted twin: Google's own files for latin and latin-ext, kept in `dist/fonts/` with their SIL Open Font Licences.

### The included reset

The reset (`packages/core/generated/reset.css`, the `nowind.reset` layer, every selector in `:where()`) sets `box-sizing`, zero-width solid borders in `--border` (neutral step 7 by default), so `border` sets only a width, sizes unsized headings from the type roles, keeps link underlines, gives buttons, links and text fields a focus ring (a field's lies over its border), themes native form controls, transitions every interactive element and turns motion off for people who ask for less.

## For coding agents

If you are an agent writing markup with Nowind, this is the route. `AGENTS.md`, `CLAUDE.md` and the folder contracts `AGENTS.md` routes to (`CONTEXT.md`, `INDEX.md`, `INSTRUCTIONS.md`, `CONTRIBUTING.md`) are for changing Nowind itself; you don't need them to use it.

**Start at `llms.txt`.** Every package carries the same entry file at its root, on the CDN with no install: [`llms.txt`](https://cdn.jsdelivr.net/npm/nowind-ui@1.13.0/llms.txt), and the same as data in [`agents.json`](https://cdn.jsdelivr.net/npm/nowind-ui@1.13.0/agents.json): the load lines, the hosts a page reaches, a whole-page recipe, every registry below, the example pages, the rules, the lookup and the lint.

1. **Link the CSS** from [Getting started](#getting-started), and Phosphor's icon font if you use icons ([Buttons, fields and icons](#buttons-fields-and-icons)). Set theme overrides in your stylesheet and use utility classes in your HTML. Reserve inline styles for data. For example, a mark placed by its value carries it as a custom property (`style="--x: 20%"`) that a class reads (`start-(--x)`).
2. **Find the part you need** in [`components.index.json`](https://cdn.jsdelivr.net/npm/@nowind-ui/catalogs@1.13.0/dist/components.index.json), small enough for a prompt (under 96 KiB): every component, pattern, block and widget, one record each, with its purpose, status, props (`name: type`), an A2UI example (put `example` and any `exampleChildren` together in the components array), what to avoid, what to load beyond the core, whether it draws icons, and paths to its contract, schema and docs. Not sure which part? [`chooser.json`](https://cdn.jsdelivr.net/npm/@nowind-ui/catalogs@1.13.0/dist/chooser.json) lists jobs by kind of page (form, navigation, status, report, layout, agent, glance), each with the part for it and what to use instead. The full records, with the classes each example uses, are [`components.manifest.json`](https://cdn.jsdelivr.net/npm/@nowind-ui/catalogs@1.13.0/dist/components.manifest.json). Whole pages to start from: [form](https://cdn.jsdelivr.net/npm/nowind-ui@1.13.0/examples/form.html), [settings](https://cdn.jsdelivr.net/npm/nowind-ui@1.13.0/examples/settings.html), [dashboard](https://cdn.jsdelivr.net/npm/nowind-ui@1.13.0/examples/dashboard.html), [report](https://cdn.jsdelivr.net/npm/nowind-ui@1.13.0/examples/report.html) and [app frame](https://cdn.jsdelivr.net/npm/nowind-ui@1.13.0/examples/app-frame.html), each linking the CDN only and passing the page lint.
3. **Read its contract** before you write it. [`packages/components/components/`](packages/components/components) holds one JSON file per component: its props, its parts with their base classes, a class set per variant (size, tone, state), its states and events, its accessibility, examples, the don'ts (each with why and what to use instead) and the alternatives. [`packages/patterns/patterns/`](packages/patterns/patterns), [`packages/patterns/blocks/`](packages/patterns/blocks) and [`packages/patterns/widgets/`](packages/patterns/widgets) hold whole tasks, page sections and glanceable cards as trees of those components. The schemas are in [`packages/components/schema/`](packages/components/schema) and [`packages/patterns/schema/`](packages/patterns/schema).
4. **Generating UI as data?** [`nowind.catalog.json`](https://cdn.jsdelivr.net/npm/@nowind-ui/catalogs@1.13.0/dist/nowind.catalog.json) is an A2UI catalog of the same components, with worked pattern, block and widget surfaces to start from. The runtime that renders A2UI messages against it is its own npm package, `@nowind-ui/a2ui` (`npm install @nowind-ui/a2ui`, then `import { Surface } from "@nowind-ui/a2ui"`): one file with no imports (`dist/js/a2ui.bundle.js`, with its types). It draws Nowind's classes, so the page links or imports `nowind-ui` too. By default it loads the runtime catalog, `@nowind-ui/a2ui/catalog.runtime.json`: what drawing reads, about 29 KiB gzipped, so a page makes two requests. The full catalog, `@nowind-ui/a2ui/catalog.json` (about 109 KiB), adds the pattern, block and widget surfaces and each contract's docs, for an agent writing surfaces; pass its URL to `loadCatalog` when the page needs them. `@nowind-ui/a2ui/modules` is the same runtime as separate modules, and `@nowind-ui/a2ui/components.manifest.json` the components manifest. From the CDN:

   ```js
   import { loadCatalog, Surface } from "https://cdn.jsdelivr.net/npm/@nowind-ui/a2ui@1.13.0/dist/js/a2ui.bundle.js";
   const lib = await loadCatalog();
   const surface = new Surface(document.querySelector("#app"), lib, { onAction: (a) => console.log(a) });
   ```

   Its source is [`packages/a2ui/src/a2ui.js`](packages/a2ui/src/a2ui.js), with its types in [`packages/a2ui/src/a2ui.d.ts`](packages/a2ui/src/a2ui.d.ts). Each contract's props and each A2UI node are typed in [`types.d.ts`](https://cdn.jsdelivr.net/npm/@nowind-ui/components@1.13.0/dist/types.d.ts) (`@nowind-ui/components/types.d.ts`), written from the contracts and the catalog.

   Without a bundler, an import map gives the modules their package names:

   ```html
   <script type="importmap">
   { "imports": {
     "@nowind-ui/a2ui": "https://cdn.jsdelivr.net/npm/@nowind-ui/a2ui@1.13.0/dist/js/a2ui.bundle.js",
     "@nowind-ui/components/": "https://cdn.jsdelivr.net/npm/@nowind-ui/components@1.13.0/"
   } }
   </script>
   <script type="module">
     import { loadCatalog, Surface } from "@nowind-ui/a2ui";
     import { icons } from "@nowind-ui/components/dist/icons/index.js";
   </script>
   ```
5. **Check what you wrote** with the linter ([Check your page](#check-your-page)): `npx -p nowind-ui nowind-lint --page page.html`, no clone needed (`-p` names the package, so npx never fetches another by the command's name). Each finding names the element, the rule and the fix.

Rules that keep generated markup on the system:

- Start new themes with `data-spacing="linked"` on the root or a region. Two control units separate parts and two layout units separate controls. Use `nowind find --control-part-gap --json` to inspect the gap. The control stacks below describe classic spacing outside linked regions.
- Use Tailwind's numeric spacing steps (`p-4`, `gap-2.5`); every length scales with the base size.
- Text padding adapts to the corner at each edge. Use `px-cap` for both edges or `ps-cap` and `pe-cap` separately. The inset is `(height + min(radius, height / 2) / corner factor) / 3`. A 32px control gets 10.67px at square corners, about 14.06px at Nowind’s default curve and 16px at a round pill. Set `--corner-factor: 1` with `--corner-shape: round` for circular corners.
- A control is `h-8` with `px-cap` and `rounded-sm text-base`, plus a border width (`border`, or `border border-transparent` on a fill). A leading icon makes it `ps-0 pe-cap`, and the icon a cell as tall as the control (`icon size-8 p-1.5 -ms-px`: the cell is its own space, so there is no gap); an icon-only control is `size-8 p-0` holding an `icon size-8 p-1.5 -m-px`. Wrap a label in a `<span>`.
- A card is `p-6 rounded-md border border-transparent bg-neutral-0`; a table's or code block's text sits one step in from that (`ps-5`, `pe-5` on the outer cells, `px-4` between columns).
- Colour by palette step: fills 1–5 (9 for a solid, with `fg-{palette}-contrast` on it), borders 5–8 (2 for a card's or a rule's quiet edge, 3 where it sits on a step 2 band), text 11–12 (on a dark bar, `bg-neutral-12`, 1–2, and 6 when quiet). There is no `dark:`; every colour already switches with the mode.
- State comes from attributes: set `aria-pressed`, `aria-selected`, `aria-current`, `aria-expanded`, `open` or `aria-invalid`, and the matching variant (`pressed:`, `selected:`…) applies. A hover tint is the `state` class.
- Recipes (`btn`, `field`, `card`…) are optional shorthands from [`nowind.recipes.manifest.json`](https://cdn.jsdelivr.net/npm/nowind-ui@1.13.0/dist/manifests/nowind.recipes.manifest.json), in their own file; the utility stacks are the source.

Every file above is plain text on GitHub: read it from `https://raw.githubusercontent.com/kimgranlund/nowind/main/` followed by its path. Each release also ships the manifests in `dist/manifests/`, with `dist/manifests/index.json` naming each, so a tool reads a pinned version from the CDN (`https://cdn.jsdelivr.net/npm/nowind-ui@1.13.0/dist/manifests/index.json`).

## Theming

### Linked control spacing

Start a new theme with `data-spacing="linked"` on the root. Put the SVG or icon next to a `<span>` around the button label. The linked control supplies the gap. For an existing page, migrate a region at a time. Unconfigured pages keep classic geometry. Use a native button, a recipe or the rendered component contract. Leave out manual height, padding and gap classes to let linked geometry choose them.

```html
<div><button type="button">Keep classic</button></div>
<div data-spacing="linked">
  <div role="toolbar" aria-label="Edit" style="--control-height-steps: 10">
    <button type="button">Undo</button>
    <button type="button">Redo</button>
  </div>
  <button type="button">Save</button>
</div>
```

At a 16px base, the first button keeps its classic padding and 32px height. Save has a 32px minimum and 8px padding. The toolbar has a 40px minimum and 10px padding in each button. Set `--control-part-gap-units: 3` there for 15px between a glyph and its label. Set `--layout-factor: 0.75` for 6px between buttons. Remove the declarations to follow the parent. Remove the attribute to undo the migration. Keep `gap-2` for exactly two text steps and `px-4` for four. Row and Column use linked spacing around controls and fields when you omit `gap` or set it to `auto`. Explicit values stay fixed, including `none` (zero), `sm` (four text steps) and `lg` (eight). For a local type size, set `font-size` and the `scope` class together.

Set `--body-line: 2` on a linked document or region for double-spaced paragraphs and multiline text. A textarea without a row count still reserves six lines. Buttons and single-line fields use `--label-line`. In a linked Select, options follow the field’s height and corner radius, including options inside a group.

In a linked form without a class, set `--form-gap` between groups and `--label-gap` between labels and fields. When a label and its field are direct children, margins supply both distances and the grid starts with zero row gap. A CSS `row-gap` adds space between all grid rows, including those direct pairs. Set `--form-gap: 0px` to use only the CSS gap between groups. When each pair shares a wrapper, the grid gap separates the wrappers and leaves the label spacing inside each unchanged.

A local `--button-height: 40px` or `--field-height: 40px` sets that control’s minimum, makes its inner unit 5px and leaves siblings alone. This applies to individual native controls, recipes and rendered controls. Use `--control-height-steps` on a region to change all of them together.

Linked text ends use two control units measured inside the border. For thirds set `--control-thirds: 1`. A square, rounded or pill corner (`--control-radius-units: 0`, `1.5` or `4`) changes only the exposed text ends to (height + capped radius) ÷ 3. A separate icon gets its own two-unit end and one part gap. Put labels in spans. Give an icon-only button an accessible name. Text field accepts `icon`, `prefix`, `children` (independent actions), `suffix` and `endIcon` around the editable value. Keep menus out of buttons.

[Compare the same button and look up each role](https://nowind.nonoun.io/site/docs/reference.html#linked). The token registry and DTCG extension give linked values under `linked` alongside classic values. To inspect a published token use `nowind find --control-side-padding --json`.


### Colors

After Radix, each palette is twelve steps plus twelve alpha steps. All of them are mixed from one colour, the palette's seed, so [one line](#customise) changes a palette, and each step switches for dark mode by itself. There is no `dark:` variant.

Palettes: `neutral` (sand, a warm grey), `accent-1` (orange, for focus, links, live states and the `accent` tone; main buttons and chosen items are `neutral-12`), `accent-2` (violet), `accent-3` (plum), `accent-4` (crimson), `danger`, `warning`, `success`, `info`.

- **Steps** for direct use: `bg-neutral-3`, `fg-accent-1-11`, `border-danger-7`, `bg-neutral-a4`, `fg-neutral-1` (text on `bg-neutral-12`).
- **Roles** by contrast, for your own CSS and role classes: `--bg`, `--component-weak` / `--component` / `--component-strong` (rest, hover, pressed), `--border-weak` / `--border` / `--border-strong`, `--solid` / `--solid-strong`, `--fg-subtle` / `--fg-weak` / `--fg` / `--fg-strong`, each with a palette suffix (`--border-danger`, `--fg-accent-1-weak`). Every role is a token; classes exist for the roles of neutral, `accent-1` and the four statuses (`fg-danger`, `bg-component-accent-1`), while `accent-2` to `accent-4` use their raw steps (`bg-accent-2-4`, `fg-accent-3-11`).

A page follows the OS setting; `data-color-mode="dark"` (or `light`) on any element forces a mode inside it.

### Tokens in your own CSS

```css
@layer nowind.styles {
  .callout {
    padding: var(--space-md);
    background: var(--component-accent-1-weak);
    border: var(--border-width) solid var(--border-accent-1-weak);
    border-radius: var(--radius-md);
    corner-shape: var(--corner-shape);
    color: var(--fg-accent-1);
  }
}
```

The full list, with what each token is for, how it is derived, whether it scales and when not to use it, is `nowind-ui/manifests/tokens.registry.json` ([on the CDN](https://cdn.jsdelivr.net/npm/nowind-ui@1.13.0/dist/manifests/tokens.registry.json)); the manifests in `packages/core/src/theme/` and `packages/core/generated/theme/` hold the reasons and formulas.

## Fluid sizing

Nowind starts from Tailwind's scales and then runs them through its own systems.

**Tailwind's steps.** Type is Tailwind v4's scale as fractions of the base, with Tailwind's line heights: `text-xs` 0.75, `sm` 0.875, `base` 1, `lg` 1.125, `xl` 1.25, `2xl` 1.5, `3xl` 1.875, `4xl` 2.25, `5xl` 3, `6xl` 3.75. Space is Tailwind's spacing unit, `--spacing`, a quarter of the base: the numeric classes take Tailwind v3's steps (`p-0.5` to `p-96`, `h-9`, `size-10`, `w-64`, `inset-4`, `-mt-px`), each N × `--spacing`, and the t-shirt names are the same values: `3xs` 1, `2xs` 2, `xs` 3, `sm` 4, `md` 6, `lg` 8, `xl` 12, `2xl` 16, `3xl` 24, `4xl` 32. `h-N` and `w-N` set height and width, as in Tailwind; `min-h-8` keeps a control's as a minimum. Breakpoints and the `@container` query widths are Tailwind's; page widths are `max-w-text`, `max-w-form` and `container`. A page's bands follow one model: a `<section>` is the band (the full width and its background, no padding); a container inside it gives the content the page gutter, a width and the space above and below (`container`, `container-text` for a reading measure, `container-form`, `container-wide`, `container-full`, with `py-*`); the content stacks inside on `space-y-*`, and `push-last` on a column sends its last part to the bottom (a card's actions in a row of cards). Sections stack with no gap. At a 16px base every step is Tailwind's exactly.

**Utopia's base.** The base itself is fluid, as in Prewind: a CSS `clamp()` from 14px on a phone to 18px on a wide screen, so every step grows with the viewport and keeps its ratio to the base. Both ends follow the root font size (a 14px root runs from 12.25px to 15.75px). Set `--fluid: 0` on `:root` and the scale stops following the viewport: the base is the root size at every width (a 14px root gives 14px text in a 28px control), and every step, space and length follows. Set it on a `.scope` or a tier region (`tier-product`, `-content`, `-brand`) to pin only that region; the sizes are worked out on those elements, so on any other element it does nothing.

Nowind's own systems act on that base:

- **One input.** Space steps are multiples of `--F`, the body size, and so is every control length. At the root `--F` is the fluid body size; inside a `.scope` or a tier it is that element's own font size, so a region with smaller type spaces itself to match.
- **Proportional geometry, after Affine.** Every control length is a multiple of `--spacing` (n/4): the slot (6 units, 1.5n), the margin (1 unit), the control height (slot + 2 margins, 8 units, 2n), the small control (6 units), the icon box (5 units), the inset (margin − border) and the gutter. A control keeps its proportions at every base size. Controls, fields, segmented controls, toolbars, table rows and menu items share one height.
- **The root scales everything.** The vw term of every clamp is scaled by the root font size (CSS typed arithmetic), so `html { font-size: 14px }` resizes type, space, radii and controls by 14/16 at any width. Breakpoints stay in px.

| Base size n | 12 | 14 | 16 | 18 |
|---|---|---|---|---|
| Control height (2n, `h-8`) | 24 | 28 | 32 | 36 |
| Slot, small control (1.5n, `h-6`) | 18 | 21 | 24 | 27 |

### Radius and nesting

One unit runs the radius scale: each step is one margin, times `--corner-factor`, from the next (`rounded-xs` one step under the control, `rounded-sm` the control, `rounded-md` one step over for cards and popovers, `rounded-lg` two for dialogs, `rounded-xl` three; below them `rounded-2xs`, half of `rounded-xs`, for a corner that almost points, such as a message tail). The padding between two levels is the inset, `p-inset`, so a container holds the next step down with parallel curves; for any other padding, `rounded-inner` takes the parent's radius minus its padding and border, times the same factor. The factor (1.57) keeps the curves parallel in the shape `--corner-shape` draws; round corners take 1.

```html
<div popover class="p-inset rounded-md border">
  <a class="h-8 px-cap rounded-sm">Rename</a>
</div>
```

### Sizes

A smaller or larger component is a region with a smaller or larger base: wrap it in `scope text-sm` or `scope text-lg` and every length inside recomputes from that size. Inside a scope, leave `text-base` off so the component's text follows too.

```html
<div class="scope text-sm">
  <button class="inline-flex items-center h-8 ps-0 pe-cap rounded-sm border border-transparent bg-neutral-a2 font-medium">
    <i class="icon ph ph-download-simple size-8 p-1.5 -ms-px"></i><span>Export</span>
  </button>
</div>
```

### Tiers

A tier re-runs the whole system for a region at a different rhythm, as product, editorial and marketing surfaces need:

| Class | Body size | Spacing |
|---|---|---|
| `tier-product` | the base | 1× |
| `tier-content` | + 2px | 1.5× |
| `tier-brand` | + 4px | 2× |

Every length inside a tier recomputes: type, space, controls, radii and shadows. Tiers nest without stacking: a `tier-product` frame inside a `tier-content` page is product-sized again.

## Nowind, Prewind and Tailwind

**Choose Nowind when:**

- You want one runtime file, no build, no dependencies
- Markup is written or generated at runtime, by people, a CMS or a model
- You want defaults that look right and a constrained scale over arbitrary values
- You want Radix-style palettes, fluid sizing and dark mode without configuration

**Choose Tailwind when:** you want arbitrary values (`w-[347px]`), a build step's tree-shaking, or a plugin ecosystem.

### What Nowind adds to Prewind

- Grid (`grid-cols-1` … `12`, `col-span-*`), container queries (`@container`, `@md:`) and a `2xl:` breakpoint
- State variants driven by ARIA (`pressed:`, `selected:`, `current:`, `expanded:`, `open:`, `invalid:`, `has-checked:`, `disabled:`) and group variants (`group-hover:`, `group-open:`)
- A state layer: `state` washes the text color over any element on hover, focus, press and selection, in any palette
- Transitions on by default, spring easings, `animate-spin`, `animate-pulse`
- Control geometry in utility classes (`h-8 px-cap`, `size-8`; small `h-7 px-cap rounded-3.5` and large `h-9 px-cap rounded-4.5`), icon cells (`icon`, sized by `size-*`, its glyph chosen by a padding step) and nesting radii
- Radix palettes with alpha steps and roles; `text-{size}` sets the line height, as in Tailwind v4
- Tiers, materials (`material-frosted`, `material-glass` with a refracting `lens`: link `dist/js/nowind.lens.js` for the refraction, which Chromium draws; elsewhere glass keeps its blur) and a themed reset for native controls
- Logical sides (`ps-`, `me-`, `start-`, `border-s`, `rounded-e-*`) for right-to-left languages

### What Nowind leaves out

Layout, spacing, sizing, type sizes, borders, radius, shadows and motion keep Tailwind v4's names. Colour does not. Each Tailwind class below is left out on purpose; write the class beside it instead. `packages/core/generated/nowind.manifest.json` (`tailwind.omitted`) lists the same, and `tooling/checks/check.mjs` keeps the list true.

| Tailwind | Nowind |
|---|---|
| `text-{color}-{50…950}`, `bg-{color}-{50…950}`, `border-{color}-{50…950}` (`text-gray-700`, `bg-blue-500`) | a 12-step palette under Nowind's names, with `fg-` for text: `fg-neutral-11`, `bg-neutral-12`, `border-neutral-6` |
| `text-white`, `text-black` | `fg-white`, `fg-black` (`text-*` is the size) |
| `focus:*` (`focus:outline-none`) | `focus-visible:` colour variants; the focus ring is the reset's |
| `place-*` | `items-center justify-items-center` (grid) or `items-center justify-center` (flex) |
| `space-x-*` | `gap-*` |
| `divide-*` | a `border-t` on each item |
| `ring-*` | `border` and `focus-visible:` border colours |
| `line-clamp-*` | `truncate` for one line |
| `order-*`, `translate-*`, `scale-*`, `inset-x-*` | grid placement (`col-start-*`) and logical insets (`start-0 end-0`) |
| `size-full` | `w-full h-full` |
| `dark:*`, `bg-opacity-*`, arbitrary values (`w-[347px]`) | nothing: colours are `light-dark()`, transparency is an alpha step (`bg-accent-1-a3`), and a value the scale lacks belongs in the token layer |

Margins and colours have no breakpoint variants either: breakpoint and container variants cover layout only. The linter below names any class the bundle doesn't define.

### From the shorthands

1.0.0 removed the shorthands pack: `dist/nowind.shorthands.min.css`, its `shorthands.css` export and the 20 classes in it, each one class for what numeric utilities write out. The lint (`nowind.lint.mjs`) finds each in your markup and names its replacement.

| Was | Write |
|---|---|
| `control-sm` | `h-7 px-3.5` |
| `control-lg` | `h-9 px-4.5` |
| `control-square-sm` | `size-7 p-0` |
| `control-square-lg` | `size-9 p-0` |
| `rounded-control-sm` | `rounded-3.5` |
| `rounded-control-lg` | `rounded-4.5` |
| `h-control` | `min-h-8` |
| `size-control` | `size-8 p-0` |
| `min-w-control` | `min-w-8` |
| `px-control` | `px-4` |
| `ps-control` | `ps-4` |
| `pe-control` | `pe-4` |
| `h-nested` | `min-h-6` |
| `size-nested` | `size-6 p-0` |
| `min-w-nested` | `min-w-6` |
| `px-nested` | `px-2.5` |
| `size-feature` | `size-24 p-0` |
| `ps-glyph` | `ps-1.5` |
| `gap-gutter` | `gap-1` |
| `gap-gutter-half` | `gap-0.5` |

The replacement gives a box the old class's size, padding, radius or gap. The pack also adjusted some boxes by what they held; where your markup has one of these, write this instead:

| The box | Write |
|---|---|
| `px-control` starting or ending in a nested control (`h-nested`, `size-nested`), or ending in a bare `select-base p-0` or a date or time input | `ps-1 pe-4`, `ps-4 pe-1`, or `px-1` for both sides, in place of `px-4` |
| `px-nested` starting or ending in one of those | `ps-0 pe-2.5`, `ps-2.5 pe-0`, or `px-0` for both sides, in place of `px-2.5` |
| `px-control` or `px-nested` ending in an `h-full` child | `ps-4 pe-0` or `ps-2.5 pe-0`; and where the box was `h-control` or `h-nested`, `self-stretch min-h-0` on the child in place of `h-full` |
| `select-base` with `px-control` or `px-nested` | `ps-4 pe-1` or `ps-2.5 pe-0` |
| A date or time input that is itself the control (`h-control px-control`, `h-nested px-nested`) | `ps-4 pe-1` or `ps-2.5 pe-0`: its picker key is an icon box, no longer a square as tall as the input |
| A table cell with `h-control` or `h-nested` | `h-8` or `h-6` in place of `min-h-8` or `min-h-6`, which a cell ignores |
| `size-control`, `size-nested` or `control-square-*` in a stretching row | `self-center`, and `leading-none` where it holds bare text |
| `size-control`, `size-nested` or `size-feature` that grew with its content | `min-h-8 min-w-8`, `min-h-6 min-w-6` or `min-h-24 min-w-24` in place of the fixed size, with `aspect-square` to stay square as it grows |

Two adjustments have no replacement:

- **A letter-spaced label.** In a `px-control` or `px-nested` box, a `<span>` directly inside, letter-spaced by `tracking-*` or a text class on it or on the box, was pulled in at its end by one letter-space, so it sat centred. Now it sits half a letter-space towards the start (about a pixel at `tracking-widest`). To centre it, give the span an end margin in your own CSS, such as `margin-inline-end: calc(-1 * var(--tracking-widest))`.
- **A picker's options in a `control-sm` or `control-lg` text field box.** In a `select-base` there, the gap between an option's check and its label was 3.5px or 4.5px; it is now the 4px every other picker has.

## Reference

Every class and its declarations: [the class list](https://nowind.nonoun.io/site/docs/classes.html), or browse them as [regular](https://nowind.nonoun.io/site/docs/classes.html) and [role](https://nowind.nonoun.io/site/docs/roles.html) classes. Regular classes name a step or a value (`p-md`, `text-lg`, `bg-neutral-3`); role classes name a role (`p-surface`, `fg-weak`, `text-heading-md`). Your markup may use either. The utility examples here and in the docs use regular classes, so every step they choose is visible.

| Group | Examples |
|---|---|
| Spacing | `p-4`, `px-6`, `mt-3`, `-mt-px`, `gap-2.5`, `space-y-4` (and the named `p-md`, `gap-sm`), `mx-auto`, `p-inset` |
| Type | `text-xs` … `text-6xl`, `font-medium` … `font-extrabold`, `font-display`, `font-mono`, `tracking-tight`, `uppercase`, `tabular-nums`, `truncate` |
| Color | `fg-neutral-11`, `bg-neutral-12`, `fg-neutral-1`, `border-neutral-6`, `bg-neutral-a4` |
| Borders and radius | `border`, `border-2`, `border-b`, `border-dashed`, `rounded-2xs` … `rounded-xl`, `rounded-full`, `rounded-inner` |
| Shadow | `shadow-xs` … `shadow-xl`, `inset-shadow-xs`, `inset-shadow-sm` |
| Controls and icons | `h-8 px-cap` (squares `size-8 p-0`), small controls in an inset `h-6 px-cap`; small and large `h-7 px-cap rounded-3.5` and `h-9 px-cap rounded-4.5` (28 and 36px at a 16px base; squares `size-7 p-0`, `size-9 p-0`; icon cells `size-7` and `size-9`, their padding a step less or more so a glyph keeps its size); `icon` (a square cell: `size-*` for the cell, a padding step for the glyph). |
| Layout | `flex`, `grid`, `grid-cols-3`, `col-span-2`, `basis-1/3`, `items-center`, `justify-between`, `container`, `@container` |
| Sizing | `w-full`, `w-fit`, `w-1/3`, `max-w-text`, `max-w-form`, `max-w-md` … `max-w-7xl`, `min-h-dvh`, `aspect-video`, `aspect-square` |

### Text sizes in practice

Leave a page's headings unsized where they head the page or a section: the reset gives `h1`–`h6` the heading roles (`text-heading-xl` and down). A title inside a card, list, alert or dialog is smaller than a section heading, so size it from the contract below (`text-lg font-semibold`, the next size up from the body); a classless `dialog` sizes its own heading. Every example follows one size contract, enforced by the examples lint: controls, table cells and body copy are `text-base`; labels, table headers, supporting lines and badges `text-sm`; titles `text-lg font-semibold`, the next size up from the body; and an icon takes the step of the text beside it. The [Type and space](https://nowind.nonoun.io/site/docs/type-space.html) page has the table.

### Buttons, fields and icons

Buttons and fields come three ways: a bare `<button>` or `<input>` takes the element defaults; a recipe (`btn`, `field`) is one class for the common stack; and the utility stacks below build or override any part. When a control holds an icon, wrap its text in a `<span>` (`<button><i class="icon …"></i><span>Save</span></button>`), so the reset can trim it to its cap height and centre the letters (table cells keep their padding, so a cell lines up with its header). An icon that leads a line of text that may wrap (a list item, a callout) sits on the first line with `items-first-line` on the row; put the text size on the row, since the icon takes the row's line height: `<li class="flex items-first-line gap-1 text-base"><i class="icon ph ph-check"></i><span>…</span></li>`.

```html
<button class="inline-flex items-center h-8 ps-0 pe-cap rounded-sm state border border-transparent bg-neutral-a2 fg-neutral-12 font-medium">
  <i class="icon ph ph-floppy-disk size-8 p-1.5 -ms-px"></i><span>Save</span>
</button>

<div class="flex items-center gap-1 h-8 ps-0 pe-cap rounded-sm border border-transparent hover:border-neutral-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-a2 text-base cursor-text transition">
  <i class="icon ph ph-scales fg-neutral-11 size-8 p-1.5 -ms-px -me-1"></i>
  <input inputmode="decimal" class="grow min-w-0 h-full p-0 border-0 bg-transparent" value="72.5">
  <span class="fg-neutral-11">kg</span>
</div>
```

Icons use [Phosphor](https://phosphoricons.com)'s web font; link the weights you use (`ph` regular, `ph-bold`, and `ph-fill` for a filled glyph such as Rating's stars):

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@phosphor-icons/web@2.1.2/src/regular/style.css">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@phosphor-icons/web@2.1.2/src/bold/style.css">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@phosphor-icons/web@2.1.2/src/fill/style.css">
```

Every glyph sits in an `icon` box, one slot square.

Where the font can't load (a strict CSP, a sandbox that blocks a font host or `fetch`), draw the icons as inline SVG instead: `@nowind-ui/components` ships every icon its contracts and trees draw as one ES module each (`dist/icons/<name>.js`, `-bold` or `-fill` for those weights) and all of them in `dist/icons/index.js`. `inlineIcons(html, icons)` (from the A2UI bundle, or `@nowind-ui/components/lib/icons.mjs`) swaps each `<i class="icon ph ph-x">` it has for the same `<i>` holding the SVG, and the A2UI `Surface` does it for you with `{ icons }`:

```js
import { icons } from "https://cdn.jsdelivr.net/npm/@nowind-ui/components@1.13.0/dist/icons/index.js";
import { inlineIcons } from "https://cdn.jsdelivr.net/npm/@nowind-ui/a2ui@1.13.0/dist/js/a2ui.bundle.js";
el.innerHTML = inlineIcons(html, icons);
```

An icon the set lacks keeps its font classes.

### Patterns

Each pattern is a stack of utility classes. Where the element defaults already give that look (a bare select, label or table cell), you can leave the classes off; the stacks are for building the look yourself or changing part of it. A square button is `size-8 p-0` (`size-6 p-0` small). The [component docs](https://nowind.nonoun.io/site/docs/components-index.html) show each one live with its code. The ones people reach for first:

| Pattern | Classes |
|---|---|
| Card | `p-6 rounded-md border bg-neutral-0 border-transparent`; children with corners take `rounded-inner`. One card that stands out from its row (a recommended plan) takes an accent border, `border-accent-1-8`, in place of `border-transparent` |
| Segmented control | Group `<div role="group">` with `inline-flex items-center w-fit h-8 rounded-sm border-2 border-transparent bg-neutral-a2`; each `<button aria-pressed>` is `inline-flex items-center h-full px-cap rounded-inner border-0 bg-transparent hover:bg-neutral-4 active:bg-neutral-5 hover:fg-neutral-12 pressed:bg-neutral-12 fg-neutral-11 pressed:fg-neutral-1 text-base font-medium cursor-pointer`. Small controls (`h-6`, `px-cap`, `size-6`) sit only inside an inset group like this one, never beside full-size controls; badges and avatars are not controls and use them anywhere |
| Avatar | No padding (the size sets it): `inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-full bg-neutral-12 fg-neutral-1 text-sm font-medium leading-none` with the initials; `size-6` for a small one |
| Badge | `inline-flex items-center w-fit h-6 shrink-0 px-2 rounded-full border bg-success-3 border-success-6 fg-success-11 text-sm font-mono font-medium whitespace-nowrap`; with an icon first, `ps-0 pe-2.5` and `icon size-6 p-1.5 -ms-px` |
| Alert | One line: `flex items-center gap-xs p-xs rounded-md border border-info-6 bg-info-3`, icon `icon size-6 fg-info-11`, text `fg-info-12`. With a title: `flex flex-col gap-3xs p-xs`, the detail a `p` in `text-base fg-info-11` |
| Select | `<select class="select-base h-8 ps-cap pe-0 rounded-sm border border-transparent hover:border-neutral-7 invalid:border-danger-7 bg-neutral-a2 text-base w-full">`; `select-base` opts in to the styled picker, with its caret and check |
| Switch | `<input type="checkbox" role="switch">`; the reset draws it |
| Form field | A stack `flex flex-col gap-2xs`: label `text-sm font-medium` (a bare `<label>` has the same size in semibold, and adds its own small bottom margin only when it has no class), the field, then help or error text as `<span class="text-sm fg-neutral-11">`. A checkbox, radio or switch sits inside its label: `<label class="inline-flex items-center gap-xs text-base"><input type="checkbox"> Label</label>`; fields stack `gap-md` apart |
| Dialog | `<dialog class="m-auto p-lg rounded-lg bg-neutral-1 border-0 shadow-xl max-w-form w-full">`, title `text-lg font-semibold`, actions `flex justify-end gap-xs`. Open it with `commandfor` and `command="show-modal"`; a button with `commandfor` and `command="close"` closes it |
| Table | Wrapper `rounded-md border border-transparent overflow-x-auto bg-neutral-0`; cells `py-2 px-4`, the first and last `ps-5` and `pe-5` at the table's edge, headers add `text-sm font-medium fg-neutral-8`; controls in a table, its toolbar or footer on the small ladder (`h-7 px-cap rounded-3.5`), rows `border-b border-neutral-2`, numbers `text-end tabular-nums` |

Status colours follow one pattern across every palette: step 3 fills, 6 draws the border, 11 is text and icons, 12 is strong text, and 9 is the solid fill with `fg-{palette}-contrast` on it.

## Element defaults

Bare elements look finished without a class: buttons, text fields, selects, textareas, checkboxes, radios, switches, sliders, links, labels and table cells take styled defaults from the `nowind.defaults` layer. `type="submit"` takes the primary fill, and a classless `dialog` takes the dialog padding, corner, width and shadow.

Plain structure does the rest, where the element has no class:

| Write | Get |
|---|---|
| `<main>` | A centred page with page padding |
| `<main>`, `<article>`, `<section>`, `<dialog>` | Their children spaced a flow gap apart, and a main's sections a section gap; a `<blockquote>` or `<pre>` among them is drawn as a quote or a code block |
| `<header>` in `body` or `main` | A row: title at the start, actions at the end (wrap two or more actions in a `<div>`, which becomes a button row) |
| `<table>` | Full width; in a `<div>` of its own, it scrolls sideways when narrow |
| `<button aria-label="…">` with no class, holding only an `<i>` or `<svg>` | A square icon button |
| `<form>` | Its parts stacked a field gap apart, up to the form width |
| `<div>` holding a label, a field and an optional `<small>` | One field: label, field and help text, each on its own line |
| `<div>` of buttons | A button row (at the end, in a dialog) |
| `<small>` after a field | Help text |
| `role="status"`, `"alert"`, `"note"` | An info, danger or neutral note |
| `<div role="group">` of `aria-pressed` buttons | A segmented control; name it with `aria-label` on the group |
| `data-tone="danger"` (or accent, success, warning, info, neutral) on a button or note | That tone, so a destructive button needs no class |

Content you don't write element by element (a CMS's body, rendered Markdown) goes in a prose scope: `class="prose"` or `data-prose` on its container, at any depth, classed or not (WordPress's `.entry-content`, an Astro `<article>`). Inside it every block is spaced a flow gap apart, a heading after a block a larger gap, lists are indented, and `blockquote`, `pre`, inline `code`, `figure` captions and images are styled. Each look reads a token you may set (`--flow-gap`, `--prose-heading-gap`, `--list-indent`, `--quote-border`, `--pre-bg`, `--code-bg` and the rest in the [element defaults](https://nowind.nonoun.io/site/docs/reference.html)), and any class on an element inside still wins. A classed element inside (a card, a flex row, a tag list) is spaced as a block, but prose leaves its insides alone.

The element looks (buttons, fields, checks, links, labels, table cells) apply whether or not an element has classes: a class replaces only the properties it sets. The structure rules in this table apply only to an element with no class, so classing a `section`, `form` or `div` turns off its spacing or row; give it the utilities you want instead.

```html
<form>
  <label for="email">Email</label>
  <input id="email" type="email">
  <label><input type="checkbox"> Send me updates</label>
  <div>
    <button type="button">Cancel</button>
    <button type="submit">Save</button>
  </div>
</form>
```

Every value reads a token with a fallback, and the tokens aren't declared anywhere, so you can set one wherever it should apply:

```css
:root     { --button-radius: 9999px; }               /* everywhere */
.toolbar  { --button-height: var(--nested-height); } /* one region */
```

The `nowind.defaults` layer sits after `nowind.reset` and before `nowind.styles`, so your own CSS in `@layer nowind.styles` beats it, and so does any utility class. The defaults fill only what an element's classes leave unset: a utility-built button that sets no padding gets the default padding, so set the properties a stack depends on. Only an explicit `type="submit"` makes a button primary; an untyped `<button>` in a form submits but stays neutral, and a submit button outside its form takes `form="id"`. Any other tone, such as a destructive button, takes `data-tone="danger"` (or accent, success, warning, info, neutral), or a class: `btn-danger` from the recipes, or `bg-danger-9 fg-danger-contrast`. [`nowind.defaults.manifest.json`](https://cdn.jsdelivr.net/npm/nowind-ui@1.13.0/dist/manifests/nowind.defaults.manifest.json) lists all the tokens and their fallbacks.

## Recipes

The most repeated stacks in the examples also come as single classes, in an optional second file:

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/nowind-ui@1.13.0/dist/nowind.min.css">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/nowind-ui@1.13.0/dist/nowind.recipes.min.css">

<button class="btn btn-primary ps-0"><i class="icon ph ph-check size-8 p-1.5 -ms-px"></i><span>Save</span></button>
<span class="badge badge-success"><span>Paid</span></span>
```

| Class | Is the stack |
|---|---|
| `btn` | `inline-flex items-center justify-center h-8 px-cap rounded-sm border state font-medium text-base cursor-pointer`; with a leading icon add `ps-0` and make the icon a cell (`icon size-8 p-1.5 -ms-px`; `size-7 p-1` with `btn-sm`, `size-9 p-2` with `btn-lg`, so the glyph keeps its size) |
| `btn-primary`, `btn-accent`, `btn-secondary`, `btn-soft`, `btn-ghost`, `btn-danger` | A tone for `btn` or `icon-btn` (`border-transparent bg-neutral-12 fg-neutral-1`, …) |
| `btn-sm`, `btn-lg` | A size for `btn`, written with it: `btn btn-lg` is `h-9 rounded-4.5` in place of `h-8 rounded-sm` |
| `icon-btn` | A square, one-icon button |
| `icon-btn-sm`, `icon-btn-lg` | A size for `icon-btn`: `icon-btn icon-btn-lg btn-secondary` |
| `field` | `flex items-center gap-1 h-8 rounded-sm border border-transparent hover:border-neutral-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-a2 text-base cursor-text transition`, with your padding (`px-cap`, or `ps-0 pe-cap` before an icon cell, `icon size-8 p-1.5 -ms-px -me-1`), around a bare input (`grow min-w-0 h-full p-0 border-0 bg-transparent`) |
| `field-sm`, `field-lg` | A size for `field`: `field field-lg` |
| `badge`, `badge-{neutral, accent, success, warning, danger, info}` | A status pill and its tones |
| `card` | `p-6 rounded-md border bg-neutral-0 border-transparent` |
| `segmented`, `segment` | A segmented control and its items (`aria-pressed`) |
| `select`, `select-sm`, `select-lg` | A customizable select's box (`select-base`, its caret the end cell), and its sizes |
| `textarea` | A multi-line field: `px-cap py-3 rounded-sm border border-transparent hover:border-neutral-7 bg-neutral-a2 text-base w-full` |
| `tab` | A tab in a tablist: an underline that shows when `aria-selected` |
| `menu-item` | A row in a menu or popover list, solid when selected; add `ps-cap`, or `ps-0` before a leading icon cell |
| `alert`, `alert-{info, success, warning, danger}` | An alert's box (`p-3 rounded-md border`) and its tones; lay out the content with `flex items-center gap-3` or `flex flex-col gap-1` |

Each is generated from its utility stack and checked to render the same in every state; [`nowind.recipes.manifest.json`](https://cdn.jsdelivr.net/npm/nowind-ui@1.13.0/dist/manifests/nowind.recipes.manifest.json) lists every recipe. They sit in the `nowind.recipes` layer, which comes before the utilities, so any utility on the element still wins: `btn btn-primary rounded-full` is a pill. The examples and docs use the utilities, so you can always see what a class is made of.

## Look a name up

```bash
npx nowind find btn                  # a recipe: the classes it stands for and when to use it
npx nowind find hover:bg-neutral-12  # a class: what it declares, its variants and its docs
npx nowind find --accent-1-9         # a token: its value and whether you may set it
npx nowind find rounded              # anything else: the names that hold it
```

A class Nowind removed, or a Tailwind class it leaves out, answers with what to write instead. It exits 0 when you can write every name as it is, 1 when you can't write one (removed, left out, under a variant Nowind doesn't ship, part of a name, or no name at all) and 2 with no name; `--json` prints the records. In an editor or a page, `import { find } from "nowind-ui/find"` is the same lookup on data you hold: `find("btn", { classes, manifest, recipes, tokens, css })`, four files of `nowind-ui/manifests/` parsed (`classes.manifest.json`, `nowind.manifest.json`, `nowind.recipes.manifest.json`, `tokens.registry.json`) and the text of `nowind.all.min.css`.

`nowind lint` and `nowind purge` are the two commands below under the same name: `nowind-lint` and `nowind-purge` take the same options and give the same output. With `nowind-ui` in your project, `npx nowind` runs the version you installed. Without it, npm fetches the `nowind` package, which runs the newest.

## Check your page

Nowind's own examples are held to a set of contracts: one size for each kind of text, one geometry for each kind of part, a palette step for each job, and state variants that can fire. Run the same checks on your markup, by hand or as the last step of generating it:

```bash
npx -p nowind-ui nowind-lint --page page.html   # or -p @nowind-ui/tools; no clone needed
```

It needs Node 18 or later and nothing else; inside a clone, `node apps/docs/build/templates.mjs --lint-file page.html` runs the same function (`pageLint`). It exits 0 with no findings, 1 on a finding and 2 on bad usage, a path that doesn't exist, paths with no file to check or Nowind's data not found or unreadable, and every fix names a file the package ships (`nowind-ui/manifests/…`).

It reads the page's classes only (no browser). It treats each button, field, label and table header as carrying its element default, and expands the recipes into their stacks, then lets your own utilities override both as the cascade does. Each finding names the element, the rule and the fix. Notes, which don't fail the run, name what a partly styled button or field takes from the element defaults: a `<button class="h-8">` with no padding class gets the default padding. It skips the two rules that bind only Nowind's examples: you may use role classes and physical sides.

### In JSX and TSX

The class and paint rules come as a JS module too, for React, Preact and Solid components as well as HTML. It needs Node and nothing else, and ships in the package:

```bash
npx nowind-lint src/                      # or: node dist/js/nowind.lint.mjs src/ page.html
```

It reports `file:line: [rule] message. Fix: …` and exits 1 on any finding:

- **undefined-class**: a class the core doesn't define, or a pack's class (`p-surface`) in a file that neither links nor imports the pack (`import "nowind-ui/roles.css"`). An app that imports its CSS in one entry file says so with `--packs roles,recipes`.
- **same-property**: two classes on one element that set the same property (`flex grid`, `p-4 px-2`); an icon cell's default size gives way to a size class, and a `corner-*` class picks the curve of the `rounded-*` one beside it.
- **variant-attribute**: an on-state variant without the attribute that fires it (`pressed:` without `aria-pressed`).
- **step-by-job**, **on-solid** and **on-state**: a palette step off its job, text on a solid that isn't its contrast token, and grey text in a row that turns solid when chosen.

Notes (`[defaults]`, never a failure) name what a partly styled button or field takes from the element defaults. Recipes count as the stacks they stand for, as above. In JSX it reads `className` and `class` strings, template literals and the string arguments of `clsx`, `cn`, `classnames`, `twMerge` and `cx`. A class inside a condition (`small && "h-6"`, a ternary in a template, an object key) is checked on its own but never paired with another, so `cn("h-8", small && "h-6")` passes; a class a template fills in (`` `fg-${tone}-11` ``) and any expression it can't read (a variable, a ternary) are skipped and counted in the summary, and so are variants on a component (`<Button>`) or an element with spread props, whose attributes it can't see. `--json` prints the findings as data, and `import { lint } from "nowind-ui/lint"` runs it on a string. Without `--page` it holds the rules above only; `--page` adds the full page lint (sizes, geometry, names, rhythm), and `import { pageLint } from "nowind-ui/lint"` runs it on `[{ file, text }]`.

### In a page

`nowind-ui/lint/browser` and `nowind-ui/purge/browser` are the lint and the purge without Node: they import nothing and work on text you hold, so an editor, a playground or a worker can run them. They give what the commands give, and have types. The lint reads Nowind's class data, so fetch that once from a `dist/` folder of the version you use:

```js
import { fetchLintData, lint, pageLint } from "nowind-ui/lint/browser";
import { purgeContent } from "nowind-ui/purge/browser";

await fetchLintData("https://cdn.jsdelivr.net/npm/nowind-ui@1.13.0/dist/");
const { findings } = lint(source, { file: "App.tsx" });
const { problems } = pageLint([{ file: "page.html", text: html }]);

const { css } = purgeContent(stylesheet, [html, source], ["tier-*"], true);   // patterns to keep; true drops unread tokens
```

Without a bundler, import `dist/js/nowind.lint.browser.mjs` and `dist/js/nowind.purge.browser.mjs` from the CDN. An app that ships the data itself hands it over with `setLintData({ classes, manifest, recipes, css, roles })`: three files of `nowind-ui/manifests/` parsed (`classes.manifest.json`, `nowind.manifest.json`, `nowind.recipes.manifest.json`) and the text of `nowind.min.css` and `nowind.roles.min.css` (without `roles`, a variant of a roles class, such as `md:p-surface`, is reported as undefined). `KINDS` maps the file extensions the lint reads to how it reads them, and `PACKS` lists the packs it knows.

### In VS Code

`dist/vscode/nowind.html-data.json` (`nowind-ui/vscode/html-data.json`) describes every base class to VS Code's HTML support: completion in `class="…"`, and on hover what the class declares and a link to its docs. Point the workspace at it in `.vscode/settings.json`:

```json
{ "html.customData": ["./node_modules/nowind-ui/dist/vscode/nowind.html-data.json"] }
```

It covers HTML files and base classes; type a variant's prefix (`hover:`, `md:`) yourself. For JSX, `nowind-lint` above names any class the bundle doesn't define.

## Purge

The core is 67 KiB gzipped because it holds every class. A site uses a few hundred, so cut the stylesheet to them before you ship:

```bash
node dist/js/nowind.purge.mjs dist/nowind.min.css src/ --out public/nowind.css
```

With the npm package installed, the same command is `npx nowind-purge nowind-ui/core.css src/ --out public/nowind.css`: a stylesheet or a content folder may be named as a package path, resolved as an import would be.

Give it the stylesheet, then the files or folders your classes are in (HTML, JS and TS, JSX, Vue, Svelte, Astro, templates, Markdown, JSON). It reads every file whole, so a class written in a script string counts, and a class a template fills in (`fg-{tone}-12`, `` `bg-${tone}-9` ``) keeps every class it could make. A Nowind docs page comes to about 21 KiB gzipped, the theme's 12.5 KiB of it. The theme, the reset and the element defaults stay whole; a rule goes only when a class it needs is nowhere in your files.

- **Names put together at run time** that no file spells out: keep them by pattern, `--keep 'tier-*,material-*,relief-*'`.
- **Pages drawn by the A2UI runtime** take their classes from the catalog and the runtime: pass `@nowind-ui/a2ui` as content too.
- **Tokens too**: add `--tokens` to drop every theme token no kept rule reads (a token that reads another keeps it). A docs page then comes to 12 to 15 KiB gzipped. A token your own CSS reads stays only if that CSS is passed as content, so pass your stylesheets too, or keep tokens by pattern (`--keep '--brand-*'`).
- **Packs and recipes** purge the same way: `node dist/js/nowind.purge.mjs dist/nowind.all.min.css src/`.

It keeps a rule's text as it was, so a purged file is the same CSS with rules missing, in the same order and layers.

### Build with Vite or PostCSS

With the npm package, a plugin runs the purge when the app builds, so there is no command to add. Import Nowind as usual (`import "nowind-ui";`) and add one plugin:

```js
// vite.config.js
import { defineConfig } from "vite";
import { nowindVite } from "nowind-ui/vite";
export default defineConfig({ plugins: [nowindVite()] });
```

```js
// postcss.config.js
import { nowindPostcss } from "nowind-ui/postcss";
export default { plugins: [nowindPostcss()] };
```

Each finds Nowind's stylesheet in the build (a CSS file imported from `nowind-ui`, or a sheet that opens with Nowind's layer order, such as a CSS file that `@import`s Nowind first) and replaces it with what `nowind-purge` would write for your content. Imported from a script, Nowind is purged alone and your own CSS is left as it is; a CSS file that `@import`s Nowind is purged whole, its own rules by the same test (a rule stays when its classes are in your content). It runs in production builds only (Vite's mode, or `NODE_ENV` for PostCSS, other than `development`), so the dev server keeps every class. `postcss-cli` sets `NODE_ENV` to `development` when it is unset, so build with `NODE_ENV=production` (or `--env production`). Options, the same for both:

- **`content`**: the files, folders or globs your classes are in, from the project's root. Default: `index.html` and `src/**/*.{html,js,jsx,ts,tsx,vue,svelte,astro,md,mdx}`. With none found it warns and leaves Nowind whole.
- **`keep`**: patterns to keep, as `--keep`: `nowindVite({ keep: ["tier-*", "material-*"] })`.
- **`tokens`**: `true` drops the tokens no kept rule reads, as `--tokens`. Only in a stylesheet that holds the theme and the rules together (the core, `all.css`, `classless.css`), since one layer reads tokens another declares; import that, not the separate layers.
- **`force`**: `true` runs it in development too; `false` never.
- **`root`**: the folder `content` is read from (default: Vite's root, or the working folder).

Both live in `dist/js/nowind.plugins.mjs` with only Node's own modules and the purge beside it, with their types in `nowind.plugins.d.ts`.

## Variants

| Prefix | Covers | Example |
|---|---|---|
| `hover:` | Colour roles, the control steps of neutral, accent-1 and danger, opacity, cursor (only on devices that can hover). For hover and press tints use `state` with `hover:fg-neutral-12`; `hover:underline` only for a link inside running text; keep `hover:bg-*` for an element whose pressed or selected state changes its fill | `hover:fg-neutral-12` |
| `active:`, `focus-visible:`, `focus-within:`, `has-focus:` | Colors; borders for focus (`has-focus:` when a text input inside has focus, not a button) | `focus-within:border-accent-1-8` |
| `selected:`, `current:`, `pressed:`, `expanded:`, `open:`, `has-checked:` | Colors, and `shadow-xs`/`-sm`/`-none` to lift a chosen item | `pressed:bg-white pressed:fg-black` |
| `invalid:`, `has-invalid:`, `disabled:` | Colors; opacity and cursor for disabled | `has-invalid:border-danger-7` |
| `group-hover:`, `group-focus-within:`, `group-open:` | Opacity, visibility, rotation, text color | `group-open:rotate-180` |
| `sm:` 640, `md:` 768, `lg:` 1024, `xl:` 1280, `2xl:` 1536 | Layout: display, grid, flex, alignment, widths, inline padding, gaps | `md:grid-cols-3` |
| `@sm:` 384, `@md:` 448, `@lg:` 512 | A component's layout (display, direction, grid, basis, gaps, alignment), against the nearest `@container` | `@md:flex-row` |

```html
<button role="tab" aria-selected="true"
        class="h-8 px-cap border-b-2 border-transparent selected:border-neutral-8 fg-neutral-11 selected:fg-neutral-12">
  <span>Profile</span>
</button>
```

## Customise

Most changes are a token or two, set in `:root` in a stylesheet of your own. To change only part of the page, set them on a region that is a scope (`scope`, or a `tier-*` class): the colour roles (`bg-solid-accent-1`, `fg-accent-1`, …) and the element defaults (a submit button, a checked box) are worked out again on every scope, so a palette step changed there reaches them. Scopes inherit `--font-control`, `--bg-page` and `--border`. Set `--border: transparent` on the root to hide default borders while keeping their width. This also hides the outlines of native checkboxes and radio buttons. Set `--border: var(--neutral-7)` on a nested palette to use its own border color. On a region that is not a scope, only the raw steps (`bg-neutral-12`) change. A `scope` also sizes its lengths from its own font size (`--F: 1em`), the same as the root's unless the region changes its text size.

**Your colours.** One seed makes a palette, in light and dark:

```css
:root { --accent-1-seed: teal; }
```

The seeds are `--accent-1-seed` to `--accent-4-seed`, `--danger-seed`, `--warning-seed`, `--success-seed` and `--info-seed`, plus `--paper-seed` for the page and `--ink-seed` for the text, which every grey is mixed from. The seed is step 9, the solid; the other steps, the alpha steps and the text on the solid follow (warning's stays light). Give the paper and the ink a value for each mode, such as `--paper-seed: light-dark(oklch(0.986 0.014 85), oklch(0.206 0.011 81))`. A near-black accent almost disappears on a dark page, and a near-white one on a light page.

For one region, add the class `palette` and set the seeds there. Everything around it stays as it was:

```css
.partner { --accent-1-seed: crimson; }
```

```html
<section class="partner palette">…</section>
```

A step you set yourself, such as `--accent-1-9: oklch(0.569 0.202 260)`, wins over its seed on that element, and the steps you leave follow the seed. Remove it and the seed counts again. A `palette` region works its steps out again, so a step set on `:root` stops at its edge: set it on the region too.

At the root:

```css
:root {
  --font-body: "Söhne", system-ui, sans-serif;  /* also --font-heading, --font-display, --font-mono; load the font yourself */
  --radius-units: 5;             /* rounder corners everywhere (4 spacing units by default, drawn as --corner-shape; 2.5 squarer). A browser without corner-shape draws the number as a plain round corner */
  --border-width: 1.5px;         /* every border and ring */
  --fluid: 0;                    /* a fixed scale at the root size instead of the fluid one; every length follows */
  --button-radius: 8px;          /* element defaults: --button-*, --field-*, --check-*, --link-*, --cell-* */
  --state-hover: 0.3;            /* how strongly hover tints (also --state-active, --state-selected) */
  --motion-duration: 120ms;      /* how fast states change */
}
```

**Who wins.** Nowind's own values sit in the `nowind.theme` layer, so a token you set outside any layer wins over them, wherever your stylesheet loads. On one element the order is: your unlayered value, your value in `@layer nowind.styles`, a palette pack (`@layer nowind.packs`), Nowind's value. A sheet that writes in a `nowind` layer loads after Nowind, since the first sheet to name a layer sets its place.

A theme of your own in place of `nowind-ui/theme.css` sets `color-scheme` too, for `data-color-mode`, `.light` and `.dark` on the root: the reset leaves those to it.

That order settles two values on the same element. A child takes its parent's value only when nothing sets one on the child itself, and then any value on the child wins, whatever its layer. To change one region, set the token on that region:

```css
:root   { --accent-1-9: oklch(0.569 0.202 260); }   /* the page */
.partner { --accent-1-9: oklch(0.536 0.194 31); }  /* this region and everything in it, whatever :root says */
```

| You want | Set |
|---|---|
| Your fonts | `--font-body`, `--font-heading`, `--font-display`, `--font-mono`, and `--font-control` and `--font-field` for controls and text fields |
| Rounder or squarer corners | `--radius-units` |
| Thicker or thinner lines | `--border-width` |
| A visible edge on every field | `--field-border: var(--neutral-9)`, on `:root` or on a region; `--field-border-hover` for the edge on hover. `--field-border: initial` takes it back in a region (`transparent` keeps the border away on hover and under more contrast too). People who ask their system for more contrast get one by themselves |
| A fixed or different base size | `--fluid: 0` and the root font size (`html { font-size: 18px }`): every control, space and type step follows it |
| Element defaults | any token in [`nowind.defaults.manifest.json`](https://cdn.jsdelivr.net/npm/nowind-ui@1.13.0/dist/manifests/nowind.defaults.manifest.json) |
| Hover and press strength | `--state-hover`, `--state-active`, `--state-selected` |
| Motion | `--motion-duration`, `--motion-easing` |
| Another brand colour | `--accent-1-seed`, any CSS colour |
| The colour library's exact steps | point `--accent-1-1` … `--accent-1-12` and `--accent-1-a1` … `--accent-1-a12` at another family's steps, such as `var(--colors-violet-9)`; the text on step 9 follows it, dark on a light family (amber, yellow). The bundle carries orange, sand, blue, violet, plum, crimson, slate, red, amber, green and indigo |
| Brand-coloured main buttons | main buttons are the inverse surface: set `--button-primary-bg: var(--accent-1-9)` and `--button-primary-fg: var(--accent-1-contrast)` for the plain `<button type="submit">`, and write `btn-accent`, `data-tone="accent"` or `bg-accent-1-9 fg-accent-1-contrast` in place of `bg-neutral-12 fg-neutral-1` |
| Pill buttons | `rounded-full` on a button. For every control at once, `--corner-shape: round; --corner-factor: 1; --radius-units: 4`, which rounds every other corner too |
| The look before 1.8.0 | for the exact look, stay on 1.7.1. As a starting point for its colours, corners and faces, point `--neutral-1` … `--neutral-12` at `--colors-slate-*` and `--accent-1-*` at `--colors-blue-*` as above (each with its alpha steps), and set `--neutral-0: light-dark(oklch(0.992 0.002 278), var(--colors-slate-2)); --bg-page: var(--neutral-1); --corner-shape: round; --corner-factor: 1; --radius-units: 4; --font-control: var(--font-body); --font-field: "Inter Field", var(--font-body)`. Hovers, main buttons, marks and the classes in your markup keep the new look |

### The token interface

Every token is one of three kinds, marked under `interface` in each manifest (`dist/manifests/`):

- **Inputs** you may set: the seeds (`--accent-1-seed` … `--info-seed`, `--paper-seed`, `--ink-seed`), the palette steps (`--accent-1-1` … `--accent-1-12`, `--accent-1-a1` … `a12`, `--accent-1-contrast`, and the same for every palette), `--F`, `--fluid`, `--radius-units`, `--corner-shape`, `--corner-factor`, `--border-width`, the fonts (`--font-body`, `--font-heading`, `--font-display`, `--font-mono`, `--font-control`, `--font-field`), `--neutral-0`, `--bg-page`, `--border`, `--state-*`, `--motion-duration`, `--motion-easing` and every element-default token (`--button-*`, `--field-*`, …).
- **Public** tokens you may read with `var()`: the colour roles, each palette's `-contrast-white` and `-contrast-black`, the `--colors-{family}-{step}` library, the type, space, radius, shadow and motion scales, the type roles, the container levels and the breakpoints.
- **Internal**: everything else (`--q`, every `*-factor` knob but `--corner-factor` and every `*-units` knob but `--radius-units`, the paint and glass tokens). They may change in any release.

An input or public token, once released, stays: it is deprecated first, and still declared until the major release its deprecation entry names, in [`packages/core/src/theme/tokens.lock.json`](packages/core/src/theme/tokens.lock.json) (`dist/manifests/tokens.lock.json`), which names what to use instead and the release that removes it. `tooling/checks/check.mjs` fails a change that drops one without it.

A brand is a short file that sets inputs only, linked after the stylesheet ([`packages/core/examples/brand.css`](packages/core/examples/brand.css), `nowind-ui/brand.example.css`):

```css
:root {
  --accent-1-seed: crimson;
  --font-body: "Söhne", "Inter", system-ui, sans-serif;
  --radius-units: 3;
  --button-radius: 9999px;
}
```

Set the same inputs on a region with the classes `palette` and `scope` to brand only that region. For more than inputs reach (your own palettes, type scale or geometry), change the theme itself: see [Changing the theme](#changing-the-theme).

### In design tools

`dist/nowind.tokens.json` (`nowind-ui/tokens.json`) is the token interface as a W3C Design Tokens file (DTCG 2025.10): every input and public token in the lock, with its value worked out, for Figma, Tokens Studio and Style Dictionary.

- **Values are resolved**, never `var()`, `calc()` or `light-dark()`, at the default base: a 16px root, `--fluid: 0` (no viewport scaling), the product tier, no scope. So `--spacing` is 4px and `--text-base` 16px; a page with a larger root or the fluid scale draws larger.
- **Types**: colours as sRGB colour objects (`colorSpace`, `components`, `alpha` and `hex`, the shape the colour library's own `colors-raw/*.dtcg.json` uses), lengths as `dimension` in px, `fontFamily`, `fontWeight`, `duration`, `cubicBezier`, `shadow` (each layer's colour, offsets, blur and spread) and `number`. What DTCG has no type for stays its CSS value as a `string`, and its `$description` says so: the spring easings (`linear()`), lengths in `em` or `ch`, percentages and keywords.
- **Light and dark**: `$value` is the light value; a token that changes with the mode carries its dark value in `$extensions["dev.nowind"].modes.dark`.
- **Names**: tokens are grouped by their name's parts (`--accent-1-9` is `accent-1` › `9`, `--heading-md--line-height` is `heading` › `md` › `line-height`); a name that is also a group's prefix (`--bg` beside `--bg-strong`) is that group's `$root`. Each token's `$extensions["dev.nowind"]` names its CSS property (`css`) and whether it is an `input` or `public`.

In Figma, load the file with Tokens Studio (W3C DTCG format) or a plugin that imports DTCG files into variables. In Style Dictionary 4 or later, which reads DTCG files, point a source at it:

```js
export default {
  source: ["node_modules/nowind-ui/dist/nowind.tokens.json"],
  platforms: { js: { transformGroup: "js", buildPath: "build/", files: [{ destination: "tokens.js", format: "javascript/es6" }] } },
};
```

The file goes one way: change a token in your CSS (an input) and it reaches every class; importing values back from a design tool isn't supported.

## Changing the theme

**Colors.** `tooling/build/palettes.mjs` writes the palettes. Each takes its default seed from a family of the colour library, named under `palettes` in `packages/core/src/theme/theme.colors.manifest.json`. [packages/core/src/CONTRIBUTING.md](packages/core/src/CONTRIBUTING.md) has the steps for adding a palette.

**Type and space.** Regenerate the fluid base with your own viewport range and base sizes (the step fractions are Tailwind's, in `tooling/build/utopia.mjs`):

```bash
node tooling/build/utopia.mjs --min-vw 360 --max-vw 1240 --min-base 14 --max-base 18
```

**Geometry.** Every control length in `packages/core/src/theme/theme.geometry.css` is a multiple of `--spacing`, a quarter of the base size, so the controls keep their proportions at every base size: `--slot-units`, `--margin-units`, `--icon-box-units`, `--icon-md-units` and `--radius-units` set the slot, margin, icon box, glyph and control corner. Raise or lower `--radius-units` to change every corner at once, and nesting stays exact.

**Shadows, motion and materials** are generated from a few constants in `tooling/build/shadows.mjs`, `tooling/build/motion.mjs` and `tooling/build/materials.mjs`.

After any change, regenerate the classes and the bundle:

```bash
node tooling/build/utilities.mjs
node tooling/build/bundle.mjs
```

The scripts need Node 18 or later and have one development dependency, TypeScript, which checks the shipped scripts' types. People who use Nowind never run them. No built file is committed: `npm run build` builds every package's `dist/` and the docs site, so a clone runs `npm ci`, then that, before anything else. `npm run dev` then serves the site on port 8765. [AGENTS.md](AGENTS.md) has the rules for every task and, in [its route table](AGENTS.md#routes), routes each task to the folder contract (a folder's `CONTEXT.md` with its rules, and the `INDEX.md` beside it that lists its files); `tooling/checks/check.mjs` enforces them. `npm test` runs every check and its self-test; `npm test -w <package>` runs one package's own checks (its `test/check.mjs`).

## Signals

Optional, for a page with state of its own; the CSS never needs it. A signal holds a value, a computed value is worked out from others, and an effect runs again when what it read changes. About 15 KB compressed, with types, and it imports nothing. Only `@nowind-ui/core` exports it, so install that too when you use `nowind-ui`: `npm install @nowind-ui/core`.

```js
import { signal, computed, effect, batch } from "@nowind-ui/core/signals";

const tickets = signal([{ id: "NW-101", open: true }, { id: "NW-102", open: false }]);
const open = computed(() => tickets.get().filter((ticket) => ticket.open));

const stop = effect(() => { document.title = `${open.get().length} open`; });

tickets.set(tickets.get().map((ticket) => ({ ...ticket, open: true }))); // the title says 2 open
stop();
```

- **Set a new value, don't change the old one.** A signal compares with `Object.is`, so changing an array in place tells nobody.
- **An effect runs at once,** then after each change to what it read. What it returns, when that is a function, cleans up before the next run and at the end. `effect(fn, { signal })` stops with an `AbortSignal`.
- **`batch(fn)` groups sets,** so each effect runs once, when `fn` is done. It isn't a transaction: a set before an error stays.
- **`adapt({ get, subscribe })` reads another library's value** as a signal, and listens to it only while an effect needs it. Its value then stands until the library says it changed, so `subscribe` has to call back on each change.

**A store** holds data that must stay valid. A change is checked as a whole, then saved, or refused with the reasons and nothing altered. What a person has typed but not saved is a draft, kept apart.

```js
import { createStore, computed } from "@nowind-ui/core/signals";

const store = createStore({
  value: { tickets: [{ id: "NW-101", title: "Print the door list", closed: false }] },
  check: (next) => next.tickets.filter((t) => !t.title.trim()).map((t) => `${t.id} needs a title.`),
});
const open = computed(() => store.get().tickets.filter((t) => !t.closed)); // a view: read-only

store.update("tickets", "NW-101", { closed: true }); // [], it is saved
const title = store.draft("tickets", "NW-101", "title");
title.set("");
title.save(); // ["NW-101 needs a title."], and the draft stays
title.discard();
```

- **`set(change)` takes a function that returns the whole next state** from the current one, which is frozen: copy, don't edit. `update(list, id, fields)` changes one row by its `id`, a text or a number (another field with `key`), wherever a filtered or sorted view shows it; the row becomes a new plain object. Both return the problems, an empty list when it is saved. `update` and drafts need a state that is a plain object with lists in it, and throw when it is a list or an object of your own class.
- **`get`, `set`, `save` and `discard` are a draft's.** It stays through other changes, and everyone who asks for the same row and field shares it.
- **`createStore({ get, subscribe, commit, check })` works on a session** that keeps the state and its undo history itself. `commit(next, now)` saves at once and returns the problems as a list, or nothing; on any other answer, a promise too, the write throws. The store has no undo of its own, and it freezes only a state it keeps itself.

**A list on the page** follows a signal and keeps its rows: `each` builds an element once for each row's ID, then moves it. What a person typed, the focus and an open popover stay through a new order.

```js
import { signal, effect, each } from "@nowind-ui/core/signals";

const tickets = signal([{ id: "NW-101", title: "Print the door list" }, { id: "NW-102", title: "Order name badges" }]);

each(document.querySelector("#tickets"), tickets, (ticket) => {
  const li = document.createElement("li"), open = document.createElement("button");
  li.append(open);
  effect(() => { open.textContent = ticket.get().title; }); // runs again when this row changes
  return li;
});

tickets.set(tickets.get().toReversed()); // a new order, and neither row is built again
```

- **`ticket.get()` is always that row's data now.** Read it in an effect; what the function reads while it builds a row isn't watched. The effects stop when the row leaves.
- **Each row needs an `id`,** a text or a number of its own (another field with `key`). A list with a missing or repeated one throws and changes nothing on the page.
- **Where the browser has no `moveBefore`** (Safari), a move would take the focus, so the row in use stays put and the others move around it. If two rows in use would have to pass each other, the old order stays until the person leaves one.
- **The focus of a row that leaves** goes to the next row, to the same control when it has one, else to the row before, then the first row, then the list.

**A list written in HTML.** `hydrate` runs templates, so the markup needs no function, and rows the server wrote are taken over instead of built again.

```html
<ul id="tickets">
  <li data-nw-key="NW-101"><input data-nw-value="title" value="Print the door list" aria-label="Title"></li>
  <template data-nw-each="tickets" data-nw-key="id">
    <li><input data-nw-value="title" aria-label="Title"></li>
  </template>
</ul>
```

```js
import { signal, hydrate } from "@nowind-ui/core/signals";

const tickets = signal([{ id: "NW-101", title: "Print the door list" }, { id: "NW-102", title: "Order name badges" }]);

hydrate(document, {
  lists: { tickets },
  mount: (row, ticket, gone) => row.addEventListener("click", () => console.log(ticket.get().id), { signal: gone }),
});
```

- **`hydrate` takes the page, an element or a shadow root.** Put a fragment on the page first.
- **`data-nw-each` names the list and `data-nw-key` the field with the ID,** `id` unless you set it. On a row the server wrote, `data-nw-key` holds the ID itself.
- **`data-nw-text`, `data-nw-value` and `data-nw-pressed`** name the field for an element's text, value and pressed state. They only name a field: there are no expressions, and data is never read as HTML. `data-nw-value` sets the `value` to text, of a custom element too when it is defined before `hydrate` runs. An effect such an element starts by itself is its own to stop.
- **What a person typed before the script came stays.** After that a field is written when its own data changes.
- **After Back or a reload the data is shown,** not what the browser filled in again: it fills fields in by their place, perhaps with another row's text. That is done by the page's `pageshow` event. What a person typed by then stays, in a custom element too when it fires `input` for it. The field a person is in is left as it is, and a select without an option for its data may keep the browser's choice. A page the browser kept whole and shows again stays as it was left, when `hydrate` ran before that and its lists still run.
- **Keep unsaved text in a draft of the store,** and put the draft in the list, so the field and the draft stay the same: `computed(() => store.get().tickets.map((t) => ({ ...t, title: store.draft("tickets", t.id, "title").get() })))`. In `mount`, set the draft on `input`.
- **A menu or popover in a row needs an ID of its own.** A template's rows share its IDs, so in `mount` give the popover and its button's `popovertarget` one with the row's ID in it.
- **A select whose options come from its row** gets them in `mount`, and its value after that.
- **A served row the list doesn't have,** or one whose element or bound fields aren't the template's, is taken out with a warning in the console.
- **A mistake in one template or list** throws before anything on the page changes. An error in `mount` while `hydrate` starts stops every list, and what was drawn until then stays. Later on it reaches your `set`, and the page stays as it was.

## Stability

From 1.0.0, Nowind follows semantic versioning, and what it promises is names.

| | Packages | What a minor release may change |
|---|---|---|
| **Stable** | `nowind-ui`, `nowind`, `@nowind-ui/core`, `@nowind-ui/tools` | It adds names and changes looks. It removes or renames nothing |
| **Experimental** | `@nowind-ui/a2ui`, `@nowind-ui/catalogs`, `@nowind-ui/components`, `@nowind-ui/patterns` | Anything, breaking changes too. The changelog says what broke; pin an exact version |

- **The names that hold.** Every class, each variant it takes (`hover:bg-neutral-4`, `md:flex-row`) and the file that ships it; the attributes `data-color-mode`, `data-tone` and `data-prose`, those of [Signals](#signals) (`data-nw-each`, `data-nw-key`, `data-nw-text`, `data-nw-value` and `data-nw-pressed`), and the `nowind.styles` layer; every input and public [token](#the-token-interface); every package's export paths, commands and files in `dist` (the font files aside), so a CDN link keeps working; the functions and flags of the tools; and the functions of [Signals](#signals).
- **Looks may change.** A length, a colour or a shadow behind a name may move in a minor release, with a line in the [changelog](CHANGELOG.md). Pin a version, or keep a screenshot test, where a pixel matters.
- **Not promised:** internal tokens, the other layers and the selectors inside the CSS, what a manifest holds beyond the names above, and which problems the lint reports.
- **A name leaves in two steps.** It is deprecated first, with what to use instead, and still ships until the next major release. [`names.lock.json`](packages/core/src/names.lock.json) and [`tokens.lock.json`](packages/core/src/theme/tokens.lock.json) hold the names, and the checks fail a change that drops one early. The values of `data-tone`, the tools' functions and flags, the functions and attributes of Signals, and what an export path points to, are held by review.

## Browser support

Nowind uses `light-dark()`, `color-mix()`, relative colours (`oklch(from …)`, `oklab(from …)`), `@layer`, `@property`, `@container`, `clamp()` and `:where()`, which every current browser supports. Some features are progressive and fall back cleanly: CSS typed arithmetic (the root-scaled fluid term), anchor positioning, invoker commands (`commandfor`, which opens a dialog without script; where it isn't supported, call `dialog.showModal()` from the button's click handler), the customizable `select`, `field-sizing`, `interpolate-size`, `corner-shape` (where a browser lacks it, corners are small and round) and the glass lens (Chromium only).

## Credits

Derived from [Prewind](https://github.com/codepilotsf/prewind) by [Codepilot](https://codepilot.com), with the class system of [Tailwind CSS](https://tailwindcss.com), the color system of [Radix Colors](https://www.radix-ui.com/colors) and the fluid scales of [Utopia](https://utopia.fyi). Geometry after Affine UI; type roles, shadows, motion and materials after the Massimo kit.
