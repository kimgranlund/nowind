#!/usr/bin/env node
// What a coding agent reads to use Nowind from npm or a CDN with no clone, written from the contracts, the trees, the
// catalogs, the manifests and the README into the packages:
//   packages/catalogs/dist/components.index.json   one short record per component, pattern, block and widget (also in
//                                                  packages/a2ui/dist/manifests/)
//   packages/catalogs/dist/chooser.json            jobs to parts, by kind of page (also in packages/a2ui/dist/manifests/)
//   packages/components/dist/index.json            the component ids the package ships, with their files
//   packages/components/dist/types.d.ts            props types from the contracts, A2UI node types from the catalog
//   packages/components/dist/icons/                one ES module per inline icon, and index.js with all of them
//   packages/patterns/dist/index.json              the pattern, block and widget ids the package ships
//   packages/nowind-ui/examples/<kind>.html        whole pages built from the trees, linking the CDN only
//   packages/<dir>/llms.txt, packages/<dir>/agents.json   the entry files, at every package's root
// Run it after tooling/build/runtime.mjs, which assembles packages/nowind-ui/ and packages/a2ui/dist/.
import { readFileSync, writeFileSync, mkdirSync, rmSync, readdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { PACKAGES } from "./packages.mjs";
import { loadContracts, loadPatterns, expandBlock } from "../checks/contracts.mjs";
import { names as iconNames } from "../../packages/components/lib/icons.mjs";
import { renderTree, render } from "../../packages/components/lib/render.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const read = (p) => readFileSync(join(root, p), "utf8");
const json = (p) => JSON.parse(read(p));
const write = (p, text) => { mkdirSync(dirname(join(root, p)), { recursive: true }); writeFileSync(join(root, p), text); };
const writeJson = (p, data) => write(p, JSON.stringify(data, null, 2) + "\n");

const VERSION = json("packages/core/package.json").version;
const NAMES = Object.fromEntries(PACKAGES.map((p) => [p.dir, p.name]));
export const cdn = (dir, path = "") => `https://cdn.jsdelivr.net/npm/${NAMES[dir]}@${VERSION}/${path}`;
const SITE = "https://nowind.nonoun.io/";
const PHOSPHOR = "https://cdn.jsdelivr.net/npm/@phosphor-icons/web@2.1.2/src";


const manifest = json("packages/catalogs/dist/components.manifest.json");
const catalog = json("packages/catalogs/dist/nowind.catalog.json");
const classes = new Map(json("packages/core/generated/classes.manifest.json").classes.map((c) => [c.class, c]));
const contracts = Object.fromEntries(loadContracts(root).map(({ contract }) => [contract.id, contract]));
const patterns = loadPatterns(root);
const treesOf = (dir) => { const at = join(root, "packages/patterns", dir); return existsSync(at) ? Object.fromEntries(readdirSync(at).filter((n) => n.endsWith(".json")).sort().map((n) => { const t = JSON.parse(readFileSync(join(at, n), "utf8")); return [t.id, t]; })) : {}; };
const blocks = treesOf("blocks"), widgets = treesOf("widgets");
const byName = new Map(Object.values(contracts).filter((c) => c.a2ui?.name).map((c) => [c.a2ui.name, c.id]));

const sentence = (s) => (String(s || "").match(/^.*?[.!?](?=\s|$)/) || [String(s || "")])[0].trim();
const released = (since) => since && since !== "unreleased";
const status = (since) => (!released(since) ? "unreleased" : since === VERSION ? "new" : "stable");

// What a part needs loaded, read from the classes its examples use: the core, any pack, the lens, the A2UI runtime for
// a scripted example, and the hosts it fetches from (the icon font).
function needs(classList, { scripted = false, icons = false } = {}) {
  const load = [];
  const packs = [...new Set(classList.map((c) => classes.get(c.split(":").pop())?.pack).filter((p) => p && p !== "core"))].sort();
  for (const p of packs) load.push(`packs.${p}`);
  if (classList.includes("lens")) load.push("lens");
  if (scripted) load.push("a2ui");
  return { ...(load.length ? { load } : {}), ...(icons ? { icons: true } : {}) };
}
// The docs class list excludes Phosphor. Read the actual HTML before its utility filter.
const hasIcons = (html) => iconNames(html).length > 0;
const surfaceIcons = (kind, t) => {
  const surface = catalog[kind][t.id];
  return (surface.sizes ? Object.values(surface.sizes) : [surface]).some(({ components }) =>
    hasIcons(renderTree(components, catalog.contracts, { data: surface.data })));
};

// A contract's props, short: name, * when required, then its type or its values.
const propLine = (contract) => Object.entries(contract.props || {}).filter(([, p]) => p.a2ui !== "omit").map(([k, p]) => `${k}${p.required ? "*" : ""}: ${p.type === "enum" ? p.values.join("|") : p.type}`).join("; ");
// The HTML renderer takes strings of markup in its slots. A2UI takes IDs instead.
// Author the small slot contents in catalog terms, independently of that markup.
const slots = {
  accordion: { children: ["No. Link the core stylesheet to use the utilities."] },
  carousel: { children: ["One", "Two"] },
  column: { children: ["One", "Two"] },
  container: { children: ["Heading", "Body"] },
  dialog: { children: ["This removes the project for everyone."], actions: [{ component: "Button", label: "Delete", tone: "danger" }] },
  drawer: { children: [{ component: "CheckBox", label: "Assigned to me", checked: true }] },
  grid: { children: ["One", "Two"] },
  list: { children: ["Contoso", "Fabrikam"] },
  popover: { children: ["How can I help?"] },
  region: { children: ["Place", "Actions"] },
  row: { children: ["One", "Two"] },
  section: { children: ["Figures"] },
  split: { start: ["Files"], end: ["Preview"] },
  tabs: { children: ["Profile settings.", "Billing settings.", "Members."] },
  widget: { children: ["22°"] },
};
function exampleNodes(contract) {
  const component = contract.a2ui?.name;
  if (!component) return { example: null };
  const schema = catalog.components[component];
  const example = { id: "root", component }, exampleChildren = [];
  for (const [key, value] of Object.entries(contract.examples[0].props || {})) {
    if (key === "id" || !Object.hasOwn(schema.properties, key)) continue;
    if (contract.props[key].type !== "children") { example[key] = value; continue; }
    const children = slots[contract.id]?.[key];
    if (value.length && !children) throw new Error(`${contract.id} needs A2UI examples for ${key}. Fix: add slots[${JSON.stringify(contract.id)}][${JSON.stringify(key)}] in tooling/build/agents.mjs.`);
    example[key] = (children || []).map((item, i) => {
      const id = key + (i + 1);
      exampleChildren.push({ id, ...(typeof item === "string" ? { component: "Text", text: item } : item) });
      return id;
    });
  }
  return { example, ...(exampleChildren.length ? { exampleChildren } : {}) };
}

// ---- The components index (#6, #9) ----
const docs = new Map(["components", "patterns", "blocks", "widgets"].flatMap((k) => manifest[k].map((x) => [`${k}:${x.slug}`, x])));
function docsFor(kind, id) {
  const override = kind === "component" ? contracts[id].docs : undefined;
  return override === "none" ? undefined : docs.get(`${kind}s:${override || id}`);
}
const items = [];
for (const c of Object.values(contracts)) {
  const d = docsFor("component", c.id);
  const rendered = c.examples.map((x) => render(c, x.props || {}));
  const cls = d?.classes || [...new Set(rendered[0].match(/class="([^"]*)"/g)?.flatMap((m) => m.slice(7, -1).split(/\s+/)) || [])];
  items.push({
    id: c.id, kind: "component", name: c.name, group: d?.group || "Layout", purpose: sentence(d?.summary || c.description), status: status(c.since),
    a2ui: c.a2ui?.name || null, props: propLine(c), ...exampleNodes(c), avoid: d?.avoid?.[0] || c.donts?.[0]?.label || null,
    ...needs(cls, { scripted: Boolean(d?.scripted), icons: rendered.some(hasIcons) }),
    contract: `components/${c.id}.json`, ...(c.a2ui?.name ? { schema: `#/components/${c.a2ui.name}` } : {}),
    ...(d ? { docs: d.page } : {}),
  });
}
for (const [kind, trees, dir] of [["pattern", patterns, "patterns"], ["block", blocks, "blocks"], ["widget", widgets, "widgets"]]) {
  for (const t of Object.values(trees)) {
    const d = docsFor(kind, t.id);
    const cls = d?.classes || [];
    items.push({
      id: t.id, kind, name: t.name || d?.name || t.id, group: d?.group || null, purpose: sentence(d?.summary || t.description), status: status(t.since || d?.since),
      uses: d?.components || [], avoid: d?.avoid?.[0] || null,
      ...needs(cls, { scripted: Boolean(d?.scripted), icons: surfaceIcons(dir, t) }),
      contract: `${dir}/${t.id}.json`, surface: `#/${dir}/${t.id}`,
      ...(d ? { docs: d.page } : {}),
    });
  }
}
const index = {
  description: `Nowind ${VERSION}: every component, pattern, block and widget, one short record each, for an agent picking a part. props is name: type (* when required, a|b for its values); example is the root A2UI node. Include exampleChildren, when present, in the same flat components array. The status is stable, new (this release) or unreleased. Every part needs load.css; load lists anything more (keys of load below), and icons: true means at least one example draws Phosphor icons (requires.icons). contract is a path under roots.contract[kind]; schema and surface are fragments of roots.schema; docs a path under roots.docs. The full records: components.manifest.json beside this file, and each contract.`,
  version: VERSION,
  roots: {
    contract: { component: cdn("components"), pattern: cdn("patterns"), block: cdn("patterns"), widget: cdn("patterns") },
    schema: cdn("catalogs", "dist/nowind.catalog.json"), surface: cdn("catalogs", "dist/nowind.catalog.json"), docs: SITE,
  },
  load: { css: cdn("nowind-ui", "dist/nowind.min.css"), "packs.roles": cdn("nowind-ui", "dist/nowind.roles.min.css"), "packs.recipes": cdn("nowind-ui", "dist/nowind.recipes.min.css"), lens: cdn("nowind-ui", "dist/js/nowind.lens.js"), a2ui: cdn("a2ui", "dist/js/a2ui.bundle.js") },
  requires: { all: ["cdn.jsdelivr.net"], icons: "Phosphor's web font from cdn.jsdelivr.net, or inline SVG: @nowind-ui/components/dist/icons/index.js with inlineIcons" },
  counts: Object.fromEntries(["component", "pattern", "block", "widget"].map((k) => [k, items.filter((x) => x.kind === k).length])),
  items,
};
const compact = (data, key) => { const { [key]: list, ...head } = data; return JSON.stringify(head, null, 2).replace(/\n\}$/, `,\n  "${key}": [\n${list.map((x) => "    " + JSON.stringify(x)).join(",\n")}\n  ]\n}`) + "\n"; };
const indexText = compact(index, "items");
for (const p of ["packages/catalogs/dist/components.index.json", "packages/a2ui/dist/manifests/components.index.json"]) write(p, indexText);

// ---- The chooser (#12): jobs to parts, by kind of page ----
const PAGE_KINDS = {
  form: { groups: ["Forms", "Actions", "Account"], what: "Ask for input and act on it: fields, choices, buttons, sign-in and settings." },
  navigation: { groups: ["Navigation", "Overlays", "Disclosure"], what: "Move between places and reveal more: menus, tabs, dialogs, drawers." },
  status: { groups: ["Status", "Feedback"], what: "Tell people what happened or is happening: alerts, toasts, progress, empty states." },
  report: { groups: ["Data display", "Data", "Media"], what: "Show data and records: tables, charts, stats, lists, media." },
  layout: { groups: ["Layout", "Content", "Marketing", "Application"], what: "Lay out a page and its sections: rows, columns, cards, heroes, app shells." },
  agent: { groups: ["Agent"], what: "Work with an AI agent: messages, composers, tool calls, sources, approvals." },
  glance: { groups: ["Everyday", "Shopping and travel", "Deciding"], what: "Glanceable cards in three sizes: weather, clocks, metrics." },
};
const kindOf = (group) => Object.keys(PAGE_KINDS).find((k) => PAGE_KINDS[k].groups.includes(group)) || "layout";
const chooser = {
  description: `Nowind ${VERSION}: which part for which job, by kind of page. Each job is a part's own one-line purpose; when says when to pick it, and instead the parts to pick in its place and when (a contract's alternatives). Written from the contracts and the components manifest.`,
  version: VERSION,
  pages: Object.fromEntries(Object.entries(PAGE_KINDS).map(([k, v]) => [k, {
    what: v.what,
    jobs: items.filter((x) => kindOf(x.group) === k).map((x) => {
      const d = docsFor(x.kind, x.id);
      const alt = x.kind === "component" ? (contracts[x.id].alternatives || []).map((a) => ({ use: a.use, when: a.when })) : [];
      return { job: x.purpose, use: x.id, kind: x.kind, when: d?.use?.[0] || null, ...(alt.length ? { instead: alt } : {}) };
    }),
  }])),
};
for (const p of ["packages/catalogs/dist/chooser.json", "packages/a2ui/dist/manifests/chooser.json"]) writeJson(p, chooser);

// ---- The registries the contract packages ship (#6) ----
writeJson("packages/components/dist/index.json", {
  description: `@nowind-ui/components ${VERSION}: every component contract, the schemas, the modules, the types and the inline icons this package ships.`,
  version: VERSION,
  components: Object.values(contracts).map((c) => ({ id: c.id, name: c.name, a2ui: c.a2ui?.name || null, file: `components/${c.id}.json` })),
  schemas: readdirSync(join(root, "packages/components/schema")).sort().map((n) => `schema/${n}`),
  modules: readdirSync(join(root, "packages/components/lib")).filter((n) => n.endsWith(".mjs")).sort().map((n) => `lib/${n}`),
  types: "dist/types.d.ts",
  icons: "dist/icons/index.js",
});
writeJson("packages/patterns/dist/index.json", {
  description: `@nowind-ui/patterns ${VERSION}: every pattern, block and widget tree this package ships.`,
  version: VERSION,
  patterns: Object.values(patterns).map((t) => ({ id: t.id, name: t.name, file: `patterns/${t.id}.json` })),
  blocks: Object.values(blocks).map((t) => ({ id: t.id, name: t.name, file: `blocks/${t.id}.json` })),
  widgets: Object.values(widgets).map((t) => ({ id: t.id, name: t.name, file: `widgets/${t.id}.json` })),
  schemas: readdirSync(join(root, "packages/patterns/schema")).sort().map((n) => `schema/${n}`),
});

// ---- Types (#13): render props from the contracts, A2UI nodes from the catalog's schemas ----
{
  const pascal = (id) => id.replace(/(^|-)(\w)/g, (_, __, c) => c.toUpperCase());
  const quote = (s) => JSON.stringify(s);
  const doc = (s, pad = "  ") => (s ? `${pad}/** ${String(s).replace(/\*\//g, "*\\/").replace(/\s+/g, " ")} */\n` : "");
  const PROP = { string: "string", url: "string", icon: "string", id: "string", boolean: "boolean", number: "number", children: "string[]", options: "Option[]", rows: "Cell[][]" };
  const propType = (p) => p.type === "enum" ? p.values.map(quote).join(" | ") : p.type === "items" ? `Array<{ ${Object.entries(p.fields || {}).map(([f, q]) => `${/^[a-z_$][\w$]*$/i.test(f) ? f : quote(f)}${q.required ? "" : "?"}: ${propType(q)}`).join("; ")} }>` : PROP[p.type] || "unknown";
  const ts = (schema, defs) => {
    if (!schema || typeof schema !== "object") return "unknown";
    if (schema.$ref) { const n = schema.$ref.split("/").pop(); return defs[n] ? n : "unknown"; }
    if ("const" in schema) return quote(schema.const);
    if (schema.enum) return schema.enum.map(quote).join(" | ");
    if (schema.anyOf || schema.oneOf) return (schema.anyOf || schema.oneOf).map((s) => ts(s, defs)).join(" | ");
    if (schema.type === "array") return `Array<${ts(schema.items || {}, defs)}>`;
    if (schema.type === "object" || schema.properties) {
      const req = new Set(schema.required || []);
      const body = Object.entries(schema.properties || {}).map(([k, v]) => `${/^[a-z_$][\w$]*$/i.test(k) ? k : quote(k)}${req.has(k) ? "" : "?"}: ${ts(v, defs)}`).join("; ");
      return `{ ${body}${schema.additionalProperties && schema.additionalProperties !== false ? `${body ? "; " : ""}[key: string]: unknown` : ""} }`;
    }
    return { string: "string", number: "number", integer: "number", boolean: "boolean", null: "null" }[schema.type] || "unknown";
  };
  const defs = catalog.$defs || {};
  let out = `// Nowind ${VERSION}: types written by tooling/build/agents.mjs from the component contracts (props for render) and\n// the A2UI catalog's schemas (nodes for a surface). Don't edit: change the contracts.\n\n`;
  out += `export interface Option { label: string; value: string; [key: string]: unknown }\nexport type Cell = string | number | { child: string };\n\n`;
  for (const c of Object.values(contracts)) {
    out += `${doc(c.description, "")}export interface ${pascal(c.id)}Props {\n`;
    for (const [k, p] of Object.entries(c.props || {})) out += `${doc(p.description)}  ${/^[a-z_$][\w$]*$/i.test(k) ? k : quote(k)}${p.required && p.default === undefined ? "" : "?"}: ${propType(p)};\n`;
    out += "}\n\n";
  }
  out += `export interface PropsById {\n${Object.values(contracts).map((c) => `  ${quote(c.id)}: ${pascal(c.id)}Props;`).join("\n")}\n}\n\n`;
  for (const [n, s] of Object.entries(defs)) out += `export type ${n} = ${ts(s, defs)};\n`;
  out += "\n";
  const names = Object.keys(catalog.components || {});
  for (const n of names) out += `export type ${n}Node = ${ts(catalog.components[n], defs)};\n`;
  out += `\n/** Any node of a surface: one of the catalog's components. */\nexport type A2uiNode = ${names.map((n) => `${n}Node`).join(" | ")};\n`;
  write("packages/components/dist/types.d.ts", out);
  write("packages/a2ui/dist/js/components.d.ts", out);
}

// ---- Inline icons (#10): one module per icon, and one with them all ----
{
  const { icons, source, license } = json("packages/components/icons/phosphor.json");
  rmSync(join(root, "packages/components/dist/icons"), { recursive: true, force: true });
  const head = `// ${source}, ${license}. Written by tooling/build/agents.mjs.\n`;
  for (const [k, svg] of Object.entries(icons)) write(`packages/components/dist/icons/${k}.js`, `${head}export default ${JSON.stringify(svg)};\n`);
  write("packages/components/dist/icons/index.js", `${head}// For inlineIcons (lib/icons.mjs) or the A2UI Surface's icons option: keyed by name, -bold or -fill for those weights.\nexport const icons = ${JSON.stringify(icons, null, 0)};\nexport default icons;\n`);
}

// ---- Example pages (#8): whole pages from the trees, linking the CDN only ----
const EXAMPLES = [
  { kind: "form", title: "Sign up · Nowind example", description: "See a sign-up layout with buttons for Google, Apple, GitHub and Microsoft and a work email field.", trees: [["patterns", "sign-up"]], frame: "max-w-sm" },
  { kind: "settings", title: "Settings and account setup · Nowind example", description: "See notification checkboxes and a language picker above an account setup card with a password strength meter.", trees: [["patterns", "settings-section"], ["patterns", "account-details"]], frame: "max-w-3xl" },
  { kind: "dashboard", description: "Review sample revenue figures and an invoice table with status controls.", title: `Dashboard: a Nowind ${VERSION} example`, trees: [["blocks", "dashboard"]], frame: "" },
  { kind: "report", description: "See team activity and page performance figures above a customer table with a search field.", title: `Report: a Nowind ${VERSION} example`, trees: [["blocks", "stats-band"], ["patterns", "data-table"]], frame: "" },
  { kind: "app-frame", title: "App frame · Nowind example", description: "See project navigation, an account menu and a chat panel around a sample release notes page.", trees: [["blocks", "app-shell"]], frame: "" },
];
const drawTree = (dir, id) => {
  const t = dir === "patterns" ? patterns[id] : blocks[id];
  if (!t) throw new Error(`agents: ${dir}/${id} is no tree`);
  const { tree, data } = dir === "blocks" ? expandBlock(t, patterns) : { tree: t.tree, data: t.data };
  return renderTree(tree, contracts, { prefix: `${id}-`, data: data || {} });
};
export const EXAMPLE_KINDS = EXAMPLES.map((e) => e.kind);
mkdirSync(join(root, "packages/nowind-ui/examples"), { recursive: true });
for (const e of EXAMPLES) {
  const body = e.trees.map(([dir, id]) => drawTree(dir, id)).join("\n");
  write(`packages/nowind-ui/examples/${e.kind}.html`, `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${e.title}</title>
<meta name="description" content="${e.description}">
<link rel="stylesheet" href="${cdn("nowind-ui", "dist/nowind.fonts.css")}">
<link rel="stylesheet" href="${cdn("nowind-ui", "dist/nowind.min.css")}">
<link rel="stylesheet" href="${PHOSPHOR}/regular/style.css">
<link rel="stylesheet" href="${PHOSPHOR}/bold/style.css">
<link rel="stylesheet" href="${PHOSPHOR}/fill/style.css">
</head>
<body>
<main class="flex flex-col gap-6 p-6${e.frame ? ` ${e.frame} mx-auto` : ""}">
${body}
</main>
<script type="module">
import { controls } from "${cdn("a2ui", "dist/js/a2ui.bundle.js")}";
controls(document.body);
</script>
</body>
</html>
`);
}

// ---- The entry files (#5): llms.txt and agents.json at every package's root ----
const readme = read("README.md");
const rules = (readme.split("Rules that keep generated markup on the system:")[1] || "").split(/\n\n(?!- )/)[0].split("\n").filter((l) => l.startsWith("- ")).map((l) => l.slice(2).replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")) || [];
if (!rules.length) throw new Error("agents: README.md has no rules under \"Rules that keep generated markup on the system:\"");
const registries = [
  ["components.index.json", cdn("catalogs", "dist/components.index.json"), "Every component, pattern, block and widget, one short record each: purpose, props, an example, what to load, links"],
  ["chooser.json", cdn("catalogs", "dist/chooser.json"), "Which part for which job, by kind of page"],
  ["components.manifest.json", cdn("catalogs", "dist/components.manifest.json"), "The full records: use, avoid and the classes each example uses"],
  ["contracts", cdn("components", "dist/index.json"), "Each component contract (props, parts, variants, states, a11y, don'ts with instead) as components/<id>.json"],
  ["trees", cdn("patterns", "dist/index.json"), "Each pattern, block and widget as an A2UI tree: patterns/<id>.json, blocks/<id>.json, widgets/<id>.json"],
  ["nowind.catalog.json", cdn("catalogs", "dist/nowind.catalog.json"), "The A2UI catalog: a JSON Schema per component, the message shapes and worked surfaces"],
  ["types.d.ts", cdn("components", "dist/types.d.ts"), "TypeScript types: each contract's props and each A2UI node"],
  ["tokens.registry.json", cdn("nowind-ui", "dist/manifests/tokens.registry.json"), "Every token: purpose, derivation, whether it scales, avoid and instead, and the theme's switches"],
  ["nowind.tokens.json", cdn("nowind-ui", "dist/nowind.tokens.json"), "The tokens as W3C DTCG JSON"],
  ["classes.manifest.json", cdn("nowind-ui", "dist/manifests/classes.manifest.json"), "Every class: what it declares and the stylesheet that ships it"],
  ["nowind.recipes.manifest.json", cdn("nowind-ui", "dist/manifests/nowind.recipes.manifest.json"), "The optional recipes (btn, field, card…) and the utility stacks they stand for"],
  ["manifests", cdn("nowind-ui", "dist/manifests/index.json"), "Every theme manifest: colours, geometry, type roles, behaviour, motion"],
];
const examples = EXAMPLES.map((e) => [e.kind, cdn("nowind-ui", `examples/${e.kind}.html`)]);
const description = "Nowind is a plain CSS design system with theme tokens and utility classes. Link the core stylesheet and write HTML. New elements use the active theme without a build step.";
const loadModel = "nowind.min.css contains every utility. Roles and recipes are optional packs, each with its own stylesheet. Fonts and Phosphor icons are optional. Load the lens script for .lens. Use the separate A2UI runtime to draw structured surfaces or wire scripted controls.";
const lookup = "Find bg-accent-1-9 in classes.manifest.json. Its pack is core and its declaration reads --accent-1-9. Look up that input in tokens.registry.json. Set it in your theme and keep the utility class in the HTML.";
const pageRecipe = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Page</title>
<link rel="stylesheet" href="${cdn("nowind-ui", "dist/nowind.min.css")}">
</head>
<body>
<main class="flex flex-col gap-6 p-6 max-w-3xl mx-auto">
  <!-- parts from components.index.json; classes only, no style="" -->
</main>
</body>
</html>`;
const agents = (dir) => ({
  name: "Nowind", version: VERSION, package: NAMES[dir],
  description,
  lookup,
  start: cdn(dir, "llms.txt"),
  cdn: Object.fromEntries(PACKAGES.map((p) => [p.name, cdn(p.dir)])),
  load: {
    fonts: cdn("nowind-ui", "dist/nowind.fonts.css"),
    fontsLocal: cdn("nowind-ui", "dist/nowind.fonts.local.css"),
    css: cdn("nowind-ui", "dist/nowind.min.css"),
    packs: Object.fromEntries(["roles", "recipes"].map((p) => [p, cdn("nowind-ui", `dist/nowind.${p}.min.css`)])),
    icons: { font: `${PHOSPHOR}/regular/style.css`, bold: `${PHOSPHOR}/bold/style.css`, fill: `${PHOSPHOR}/fill/style.css`, svg: cdn("components", "dist/icons/index.js"), inline: cdn("a2ui", "dist/js/a2ui.bundle.js") + " (inlineIcons)" },
    lens: cdn("nowind-ui", "dist/js/nowind.lens.js"),
    a2ui: cdn("a2ui", "dist/js/a2ui.bundle.js"),
    webmcp: cdn("a2ui", "dist/js/bridge.js"),
    kernel: cdn("a2ui", "dist/js/kernel.js"),
    model: loadModel,
  },
  requires: [
    { host: "cdn.jsdelivr.net", for: "the stylesheets, Phosphor's icon font and the modules" },
    { host: "fonts.googleapis.com", for: "nowind.fonts.css; link nowind.fonts.local.css instead to avoid it" },
    { host: "fonts.gstatic.com", for: "nowind.fonts.css's font files; nowind.fonts.local.css avoids it" },
  ],
  page: pageRecipe,
  registries: registries.map(([name, url, what]) => ({ name, url, what })),
  examples: Object.fromEntries(examples),
  rules,
  find: { command: `npx -p nowind-ui@${VERSION} nowind find btn --json`, module: "import { find } from \"nowind-ui/find\"", exit: { 0: "every name can be written as it is", 1: "one can't: removed, left out, under a variant Nowind doesn't ship, part of a name, or no name at all", 2: "bad usage" } },
  check: { command: `npx -p nowind-ui@${VERSION} nowind-lint --page page.html`, module: "import { pageLint } from \"nowind-ui/lint\"", exit: { 0: "no findings", 1: "findings", 2: "bad usage, a missing path, paths with no file to check or Nowind's data not found or unreadable" } },
  docs: SITE + "site/",
});
const llms = (dir) => `# Nowind ${VERSION}

> ${description}

You are reading ${NAMES[dir]}. The same file is at the root of every Nowind package; agents.json beside it holds everything below as data: ${cdn(dir, "agents.json")}

## Load (pinned, no install)

${loadModel}

\`\`\`html
<link rel="stylesheet" href="${cdn("nowind-ui", "dist/nowind.min.css")}">
\`\`\`

- For the default fonts, add ${cdn("nowind-ui", "dist/nowind.fonts.css")}
- For role classes, add ${cdn("nowind-ui", "dist/nowind.roles.min.css")}
- For recipe classes, add ${cdn("nowind-ui", "dist/nowind.recipes.min.css")}
- For regular Phosphor icons, add ${PHOSPHOR}/regular/style.css
- Icons are \`<i class="icon ph ph-{name}"></i>\` (Phosphor). Where fonts or fetch are blocked, draw them as inline SVG: \`import { icons } from "${cdn("components", "dist/icons/index.js")}"\` and \`inlineIcons(html, icons)\` from the A2UI bundle.
- A2UI surfaces: \`import { loadCatalog, Surface } from "${cdn("a2ui", "dist/js/a2ui.bundle.js")}"\`. To let a browser agent read and change a surface through WebMCP: \`import { bridge } from "${cdn("a2ui", "dist/js/bridge.js")}"\` and \`bridge(surface)\`.
- Edit a surface file with one-line commands, checked against the catalog, all or nothing: \`npx -p @nowind-ui/a2ui@${VERSION} nowind-surface surface.json 'add Button #send in #root label="Send"' --plan\` (\`@nowind-ui/a2ui\`; \`import { Session } from "${cdn("a2ui", "dist/js/kernel.js")}"\` in a page).
- Hosts: cdn.jsdelivr.net; fonts.googleapis.com and fonts.gstatic.com for the fonts (link nowind.fonts.local.css to avoid them).

## Find a part

${lookup}

For an A2UI component, put example and all its exampleChildren (if present) in one components array.

${registries.map(([name, url, what]) => `- [${name}](${url}): ${what}`).join("\n")}

To look one name up (a class, recipe or token, or a piece of one): \`npx -p nowind-ui@${VERSION} nowind find btn --json\`. A removed class or a Tailwind class Nowind leaves out answers with what to write. Keep the -p: without it npm looks for a package called nowind.

## Whole pages to start from

${examples.map(([k, u]) => `- [${k}](${u})`).join("\n")}

## Rules

${rules.map((r) => `- ${r}`).join("\n")}

## Check

\`npx -p nowind-ui@${VERSION} nowind-lint --page page.html\` runs every rule Nowind's own examples pass. Exit 0: no findings; 1: findings, each with its fix; 2: bad usage, a missing path, paths with no file to check or Nowind's data not found or unreadable.

Docs: ${SITE}site/
`;
for (const { dir } of PACKAGES) {
  writeJson(`packages/${dir}/agents.json`, agents(dir));
  write(`packages/${dir}/llms.txt`, llms(dir));
}

console.log(`components.index.json: ${items.length} items, ${Buffer.byteLength(indexText)} bytes; chooser.json; packages/components/dist (index.json, types.d.ts, icons/); packages/patterns/dist/index.json; packages/nowind-ui/examples: ${EXAMPLES.length} pages; llms.txt and agents.json in ${PACKAGES.length} packages`);
