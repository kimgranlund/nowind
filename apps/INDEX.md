# apps: index

What each file in `apps/` is, and whether it is edited by hand. The routes and rules for working here are in [`apps/CONTEXT.md`](CONTEXT.md).

## Files

| Path | What it is | Edit by hand? |
|---|---|---|
| `apps/mounts.mjs` | Source mounts for the Pages stage shared by production and the dev server, `tooling/checks/review.mjs`, `tooling/checks/stats.mjs` and `tooling/checks/links.mjs`. `MOUNTS`, URL prefix to disk folder, longest first (/site/playground/ is `apps/playground/`, /site/ is `apps/docs/`, `/packages/` is `packages/`, `/index.html` is the root's redirect, `/llms.txt` the root's pointer for agents); `toDisk(url)` and `toUrl(file)`, each `null` outside the mounts; and `UNSERVED`, the server-side files under a mount (the docs builder, the server, the gateway), which no URL serves. `apps/docs/build/templates.mjs` copies the two /site/ mounts in `site_file` | yes |
| `apps/brand-system/index.html` | Brand idea, playbill, poster match, voice and logo | yes |
| `apps/brand-system/gull.svg` | Illustrated paper gull and sun | yes |
| `apps/brand-system/logo-approval.md` | The owner's approval of the logo: the artwork, its revision and the uses it covers. Not published | yes, when the owner decides |
| `apps/brand-system/brand-system.manifest.json` | The same decision as records for the `brand-system` skill's lookup. Not published | yes, with `logo-approval.md` |
| `apps/design-system/index.html` | Interactive anatomy, ticket inspection, theme starter, box office and form | yes |
| `apps/design-system/guide.css` | Shared guide presentation, nested navigation controls and staff action grid | yes |
| `apps/design-system/guide.js` | Chapter navigation, search, token selection and form | yes |
| `apps/design-system/proof.js` | Theater editions, edge icon cells, measured spacing, theme selector and ticket interactions | yes |
| `apps/design-system/theatre.js` | Show listings, editorial examples and HTML download | yes |
| `apps/night-shift/themes.mjs` | Eight fictional organizers, their token overrides, event copy and page names | yes |
| `apps/night-shift/templates.mjs` | Playground poster strip, gallery, isolated control comparisons, five page layouts per organizer and the NOWIND menu | yes |
| `apps/night-shift/site.css` | Shared layout, organizer treatments and design system specimens | yes |
| `apps/night-shift/site.js` | Saved sets, ticket previews, live theme declarations and preview navigation | yes |
| `apps/night-shift/gallery.css` | Poster wall and artwork controls | yes |
| `apps/night-shift/gallery.js` | Poster, ticket and one-ink comparisons with URL restoration | yes |
| `apps/night-shift/viewer.css` | NOWIND menu in a reserved strip, omitted from templates | yes |
| `apps/signals-prototype/` | Local Signals specification, ticket queue, loopback server and browser fixtures. See its README. Excluded from the public site and package entry points. | yes |
