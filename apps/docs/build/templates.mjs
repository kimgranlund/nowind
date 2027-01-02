#!/usr/bin/env node
// Stamp the Nowind docs templates (designed with the massimo-vignelli agent). Shared parts are defined once here.
// Usage: node apps/docs/build/templates.mjs [output-dir]   (default: apps/docs/docs/)
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, realpathSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, posix } from "node:path";
import { fileURLToPath } from "node:url";

import { packStyles } from "../../../tooling/build/packages.mjs";
import { installGuides } from "./guide-install.mjs";
import { themeGuides, crimsonTokens } from "./guide-theme.mjs";
import { css as themeCSS, palettesOnly } from "./theme-preview.mjs";
import { agentGuides } from "./guide-agents.mjs";
import { runtimeGuides } from "./guide-runtime.mjs";

import { brandMark, headerActions, homeSources, releasedMarkup } from "./home.mjs";
import { SITE_MAP, site_map_main } from "./site-map.mjs";
import { compositionRecord } from "./composition-reference.mjs";
import { componentRecord } from "./component-record.mjs";
import { article, markdown, variants } from "./component-reference.mjs";
import { geometry, geometryScript } from "./component-geometry.mjs";
import { exampleStylesheet, picker } from "./component-picker.mjs";
import { navigation } from "./component-nav.mjs";
import { COMPONENTS, CONTROLS_SCRIPT, drawn, itemExamples } from "./component_docs.mjs";
import { PATTERNS } from "./pattern_docs.mjs";
import { BLOCKS } from "./block_docs.mjs";
import { WIDGETS } from "./widget_docs.mjs";
import { behaviourAudit, classData, classHome, undefinedClass, defaultNotes, defaultsGapAudit, expandDefaults, expandRecipes, geometryAudit, linkedPacks, markupRules, namedToNumeric, pageLint, paintAudit, typeAudit } from "../../../packages/tools/src/lint.mjs";

// The builder's string semantics where the output depends on them (it began as a Python script, and its pages stayed
// byte for byte the same): html.escape and html.unescape, str.split() and splitlines(),
// sorted() in code-point order, json.dumps with its separators, str.format and the g and , format specs.
const anchored = (re, how) => new RegExp(how === "full" ? `^(?:${re.source})$` : `^(?:${re.source})`, re.flags);
const cmp = (a, b) => { if (Array.isArray(a)) { for (let i = 0; i < Math.min(a.length, b.length); i++) { const c = cmp(a[i], b[i]); if (c) return c; } return a.length - b.length; } return a < b ? -1 : a > b ? 1 : 0; };
const escape = (s) => String(s).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#x27;");
const escapeText = (s) => String(s).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const findall = (re, s) => [...s.matchAll(re)].map((m) => (m.length === 1 ? m[0] : m.length === 2 ? m[1] ?? "" : m.slice(1).map((x) => x ?? "")));
const range = (a, b, step = 1) => (b === undefined ? [...Array(a).keys()] : Array.from({ length: Math.max(0, Math.ceil((b - a) / step)) }, (_, i) => a + i * step));
const reEscape = (s) => s.replace(/[.*+?^${}()|[\]\\/-]/g, "\\$&");
const sorted = (xs, key = (x) => x, reverse = false) => [...xs].sort((a, b) => (reverse ? -1 : 1) * cmp(key(a), key(b)));
const split = (s) => s.split(/\s+/).filter(Boolean);
const splitlines = (s) => { const l = s.split(/\r\n|\r|\n/); if (l.at(-1) === "") l.pop(); return l; };
const strip = (s, chars) => { let a = 0, b = s.length; while (a < b && chars.includes(s[a])) a++; while (b > a && chars.includes(s[b - 1])) b--; return s.slice(a, b); };

const pyjson = (v, indent = null, level = 0) => {
  if (Array.isArray(v) || (v && typeof v === "object")) {
    const arr = Array.isArray(v), items = arr ? v.map((x) => pyjson(x, indent, level + 1)) : Object.entries(v).map(([k, x]) => JSON.stringify(k) + ": " + pyjson(x, indent, level + 1));
    if (!items.length) return arr ? "[]" : "{}";
    const [open, close] = arr ? ["[", "]"] : ["{", "}"];
    if (indent == null) return open + items.join(", ") + close;
    const pad = "\n" + " ".repeat(indent * (level + 1));
    return open + pad + items.join("," + pad) + "\n" + " ".repeat(indent * level) + close;
  }
  return JSON.stringify(v);
};
const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: "\u00a0", mdash: "—", ndash: "–", hellip: "…", rarr: "→", larr: "←", times: "×", middot: "·", copy: "©", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", minus: "−", le: "≤", ge: "≥", deg: "°", trade: "™", reg: "®", bull: "•", thinsp: "\u2009", zwj: "\u200d", shy: "\u00ad" };
const unescape = (s) => s.replace(/&(#[0-9]+;?|#[xX][0-9a-fA-F]+;?|[A-Za-z][A-Za-z0-9]*;?)/g, (m, e) => {
  if (e[0] === "#") return String.fromCodePoint(parseInt(e[1] === "x" || e[1] === "X" ? e.slice(2) : e.slice(1), e[1] === "x" || e[1] === "X" ? 16 : 10));
  const name = e.replace(/;$/, "");
  if (!(name in ENTITIES)) throw new Error(`templates.mjs: unescape has no entity &${name}; add it to ENTITIES`);
  return ENTITIES[name];
});
const format = (tpl, values) => tpl.replace(/\{\{|\}\}|\{(\w+)\}/g, (m, k) => (m === "{{" ? "{" : m === "}}" ? "}" : values[k]));
const fmtG = (x) => String(Number(x.toPrecision(6)));
const thousands = (n) => n.toLocaleString("en-US");
const isLower = (c) => c !== c.toUpperCase() && c === c.toLowerCase();

const HERE = dirname(fileURLToPath(import.meta.url));
export const ROOT = join(HERE, "..", "..", "..");
const packFiles = packStyles(ROOT);
const packCDN = "https://cdn.jsdelivr.net/npm/nowind-ui@__VERSION__/";
const packLink = pack => `<link rel="stylesheet" href="${packCDN}${packFiles[pack]}">`;
const mark = brandMark(readFileSync(join(HERE, "nowind.svg"), "utf8"));
const brand = escape(JSON.parse(readFileSync(join(HERE, "home.json"), "utf8")).identity.home);
const headerIcons = JSON.parse(readFileSync(join(ROOT, "packages/components/icons/phosphor.json"), "utf8")).icons;
const actions = (path) => headerActions(headerIcons, rel(SITE_MAP, path), path === SITE_MAP ? rel("docs/docs-home.html", path) : null);
const pageMetadata = JSON.parse(readFileSync(join(HERE, "page-metadata.json"), "utf8"));

export const OUT = process.argv.length > 2 && !process.argv[2].startsWith("--") ? process.argv[2] : join(HERE, "..", "docs");
export const E = escape;

// ---------------------------------------------------------------- site map
// Every page of the site by section, docs and hand-written alike. Paths are relative to site/ (the URL; on disk, site_file).
export const GROUP_ORDER = [...new Set(COMPONENTS.map((c) => c["group"]))];
export const BY_GROUP = sorted(COMPONENTS, (c) => GROUP_ORDER.indexOf(c["group"]));
const guides = [...installGuides, ...themeGuides, ...agentGuides, ...runtimeGuides];
const guideBySlug = new Map(guides.map(guide => [guide.slug, guide]));
const docsGroups = [
  ["Start here", ["docs-home", "packages", "guide", "cli", "playground", "changelog"]],
  ["Design a page", ["themes", "palette-seeds", "colour", "type-space", "control-layouts", "states", "materials"]],
  ["Build with agents", ["agents", "a2ui", "surface-tools"]],
  ["Reference", ["reference", "resets", "recipes", "index"]],
];
const labels = {
  "docs-home": "Overview", guide: "Page layout", colour: "Color", "type-space": "Type and space",
  "control-layouts": "Control layouts", states: "States and variants", materials: "Materials",
  reference: "Grid and shell", resets: "Resets", recipes: "Recipes", changelog: "Changelog", index: "Templates",
};
export function docsLink(slug) {
  const title = guideBySlug.get(slug)?.title ?? (Object.hasOwn(labels, slug) ? labels[slug] : undefined);
  if (!title) throw new Error("Unknown Docs slug " + slug);
  return ["docs/" + slug + ".html", title];
}
export const SECTIONS = [
    ["Docs", docsGroups.flatMap(([, slugs]) => slugs.map(docsLink))],
    ["Components", [...[["docs/components-index.html", "All components"], ["components.html", "Showcase"]], ...BY_GROUP.map((c) => [`docs/c-${c["slug"]}.html`, c["name"]])]],
    ["Patterns", [...[["docs/patterns-index.html", "All patterns"]], ...PATTERNS.map((x) => [`docs/p-${x["slug"]}.html`, x["name"]])]],
    ["Blocks", [...[...[...[["docs/blocks-index.html", "All blocks"]], ...BLOCKS.map((x) => [`docs/b-${x["slug"]}.html`, x["name"]])], ...[["docs/widgets-index.html", "All widgets"]]], ...WIDGETS.map((x) => [`docs/w-${x["slug"]}.html`, x["name"]])]],
    ["Specimen", [["specimen.html", "Tokens"], ["utilities.html", "Utilities demo"]]],
    ["Classes", [["docs/classes.html", "Regular"], ["docs/roles.html", "Roles"]]],
    ["Playground", [["playground/index.html", "All demos"], ["playground/agent-chat/index.html", "Agent chat"], ["playground/a2ui/index.html", "A2UI surface"], ["playground/bridge/index.html", "WebMCP bridge"], ["playground/geometry/index.html", "Geometry jig"], ["playground/studio/index.html", "NOWIND Studio"]]],
];
export const HAND_PAGES = ["index.html", "components.html", "specimen.html", "utilities.html", "playground/index.html", "playground/agent-chat/index.html", "playground/a2ui/index.html", "playground/bridge/index.html", "playground/geometry/index.html", "playground/studio/index.html"];
// A site path (as the URLs under /site/ name it) to its file on disk: the two /site/ mounts of apps/mounts.mjs.
export function site_file(path) {
  if (path.startsWith("playground/")) {
    return join(ROOT, "apps", "playground", path.slice("playground/".length));
  }
  return join(ROOT, "apps", "docs", path);
}
export const ORDER = SECTIONS.flatMap(([_, pages]) => pages.map(([path, _]) => path));
export const LABELS = Object.fromEntries(SECTIONS.flatMap(([_, pages]) => [...pages]));
export const TITLES = {"docs/colour.html": "Color", "docs/type-space.html": "Type and space", "docs/control-layouts.html": "Control layouts", "docs/states.html": "States and variants",
          "docs/materials.html": "Materials", "docs/recipes.html": "Recipes", "docs/resets.html": "Resets", "docs/docs-home.html": "Overview", "docs/guide.html": "Page layout", "docs/reference.html": "Page grid and shell",
          "docs/changelog.html": "Changelog", "docs/index.html": "About these templates", "docs/components-index.html": "Components",
          "components.html": "Showcase", "specimen.html": "Specimen", "utilities.html": "Utilities demo",
          "docs/site-map.html": "Site map", "docs/classes.html": "Classes", "docs/roles.html": "Role classes"};
for (const guide of guides) {
  const file = guide.slug + ".html";
  TITLES["docs/" + file] = guide.title;
  pageMetadata[file] = { description: guide.description };
}
Object.assign(TITLES, Object.fromEntries(COMPONENTS.map((c) => [`docs/c-${c["slug"]}.html`, c["name"]])));
Object.assign(TITLES, Object.fromEntries(PATTERNS.map((x) => [`docs/p-${x["slug"]}.html`, x["name"]])));
TITLES["docs/patterns-index.html"] = "Patterns";
Object.assign(TITLES, Object.fromEntries(BLOCKS.map((x) => [`docs/b-${x["slug"]}.html`, x["name"]])));
TITLES["docs/blocks-index.html"] = "Blocks";
Object.assign(TITLES, Object.fromEntries(WIDGETS.map((x) => [`docs/w-${x["slug"]}.html`, x["name"]])));
TITLES["docs/widgets-index.html"] = "Widgets";
// Each contract's alternatives and rendered don'ts, by docs slug (tooling/checks/contracts.mjs renders them).
let _EXTRAS = null;

// The control ladder, one margin a step: xs (nested), sm, md (control), lg, xl. Each size has a height, a square and
// a padding class, and its corner tracks its height.
// The control ladder: each size's plain numeric classes (height, square, text padding, icon-side padding and gap) and
// its corner, with the old control classes beside them while the examples move over (they stay in the library).

export function contract_extras(slug) {
  // global _EXTRAS
  if (_EXTRAS == null) {
    _EXTRAS = JSON.parse(execFileSync(process.execPath, [join(ROOT, "tooling", "checks", "contracts.mjs"), "--docs-extras"], { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 28 }));
  }
  return (_EXTRAS[slug] ?? {"alternatives": [], "donts": []});
}

// Label all three trees and cap the compact example independently of the page width.
function _widget_html(w) {
  contract_extras(w.slug);
  const sizes = _EXTRAS._widgets[w.slug];
  const cards = [["small", "Small", "max-w-80"], ["medium", "Medium", "max-w-xl"], ["large", "Large", "max-w-xl"]];
  return `<div class="flex flex-col gap-6">
${cards.map(([size, label, width]) => `  <div class="flex flex-col gap-2 w-full ${width}">
    <span class="text-sm font-medium fg-neutral-11">${label}</span>
    ${sizes[size]}
  </div>`).join("\n")}
</div>`;
}
// Every documented snippet: (entry, page prefix, its source file).
export const ITEMS = [...COMPONENTS.map((c) => [c, "c", "apps/docs/build/component_docs.mjs"]), ...PATTERNS.map((x) => [x, "p", "apps/docs/build/pattern_docs.mjs"]), ...BLOCKS.map((x) => [x, "b", "apps/docs/build/block_docs.mjs"]), ...WIDGETS.map((x) => [x, "w", "apps/docs/build/widget_docs.mjs"])];

// A link from the page at site path frm to site path target.
export function rel(target, frm) {
  return posix.relative(posix.dirname(frm), target) || ".";
}

export function section_of(path) {
  return (SECTIONS.filter(([name, pages]) => pages.map(([pp, _]) => pp === path).some(Boolean)).map(([name, pages]) => name)[0] ?? null);
}

// ---------------------------------------------------------------- shared parts
const siteWeights = ["regular", "bold", "fill"];
const extraWeights = ["light", "thin", "duotone"];
function iconLink(weight) {
  return `<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@phosphor-icons/web@2.1.2/src/${weight}/style.css">`;
}

function iconLinks(html, weights = [...siteWeights, ...extraWeights]) {
  const classes = classesIn(html);
  return weights.filter(weight => classes.has(weight === "regular" ? "ph" : `ph-${weight}`)).map(iconLink);
}

export const HEAD = `<!doctype html>
<html lang="en" class="scroll-pt-32{scroll}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title} · Nowind</title>
<meta name="description" content="{description}">
<link rel="icon" href="data:,">
{head_extra}<link rel="stylesheet" href="../../packages/core/src/fonts.css">
<link rel="stylesheet" href="../../packages/core/src/theme.css">
<link rel="stylesheet" href="../../packages/core/generated/reset.css">
<link rel="stylesheet" href="../../packages/core/generated/defaults.css">
<link rel="stylesheet" href="../../packages/core/generated/nowind.css">
<link rel="stylesheet" href="../shared/site-frame.css">
{packs}${siteWeights.map(iconLink).join("\n")}
</head>
<body class="bg-page fg-neutral-12">
`;

// The head script applies a saved light or dark choice before the page paints, and opts the site into cross-document
// view transitions (a cross-fade between pages, none under reduced motion); the site's own, not the library's.
export const HEAD_EXTRA = `<script>try{var d=document.documentElement,m=localStorage.getItem("nowind-color-mode"),z=localStorage.getItem("nowind-root-size"),f=localStorage.getItem("nowind-fluid");if(m)d.dataset.colorMode=m;if(z)d.style.fontSize=z+"px";if(f==="off")d.style.setProperty("--fluid","0");if(f==="on")d.style.removeProperty("--fluid")}catch(e){}var v=document.createElement("style");v.textContent="@media (prefers-reduced-motion: no-preference){@view-transition{navigation:auto}}";document.head.append(v);</script>
`;

// The lens: a displacement map that bends a band along the rim (red = x, green = y, 50% = none; the centre is neutral),
// displaced three times for an R/G/B fringe and recombined. Box units, so it fits any element. Used by the lens class.
export const LENS_MAP = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100' preserveAspectRatio='none'%3E%3Cdefs%3E%3ClinearGradient id='r'%3E%3Cstop offset='0' stop-color='#f00'/%3E%3Cstop offset='1' stop-color='#000'/%3E%3C/linearGradient%3E%3ClinearGradient id='g' x2='0' y2='1'%3E%3Cstop offset='0' stop-color='#0f0'/%3E%3Cstop offset='1' stop-color='#000'/%3E%3C/linearGradient%3E%3Cfilter id='b' x='-20%' y='-20%' width='140%' height='140%'%3E%3CfeGaussianBlur stdDeviation='7'/%3E%3C/filter%3E%3C/defs%3E%3Crect width='100' height='100' fill='url(#r)'/%3E%3Crect width='100' height='100' fill='url(#g)' style='mix-blend-mode:screen'/%3E%3Crect x='16' y='16' width='68' height='68' rx='8' fill='#808000' filter='url(#b)'/%3E%3C/svg%3E";
export const LENS_SVG = `<svg width="0" height="0" class="absolute" aria-hidden="true" focusable="false"><filter id="nowind-lens" x="0" y="0" width="1" height="1" filterUnits="objectBoundingBox" primitiveUnits="objectBoundingBox" color-interpolation-filters="sRGB"><feImage href="${E(LENS_MAP)}" x="0" y="0" width="1" height="1" preserveAspectRatio="none" result="map"/><feDisplacementMap in="SourceGraphic" in2="map" scale="0.13" xChannelSelector="R" yChannelSelector="G" result="dr"/><feDisplacementMap in="SourceGraphic" in2="map" scale="0.1365" xChannelSelector="R" yChannelSelector="G" result="dg"/><feDisplacementMap in="SourceGraphic" in2="map" scale="0.143" xChannelSelector="R" yChannelSelector="G" result="db"/><feColorMatrix in="dr" values="1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0" result="cr"/><feColorMatrix in="dg" values="0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 1 0" result="cg"/><feColorMatrix in="db" values="0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 1 0" result="cb"/><feBlend in="cr" in2="cg" mode="screen" result="rg"/><feBlend in="rg" in2="cb" mode="screen" result="rgb"/><feGaussianBlur in="rgb" stdDeviation="0.004"/></filter></svg>
`;

export const CUR_SEC = ` aria-current="true"`;
export const CUR_PAGE = ` aria-current="page"`;

// The groups of the site map page (site-map.mjs): each section's pages, the long sections split the way readers look.
export function map_groups() {
  const about = (text) => unescape(text.replace(/<[^>]+>/g, "").replaceAll("`", "")).trim();
  const examples = new Map(ITEMS.map(([entry, prefix]) => [`docs/${prefix}-${entry.slug}.html`, { about: about(entry.summary), wide: prefix !== "c", html: entry.html }]));
  const described = (path) => (path.startsWith("docs/") ? pageMetadata[posix.basename(path)]?.description : readFileSync(site_file(path), "utf8").match(/<meta name="description" content="([^"]*)"/)?.[1]) ?? "";
  const page = ([path, name]) => ({ path, name: unescape(name), about: about(described(path)), ...examples.get(path) });
  return SECTIONS.flatMap(([section, pages]) => {
    if (section === "Docs") return docsGroups.map(([name, slugs]) => [name, slugs.map(docsLink)]);
    if (section === "Components") {
      const lead = pages.filter(([path]) => !path.startsWith("docs/c-"));
      return [["Components", lead], ...GROUP_ORDER.map((name) => [name, BY_GROUP.filter((c) => c.group === name).map((c) => [`docs/c-${c.slug}.html`, c.name])])];
    }
    if (section === "Blocks") {
      const widget = ([path]) => /^docs\/(?:w-|widgets-)/.test(path);
      return [["Page sections", pages.filter((x) => !widget(x))], ["Widgets", pages.filter(widget)]];
    }
    return [[section, pages]];
  }).map(([name, pages]) => [name, pages.map(page)]);
}

function site_map_page() {
  const main = site_map_main(map_groups(), (path) => rel(path, SITE_MAP), headerIcons);
  return format(HEAD, { scroll: "", title: "Site map", description: E(pageMetadata["site-map.html"].description),
    head_extra: HEAD_EXTRA + FILTER_STYLES + '<link rel="stylesheet" href="../shared/site-map.css">\n', packs: iconLinks(main, extraWeights).map((link) => link + "\n").join("") })
    + top(SITE_MAP) + main + bottom(SITE_MAP) + '<script src="../shared/site-map.js" defer></script></body>\n</html>\n';
}

