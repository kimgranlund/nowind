# tooling/build: the generators

`tooling/build/` holds the one build (`build.mjs`, `npm run build`) and the scripts it runs, which write `packages/core/generated/`, `packages/core/dist/`, `packages/catalogs/dist/`, `packages/a2ui/dist/`, `packages/components/dist/`, `packages/patterns/dist/`, the example pages and every package's entry files from the sources in `packages/core/src/`, `packages/components/` and `packages/patterns/`, and the package list they share. Each package's contract holds the rows of what the scripts write into it, under [What the scripts write](#what-the-scripts-write); this folder contract holds the order to run the scripts in, under [After a change](#after-a-change). The checks that compare their output are in [`tooling/checks/CONTEXT.md`](../checks/CONTEXT.md).

Contents: [What the scripts write](#what-the-scripts-write) · [After a change](#after-a-change)

| Task | Read next | Load when |
|---|---|---|
| Change a generator | Its row in [Scripts](INDEX.md#scripts), or its line in [After a change](#after-a-change) | Before any edit here |
| Find what writes a generated file | [What the scripts write](#what-the-scripts-write) | Before you'd edit a built file in a package: change its script instead |
| Regenerate after a change | [After a change](#after-a-change) | After any change to a source |

## What the scripts write

Each package's index has a row for every file the scripts write into it, naming the script: [`packages/core/INDEX.md`](../../packages/core/INDEX.md#built-files) (`packages/core/generated/`, `packages/core/dist/`), [`packages/catalogs/INDEX.md`](../../packages/catalogs/INDEX.md) (`packages/catalogs/dist/`), [`packages/a2ui/INDEX.md`](../../packages/a2ui/INDEX.md) (`packages/a2ui/dist/`) and [`packages/nowind-ui/INDEX.md`](../../packages/nowind-ui/INDEX.md) (the copies `tooling/build/runtime.mjs` assembles).

## Preview the published site

Run `npm run build`, then `npm run dev`. Local requests use the same stage as Pages. For a standalone deployment artifact, use the staging command below.

After building, run `node tooling/build/surfaces.test.mjs` to compare the staged indexes, schemas and CSS packs with a local install of npm tarballs. The tests also check the load instructions in agent files, code examples and Playground prompts. Use `packStyles` for the published filenames. Unminified CSS in the repository can serve local examples.

The Pages tests span docs, playground and built packages. Run `node tooling/checks/repo.mjs` after the build. It runs `tooling/build/home.test.mjs` for the product, share image, theme and discovery URLs and `tooling/build/surfaces.test.mjs` for the staged page titles, descriptions, example setup, static section links, class destinations, button comparisons, account previews and shared header controls. Run `node tooling/checks/links.mjs --staged <dir>` on the artifact to compare every published route, canonical, indexing directive, sitemap entry and agent pointer with the build.

The repository tests inject a deterministic stand-in for the card renderer so the ordinary check can run without a browser. Test the actual PNG before deployment. Run `node tooling/build/pages.mjs review/site` after building, with an empty destination. Run `node tooling/checks/links.mjs --staged review/site` to check the output. Both commands use NOWIND_CHROME, a cached Playwright headless shell or the system Chrome executable to draw the 1200 × 630 card from local assets. The stage omits private tool fixtures. Normal npm builds require no browser.

### Search discovery

The Pages stage takes the root from `apps/docs/build/home.json`. Each Page entry in the built search index contributes one public destination. The two system guides are staged alongside the product by [the guide builder](guides.mjs). The staged link check covers the product, both guide folders and the site. Add standalone docs pages through the docs builder. Directory links use a trailing slash. The old home forwards to the root. The five packaged examples and embedded Studio canvas stay available with noindex in staged HTML only. Classify new exceptions in [discovery.mjs](discovery.mjs). Unclassified HTML stops staging.

The staged link check compares the sitemap, page heads, search destinations and package agent entries against the checkout before upload. After deployment submit the sitemap under the Nowind URL prefix in Search Console. Check the selected canonical for the homepage, a docs page and a demo and confirm exclusion of a raw example.

## After a change

In each `agents.json`, keep `load.icons.svg` and `load.icons.inline` as complete CDN URLs. The keys in `imports` are named JavaScript exports. Each gives its `npm` specifier and pinned browser `url`. Use `imports.inlineIcons` to find the helper. Older files appended the export name to the URL. Consumers reading those releases can strip the literal trailing ` (inlineIcons)` when the imports record is absent. A browser import map can map a package prefix to its CDN root. The browser then uses the path inside the package. For npm, use the exported subpath in the record instead.

Resolve chooser alternatives in `tooling/build/chooser.mjs`. Keep `use` and `when` intact. Only a component contract with a protocol name can supply an A2UI suggestion. For a reading link, use the page from the Docs manifest. Run `npm test -w @nowind-ui/components` after building to check both chooser copies, the protocol names and the Studio prompt.

In the components and patterns indexes, pair each package-relative `file` with a complete versioned CDN `url` so a search result can be opened without the index header. Run `npm test -w @nowind-ui/patterns` to verify the links and the controls imports in composition examples. Resolve `base` against the index URL, then resolve the fields in `pathFields` against that base. Preserve npm subpaths in `npmOverrides` where they differ. Keep the common schema dependency in the patterns index at the same version as the components package.

For generated agent files, run `node tooling/checks/repo.mjs` after the build. It checks the icon imports and SVG output, the load instructions and registry paths, the catalog nodes and their reachable children, each example’s icon flag and the package descriptions and agent pointers. Run `npm test -w nowind-ui` for the standalone example pages.

`npm run build` runs every generator below in order and is the one build: a fresh checkout has no built file until it runs. The built files are ignored and never committed. For a partial run, run the scripts in this order, as far down as the change reaches:

```bash
node tooling/build/alpha.mjs                 # trims a library copied into packages/core/generated/theme/colors-raw/; changes nothing after that
node tooling/build/palettes.mjs              # only if a palette's family, label or shares changed
node tooling/build/utopia.mjs                # only if the type or space scale changed
node tooling/build/shadows.mjs               # only if the shadow constants or levels changed
node tooling/build/motion.mjs                # only if the springs or curves changed
node tooling/build/materials.mjs             # only if the paint roles or glass faces changed
node tooling/build/utilities.mjs             # after any token change, so classes follow
node tooling/build/fonts.mjs                 # online, only after changing packages/core/src/fonts.css's import or Inter Field's file
node tooling/build/icons.mjs                 # online, only after a contract or tree names a new icon
node tooling/build/bundle.mjs                # always last
node tooling/build/recipes.mjs               # after bundle.mjs: the recipes follow the utilities
node tooling/build/a2ui.mjs                  # after a contract changes: the A2UI catalogs follow the contracts
node tooling/build/tokens.mjs                # after any token, manifest or lock change: the DTCG tokens and registry follow the theme, including the page and panel alias and the neutralUse override for the default border
node apps/docs/build/templates.mjs           # after a release (it reads CHANGELOG.md), a class change (it reads packages/core/generated/classes.md) or a change to the templates
node tooling/build/runtime.mjs               # after templates.mjs: dist/js, dist/manifests and packages/a2ui/dist (the runtime and its catalogs) follow their sources
node tooling/build/agents.mjs                # after runtime.mjs: the components index, the chooser, the types, the icon modules, the example pages and every package's llms.txt and agents.json
node tooling/checks/check.mjs --lock-tokens  # after marking a new input or public token: adds it to packages/core/src/theme/tokens.lock.json; then run tokens.mjs and runtime.mjs again
node tooling/checks/check.mjs --lock-names   # after adding a class, a variant, an export, a dist file or a command: adds it to packages/core/src/names.lock.json
node tooling/checks/check.mjs                # before every commit
npm test                                     # check.mjs and its self-test, every suite (GitHub runs both before a merge); npm test -w <package> for one package's own
node tooling/checks/review.mjs all           # before a PR that alters how something looks, and a release (release.mjs runs it): every review domain in strict mode, then its self-test
```

Night Shift is a Pages example under the Playground URL. Stage the templates and art before the guides so the Design System can read the same ticket and CSS as the downloads. Discovery gives the gallery and its fictional pages noindex. The Playground entry stays discoverable. Inspect the copied tokens against each theme.css and open the unzipped sites offline.
