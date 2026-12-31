#!/usr/bin/env node
// Stamp the Nowind docs templates (designed with the massimo-vignelli agent). Shared parts are defined once here.
// Usage: node apps/docs/build/templates.mjs [output-dir]   (default: apps/docs/docs/)
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, realpathSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, posix } from "node:path";
import { fileURLToPath } from "node:url";

import { installGuides } from "./guide-install.mjs";
import { themeGuides } from "./guide-theme.mjs";
import { agentGuides } from "./guide-agents.mjs";
import { runtimeGuides } from "./guide-runtime.mjs";

import { brandMark, headerActions } from "./home.mjs";
import { compositionRecord } from "./composition-reference.mjs";
import { componentRecord } from "./component-record.mjs";
import { article, markdown, variants } from "./component-reference.mjs";
import { geometry, geometryScript } from "./component-geometry.mjs";
import { picker } from "./component-picker.mjs";
import { navigation } from "./component-nav.mjs";
import { COMPONENTS, CONTROLS_SCRIPT, drawn } from "./component_docs.mjs";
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
const mark = brandMark(readFileSync(join(HERE, "nowind.svg"), "utf8"));
const brand = escape(JSON.parse(readFileSync(join(HERE, "home.json"), "utf8")).identity.home);
const actions = headerActions(JSON.parse(readFileSync(join(ROOT, "packages/components/icons/phosphor.json"), "utf8")).icons);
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
function docsLink(slug) {
  return ["docs/" + slug + ".html", guideBySlug.get(slug)?.title ?? labels[slug]];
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
          "docs/classes.html": "Classes", "docs/roles.html": "Role classes"};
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

// A widget's example is its three trees drawn by tooling/checks/contracts.mjs: small and medium side by side from lg (one column on a phone,
// a small one half the width below lg), large below, so no size is drawn smaller than a widget is.
function _widget_html(w) {
  contract_extras(w["slug"]); // loads the extras, which carry each widget drawn at each size
  const sizes = _EXTRAS["_widgets"][w["slug"]];
  return `<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
  <div>${sizes["small"]}</div>
  <div class="sm:col-span-2">${sizes["medium"]}</div>
  <div class="sm:col-span-2">${sizes["large"]}</div>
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
export const TAB_OFF = ` tabindex="-1"`;

// The full-screen dialog behind the menu button: the sections stay (a strip on a phone, a rail from sm) while
// one section's pages change beside them, in groups. It opens with focus on the current section tab. Its text is the
// page's own tier, so nothing in it is smaller than the body. shared/site.js shows one section's panel at a time.
export function site_map(path) {
  const cur = (section_of(path) || SECTIONS[0][0]);
  // Every line, a section, a heading or a page, is one row of one height, so the rail, the headings and the columns
  // share their baselines, and it is padded, not sized, so a name that wraps grows its row. The row's bottom border is the line hover and the chosen section draw.
  const row = "inline-flex items-center w-fit py-1 border-b-2 border-transparent text-base";
  const gap = `<span class="block py-1 border-b-2 border-transparent select-none" aria-hidden="true">&nbsp;</span>`;
  function link(page) {
    const [pp, label] = page;
    const on = pp === path;
    return `<li class="flex"><a href="${rel(pp, path)}"${(on ? CUR_PAGE : "")} class="${row} no-underline ${(on ? "fg-accent-1-11 border-accent-1-7 font-semibold" : "fg-neutral-11 hover:fg-neutral-12 hover:border-neutral-7 transition-colors")}">${label}</a></li>`.replaceAll((on ? "border-transparent" : "\u0000"), "");
  }
  function ul(pages) {
    return `<ul role="list" class="flex flex-col list-none p-0">${pages.map((x) => link(x)).join("")}</ul>`;
  }
  function groups(name, pages) {
    let lead, widget;
    if (name === "Docs") return docsGroups.map(([name, slugs]) => [name, slugs.map(docsLink)]);
    if (name === "Components") {
      lead = pages.filter((x) => !x[0].startsWith("docs/c-"));
      return [...[["Overview", lead]], ...GROUP_ORDER.map((g) => [g, BY_GROUP.filter((c) => c["group"] === g).map((c) => [`docs/c-${c["slug"]}.html`, c["name"]])])];
    }
    if (name === "Blocks") {
      widget = (x) => x[0] === "docs/widgets-index.html" || x[0].startsWith("docs/w-");
      return [["Page sections", pages.filter((x) => !widget(x))], ["Widgets", pages.filter((x) => widget(x))]];
    }
    return [["", pages]];
  }
  const tabs = SECTIONS.map(([n, _]) => `<button type="button" role="tab" id="site-map-tab-${n.toLowerCase()}" aria-controls="site-map-${n.toLowerCase()}" aria-selected="${(n === cur ? "true" : "false")}"${(n === cur ? " autofocus" : TAB_OFF)} class="${row} justify-start shrink-0 min-h-0 px-0 rounded-none border-x-0 border-t-0 selected:border-accent-1-7 bg-transparent fg-neutral-11 hover:fg-accent-1-11 hover:border-neutral-7 selected:fg-neutral-12 font-semibold cursor-pointer transition-colors">${n}</button>`).join("");
  function panel(n, pages) {
    let size, total, cols, at, run;
    const gs = groups(n, pages);
    let stacks = [];
    if (gs.length === 1) {
      size = Math.max(6, -Math.floor(-pages.length / 3));
      stacks = range(0, pages.length, size).map((i) => ul(pages.slice(i, i + size)));
    } else {
      [total, cols, at, run] = [gs.map(([_, x]) => x.length + 2).reduce((a, b) => a + b, 0), [[], [], []], 0, 0];
      for (const g of gs) {
        size = g[1].length + 2;
        if ((run + size / 2 > total * (at + 1) / 3 && at < 2)) {
          at += 1;
        }
        cols[at].push(`<div class="flex flex-col min-w-0"><h3 class="${row} font-semibold">${g[0]}</h3>${ul(g[1])}</div>`);
        run += size;
      }
      stacks = cols.filter((x) => x.length).map((x) => x.join(gap));
    }
    const body = stacks.map((x) => `<div class="flex flex-col min-w-0">${x}</div>`).join("");
    return `<div role="tabpanel" id="site-map-${n.toLowerCase()}" aria-labelledby="site-map-tab-${n.toLowerCase()}" class="grid grid-cols-1 @md:grid-cols-3 gap-x-3">${body}</div>`;
  }
  return `<dialog id="site-map" aria-labelledby="site-map-title" class="w-full h-dvh max-w-none max-h-none m-0 p-0 border-0 rounded-none bg-neutral-1 fg-neutral-12 overflow-hidden">
<div class="flex flex-col h-full">
  <div class="flex items-center justify-between gap-4 px-6 py-2 border-b border-neutral-5">
    <div class="tier-content"><h2 id="site-map-title" class="text-lg font-semibold">Site map</h2></div>
    <button type="button" commandfor="site-map" command="close" class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm border border-transparent state bg-transparent fg-neutral-12 cursor-pointer transition-colors" aria-label="Close site map"><i class="icon ph ph-x size-8 p-1.5 -m-px"></i></button>
  </div>
  <div class="flex flex-col sm:grid sm:grid-cols-12 sm:gap-x-3 grow min-h-0 px-6">
    <div class="sm:col-span-3 min-w-0 shrink-0 overflow-x-auto scrollbar-none pt-6"><div class="tier-content flex sm:flex-col items-start gap-6 sm:gap-0" role="tablist" aria-label="Sections">${tabs}</div></div>
    <div class="sm:col-span-9 grow min-w-0 min-h-0 overflow-y-auto overscroll-contain pt-6 pb-8" data-site-map-pages><div class="tier-content @container">${SECTIONS.map(([n, pages]) => panel(n, pages)).join("")}</div></div>
  </div>
</div>
</dialog>
`;
}

// The product page reuses the index page's full header, settings popover and site map.
export function top(path) {
  const current = section_of(path);
  const sections = SECTIONS.filter(([name]) => ["Docs", "Components", "Patterns", "Playground"].includes(name))
    .map(([name, pages]) => `<a class="${name === current ? "fg-neutral-12" : "fg-neutral-11 hover:fg-neutral-12"} no-underline font-medium" href="${rel(pages[0][0], path)}"${name === current ? CUR_SEC : ""}>${name}</a>`).join("");
  return `<div class="sticky top-0 z-30">
<header data-home-header class="bg-page border-b border-neutral-5 px-3 sm:px-8 lg:px-10 xl:px-12">
  <div data-home-wrap class="flex items-center py-4 mx-auto max-w-7xl">
    <a data-home-brand href="${rel("index.html", path)}" class="inline-flex items-center gap-1 sm:gap-2 fg-neutral-12 hover:fg-accent-1-11 transition-colors no-underline" aria-label="${brand}">${mark}<span class="font-display font-extrabold text-lg tracking-tight">${brand}</span></a>
    <nav aria-label="Sections" class="hidden lg:flex items-center gap-6 ms-8">${sections}</nav>
    <div class="flex items-center ms-auto gap-1.5 sm:gap-1">
      ${actions}
    </div>
  </div>
</header>
<div id="site-settings" popover class="anchor-bottom-end scope text-chrome w-max p-6 rounded-md bg-neutral-1 fg-neutral-12 border border-neutral-3 shadow-lg">
  <div class="flex flex-col gap-4">
  <div class="flex flex-col gap-1">
    <span class="fg-neutral-11">Theme</span>
    <div class="flex h-8 rounded-sm border-2 border-transparent bg-neutral-3" role="group" aria-label="Theme"><button type="button" data-setting="theme" data-value="light" aria-pressed="false" class="grow inline-flex items-center justify-center h-full ps-1 pe-3.5 gap-0.5 rounded-inner border-0 state bg-transparent hover:fg-neutral-12 pressed:bg-neutral-12 fg-neutral-11 pressed:fg-neutral-1 font-medium cursor-pointer"><i class="icon ph ph-sun"></i><span>Light</span></button><button type="button" data-setting="theme" data-value="dark" aria-pressed="false" class="grow inline-flex items-center justify-center h-full ps-1 pe-3.5 gap-0.5 rounded-inner border-0 state bg-transparent hover:fg-neutral-12 pressed:bg-neutral-12 fg-neutral-11 pressed:fg-neutral-1 font-medium cursor-pointer"><i class="icon ph ph-moon"></i><span>Dark</span></button><button type="button" data-setting="theme" data-value="system" aria-pressed="false" class="grow inline-flex items-center justify-center h-full ps-1 pe-3.5 gap-0.5 rounded-inner border-0 state bg-transparent hover:fg-neutral-12 pressed:bg-neutral-12 fg-neutral-11 pressed:fg-neutral-1 font-medium cursor-pointer"><i class="icon ph ph-desktop"></i><span>System</span></button></div>
  </div>
  <div class="flex flex-col gap-1">
    <span class="fg-neutral-11">Base size</span>
    <div class="flex h-8 rounded-sm border-2 border-transparent bg-neutral-3" role="group" aria-label="Base size"><button type="button" data-setting="size" data-value="12" aria-pressed="false" class="grow inline-flex items-center justify-center h-full px-3.5 rounded-inner border-0 state bg-transparent hover:fg-neutral-12 pressed:bg-neutral-12 fg-neutral-11 pressed:fg-neutral-1 font-medium cursor-pointer"><span>12</span></button><button type="button" data-setting="size" data-value="14" aria-pressed="false" class="grow inline-flex items-center justify-center h-full px-3.5 rounded-inner border-0 state bg-transparent hover:fg-neutral-12 pressed:bg-neutral-12 fg-neutral-11 pressed:fg-neutral-1 font-medium cursor-pointer"><span>14</span></button><button type="button" data-setting="size" data-value="16" aria-pressed="false" class="grow inline-flex items-center justify-center h-full px-3.5 rounded-inner border-0 state bg-transparent hover:fg-neutral-12 pressed:bg-neutral-12 fg-neutral-11 pressed:fg-neutral-1 font-medium cursor-pointer"><span>16</span></button><button type="button" data-setting="size" data-value="18" aria-pressed="false" class="grow inline-flex items-center justify-center h-full px-3.5 rounded-inner border-0 state bg-transparent hover:fg-neutral-12 pressed:bg-neutral-12 fg-neutral-11 pressed:fg-neutral-1 font-medium cursor-pointer"><span>18</span></button></div>
  </div>
  <div class="flex flex-col gap-1">
    <span class="fg-neutral-11">Fluid scale</span>
    <div class="flex h-8 rounded-sm border-2 border-transparent bg-neutral-3" role="group" aria-label="Fluid scale"><button type="button" data-setting="fluid" data-value="on" aria-pressed="false" class="grow inline-flex items-center justify-center h-full px-3.5 rounded-inner border-0 state bg-transparent hover:fg-neutral-12 pressed:bg-neutral-12 fg-neutral-11 pressed:fg-neutral-1 font-medium cursor-pointer"><span>On</span></button><button type="button" data-setting="fluid" data-value="off" aria-pressed="false" class="grow inline-flex items-center justify-center h-full px-3.5 rounded-inner border-0 state bg-transparent hover:fg-neutral-12 pressed:bg-neutral-12 fg-neutral-11 pressed:fg-neutral-1 font-medium cursor-pointer"><span>Off</span></button></div>
  </div>
  <div class="flex flex-col gap-1">
    <span class="fg-neutral-11">Tier</span>
    <div class="flex h-8 rounded-sm border-2 border-transparent bg-neutral-3" role="group" aria-label="Tier"><button type="button" data-setting="tier" data-value="product" aria-pressed="false" class="grow inline-flex items-center justify-center h-full px-3.5 rounded-inner border-0 state bg-transparent hover:fg-neutral-12 pressed:bg-neutral-12 fg-neutral-11 pressed:fg-neutral-1 font-medium cursor-pointer"><span>Product</span></button><button type="button" data-setting="tier" data-value="content" aria-pressed="false" class="grow inline-flex items-center justify-center h-full px-3.5 rounded-inner border-0 state bg-transparent hover:fg-neutral-12 pressed:bg-neutral-12 fg-neutral-11 pressed:fg-neutral-1 font-medium cursor-pointer"><span>Content</span></button><button type="button" data-setting="tier" data-value="brand" aria-pressed="false" class="grow inline-flex items-center justify-center h-full px-3.5 rounded-inner border-0 state bg-transparent hover:fg-neutral-12 pressed:bg-neutral-12 fg-neutral-11 pressed:fg-neutral-1 font-medium cursor-pointer"><span>Brand</span></button></div>
  </div>
  </div>
</div>
</div>
${site_map(path)}`;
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
  const layout = record ? navigation(record, families[record.prefix ?? "c"], mainId) : '<div class="px-6 lg:px-10 xl:px-12">';
  const width = record ? "min-w-0 xl:col-span-10" : "mx-auto max-w-7xl";
  let scripts = "";
  if (record) {
    head_extra += `<link rel="alternate" type="text/markdown" href="${record.file}.md">
<link rel="describedby" type="text/markdown" href="../../llms.txt">
<link rel="stylesheet" href="../shared/component-nav.css">\n`;
    scripts = '<script src="../shared/component-nav.js" defer></script>';
    if (record.script) scripts += `<script type="module">${record.script}</script><script>${geometryScript}</script>`;
  }
  return format(HEAD, { scroll, title: E(meta?.title ?? title), description: E(desc), head_extra: HEAD_EXTRA + head_extra, packs }) + top(path) + layout + `
<main id="${mainId}" class="tier-product ${width}" data-reading>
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
  ["Neutral", '<button type="button" class="inline-flex items-center justify-center h-8 px-4 rounded-sm border border-transparent text-base font-medium bg-neutral-12 fg-neutral-1 state">Save</button>'],
  ["Accent", '<button type="button" class="inline-flex items-center justify-center h-8 px-4 rounded-sm border border-transparent text-base font-medium bg-accent-1-9 fg-accent-1-contrast state">Save</button>'],
];