// The product page reuses the index page's full header and settings popover.
export function top(path) {
  const current = section_of(path);
  const sections = SECTIONS.filter(([name]) => ["Docs", "Components", "Patterns", "Playground"].includes(name))
    .map(([name, pages]) => `<a class="${name === current ? "fg-neutral-12" : "fg-neutral-11 hover:fg-neutral-12"} no-underline font-medium" href="${rel(pages[0][0], path)}"${name === current ? CUR_SEC : ""}>${name}</a>`).join("");
  return `<div class="sticky top-0 z-30">
<header data-home-header class="bg-page border-b border-neutral-5 px-3 sm:px-8 lg:px-10 xl:px-12">
  <div data-home-wrap class="flex items-center py-4 mx-auto max-w-7xl">
    <a data-home-brand href="${rel("index.html", path)}" class="inline-flex items-center gap-1 sm:gap-2 fg-neutral-12 hover:fg-accent-1-11 transition-colors no-underline" aria-label="${brand}">${mark}<span class="font-display font-extrabold text-lg tracking-tight">${brand}</span></a>
    <nav aria-label="Sections" class="hidden lg:flex items-center gap-6 ms-8">${sections}</nav>
    <div class="flex items-center ms-auto gap-1.5 sm:gap-3">
      ${actions(path)}
    </div>
  </div>
</header>
<div id="site-settings" popover class="anchor-bottom-end scope text-chrome w-max p-6 rounded-md bg-neutral-1 fg-neutral-12 border border-neutral-3 shadow-lg">
  <div class="flex flex-col gap-4">
  <div class="flex flex-col gap-1">
    <span class="fg-neutral-11">Theme</span>
    <div class="flex h-8 rounded-sm border-2 border-transparent bg-neutral-3" role="group" aria-label="Theme"><button type="button" data-setting="theme" data-value="light" aria-pressed="false" class="grow inline-flex items-center justify-center h-full ps-1 pe-cap gap-0.5 rounded-inner border-0 state bg-transparent hover:fg-neutral-12 pressed:bg-neutral-12 fg-neutral-11 pressed:fg-neutral-1 font-medium cursor-pointer"><i class="icon ph ph-sun"></i><span>Light</span></button><button type="button" data-setting="theme" data-value="dark" aria-pressed="false" class="grow inline-flex items-center justify-center h-full ps-1 pe-cap gap-0.5 rounded-inner border-0 state bg-transparent hover:fg-neutral-12 pressed:bg-neutral-12 fg-neutral-11 pressed:fg-neutral-1 font-medium cursor-pointer"><i class="icon ph ph-moon"></i><span>Dark</span></button><button type="button" data-setting="theme" data-value="system" aria-pressed="false" class="grow inline-flex items-center justify-center h-full ps-1 pe-cap gap-0.5 rounded-inner border-0 state bg-transparent hover:fg-neutral-12 pressed:bg-neutral-12 fg-neutral-11 pressed:fg-neutral-1 font-medium cursor-pointer"><i class="icon ph ph-desktop"></i><span>System</span></button></div>
  </div>
  <div class="flex flex-col gap-1">
    <span class="fg-neutral-11">Base size</span>
    <div class="flex h-8 rounded-sm border-2 border-transparent bg-neutral-3" role="group" aria-label="Base size"><button type="button" data-setting="size" data-value="12" aria-pressed="false" class="grow inline-flex items-center justify-center h-full px-cap rounded-inner border-0 state bg-transparent hover:fg-neutral-12 pressed:bg-neutral-12 fg-neutral-11 pressed:fg-neutral-1 font-medium cursor-pointer"><span>12</span></button><button type="button" data-setting="size" data-value="14" aria-pressed="false" class="grow inline-flex items-center justify-center h-full px-cap rounded-inner border-0 state bg-transparent hover:fg-neutral-12 pressed:bg-neutral-12 fg-neutral-11 pressed:fg-neutral-1 font-medium cursor-pointer"><span>14</span></button><button type="button" data-setting="size" data-value="16" aria-pressed="false" class="grow inline-flex items-center justify-center h-full px-cap rounded-inner border-0 state bg-transparent hover:fg-neutral-12 pressed:bg-neutral-12 fg-neutral-11 pressed:fg-neutral-1 font-medium cursor-pointer"><span>16</span></button><button type="button" data-setting="size" data-value="18" aria-pressed="false" class="grow inline-flex items-center justify-center h-full px-cap rounded-inner border-0 state bg-transparent hover:fg-neutral-12 pressed:bg-neutral-12 fg-neutral-11 pressed:fg-neutral-1 font-medium cursor-pointer"><span>18</span></button></div>
  </div>
  <div class="flex flex-col gap-1">
    <span class="fg-neutral-11">Fluid scale</span>
    <div class="flex h-8 rounded-sm border-2 border-transparent bg-neutral-3" role="group" aria-label="Fluid scale"><button type="button" data-setting="fluid" data-value="on" aria-pressed="false" class="grow inline-flex items-center justify-center h-full px-cap rounded-inner border-0 state bg-transparent hover:fg-neutral-12 pressed:bg-neutral-12 fg-neutral-11 pressed:fg-neutral-1 font-medium cursor-pointer"><span>On</span></button><button type="button" data-setting="fluid" data-value="off" aria-pressed="false" class="grow inline-flex items-center justify-center h-full px-cap rounded-inner border-0 state bg-transparent hover:fg-neutral-12 pressed:bg-neutral-12 fg-neutral-11 pressed:fg-neutral-1 font-medium cursor-pointer"><span>Off</span></button></div>
  </div>
  <div class="flex flex-col gap-1">
    <span class="fg-neutral-11">Tier</span>
    <div class="flex h-8 rounded-sm border-2 border-transparent bg-neutral-3" role="group" aria-label="Tier"><button type="button" data-setting="tier" data-value="product" aria-pressed="false" class="grow inline-flex items-center justify-center h-full px-cap rounded-inner border-0 state bg-transparent hover:fg-neutral-12 pressed:bg-neutral-12 fg-neutral-11 pressed:fg-neutral-1 font-medium cursor-pointer"><span>Product</span></button><button type="button" data-setting="tier" data-value="content" aria-pressed="false" class="grow inline-flex items-center justify-center h-full px-cap rounded-inner border-0 state bg-transparent hover:fg-neutral-12 pressed:bg-neutral-12 fg-neutral-11 pressed:fg-neutral-1 font-medium cursor-pointer"><span>Content</span></button><button type="button" data-setting="tier" data-value="brand" aria-pressed="false" class="grow inline-flex items-center justify-center h-full px-cap rounded-inner border-0 state bg-transparent hover:fg-neutral-12 pressed:bg-neutral-12 fg-neutral-11 pressed:fg-neutral-1 font-medium cursor-pointer"><span>Brand</span></button></div>
  </div>
  </div>
</div>
</div>
`;
}

// The footer and the search script, for the page at site path.
export function bottom(path) {
  return `<footer class="flex flex-col md:flex-row md:items-center justify-between gap-1 px-6 py-6 border-t border-neutral-5">
  <span class="text-sm fg-neutral-11">Nowind __VERSION__. Every page here is built from Nowind utility classes only.</span>
  <span class="flex flex-wrap gap-3">
    <a href="${rel("docs/changelog.html", path)}" class="text-sm no-underline fg-neutral-11 hover:fg-neutral-12 transition-colors">Changelog</a>
    <a href="${rel("docs/index.html", path)}" class="text-sm no-underline fg-neutral-11 hover:fg-neutral-12 transition-colors">About these templates</a>
    <a href="https://github.com/kimgranlund/nowind" class="text-sm no-underline fg-neutral-11 hover:fg-neutral-12 transition-colors">GitHub</a>
  </span>
</footer>
${LENS_SVG}<script src="${rel("shared/site.js", path)}" defer></script>
`;
}

export function prev_next(path) {
  const i = ORDER.indexOf(path);
  const prev = (i > 0 ? ORDER[i - 1] : null);
  const nxt = (i < ORDER.length - 1 ? ORDER[i + 1] : null);
  const cells = [];
  if (prev) {
    cells.push(`          <a href="${rel(prev, path)}" class="flex flex-col gap-1 min-w-0 p-6 rounded-md border border-neutral-5 hover:border-neutral-7 no-underline transition-colors">
            <span class="inline-flex items-center gap-0.5 text-xs font-mono font-medium uppercase tracking-widest fg-neutral-11"><i class="icon ph-bold ph-arrow-left p-0.5"></i><span>Previous</span></span>
            <span class="text-base font-semibold fg-accent-1-11 break-words max-w-full">${(TITLES[prev] ?? LABELS[prev])}</span>
          </a>`);
  } else {
    cells.push("          <span></span>");
  }
  if (nxt) {
    cells.push(`          <a href="${rel(nxt, path)}" class="flex flex-col items-end gap-1 min-w-0 p-6 rounded-md border border-neutral-5 hover:border-neutral-7 no-underline text-end transition-colors">
            <span class="inline-flex items-center gap-0.5 text-xs font-mono font-medium uppercase tracking-widest fg-neutral-11"><span>Next</span><i class="icon ph-bold ph-arrow-right p-0.5"></i></span>
            <span class="text-base font-semibold fg-accent-1-11 break-words max-w-full">${(TITLES[nxt] ?? LABELS[nxt])}</span>
          </a>`);
  }
  return `<nav aria-label="Previous and next page" class="col-span-12 grid grid-cols-1 sm:grid-cols-2 gap-3 py-8 border-t border-neutral-5">
` + cells.join("\n") + "\n        </nav>\n";
}

export const CALLOUT = {
    "note": ["info", "ph-info", "Note"],
    "tip": ["success", "ph-check-circle", "Tip"],
    "warning": ["warning", "ph-warning", "Warning"],
};

export function callout(kind, body_html) {
  const [pal, icon, label] = CALLOUT[kind];
  return `<aside role="note" class="flex gap-1 px-2 md:px-4 py-3 border-s-4 border-${pal}-7 bg-${pal}-3">
            <i class="icon ph ${icon} fg-${pal}-11"></i>
            <div class="flex flex-col gap-1 min-w-0">
              <span class="text-sm font-medium fg-${pal}-12">${label}</span>
              <p class="text-base max-w-text break-words">${body_html}</p>
            </div>
          </aside>`;
}

// A copied example runs outside this repository. The preview keeps the local development build.
function external(src) {
  return src.replaceAll('from "../../packages/a2ui/src/a2ui.js"', 'from "https://cdn.jsdelivr.net/npm/@nowind-ui/a2ui@__VERSION__/dist/js/a2ui.bundle.js"');
}

function guideCode(filename, lang, src) {
  return code(filename, lang, lang === "HTML" ? releasedMarkup(src, VERSION) : src);
}

export function code(filename, lang, src) {
  if (lang === "HTML") src = external(src);
  return `<figure data-doc-code class="flex flex-col min-w-0 rounded-sm border border-neutral-3 bg-neutral-2 overflow-hidden">
            <figcaption class="flex items-center justify-between gap-2 ps-4 pe-1 py-1 border-b border-neutral-3">
              <span class="text-sm font-mono tabular-nums fg-neutral-11 truncate">${E(filename)}</span><span class="inline-flex items-center h-8 pe-3 text-sm font-mono tabular-nums uppercase tracking-widest fg-neutral-8">${lang}</span>
            </figcaption>
            <pre class="px-4 py-3 overflow-x-auto whitespace-pre text-sm font-mono tabular-nums"><code>${E(strip(src, "\n"))}</code></pre>
          </figure>`;
}

export function table(headers, rows, align = null) {
  let last, b, joint, r, tds;
  align = (align || Array(headers.length).fill("left")).map((x) => ({"left": "start", "right": "end"}[x] ?? x));
  // Cells pad px-4 between columns and the table's outer sides one step below a card (ps-5, pe-5), as Table does.
  const last_col = headers.length - 1;
  const pad = (k) => (last_col === 0 ? "px-5" : (k === 0 ? "ps-5 pe-4" : (k === last_col ? "ps-4 pe-5" : "px-4")));
  const ths = headers.map((h, k) => [k, [h, align[k]]]).map(([k, [h, a]]) => `<th scope="col" class="text-${a} ${pad(k)} py-3 border-b border-neutral-5 text-sm font-semibold fg-neutral-8">${h}</th>`).join("");
  const trs = [];
  for (let [n, r] of [...rows.entries()]) {
    last = n === rows.length - 1;
    b = (last ? "" : " border-b border-neutral-5");
    // A class name in the first column breaks only after a hyphen, colon, slash or dot, never mid-word; code in the
    // other columns may break anywhere, so a wide table still fits a phone.
    joint = (c) => c.replace(/<code>(.*?)<\/code>/g, (...m) => `<code class="whitespace-normal">` + m[1].replace(/([-:\/.])(?=[^<>]*?(?:<|$))/g, "$1<wbr>") + "</code>");
    r = [...r.entries()].map(([k, c]) => (k === 0 ? joint(c) : c.replaceAll("<code>", `<code class="whitespace-normal break-all">`)));
    tds = r.map((c, k) => [k, [c, align[k]]]).map(([k, [c, a]]) => `<td class="text-${a} align-top ${pad(k)} py-3 break-words${b}">${c}</td>`).join("");
    trs.push(`                <tr>${tds}</tr>`);
  }
  return `<div class="rounded-md border border-neutral-5 overflow-x-auto">
            <table class="w-full text-base">
              <thead><tr>${ths}</tr></thead>
              <tbody>
${trs.join("\n")}
              </tbody>
            </table>
          </div>`;
}

// One block of a page: its label in the first three of twelve columns, its content in the other nine.
export function block(sid, label, ...parts) {
  const { attrs = "" } = typeof parts.at(-1) === "object" ? parts.pop() : {};
  const inner = parts.join("\n          ");
  const ident = (sid ? ` id="${sid}"` : "");
  return `<section${ident}${attrs} class="col-span-12 grid grid-cols-12 gap-x-3 gap-y-2 pt-4 pb-12 border-t border-neutral-5">
          <div class="col-span-12 md:col-span-3 flex flex-col gap-1">${label}</div>
          <div class="col-span-12 md:col-span-9 min-w-0 flex flex-col gap-4">
          ${inner}
          </div>
        </section>`;
}

export function section(sid, title, ...parts) {
  return block(sid, `<h2 class="text-xl font-bold font-display tracking-tight text-balance">${title}</h2>`, ...parts);
}

export function subhead(t) {
  return `<h3 class="text-base font-semibold">${t}</h3>`;
}

export function p(t) {
  return `<p class="text-base max-w-text break-words">${t}</p>`;
}

export function ul(items) {
  const lis = items.map((i) => `            <li>${i}</li>`).join("\n");
  return `<ul class="flex flex-col gap-1 ps-6 list-disc text-base max-w-text">
${lis}
          </ul>`;
}

// packs: links to opt-in pack stylesheets, written after the core, as a page that uses them must.
export function doc_page(current, title, article_html, { head_extra = "", packs = "", record = null } = {}) {
  // Every generated page shares the site header, twelve-column grid, previous and next links and footer.
  const path = "docs/" + current;
  // Reviewed search copy is independent of the article and navigation labels.
  // Pages without an entry keep the introductory paragraph as their default.
  const meta = pageMetadata[current];
  let desc = meta?.description;
  if (desc === undefined) {
    const first = article_html.match(/<p\b[^>]*>(.*?)<\/p>/s);
    desc = (first ? unescape(first[1].replace(/<[^>]+>/g, "")).trim() : "");
    desc = (desc.replace(/\s+/g, " ") || `${unescape(title)}: part of Nowind, a plain-CSS design system.`);
    if (desc.length > 160) {
      desc = desc.slice(0, 157).slice(0, desc.slice(0, 157).lastIndexOf(" ")) + "…";
    }
  }
  // Keep existing fragment and search links to the Content group on Patterns.
  const mainId = article_html.includes(' id="content"') ? "docs-content" : "content";
  const scroll = current === "classes.html" || current === "roles.html" ? " scroll-auto" : "";
  for (const link of iconLinks(article_html, extraWeights)) packs += link + "\n";
  const layout = record ? navigation(record, families[record.prefix ?? "c"], mainId) : '<div data-home-wrap>';
  const width = record ? " min-w-0 xl:col-span-10" : "";
  let scripts = "";
  if (record) {
    head_extra += `<link rel="alternate" type="text/markdown" href="${record.file}.md">
<link rel="describedby" type="text/markdown" href="../../llms.txt">
<link rel="stylesheet" href="../shared/component-nav.css">\n`;
    scripts = '<script src="../shared/component-nav.js" defer></script>';
    if (record.script) scripts += `<script type="module">${record.script}</script><script>${geometryScript}</script>`;
  }
  return format(HEAD, { scroll, title: E(meta?.title ?? title), description: E(desc), head_extra: HEAD_EXTRA + head_extra, packs }) + top(path) + layout + `
<main id="${mainId}" class="tier-product${width}" data-reading>
  <div class="grid grid-cols-12 gap-x-3">
        ${article_html}
        ${prev_next(path)}  </div>
</main>
</div>${record ? "</div>" : ""}
${bottom(path)}${scripts}</body>
</html>
`;
}

// ================================================================ pages

const GUIDE_SECTION = `<section class="grid grid-cols-12 gap-x-3 gap-y-2 py-4 border-t border-neutral-5">
  <h2 class="col-span-12 md:col-span-3 text-lg font-semibold tracking-tight">Saturday</h2>
  <div class="col-span-12 md:col-span-9 min-w-0">
    <p>Matinee at 2 pm</p>
    <p>Evening show at 7 pm</p>
  </div>
</section>`;

const TIER_CONTENT = `  <h2 class="text-lg font-semibold tracking-tight">Saturday shows</h2>
  <p>Doors open 30 minutes before each performance.</p>`;

const PRICE_EXAMPLE = `<div class="flex flex-col gap-1">
  <p class="text-3xl font-display font-extrabold tracking-tight">$24</p>
  <span class="text-sm fg-neutral-11">Per month</span>
  <p class="text-base">Includes three seats.</p>
</div>`;

const COLOR_BUTTONS = [
  ["Neutral", '<button type="button" class="inline-flex items-center justify-center h-8 px-cap rounded-sm border border-transparent text-base font-medium bg-neutral-12 fg-neutral-1 state">Save</button>'],
  ["Accent", '<button type="button" class="inline-flex items-center justify-center h-8 px-cap rounded-sm border border-transparent text-base font-medium bg-accent-1-9 fg-accent-1-contrast state">Save</button>'],
];

const RESET_BUTTONS = [
  ["Default", '<button type="submit">Save</button>'],
  ["rounded-none", '<button type="submit" class="rounded-none">Save</button>'],
];

export function guide() {
  const art = [
        readingHead("Guide", "Page layout", "Build a box office schedule with a sticky header. Put each day beside its showtimes on wide screens and above them on a phone.",
          [["frame","Page frame"], ["grid","Sections"], ["measure","Line length"], ["type","Type"], ["parts","Examples"], ["menu","Search"]]),
        section("frame", "Page frame",
          p("Save this as <code>page.html</code> and open it in a browser. The header links to <code>#shows</code>. On a long schedule, <code>scroll-pt-32</code> leaves room above the link target for the sticky header."),
          code("page.html", "HTML", `<!doctype html>
<html lang="en" class="scroll-pt-32">
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Box office</title>
  ${packLink("core")}
</head>
<body class="bg-page fg-neutral-12">
  <header class="sticky top-0 z-30 bg-page border-b border-neutral-5 px-6 py-4">
    <a href="#shows">Box office</a>
  </header>
  <main id="shows" class="tier-product px-6 py-8">
    <h1 class="text-4xl font-extrabold font-display tracking-tight">This week</h1>
    <p class="max-w-text">Two performances on Saturday.</p>
    ${GUIDE_SECTION.replaceAll("\n", "\n    ")}
  </main>
</body>
</html>`),
          p("To add another day, copy the <code>section</code> inside <code>main</code>. Change Saturday to Sunday and enter the new times. The day names and the two sets of times should line up.")),
        section("grid", "Sections",
          p("Resize the window. At 768px and wider, Saturday takes three columns and the showtimes take nine. Below 768px each takes all twelve columns, so the day sits above both times."),
          ...live("section.html", GUIDE_SECTION),
          p("For longer day names, change <code>md:col-span-3</code> to <code>md:col-span-4</code> and <code>md:col-span-9</code> to <code>md:col-span-8</code>. The times start one column farther across on wide screens. The narrow layout stays the same.")),
        section("measure", "Line length", p("Add a longer introduction to the schedule. With <code>max-w-text</code> on the paragraph, its lines wrap at 68ch even when the grid has more room. Tables and examples can still use the full width."), callout("tip", 'See <a href="reference.html#tiers">Tiers</a> to adjust the spacing and type size for a whole region.')),
        section("type", "Type hierarchy", p("Use the page title to name the topic. Section headings help readers scan, and smaller text identifies supporting details."), table(["Size", "Classes", "Used for"], [
                ["Display", "<code>text-4xl font-extrabold font-display tracking-tight</code>", "The page title, once per page"],
                ["Heading", "<code>text-lg font-semibold tracking-tight</code>", "Section headings in the example above"],
                ["Base", "<code>text-base</code>, with <code>font-medium</code> or <code>font-semibold</code>", "Prose, subheadings, navigation and buttons"],
                ["Small", "<code>text-sm</code> for supporting text, <code>text-xs font-mono font-medium uppercase tracking-widest</code> for kickers and <code>text-sm font-mono</code> for code", "Metadata, table heads, kickers and code"],
            ]), p("Use <code>text-base font-semibold</code> for a subheading within a section.")),
        section("parts", "Callouts, code and tables", p("Place this note after the schedule to tell visitors when to arrive. Give it a text label so the meaning comes through without color."), ...live("callout.html", `<aside role="note" class="flex gap-1 p-6 border-s-4 border-info-7 bg-info-3">
  <div class="flex flex-col gap-1">
    <span class="text-lg font-semibold fg-info-12">Note</span>
    <p class="text-base">Doors open 30 minutes before the show.</p>
  </div>
</aside>`)),
        section("menu", "Search", p("To look up a class on this site, open Search in the Docs header or press <kbd>⌘K</kbd>, <kbd>Ctrl+K</kbd> or <kbd>/</kbd>. Type <code>max-w-text</code>, use the arrow keys to choose the class and press Enter to see its width. Search also finds page names and section headings.")),
    ].join("\n        ");
  return doc_page("guide.html", "Page layout", art);
}

