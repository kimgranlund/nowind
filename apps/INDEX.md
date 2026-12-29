# apps: index

What each file in `apps/` is, and whether it is edited by hand. The routes and rules for working here are in [`apps/CONTEXT.md`](CONTEXT.md).

## Files

| Path | What it is | Edit by hand? |
|---|---|---|
| `apps/mounts.mjs` | The mount table every reader of a URL resolves through (the dev server, `tooling/checks/review.mjs`, `tooling/checks/stats.mjs` and `tooling/checks/links.mjs`): `MOUNTS`, URL prefix to disk folder, longest first (/site/playground/ is `apps/playground/`, /site/ is `apps/docs/`, `/packages/` is `packages/`, `/index.html` is the root's redirect, `/llms.txt` the root's pointer for agents); `toDisk(url)` and `toUrl(file)`, each `null` outside the mounts; and `UNSERVED`, the server-side files under a mount (the docs builder, the server, the gateway), which no URL serves. `apps/docs/build/templates.mjs` copies the two /site/ mounts in `site_file` | yes |
| `apps/brand-system/index.html` | Brand idea, playbill, voice and logo | yes |
| `apps/brand-system/gull.svg` | Illustrated paper gull and sun | yes |
| `apps/design-system/index.html` | Interactive anatomy, theme starter, box office and form | yes |
| `apps/design-system/guide.css` | Shared guide presentation, nested navigation controls and staff action grid | yes |
| `apps/design-system/guide.js` | Chapter navigation, search, token selection and form | yes |
| `apps/design-system/proof.js` | Theater editions, edge icon cells, measured spacing and theme selector | yes |
| `apps/design-system/theatre.js` | Show listings, editorial examples and HTML download | yes |