const RESET_BUTTONS = [
  ["Default", '<button type="submit">Save</button>'],
  ["rounded-none", '<button type="submit" class="rounded-none">Save</button>'],
];

export function guide() {
  const art = [
        readingHead("Guide", "Page layout", "Build a page like this one. Start with a header and a reading column, then add sections that stack on a phone.",
          [["frame","Page frame"], ["grid","Sections"], ["measure","Line length"], ["type","Type"], ["parts","Examples"], ["menu","Search"]]),
        section("frame", "Page frame",
          p("Keep the header in view while the reader scrolls. Give anchor links enough space to land below it."),
          code("page.html", "HTML", `<!doctype html>
<html lang="en" class="scroll-pt-32">
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Box office</title>
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/nowind-ui@__VERSION__/dist/nowind.min.css">
</head>
<body class="bg-page fg-neutral-12">
  <header class="sticky top-0 z-30 bg-page border-b border-neutral-5 px-6 py-4">
    <a href="#shows">Box office</a>
  </header>
  <main id="shows" class="tier-product px-6 py-8">
    <h1 class="text-4xl font-extrabold tracking-tight">This week</h1>
    <p class="max-w-text">Two performances on Saturday.</p>
  </main>
</body>
</html>`),
          p("The Nowind header keeps the menu, search, display settings and GitHub together. Section links belong to each page. Previous and next links follow the article.")),
        section("grid", "Sections",
          p("Add this section after the introduction. At 768px the label takes three columns and the content takes nine. On smaller screens the label moves above the text."),
          ...live("section.html", GUIDE_SECTION)),
        section("measure", "Line length", p("Use <code>max-w-text</code> to limit a paragraph to 68ch. Tables and examples can still use the full width. Try changing the base size in Display settings."), callout("tip", 'See <a href="reference.html#tiers">Tiers</a> to adjust the spacing and type size for a whole region.')),
        section("type", "Type hierarchy", p("Use the page title to name the topic. Section headings help readers scan, and smaller text identifies supporting details."), table(["Size", "Classes", "Used for"], [
                ["Display", "<code>text-4xl font-extrabold font-display tracking-tight</code>", "The page title, once per page"],
                ["Heading", "<code>text-lg font-semibold tracking-tight</code>", "Section headings in the example above"],
                ["Base", "<code>text-base</code>, with <code>font-medium</code> or <code>font-semibold</code>", "Prose, subheadings, navigation and buttons"],
                ["Small", "<code>text-sm</code>; kickers <code>text-xs font-mono font-medium uppercase tracking-widest</code>; code <code>text-sm font-mono</code>", "Metadata, table heads, kickers and code"],
            ]), p("Use <code>text-base font-semibold</code> for a subheading within a section.")),
        section("parts", "Callouts, code and tables", p("Use a callout for advice that changes what the reader should do. Label the advice in words so its meaning survives without color."), callout("note", "Keep a code sample close to the result it produces."), code("callout.html", "HTML", `
<aside role="note" class="flex gap-1 p-6 border-s-4 border-info-7 bg-info-3">
  <div class="flex flex-col gap-1">
    <span class="text-sm font-medium fg-info-12">Note</span>
    <p class="text-base">Doors open 30 minutes before the show.</p>
  </div>
</aside>`)),
        section("menu", "Search", p("Open Search in the header or press <kbd>⌘K</kbd>, <kbd>Ctrl+K</kbd> or <kbd>/</kbd>. Type a page name, heading or class. Use the arrow keys to choose a result and Enter to open it.")),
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
  return section("radius", "Radius and nesting", p(E(gm["nesting"])), table(["Class", "Value", "Use"], rows), code("nest.html", "HTML", `<div class="rounded-md p-inset border border-neutral-5 bg-neutral-1">
  <button type="button" class="rounded-sm px-4 h-8 bg-neutral-3">Rename</button>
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

export function reference() {
  const art = [
        readingHead("Reference", "Page grid and shell", 'Set the width of a column, the gap between controls or the padding around a page. For a complete example, start with <a href="guide.html">Page layout</a>.',
          [["grid","Grid"], ["spacing","Spacing"], ["tiers","Tiers"], ["radius","Corners"], ["lengths","Lengths"], ["breakpoints","Breakpoints"]]),
        section("grid", "Page grid", p("Grid columns are <code>grid-cols-1</code> to <code>grid-cols-12</code> with <code>col-span-*</code>. These classes set the space between and around them."), table(["Class", "Declaration", "Derived from"], [
                ["<code>gap-grid</code>", "<code>gap: var(--grid-gutter)</code>", "2 × margin"],
                ["<code>gap-x-grid</code>", "<code>column-gap: var(--grid-gutter)</code>", "2 × margin"],
                ["<code>p-grid-inset</code>", "<code>padding: var(--grid-inset)</code>", "Half a gutter"],
                ["<code>px-grid</code>", "<code>padding-inline: var(--grid-margin-regular)</code>", "One slot"],
                ["<code>px-grid-compact</code>", "<code>padding-inline: var(--grid-margin-compact)</code>", "The larger of a gutter and half a slot"],
            ]), code("grid.html", "HTML", `
<div class="grid grid-cols-4 md:grid-cols-12 gap-3 px-6">
  <div class="col-span-4 md:col-span-8">Content</div>
  <div class="col-span-4 md:col-span-4">Aside</div>
</div>`)),
        section("spacing", "Spacing by job", p("Every length on the page is a space step, so it follows the base size and the tier. Pick the step by what the box is."), table(["Classes", "Use", "At 16px"], [
                ["<code>p-6</code>", "Card, panel or sidebar", "24px"],
                ["<code>p-8</code>", "Dialog or page content area", "32px"],
                ["<code>gap-1</code>", "Label to control, control to help", "4px"],
                ["<code>gap-3</code>", "Controls side by side; the gutter between columns", "12px"],
                ["<code>gap-4</code>", "Field to field", "16px"],
                ["<code>gap-6</code>", "Before a new section", "24px"],
                ["<code>w-1/4</code>", "An app shell's sidebar", "a quarter"],
                ["<code>max-w-text</code>", "A reading column, a command palette", "68ch"],
            ], ["left", "left", "right"]), callout("note", `The role classes (<code>p-surface</code>, <code>gap-field</code>, <code>w-sidebar</code> and the rest) still ship for authors who want a length that names its job; the <a href="roles.html">role class list</a> has them. This site uses the steps.`)),
        section("tiers", "Tiers", p("A tier changes the rhythm of a whole region. Every length inside it recomputes."), table(["Class", "Base size", "Page and section spacing"], [
                ["<code>tier-product</code>", "Unchanged", "× 1"],
                ["<code>tier-content</code>", "+ 2px", "× 1.5"],
                ["<code>tier-brand</code>", "+ 4px", "× 2"],
            ]), code("tier.html", "HTML", `
<article class="tier-content flex flex-col gap-6 py-8 max-w-text">
${TIER_CONTENT}
</article>`)),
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

export function changelog() {
  let badge, body, lis, label;
  const toc_items = RELEASES.map(([v, ..._]) => ["v" + v.replaceAll(".", "-"), v]);
  const blocks = [readingHead("Changelog", "Release notes", "Check what changed before you update. A version in your stylesheet link keeps your page on that release until you change it.", [["pin", "Pin a release"], ...toc_items])];
  blocks.push(section("pin", "Pin a release", code("index.html", "HTML", coreLink),
    p('For optional fonts, see <a href="docs-home.html#start">Get started</a>.')));
  for (const [v, date, latest, intro, groups] of RELEASES) {
    badge = (latest ? `
 <span class="inline-flex items-center w-fit h-6 px-2 rounded-full border border-transparent bg-accent-1-9 fg-accent-1-contrast text-sm font-semibold"><span>Latest</span></span>` : "");
    body = intro.map((t) => p(t));
    for (const [g, entries] of groups) {
      if (g) {
        body.push(subhead(g));
      }
      lis = [];
      for (const [name, text, nested] of entries) {
        const more = nested.length ? `<ul class="flex flex-col gap-1 ps-6 list-disc text-base">${nested.map((t) => `<li class="break-words">${t}</li>`).join("")}</ul>` : "";
        if (name) {
          lis.push(`                <li class="flex flex-col gap-1 max-w-text"><span class="text-sm font-semibold fg-neutral-11">${name}</span><p class="text-base break-words">${text}</p>${more}</li>`);
        } else {
          lis.push(`                <li class="${more ? "flex flex-col gap-1 " : ""}max-w-text"><p class="text-base break-words">${text}</p>${more}</li>`);
        }
      }
      body.push(`<ul role="list" class="flex flex-col gap-4">
` + lis.join("\n") + "\n              </ul>");
    }
    label = `<h2 class="text-base font-semibold">${v}</h2>
              <time datetime="${date}" class="text-sm fg-neutral-11">${date}</time>${badge}`;
    blocks.push(block("v" + v.replaceAll(".", "-"), label, ...body));
  }
  const art = blocks.join("\n        ");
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
              <summary class="inline-flex items-center gap-1 py-2 cursor-pointer hover:fg-accent-1-11"><i aria-hidden="true" class="icon ph ph-caret-down p-0.5 transition group-open:rotate-180"></i>${links.length - 8} more</summary>
              <div class="flex flex-wrap gap-x-5 gap-y-2">${links.slice(8).join("\n")}</div>
            </details>` : ""}
          </nav>`}
        </header>`;
}

function optionalLink(label, file, link) {
  return `<details class="group">
            <summary class="flex items-center gap-1 w-fit text-sm font-mono fg-neutral-11 hover:fg-accent-1-11 cursor-pointer"><i aria-hidden="true" class="icon ph ph-caret-down p-0.5 transition group-open:rotate-180"></i>${label}</summary>
            <div class="pt-2 flex flex-col gap-2">${file === "head.html" ? '<p class="text-base">Add these styles to the <code>&lt;head&gt;</code> once. Paste the example into the body. <a href="docs-home.html#start">Get started</a></p>' : ""}${code(file, "HTML", link)}</div>
          </details>`;
}

function comparison(filename, items, { frame = false } = {}) {
  const cells = items.map(([label, markup], i) => `<div class="flex flex-col items-center gap-3 py-6 min-w-0 bg-neutral-1${i ? " border-s border-neutral-3" : ""}">
              <span class="font-mono text-sm fg-neutral-11">${label}</span>
              ${markup}
            </div>`);
  return [`<div${frame ? " data-example" : ""} class="grid grid-cols-2 rounded-md overflow-hidden">${cells.join("")}</div>`,
          code(filename, "HTML", items.map(([, markup]) => markup).join("\n"))];
}

function featurePage({ slug, title, description, sections }) {
  const links = sections.map(({ id, title }) => [id, title]);
  const parts = sections.map(({ id, title, blocks }) => section(id, title, ...blocks.map(block =>
    typeof block === "string" ? p(block) : block.html ? block.html : code(block.file, block.lang, block.source))));
  return doc_page(slug + ".html", title, [
    readingHead("Guides", title, description, links, ["docs-home.html", "Docs"]),
    ...parts,
  ].join("\n"));
}

export function docs_home() {
  const features = guides.map(({ slug, title, icon, description }) =>
    directoryCard(slug + ".html", icon, title, description)).join("\n");
  const entries = [
        ["widgets-index.html", "ph-squares-four", "Widgets", "Compare a widget at three sizes."],
        ["roles.html", "ph-text-t", "Role classes", "Find the classes that apply a type or color role."],
        ["resets.html", "ph-magic-wand", "Resets and defaults", "See what plain HTML looks like and change one button."],
        ["colour.html", "ph-swatches", "Color", "Pick a fill and the text color that goes with it."],
        ["components-index.html", "ph-squares-four", "Components", "Find a button, field, table or dialog."],
        ["classes.html", "ph-list-bullets", "Utilities", "Look up a utility and the CSS it applies."],
        ["patterns-index.html", "ph-stack", "Patterns", "Put components together in a sign-in form or filter."],
        ["blocks-index.html", "ph-layout", "Blocks", "Start with a header, a dashboard or a whole page."],
        ["guide.html", "ph-book-open", "Page layout", "Build a page like this one on a 12-column grid."],
        ["reference.html", "ph-grid-four", "Layout reference", "Check the grid, shell, level and tier classes."],
    ];
  const cards = entries.map(entry => directoryCard(...entry)).join("\n");
  const counts = JSON.parse(readFileSync(join(ROOT, "packages/core/generated/nowind.manifest.json"), "utf8"))["counts"];
  const roles = JSON.parse(readFileSync(join(ROOT, "packages/core/src", "theme", "theme.type-roles.manifest.json"), "utf8"))["roles"];
  const palettes = JSON.parse(readFileSync(join(ROOT, "packages/core/src", "theme", "theme.colors.manifest.json"), "utf8"))["palettes"];
  const figures = [[`${thousands(counts["classes"])}`, "utility classes"], [`${thousands(counts["hover"])}`, "hover variants"],
               [`${thousands(counts["state"])}`, "state variants"], [`${thousands(counts["group"])}`, "group variants"],
               [`${thousands(counts["responsive"])}`, "breakpoint variants"], [String(roles.length), "type roles"], [String(Object.keys(palettes).length), "color palettes"]];
  const figs = figures.map(([n, l]) => `            <div class="flex items-baseline justify-between gap-3 py-3 border-b border-neutral-5">
              <dt class="text-base fg-neutral-11">${l}</dt><dd class="text-xl font-bold font-display tracking-tight tabular-nums">${n}</dd>
            </div>`).join("\n");
  const art = [
        readingHead("Nowind · __VERSION__", "Documentation", "Link one stylesheet. The same classes work in HTML you write, a template renders or an agent generates.", [["start", "Get started"], ["guides", "Guides"], ["sections", "Browse Docs"], ["inside", "What’s included"]]),
        section("start", "Get started",
          p("Paste this link into the <code>&lt;head&gt;</code> of your page. It pins Nowind to version __VERSION__."),
          code("index.html", "HTML", coreLink),
          optionalLink("Optional fonts", "fonts.html", `<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/nowind-ui@__VERSION__/dist/nowind.fonts.css">`),
          p('Copy a <a href="c-button.html">button example</a> into the body. Open the page in your browser. No build step required.'),
          p('For generated UI, give your agent <a href="../../packages/nowind-ui/agents.json">agents.json</a>. It points to the available classes and theme tokens.')),
        section("guides", "Guides", `<div class="grid grid-cols-1 md:grid-cols-2 gap-3">
${features}
          </div>`),
        section("sections", "Browse Docs", `<div class="grid grid-cols-1 md:grid-cols-2 gap-3">
${cards}
          </div>`),
        section("inside", "What’s included", `<dl class="flex flex-col max-w-text">
${figs}
          </dl>`, `<p class="text-sm fg-neutral-11">These counts come from the class, type and color manifests for this release.</p>`),
    ].join("\n        ");
  return doc_page("docs-home.html", "Overview", art);
}

export function index() {
  // live grid strip
  const cols = range(1, 13).map((n) => ` <div class="col-span-1 py-3 bg-accent-1-3 fg-accent-1-11 text-sm font-semibold text-center">` + String(n) + "</div>").join("\n");
  const grid_strip = `<div class="grid grid-cols-4 md:grid-cols-12 gap-3" aria-hidden="true">
${cols}
          </div>`;
  const frame_diagram = `<div class="rounded-md overflow-hidden border border-neutral-5" role="img" aria-label="One header above two sections. Labels use three columns and content uses nine.">
            <div class="flex flex-wrap justify-between gap-2 px-4 py-3 border-b border-neutral-5 text-sm font-semibold"><span>NOWIND</span><span>Menu · Search · Settings · GitHub</span></div>
            <div class="grid grid-cols-12 border-b border-neutral-5">
              <div class="col-span-3 p-4 text-sm font-semibold">label · 3</div>
              <div class="col-span-9 p-4 text-sm font-semibold fg-neutral-11">content · 9</div>
            </div>
            <div class="grid grid-cols-12">
              <div class="col-span-3 p-4 text-sm font-semibold">label · 3</div>
              <div class="col-span-9 p-4 text-sm font-semibold fg-neutral-11">content · 9</div>
            </div>
          </div>`;
  const type_rows = [
        [`<span class="text-4xl font-extrabold font-display tracking-tight">Aa</span>`, "Display", "<code>text-display-sm</code>", "<code>--text-4xl</code>", "Page title"],
        [`<span class="text-xl font-bold font-display tracking-tight">Aa</span>`, "Heading", "<code>text-heading-md</code>", "<code>--text-xl</code>", "Section heading"],
        [`<span class="text-base">Aa</span>`, "Base", "<code>text-body-md</code> · <code>text-subtitle</code> · <code>text-title-sm</code>", "<code>--text-base</code>", "Prose, subheads, nav, buttons"],
        [`<span class="text-sm">Aa</span>`, "Small", "<code>text-caption</code> · <code>text-label</code> · <code>text-kicker</code> · <code>text-mono-sm</code>", "<code>--text-sm</code>", "Metadata, labels, code"],
    ];
  const parts = [
        ["Header", "A sticky wrapper with <code>top-0 z-30</code> keeps navigation in view."],
        ["Menu", "A <code>commandfor</code> button opens the site map dialog."],
        ["Search", "A <code>size-8</code> icon button opens the search dialog."],
        ["Main grid", "<code>px-6 lg:px-10 xl:px-12</code> around a <code>tier-product mx-auto max-w-7xl</code> main, inner <code>grid grid-cols-12 gap-x-3</code>"],
        ["Page head", "The title uses <code>text-4xl font-extrabold font-display tracking-tight</code>. Section links follow the introduction."],
        ["Block", "<code>col-span-12 grid grid-cols-12 gap-x-3 pt-4 pb-12 border-t border-neutral-5</code>; label <code>md:col-span-3</code>, content <code>md:col-span-9</code>"],
        ["Callout", "<code>flex gap-1 px-2 md:px-4 py-3 border-s-4 border-info-7 bg-info-3</code>"],
        ["Code block", "<code>figure</code> with <code>rounded-md border border-neutral-3 bg-neutral-2</code>; <code>pre</code> with <code>px-5 py-3 overflow-x-auto whitespace-pre text-sm font-mono tabular-nums</code>"],
        ["Table", "Box <code>rounded-md border border-neutral-5 overflow-x-auto</code>; <code>th</code> <code>px-4 py-3 border-b border-neutral-5 text-sm font-semibold</code>; <code>td</code> <code>px-4 py-3 border-b border-neutral-5 break-words</code>, <code>ps-5</code> and <code>pe-5</code> at the outer sides, code in cells <code>whitespace-normal break-all</code>"],
        ["Previous and next", "<code>grid grid-cols-1 sm:grid-cols-2 gap-3</code>; each <code>p-6 rounded-md border border-neutral-5 hover:border-neutral-7</code>"],
        ["Footer", "<code>flex flex-col md:flex-row gap-1 px-6 py-6 border-t border-neutral-5</code>, its text <code>text-sm fg-neutral-11</code>"],
    ];
  const tpls = [
        ["docs-home.html", "Overview", "Start with the stylesheet, then choose a topic."],
        ["guide.html", "Guide", "Build a page with sections that stack on a phone."],
        ["reference.html", "Reference", "Find the classes for a layout and see what each one sets."],
        ["c-button.html", "Component", "Compare examples, copy the markup and look up the classes."],
        ["changelog.html", "Release notes", "Choose a version and review its changes."],
    ];
  const tpl_list = tpls.map(([h, t, d]) => `            <li><a href="${h}" class="group flex items-center justify-between gap-3 py-4 border-b border-neutral-5 no-underline fg-neutral-12 hover:fg-accent-1-11 transition-colors"><span class="flex flex-col gap-1"><span class="text-base font-semibold">${t}</span><span class="text-base fg-neutral-11 group-hover:fg-neutral-12 transition-colors">${d}</span></span><i class="icon ph ph-arrow-right fg-neutral-11 group-hover:fg-neutral-12 transition-colors"></i></a></li>`).join("\n");
  const art = [
        readingHead("Docs", "About these templates", "Choose a layout for a guide, a reference page or a working example. These pages use the same utilities as the examples they show.",
          [["templates","Templates"], ["purpose","Purpose"], ["frame","Page frame"], ["grid","Grid"], ["type","Type"], ["colour","Color"], ["parts","Classes"], ["limits","Limits"]]),
        section("templates", "The templates", `<ul role="list" class="flex flex-col border-t border-neutral-5">
${tpl_list}
          </ul>`),
        section("purpose", "Purpose", p("A guide should leave you with something you can try. A reference should take you to a specific class or token. A component page shows what the HTML produces.")),
        section("frame", "Page frame", frame_diagram, p("The header takes you anywhere on the site. The links under the introduction jump to sections on the current page.")),
        section("grid", "The grid", grid_strip, p("At 768px and above, the section title spans three of twelve columns. Its content takes the other nine. On narrower screens, each takes the full row.")),
        section("type", "Type scale", p("Compare the title, section heading, body and supporting text."), table(["Sample", "Size and use", "Classes"], type_rows.map(([smp, size, cls, tok, use]) => [smp, `${size}<br><span class="text-sm fg-neutral-11">${use}, ${tok}</span>`, cls])), p("Three faces carry everything: Inter for text, Inter Tight for display and headings, Paper Mono for controls, code and kickers. Nowind has no serif, so these pages have none.")),
        section("colour", "Color and form", p('One accent draws attention to links and focus. Thin rules separate sections. See <a href="colour.html">Color</a> for the palette and role names.')),
        section("parts", "Which classes make which part", table(["Part", "Classes"], parts)),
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

export const CLASS_FILTER = `<script>
{
  const input = document.getElementById("class-filter"), count = document.getElementById("class-count");
  const sections = [...document.querySelectorAll("[data-classes]")];
  const groups = document.getElementById("groups");
  const clear = document.getElementById("clear-filter");
  const empty = document.getElementById("no-matches");
  function filter() {
    const q = input.value.trim().toLowerCase();
    let shown = 0;
    for (const section of sections) {
      let n = 0;
      for (const row of section.querySelectorAll("[data-row]")) {
        row.hidden = !!q && !row.firstElementChild.textContent.toLowerCase().includes(q) && !row.children[1].textContent.toLowerCase().includes(q);
        if (!row.hidden) n++;
      }
      section.hidden = !n;
      section.querySelector("[data-group-count]").textContent = n + (n === 1 ? " class" : " classes");
      shown += n;
    }
    groups.hidden = !!q;
    clear.hidden = !q;
    empty.hidden = !!shown;
    count.textContent = q ? shown + (shown === 1 ? " match" : " matches") : count.dataset.all;
  }
  input.addEventListener("input", filter);
  clear.addEventListener("click", () => {
    input.value = "";
    filter();
    input.focus();
  });
  const back = document.createElement("a");
  back.href = "#class-filter";
  back.className = "col-span-12 text-sm fg-accent-1-11";
  back.textContent = "Back to filter";
  function revealTarget() {
    back.parentElement?.classList.remove("bg-accent-1-3");
    back.remove();
    const target = document.getElementById(location.hash.slice(1));
    if (target?.closest("[hidden]")) {
      input.value = "";
      filter();
      target.scrollIntoView();
    }
    if (target?.hasAttribute("data-row")) {
      target.classList.add("bg-accent-1-3");
      target.append(back);
    }
  }
  window.addEventListener("hashchange", revealTarget);
  window.addEventListener("pageshow", () => {
    if (input.value) filter();
    revealTarget();
  });
}
</script>
`;

export const PACK_FIX = {
    "roles": "write the utilities it stands for (a palette step, a numeric space step, a text size and weight); role classes are for authors who link the roles pack.",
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
           "Choose a class by what it does. For example, <code>p-surface</code> uses your theme’s padding for a container. Link the roles pack after Nowind for classes marked “roles pack”.",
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
    return `            <li id="${class_id(k)}" data-row class="relative scroll-mt-24 grid grid-cols-12 items-center gap-x-3 min-h-12 ps-14 pe-3 py-2${index ? " border-t border-neutral-5" : ""}">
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
      rows_html.push(`            <li id="${class_id(k)}" data-row class="scroll-mt-24 grid grid-cols-12 gap-x-3 gap-y-1 px-4 py-3 border-t border-neutral-5">${cells.join("")}</li>`);
    }
    sections.push(block(sid, heading, `<ul role="list" class="rounded-md border border-neutral-5 overflow-hidden">
            <li aria-hidden="true" class="grid grid-cols-12 gap-x-3 px-4 py-3 bg-neutral-2">${head_row}</li>
${rows_html.join("\n")}
          </ul>`, { attrs: " data-classes" }));
  }
  const head = readingHead(kicker_name, title_, `${what} See also <a href="${other}">${other_title}</a>.`,
    [["filter", "Filter"], ["groups", "Class groups"]]);
  const search = `<div id="filter" class="col-span-12 flex flex-col gap-3 pb-5">
          ${role ? optionalLink("Link the roles pack", "roles.html", `<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/nowind-ui@__VERSION__/dist/nowind.roles.min.css">`) : ""}
          <div class="flex flex-wrap items-center gap-2">
            <input id="class-filter" type="search" placeholder="Class or declaration" aria-label="Filter classes" class="grow min-w-0 h-8 px-4 rounded-sm border border-neutral-5 hover:border-neutral-7 bg-neutral-2 text-base transition-colors">
            <button type="button" hidden id="clear-filter" class="h-8 px-4 border border-transparent rounded-sm bg-neutral-3 state text-base font-medium">Clear</button>
            <span id="class-count" data-all="${total} classes" aria-live="polite" class="text-sm fg-neutral-11 whitespace-nowrap">${total} classes</span>
          </div>
          <p id="no-matches" hidden class="text-base">Try a shorter name or clear the filter to browse all groups.</p>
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
  return doc_page(fname, title_, art, { packs }).replace("</body>", () => CLASS_FILTER + "</body>");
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
            <span class="text-sm fg-neutral-11">Text on step 9: ${light[0] === light[1] ? `${light[0]} in both modes` : light.join(", then ")} (<code>fg-${name}-contrast</code>)</span>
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
          [["solid", "Button colors"], ["palettes", "Palettes"], ["roles", "Roles"], ["classes", "Classes"], ["modes", "Light and dark"]]),
        section("solid", "Button colors",
          p('A primary button uses a neutral fill. For a button in your brand color, pair the accent fill with its matching text color.'),
          ...comparison("solid.html", COLOR_BUTTONS),
          p('Step 9 is the solid fill in each accent palette. The circle marks it below. See <a href="c-button.html#accent">accent buttons</a> for the full example.')),
        section("palettes", "Palettes", p(`${Object.keys(cm["palettes"]).length} palettes. Use steps 1–2 for backgrounds, 3–5 for fills, 6–8 for borders, 9–10 for solid colors and 11–12 for text. Each palette also has 12 alpha steps for transparency.`), p('For the installed stylesheet, start with <a href="themes.html">theme overrides</a>. This site previews <a href="palette-seeds.html">palette seeds</a> from the repository. Set <code>--accent-1-seed: teal</code> on <code>:root</code> or scope it to a <code>palette</code> region.'), ...ramps),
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
  const sizes = ty["sizes"].map((t) => [`<code>text-${t["token"].slice(7)}</code>`, `<span class="text-${t["token"].slice(7)}">Aa</span>`, `${t["minPx"]}–${t["maxPx"]}px`, String(t["lineHeight"])]);
  const roles = tr["roles"].map((r) => [`<code>text-${r["role"].slice(2)}</code>`, `<code>${E(r["size"])}</code>`, String((r["weight"] ?? "")), E((r["use"] ?? ""))]);
  const num = (t) => fmtG(t["multiplier"] * 4);
  const space = sp["sizes"].map((t) => [`<code>${num(t)}</code>`, `<code>p-${num(t)}</code> · <code>gap-${num(t)}</code> (named <code>p-${t["token"].slice(8)}</code>)`, `${t["multiplier"]} × F`, `${t["minPx"]}–${t["maxPx"]}px`]);
  const faces = ul(ty["faces"].map((f) => `<code>${E(f["token"])}</code>: ${E(f["use"])}`));
  const toc = [["sizes", "Type sizes"], ["contract", "Where each size goes"], ["roles", "Type roles"], ["faces", "Faces"], ["space", "Space"]];
  const art = [
        readingHead("Docs", "Type and space", "Resize the window to see type and spacing change together. Use a size for a single element or a role to share a style across a page.", toc),
        section("sizes", "Type sizes", p("Each <code>text-*</code> size includes a line height. Compare the samples here with the same page at a different width."), table(["Class", "Sample", "Size", "Line height"], sizes)),
        section("contract", "Where each size goes",
          p("Keep the amount easy to spot. Use a smaller line for the billing period and regular text for the details."),
          ...live("price.html", PRICE_EXAMPLE),
          table(["Kind", "Identified by", "Size", "Icon"], tr["sizeContract"]["kinds"].filter((k) => k["status"] === "decided").map((k) => [E(k["kind"]), E(k["identify"]), E(k["size"]), E(k["icon"])])), p(tr["sizeContract"]["rules"].map((r) => E(r)).join(" "))),
        section("roles", "Type roles", p('A type role sets size, weight, font and line height together. <a href="roles.html#filter">Link the roles pack</a> after Nowind to use these classes.'), table(["Class", "Size", "Weight", "Use"], roles)),
        section("faces", "Faces", faces),
        section("space", "Space", p("Space steps are a multiple of F, the base size: fluid at the page's root, and 1em inside a <code>.scope</code> or a tier, so a region with its own font size spaces itself to match. Every padding, margin and gap class takes these steps, by number: <code>--spacing</code> is a quarter of F, so <code>p-6</code> is 6 × <code>--spacing</code>, Tailwind's unit. The named classes (<code>p-md</code>) stay as aliases; the examples use the numbers."), table(["Step", "Classes", "Value", "Size"], space)),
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
          </div>`, code(name, "HTML", html_)];
}

// A whole classless page, rendered in its own document (a page's main can't sit inside the docs page's main),
// linking the same stylesheets and following the docs page's colour mode and root size.
export function live_page(name, html_, height) {
  const doc = `<!doctype html><html><head><meta charset="utf-8">` + ["packages/core/src/fonts.css", "packages/core/src/theme.css", "packages/core/generated/reset.css", "packages/core/generated/defaults.css"].map((f) => `<link rel="stylesheet" href="../../${f}">`).join("") + iconLinks(html_).join("") + `<script>(function(){try{var p=parent.document.documentElement,d=document.documentElement;function s(){if(p.dataset.colorMode)d.dataset.colorMode=p.dataset.colorMode;else delete d.dataset.colorMode;d.style.fontSize=p.style.fontSize;d.style.setProperty("--fluid",p.style.getPropertyValue("--fluid"))}s();new MutationObserver(s).observe(p,{attributes:true})}catch(e){}})()</script>` + "</head><body>" + html_ + "</body></html>";
  const srcdoc = doc.replaceAll("&", "&amp;").replaceAll(`"`, "&quot;");
  return [...requirements(html_), `<div class="rounded-md border border-neutral-5 overflow-hidden">
<iframe title="${name}" class="block w-full border-0" height="${height}" srcdoc="${srcdoc}"></iframe>
          </div>`, code(name, "HTML", html_)];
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
    <input class="relief-field h-8 px-4 rounded-sm border bg-neutral-1 text-base font-medium w-full" placeholder="name@example.com" aria-label="Email">
    <div class="flex flex-wrap gap-3">
      <button class="relief-raised-solid inline-flex items-center h-8 px-4 rounded-sm border border-transparent bg-neutral-12 state fg-neutral-1 text-base font-medium cursor-pointer"><span>Invite</span></button>
      <button class="relief-raised inline-flex items-center h-8 px-4 rounded-sm border bg-neutral-3 state fg-neutral-12 text-base font-medium cursor-pointer"><span>Later</span></button>
    </div>
  </div>`;
}

export const MATERIAL_DEMOS = {
    "materials": `<div class="absolute inset-0 bg-neutral-2 fg-accent-1-9 bg-dots bg-dots-xs" aria-hidden="true"></div>
<div class="relative grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
` + ["flat", "physical", "frosted", "glass", "outline"].map((m) => _material_card(m)).join("\n") + "\n</div>",
    "reliefs": `<div class="material-physical p-6 rounded-md relief-ground bg-neutral-1 border border-neutral-3 max-w-form space-y-4">
  <span class="block text-sm fg-neutral-11">relief-ground: the panel others sit on</span>
  <input class="relief-field h-8 px-4 rounded-sm border bg-neutral-1 text-base font-medium w-full" placeholder="relief-field: cut into the ground" aria-label="Field">
  <div class="flex flex-wrap gap-3">
    <button class="relief-raised-solid inline-flex items-center h-8 px-4 rounded-sm border border-transparent bg-neutral-12 state fg-neutral-1 text-base font-medium cursor-pointer"><span>relief-raised-solid</span></button>
    <button class="relief-raised inline-flex items-center h-8 px-4 rounded-sm border bg-neutral-3 state fg-neutral-12 text-base font-medium cursor-pointer"><span>relief-raised</span></button>
  </div>
  <div class="relief-recessed flex flex-wrap items-center gap-1 p-inset rounded-sm border border-transparent bg-neutral-2">
    <span class="relief-raised inline-flex items-center h-6 px-2.5 rounded-xs border bg-neutral-1 fg-neutral-12 text-sm"><span>relief-recessed: a tray</span></span>
    <span class="relief-raised inline-flex items-center h-6 px-2.5 rounded-xs border bg-neutral-1 fg-neutral-12 text-sm"><span>holds raised parts</span></span>
  </div>
  <span class="relief-etched flex items-center h-8 px-4 rounded-sm border border-transparent bg-neutral-2 fg-neutral-12 text-base"><span>relief-etched: a value shown in review</span></span>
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
    ["buttons", "Buttons", "<code>btn</code> takes a tone; <code>icon-btn</code> holds one icon and an <code>aria-label</code>. A leading icon is a cell as tall as the button: add <code>ps-0</code> to the button and <code>size-8 p-1.5 -ms-px</code> to the icon.",
     `<div class="flex flex-wrap gap-3">
  <button class="btn btn-primary ps-0"><i class="icon ph ph-check size-8 p-1.5 -ms-px"></i><span>Save</span></button>
  <button class="btn btn-secondary"><span>Cancel</span></button>
  <button class="btn btn-soft"><span>Soft</span></button>
  <button class="btn btn-ghost"><span>Ghost</span></button>
  <button class="btn btn-danger ps-0"><i class="icon ph ph-trash size-8 p-1.5 -ms-px"></i><span>Delete</span></button>
  <button class="icon-btn btn-secondary" aria-label="Settings"><i class="icon ph ph-gear"></i></button>
</div>`],
    ["sizes", "Sizes", "A size goes with its base class: <code>btn btn-lg</code>, <code>icon-btn icon-btn-lg</code>, <code>field field-lg</code>. Medium is the base on its own. Each takes <code>sm</code> and <code>lg</code>: the base scaled by its height (28 and 36px at a 16px base), padding, icon box and corner included.",
     `<div class="flex flex-col gap-6">
  <div class="flex flex-wrap items-center gap-3">
    <button class="btn btn-sm btn-secondary"><span>Small</span></button>
    <button class="btn btn-secondary"><span>Medium</span></button>
    <button class="btn btn-lg btn-secondary"><span>Large</span></button>
  </div>
  <div class="flex flex-wrap items-center gap-3">
    <button class="icon-btn icon-btn-sm btn-secondary" aria-label="Settings"><i class="icon ph ph-gear"></i></button>
    <button class="icon-btn btn-secondary" aria-label="Settings"><i class="icon ph ph-gear"></i></button>
    <button class="icon-btn icon-btn-lg btn-secondary" aria-label="Settings"><i class="icon ph ph-gear"></i></button>
  </div>
  <div class="flex flex-col gap-3 max-w-form">
    <div class="field field-sm px-3.5"><input aria-label="Small" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12" placeholder="Small"></div>
    <div class="field px-4"><input aria-label="Medium" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12" placeholder="Medium"></div>
    <div class="field field-lg px-4.5"><input aria-label="Large" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12" placeholder="Large"></div>
  </div>
</div>`],
    ["small", "Segments", "<code>segment</code> sits only inside a <code>segmented</code> group.",
     `<div class="flex flex-wrap items-center gap-4">
  <div class="segmented" role="group" aria-label="Range">
    <button class="segment" aria-pressed="true"><span>Day</span></button>
    <button class="segment" aria-pressed="false"><span>Week</span></button>
    <button class="segment" aria-pressed="false"><span>Month</span></button>
  </div>
</div>`],
    ["fields", "Fields and badges", "<code>field</code> is the box; the input inside stays bare. Give the box its side padding: <code>px-4</code> around text, <code>ps-0 pe-4</code> with a leading icon cell. Wrap a badge's text in a <code>span</code>.",
     `<div class="flex flex-col gap-6 max-w-form">
  <div class="flex flex-col gap-2">
    <label for="cv-email" class="text-sm font-medium">Email</label>
    <div class="field ps-0 pe-4">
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
    ["cards", "Cards", "<code>card</code> pads and rounds; lay its content out with utilities.",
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
        readingHead("Docs", "Resets", "Nowind resets the browser’s styles, then gives plain HTML elements like buttons and fields a shape, spacing and color.",
          [["reset", "Reset"], ["override", "Overrides"], ["defaults", "Defaults"], ["page", "Pages"], ["dialog", "Dialogs"], ["layers", "Layers"], ["tokens", "Tokens"]]),
        section("reset", "The reset",
          p("Start with a plain submit button. Add <code>rounded-none</code> to square its corners."),
          ...comparison("buttons.html", RESET_BUTTONS, { frame: true }),
          p('The reset removes the browser’s button padding and background. The defaults give both buttons their primary fill. Only the corners change. <a href="c-button.html">See all button styles</a>.')),
        section("override", "Override a default",
          p("For rounder corners on all buttons, set <code>--button-radius</code> on the root. Move the same rule to a form to change only its buttons."),
          code("theme.css", "CSS", `:root {
  --button-radius: var(--radius-lg);
}`),
          p("The button with <code>rounded-none</code> stays square. Its utility takes precedence over the default that reads this token.")),
        section("defaults", "Element defaults",
          p("These examples use plain HTML. Headings, links, tables and inputs pick up your theme without any classes."),
          ...live("bare.html", BARE_DEMO, { role_demo: true }),
          subhead("Forms and messages"),
          p("A form stacks its fields. A <code>small</code> element after a field becomes help text. Group buttons with <code>role=&quot;group&quot;</code> and use <code>aria-pressed</code> to show a selection."),
          p("Use <code>role=&quot;status&quot;</code> for an update and <code>role=&quot;alert&quot;</code> for an urgent message. Set <code>data-tone</code> on a button or note to change its color."),
          ...live("defaults.html", DEFAULTS_DEMO)),
        section("page", "Pages", p("A plain <code>main</code> centers the page and spaces its sections. A header places the title and actions at opposite ends. Wrap a table in its own <code>div</code> so it can scroll on narrow screens."), ...live_page("page.html", PAGE_DEMO, 520)),
        section("dialog", "Dialogs", p("Open the dialog to see its default width, padding and shadow. The actions sit at the end of the row."), ...live("dialog.html", DIALOG_DEMO)),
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
        readingHead("Docs", "Recipes", "Use a recipe when you repeat the same set of utilities. Add a utility to change one detail, such as the radius of a button.",
          [["link","Setup"], ...RECIPE_DEMOS.map(([id, label]) => [id, label]), ["defaults","Defaults"], ["all","All recipes"]]),
        section("link", "Load recipes", p('Link the recipes pack after the <a href="docs-home.html#start">core stylesheet</a>. The examples below use both files.'), code("index.html", "HTML", `<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/nowind-ui@__VERSION__/dist/nowind.min.css">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/nowind-ui@__VERSION__/dist/nowind.recipes.min.css">`)),
        ...demos,
        section("defaults", "Element defaults", p(`For markup with no classes at all, the <a href="resets.html#defaults">Resets</a> page shows the <code>defaults</code> layer, which styles bare buttons, fields and tables from overridable tokens.`)),
        section("all", "Every recipe", p("Every class and the utility stack it is. A size lists only the classes it swaps in for the base's medium size. A utility on the element overrides any part: <code>btn btn-primary rounded-full</code> is a pill."), table(["Class", "Recipe", "Use"], rows)),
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
        readingHead("Docs", "States and variants", "A variant applies a utility when a condition is true. Check a box or resize an example to see which class takes effect.",
          [["native","Native controls"], ["selected","ARIA states"], ["groups","Groups"], ["breakpoints","Breakpoints"], ["containers","Containers"], ["layer","State layer"], ["motion","Motion"], ["indicators","Indicators"], ["states","Reference"]]),
        section("native", "Checked, invalid and disabled", p("Check the box or change the switch. The browser updates the state, and the matching variant styles the control."), ...live("native.html", STATE_DEMOS["native"])),
        section("selected", "Selected, pressed and current", p("Tabs read <code>aria-selected</code>, segments <code>aria-pressed</code>, the current page <code>aria-current</code>. Hover any of them: a chosen item never looks hovered."), ...live("selected.html", STATE_DEMOS["selected"])),
        section("groups", "Group variants", p("Put <code>group</code> on a parent; a child reacts to its state. These cover opacity, visibility, rotation and the text roles. Hover or focus the link for its tooltip; open the menu and its caret turns."), table(["Variant", "When", "Classes"], grows), ...live("groups.html", STATE_DEMOS["groups"])),
        section("breakpoints", "Breakpoints", p(_plain(nm["variants"]["responsive"])), p("Resize the window: one column, two from 640px, four from 1536px."), ...live("breakpoints.html", STATE_DEMOS["breakpoints"])),
        section("containers", "Container queries", p(_plain(nm["variants"]["container"])), p("The same card in two equal columns. Each reads its own column's width, not the window's: in two columns they stack, and in one wide column, on a narrower window, they turn into rows."), ...live("containers.html", STATE_DEMOS["containers"])),
        section("layer", "State layer", p(_plain(nm["categories"]["state"])), p("Hover and press each: one layer tints every fill, in its own text colour."), ...live("layer.html", STATE_DEMOS["layer"])),
        section("motion", "Transitions and focus", p("Every interactive element (links, buttons, summaries, fields, labels, and the button, tab, option, menuitem and switch roles) transitions its colours, opacity, shadow and transforms by default, at the motion duration and easing. Reduced motion cuts it. Anything else that changes with state names <code>transition</code>."), p("Focus: buttons, links and checkable controls get a 2px accent ring on <code>:focus-visible</code>, near-black for what sits on an accent band (<code>bg-accent-1-9</code> and its kind), where the accent hardly shows. A text field draws the ring over its own border, so a border class can't hide it, and a field box (<code>cursor-text</code>) draws it on the box while its bare input draws none."), p("Hover to see the fade, then press Tab to walk the ring along the toolbar."), ...live("motion.html", STATE_DEMOS["motion"])),
        section("indicators", "Indicators", p("An indicator follows the state it shows. A caret turns over when its disclosure or menu opens: put <code>group</code> on the <code>details</code> or on the wrapper holding the button and its popover."), p("Open each row: its caret turns with it."), ...live("indicators.html", STATE_DEMOS["indicators"])),
        section("states", "State variants", table(["Variant", "Matches", "Applies to", "Classes"], rows)),
    ].join("\n        ");
  return doc_page("states.html", "States and variants", art);
}

// ---------------------------------------------------------------- control layouts
// Where a control's label goes. The same two fields are stacked, then side by side, so the two can be compared.
const _FIELD = "flex items-center h-8 px-4 rounded-sm border border-transparent hover:border-neutral-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-a2 text-base cursor-text transition";
const _INPUT = "grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12";
const _SELECT = "select-base h-8 ps-4 pe-0 rounded-sm border border-transparent hover:border-neutral-7 bg-neutral-a2 text-base";
const _BUTTON = "inline-flex items-center justify-center h-8 px-4 rounded-sm state border border-transparent bg-neutral-a2 fg-neutral-12 text-base font-medium cursor-pointer";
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
  <div class="flex items-center h-8 ps-0 pe-4 rounded-sm border border-transparent hover:border-neutral-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-a2 text-base cursor-text transition grow min-w-0"><i class="icon ph ph-magnifying-glass fg-neutral-11 size-8 p-1.5 -ms-px" aria-hidden="true"></i><input class="${_INPUT}" type="search" aria-label="Search projects" placeholder="Search projects"></div>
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
        readingHead("Docs", "Control layouts", "Start with the label above its field. Compare other arrangements when the form needs to fit a single row or a narrow settings panel.",
          [["stacked","Above"], ["beside","Beside"], ["inline","Inline"], ["settings","Settings"], ["row","Row"], ["columns","Columns"], ["choose","Choosing a layout"]]),
        section("stacked", "Label above", p(`The default. The label, the control and its help text read down one edge, long labels and translations fit, and nothing changes on a phone. <code>gap-2</code> holds a field together and <code>gap-4</code> separates it from the next. More in ${link("c-text-field.html", "Text field")}.`), ...live("stacked.html", LAYOUT_DEMOS["stacked"])),
        section("beside", "Label beside", p("The same two fields, with the labels in a column of their own from 640px up. It takes less height, but short labels leave a gap to cross and long ones wrap. <code>sm:items-baseline</code> lines each label up with the text in its control, even with help text underneath. Below 640px the label moves back above."), ...live("beside.html", LAYOUT_DEMOS["beside"])),
        section("inline", "Inline", p(`The label and the control share one line. A checkbox, radio or switch goes inside its <code>label</code>, so the text is part of the target. A short select in a bar takes its label before it. More in ${link("c-form-controls.html", "Checkbox, radio and switch")} and ${link("c-choice-group.html", "Choice group")}.`), ...live("inline.html", LAYOUT_DEMOS["inline"])),
        section("settings", "Text and control at opposite ends", p(`Each row says what a setting does at the start and holds its control at the end, with a rule between rows. On a phone the row stacks. The text is not a <code>label</code> here, so name each control with <code>aria-label</code>. More in ${link("p-settings-section.html", "Settings section")}.`), ...live("settings.html", settings)),
        section("row", "Controls in a row", p(`Controls side by side with no visible label. The search takes the free width (<code>grow min-w-0</code>), the rest keep their own, and <code>flex-wrap</code> moves them to a second line when they run out of room. A placeholder is not a name: give each field and select an <code>aria-label</code>. More in ${link("p-filter-bar.html", "Filter bar")}.`), ...live("row.html", LAYOUT_DEMOS["row"])),
        section("columns", "Fields in columns", p("Two short fields that are read as one thing, such as a postcode and a city, share a row from 640px up. Each keeps its label above. Keep unrelated fields in one column, so nobody misses one."), ...live("columns.html", LAYOUT_DEMOS["columns"])),
        section("choose", "Which to use", table(["Layout", "When", "Key class"], rows), p("Use one layout within a form. A form that mixes labels above and labels beside gives the eye no line to follow. Checkboxes and switches keep their inline label in any of them.")),
    ].join("\n        ");
  return doc_page("control-layouts.html", "Control layouts", art);
}

export function materials_page() {
  const mm = _m("packages/core/generated/theme/theme.materials.manifest.json");
  const rows = Object.entries(mm["materials"]).map(([k, v]) => [`<code>material-${k}</code>`, E(v)]);
  const toc = [["materials", "Materials"], ["reliefs", "Parts"], ["glass", "Glass and the lens"], ["backdrops", "Backdrops"]];
  const art = [
        readingHead("Docs", "Materials", "Compare the same form on flat, frosted and glass surfaces. The background and edges change while the form keeps its dimensions.", toc),
        section("materials", "Compare materials", p("Look through each panel at the dots behind it. Hover over a button to see how its surface responds."), ...live("materials.html", MATERIAL_DEMOS["materials"], { role_demo: true, frame: "relative overflow-hidden" }), table(["Class", "What it does"], rows)),
        section("reliefs", "Parts", p(_plain(mm["usage"])), p("Each label identifies the relief applied to that part of the panel."), ...live("reliefs.html", MATERIAL_DEMOS["reliefs"], { role_demo: true })),
        section("glass", "Glass and the lens", p(_plain(mm["materials"]["glass"])), p(_plain(mm["glass"]["lens"])), ...live("glass.html", MATERIAL_DEMOS["glass"], { role_demo: true }), p("For refraction, include the lens script once and add the lens class to a glass panel. The panel keeps its blur when refraction is unavailable."),
          code("lens.html", "HTML", `<script src="https://cdn.jsdelivr.net/npm/nowind-ui@__VERSION__/dist/js/nowind.lens.js" defer></script>
<div class="material-glass relief-ground lens rounded-md p-6">Project notes</div>`)),
        section("backdrops", "Backdrops", p("Glass needs something behind it to bend. <code>bg-dots</code> paints a dot grid in <code>currentColor</code>, spaced by <code>bg-dots-xs</code>, <code>-sm</code>, <code>-md</code> or <code>-lg</code>: the showcase sets its materials on one."), ...live("backdrops.html", MATERIAL_DEMOS["backdrops"], { role_demo: true })),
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

const families = { c: COMPONENTS, p: PATTERNS, b: BLOCKS };
const directories = {
  c: ["components-index.html", "Components"], p: ["patterns-index.html", "Patterns"],
  b: ["blocks-index.html", "Blocks"], w: ["widgets-index.html", "Widgets"],
};

// A new example can ship with its authored summary before it has reviewed search copy.
function readerSummary(file, item) {
  const description = pageMetadata[file]?.description;
  return description ? E(description) : item.summary;
}

const coreLink = `<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/nowind-ui@__VERSION__/dist/nowind.min.css">`;

function requirements(html, setup = false) {
  const icons = iconLinks(html);
  const deps = [];
  if (setup) {
    const title = icons.length ? "Setup · Nowind and Phosphor icons" : "Setup · Nowind stylesheet";
    deps.push(optionalLink(title, "head.html", [coreLink, ...icons].join("\n")));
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
    setup: source => [coreLink, ...iconLinks(source)].join("\n"),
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
    setup: html => [coreLink, ...iconLinks(html)].join("\n"),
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
  if (prefix === "c") return referencePage(component_record(c));
  if (prefix === "p" || prefix === "b") return referencePage(composition_record(c, prefix));
  const name = `${prefix}-${c.slug}.html`;
  const built = c.components?.length ? c.components : (c.patterns ?? []);
  const extras = (c["examples"] ?? []);
  const all_html = c["html"] + extras.map((x) => x["html"]).join("");
  const chips = classes_of(all_html).map((k) => `<a href="${class_page_of(k.split(":").at(-1))}#${class_id(k.split(":").at(-1))}" class="inline-flex items-center w-fit h-6 px-2.5 rounded-full bg-neutral-0 border border-neutral-6 hover:border-accent-1-7 no-underline fg-neutral-12 text-sm font-mono tabular-nums whitespace-nowrap transition-colors">${E(k)}</a>`).join(" ");
  const sections = [
    ["example", "Example"],
    ...extras.map(({ id, label }) => [id, E(label)]),
    ["usage", "Usage"],
    ...(built.length ? [["built-from", "Built from"]] : []),
    ["classes", "Classes"],
  ];
  function example(sid, label, html_, summary = null) {
    // One module initializes the whole preview. Each menu must also work when copied alone.
    const standalone = sid !== "example" && ["context-menu", "action-menu"].includes(c.slug)
      ? html_ + "\n" + CONTROLS_SCRIPT : html_;
    // Horizontal scrolling also clips vertical overflow. Leave room for the floating label.
    const frame = html_.includes('role="tooltip"') ? "pb-10" : "overflow-x-auto";
    return section(sid, label, ...(summary ? [p(summary)] : []),
          ...requirements(standalone, sid === "example"), `<div data-example class="${ground(html_)} ${frame}">
${html_}
          </div>`, code((sid !== "example" ? `${c["slug"]}-${sid}.html` : `${c["slug"]}.html`), "HTML", standalone));
  }
  const use = c["use"].map((t) => `            <li class="flex items-first-line gap-1"><i class="icon ph ph-check fg-success-11"></i><span>${t}</span></li>`).join("\n");
  const avoid = c["avoid"].map((t) => `            <li class="flex items-first-line gap-1"><i class="icon ph ph-x fg-danger-11"></i><span>${t}</span></li>`).join("\n");
  const art = [
        readingHead(c.group, c.name, pageMetadata[name]?.intro ?? readerSummary(name, c), sections, directories[prefix]),
        example("example", "Example", c.html, c.exampleNote ?? pageMetadata[name]?.exampleNote),
        ...extras.map((x) => example(x["id"], x["label"], x["html"], x["summary"])),
        section("usage", "Usage", `<div class="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div class="flex flex-col gap-1"><span class="text-sm font-semibold fg-success-11">Use</span><ul role="list" class="flex flex-col gap-3 text-base max-w-text">
${use}
            </ul></div>
            <div class="flex flex-col gap-1"><span class="text-sm font-semibold fg-danger-11">Avoid</span><ul role="list" class="flex flex-col gap-3 text-base max-w-text">
${avoid}
            </ul></div>
          </div>`),
        ...(built.length ? [section("built-from", "Built from", `<div class="flex flex-wrap gap-2">` + (c["components"] ?? []).flatMap((s) => COMPONENTS.filter((cc) => cc["slug"] === s).map((cc) => `<a href="c-${s}.html" class="inline-flex items-center w-fit max-w-full min-h-6 ps-0 pe-2.5 rounded-full bg-neutral-0 border border-neutral-6 hover:border-accent-1-7 no-underline fg-neutral-12 text-sm transition-colors"><i class="icon ph ${cc["icon"]} fg-accent-1-11 shrink-0 size-6 p-1.5 -ms-px"></i><span>${cc["name"]}</span></a>`)).join(" ") + (c["patterns"] ?? []).flatMap((s) => PATTERNS.filter((pp) => pp["slug"] === s).map((pp) => `<a href="p-${s}.html" class="inline-flex items-center w-fit max-w-full min-h-6 ps-0 pe-2.5 rounded-full bg-neutral-0 border border-neutral-6 hover:border-accent-1-7 no-underline fg-neutral-12 text-sm transition-colors"><i class="icon ph ${pp["icon"]} fg-accent-1-11 shrink-0 size-6 p-1.5 -ms-px"></i><span>${pp["name"]}</span></a>`)).join(" ") + "</div>")] : []),
        section("classes", "Classes", p("Select a class to see its CSS declaration."), `<div class="flex flex-wrap gap-3.5">${chips}</div>`),
    ].join("\n        ");
  return doc_page(name, c.name, art);
}

// What a registry entry records beyond its prose: the release it shipped in, whether its examples carry a script,
// and the recipes whose whole recipe one of its elements already uses.
export function entry_extras(x, all_html = x["html"] + (x["examples"] ?? []).map((e) => e["html"]).join("")) {
  const stacks = findall(/class="([^"]*)"/g, all_html).map((c) => new Set(split(c)));
  const recipes = Object.fromEntries(_m("packages/core/generated/nowind.recipes.manifest.json")["classes"].map((c) => [c["class"], new Set(split(c["recipe"]))]));
  return {"since": x["since"], "scripted": all_html.includes("<script"),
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

export function kind_index(items, prefix, name, intro) {
  const groups = [...new Set(items.map(item => item.group))].map(group => [group.toLowerCase().replaceAll(" ", "-"), group]);
  const entries = groups.map(([id, group]) => {
    const cards = items.filter(item => item.group === group).map(item => {
      const file = `${prefix}-${item.slug}.html`;
      return directoryCard(file, item.icon, item.name, readerSummary(file, item));
    });
    return section(id, group, `<div class="grid grid-cols-1 lg:grid-cols-2 gap-3">${cards.join("\n")}</div>`);
  });
  const head = readingHead("Docs", name, intro, groups);
  return doc_page(directories[prefix][0], name, [head, ...entries].join("\n"));
}

export function patterns_index() {
  return kind_index(PATTERNS, "p", "Patterns", "Start with a task like signing in or filtering a list. Each pattern shows the parts together and links to the individual components.");
}

export function blocks_index() {
  return kind_index(BLOCKS, "b", "Blocks", "Choose a section for a marketing page or an application. Copy the layout, then replace the sample content with your own.");
}

export function widgets_index() {
  return kind_index(WIDGETS, "w", "Widgets", "Compare the same widget at three sizes. See which details fit on a small card and what you can add with more room.");
}

export function components_index() {
  return kind_index(COMPONENTS, "c", "Components", `Find the control or content you need. Each of the ${COMPONENTS.length} examples includes the HTML, guidance on when to use it and links to the CSS.`);
}

// Inline code keeps each class whole (the reset sets it nowrap), but a stack of classes may wrap between them, and a
// path after each slash, so a long recipe or path in prose fits a phone. Code blocks (pre) are left as they are.
export function wrap_code(text) {
  const parts = text.split(/(<pre\b.*?<\/pre>)/s);
  const piece = (t) => t.split(/(?<=\/)(?=.)/).map((x) => `<span class="whitespace-nowrap">${x}</span>`).join("");
  const tok = (m) => `<code class="whitespace-normal">` + m[1].split(" ").map((t) => piece(t)).join(" ") + "</code>";
  return parts.map((p) => (p.startsWith("<pre") ? p : p.replace(/<code>([^<\n]*?[ \/][^<\n]*?)<\/code>/g, (...m) => tok(m)))).join("");
}

export function main() {
  let text, f, fp, path, page;
  mkdirSync(OUT, { recursive: true });
  const files = {"guide.html": guide(), "reference.html": reference(), "changelog.html": changelog(),
             "docs-home.html": docs_home(), "index.html": index(), "components-index.html": components_index(), "patterns-index.html": patterns_index(), "blocks-index.html": blocks_index(), "widgets-index.html": widgets_index(), "classes.html": classes_page(), "roles.html": classes_page(true),
             "colour.html": colour_page(), "type-space.html": type_space_page(), "control-layouts.html": control_layouts_page(), "states.html": states_page(), "materials.html": materials_page(), "recipes.html": recipes_page(), "resets.html": resets_page()};
  for (const guide of guides) files[guide.slug + ".html"] = featurePage(guide);
  const catalog = new Map();
  for (const c of COMPONENTS) {
    const record = component_record(c);
    catalog.set(c.slug, record.catalog);
    files[record.file + ".html"] = referencePage(record);
    writeFileSync(join(OUT, record.file + ".md"), markdown(record));
  }
  for (const prefix of ["p", "b"]) {
    for (const entry of families[prefix]) {
      const record = composition_record(entry, prefix);
      files[record.file + ".html"] = referencePage(record);
      writeFileSync(join(OUT, record.file + ".md"), markdown(record));
    }
  }
  Object.assign(files, Object.fromEntries(WIDGETS.map((x) => [`w-${x["slug"]}.html`, component_page(x, "w")])));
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
    files["../" + path] = text;
  }
  // The search index: every page, every block heading, every class. Rows are [title, url, kind, detail], urls relative to site/.
  const rows = SECTIONS.flatMap(([sec, pages]) => pages.map(([pp, label]) => [(TITLES[pp] ?? label), pp, "Page", sec]));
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
    page = (TITLES[path] ?? path);
    for (const [sid, h] of findall(/<section id="([^"]+)"[^>]*>\s*<div[^>]*>\s*<h2[^>]*>(.*?)<\/h2>/sg, text)) {
      rows.push([unescape(h.replace(/<[^>]+>/g, "")).trim(), `${path}#${sid}`, "Section", page]);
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
            "description": "Every component, pattern and block Nowind documents: where its page is, what it is for, when to use it and not, and the classes its examples use; a pattern or block also lists the components (and patterns) it is built from. since is the release it shipped in (unreleased until release.mjs dates it), scripted says its examples carry a script, and recipe lists the recipes (nowind.recipes.css) whose whole recipe one of its elements uses, so it can be written shorter. Examples use regular classes only.",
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
               "description": "Every base class, one record each: its category (the packages/core/generated/classes.md heading), the file that ships it (pack: core is dist/nowind.min.css; roles is the opt-in dist/nowind.roles.min.css), whether it is a role class (names a role: a container level, a colour role, a type role, a control length, a material or a tier) or regular (a step on a scale or a property value), what it declares, a note where the declaration doesn't say enough, and its docs page. Variants (hover:, sm:, @md: and the rest) apply these to a state or a width; packages/core/generated/nowind.manifest.json says which variants each family takes.",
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

// The States guide can keep a compact snippet alongside the picker. Audit both when they differ.
function itemExamples(c) {
  const items = [{ id: "example", html: c.html }, ...(c.examples ?? [])];
  for (const { title, markup } of c.field?.cases ?? []) {
    if (markup !== c.html) items.push({ id: title, html: markup });
  }
  return items;
}

// (where, html) for examples that specify their own geometry and type.
export function example_sources() {
  const out = ITEMS.flatMap(([c, _, src]) => itemExamples(c).map((x) => [`${src} ${c["slug"]} ${x["id"]}`, x["html"]]));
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
      for (const x of itemExamples(c)) errors.push(...markupRules(x["html"], `${src} ${c["slug"]} ${x["id"]}`, { examples: true }));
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