export function radius_section() {
  const gm = JSON.parse(readFileSync(join(ROOT, "packages/core/src", "theme", "theme.geometry.manifest.json"), "utf8"));
  function find(o) {
    let r;
    if (o && typeof o === "object" && !Array.isArray(o)) {
      for (const v of Object.values(o)) {
        if ((Array.isArray(v) && v.some((x) => (x && typeof x === "object" && !Array.isArray(x) && x["token"] === "--radius-md")))) {
          return v;
        }
        r = find(v);
        if (r != null) {
          return r;
        }
      }
    }
  }
  const rows = find(gm).filter((x) => ((x["token"] ?? "").startsWith("--radius-") && x["token"].length <= 11)).map((x) => [`<code>rounded-${x["token"].slice(9)}</code>`, E(x["formula"]), E(x["use"])]);
  return section("radius", "Radius and nesting", p(E(gm["nesting"])), table(["Class", "Value", "Use"], rows), guideCode("nest.html", "HTML", `<div class="rounded-md p-inset border border-neutral-5 bg-neutral-1">
  <button type="button" class="inline-flex items-center rounded-sm px-cap h-8 state border border-transparent text-base font-medium bg-neutral-3">Rename</button>
</div>
<div class="rounded-lg p-4 border border-transparent bg-neutral-1">
  <div class="rounded-inner bg-neutral-2 p-3">Project notes</div>
</div>`));
}

export function lengths_section() {
  const gc = _m("packages/core/src/theme/theme.geometry.manifest.json")["geometryContract"];
  const rows = gc["kinds"].map((k) => [E(k["kind"]), E(k["identify"]), `<code>${E(k["height"])}</code>`, `<code>${E(k["padding"])}</code>`, E(k["gap"]), `<code>${E(k["corner"])}</code>`]);
  return section("lengths", "Where each length goes", p("Choose the part you’re building, then read across for its height, padding, gap and corner radius."), table(["Part", "Identified by", "Height", "Padding", "Gap", "Corner"], rows), p(gc["rules"].map((r) => E(r)).join(" ")));
}

const linkedSpacing = _m("packages/core/src/theme/theme.geometry.manifest.json").linked;

function linked_section() {
  const action = `<button type="button"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20"><path d="M10 3v14M3 10h14" stroke="currentColor" stroke-width="2"/></svg><span>Add</span></button>`;
  const demo = `<div class="flex flex-wrap gap-6">
  <div class="space-y-2">
    <p>Classic</p>
    <div>${action}</div>
  </div>
  <div class="space-y-2" data-spacing="linked">
    <p>Linked</p>
    <div>${action}</div>
  </div>
  <div class="space-y-2" data-spacing="linked" style="--control-height-steps: 10">
    <p>Linked, taller</p>
    <div>${action}</div>
  </div>
</div>`;
  return section("linked", "Linked control spacing",
    p(E(linkedSpacing.migration)),
    ...live("linked.html", demo),
    subhead("Change one row"),
    p("At a 16px base the classic button is 32px high with 4px between the SVG and label. Linked keeps the height and uses 8px for both the part gap and the padding inside each border. Ten steps give a 40px minimum height and 10px inside. Separate buttons stay 8px apart. Set <code>--layout-factor: 1.25</code> to give them 10px between buttons instead."),
    code("toolbar.css", "CSS", `[role="toolbar"] {
  --control-height-steps: 10;
  --control-part-gap-units: 3;
}`),
    p("Here each gap inside a button grows to 15px. Remove the two declarations to follow the parent again. Keep <code>gap-2</code> when you mean exactly two text steps. Keep <code>h-8</code> and <code>px-4</code> for an explicit eight steps high and four on each side."),
    subhead("Which part owns the space?"),
    p("Put the glyph, optional prefix, label or value, suffix and trailing glyph in reading order. Omit an absent part. Each pair gets one gap. Use a separate menu button beside an input for a tag menu. In Text field, use the children slot for the action and keep the label outside the box."),
    p("Use <code>--control-thirds: 1</code> to change only exposed text ends to (height + capped radius) ÷ 3. Set <code>--control-radius-units</code> to 0, 1.5 or 4 for square, rounded or pill corners. A named icon-only button centers its glyph in a square. Keep standalone icon sizes separate."),
    p("In a classless form, use <code>--form-gap</code> between groups and <code>--label-gap</code> inside each pair. If the form has a direct label and field, a CSS <code>row-gap</code> adds to both distances between grid rows. Set <code>--form-gap: 0px</code> to use the CSS gap alone between groups. Wrapping each pair keeps its label and field in one grid row."),
    subhead("Linked roles"),
    p(E(linkedSpacing.scope)),
    table(["Design term", "CSS", "Rule", "Scope", "Classic equivalent", "Migration"], linkedSpacing.roles.map((r) =>
      [E(r.term), `<code>${E(r.token)}</code>`, E(r.unit), E(r.scope), r.classic ? `<code>${E(r.classic)}</code>` : "—", E(r.change)])),
    p('Use <code>nowind find --control-part-gap --json</code> for the linked derivation, dependencies and scope. The token registry keeps the unconfigured value at the top level. See the <a href="' + E(linkedSpacing.decision) + '">shared examples</a>.'));
}

export function reference() {
  const art = [
        readingHead("Reference", "Page grid and shell", 'Give the main content more room than the sidebar, then stack them on a narrow screen. For a complete page with a sticky header, start with <a href="guide.html">Page layout</a>.',
          [["grid","Grid"], ["spacing","Spacing"], ["linked","Linked controls"], ["tiers","Tiers"], ["radius","Corners"], ["lengths","Lengths"], ["breakpoints","Breakpoints"]]),
        section("grid", "Page grid",
          p("Start with four columns and let both items span the full row. At 768px the grid switches to twelve columns. Content takes eight and Aside takes four."),
          ...requirements("", true),
          ...live("grid.html", `<div class="grid grid-cols-4 md:grid-cols-12 gap-3 px-6">
  <div class="col-span-4 md:col-span-8">Content</div>
  <div class="col-span-4 md:col-span-4">Aside</div>
</div>`),
          p("For a narrower sidebar, change <code>md:col-span-8</code> to <code>md:col-span-9</code> and <code>md:col-span-4</code> to <code>md:col-span-3</code>. At 768px and wider, Aside now starts in column ten. Below that width it still follows Content on its own row."),
          subhead("Grid spacing"),
          p("The grid uses <code>gap-3</code> and <code>px-6</code> from core. To use the named grid classes below, load the roles pack after core."),
          optionalLink("Link the roles pack", "roles.html", packLink("roles")),
          table(["Class", "Declaration", "Derived from"], [
                ["<code>gap-grid</code>", "<code>gap: var(--grid-gutter)</code>", "2 × margin"],
                ["<code>gap-x-grid</code>", "<code>column-gap: var(--grid-gutter)</code>", "2 × margin"],
                ["<code>p-grid-inset</code>", "<code>padding: var(--grid-inset)</code>", "Half a gutter"],
                ["<code>px-grid</code>", "<code>padding-inline: var(--grid-margin-regular)</code>", "One slot"],
                ["<code>px-grid-compact</code>", "<code>padding-inline: var(--grid-margin-compact)</code>", "The larger of a gutter and half a slot"],
            ])),
        section("spacing", "Spacing by job", p("Use a smaller gap within a field than between fields. The pixel values assume a 16px base in the product tier."), table(["Classes", "Use", "At 16px"], [
                ["<code>p-6</code>", "Card, panel or sidebar", "24px"],
                ["<code>p-8</code>", "Dialog or page content area", "32px"],
                ["<code>gap-2</code>", "Label to control, control to help text", "8px"],
                ["<code>gap-3</code>", "Adjacent controls or grid columns", "12px"],
                ["<code>gap-4</code>", "Field to field", "16px"],
                ["<code>gap-6</code>", "Before a new section", "24px"],
                ["<code>w-1/4</code>", "An app shell's sidebar", "a quarter"],
                ["<code>max-w-text</code>", "A reading column, a command palette", "68ch"],
            ], ["left", "left", "right"]), callout("note", `For spacing by purpose, look up <code>p-surface</code>, <code>gap-field</code> and <code>w-sidebar</code> in the <a href="roles.html">role class list</a>.`)),
        linked_section(),
        section("tiers", "Tiers",
          p("Give a reading area larger text while the surrounding controls keep their size. Change <code>tier-content</code> to <code>tier-product</code> on the article. Its body text shrinks by 2px and its padding shrinks with it."),
          ...live("tier.html", `<article class="tier-content flex flex-col gap-6 py-8 max-w-text">
${TIER_CONTENT}
</article>`, { role_demo: true }),
          table(["Class", "Base size", "Page and section spacing"], [
                ["<code>tier-product</code>", "Unchanged", "× 1"],
                ["<code>tier-content</code>", "+ 2px", "× 1.5"],
                ["<code>tier-brand</code>", "+ 4px", "× 2"],
            ])),
        radius_section(),
        lengths_section(),
        section("breakpoints", "Breakpoints", table(["Prefix", "Min width", "In these templates"], [
                ["<code>sm:</code>", "640px", "Previous and next links sit side by side"],
                ["<code>md:</code>", "768px", "Block labels take three columns"],
                ["<code>lg:</code>", "1024px", "The header shows section links"],
                ["<code>xl:</code>", "1280px", "The header and Docs use wider side margins"],
                ["<code>2xl:</code>", "1536px", "Not used"],
            ], ["left", "right", "left"])),
    ].join("\n        ");
  return doc_page("reference.html", "Page grid and shell", art);
}

// ---------------------------------------------------------------- releases, read from CHANGELOG.md
for (let _w of WIDGETS) {
  _w["html"] = _widget_html(_w);
}

// Escape, then turn `code` into <code> and **bold** into <strong>. An asterisk in code (`p-*`) is never a bold's end, and a
// backtick with no pair is a character: the three alternatives never match the same text, so a bold that never closes is quick to fail.
export function inline_md(text) {
  const inline = (s) => s.replace(/`([^`]+)`|\*\*((?:`[^`]+`|[^*`]|`(?![^`]*`))+)\*\*/g, (_, code, bold) => code ? `<code>${code}</code>` : `<strong>${inline(bold)}</strong>`);
  return inline(escapeText(text));
}

// The releases a changelog's text holds, newest first (Unreleased skipped), each [version, date, latest, intro paragraphs, [heading, entries] groups]. An
// entry is [name, text, nested bullets]; an indented line goes on with the bullet above it.
export function read_releases(source = readFileSync(join(ROOT, "CHANGELOG.md"), "utf8")) {
  let m, name, text;
  let [releases, cur, item] = [[], null, null];
  for (const line of splitlines(source)) {
    m = line.match(/^## (\d+\.\d+\.\d+) \((\d{4}-\d{2}-\d{2})\)/);
    if (m) {
      cur = [m[1], m[2], false, [], [[null, []]]];
      releases.push(cur);
      item = null;
      continue;
    }
    if (line.startsWith("## ")) {
      cur = null;
      continue;
    }
    if ((cur == null || !line.trim())) {
      continue;
    }
    if (line.startsWith("### ")) {
      cur[4].push([line.slice(4).trim(), []]);
      item = null;
    } else if (line.startsWith("- ")) {
      item = [line.slice(2).trim()];
      cur[4].at(-1)[1].push(item);
    } else if (item && /^\s+- /.test(line)) {
      item.push(line.trim().slice(2).trim());
    } else if (item && /^\s/.test(line)) {
      item.push(`${item.pop()} ${line.trim()}`);
    } else {
      item = null;
      cur[3].push(inline_md(line.trim()));
    }
  }
  for (const r of releases) {
    for (const g of r[4]) {
      g[1] = g[1].map(([first, ...nested]) => {
        m = first.match(/^\*\*((?:`[^`]+`|[^*`]|`(?![^`]*`))+?):?\*\*:?\s*(.*)$/);
        [name, text] = (m ? [m[1], m[2]] : [null, first]);
        if ((name && text && isLower(text[0]))) {
          text = text[0].toUpperCase() + text.slice(1);
        }
        return [name && inline_md(name), inline_md(text), nested.map((t) => inline_md(t))];
      });
    }
  }
  for (let r of releases) {
    r[4] = r[4].filter((g) => g[1].length);
  }
  if (releases.length) {
    releases[0][2] = true;
  }
  return releases.map((r) => [...r]);
}

export const RELEASES = read_releases();
export const VERSION = (RELEASES.length ? RELEASES[0][0] : "0.0.0");

export function changelog(history = RELEASES) {
  let badge, body, lis, label;
  const releaseId = version => "v" + version.replaceAll(".", "-");
  const versions = new Map();
  const breaking = [];
  const blocks = [];
  for (const [v, date, latest, intro, groups] of history) {
    const id = releaseId(v);
    const major = v.split(".")[0];
    if (!versions.has(major)) versions.set(major, []);
    versions.get(major).push(`<a class="py-1 fg-accent-1-11 hover:fg-neutral-12 transition-colors" href="#${id}">${v}</a>`);
    let change = 0;
    badge = (latest ? `
 <span class="inline-flex items-center w-fit h-6 px-2 rounded-full border border-transparent bg-accent-1-9 fg-accent-1-contrast text-sm font-semibold"><span>Latest</span></span>` : "");
    body = intro.map((t) => p(t));
    for (const [g, entries] of groups) {
      if (g) {
        body.push(subhead(g));
      }
      lis = [];
      for (const [name, text, nested] of entries) {
        // Early releases also marked changes in parentheses or in the body of a bullet.
        let anchor = "";
        if ([name, text, ...nested].some(line => /(?:^|[.(]\s*)breaking\b/i.test(line))) {
          const target = id + "-change-" + ++change;
          anchor = ` id="${target}"`;
          // The jump link owns the label. Keep any original link in the release entry.
          const topic = (name || text.split(" (breaking)")[0]).replace(/<\/?a\b[^>]*>/gi, "");
          breaking.push(`<li class="break-words"><a href="#${target}"><span class="font-mono">${v}</span> · ${topic}</a></li>`);
        }
        const more = nested.length ? `<ul class="flex flex-col gap-1 ps-6 list-disc text-base">${nested.map((t) => `<li class="break-words">${t}</li>`).join("")}</ul>` : "";
        if (name) {
          lis.push(`                <li${anchor} class="flex flex-col gap-1 max-w-text"><span class="text-sm font-semibold fg-neutral-11">${name}</span><p class="text-base break-words">${text}</p>${more}</li>`);
        } else {
          lis.push(`                <li${anchor} class="${more ? "flex flex-col gap-1 " : ""}max-w-text"><p class="text-base break-words">${text}</p>${more}</li>`);
        }
      }
      body.push(`<ul role="list" class="flex flex-col gap-4">
` + lis.join("\n") + "\n              </ul>");
    }
    label = `<h2 class="text-base font-semibold">${v}</h2>
              <time datetime="${date}" class="text-sm fg-neutral-11">${date}</time>${badge}`;
    blocks.push(block(id, label, ...body));
  }
  const releases = [...versions].map(([major, links]) => `<div class="space-y-1">
          ${subhead("Version " + major + ".x")}
          <div class="flex flex-wrap gap-x-4 gap-y-1 text-sm font-mono">${links.join("")}</div>
        </div>`);
  const art = [
    readingHead("Changelog", "Release notes", "Find your current version and read the entries above it to see what changed. Check for changes to the packages you use before updating.",
      [[releaseId(VERSION), "Latest · " + VERSION], ["versions", "All versions"], ["breaking", "Breaking changes"], ["pin", "Pin a release"]]),
    section("versions", "All versions", ...releases),
    section("breaking", "Breaking changes",
      p('Since 1.0, stable packages keep public names across minor releases. Appearance can change. The <a href="packages.html#packages">experimental packages</a> can also introduce breaking changes in a minor release.'),
      `<details class="group">
          <summary class="flex items-center gap-0.5 h-8 px-0 rounded-xs border-0 bg-transparent cursor-pointer hover:fg-accent-1-11"><i aria-hidden="true" class="icon ph ph-caret-down p-0.5 transition group-open:rotate-180"></i>${breaking.length} entries marked “breaking”</summary>
          <ul role="list" class="flex flex-col gap-2 pt-3 max-w-text">${breaking.join("")}</ul>
        </details>`),
    section("pin", "Pin a release",
      p("Use the same exact version in every Nowind link. This stylesheet stays on __VERSION__ until you change the version number."),
      code("index.html", "HTML", coreLink),
      p('Add <a href="docs-home.html#start">optional fonts</a> or <a href="packages.html#install">pin the npm package</a>.')),
    ...blocks,
  ].join("\n        ");
  return doc_page("changelog.html", "Changelog", art);
}

// Each topic links to its own sections. The site menu still moves between pages.
function readingHead(kicker, title, intro, sections, parent = null, actions = null) {
  const trail = parent ? `<a class="fg-neutral-11 hover:fg-accent-1-11 no-underline" href="${parent[0]}">${parent[1]}</a> / ${kicker}` : kicker;
  const links = sections.map(([id, label]) => `<a href="#${id}" class="inline-flex items-center py-2 fg-neutral-11 hover:fg-accent-1-11 no-underline transition-colors">${label}</a>`);
  return `<header class="col-span-12 flex flex-col gap-2 pt-8 pb-5">
          <span class="text-xs font-mono font-medium uppercase tracking-widest fg-neutral-11">${trail}</span>
          <h1 class="text-4xl font-extrabold font-display tracking-tight text-balance break-words">${title}</h1>
          <p class="text-lg fg-neutral-11 max-w-text break-words">${intro}</p>
          ${actions ?? `<nav aria-label="On this page" class="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-mono">
            <span class="inline-flex items-center gap-1"><i aria-hidden="true" class="icon ph ph-arrow-down fg-accent-1-11"></i>On this page</span>
            ${links.slice(0, 8).join("\n            ")}
            ${links.length > 8 ? `<details class="group w-full">
              <summary class="inline-flex items-center gap-0.5 h-8 px-0 rounded-xs border-0 bg-transparent cursor-pointer hover:fg-accent-1-11"><i aria-hidden="true" class="icon ph ph-caret-down p-0.5 transition group-open:rotate-180"></i>${links.length - 8} more</summary>
              <div class="flex flex-wrap gap-x-5 gap-y-2">${links.slice(8).join("\n")}</div>
            </details>` : ""}
          </nav>`}
        </header>`;
}

function optionalLink(label, file, link) {
  return `<details class="group">
            <summary class="flex items-center gap-0.5 h-8 px-0 rounded-xs border-0 bg-transparent w-fit text-sm font-mono fg-neutral-11 hover:fg-accent-1-11 cursor-pointer"><i aria-hidden="true" class="icon ph ph-caret-down p-0.5 transition group-open:rotate-180"></i>${label}</summary>
            <div class="pt-2 flex flex-col gap-2">${file === "head.html" ? '<p class="text-base">Add these styles to the <code>&lt;head&gt;</code> once. Paste the example into the body. <a href="docs-home.html#start">Get started</a></p>' : ""}${code(file, "HTML", link)}</div>
          </details>`;
}

function comparison(filename, items, { frame = false } = {}) {
  const cells = items.map(([label, markup], i) => `<div class="flex flex-col items-center gap-3 py-6 min-w-0 bg-neutral-1${i ? " border-s border-neutral-3" : ""}">
              <span class="font-mono text-sm fg-neutral-11">${label}</span>
              ${markup}
            </div>`);
  return [`<div${frame ? " data-example" : ""} class="grid grid-cols-2 rounded-md overflow-hidden">${cells.join("")}</div>`,
          guideCode(filename, "HTML", items.map(([, markup]) => markup).join("\n"))];
}

function featurePage({ slug, title, description, sections }) {
  const links = sections.map(({ id, title }) => [id, title]);
  const parts = sections.map(({ id, title, blocks }) => section(id, title, ...blocks.map(block =>
    typeof block === "string" ? p(block) : block.html ? block.html : guideCode(block.file, block.lang, block.source))));
  return doc_page(slug + ".html", title, [
    readingHead("Guides", title, description, links, ["docs-home.html", "Docs"]),
    ...parts,
  ].join("\n"));
}

export function docs_home() {
  const cards = entries => `<div class="grid grid-cols-1 md:grid-cols-2 gap-3">${entries.map(entry => directoryCard(...entry)).join("\n")}</div>`;
  const features = docsGroups.flatMap(([title, slugs]) => {
    const group = slugs.map(slug => guideBySlug.get(slug)).filter(Boolean);
    return group.length ? [subhead(title), cards(group.map(({ slug, title, icon, description }) =>
      [slug + ".html", icon, title, description]))] : [];
  });
  const examples = [
    ["components-index.html", "ph-squares-four", "Components", "Copy a single control such as a password field."],
    ["patterns-index.html", "ph-stack", "Patterns", "Combine controls for one task, such as signing in."],
    ["blocks-index.html", "ph-layout", "Blocks", "Build a page section or a workspace with navigation."],
    ["widgets-index.html", "ph-squares-four", "Widgets", "Compare three sizes of a forecast, schedule or metric card."],
  ];
  const layout = [
    ["guide.html", "ph-book-open", "Page layout", "Build a page with sections that stack on a phone."],
    ["reference.html", "ph-grid-four", "Grid and shell", "Set column spans and the widths of page regions."],
    ["type-space.html", "ph-text-t", "Type and space", "Match the text size to the spacing around it."],
    ["control-layouts.html", "ph-layout", "Control layouts", "Align buttons, icons and fields in a row."],
    ["colour.html", "ph-swatches", "Color", "Pick a fill and the text color that goes with it."],
    ["materials.html", "ph-stack", "Materials", "Compare solid and translucent surfaces."],
  ];
  const reference = [
    ["classes.html", "ph-list-bullets", "Utilities", "Look up a class such as <code>p-4</code> and see its CSS."],
    ["roles.html", "ph-text-t", "Role classes", "Find classes such as <code>p-surface</code> that name a role."],
    ["states.html", "ph-cursor-click", "States and variants", "Change styles on hover, selection or a wider screen."],
    ["resets.html", "ph-magic-wand", "Resets and defaults", "See how plain HTML looks before you add classes."],
    ["recipes.html", "ph-stack", "Recipes", "Replace repeated groups of utilities with a class such as <code>btn</code>."],
    ["index.html", "ph-book-open", "Docs templates", "Reuse the layout of a guide or reference page."],
  ];
  const counts = JSON.parse(readFileSync(join(ROOT, "packages/core/generated/nowind.manifest.json"), "utf8"))["counts"];
  const roles = JSON.parse(readFileSync(join(ROOT, "packages/core/src", "theme", "theme.type-roles.manifest.json"), "utf8"))["roles"];
  const palettes = JSON.parse(readFileSync(join(ROOT, "packages/core/src", "theme", "theme.colors.manifest.json"), "utf8"))["palettes"];
  const figures = [[`${thousands(counts["classes"])}`, "utility classes"], [`${thousands(counts["hover"])}`, "hover variants"],
               [`${thousands(counts["state"])}`, "state variants"], [`${thousands(counts["group"])}`, "group variants"],
               [`${thousands(counts["responsive"])}`, "breakpoint variants"], [thousands(counts.container), "container variants"], [String(roles.length), "type roles"], [String(Object.keys(palettes).length), "color palettes"]];
  const figs = figures.map(([n, l]) => `            <div class="flex items-baseline justify-between gap-3 py-3 border-b border-neutral-5">
              <dt class="text-base fg-neutral-11">${l}</dt><dd class="text-xl font-bold font-display tracking-tight tabular-nums">${n}</dd>
            </div>`).join("\n");
  const art = [
        readingHead("Nowind · __VERSION__", "Documentation", "Add Nowind to an HTML page with one stylesheet. Try a button, copy a complete example or look up a class. No build step required.",
          [["start", "Get started"], ["sections", "Examples and reference"], ["guides", "Guides"], ["inside", "What’s included"]]),
        section("start", "Get started",
          p('Paste this link into the <code>&lt;head&gt;</code> of your page. For an app that bundles CSS, <a href="packages.html#install">install Nowind with npm</a>.'),
          code("index.html", "HTML", coreLink),
          optionalLink("Optional fonts", "fonts.html", `<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/nowind-ui@__VERSION__/dist/nowind.fonts.css">`),
          p('Paste this <a href="c-button.html">button</a> into the body. Reload the page and hover over Save to see the fill change. Your app handles saving.'),
          ...live("button.html", COLOR_BUTTONS[0][1]),
          p('For generated HTML, give your <a href="agents.html">coding agent</a> <a href="../../packages/nowind-ui/agents.json">agents.json</a>. It links to classes, tokens and examples.')),
        section("sections", "Examples and reference",
          subhead("Copy an example"), cards(examples),
          subhead("Lay out a page"), cards(layout),
          subhead("Look up a class or default"), cards(reference)),
        section("guides", "Guides", ...features),
        section("inside", "What’s included", `<dl class="flex flex-col max-w-text">
${figs}
          </dl>`, `<p class="text-sm fg-neutral-11">Counts come from the manifests used to build this site. Check the <a href="changelog.html">release notes</a> before updating.</p>`),
    ].join("\n        ");
  return doc_page("docs-home.html", "Overview", art);
}

export function index() {
  const frame_diagram = `<div class="rounded-md overflow-hidden border border-neutral-5" role="img" aria-label="One header above two sections. On wider screens each label takes three columns and its content takes nine.">
            <div class="flex flex-wrap justify-between gap-2 px-4 py-3 text-sm font-semibold"><span>NOWIND</span><span>Menu · Search · Display settings · GitHub</span></div>
            ${["Setup", "Example"].map((label, i) => `<div class="grid grid-cols-12 border-t border-neutral-5">
              <div class="col-span-12 md:col-span-3 p-4 text-sm font-semibold bg-neutral-a2">${label}</div>
              <div class="col-span-12 md:col-span-9 p-4 text-sm fg-neutral-11">${i ? "Preview and source code" : "Stylesheets to load"}</div>
            </div>`).join("")}
          </div>`;
  const type_rows = [
    ["Page title", "text-4xl font-extrabold font-display tracking-tight"],
    ["Section heading", "text-xl font-bold font-display tracking-tight"],
    ["Paragraph", "text-base"],
    ["Supporting text", "text-sm fg-neutral-11"],
  ];
  const parts = [
        ["Header", "A sticky wrapper with <code>top-0 z-30</code> keeps navigation in view."],
        ["Menu", "A link opens the site map, a page with every page of the site."],
        ["Search", "A <code>size-8</code> icon button opens the search dialog."],
        ["Main grid", "Wrap the main content in <code>px-6 lg:px-10 xl:px-12</code>. Center the page with <code>tier-product mx-auto max-w-7xl</code> and use <code>grid grid-cols-12 gap-x-3</code> inside."],
        ["Page heading", "Put a <code>max-w-text</code> introduction under the title. Use <code>flex flex-wrap</code> so section links wrap on narrow screens."],
        ["Section", "Start with <code>col-span-12 grid grid-cols-12 gap-x-3 gap-y-2 pt-4 pb-12 border-t border-neutral-5</code>. Give the heading <code>col-span-12 md:col-span-3</code> and the content <code>col-span-12 md:col-span-9 min-w-0</code>."],
        ["Callout", "Use <code>border-s-4 border-info-7 bg-info-3</code> for a note beside the instructions."],
        ["Code block", "Frame the figure with <code>rounded-sm border border-neutral-3 bg-neutral-2</code>. Keep long lines inside the frame with <code>px-4 py-3 overflow-x-auto whitespace-pre text-sm font-mono tabular-nums</code> on the preformatted text."],
        ["Table", "Wrap the table in <code>rounded-md border border-neutral-5 overflow-x-auto</code>. Use <code>px-4 py-3</code> inside, with <code>ps-5</code> on the first cell and <code>pe-5</code> on the last in place of the matching padding."],
        ["Previous and next", "Stack the links below 640px with <code>grid grid-cols-1 sm:grid-cols-2 gap-3</code>."],
        ["Footer", "Separate the footer from the page with <code>border-t border-neutral-5</code>. Set the version and links in <code>text-sm fg-neutral-11</code>."],
    ];
  const tpls = [
        ["docs-home.html", "Overview", "Give new readers one thing to try, then group links by task."],
        ["guide.html", "Guide", "Walk through a page from the first stylesheet to the finished layout."],
        ["reference.html", "Reference", "Help readers compare values and find the class that sets each one."],
        ["c-button.html", "Component", "Let readers try a control and copy the HTML for the option they choose."],
        ["changelog.html", "Release notes", "Give every version a link so readers can check what changed since their last update."],
    ];
  const tpl_list = tpls.map(([h, t, d]) => `            <li><a href="${h}" class="group flex items-center justify-between gap-3 py-4 border-b border-neutral-5 no-underline fg-neutral-12 hover:fg-accent-1-11 transition-colors"><span class="flex flex-col gap-1"><span class="text-base font-semibold">${t}</span><span class="text-base fg-neutral-11 group-hover:fg-neutral-12 transition-colors">${d}</span></span><i class="icon ph ph-arrow-right fg-neutral-11 group-hover:fg-neutral-12 transition-colors"></i></a></li>`).join("\n");
  const art = [
        readingHead("Docs", "Documentation templates", "Choose a page by what your readers need to do. Copy a section and resize it to see how the heading and text fit together.",
          [["templates","Templates"], ["purpose","Plan the page"], ["frame","Page frame"], ["grid","Grid"], ["type","Type"], ["colour","Color"], ["parts","Classes"], ["limits","Limits"]]),
        section("templates", "Choose a template", `<ul role="list" class="flex flex-col border-t border-neutral-5">
${tpl_list}
          </ul>`),
        section("purpose", "Plan the page",
          p('Name the task in the page title. Give each step a heading and a unique ID. Link to those IDs under the introduction so readers can jump to a step.'),
          p('For a button guide, link to <a href="c-button.html#example">the working example</a> first. For a reference, lead with <a href="classes.html">the class list</a>.')),
        section("frame", "Page frame", frame_diagram,
          p('Keep site navigation in the header. For a complete HTML file with a sticky header and a main region, copy the <a href="guide.html#frame">page frame</a>.')),
        section("grid", "Copy a section",
          p('Load the <a href="docs-home.html#start">core stylesheet</a> and paste the section inside your main region. At 768px and above, the heading takes three columns and the content takes nine. On narrower screens the heading moves above the text.'),
          ...live("section.html", GUIDE_SECTION)),
        section("type", "Type scale", p('These are the utility classes on this page. See <a href="type-space.html">Type and space</a> for the full scale.'),
          table(["Sample", "Use", "Classes"], type_rows.map(([use, classes]) =>
            [`<span class="${classes}">Aa</span>`, use, `<code>${classes}</code>`]))),
        section("colour", "Color and form", p('Use the accent for links and focus. Separate sections with a thin rule. See <a href="colour.html">Color</a> for the palette and role names.')),
        section("parts", "Classes by page element", table(["Part", "How to build it"], parts)),
        section("limits", "Known limits", ul([
                "Long examples scroll inside their code frames. Copy includes the full snippet.",
                "Serve these pages over HTTP so Search can load its index.",
            ])),
    ].join("\n        ");
  return doc_page("index.html", "About these templates", art);
}

// ---------------------------------------------------------------- class list

export function class_id(name) {
  // Keep the original decimal targets and every unambiguous link. Only fifths
  // collided with a decimal when both the slash and dot became underscores.
  if (/^w-[1-4]\/5$/.test(name)) return "class-" + name.replace("/", "-of-");
  return "class-" + name.replace(/[^a-z0-9-]/g, "_");
}

export const CLASS_NOTES = {};

// Categories from packages/core/generated/classes.md, the generated list: (title, [(class, declarations)]).
export function read_classes() {
  let m;
  let [cats, cur] = [[], null];
  for (const line of splitlines(readFileSync(join(ROOT, "packages/core/generated/classes.md"), "utf8"))) {
    if (line.startsWith("## ")) {
      cur = [line.slice(3).trim(), []];
      cats.push(cur);
    } else if ((cur && line.startsWith("| `."))) {
      m = line.trim().match(/^(?:\| `\.([^`]+)` \| `(.*?)`(?: — (.*))? \|$)/);
      if (m) {
        cur[1].push([m[1], m[2]]);
        if (m[3]) {
          CLASS_NOTES[m[1]] = m[3];
        }
      }
    }
  }
  return cats;
}

export const PREVIEW = {
    "Text color": (k) => `<span class="${k} text-lg font-semibold">Aa</span>`,
    "Border color": (k) => `<span class="block size-8 p-0 rounded-xs border-2 bg-neutral-1 ${k}"></span>`,
    "Borders, radius, shadow": (k) => `<span class="block size-8 p-0 bg-neutral-2 border border-neutral-6 ${k}"></span>`,
};

// Keep large shell dimensions at their real size in a scrollable sample.
function _length_preview(k) {
  if (k.match(/^(max-)?w-/)) {
    return `<span class="block overflow-x-auto"><span class="block h-2 rounded-xs bg-neutral-12 ${k}"></span></span>`;
  }
  if (k.startsWith("top-")) {
    return `<span class="relative block h-24"><span class="absolute start-0 ${k} size-2 p-0 rounded-xs bg-neutral-12"></span></span>`;
  }
  return `<span class="block max-h-24 overflow-y-auto"><span class="block w-2 rounded-xs bg-neutral-12 ${k}"></span></span>`;
}

function _space_preview(k) {
  if (k.startsWith("gap")) {
    return `<span class="flex ${k}"><span class="block size-4 p-0 rounded-xs bg-neutral-12"></span><span class="block size-4 p-0 rounded-xs bg-neutral-12"></span></span>`;
  }
  if (k.match(/^(?:(p|px|py|pt|pb)-)/)) {
    return `<span class="inline-block rounded-xs bg-accent-1-4 ${k}"><span class="block size-4 p-0 rounded-xs bg-neutral-12"></span></span>`;
  }
  return _length_preview(k);
}

// The role page draws every role class it can show in a box, so the review renders each one (a role a page never
// drew would drift unseen): lengths as bars, motion on a swatch that moves on hover.
export const ROLE_PREVIEW = {
    "Type": (k) => `<span class="${k} truncate">Aa</span>`,
    "Typography": (k) => `<span class="${k} text-lg">Aa</span>`,
    "Levels and tiers": _space_preview,
    "Spacing": _space_preview,
    "Page grid and shell": _space_preview,
    "Controls and icons": (k) => `<input type="checkbox" checked aria-label="${k}" class="${k}">`,
    "Motion, anchors and select": (k) => `<span class="block size-4 p-0 rounded-xs bg-neutral-12 transition hover:bg-neutral-11 ${k}"></span>`,
};

const FILTER_STYLES = '<link rel="stylesheet" href="../shared/filters.css">\n';
export const CLASS_FILTER = '<script src="../shared/class-filter.js" defer></script>\n';

export const PACK_FIX = {
    "roles": "write the utilities it stands for (a palette step, a numeric space step, a text size and weight). For your own pages, check the class’s pack with nowind find.",
    "recipes": "write the utility stack the recipe stands for (nowind-ui/manifests/nowind.recipes.manifest.json lists it).",
};
let _PACKS = null;

// Every base class each opt-in pack ships, from packages/core/generated/nowind.manifest.json's packs (decided by name in tooling/build/utilities.mjs),
// and each recipe from packages/core/generated/nowind.recipes.manifest.json: {pack: set(classes)}.
export function pack_classes() {
  let m, rec;
  // global _PACKS
  if (_PACKS == null) {
    m = JSON.parse(readFileSync(join(ROOT, "packages/core/generated/nowind.manifest.json"), "utf8"))["packs"];
    rec = JSON.parse(readFileSync(join(ROOT, "packages/core/generated/nowind.recipes.manifest.json"), "utf8"));
    _PACKS = {"roles": new Set(m["roles"]), "recipes": new Set(rec["classes"].map((r) => r["class"]))};
  }
  return _PACKS;
}

// Which file ships class k: core (dist/nowind.min.css) or the opt-in roles pack.
export function pack_of(k) {
  return pack_classes()["roles"].has(k) ? "roles" : "core";
}

export const SCOPES = /(tier-|material-|relief-).+|text-chrome|caret|scope|light|dark|prose/;

// Role classes name a role (p-surface, fg-weak, text-heading-md); regular ones a scale step or a property value (p-6,
// border-warning-7). The rule lives once, in isRoleClass in tooling/build/utilities.mjs: a role class ships in the roles pack,
// or is a scope (tier-*, material-*, relief-*, text-chrome, caret, scope, light, dark, prose), which stays in the core.
export function is_role(cat, k) {
  return (pack_classes()["roles"].has(k) || k.match(anchored(SCOPES, "full")) != null);
}

export const CLASS_PAGES = {
    false: ["classes.html", "Classes", "Reference",
            "Find a utility by name or CSS declaration. Try <code>p-6</code> for padding or <code>display: flex</code> for layout.",
            ["roles.html", "Role classes"]],
    true: ["roles.html", "Role classes", "Reference",
           "Choose a class by purpose. A role can ship in core. For classes marked “roles pack”, link that stylesheet after core.",
           ["classes.html", "Regular classes"]],
};

export function class_page_of(k) {
  for (const [cat, rows] of read_classes()) {
    if (rows.map(([c, _]) => c === k).some(Boolean)) {
      return CLASS_PAGES[is_role(cat, k)][0];
    }
  }
  return "classes.html";
}

// Reserve the first 14 steps for the swatch and its two gaps. The first two
// children remain the searchable name and declaration, even at phone widths.
function backgroundRows(rows) {
  const items = rows.map(([k, decl], index) => {
    const pack = pack_of(k);
    const label = pack === "core" ? "" : ` <span class="inline-block font-sans fg-neutral-11">· ${pack} pack</span>`;
    // A midtone rim separates solid fills in both modes. Show alpha on the page.
    const backing = /-a\d+$/.test(k) || k === "bg-transparent" || k === "bg-scrim" ? "" : " bg-neutral-6";
    const value = E(decl).replace(/^background-color: (.+)$/, 'background-color: <span class="inline-block max-w-full">$1</span>');
    return `            <li id="${class_id(k)}" data-row data-pack="${pack}" class="relative scroll-mt-24 grid grid-cols-12 items-center gap-x-3 min-h-12 ps-14 pe-3 py-2${index ? " border-t border-neutral-5" : ""}">
              <code class="col-span-12 @xl:col-span-5 whitespace-normal wrap-anywhere text-sm font-mono tabular-nums fg-neutral-12">.${E(k)}${label}</code>
              <span class="col-span-12 @xl:col-span-7 wrap-anywhere text-sm font-mono tabular-nums fg-neutral-11">${value}</span>
              <span aria-hidden="true" class="absolute start-3 top-0 bottom-0 my-auto size-8 rounded-xs border border-neutral-6 overflow-hidden${backing}"><span class="block w-full h-full ${k}"></span></span>
            </li>`;
  });
  return `<ul role="list" class="@container rounded-xs border border-neutral-5 overflow-hidden">
${items.join("\n")}
          </ul>`;
}

export function classes_page(role = false) {
  let sid, prev, span, heads, head_row, rows_html, pk, tag, cells, note;
  const [fname, title_, kicker_name, what, [other, other_title]] = CLASS_PAGES[role];
  let cats = read_classes().map(([t, rows]) => [t, rows.filter((r) => is_role(t, r[0]) === role)]);
  cats = cats.filter(([t, rows]) => rows.length);
  const total = cats.map(([_, rows]) => rows.length).reduce((a, b) => a + b, 0);
  const [sections, toc_items] = [[], []];
  for (const [title, rows] of cats) {
    sid = strip(title.toLowerCase().replace(/[^a-z0-9]+/g, "-"), "-");
    toc_items.push([sid, title]);
    const heading = `<h2 class="text-base font-semibold">${title}</h2><span data-group-count class="text-sm fg-neutral-11">${rows.length} classes</span>`;
    if (title === "Background color") {
      sections.push(block(sid, heading, backgroundRows(rows), { attrs: " data-classes" }));
      continue;
    }
    prev = ((role ? ROLE_PREVIEW[title] : null) || PREVIEW[title]);
    span = (prev ? ["md:col-span-4", "md:col-span-6", "md:col-span-2"] : ["md:col-span-4", "md:col-span-8", ""]);
    heads = [...["Class", "Declarations"], ...(prev ? ["Preview"] : [])];
    head_row = heads.map((h, i) => [i, [h, span[i]]]).map(([i, [h, sp]]) => `<span class="${(i === 0 ? "col-span-12" : "hidden md:block")} ${sp} text-sm font-semibold fg-neutral-11">${h}</span>`).join("");
    rows_html = [];
    for (const [k, decl] of rows) {
      pk = pack_of(k);
      tag = (pk !== "core" ? ` <span class="font-sans fg-neutral-11">· ${pk} pack</span>` : "");
      cells = [`<code class="col-span-12 ${span[0]} break-all text-sm font-mono tabular-nums fg-neutral-12">.${E(k)}${tag}</code>`,
                     `<span class="col-span-12 ${span[1]} break-words text-sm font-mono tabular-nums fg-neutral-11">${E(decl)}</span>`];
      if (k in CLASS_NOTES) {
        note = E(CLASS_NOTES[k]).replaceAll("site/docs/c-select.html", `<a href="c-select.html">Select</a>`);
        cells.push(`<span class="col-span-12 md:col-start-5 ${span[1]} text-sm fg-neutral-11">${note}</span>`);
      }
      if (prev) {
        cells.push(`<span class="col-span-12 ${span[2]}">${prev(k)}</span>`);
      }
      rows_html.push(`            <li id="${class_id(k)}" data-row data-pack="${pk}" class="scroll-mt-24 grid grid-cols-12 gap-x-3 gap-y-1 px-4 py-3 border-t border-neutral-5">${cells.join("")}</li>`);
    }
    sections.push(block(sid, heading, `<ul role="list" class="rounded-md border border-neutral-5 overflow-hidden">
            <li aria-hidden="true" class="grid grid-cols-12 gap-x-3 px-4 py-3 bg-neutral-2">${head_row}</li>
${rows_html.join("\n")}
          </ul>`, { attrs: " data-classes" }));
  }
  const head = readingHead(kicker_name, title_, what, [["filter", "Filter"], ["groups", "Class groups"]]);
  const picks = role ? [["scope", "Local sizing"], ["p-surface", "Card padding"], ["text-heading-md", "Heading"]]
    : [["gap-2", "Space between items"], ["w-1/5", "One fifth"], ["bg-accent-1-9", "Brand fill"]];
  const available = cats.flatMap(([, rows]) => rows.map(([k]) => k));
  const coreCount = available.filter(k => pack_of(k) === "core").length;
  const choices = [["", "All", total], ["core", "Core", coreCount], ["roles", "Roles pack", total - coreCount]];
  const packButtons = choices.map(([pack, label, n]) =>
    `<button type="button" data-filter-pack="${pack}" aria-pressed="${!pack}" class="inline-flex items-center justify-center h-8 px-cap rounded-sm border border-transparent text-base font-medium state pressed:bg-neutral-12 pressed:fg-neutral-1"><span>${label} ${n}</span></button>`).join("");
  const search = `<div id="filter" class="col-span-12 flex flex-col gap-3 pb-5">
          <div class="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
            ${picks.map(([k, label]) => `<a href="#${class_id(k)}">${label} · <code>${k}</code></a>`).join("\n            ")}
          </div>
          ${role ? optionalLink("Link the roles pack", "roles.html", packLink("roles")) : ""}
          <div id="class-tools" hidden>
            <div class="flex flex-col gap-3">
              ${role ? `<div role="group" aria-label="Stylesheet" class="flex flex-wrap gap-3">${packButtons}</div>` : ""}
              <div class="flex flex-wrap items-center gap-3">
                <input id="class-filter" aria-describedby="class-help" type="search" placeholder="Class or declaration" aria-label="Filter classes" class="grow min-w-0 h-8 px-cap rounded-sm border border-transparent hover:border-neutral-7 focus-within:border-accent-1-8 bg-neutral-a2 text-base transition-colors">
                <button type="button" hidden id="clear-filter" class="h-8 px-cap border border-transparent rounded-sm bg-neutral-3 state text-base font-medium">Clear</button>
                <span id="class-count" data-all="${total} classes" aria-live="polite" class="text-sm fg-neutral-11 whitespace-nowrap">${total} classes</span>
              </div>
              <p id="class-help" class="text-sm fg-neutral-11">Search with or without the leading dot. A dot by itself finds periods in names and CSS values.</p>
              <a id="class-match" hidden class="text-sm wrap-anywhere"></a>
              <p id="no-matches" hidden class="text-base">Try a shorter name or clear the filter to browse all groups.</p>
            </div>
          </div>
          <p class="text-sm fg-neutral-11">Looking for another class? <a id="other-classes" href="${other}#filter">Search ${other_title.toLowerCase()}</a> or <a href="recipes.html">browse recipes</a>.</p>
        </div>`;
  const cards = toc_items.map(([sid, title], i) => `            <a href="#${sid}" class="flex items-baseline justify-between gap-3 px-3 py-2 rounded-md bg-neutral-2 state no-underline fg-neutral-12 transition-colors">
              <span class="text-base font-semibold">${title}</span><span class="text-sm fg-neutral-11 whitespace-nowrap">${cats[i][1].length}</span>
            </a>`).join("\n");
  const groups = section("groups", "Class groups", `<nav aria-label="Class groups" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
${cards}
          </nav>`);
  const art = [head, search, groups, ...sections].join("\n        ");
  const packs = (role ? `<link rel="stylesheet" href="../../packages/core/generated/roles.css">
` : "");
  return doc_page(fname, title_, art, { packs, head_extra: FILTER_STYLES }).replace("</body>", () => CLASS_FILTER + "</body>");
}

// ---------------------------------------------------------------- system pages, read from the manifests
function _m(name) {
  return JSON.parse(readFileSync(join(ROOT, name), "utf8"));
}

function _plain(t) {
  return E(t);
}

export function colour_page() {
  let sw, label, light, neutral, accent;
  const cm = _m("packages/core/src/theme/theme.colors.manifest.json");
  const registry = _m("packages/core/generated/tokens.registry.json").tokens;
  const nm = _m("packages/core/generated/nowind.manifest.json");
  const ramps = [];
  for (const [name, pal] of Object.entries(cm["palettes"])) {
    sw = range(1, 13).map((n) => `<span class="block aspect-square ${(n === 9 ? "rounded-full" : "rounded-sm")} bg-${name}-${n}" title="--${name}-${n}"></span>`).join("");
    label = registry.find((t) => t.token === `--${name}-contrast`);
    light = [label.value, label.dark ?? label.value].map((hex) => (parseInt(hex.slice(1, 3), 16) > 127 ? "light" : "dark"));
    ramps.push(`<div class="flex flex-col gap-1">
            <div class="flex flex-wrap items-baseline justify-between gap-3"><span class="text-base font-semibold"><code>${name}</code> · ${E(pal["family"])}</span><span class="text-sm fg-neutral-11">${E(pal["use"])}</span></div>
            <div class="grid grid-cols-12 gap-1 p-inset rounded-md border border-transparent bg-neutral-0" aria-hidden="true" data-swatches>${sw}</div>
            <span class="flex flex-wrap items-baseline gap-x-2 text-sm fg-neutral-11"><span>Text on step 9: ${light[0] === light[1] ? `${light[0]} in both modes` : light.join(", then ")}</span> <code class="wrap-anywhere">fg-${name}-contrast</code></span>
          </div>`);
  }
  const rows = [];
  for (const g of cm["roles"]) {
    for (const t of g["tokens"]) {
      [neutral, accent] = [(t["neutral"] ?? ""), (t["accent"] ?? "")];
      rows.push([`<code>${E(neutral)}</code>`, `<code>${E(accent)}</code>`, String((t["step"] ?? "")), E((t["use"] ?? ""))]);
    }
  }
  const art = [
        readingHead("Docs", "Color", "Pick a palette step for a specific shade. Use a role when the color should follow a purpose, like a link or an error message.",
          [["solid", "Button colors"], ["accent", "Change the accent"], ["palettes", "Palettes"], ["roles", "Roles"], ["classes", "Classes"], ["modes", "Light and dark"]]),
        section("solid", "Button colors",
          p('A primary button uses a neutral fill. For a button in your brand color, pair the accent fill with its matching text color.'),
          ...comparison("solid.html", COLOR_BUTTONS),
          p('Step 9 is the solid fill in each accent palette. The circle marks it below. See <a href="c-button.html#accent">accent buttons</a> for the full example.')),
        section("accent", "Change the accent",
          p('Change orange to crimson across a page without editing the HTML. Step 9 changes the button fill. Links, borders and tints use other steps.'),
          p('Load <code>theme.css</code> after core. In Nowind 1.12.0 or later, set <code>--accent-1-seed: crimson</code> on <code>:root</code> to <a href="palette-seeds.html#seed">generate a new palette</a>.'),
          p('For the exact library colors or an earlier version of Nowind, set all 12 solid steps, 12 transparent steps and the label color together.'),
          palettesOnly(crimsonTokens, [["accent-1", "Crimson · 1–12"], ["accent-1", "Transparent · a1–a12", true]]).html,
          code("theme.css", "CSS", themeCSS(crimsonTokens)),
          p('Check the link, pale fill and button in <a href="themes.html#palette">Team invites</a>. To <a href="themes.html#scope">theme one region</a>, add the <code>scope</code> class to its container and replace <code>:root</code> with its selector, such as <code>#checkout</code>. The class makes links and focus rings use the local accent too.')),
        section("palettes", "Palettes", p(`${Object.keys(cm["palettes"]).length} palettes. Use steps 1–2 for backgrounds, 3–5 for fills, 6–8 for borders, 9–10 for solid colors and 11–12 for text. Each palette also has 12 alpha steps for transparency.`), p('To change one section in Nowind 1.12.0 or later, set <code>--accent-1-seed</code> on a container with the <code>palette</code> class. Add <code>scope</code> if the section also needs its own sizing. See <a href="palette-seeds.html#region">how to give one region its own palette</a>.'), ...ramps),
        section("roles", "Roles", p("A role gives a step a name. Reassign the role and every element using it changes. Elements that use a step directly keep their color."), table(["Neutral", "Per palette", "Step", "Use"], rows)),
        section("classes", "Class names", p(_plain(nm["categories"]["colors"]))),
        section("modes", "Light and dark", p("Open Display settings to try both modes. Each color uses <code>light-dark()</code>, so one class covers both. To set a mode for part of a page, give its container <code>light</code> or <code>dark</code>. You can also set <code>data-color-mode</code> on the container.")),
    ].join("\n        ");
  return doc_page("colour.html", "Color", art);
}

export function type_space_page() {
  const ty = _m("packages/core/generated/theme/theme.typography.manifest.json");
  const tr = _m("packages/core/src/theme/theme.type-roles.manifest.json");
  const sp = _m("packages/core/generated/theme/theme.space.manifest.json");
  const sizes = ty.sizes.map(t => {
    const cls = "text-" + t.token.slice(7);
    return [`<a href="classes.html#${class_id(cls)}"><code>${cls}</code></a>`,
      `<span class="${cls}">Aa</span>`, `${t.minPx}–${t.maxPx}px`, String(t.lineHeight)];
  });
  const samples = ["text-sm", "text-lg"].map(size =>
    `<div class="scope ${size} p-4 space-y-2 rounded-sm border border-transparent bg-neutral-2">
  <p class="font-semibold">Friday, May 14</p>
  <p>Two seats · Row G</p>
</div>`);
  const roles = tr["roles"].map((r) => [`<code>text-${r["role"].slice(2)}</code>`, `<code>${E(r["size"])}</code>`, String((r["weight"] ?? "")), E((r["use"] ?? ""))]);
  const num = (t) => fmtG(t["multiplier"] * 4);
  const space = sp.sizes.map(t => {
    const step = num(t);
    return [`<code>${step}</code>`, `<span aria-hidden="true" class="block h-2 w-${step} bg-accent-1-9 rounded-xs"></span>`,
      `<a href="classes.html#${class_id("p-" + step)}"><code>p-${step}</code></a> · <code>gap-${step}</code> · <code>p-${t.token.slice(8)}</code>`,
      `${t.multiplier} × F`, `${t.minPx}–${t.maxPx}px`];
  });
  const faces = ul(ty["faces"].map((f) => `<code>${E(f["token"])}</code>: ${E(f["use"])}`));
  const toc = [["scope", "Scale a region"], ["sizes", "Type sizes"], ["contract", "Where each size goes"], ["roles", "Type roles"], ["faces", "Faces"], ["space", "Space"]];
  const art = [
        readingHead("Docs", "Type and space", "Resize the window to see type and spacing change together. Use a size for a single element or a role to share a style across a page.", toc),
        section("scope", "Scale a region",
          p('Compare the same reservation in a list and on a ticket. Both use <code>p-4</code> and <code>space-y-2</code>. Inside <a href="roles.html#class-scope"><code>scope</code></a>, those lengths follow the local font size. Core includes all three classes.'),
          `<div data-size-samples class="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">${samples.map((sample, i) =>
            `<div class="flex flex-col gap-2"><code class="font-mono text-sm fg-neutral-11">${i ? "text-lg" : "text-sm"}</code>${sample}</div>`).join("")}</div>`,
          code("reservation.html", "HTML", samples[0]),
          p('Change <code>text-sm</code> to <code>text-lg</code>. The padding grows to match the larger letters and the gap stays half the padding. Text outside the card keeps its size.')),
        section("sizes", "Type sizes", p("Each <code>text-*</code> size includes a line height. Compare the samples here with the same page at a different width."), table(["Class", "Sample", "Size", "Line height"], sizes)),
        section("contract", "Where each size goes",
          p("Keep the amount easy to spot. Use a smaller line for the billing period and regular text for the details."),
          ...live("price.html", PRICE_EXAMPLE),
          table(["Kind", "Identified by", "Size", "Icon"], tr["sizeContract"]["kinds"].filter((k) => k["status"] === "decided").map((k) => [E(k["kind"]), E(k["identify"]), E(k["size"]), E(k["icon"])])), p(tr["sizeContract"]["rules"].map((r) => E(r)).join(" "))),
        section("roles", "Type roles", p('A type role sets size, weight, font and line height together. <a href="roles.html#filter">Link the roles pack</a> after Nowind to use these classes.'), table(["Class", "Size", "Weight", "Use"], roles)),
        section("faces", "Faces", faces),
        section("space", "Space",
          p('One spacing unit is a quarter of <code>--F</code>, the local base size. At a 16px base, <code>p-6</code> adds 24px on each side. The bars use the same units as padding and gaps.'),
          p('Use the number in your HTML. The named padding class in each row is an alias. The pixel ranges show the default scale as the viewport grows.'),
          table(["Step", "Length", "Classes", "Value", "Size"], space)),
    ].join("\n        ");
  return doc_page("type-space.html", "Type and space", art);
}

export const STATE_DOCS = [
    ["hover:", ":hover, on devices that can hover", "colour roles and the raw steps of neutral, accent-1 to accent-4 and danger; opacity; cursor"],
    ["active:", ":active", "neutral and accent colours"],
    ["focus-visible:", ":focus-visible", "neutral and accent border colours"],
    ["focus-within:", ":focus-within", "neutral and accent border colours (a field box)"],
    ["selected:", `[aria-selected="true"]`, "neutral and accent colours"],
    ["current:", `[aria-current], not "false"`, "neutral and accent colours"],
    ["pressed:", `[aria-pressed="true"]`, "neutral and accent colours"],
    ["expanded:", `[aria-expanded="true"]`, "neutral and accent colours"],
    ["open:", "[open], :popover-open", "neutral and accent colours"],
    ["invalid:", `[aria-invalid="true"], :user-invalid`, "neutral and danger text and border colours"],
    ["has-invalid:", "holds an invalid element", "neutral and danger text and border colours"],
    ["has-checked:", "holds a checked radio or checkbox", "neutral and accent colours (a choice card)"],
    ["disabled:", `:disabled, [aria-disabled="true"]`, "neutral colours, opacity, cursor"],
];
export const GROUP_DOCS = [
    ["group-hover:", "the .group is hovered"],
    ["group-focus-within:", "something in the .group has focus"],
    ["group-open:", `the .group is [open], :popover-open, aria-expanded="true", or holds an open popover`],
];

// ---------------------------------------------------------------- live examples on the docs pages
// A component's snippet (or one of its extra examples), reused so the docs show the lint-checked markup.
function _snip(slug, ex = null) {
  const c = (COMPONENTS.filter((c) => c["slug"] === slug)[0] ?? undefined);
  return (ex == null ? c["html"] : ((c["examples"] ?? []).filter((x) => x["id"] === ex).map((x) => x["html"])[0] ?? undefined));
}

// The ground an example is drawn on. A panel (a card, a table's box, the card recipe) is the same grey as the frame's usual fill, so an
// example that holds one sits straight on the page, where the panel shows as it does in use. A popover or a dialog is
// closed until it is opened, and then has a shadow, so it doesn't count.
export function ground(html_) {
  const panel = [...html_.matchAll(/<([a-z]+)([^>]*?)\sclass="([^"]*)"([^>]*)>/g)].some(([, tag, before, cls, after]) =>
    tag !== "dialog" && !/\spopover\b/.test(`${before} ${after}`) && (/(?:^|\s)card(?:\s|$)/.test(cls) || /(?:^|\s)rounded-(?:md|lg|xl)(?:\s|$)/.test(cls) && /(?:^|\s)bg-neutral-[01](?:\s|$)/.test(cls)));
  return panel ? "tier-product p-4 rounded-sm border border-neutral-5" : "tier-product p-4 rounded-sm border border-neutral-3 bg-neutral-1";
}

// A rendered example and its code. role_demo marks a demo built on role classes (materials), which the examples
// lint leaves alone; frame adds classes to the example's frame (relative overflow-hidden for a full-bleed backdrop).
export function live(name, html_, { role_demo = false, frame = "" } = {}) {
  return [...requirements(html_), `<div data-example${(role_demo ? " data-role-demo" : "")} class="${ground(html_)}${(frame ? " " + frame : "")}">
${html_}
          </div>`, guideCode(name, "HTML", html_)];
}

// A whole classless page, rendered in its own document (a page's main can't sit inside the docs page's main),
// linking the same stylesheets and following the docs page's colour mode and root size.
export function live_page(name, html_, height) {
  const doc = `<!doctype html><html><head><meta charset="utf-8">` + ["packages/core/src/fonts.css", "packages/core/src/theme.css", "packages/core/generated/reset.css", "packages/core/generated/defaults.css"].map((f) => `<link rel="stylesheet" href="../../${f}">`).join("") + iconLinks(html_).join("") + `<script>(function(){try{var p=parent.document.documentElement,d=document.documentElement;function s(){if(p.dataset.colorMode)d.dataset.colorMode=p.dataset.colorMode;else delete d.dataset.colorMode;d.style.fontSize=p.style.fontSize;d.style.setProperty("--fluid",p.style.getPropertyValue("--fluid"))}s();new MutationObserver(s).observe(p,{attributes:true})}catch(e){}})()</script>` + "</head><body>" + html_ + "</body></html>";
  const srcdoc = doc.replaceAll("&", "&amp;").replaceAll(`"`, "&quot;");
  return [...requirements(html_), `<div class="rounded-md border border-neutral-5 overflow-hidden">
<iframe title="${name}" class="block w-full border-0" height="${height}" srcdoc="${srcdoc}"></iframe>
          </div>`, guideCode(name, "HTML", html_)];
}

// Several snippets in one example, a section gap apart, each in a full-width block so it keeps its own width.
function _stack(html_) {
  return `<div class="flex flex-col gap-6">
` + html_.map((h) => `<div>
${h}
</div>`).join("\n") + "\n</div>";
}

const _STAT = `<div class="p-6 rounded-md bg-neutral-1 border border-transparent space-y-1">
    <span class="block text-sm fg-neutral-11">{label}</span>
    <span class="block text-3xl font-display font-extrabold tracking-tight tabular-nums">{value}</span>
  </div>`;
export const STATE_DEMOS = {
    "selected": _stack([_snip("tabs"), _snip("segmented"), _snip("pagination")]),
    "native": _stack([_snip("form-controls"), _snip("text-field", "states")]),
    "groups": _stack([_snip("tooltip"), _snip("menu")]),
    "breakpoints": `<div class="grid grid-cols-1 sm:grid-cols-2 2xl:grid-cols-4 gap-4">
  ` + [["Visitors", "48,210"], ["Signups", "2,318"], ["Revenue", "$9,640"], ["Churn", "1.4%"]].map(([l, v]) => format(_STAT, { label: l, value: v })).join("\n  ") + "\n</div>",
    "containers": `<div class="grid grid-cols-1 md:grid-cols-2 gap-6">
<div class="min-w-0">
` + _snip("media-card") + `
</div>
<div class="min-w-0">
` + _snip("media-card") + "\n</div>\n</div>",
    "layer": _snip("button"),
    "motion": _snip("icon-button", "toolbar"),
    "indicators": _snip("accordion"),
};

function _material_card(m) {
  const lens = (m === "glass" ? " lens" : "");
  const label = (m === "glass" ? `<span class="flex flex-wrap items-baseline justify-between gap-3"><span class="text-xs font-mono font-medium uppercase tracking-widest fg-neutral-11">glass</span><span data-lens-label class="text-sm fg-neutral-11">Lens</span></span>` : `<span class="text-xs font-mono font-medium uppercase tracking-widest fg-neutral-11">${m}</span>`);
  return `  <div class="material-${m}${lens} p-6 rounded-md relief-ground bg-neutral-1 border border-neutral-3 space-y-4">
    <div class="space-y-1">
      ${label}
      <span class="block text-lg font-semibold">Invite your team</span>
    </div>
    <input class="relief-field h-8 px-cap rounded-sm border bg-neutral-1 text-base font-medium w-full" placeholder="name@example.com" aria-label="Email">
    <div class="flex flex-wrap gap-3">
      <button class="relief-raised-solid inline-flex items-center h-8 px-cap rounded-sm border border-transparent bg-neutral-12 state fg-neutral-1 text-base font-medium cursor-pointer"><span>Invite</span></button>
      <button class="relief-raised inline-flex items-center h-8 px-cap rounded-sm border bg-neutral-3 state fg-neutral-12 text-base font-medium cursor-pointer"><span>Later</span></button>
    </div>
  </div>`;
}

export const MATERIAL_DEMOS = {
    "materials": `<div class="relative overflow-hidden rounded-sm p-4">
<div class="absolute inset-0 bg-neutral-2 fg-accent-1-9 bg-dots bg-dots-xs" aria-hidden="true"></div>
<div class="relative grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
` + ["flat", "physical", "frosted", "glass", "outline"].map((m) => _material_card(m)).join("\n") + "\n</div>\n</div>",
    "reliefs": `<div class="material-physical p-6 rounded-md relief-ground bg-neutral-1 border border-neutral-3 max-w-form space-y-4">
  <span class="block text-sm fg-neutral-11">relief-ground: the panel others sit on</span>
  <input class="relief-field h-8 px-cap rounded-sm border bg-neutral-1 text-base font-medium w-full" placeholder="relief-field: cut into the ground" aria-label="Field">
  <div class="flex flex-wrap gap-3">
    <button class="relief-raised-solid inline-flex items-center h-8 px-cap rounded-sm border border-transparent bg-neutral-12 state fg-neutral-1 text-base font-medium cursor-pointer"><span>relief-raised-solid</span></button>
    <button class="relief-raised inline-flex items-center h-8 px-cap rounded-sm border bg-neutral-3 state fg-neutral-12 text-base font-medium cursor-pointer"><span>relief-raised</span></button>
  </div>
  <div class="relief-recessed flex flex-wrap items-center gap-1 p-inset rounded-sm border border-transparent bg-neutral-2">
    <span class="relief-raised inline-flex items-center h-6 px-cap rounded-xs border bg-neutral-1 fg-neutral-12 text-sm"><span>relief-recessed: a tray</span></span>
    <span class="relief-raised inline-flex items-center h-6 px-cap rounded-xs border bg-neutral-1 fg-neutral-12 text-sm"><span>holds raised parts</span></span>
  </div>
  <span class="relief-etched flex items-center h-8 px-cap rounded-sm border border-transparent bg-neutral-2 fg-neutral-12 text-base"><span>relief-etched: a value shown in review</span></span>
  <div class="relief-overlay p-4 rounded-md border border-transparent bg-neutral-1 fg-neutral-12 text-sm">relief-overlay: a menu, popover or dialog body, above the page</div>
</div>`,
    "glass": `<div data-glass-slider class="flex flex-col gap-4 p-12 rounded-md bg-neutral-3 fg-neutral-7 bg-dots bg-dots-md">
  <div class="flex flex-wrap items-baseline justify-between gap-3"><span class="text-xs font-mono font-medium uppercase tracking-widest fg-neutral-11">Glass slider: drag it</span><span data-lens-label class="text-sm fg-neutral-11">Lens</span></div>
  <div class="relative py-16">
    <div data-track class="relative py-2 rounded-full bg-neutral-6"><div data-fill class="absolute top-0 bottom-0 start-0 rounded-full bg-neutral-12"></div></div>
    <div class="absolute inset-0 flex items-center pointer-events-none"><div data-thumb class="material-glass relief-raised lens px-16 py-8 rounded-full"></div></div>
    <input type="range" min="0" max="100" value="55" class="absolute inset-0 w-full h-full opacity-0 cursor-pointer" aria-label="Glass slider">
  </div>
</div>`,
    "backdrops": `<div class="grid grid-cols-2 sm:grid-cols-4 gap-4">
` + ["xs", "sm", "md", "lg"].map((k) => ` <div class="flex items-end h-24 p-4 rounded-md bg-neutral-3 fg-accent-1-9 bg-dots bg-dots-${k}"><span class="px-2 rounded-inner bg-neutral-1 fg-neutral-12 text-sm">bg-dots-${k}</span></div>`).join("\n") + "\n</div>",
};

export const RECIPE_DEMOS = [
    ["buttons", "Buttons", "Add <code>rounded-full</code> to Cancel in your copy. The button becomes a pill and keeps its height and secondary fill. Keep <code>btn</code> for the base style and <code>btn-secondary</code> for the tone. Use <code>icon-btn</code> with an <code>aria-label</code> for a button with only an icon.",
     `<div class="flex flex-wrap gap-3">
  <button class="btn btn-primary ps-0"><i class="icon ph ph-check size-8 p-1.5 -ms-px"></i><span>Save</span></button>
  <button class="btn btn-secondary"><span>Cancel</span></button>
  <button class="btn btn-soft"><span>Soft</span></button>
  <button class="btn btn-ghost"><span>Ghost</span></button>
  <button class="btn btn-danger ps-0"><i class="icon ph ph-trash size-8 p-1.5 -ms-px"></i><span>Delete</span></button>
  <button class="icon-btn btn-secondary" aria-label="Settings"><i class="icon ph ph-gear size-8 p-1.5 -m-px" aria-hidden="true"></i></button>
</div>`],
    ["sizes", "Sizes", "Keep the base class when you add a size, as in <code>btn btn-lg</code>, <code>icon-btn icon-btn-lg</code> and <code>field field-lg</code>. At a 16px base, the small, medium and large controls are 28, 32 and 36px tall. Omit the size for medium.",
     `<div class="flex flex-col gap-6">
  <div class="flex flex-wrap items-center gap-3">
    <button class="btn btn-sm btn-secondary"><span>Small</span></button>
    <button class="btn btn-secondary"><span>Medium</span></button>
    <button class="btn btn-lg btn-secondary"><span>Large</span></button>
  </div>
  <div class="flex flex-wrap items-center gap-3">
    <button class="icon-btn icon-btn-sm btn-secondary" aria-label="Settings"><i class="icon ph ph-gear size-7 p-1 -m-px" aria-hidden="true"></i></button>
    <button class="icon-btn btn-secondary" aria-label="Settings"><i class="icon ph ph-gear size-8 p-1.5 -m-px" aria-hidden="true"></i></button>
    <button class="icon-btn icon-btn-lg btn-secondary" aria-label="Settings"><i class="icon ph ph-gear size-9 p-2 -m-px" aria-hidden="true"></i></button>
  </div>
  <div class="flex flex-col gap-4 max-w-form">
    <div class="field field-sm px-cap"><input aria-label="Small" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12" placeholder="Small"></div>
    <div class="field px-cap"><input aria-label="Medium" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12" placeholder="Medium"></div>
    <div class="field field-lg px-cap"><input aria-label="Large" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12" placeholder="Large"></div>
  </div>
</div>`],
    ["small", "Segments", "Place each <code>segment</code> inside a <code>segmented</code> group. Set <code>aria-pressed</code> to false on Day and true on Week. The solid fill moves to Week. Your app handles clicks and updates those attributes.",
     `<div class="flex flex-wrap items-center gap-4">
  <div class="segmented" role="group" aria-label="Range">
    <button class="segment" aria-pressed="true"><span>Day</span></button>
    <button class="segment" aria-pressed="false"><span>Week</span></button>
    <button class="segment" aria-pressed="false"><span>Month</span></button>
  </div>
</div>`],
    ["fields", "Fields and badges", "Apply <code>field</code> to the box around the input. Use <code>px-cap</code> around text or <code>ps-0 pe-cap</code> with a leading icon. Wrap the badge text in a <code>span</code>.",
     `<div class="flex flex-col gap-6 max-w-form">
  <div class="flex flex-col gap-2">
    <label for="cv-email" class="text-sm font-medium">Email</label>
    <div class="field ps-0 pe-cap">
      <i class="icon ph ph-envelope-simple fg-neutral-11 size-8 p-1.5 -ms-px -me-1" aria-hidden="true"></i>
      <input id="cv-email" type="email" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12" placeholder="ada@example.com">
    </div>
  </div>
  <div class="flex flex-wrap gap-2">
    <span class="badge badge-neutral"><span>Draft</span></span>
    <span class="badge badge-success ps-0 pe-2.5"><i class="icon ph-bold ph-check p-0.5"></i><span>Paid</span></span>
    <span class="badge badge-warning"><span>Pending</span></span>
    <span class="badge badge-danger"><span>Failed</span></span>
    <span class="badge badge-info"><span>New</span></span>
  </div>
</div>`],
    ["cards", "Cards", "The <code>card</code> recipe sets the padding and corner radius. Use <code>space-y-4</code> between the report and the actions, then <code>space-y-1</code> between the title and summary.",
     `<div class="card space-y-4 max-w-form">
  <div class="space-y-1">
    <h3 class="text-lg font-semibold">Weekly report</h3>
    <p class="fg-neutral-11">Six pages changed and two components were added.</p>
  </div>
  <div class="flex gap-3">
    <button class="btn btn-primary"><span>Open</span></button>
    <button class="btn btn-ghost"><span>Later</span></button>
  </div>
</div>`],
];

export const DEFAULTS_DEMO = `<form onsubmit="return false">
  <p role="status">Your plan includes 10 seats. 3 are in use.</p>
  <div>
    <label for="df-name">Team name</label>
    <input id="df-name" value="Design Ops" aria-describedby="df-name-help">
    <small id="df-name-help">Shown in invitations and the sidebar.</small>
  </div>
  <div>
    <label for="df-role">Default role</label>
    <select id="df-role"><option>Member</option><option>Admin</option></select>
  </div>
  <div>
    <label for="df-note">Note</label>
    <textarea id="df-note" rows="2" placeholder="Shown on invitations"></textarea>
  </div>
  <label><input type="checkbox" checked> Let anyone with a company email join</label>
  <label><input type="checkbox" role="switch"> Weekly digest</label>
  <input type="range" value="60" aria-label="Seats">
  <div role="group" aria-label="Range">
    <button type="button" aria-pressed="true">Day</button>
    <button type="button" aria-pressed="false">Week</button>
    <button type="button" aria-pressed="false">Month</button>
  </div>
  <table>
    <tr><th>Member</th><th>Role</th></tr>
    <tr><td>Ada Lovelace</td><td>Owner</td></tr>
  </table>
  <p role="alert">Removing a member can't be undone.</p>
  <p>Read the <a href="#">invitation policy</a>.</p>
  <div>
    <button type="button">Cancel</button>
    <button type="submit">Save</button>
  </div>
</form>`;

export const PAGE_DEMO = `<main>
  <header>
    <h1>Members</h1>
    <div>
      <button type="button" aria-label="More"><i class="ph ph-dots-three"></i></button>
      <button type="submit">Invite</button>
    </div>
  </header>
  <section>
    <h2>Active</h2>
    <p>People who signed in this month.</p>
    <div>
      <table>
        <tr><th>Member</th><th>Role</th><th>Last seen</th><th>Seats</th></tr>
        <tr><td>Ada Lovelace</td><td>Owner</td><td>Today</td><td>3</td></tr>
        <tr><td>Jun Okafor</td><td>Admin</td><td>Yesterday</td><td>1</td></tr>
      </table>
    </div>
  </section>
  <section>
    <h2>Invited</h2>
    <p role="note">No pending invitations.</p>
  </section>
</main>`;

export const DIALOG_DEMO = `<button type="button" data-tone="danger" commandfor="df-dialog" command="show-modal">Delete team…</button>
<dialog id="df-dialog" aria-labelledby="df-dialog-title">
  <h2 id="df-dialog-title">Delete team?</h2>
  <p>This removes the team for everyone. You can't undo it.</p>
  <div>
    <button type="button" commandfor="df-dialog" command="close">Cancel</button>
    <button type="button" data-tone="danger" commandfor="df-dialog" command="close">Delete</button>
  </div>
</dialog>`;

export const BARE_DEMO = `<h3>A heading</h3>
<p>A paragraph with <a href="#">a link</a>, <code>inline code</code> and a <kbd>⌘K</kbd> key. Text wraps without leaving one word alone on the last line.</p>
<ul><li>A list keeps its markers</li><li>and its indent</li></ul>
<table><tr><th>Plan</th><th>Seats</th></tr><tr><td>Team</td><td>20</td></tr></table>
<p><button type="button">Button</button> <input placeholder="Input" aria-label="Input"> <select aria-label="Select"><option>Select</option></select></p>
<p><label><input type="checkbox" checked> Checkbox</label> <label><input type="radio" checked> Radio</label> <label><input type="checkbox" role="switch" checked> Switch</label></p>
<p><input type="range" value="40" aria-label="Range"> <progress value="60" max="100">60%</progress> <meter value="0.8" min="0" max="1" low="0.3" high="0.7" optimum="0.2">80%</meter></p>`;

export function resets_page() {
  const dm = _m("packages/core/generated/nowind.defaults.manifest.json");
  const rows = dm["tokens"].map((t) => [`<code>${E(t["token"])}</code>`, `<code>${E(t["fallback"])}</code>`, E(t["use"])]);
  const art = [
        readingHead("Docs", "Resets", "Start with two submit buttons. Change one with a utility, then change the default for every button that still uses it.",
          [["reset", "Reset"], ["override", "Overrides"], ["defaults", "Defaults"], ["page", "Pages"], ["dialog", "Dialogs"], ["layers", "Layers"], ["tokens", "Tokens"]]),
        section("reset", "The reset",
          p("Use the core stylesheet to compare these buttons. Both have <code>type=&quot;submit&quot;</code>. Only the second has a class."),
          ...comparison("buttons.html", RESET_BUTTONS, { frame: true }),
          ...requirements("", true),
          p('The reset removes the browser’s button padding and background. The element defaults give both buttons the primary fill. The <code>rounded-none</code> utility squares the corners of the second button. <a href="c-button.html">See all button styles</a>.')),
        section("override", "Override a default",
          p("Add this rule to your stylesheet and reload the two buttons. The first takes the larger radius. The second stays square because its utility overrides the default."),
          code("theme.css", "CSS", `:root {
  --button-radius: var(--radius-lg);
}`),
          p("To limit the change to a form, replace <code>:root</code> with the form’s selector. Remove the rule to restore the <code>--radius-sm</code> fallback.")),
        section("defaults", "Element defaults",
          p("These examples use plain HTML. Headings, links, tables and inputs pick up your theme without any classes."),
          ...live("bare.html", BARE_DEMO, { role_demo: true }),
          subhead("Forms and messages"),
          p('A form stacks its fields. A <code>small</code> element after a field becomes help text. Group the Day, Week and Month buttons with <code>role=&quot;group&quot;</code>. Your code updates <a href="states.html#selected"><code>aria-pressed</code></a> when the selection changes.'),
          p("Use <code>role=&quot;status&quot;</code> for an update and <code>role=&quot;alert&quot;</code> for an urgent message. Set <code>data-tone</code> on a button or note to change its color."),
          ...live("defaults.html", DEFAULTS_DEMO)),
        section("page", "Pages", p("A plain <code>main</code> centers the page and spaces its sections. A header places the title and actions at opposite ends. Wrap a table in its own <code>div</code> so it can scroll on narrow screens."), ...live_page("page.html", PAGE_DEMO, 520)),
        section("dialog", "Dialogs", p("Choose Delete team to open the dialog. The actions sit at the end of the row. Both buttons close the example without deleting anything."), ...live("dialog.html", DIALOG_DEMO)),
        section("layers", "Layers",
          p("Put your own rules in <code>nowind.styles</code> to override the element defaults and still let utilities win."),
          code("layers.css", "CSS", `@layer nowind.styles {
  button { font-weight: 600; }
}`),
          p("For normal declarations, later layers win. Within <code>nowind</code> the order is <code>theme</code>, <code>packs</code>, <code>reset</code>, <code>defaults</code>, <code>styles</code>, <code>recipes</code>, then <code>utilities</code>. Unlayered author rules take precedence over all seven."),
          p("The reset sets <code>box-sizing: border-box</code> and a zero-width solid border. A <code>border</code> utility only needs to set the width. The reset also supplies focus rings and respects reduced motion.")),
        section("tokens", "Default tokens", p("Set a token to change its default. If you leave it unset, the browser resolves the fallback on each element using the surrounding theme."), table(["Token", "Fallback", "Use"], rows)),
    ].join("\n        ");
  return doc_page("resets.html", "Resets", art);
}

export function recipes_page() {
  const m = _m("packages/core/generated/nowind.recipes.manifest.json");
  const rows = m["classes"].map((c) => [`<code>${E(c["class"])}</code>`, `<code>${E(c["recipe"])}</code>`, E(c["use"])]);
  const demos = RECIPE_DEMOS.map(([sid, label, intro, html_]) => section(sid, label, p(intro), ...live(`${sid}.html`, html_)));
  const art = [
        readingHead("Docs", "Recipes", "Use a recipe for a button you repeat across a page. Choose its size and tone, then override one detail with a utility.",
          [["link","Setup"], ...RECIPE_DEMOS.map(([id, label]) => [id, label]), ["defaults","Defaults"], ["all","All recipes"]]),
        section("link", "Load recipes", p('In the document head, link the recipes pack after the <a href="docs-home.html#start">core stylesheet</a>. Add the Phosphor stylesheets shown with each example if you use its icons.'), code("index.html", "HTML", `${packLink("core")}
${packLink("recipes")}`)),
        ...demos,
        section("defaults", "Element defaults", p(`For markup with no classes at all, the <a href="resets.html#defaults">Resets</a> page shows the <code>defaults</code> layer, which styles bare buttons, fields and tables from overridable tokens.`)),
        section("all", "Every recipe", p("Look up the utilities behind each recipe. A size lists only the utilities that replace part of the base recipe. For a leading button icon, add <code>ps-0</code> to the button and <code>size-8 p-1.5 -ms-px</code> to the icon at medium size."), table(["Class", "Recipe", "Use"], rows)),
    ].join("\n        ");
  return doc_page("recipes.html", "Recipes", art, { head_extra: `<link rel="stylesheet" href="../../packages/core/dist/nowind.recipes.css">
` });
}

export function states_page() {
  const css = readFileSync(join(ROOT, "packages/core/generated/nowind.css"), "utf8");
  function count(prefix) {
    return new Set(findall(new RegExp("\\." + reEscape(prefix.slice(0, -1)) + "\\\\:([a-z0-9-]+)", "g"), css)).size;
  }
  const nm = _m("packages/core/generated/nowind.manifest.json");
  const rows = STATE_DOCS.map(([v, sel, what]) => [`<code>${v}</code>`, `<code>${E(sel)}</code>`, E(what), String(count(v))]);
  const grows = GROUP_DOCS.map(([v, when]) => [`<code>${v}</code>`, E(when), String(count(v))]);
  const art = [
        readingHead("Docs", "States and variants", "Style a selection by changing one attribute. Use a breakpoint to change the layout as the window or the component gets wider.",
          [["native","Native controls"], ["selected","ARIA states"], ["groups","Groups"], ["breakpoints","Breakpoints"], ["containers","Containers"], ["layer","State layer"], ["motion","Motion"], ["indicators","Indicators"], ["states","Reference"]]),
        section("native", "Checked, invalid and disabled",
          p("Choose Business plan. The browser clears Team plan because the radios share a name. Tab through the fields to reach the read-only Account ID. The disabled Seat field is skipped."),
          ...requirements("", true),
          ...live("native.html", STATE_DEMOS["native"]),
          p('The Handle field has <code>aria-invalid="true"</code>, so <code>has-invalid:border-danger-7</code> marks the box around it. When a handle becomes valid, clear the attribute and the error message in your code. Typing alone leaves this example’s message in place.')),
        section("selected", "Selected, pressed and current",
          p('In the copied tabs, set <code>aria-selected="false"</code> on Profile and <code>aria-selected="true"</code> on Billing. The underline moves to Billing because <code>selected:border-neutral-8</code> now matches that tab.'),
          p('Segments use <code>aria-pressed</code> and the current page uses <code>aria-current="page"</code>. These examples show the initial state. Your app changes the attributes and the content. See <a href="c-tabs.html">Tabs</a> for keyboard navigation and panel switching.'),
          ...live("selected.html", STATE_DEMOS["selected"])),
        section("groups", "Group variants", p("Put <code>group</code> on a parent so a child can respond to its state. Focus the Copy link button to show its tooltip, then open Sort to see the caret rotate."), table(["Variant", "When", "Classes"], grows), ...live("groups.html", STATE_DEMOS["groups"])),
        section("breakpoints", "Breakpoints", p("Widen the window to 640px. The four totals move from one column to two as <code>sm:grid-cols-2</code> takes effect. At 1536px <code>2xl:grid-cols-4</code> puts them all on one row."), p(_plain(nm["variants"]["responsive"])), ...live("breakpoints.html", STATE_DEMOS["breakpoints"])),
        section("containers", "Container queries", p("At a window width of 768px, the outer grid puts the two cards side by side. Each card measures its own <code>@container</code>. At 448px of available width, <code>@md:flex-row</code> moves the illustration beside the title. A card can be wide enough for this even when the window only fits one column."), p(_plain(nm["variants"]["container"])), ...live("containers.html", STATE_DEMOS["containers"])),
        section("layer", "State layer", p("Hover over Export, then hold the button down. The <code>state</code> class adds a stronger tint while you press. It follows the text color, so the same class works on Save changes and Delete."), p(_plain(nm["categories"]["state"])), ...live("layer.html", STATE_DEMOS["layer"])),
        section("motion", "Transitions and focus", p("Interactive elements transition between colors, shadows, opacity and transforms by default. Give other elements that change with state the <code>transition</code> class. The reset respects reduced motion."), p("Buttons, links and checkboxes get a 2px ring on <code>:focus-visible</code>. A text field draws the ring over its border. With an input inside a <code>cursor-text</code> field box, the ring surrounds the whole box."), p("Tab into the toolbar, then use the arrow keys to move focus from Filter to Sort to Close. Tab again to leave the toolbar. Copy both scripts with the markup for the same keyboard behavior."), ...live("motion.html", STATE_DEMOS["motion"])),
        section("indicators", "Indicators", p("Open the second question. The browser adds <code>open</code> to <code>details</code>, and <code>group-open:rotate-180</code> turns its caret. Closing the question turns the caret back."), ...live("indicators.html", STATE_DEMOS["indicators"])),
        section("states", "State variants", table(["Variant", "Matches", "Applies to", "Classes"], rows)),
    ].join("\n        ");
  return doc_page("states.html", "States and variants", art);
}

// ---------------------------------------------------------------- control layouts
// Where a control's label goes. The same two fields are stacked, then side by side, so the two can be compared.
const _FIELD = "flex items-center h-8 px-cap rounded-sm border border-transparent hover:border-neutral-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-a2 text-base cursor-text transition";
const _INPUT = "grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12";
const _SELECT = "select-base h-8 ps-cap pe-0 rounded-sm border border-transparent hover:border-neutral-7 bg-neutral-a2 text-base";
const _BUTTON = "inline-flex items-center justify-center h-8 px-cap rounded-sm state border border-transparent bg-neutral-a2 fg-neutral-12 text-base font-medium cursor-pointer";
const _ZONES = "<option>Europe/Helsinki</option><option>Europe/London</option><option>America/New_York</option>";
export const LAYOUT_DEMOS = {
    "stacked": `<div class="flex flex-col gap-4 max-w-form">
  <div class="flex flex-col gap-2">
    <label for="lay-name" class="text-sm font-semibold">Full name</label>
    <div class="${_FIELD}"><input id="lay-name" class="${_INPUT}" autocomplete="name" aria-describedby="lay-name-help"></div>
    <span id="lay-name-help" class="text-sm fg-neutral-11">Shown on your profile.</span>
  </div>
  <div class="flex flex-col gap-2">
    <label for="lay-zone" class="text-sm font-semibold">Time zone</label>
    <select id="lay-zone" class="${_SELECT} w-full">${_ZONES}</select>
  </div>
</div>`,
    "beside": `<div class="flex flex-col gap-4 max-w-form">
  <div class="grid grid-cols-1 sm:grid-cols-3 sm:items-baseline gap-x-4 gap-y-2">
    <label for="lay-name-2" class="text-sm font-semibold">Full name</label>
    <div class="flex flex-col gap-2 sm:col-span-2">
      <div class="${_FIELD}"><input id="lay-name-2" class="${_INPUT}" autocomplete="name" aria-describedby="lay-name-2-help"></div>
      <span id="lay-name-2-help" class="text-sm fg-neutral-11">Shown on your profile.</span>
    </div>
  </div>
  <div class="grid grid-cols-1 sm:grid-cols-3 sm:items-baseline gap-x-4 gap-y-2">
    <label for="lay-zone-2" class="text-sm font-semibold">Time zone</label>
    <select id="lay-zone-2" class="${_SELECT} w-full sm:col-span-2">${_ZONES}</select>
  </div>
</div>`,
    "inline": `<div class="flex flex-col gap-4">
  <div class="flex flex-col gap-3">
    <label class="inline-flex items-center gap-3 w-fit text-base cursor-pointer"><input type="checkbox" checked> Product updates</label>
    <label class="inline-flex items-center gap-3 w-fit text-base cursor-pointer"><input type="checkbox"> Weekly summary</label>
  </div>
  <div class="flex items-center gap-3">
    <label for="lay-sort" class="text-sm font-semibold">Sort by</label>
    <select id="lay-sort" class="${_SELECT} w-fit"><option>Newest</option><option>Oldest</option><option>Name</option></select>
  </div>
</div>`,
    "row": `<div class="flex flex-wrap items-center gap-3">
  <div class="flex items-center gap-1 h-8 ps-0 pe-cap rounded-sm border border-transparent hover:border-neutral-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-a2 text-base cursor-text transition grow min-w-0"><i class="icon ph ph-magnifying-glass fg-neutral-11 size-8 p-1.5 -ms-px -me-1" aria-hidden="true"></i><input class="${_INPUT}" type="search" aria-label="Search projects" placeholder="Search projects"></div>
  <select class="${_SELECT} w-fit" aria-label="Status"><option>Any status</option><option>Active</option><option>Archived</option></select>
  <button type="button" class="${_BUTTON}"><span>Export</span></button>
</div>`,
    "columns": `<div class="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-form">
  <div class="flex flex-col gap-2 min-w-0">
    <label for="lay-code" class="text-sm font-semibold">Postcode</label>
    <div class="${_FIELD}"><input id="lay-code" class="${_INPUT}" autocomplete="postal-code"></div>
  </div>
  <div class="flex flex-col gap-2 min-w-0">
    <label for="lay-city" class="text-sm font-semibold">City</label>
    <div class="${_FIELD}"><input id="lay-city" class="${_INPUT}" autocomplete="address-level2"></div>
  </div>
</div>`,
};

export function control_layouts_page() {
  const link = (href, name) => `<a href="${href}" class="fg-accent-1-11 hover:fg-neutral-12">${name}</a>`;
  const rows = [
    [link("#stacked", "Label above"), "Most forms, and every phone", "<code>flex-col</code>"],
    [link("#beside", "Label beside"), "A wide page of short fields people scan and edit", "<code>sm:grid-cols-3</code>"],
    [link("#inline", "Inline"), "A checkbox, radio or switch, or one short control in a bar", "<code>items-center</code>"],
    [link("#settings", "Text and control at opposite ends"), "Settings that need a line of explanation", "<code>sm:flex-row</code>"],
    [link("#row", "Controls in a row"), "Search, filters and actions above a list", "<code>flex-wrap</code>"],
    [link("#columns", "Fields in columns"), "Short fields that belong together", "<code>sm:grid-cols-2</code>"],
  ];
  const settings = PATTERNS.find((x) => x["slug"] === "settings-section")["html"];
  const art = [
        readingHead("Docs", "Control layouts", "Lay out a profile form with a name and time zone. Compare labels above the fields with labels beside them, then choose a layout for settings or filters.",
          [["stacked","Above"], ["beside","Beside"], ["inline","Inline"], ["settings","Settings"], ["row","Row"], ["columns","Columns"], ["choose","Choosing a layout"]]),
        section("stacked", "Label above",
          p(`Select the Full name label to focus its input. The label’s <code>for</code> matches the input’s <code>id</code>. The input’s <code>aria-describedby</code> points to the help text. See ${link("c-text-field.html", "Text field")} for more field examples.`),
          ...requirements("", true),
          ...live("stacked.html", LAYOUT_DEMOS["stacked"]),
          p("For a form with more space between fields, change the outer <code>gap-4</code> to <code>gap-6</code>. Time zone moves farther from the help text. Each label stays close to its own control because its group keeps <code>gap-2</code>.")),
        section("beside", "Label beside", p("Narrow the window below 640px. The labels move above their fields, just like the first form. At 640px and wider each label takes one column and the field takes two. <code>sm:items-baseline</code> aligns the label with the input text even when help text follows."), ...live("beside.html", LAYOUT_DEMOS["beside"])),
        section("inline", "Inline", p(`Select the words Weekly summary to toggle the checkbox. Wrapping a checkbox, radio or switch in its <code>label</code> makes the text part of the target. A short select can follow its label on the same line. See ${link("c-form-controls.html", "Checkbox, radio and switch")} and ${link("c-choice-group.html", "Choice group")}.`), ...live("inline.html", LAYOUT_DEMOS["inline"])),
        section("settings", "Text and control at opposite ends", p(`Give the explanation room to wrap and move the control to the end of the row. Below 640px the control follows the text. Each control gets its name from <code>aria-label</code>. Your app handles Save and Cancel. See ${link("p-settings-section.html", "Settings section")}.`), ...live("settings.html", settings)),
        section("row", "Controls in a row", p(`Let search fill the available width with <code>grow min-w-0</code>. As the row narrows, <code>flex-wrap</code> moves controls onto another line. Give each field an <code>aria-label</code> so its name stays available when the placeholder disappears. Connect filtering and Export in your app. See ${link("p-filter-bar.html", "Filter bar")}.`), ...live("row.html", LAYOUT_DEMOS["row"])),
        section("columns", "Fields in columns", p("Group related fields like Postcode and City. At 640px and wider, the fields share a row and each keeps its own label above it. Keep unrelated fields in a single column."), ...live("columns.html", LAYOUT_DEMOS["columns"])),
        section("choose", "Which to use", table(["Layout", "When", "Key class"], rows), p("Keep labels aligned throughout a form so readers can scan them. Checkboxes and switches can keep inline labels in either layout.")),
    ].join("\n        ");
  return doc_page("control-layouts.html", "Control layouts", art);
}

export function materials_page() {
  const mm = _m("packages/core/generated/theme/theme.materials.manifest.json");
  const rows = Object.entries(mm["materials"]).map(([k, v]) => [`<code>material-${k}</code>`, E(v)]);
  const toc = [["materials", "Materials"], ["reliefs", "Parts"], ["glass", "Glass and the lens"], ["backdrops", "Backdrops"]];
  const art = [
        readingHead("Docs", "Materials", "Choose a surface for an invitation form. Compare the same fields and buttons on flat, physical, frosted, glass and outline panels.", toc),
        section("materials", "Compare materials",
          p("Look at the dots behind each panel. In your copy, change <code>material-flat</code> on the first panel to <code>material-frosted</code>. Leave <code>relief-ground</code> in place. The dots blur behind the panel while the field and buttons keep their size."),
          ...requirements("", true),
          ...live("materials.html", MATERIAL_DEMOS["materials"], { role_demo: true }),
          table(["Class", "What it does"], rows)),
        section("reliefs", "Parts",
          p("Set the material on the panel and give each part a relief class. In this physical panel, <code>relief-field</code> makes the input look recessed and <code>relief-raised</code> lifts the button. The nearest material applies. Use <code>material-flat</code> on a nested region to remove the effect there."),
          ...live("reliefs.html", MATERIAL_DEMOS["reliefs"], { role_demo: true })),
        section("glass", "Glass and the lens",
          p("To bend the dots around the edge of a glass panel, load the lens script once and add <code>lens</code> to the panel. Refraction runs in Chromium unless the reader requests reduced transparency. Glass keeps its blur when the lens is off."),
          code("lens.html", "HTML", `<script src="${packCDN}dist/js/nowind.lens.js" defer></script>
<div class="bg-neutral-2 fg-accent-1-9 bg-dots bg-dots-xs p-6">
  <div class="material-glass relief-ground lens rounded-md p-6 fg-neutral-12">Project notes</div>
</div>`),
          p("Drag the slider over the dots. When the label reads Lens on, look for the bend at the edge of the thumb. To reuse the slider, copy the markup and put the following script directly after it. The lens script handles refraction separately."),
          ...live("glass.html", MATERIAL_DEMOS["glass"], { role_demo: true }),
          code("slider.html", "HTML", `<script>
{
  const box = document.currentScript.previousElementSibling;
  const range = box.querySelector("input");
  const thumb = box.querySelector("[data-thumb]");
  const fill = box.querySelector("[data-fill]");
  const place = () => {
    const fraction = (range.value - range.min) / (range.max - range.min);
    const x = fraction * box.querySelector("[data-track]").offsetWidth;
    fill.style.inlineSize = x + "px";
    thumb.style.marginInlineStart = (x - thumb.offsetWidth / 2) + "px";
  };
  range.addEventListener("input", place);
  new ResizeObserver(place).observe(box);
  place();
}
</script>`)),
        section("backdrops", "Backdrops", p("The <code>bg-dots</code> class uses the current text color for the dots. In the Project notes example, replace <code>bg-dots-xs</code> with <code>bg-dots-lg</code> to spread the dots farther apart."), ...live("backdrops.html", MATERIAL_DEMOS["backdrops"], { role_demo: true })),
    ].join("\n        ");
  return doc_page("materials.html", "Materials", art);
}

// ---------------------------------------------------------------- component docs
// The utility classes a snippet uses, sorted (Phosphor's icon classes left out).
export function classes_of(snippet) {
  const found = new Set(findall(/class="([^"]+)"/g, snippet).flatMap((cls) => split(cls).filter((c) => !c.startsWith("ph"))));
  return sorted(found);
}

export function ALT_PAGE(slug) {
  return (COMPONENTS.map((x) => x["slug"] === slug).some(Boolean) ? `c-${slug}.html` : `p-${slug}.html`);
}

export function ALT_NAME(slug) {
  return ([...COMPONENTS, ...PATTERNS].filter((x) => x["slug"] === slug).map((x) => x["name"])[0] ?? slug);
}

const families = { c: COMPONENTS, p: PATTERNS, b: BLOCKS, w: WIDGETS };
const directories = {
  c: ["components-index.html", "Components"], p: ["patterns-index.html", "Patterns"],
  b: ["blocks-index.html", "Blocks"], w: ["widgets-index.html", "Widgets"],
};

// A new example can ship with its authored summary before it has reviewed search copy.
function readerSummary(file, item) {
  const description = pageMetadata[file]?.description;
  return description ? E(description) : item.summary;
}

const coreLink = packLink("core");

function requirements(html, setup = false) {
  const icons = iconLinks(html);
  const deps = [];
  if (setup) {
    const title = icons.length ? "Setup · Nowind and Phosphor icons" : "Setup · Nowind stylesheet";
    deps.push(optionalLink(title, "head.html", [exampleStylesheet(VERSION, html, coreLink), ...icons].join("\n")));
  } else if (icons.length) deps.push(optionalLink(icons.length === 1 ? "Phosphor icon stylesheet" : "Phosphor icon stylesheets", "icons.html", icons.join("\n")));
  if (html.includes("../../packages/a2ui/src/a2ui.js")) {
    deps.push(p("Keep the module script with this example. It loads the Nowind controls from the CDN."));
  } else if (html.includes("<script")) {
    deps.push(p("The script at the end of the example handles the interaction. Copy it with the HTML."));
  }
  return deps;
}

function classesIn(html) {
  return new Set(findall(/class="([^"]*)"/g, html).flatMap(value => split(value)));
}

let referenceData;
export function component_record(c) {
  // Classes and tokens are built before Docs. Distribution manifests and the agent index come later.
  referenceData ??= {
    declarations: new Map(read_classes().flatMap(([, rows]) => rows)),
    tokens: new Map(_m("packages/core/generated/tokens.registry.json").tokens.map(t => [t.token, t])),
  };
  return componentRecord(c, contract_extras(c.slug), {
    version: VERSION, metadata: pageMetadata, controls: CONTROLS_SCRIPT, tokens: referenceData.tokens,
    picker, geometry, variants,
    catalog: (entry, samples, classes) => {
      const plain = t => unescape(t.replace(/<[^>]+>/g, ""));
      return {
        slug: entry.slug, name: entry.name, group: entry.group, page: `site/docs/c-${entry.slug}.html`,
        summary: plain(entry.summary), use: entry.use.map(plain), avoid: entry.avoid.map(plain),
        examples: ["example", ...(entry.examples ?? []).map(x => x.id)],
        classes: classes.map(x => x.name), ...entry_extras(entry, samples),
      };
    },
    related: slug => ({ name: ALT_NAME(slug), url: ALT_PAGE(slug) }),
    setup: source => [exampleStylesheet(VERSION, source, coreLink), ...iconLinks(source)].join("\n"),
    classes: html => classes_of(html).flatMap(name => {
      const base = name.split(":").at(-1);
      if (!referenceData.declarations.has(base)) return [];
      return [{ name, url: class_page_of(base) + "#" + class_id(base), declaration: referenceData.declarations.get(base) }];
    }),
  });
}

export function composition_record(c, prefix) {
  const directory = directories[prefix];
  const folder = directory[1].toLowerCase();
  const file = prefix + "-" + c.slug + ".html";
  const metadata = pageMetadata[file];
  const treeHTML = prefix === "p" && drawn(c.slug);
  return compositionRecord(c, {
    intro: metadata?.intro ?? readerSummary(file, c), exampleNote: c.exampleNote ?? metadata?.exampleNote,
    drawn: Boolean(treeHTML && c.html.startsWith(treeHTML)),
    version: VERSION, prefix, folder, directory,
    source: _m("packages/patterns/" + folder + "/" + c.slug + ".json"), requirements, ground, code, external,
    setup: html => [exampleStylesheet(VERSION, html, coreLink), ...iconLinks(html)].join("\n"),
    related: slug => ({ name: ALT_NAME(slug), url: ALT_PAGE(slug) + "#example" }),
    classes: html => classes_of(html).map(name => {
      const base = name.split(":").at(-1);
      return { name, url: class_page_of(base) + "#" + class_id(base) };
    }),
  });
}

function referencePage(record) {
  const body = article(record, { heading: readingHead, section, code, ground, requirements });
  return doc_page(record.file + ".html", record.name, body, { record });
}

export function component_page(c, prefix = "c") {
  return referencePage(prefix === "c" ? component_record(c) : composition_record(c, prefix));
}

// What a registry entry records beyond its prose: the release it shipped in, whether its examples carry a script,
// and the recipes whose whole recipe one of its elements already uses.
export function entry_extras(x, all_html = x["html"] + (x["examples"] ?? []).map((e) => e["html"]).join("")) {
  const stacks = findall(/class="([^"]*)"/g, all_html).map((c) => new Set(split(c)));
  const recipes = Object.fromEntries(_m("packages/core/generated/nowind.recipes.manifest.json")["classes"].map((c) => [c["class"], new Set(split(c["recipe"]))]));
  return {"since": x["since"], "scripted": all_html.includes("<script"), "controls": x.html.includes(CONTROLS_SCRIPT),
            "recipes": sorted(Object.entries(recipes).filter(([k, r]) => stacks.some((st) => [...r].every((x) => st.has(x)))).map(([k, r]) => k))};
}

function directoryCard(href, icon, title, description) {
  return `<a href="${href}" class="flex items-start gap-3 min-w-0 p-3 rounded-lg border border-transparent bg-neutral-1 state no-underline fg-neutral-12">
            <span class="size-10 shrink-0 flex items-center justify-center bg-neutral-a3 rounded-inner"><i aria-hidden="true" class="icon ph ${icon}"></i></span>
            <span class="flex flex-col grow min-w-0 gap-1">
              <span class="flex items-center justify-between gap-2 text-lg font-semibold break-words"><span class="min-w-0">${title}</span><i aria-hidden="true" class="icon ph ph-arrow-right shrink-0"></i></span>
              <span class="text-sm fg-neutral-11 break-words">${description}</span>
            </span>
          </a>`;
}

export function kind_index(items, prefix, name, intro, guidance = {}) {
  const groups = new Map();
  for (const item of items) {
    if (!groups.has(item.group)) groups.set(item.group, []);
    const file = `${prefix}-${item.slug}.html`;
    groups.get(item.group).push(directoryCard(file, item.icon, item.name, readerSummary(file, item)));
  }
  const links = [];
  const entries = [];
  for (const [group, cards] of groups) {
    const id = group.toLowerCase().replaceAll(" ", "-");
    links.push([id, `${group} (${cards.length})`]);
    const label = `<h2 class="text-xl font-bold font-display tracking-tight text-balance">${group}</h2>`;
    const note = guidance[group] ? `<p class="text-sm fg-neutral-11 max-w-text">${guidance[group]}</p>` : "";
    entries.push(block(id, label + note, `<div class="grid grid-cols-1 lg:grid-cols-2 gap-3">${cards.join("\n")}</div>`));
  }
  const head = readingHead("Docs", name, intro, links);
  return doc_page(directories[prefix][0], name, [head, ...entries].join("\n"));
}

export function patterns_index() {
  return kind_index(PATTERNS, "p", "Patterns", `These ${PATTERNS.length} patterns combine components for a single task. Open one to copy a complete HTML page, try a change or inspect its parts.`, {
    Account: "Start with Sign in for the first step. Use the password or code screen after you identify the account.",
    Data: "Use a filter bar above an existing list. Choose a data table for selection and paging, or an editable grid for changes in place.",
    Feedback: "Keep the next action close to the problem. Let people revise a search, retry one upload or cancel a deletion.",
    Marketing: 'Show just the plans with Pricing. The <a href="b-pricing-section.html">pricing section</a> adds a heading and common questions.',
    Content: "Use a comment thread for replies or a text editor for a longer draft.",
    Navigation: 'Use a page header for the current view. An <a href="b-app-shell.html">app shell</a> keeps navigation across views.',
    Agent: "Put the conversation in the page when chat is the main task. Float it over the page for occasional help.",
  });
}

export function blocks_index() {
  return kind_index(BLOCKS, "b", "Blocks", `Start with one of ${BLOCKS.length} layouts for a page or section. Copy the full HTML, then follow Built from to see how the components and patterns fit together.`, {
    Marketing: 'Open with a hero, explain the features and finish with one action. For a signup form on its own, see the <a href="p-newsletter.html">newsletter pattern</a>.',
    Application: 'Use the app shell for navigation and tools around your work. Use the dashboard for a summary above a table. For just one figure, see the <a href="w-metric.html">metric widget</a>.',
  });
}

export function widgets_index() {
  return kind_index(WIDGETS, "w", "Widgets", `Compare ${WIDGETS.length} widgets at small, medium and large sizes. Each size has its own markup. Copy the version that fits the space and the information you need to show.`, {
    Everyday: 'Use the calendar widget to show a date or upcoming events. To let someone choose a day, use the <a href="c-calendar.html">calendar component</a>.',
    Deciding: "Collect an answer with Multiple choice. Compare plan costs with A or B.",
    "Shopping and travel": "Use Product for a single item, Accommodation for a stay with dates or Photo gallery for an album.",
  });
}

export function components_index() {
  return kind_index(COMPONENTS, "c", "Components", `Choose from ${COMPONENTS.length} components. Open an example to try it and copy its HTML. For several controls working together, start with a <a href="patterns-index.html">pattern</a>.`, {
    Actions: "Use a button to run a command and a link to go somewhere. A split button keeps one command visible beside its alternatives.",
    Status: "Use a badge for an item’s current state, an alert for a problem that needs attention or a toast for a brief confirmation.",
    Forms: 'Use Select for a fixed list and Combobox when people can type their own answer. For a complete form, see <a href="patterns-index.html#account">account patterns</a>.',
    Layout: "Group one item in a card. Use a resizable split when two views need to stay visible together.",
    Navigation: "Use tabs to switch views, breadcrumbs to trace a path or steps to show progress through a task.",
    Overlays: "Use a tooltip for a hint, a popover for more detail or a dialog for a decision.",
    Disclosure: 'Use an accordion for independent sections. For a list of questions, start with the <a href="p-faq.html">FAQ pattern</a>.',
    "Data display": "Use a description list for one record, a table to compare records or a chart to show a trend.",
    Feedback: "Show a loading indicator while waiting for data. Once the request finishes, explain an empty result and offer a next step.",
    Media: "Use an image for a still frame. For audio and video, give people controls for playback.",
    Agent: 'Use a trace for a sequence of steps and a tool call for one operation. See how a trace fits into an <a href="p-agent-session.html">agent session</a>.',
  });
}

// Inline code keeps each class whole (the reset sets it nowrap), but a stack of classes may wrap between them, and a
// path after each slash, so a long recipe or path in prose fits a phone. Code blocks (pre) are left as they are.
export function wrap_code(text) {
  const parts = text.split(/(<pre\b.*?<\/pre>)/s);
  const piece = (t) => t.split(/(?<=\/)(?=.)/).map((x) => `<span class="whitespace-nowrap">${x}</span>`).join("<wbr>");
  const tok = (m) => `<code class="whitespace-normal">` + m[1].split(" ").map((t) => piece(t)).join(" ") + "</code>";
  return parts.map((p) => (p.startsWith("<pre") ? p : p.replace(/<code>([^<\n]*?[ \/][^<\n]*?)<\/code>/g, (...m) => tok(m)))).join("");
}

export function main() {
  let text, f, fp, path, page;
  mkdirSync(OUT, { recursive: true });
  const files = {"guide.html": guide(), "reference.html": reference(), "changelog.html": changelog(),
             "docs-home.html": docs_home(), "index.html": index(), "components-index.html": components_index(), "patterns-index.html": patterns_index(), "blocks-index.html": blocks_index(), "widgets-index.html": widgets_index(), "classes.html": classes_page(), "roles.html": classes_page(true),
             "colour.html": colour_page(), "type-space.html": type_space_page(), "control-layouts.html": control_layouts_page(), "states.html": states_page(), "materials.html": materials_page(), "recipes.html": recipes_page(), "resets.html": resets_page(), "site-map.html": site_map_page()};
  for (const guide of guides) files[guide.slug + ".html"] = featurePage(guide);
  const catalog = new Map();
  for (const c of COMPONENTS) {
    const record = component_record(c);
    catalog.set(c.slug, record.catalog);
    files[record.file + ".html"] = referencePage(record);
    writeFileSync(join(OUT, record.file + ".md"), markdown(record));
  }
  for (const prefix of ["p", "b", "w"]) {
    for (const entry of families[prefix]) {
      const record = composition_record(entry, prefix);
      files[record.file + ".html"] = referencePage(record);
      writeFileSync(join(OUT, record.file + ".md"), markdown(record));
    }
  }
  for (let [name, text] of Object.entries(files)) {
    text = text.replaceAll("<code>--", `<code class="whitespace-nowrap">--`);
    text = text.replaceAll("__VERSION__", () => VERSION);
    text = wrap_code(text);
    writeFileSync(join(OUT, name), text);
    console.log("wrote", name, text.length);
  }
  // Stamp the shared header, footer and search script inside the markers on hand-written pages.
  for (let path of HAND_PAGES) {
    fp = site_file(path);
    text = readFileSync(fp, "utf8");
    text = text.replace(/<!--nowind:top-->.*?<!--\/nowind:top-->/sg, (...m) => "<!--nowind:top-->\n" + top(path) + "<!--/nowind:top-->");
    text = text.replace(/<!--nowind:head-->.*?<!--\/nowind:head-->/sg, (...m) => "<!--nowind:head-->\n" + HEAD_EXTRA + "<!--/nowind:head-->");
    text = text.replace(/<!--nowind:bottom-->.*?<!--\/nowind:bottom-->/sg, (...m) => "<!--nowind:bottom-->\n" + bottom(path) + "<!--/nowind:bottom-->");
    text = text.replaceAll("__VERSION__", () => VERSION);
    writeFileSync(fp, text);
    console.log("stamped", path);
    files["../" + path] = path === "index.html" ? homeSources(ROOT).files["index.html"] : text;
  }
  // The search index: pages, section headings, components, patterns, widgets, blocks and classes. Rows are [title, url, kind, detail], urls relative to site/.
  const rows = SECTIONS.flatMap(([sec, pages]) => pages.map(([pp, label]) => [(TITLES[pp] ?? label), pp, "Page", sec]));
  for (const role of linkedSpacing.roles) rows.push([role.term + " " + role.token, "docs/reference.html#linked", "Section", "Linked control spacing"]);
  rows.push([TITLES[SITE_MAP], SITE_MAP, "Page", "Docs"]);
  for (const c of COMPONENTS) {
    rows.push([c["name"], `docs/c-${c["slug"]}.html`, "Component", unescape(c["summary"].replace(/<[^>]+>/g, ""))]);
  }
  for (const x of PATTERNS) {
    rows.push([x["name"], `docs/p-${x["slug"]}.html`, "Pattern", unescape(x["summary"].replace(/<[^>]+>/g, ""))]);
  }
  for (const x of WIDGETS) {
    rows.push([x["name"], `docs/w-${x["slug"]}.html`, "Widget", unescape(x["summary"].replace(/<[^>]+>/g, ""))]);
  }
  for (const x of BLOCKS) {
    rows.push([x["name"], `docs/b-${x["slug"]}.html`, "Block", unescape(x["summary"].replace(/<[^>]+>/g, ""))]);
  }
  for (const [name, text] of Object.entries(files)) {
    path = posix.normalize(posix.join("docs", name));
    page = path === "index.html" ? "Nowind" : (TITLES[path] ?? path);
    for (const [sid, h] of findall(/<section id="([^"]+)"[^>]*>\s*<div[^>]*>\s*<h2[^>]*>(.*?)<\/h2>/sg, text)) {
      rows.push([unescape(h.replace(/<[^>]+>/g, "")).trim(), `${path === "index.html" ? "../" : path}#${sid}`, "Section", page]);
    }
  }
  for (const [cat, crows] of read_classes()) {
    for (const [k, decl] of crows) {
      rows.push(["." + k, `docs/${CLASS_PAGES[is_role(cat, k)][0]}#${class_id(k)}`, "Class", decl]);
    }
  }
  writeFileSync(site_file("shared/search.json"), "[\n" + rows.map((r) => pyjson(r, null)).join(",\n") + "\n]\n");
  console.log("wrote search.json", rows.length, "entries");
  // The component manifest: each component's contract as data, from the same source as its pages.
  const comp = {"file": "site/docs/c-*.html", "generated": "apps/docs/build/templates.mjs from apps/docs/build/component_docs.mjs",
            "description": `Every component, pattern, block and widget Nowind documents. Each entry gives its page, purpose, usage guidance and example classes. Patterns, blocks and widgets list their components. Blocks also list their patterns. The since field names the first release or says unreleased. The scripted flag means an example contains a script. The controls flag means the primary example imports the A2UI controls helper. A local script alone does not require that helper. The recipes field lists recipes (${packFiles.recipes}) that can replace a complete set of classes on an element. Examples use regular classes only.`,
            "linked": linkedSpacing,
            "components": BY_GROUP.map(c => catalog.get(c.slug)),
            "patterns": PATTERNS.map((x) => ({"slug": x["slug"], "name": x["name"], "group": x["group"], "page": `site/docs/p-${x["slug"]}.html`,
                          "summary": unescape(x["summary"].replace(/<[^>]+>/g, "")),
                          "components": x["components"],
                          "use": x["use"].map((t) => unescape(t.replace(/<[^>]+>/g, ""))),
                          "avoid": x["avoid"].map((t) => unescape(t.replace(/<[^>]+>/g, ""))),
                          "classes": classes_of(x["html"]), ...entry_extras(x)})),
            "blocks": BLOCKS.map((x) => ({"slug": x["slug"], "name": x["name"], "group": x["group"], "page": `site/docs/b-${x["slug"]}.html`,
                        "summary": unescape(x["summary"].replace(/<[^>]+>/g, "")),
                        "components": x["components"], "patterns": (x["patterns"] ?? []),
                        "use": x["use"].map((t) => unescape(t.replace(/<[^>]+>/g, ""))),
                        "avoid": x["avoid"].map((t) => unescape(t.replace(/<[^>]+>/g, ""))),
                        "classes": classes_of(x["html"]), ...entry_extras(x)})),
            "widgets": WIDGETS.map((x) => ({"slug": x["slug"], "name": x["name"], "group": x["group"], "page": `site/docs/w-${x["slug"]}.html`,
                         "summary": unescape(x["summary"].replace(/<[^>]+>/g, "")),
                         "components": x["components"],
                         "use": x["use"].map((t) => unescape(t.replace(/<[^>]+>/g, ""))),
                         "avoid": x["avoid"].map((t) => unescape(t.replace(/<[^>]+>/g, ""))),
                         "classes": classes_of(x["html"]), ...entry_extras(x)}))};
  const classes = {"file": "packages/core/generated/nowind.css", "generated": "apps/docs/build/templates.mjs from packages/core/generated/classes.md",
               "description": `The role flag describes what a class means. The pack field identifies its stylesheet. Load ${packFiles.core} first. Both scope and p-surface are role classes. Core includes scope. For p-surface, also link ${packFiles.roles}. See nowind.recipes.manifest.json for recipes. The file and generated fields refer to the repository.`,
               "stylesheets": packFiles,
               "classes": read_classes().flatMap(([cat, crows]) => crows.map(([k, decl]) => ({"class": k, "category": cat, "role": is_role(cat, k), "pack": pack_of(k), "declares": decl, ...(CLASS_NOTES[k] ? {"note": CLASS_NOTES[k]} : {}),
                            "page": `site/docs/${CLASS_PAGES[is_role(cat, k)][0]}#${class_id(k)}`})))};
  writeFileSync(join(ROOT, "packages/core/generated/classes.manifest.json"), pyjson(classes, 2) + "\n");
  writeFileSync(join(ROOT, "packages/catalogs/dist/components.manifest.json"), pyjson(comp, 2) + "\n");
  console.log("wrote packages/catalogs/dist/components.manifest.json", comp["components"].length, "components");
}

// ---------------------------------------------------------------- the examples lint
// The rules live once, in packages/tools/src/lint.browser.mjs (the nowind-lint engine); here is what only the docs know: where
// the examples are, the registry, the hand pages and the demos, and how the lines read.


// A value as a message quotes it: a string in JSON quotes, "missing" when absent.
const repr = (v) => (v == null ? "missing" : typeof v === "string" ? JSON.stringify(v) : String(v));

// The showcase's blocks in apps/docs/components.html that are not role demos: (where, the block's content).
function showcase_sections() {
  const page = readFileSync(site_file("components.html"), "utf8");
  const body = 'md:col-span-9 min-w-0 flex flex-col gap-4">';
  const out = [];
  for (const m of page.matchAll(/<section id="([^"]+)"(.*?)\n  <\/section>/gs)) {
    const sec = m[0];
    if (!sec.slice(0, 80).includes("data-role-demo") && sec.includes(body)) out.push([`apps/docs/components.html #${m[1]}`, sec.slice(sec.indexOf(body) + body.length)]);
  }
  return out;
}

// Audit the same snippets that readers can copy.
const GUIDE_EXAMPLES = [
  ["guide section", GUIDE_SECTION],
  ["reference tier", TIER_CONTENT],
  ["type price", PRICE_EXAMPLE],
  ...COLOR_BUTTONS.map(([label, html]) => [`color ${label}`, html]),
].map(([name, html]) => [`apps/docs/build/templates.mjs ${name}`, html]);

// The resets teach what the browser draws without utility geometry. Lint the
// authored markup and classes, then check the rendered defaults in the browser.
const RESET_EXAMPLES = [
  ...RESET_BUTTONS,
  ["bare", BARE_DEMO], ["defaults", DEFAULTS_DEMO], ["dialog", DIALOG_DEMO],
].map(([name, html]) => [`apps/docs/build/templates.mjs resets ${name}`, html]);

// (where, html) for examples that specify their own geometry and type.
export function example_sources() {
  const out = ITEMS.flatMap(([c, _, src]) => itemExamples(c).map((x) => [`${x.source ?? src} ${c["slug"]} ${x["id"]}`, x["html"]]));
  out.push(...["breakpoints", "containers"].map((k) => [`apps/docs/build/templates.mjs states ${k}`, STATE_DEMOS[k]]));
  out.push(...RECIPE_DEMOS.map(([k, _, __, html_]) => [`apps/docs/build/templates.mjs recipes ${k}`, expandRecipes(html_)]));
  out.push(...Object.entries(LAYOUT_DEMOS).map(([k, v]) => [`apps/docs/build/templates.mjs layouts ${k}`, v]));
  out.push(...GUIDE_EXAMPLES, ...showcase_sections());
  return out;
}

// Examples use regular (primitive) classes only, and every rule of the one lint. Returns its lines, sorted. Whole pages
// (--lint-file) go through pageLint in packages/tools/src/lint.mjs, which runs the same rules.
export function lint_examples() {
  const errors = [];
  {
    for (const [c, _, src] of ITEMS) {
      for (const x of itemExamples(c)) errors.push(...markupRules(x["html"], `${x.source ?? src} ${c["slug"]} ${x["id"]}`, { examples: true }));
    }
    // The registry closes: every built-from reference names an entry, and every entry says which release it shipped in.
    const slugs = { components: new Set(COMPONENTS.map((c) => c["slug"])), patterns: new Set(PATTERNS.map((x) => x["slug"])) };
    for (const [c, _, src] of ITEMS) {
      if (!/^(?:\d+\.\d+\.\d+|unreleased)$/.test(c["since"] === undefined ? "" : c["since"] === null ? "None" : String(c["since"])))
        errors.push(`${src} ${c["slug"]}: since is ${repr(c["since"])}. Fix: "since": "unreleased" (release.mjs dates it).`);
      for (const key of ["components", "patterns"]) {
        for (const r of c[key] ?? []) {
          if (!slugs[key].has(r)) errors.push(`${src} ${c["slug"]}: ${key} names ${repr(r)}, which no entry has. Fix: use a slug from ${key === "components" ? "COMPONENTS" : "PATTERNS"}.`);
        }
      }
    }
    for (const [k, _, __, h] of RECIPE_DEMOS) errors.push(...markupRules(expandRecipes(h), `apps/docs/build/templates.mjs recipes ${k}`, { examples: true }));
    for (const [k, h] of Object.entries(LAYOUT_DEMOS)) errors.push(...markupRules(h, `apps/docs/build/templates.mjs layouts ${k}`, { examples: true }));
    for (const [w, h] of [...GUIDE_EXAMPLES, ...RESET_EXAMPLES, ...showcase_sections()]) errors.push(...markupRules(h, w, { examples: true }));
  }
  const sources = example_sources();
  errors.push(...geometryAudit(sources).map(([w, k, prob, lab]) => `${w}: ${k}: ${prob}. Fix: the contract's classes (geometryContract in nowind-ui/manifests/theme.geometry.manifest.json). ${lab}`));
  errors.push(...paintAudit(sources).map(([w, k, prob, lab]) => `${w}: ${k}: ${prob}. Fix: the paint contract (paintContract in nowind-ui/manifests/theme.colors.manifest.json). ${lab}`));
  errors.push(...behaviourAudit(sources).map(([w, k, prob, lab]) => `${w}: ${k}: ${prob}. Fix: the behaviour contract (nowind-ui/manifests/theme.behaviour.manifest.json). ${lab}`));
  // Every class an example, a hand page or a material demo names is in the bundle, or in a pack its page links.
  const hand = ["components.html", "utilities.html"].map((n) => [`apps/docs/${n}`, readFileSync(site_file(n), "utf8")]);
  hand.push(...Object.entries(MATERIAL_DEMOS).map(([k, v]) => [`apps/docs/docs/materials.html ${k}`, v])); // role demos: only the class names are checked here
  // The recipes page links that pack, so its demos may name any recipe, but only one that exists (an unknown one stays
  // unexpanded, and fails here).
  for (const [w, h] of [...sources, ...RESET_EXAMPLES, ...hand]) {
    for (const t of sorted(new Set([...h.matchAll(/class="([^"]*)"/g)].flatMap((m) => split(m[1]))))) {
      const pk = classHome(t);
      if (pk === null) continue;
      if (pk) errors.push(`${w}: class ${t} is in the ${pk} pack (dist/nowind.${pk}.min.css), which the examples don't link. Fix: ${PACK_FIX[pk]}`);
      else errors.push(`${w}: ${undefinedClass(t)}`);
    }
  }
  // An example's style holds only the data properties the utilities read (--w, --x, …).
  const dataProps = new Set([...[...classData().defined].join(" ").matchAll(/\(--([\w-]+)\)/g)].map((m) => m[1]));
  const allowed = sorted(dataProps).map((d) => "--" + d).join(", ");
  for (const [w, h] of sources) {
    for (const st of h.matchAll(/style="([^"]*)"/g)) {
      for (const decl of st[1].split(";").map((d) => d.trim()).filter(Boolean)) {
        const name = decl.split(":")[0].trim();
        if (!name.startsWith("--") || !dataProps.has(name.slice(2)))
          errors.push(`${w}: style sets ${name}, but an example's style may hold only the data properties the utilities read (${allowed}). Fix: a class for the look, a data property for where a mark sits.`);
      }
    }
  }
  errors.push(...defaultsGapAudit(sources));
  const [findings, unclassified] = typeAudit(sources);
  errors.push(...findings.map(([w, k, eff, want, lab]) => `${w}: ${k} text is text-${eff}; the size contract wants text-${want}. Fix: the contract's size (sizeContract in nowind-ui/manifests/theme.type-roles.manifest.json). ${lab}`));
  errors.push(...unclassified.map(([w, own, lab]) => `${w}: ${lab} sets text-${own} but has no kind in the size contract. Fix: give it a kind's classes, or let it inherit.`));
  return sorted(new Set(errors));
}

// Each distinct key with its count, the most common first and ties in the order first seen (Counter.most_common).
const mostCommon = (keys) => {
  const seen = new Map();
  for (const k of keys) { const id = JSON.stringify(k); if (seen.has(id)) seen.get(id)[1]++; else seen.set(id, [k, 1]); }
  return [...seen.values()].sort((a, b) => b[1] - a[1]);
};

// The command line: a report, the examples lint over pages (--lint-file) or over the examples (--lint), or else the build.
// Returns the exit code.
export function run(argv) {
  const out = [];
  const print = (line = "") => out.push(line);
  const done = (code) => { if (out.length) process.stdout.write(out.join("\n") + "\n"); return code; };
  if (argv.includes("--behaviour-report")) {
    const g = behaviourAudit(example_sources());
    print(`${g.length} behaviour findings\n`);
    for (const f of g) print(`OFF  ${f[0]}: ${f[1]}: ${f[2]}  ${f[3]}`);
    return done(0);
  }
  for (const [flag, audit, name, width] of [["--paint-report", paintAudit, "paint", 12], ["--geometry-report", geometryAudit, "geometry", 22]]) {
    if (!argv.includes(flag)) continue;
    const g = audit(example_sources());
    print(`${g.length} ${name} findings\n`);
    for (const [[k, prob], c] of mostCommon(g.map((f) => [f[1], f[2].split(" (")[0]]))) print(`  ${String(c).padStart(3)}  ${k.padEnd(width)} ${prob}`);
    print();
    for (const f of g) print(`OFF  ${f[0]}: ${f[1]}: ${f[2]}  ${f[3]}`);
    return done(0);
  }
  if (argv.includes("--type-report")) {
    const [findings, unclassified] = typeAudit(example_sources());
    print(`${findings.length} elements off the size contract, ${unclassified.length} set a size but have no kind\n`);
    for (const [k, n] of mostCommon(findings.map((f) => [f[1], f[2], f[3]]))) print(`  ${k[0].padEnd(13)} is text-${k[1].padEnd(5)} want text-${k[2].padEnd(6)} x${n}`);
    print();
    for (const f of findings) print(`OFF  ${f[0]}: ${f[1]} is text-${f[2]}, want text-${f[3]}  ${f[4]}`);
    for (const u of unclassified) print(`KIND ${u[0]}: text-${u[1]}  ${u[2]}`);
    return done(0);
  }
  if (argv.includes("--lint-file")) {
    const paths = argv.slice(argv.indexOf("--lint-file") + 1).filter((a) => !a.startsWith("--"));
    if (!paths.length) {
      print("usage: node apps/docs/build/templates.mjs --lint-file page.html [more.html …]");
      return done(2);
    }
    const off = paths.filter((p) => !existsSync(p) || !statSync(p).isFile());
    if (off.length) {
      print(`--lint-file: ${off.join(", ")}: not a file; nothing checked. Name each page, or run node packages/tools/src/lint.mjs --page, which searches a folder.`);
      return done(2);
    }
    const { problems, notes } = pageLint(paths.map((file) => ({ file, text: readFileSync(file, "utf8") })));
    if (problems.length) print(problems.join("\n"));
    if (notes.length) print(notes.join("\n"));
    if (!problems.length) print(`${paths.length} file(s): no findings` + (notes.length ? `, ${notes.length} note(s)` : ""));
    return done(problems.length ? 1 : 0);
  }
  if (argv.includes("--lint")) {
    const problems = lint_examples();
    print(problems.join("\n"));
    return done(problems.length ? 1 : 0);
  }
  main();
  return 0;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === realpathSync(process.argv[1])) process.exitCode = run(process.argv.slice(2));
