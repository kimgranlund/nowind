#!/usr/bin/env node
// Component contracts (packages/components/components/*.json, schemas in packages/components/schema and packages/patterns/schema): checks each against its schema and itself, renders every
// combination of its variant props and its examples through packages/components/lib/render.mjs and lints the result with the examples
// lint, and checks that every element in the component's docs examples that its recipe would render (same element,
// all the part's base classes) is a combination the recipe can make. Also builds the recipes a contract
// lists, for tooling/build/recipes.mjs.
// Usage: node tooling/checks/contracts.mjs [--check]   (check.mjs runs it with --check; prints findings, exits 1 on any)
import { readFileSync, readdirSync, writeFileSync, mkdtempSync, rmSync, realpathSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { validate } from "../../packages/components/lib/schema.mjs";
import { render, renderTree, parts, holds, childIds } from "../../packages/components/lib/render.mjs";
import { checkSurface } from "../../apps/playground/playground-agent.mjs";
import { DERIVE } from "../../packages/components/lib/chart-geometry.mjs";
import { names as iconNames } from "../../packages/components/lib/icons.mjs";

const defaultRoot = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

export function loadContracts(root = defaultRoot) {
  const dir = join(root, "packages", "components", "components");
  return readdirSync(dir).filter((n) => n.endsWith(".json")).sort()
    .map((n) => ({ file: `packages/components/components/${n}`, contract: JSON.parse(readFileSync(join(dir, n), "utf8")) }));
}

// A recipe's from entry: base, prop.value, or prop|condition.value (size|!icon.md: the set for one condition), or literal classes.
const RECIPE_KEY = /^([\w-]+(?:\|!?[\w=-]+)?)\.([\w-]+)$/;
const variantKey = (part, k) => Object.keys(part.variants || {}).find((x) => k.includes("|") ? x === k : x.split("|")[0] === k);
// A recipe class's utility stack: each from entry is base, prop.value, or literal classes that must be in the part's base.
export function recipeClasses(root = defaultRoot) {
  const out = [];
  for (const { contract } of loadContracts(root)) {
    for (const c of contract.recipes || []) {
      const part = parts(contract.root).find((p) => p.part === c.part);
      const resolve = (k) => {
        if (k === "base") return (part.class || "").split(/\s+/);
        const m = k.match(RECIPE_KEY);
        const key = m && variantKey(part, m[1]);
        if (key) return (part.variants[key][m[2]] || "").split(/\s+/);
        return k.split(/\s+/);
      };
      const classes = c.from.flatMap(resolve).filter(Boolean);
      out.push({ name: c.name, use: c.use, recipe: classes.join(" "), contract: contract.id,
        ...(c.of ? { of: c.of, replaces: (c.replaces || "").split(/\s+/).filter(Boolean).flatMap(resolve).filter(Boolean).join(" ") } : {}) });
    }
  }
  return out;
}

const PROP_REF = /\{([\w.-]+)/g;
const LAYOUT = /^(w-|max-w-|min-w-|shrink|grow|self-|justify-self-|m[trblxyse]?-|-m|order-|col-span|basis-)/;

function combos(contract) {
  const axes = Object.entries(contract.props).filter(([, p]) => p.type === "enum" || p.type === "boolean")
    .map(([k, p]) => [k, p.type === "boolean" ? [false, true] : p.values]);
  let out = [{}];
  for (const [k, vals] of axes) out = out.flatMap((o) => vals.map((v) => ({ ...o, [k]: v })));
  return out;
}

// The links between parts, read from drawn markup (a contract, a tree or a docs example, each on its own): every attribute
// that names an id finds it there, no id is used twice, a line of text after a labelled field in its label's box (its help
// or its error) is named by the field's aria-describedby, and an input that is a combobox names its list's chosen option in
// aria-activedescendant, since the focus stays in it.
const LINKS = ["for", "list", "form", "headers", "popovertarget", "commandfor", "interestfor", ...["controls", "describedby", "labelledby", "activedescendant", "owns", "details", "errormessage", "flowto"].map((a) => `aria-${a}`)];
const VOID = new Set(["input", "img", "br", "hr", "source", "col", "track", "wbr", "area", "embed", "link", "meta"]);
const OPENS_ELSEWHERE = new Set(["text-trigger"]);  // opens a popover the page draws, by the id it is given
// Well-formed markup as elements: {tag, attrs, kids, text}, the root holding them all; text in it is never read as a tag.
function elements(html) {
  const root = { tag: "", attrs: {}, kids: [], text: "" }, all = [];
  let cur = root;
  for (const [, comment, end, tag, attrs, text] of html.matchAll(/(<!--[\s\S]*?-->)|<(\/?)([a-zA-Z][\w-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>|([^<]+)/g)) {
    if (comment) continue;
    if (text !== undefined) { cur.text += text; continue; }
    if (end) { let x = cur; while (x && x.tag !== tag) x = x.parent; if (x) cur = x.parent; continue; }
    const node = { tag, kids: [], text: "", parent: cur, attrs: Object.fromEntries([...attrs.matchAll(/([^\s=/"']+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"']+)))?/g)].map((m) => [m[1], m[2] ?? m[3] ?? m[4] ?? ""])) };
    cur.kids.push(node);
    all.push(node);
    if (!VOID.has(tag) && !attrs.endsWith("/")) cur = node;
  }
  return all;
}
export function linkProblems(html) {
  const problems = new Set(), all = elements(html), byId = new Map(), under = (n, x) => { for (; x; x = x.parent) if (x === n) return true; return false; };
  const names = (n, attr) => (n.attrs[attr] || "").split(/\s+/).filter(Boolean);
  for (const n of all) if (n.attrs.id) { if (byId.has(n.attrs.id)) problems.add(`the id ${n.attrs.id} is used twice`); else byId.set(n.attrs.id, n); }
  for (const n of all) for (const attr of LINKS) {
    if (n.attrs[attr] === undefined) continue;
    if (!names(n, attr).length) problems.add(`${attr} on a ${n.tag} names nothing`);
    for (const id of names(n, attr)) if (!byId.has(id)) problems.add(`${attr} names ${id}, an id nothing drawn has`);
  }
  for (const l of all) {
    const field = l.tag === "label" && byId.get(l.attrs.for);
    // A slider, a meter or a progress bar says its own value, which the text beside it only shows.
    if (!field || under(l, field) || !(["textarea", "select"].includes(field.tag) || (field.tag === "input" && !["range", "color", "checkbox", "radio"].includes(field.attrs.type)))) continue;
    const after = l.parent.kids.slice(l.parent.kids.findIndex((k) => under(k, field)) + 1);
    for (const line of after) if (["span", "p", "small"].includes(line.tag) && line.text.trim() && !names(field, "aria-describedby").includes(line.attrs.id))
      problems.add(`the line "${line.text.trim().slice(0, 40)}" under ${field.attrs.id} isn't linked to its field, so a screen reader doesn't read it there (an id on it, named in the field's aria-describedby)`);
  }
  for (const n of all) {
    if (n.tag !== "input" || n.attrs.role !== "combobox") continue;
    const list = byId.get(n.attrs["aria-controls"]);
    const chosen = list && all.find((o) => o.attrs.role === "option" && o.attrs["aria-selected"] === "true" && under(list, o));
    if (chosen && (!chosen.attrs.id || n.attrs["aria-activedescendant"] !== chosen.attrs.id)) problems.add("a combobox doesn't name its chosen option in aria-activedescendant");
  }
  return [...problems];
}

function sample(contract) {
  const p = {};
  for (const [k, d] of Object.entries(contract.props)) {
    if (d.type === "string") p[k] = d.required ? `${contract.name} ${k}` : undefined;
    if (d.type === "id") p[k] = `cx-${contract.id}`;
    if (d.type === "options") p[k] = ["One", "Two"];
    if (d.type === "rows") p[k] = [["One a", "One b", "One c"], ["Two a", "Two b", "Two c"]];
    // As many items as the longest enum field has values, so every value renders (a trace's fourth state).
    if (d.type === "items") p[k] = Array.from({ length: Math.max(3, ...Object.values(d.fields).map((f) => f.values?.length || 0)) }, (_, i) => `Item ${i + 1}`).map((label, i) => Object.fromEntries(Object.entries(d.fields).map(([f, fd]) =>
      [f, fd.type === "id" ? undefined : fd.type === "icon" ? "circle" : fd.type === "enum" ? fd.values[i % fd.values.length] : fd.type === "number" ? i + 1 : fd.type === "numbers" ? [i + 1, i + 2] : fd.type === "boolean" ? i === 0 : fd.type === "url" ? "#" : `${label} ${f}`])));
    if (d.type === "icon" && d.required) p[k] = "circle";
    if (d.type === "children") p[k] = Array(contract.behaviour === "tabs" ? 2 : 1).fill('<p class="text-base">A child</p>');  // a panel per tab
    if (d.type === "number" && d.required) p[k] = 10;
    if (d.type === "url" && d.required) p[k] = "#";
  }
  return p;
}

// A docs entry whose component has no contract of its own maps to the contracts that draw it.
const DRAWN_BY = { "form-controls": ["checkbox", "choice-group", "slider"], "sortable-table": ["table"], "table": ["table", "cell-input"], "rich-text": ["text", "code-block"] };
// Layout and text primitives any pattern may use without naming them.
const PRIMITIVES = new Set(["column", "row", "region", "grid", "section", "container", "heading", "text", "message", "divider", "list", "link", "icon", "image", "popover", "widget", "dots", "event"]);

// A block's tree (packages/patterns/blocks/{slug}.json) may embed a pattern: a node {id, pattern, set, drop} stands for that
// pattern's tree, its root taking the node's id and every other node the id prefixed with it (hero-f1). set changes a
// pattern node's props by its id (null clears one), drop leaves nodes out (and whatever only they hold); the pattern's data moves under
// the node's id, and every bound path in it with it (/email becomes /signup/email). The result is the flat list A2UI
// sends, so the runtime, the catalog and the checks see a block as they see a pattern. Problems name what is wrong.
export function expandBlock(block, patterns) {
  const nodes = [], problems = [], data = structuredClone(block.data || {});
  for (const n of block.tree) {
    if (!n.pattern) { nodes.push(n); continue; }
    const p = patterns[n.pattern];
    if (!p) { problems.push(`node ${n.id} embeds ${n.pattern}, which is no pattern in packages/patterns/patterns`); continue; }
    const ids = new Set(p.tree.map((x) => x.id)), drop = new Set(n.drop || []);
    for (const k of [...Object.keys(n.set || {}), ...drop]) if (!ids.has(k)) problems.push(`node ${n.id}: pattern ${n.pattern} has no node ${k}`);
    if (drop.has("root")) problems.push(`node ${n.id}: drops the root of ${n.pattern}; embed something else instead`);
    const name = (id) => (id === "root" ? n.id : `${n.id}-${id}`);
    const move = (v, key) => {
      if (Array.isArray(v)) return key === "children" ? v.filter((c) => !drop.has(c)).map(name) : v.map((x) => move(x));
      if (v && typeof v === "object") {
        if (typeof v.path === "string" && Object.keys(v).length === 1) return { path: `/${n.id}${v.path}` };
        if (typeof v.child === "string" && drop.has(v.child)) problems.push(`node ${n.id}: drops ${v.child}, which a cell of ${n.pattern} holds`);
        return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === "child" && typeof x === "string" ? name(x) : move(x, k)]));
      }
      return v;
    };
    const merged = (x) => Object.fromEntries(Object.entries({ ...x, ...(n.set?.[x.id] || {}) }).filter(([, v]) => v !== null));  // null clears a prop
    const own = p.tree.filter((x) => !drop.has(x.id)).map((x) => ({ ...move(merged(x)), id: name(x.id) }));
    const byId = new Map(own.map((x) => [x.id, x])), seen = new Set();
    const walk = (id) => { if (seen.has(id) || !byId.has(id)) return; seen.add(id); childIds(byId.get(id)).forEach(walk); };
    walk(n.id);
    nodes.push(...own.filter((x) => seen.has(x.id)));
    if (p.data && Object.keys(p.data).length) {
      if (n.id in data) problems.push(`node ${n.id}: the block's data already has /${n.id}, where ${n.pattern}'s data goes`);
      else data[n.id] = structuredClone(p.data);
    }
  }
  const counts = new Map();
  for (const x of nodes) counts.set(x.id, (counts.get(x.id) || 0) + 1);
  for (const [id, k] of counts) if (k > 1) problems.push(`${k} nodes have id ${id} once the patterns are embedded`);
  return { tree: nodes, data, problems };
}

// Every icon the contracts and trees can draw, as lookup keys of packages/components/lib/icons.mjs (name, -bold, -fill):
// each glyph a contract's classes name outright, and each icon in a contract's examples and don'ts and in every pattern,
// block and widget tree, drawn. tooling/build/icons.mjs fetches these; packages/components/test/check.mjs holds
// packages/components/icons/phosphor.json to them.
export function usedIcons(root = defaultRoot) {
  const keys = new Set();
  const contracts = Object.fromEntries(loadContracts(root).map(({ contract }) => [contract.id, contract]));
  for (const c of Object.values(contracts)) {
    for (const m of JSON.stringify(c).matchAll(/\bph(?:-(bold|fill|light|thin|duotone))? ph-([a-z0-9]+(?:-[a-z0-9]+)*)\b(?![-{])/g)) keys.add(m[1] ? `${m[2]}-${m[1]}` : m[2]);
    for (const x of [...(c.examples || []), ...(c.donts || [])]) { try { iconNames(render(c, x.props || {})).forEach((k) => keys.add(k)); } catch {} }
  }
  const patterns = loadPatterns(root);
  const trees = [...Object.values(patterns).map((p) => [p.tree, p.data])];
  for (const [dir, kind] of [["blocks", "block"], ["widgets", "widget"]]) {
    const at = join(root, "packages", "patterns", dir);
    for (const n of existsSync(at) ? readdirSync(at).filter((f) => f.endsWith(".json")) : []) {
      const t = JSON.parse(readFileSync(join(at, n), "utf8"));
      if (kind === "block") { const e = expandBlock(t, patterns); trees.push([e.tree, e.data]); }
      else for (const size of Object.values(t.sizes || {})) trees.push([size.tree || size, t.data]);
    }
  }
  for (const [tree, data] of trees) { try { iconNames(renderTree(tree, contracts, { data: data || {} })).forEach((k) => keys.add(k)); } catch {} }
  return [...keys].sort();
}

export function loadPatterns(root = defaultRoot) {
  const dir = join(root, "packages", "patterns", "patterns");
  let names = [];
  try { names = readdirSync(dir).filter((n) => n.endsWith(".json")).sort(); } catch { return {}; }
  return Object.fromEntries(names.map((n) => { const p = JSON.parse(readFileSync(join(dir, n), "utf8")); return [p.id, p]; }));
}

// The trees (packages/patterns/patterns/{slug}.json and packages/patterns/blocks/{slug}.json): each a component tree that renders,
// passes the A2UI surface check the agent's surfaces pass (catalog schemas, ids, a root, bound paths with starting data),
// reaches every node, and uses the components its docs entry names (through DRAWN_BY), and no others beyond the
// primitives. A block also embeds exactly the patterns its docs entry names, and its own nodes, not the ones a pattern
// brings, are what its components are matched against.
export function checkTrees(root, kind, byId, docsByslug, registry, fixtures, patterns = {}) {
  const errors = [];
  const dir = join(root, "packages", "patterns", kind);
  const docsFile = { blocks: "apps/docs/build/block_docs.mjs", widgets: "apps/docs/build/widget_docs.mjs" }[kind] || "apps/docs/build/pattern_docs.mjs";
  let files = [];
  try { files = readdirSync(dir).filter((n) => n.endsWith(".json")).sort(); } catch { return errors; }
  const schema = JSON.parse(readFileSync(join(root, "packages", "patterns", "schema", `${{ blocks: "block", widgets: "widget" }[kind] || "pattern"}.schema.json`), "utf8"));
  let catalog = null;
  try { catalog = JSON.parse(readFileSync(join(root, "packages", "catalogs", "dist", "a2ui.catalog.json"), "utf8")); } catch { errors.push("packages/catalogs/dist/a2ui.catalog.json: missing. Fix: node tooling/build/a2ui.mjs"); }
  for (const name of files) {
    const file = `packages/patterns/${kind}/${name}`;
    let item;
    try { item = JSON.parse(readFileSync(join(dir, name), "utf8")); } catch (e) { errors.push(`${file}: not JSON (${e.message}).`); continue; }
    const before = errors.length;
    validate(item, schema, file, errors, "", schema, registry);
    if (errors.length > before) continue;
    if (name !== `${item.id}.json`) errors.push(`${file}: its id is ${item.id}. Fix: name the file ${item.id}.json.`);
    const docs = docsByslug[item.id];
    if (!docs) { errors.push(`${file}: no entry ${item.id} in ${docsFile}.`); continue; }
    if (docs.since !== item.since) errors.push(`${file}: since is ${item.since}, but its docs entry says ${docs.since}. Fix: make them match.`);
    for (const html of (docs.html || []).filter(Boolean)) for (const p of linkProblems(html)) errors.push(`${file}: ${p} (in its docs example). Fix: the id, or the attribute that names it.`);
    // A widget is one tree per size; a pattern or block is one tree.
    const units = kind === "widgets" ? Object.entries(item.sizes).map(([size, u]) => ({ label: ` ${size}`, size, tree: u.tree })) : [{ label: "", tree: item.tree }];
    const usedAll = new Set(), ownAll = new Set();
    for (const unit of units) {
      let tree = unit.tree, data = item.data || {};
      const at = `${file}${unit.label}`;
      const own = tree.filter((n) => !n.pattern);
      if (kind === "blocks") {
        const embedded = new Set(item.tree.filter((n) => n.pattern).map((n) => n.pattern));
        for (const slug of docs.patterns || []) if (!embedded.has(slug)) errors.push(`${file}: its docs entry names the pattern ${slug}, which the tree doesn't embed. Fix: embed it, or drop it from patterns in ${docsFile}.`);
        for (const slug of embedded) if (!(docs.patterns || []).includes(slug)) errors.push(`${file}: the tree embeds ${slug}, which its docs entry doesn't name. Fix: add it to patterns in ${docsFile}, or drop it.`);
        const x = expandBlock(item, patterns);
        for (const problem of x.problems) errors.push(`${file}: ${problem}.`);
        if (x.problems.length) continue;
        tree = x.tree; data = x.data;
      }
      const nodes = new Map(tree.map((n) => [n.id, n]));
      if (!nodes.has("root")) { errors.push(`${at}: no node has id root.`); continue; }
      if (kind === "widgets" && (nodes.get("root").component !== "widget" || (nodes.get("root").size || "small") !== unit.size))
        errors.push(`${at}: its root is a ${nodes.get("root").component}${nodes.get("root").size ? ` of size ${nodes.get("root").size}` : ""}. Fix: make root a widget with size ${unit.size}.`);
      const unknown = tree.filter((n) => !byId[n.component]);
      for (const n of unknown) errors.push(`${at}: node ${n.id} is a ${n.component}, which has no contract.`);
      if (unknown.length) continue;
      // Reachable from root, with no cycle.
      const seen = new Set();
      const walk = (id, trail) => {
        if (trail.includes(id)) { errors.push(`${at}: node ${id} holds itself (${[...trail, id].join(" → ")}).`); return; }
        if (seen.has(id) || !nodes.has(id)) return;
        seen.add(id);
        for (const c of childIds(nodes.get(id))) walk(c, [...trail, id]);
      };
      walk("root", []);
      for (const id of nodes.keys()) if (!seen.has(id)) errors.push(`${at}: node ${id} isn't reached from root. Fix: make it a child, or drop it.`);
      // The A2UI surface check, on the tree as the agent would send it.
      if (catalog) {
        const components = tree.map(({ component, ...rest }) => ({ ...rest, component: byId[component].a2ui?.name || component }));
        for (const problem of checkSurface({ surfaceId: item.id, components, data }, catalog)) errors.push(`${at}: ${problem.replace(/\.$/, "")}.`);
      }
      for (const n of kind === "blocks" ? tree : own) usedAll.add(n.component);
      for (const n of own) ownAll.add(n.component);
      const tag = { blocks: "block", widgets: "widget" }[kind] || "pattern";
      try {
        const html = renderTree(tree, byId, { prefix: `${tag.slice(0, 2)}-${item.id}-${unit.size ? unit.size + "-" : ""}`, data });
        for (const p of linkProblems(html)) errors.push(`${at}: ${p}. Fix: the id, or the attribute that names it.`);
        fixtures.push(`<div data-${tag}="${item.id}${unit.size ? "-" + unit.size : ""}">${html}</div>`);
      }
      catch (e) { errors.push(`${at}: doesn't render (${e.message}).`); }
    }
    // The components it uses match the ones its docs entry names.
    for (const slug of docs.components) if (!(DRAWN_BY[slug] || [slug]).some((c) => usedAll.has(c))) errors.push(`${file}: its docs entry names ${slug}, which the tree doesn't use.`);
    const named = new Set(docs.components.flatMap((slug) => DRAWN_BY[slug] || [slug]));
    for (const c of ownAll) if (!named.has(c) && !PRIMITIVES.has(c) && c !== "widget") errors.push(`${file}: the tree uses ${c}, which its docs entry doesn't name. Fix: add it to components in ${docsFile}, or drop it.`);
  }
  return errors;
}

export function checkContracts(root = defaultRoot, { parts: only = ["contracts", "trees"], errors = [] } = {}) {
  const schemaDir = join(root, "packages", "components", "schema");
  const schema = JSON.parse(readFileSync(join(schemaDir, "component.schema.json"), "utf8"));
  // The schemas $ref each other by file name: the component and shared schemas in packages/components, the tree schemas in packages/patterns.
  const registry = Object.fromEntries([schemaDir, join(root, "packages", "patterns", "schema")].flatMap((d) => readdirSync(d).filter((n) => n.endsWith(".schema.json")).map((n) => [n, JSON.parse(readFileSync(join(d, n), "utf8"))])));
  const dumped = JSON.parse(execFileSync(process.execPath, ["--input-type=module", "-e",
    "const [{COMPONENTS},{PATTERNS},{BLOCKS},{WIDGETS}]=await Promise.all(['component','pattern','block','widget'].map((k)=>import('./apps/docs/build/'+k+'_docs.mjs')));const by=(xs,f)=>Object.fromEntries(xs.map((x)=>[x.slug,f(x)]));console.log(JSON.stringify({widgetDocs:by(WIDGETS,(x)=>({since:x.since??null,components:x.components??[]})),docs:by(COMPONENTS,(c)=>[c.html,...(c.examples??[]).map((x)=>x.html)]),since:by(COMPONENTS,(c)=>c.since??null),patterns:PATTERNS.map((x)=>x.slug),patternDocs:by(PATTERNS,(x)=>({since:x.since??null,components:x.components??[],html:[x.html,...(x.examples??[]).map((e)=>e.html)]})),blockDocs:by(BLOCKS,(x)=>({since:x.since??null,components:x.components??[],patterns:x.patterns??[],html:[x.html,...(x.examples??[]).map((e)=>e.html)]}))}))"],
    { cwd: root, encoding: "utf8", maxBuffer: 1 << 28 }));
  const docs = dumped.docs, slugs = new Set([...Object.keys(docs), ...dumped.patterns]);
  const byId = Object.fromEntries(loadContracts(root).map(({ contract }) => [contract.id, contract]));
  const dontPages = [];
  const fixtures = [];
  const seen = new Set();
  if (only.includes("contracts")) {
    for (const { file, contract } of loadContracts(root)) {
      validate(contract, schema, file, errors, "", schema, registry);
      if (errors.length && errors.some((e) => e.startsWith(file))) continue;
      if (seen.has(contract.id)) errors.push(`${file}: id ${contract.id} is used twice.`);
      seen.add(contract.id);
      const slug = contract.docs || contract.id;
      if (slug !== "none" && docs[slug] && dumped.since[slug] !== contract.since) errors.push(`${file}: since is ${contract.since}, but its docs entry says ${dumped.since[slug]}. Fix: make them match (release.mjs dates both).`);
      if (slug !== "none" && !docs[slug]) errors.push(`${file}: no docs entry ${slug} in apps/docs/build/component_docs.mjs. Fix: set docs to its slug, or none.`);
      const props = contract.props;
      for (const [k, p] of Object.entries(props)) {
        if (p.type === "enum" && !p.values) errors.push(`${file}: enum prop ${k} has no values.`);
        if (p.default !== undefined && p.type === "enum" && !p.values.includes(p.default)) errors.push(`${file}: prop ${k} defaults to ${p.default}, which isn't one of its values.`);
      }
      // A tag that reads a prop (h{level}) reads an enum with a default, the only values render writes into a tag.
      for (const part of parts(contract.root)) for (const [, ref] of part.element.matchAll(/\{([^}]*)\}/g))
        if (props[ref]?.type !== "enum" || props[ref].default === undefined) errors.push(`${file}: the ${part.part} part's element reads ${ref}, which isn't an enum prop with a default. Fix: make it one, so the data can't write a tag.`);
      // A name a part may use: a prop, a repeat's index, ordinal and last, or a field of an items prop (item.icon).
      const fields = Object.assign({}, ...Object.values(props).filter((p) => p.type === "items").map((p) => p.fields));
      // An attribute that loads or navigates (href, src, poster, action, formaction, srcset) takes its value only from a
      // url prop or field, which the A2UI runtime checks for a safe scheme; a string would pass javascript: through.
      for (const part of parts(contract.root)) for (const [attr, value] of Object.entries(part.attrs || {})) {
        if (!/^(href|src|poster|action|formaction|srcset|data)$/i.test(attr) || typeof value !== "string") continue;
        for (const [, ref] of value.matchAll(/\{([\w.]+)\}/g)) {
          const [head, field] = ref.split(".");
          const type = head === "item" && field ? fields[field]?.type : props[ref]?.type;
          if (type !== undefined && type !== "url") errors.push(`${file}: the ${part.part || part.element} part's ${attr} reads ${ref}, a ${type}. Fix: make ${ref} a url, so the runtime checks its scheme.`);
        }
      }
      const REPEAT = { index: { type: "number" }, ordinal: { type: "number" }, first: { type: "boolean" }, last: { type: "boolean" }, item: { type: "string" } };
      const derivedNames = Object.keys(contract.derive || {});
      const overDerived = parts(contract.root).some((x) => derivedNames.includes((x.each || "").split(".")[0]));
      const known = (n) => {
        const [head, rest] = n.split(".");
        if (derivedNames.includes(head)) return { type: "derived", values: DERIVE[contract.derive[head]]?.values?.[rest] };  // computed before rendering (derive); a function may name a field's values
        if (rest === undefined) return props[n] || REPEAT[n];
        if (head === "item" && overDerived && !fields[rest]) return { type: "derived", field: true, required: true };  // a field of a derived list
        if (["item", "prev", "column"].includes(head) && fields[rest]) return { ...fields[rest], field: true, required: head !== "prev" && fields[rest].required };  // the first item has no prev
        if (head === "row") return REPEAT[rest];
      };
      const nameOf = (t) => t.replace(/^!/, "").split(/!?=|[<>~]/)[0].trim();
      for (const part of parts(contract.root)) {
        for (const [key, values] of Object.entries(part.variants || {})) {
          const [prop, cond] = key.split("|");
          for (const t of (cond || "").split("&")) { const n = nameOf(t); if (n && !known(n)) errors.push(`${file}: part ${part.part}'s ${key} variants depend on ${n}, which isn't a prop.`); }
          const p = known(prop);
          if (!p) { errors.push(`${file}: part ${part.part} has variants for ${prop}, which isn't a prop.`); continue; }
          if (p.type === "derived" && !p.values) continue;  // a derived field whose function names no values: nothing to hold it to
          const want = [...(p.type === "boolean" ? ["false", "true"] : p.values || []), ...(p.field && !p.required ? ["undefined"] : [])];  // an optional field may be left out
          for (const v of want) if (!(v in values)) errors.push(`${file}: part ${part.part} has no class set for ${prop}=${v}. Fix: add one (empty when it adds nothing).`);
          for (const v of Object.keys(values)) if (!want.includes(v)) errors.push(`${file}: part ${part.part} has a class set for ${prop}=${v}, which ${prop} can't be.`);
        }
        if (part.slot && props[part.slot]?.type !== "children") errors.push(`${file}: part ${part.part} has slot ${part.slot}, which isn't a children prop.`);
        const texts = [part.class, part.text, part.when, part.each, ...Object.values(part.attrs || {}), ...Object.values(part.wrap?.attrs || {})].filter((x) => typeof x === "string").join(" ").replace(/\{\?([^:}]+):/g, "{$1:");
        for (const m of texts.matchAll(PROP_REF)) if (!known(m[1])) errors.push(`${file}: part ${part.part} names {${m[1]}}, which isn't a prop.`);
        for (const t of (part.when || "").split("&")) { const n = nameOf(t); if (n && !known(n)) errors.push(`${file}: part ${part.part} is shown when ${n}, which isn't a prop.`); }
      }
      for (const c of contract.recipes || []) {
        const part = parts(contract.root).find((p) => p.part === c.part);
        if (!part) { errors.push(`${file}: recipe ${c.name} takes part ${c.part}, which the anatomy doesn't have.`); continue; }
        const base = new Set((part.class || "").split(/\s+/));
        for (const k of c.from) {
          const m = k.match(RECIPE_KEY);
          const key = m && variantKey(part, m[1]);
          if (k === "base" || (key && m[2] in part.variants[key])) continue;
          if (m) { errors.push(`${file}: recipe ${c.name} takes ${k}, which part ${c.part} has no class set for.`); continue; }
          for (const cls of k.split(/\s+/)) if (!base.has(cls)) errors.push(`${file}: recipe ${c.name} takes ${cls}, which isn't in part ${c.part}'s base.`);
        }
        if (c.of) {
          const of = (contract.recipes || []).find((r) => r.name === c.of);
          if (!of || of.of) errors.push(`${file}: recipe ${c.name} is written with ${c.of}, which isn't a base recipe of this contract.`);
          else if (of.part !== c.part) errors.push(`${file}: recipe ${c.name} takes part ${c.part}, but ${c.of} takes ${of.part}.`);
          else if (!c.replaces || !c.replaces.split(/\s+/).every((r) => of.from.includes(r))) errors.push(`${file}: recipe ${c.name} replaces ${c.replaces}, which ${c.of} doesn't take.`);
        } else if (c.replaces) errors.push(`${file}: recipe ${c.name} replaces ${c.replaces} but names no base recipe (of).`);
      }
      // Pseudo parts: each is drawn by a class this contract renders, and takes its recipe from a contract that exists.
      const rendered = new Set(parts(contract.root).flatMap((pt) => [...(pt.class || "").split(/\s+/), ...Object.values(pt.variants || {}).flatMap((v) => Object.values(v).flatMap((c) => c.split(/\s+/)))]));
      for (const ps of contract.pseudo || []) {
        if (!rendered.has(ps.utility)) errors.push(`${file}: pseudo ${ps.part} is drawn by ${ps.utility}, which no part of the contract renders. Fix: a variant that adds it.`);
        if (ps.from && !loadContracts(root).some(({ contract: c }) => c.id === ps.from.contract)) errors.push(`${file}: pseudo ${ps.part} takes its recipe from ${ps.from.contract}, which has no contract.`);
      }
      // Alternatives and don'ts: each names a real component or pattern; a don't renders, and one with a rule must be
      // flagged by the examples lint with that rule (checked below, one page per don't).
      for (const alt of contract.alternatives || []) if (!Object.hasOwn(byId, alt.use) && !slugs.has(alt.use)) errors.push(`${file}: alternative ${alt.use} isn't a component or pattern.`);
      for (const d of contract.donts || []) {
        if (d.instead && !slugs.has(d.instead)) errors.push(`${file}: don't ${d.id} says use ${d.instead} instead, which isn't a component or pattern.`);
        const forms = ["props", "tree", "html"].filter((k) => d[k] !== undefined);
        if (forms.length !== 1) { errors.push(`${file}: don't ${d.id} needs exactly one of props, tree or html.`); continue; }
        let html;
        try { html = d.html ?? (d.tree ? renderTree(d.tree, byId) : render(contract, d.props)); } catch (e) { errors.push(`${file}: don't ${d.id} doesn't render (${e.message}).`); continue; }
        dontPages.push({ file, d, html });
      }
      // Render every combination and every example, for the lint.
      const all = combos(contract);
      if (all.length > 5000) errors.push(`${file}: ${all.length} combinations of its enum and boolean props, more than the 5,000 the check renders. Fix: fewer variant props, or split the component.`);
      // A hero figure belongs in a widget (the size contract allows text-5xl only there), so its fixture sits in a widget's frame.
      // An accent heading belongs on an accent section, so its fixture sits on that surface.
      const frame = (combo, html) => (contract.id === "heading" && combo.tone === "accent" ? `<section class="bg-accent-1-9 fg-accent-1-contrast">${html}</section>` : contract.id === "text" && combo.variant === "hero" ? `<section class="@container overflow-clip">${html}</section>` : html);
      for (const combo of all.slice(0, 5000)) fixtures.push(`<div data-contract="${contract.id}">${frame(combo, render(contract, { ...sample(contract), ...combo }))}</div>`);
      for (const ex of contract.examples) fixtures.push(`<div data-contract="${contract.id}" data-example="${ex.id}">${render(contract, ex.props)}</div>`);
      // Links between parts (linkProblems), in each example, each combination, the sample with each optional string and
      // with all of them, and the docs examples.
      const strings = Object.entries(props).filter(([, p]) => p.type === "string" && !p.required).map(([k]) => ({ ...sample(contract), [k]: "Text" }));
      strings.push(Object.assign({}, ...strings));
      const linked = new Set([...contract.examples.map((ex) => ex.props), ...strings, ...all.slice(0, 5000).map((c) => ({ ...sample(contract), ...c }))].flatMap((p) => linkProblems(render(contract, p))));
      if (OPENS_ELSEWHERE.has(contract.id)) for (const p of linked) if (p.startsWith("popovertarget ")) linked.delete(p);
      for (const html of (slug === "none" ? [] : docs[slug]) || []) for (const p of linkProblems(html)) linked.add(`${p} (in its docs example)`);
      for (const p of linked) errors.push(`${file}: ${p}. Fix: the id, or the attribute that names it.`);
      // The docs examples: every element a recipe part would render is a combination the recipe can make. An element
      // may carry the base classes of several parts (a caret and a mark icon are both icon icon-sm ph-bold): it passes
      // when one of them makes it, and an error names the most specific.
      const isTag = (part, name) => new RegExp(`^${part.element.replace(/\{([\w-]+)\}/g, (_, p) => `(${(contract.props[p]?.values || []).join("|")})`)}$`).test(name);
      const base = (part) => (part.class || "").split(/\s+/).filter((c) => c && !c.includes("{"));
      const judge = (part, cls) => {
        const base = (part.class || "").split(/\s+/).filter((c) => c && !c.includes("{"));
        const templated = (part.class || "").split(/\s+/).filter((c) => c.includes("{")).map((c) => new RegExp("^" + c.replace(/\{[^}]+\}/g, "[a-z0-9-]+") + "$"));
        let rest = new Set(cls);
        for (const c of base) rest.delete(c);
        // Keys for one prop (tone|style=soft, tone|style=solid) are tried together: the best match among them wins. When
        // every key for a prop carries a condition, the element may be one where none holds (the last step's rule).
        const byProp = {};
        // A key's group is its prop and the name its condition tests: size|icon and size|!icon are alternatives, size
        // (no condition) applies beside them.
        const group = (key) => { const [p, c] = key.split("|"); return c ? `${p}|${c.replace(/^!/, "").split(/[=!<>&]/)[0]}` : p; };
        for (const [key, values] of Object.entries(part.variants)) (byProp[group(key)] ||= []).push([key, values]);
        for (const [prop, sets] of Object.entries(byProp)) {
          const options = sets.flatMap(([, values]) => Object.entries(values)).map(([v, c]) => [v, c.split(/\s+/).filter(Boolean)])
            .filter(([, c]) => c.every((x) => rest.has(x))).sort((a, b) => b[1].length - a[1].length);
          if (!options.length && sets.every(([key]) => key.includes("|"))) continue;
          if (!options.length) return `matches no ${prop} value`;
          for (const c of options[0][1]) rest.delete(c);
        }
        const extra = [...rest].filter((c) => !LAYOUT.test(c) && !templated.some((r) => r.test(c)));
        return extra.length ? `adds ${extra.join(" ")}, which the recipe doesn't make` : "";
      };
      const checked = parts(contract.root).map((part) => ({ part, base: (part.class || "").split(/\s+/).filter((c) => c && !c.includes("{")) }))
        .filter(({ base }) => base.length);  // a part without variants only clears an element; it is never what an error names
      for (const html of (slug === "none" ? [] : docs[slug]) || []) {
        for (const m of html.matchAll(/<([a-z][a-z0-9]*)\b[^>]*class="([^"]*)"/g)) {
          const cls = m[2].split(/\s+/).filter(Boolean);
          const candidates = checked.filter(({ part, base }) => isTag(part, m[1]) && base.every((c) => cls.includes(c))).sort((a, b) => b.base.length - a.base.length);
          if (!candidates.some(({ part }) => part.variants)) continue;
          if (candidates.some(({ part }) => !part.variants && (base(part).length === cls.filter((c) => !LAYOUT.test(c)).length || cls.every((c) => base(part).includes(c))))) continue;  // a plain part makes the element: its classes, layout aside, or all of them
          const verdicts = candidates.filter(({ part }) => part.variants).map(({ part }) => [part, judge(part, cls)]);
          if (verdicts.some(([, v]) => !v)) continue;
          const [part, why] = verdicts[0];
          errors.push(`${file}: a ${part.part} in the ${slug} docs examples ${why}: class="${m[2]}". Fix: ${why.startsWith("adds") ? "a variant in the contract, or drop it from the example" : "the recipe, or the example"}.`);
        }
      }
    }
  }
  if (only.includes("trees")) {
    errors.push(...checkTrees(root, "patterns", byId, dumped.patternDocs, registry, fixtures));
    errors.push(...checkTrees(root, "blocks", byId, dumped.blockDocs, registry, fixtures, loadPatterns(root)));
    errors.push(...checkTrees(root, "widgets", byId, dumped.widgetDocs, registry, fixtures));
  }
  if (dontPages.some((x) => x.d.rule)) {
    const dir = mkdtempSync(join(tmpdir(), "nowind-donts-"));
    try {
      const pages = dontPages.filter((x) => x.d.rule).map((x, i) => { const page = join(dir, `dont-${i}.html`); writeFileSync(page, `<!doctype html><body>\n${x.html}\n</body>`); return { ...x, page }; });
      let out = "";
      try { out = execFileSync(process.execPath, [join(root, "apps", "docs", "build", "templates.mjs"), "--lint-file", ...pages.map((p) => p.page)], { cwd: root, encoding: "utf8" }); } catch (e) { out = String(e.stdout); }
      for (const p of pages) if (!out.split("\n").some((l) => l.startsWith(p.page) && l.includes(`[rule: ${p.d.rule}]`))) errors.push(`${p.file}: don't ${p.d.id} should break ${p.d.rule}, but the examples lint doesn't flag it. Fix: the example, or the rule.`);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  }
  if (fixtures.length) {
    const dir = mkdtempSync(join(tmpdir(), "nowind-contracts-"));
    const page = join(dir, "contracts.html");
    writeFileSync(page, `<!doctype html><body>\n${fixtures.join("\n")}\n</body>`);
    try {
      execFileSync(process.execPath, [join(root, "apps", "docs", "build", "templates.mjs"), "--lint-file", page], { cwd: root, encoding: "utf8" });
    } catch (e) {
      for (const line of String(e.stdout).split("\n").filter((l) => l && !l.startsWith("note"))) errors.push(`components (rendered): ${line.replace(page, "contracts.html")}`);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }
  return errors;
}

// Keep the original ID for the chooser. Only Docs needs a page slug.
export function docsAlternatives(alternatives, byId) {
  return alternatives.flatMap(alt => {
    const slug = Object.hasOwn(byId, alt.use) ? byId[alt.use].docs : undefined;
    return slug === "none" ? [] : [{ ...alt, use: slug || alt.use }];
  });
}

// For the docs (apps/docs/build/templates.mjs): contracts with their alternatives and rendered don'ts, by docs slug.
export function docsExtras(root = defaultRoot) {
  const all = loadContracts(root);
  const byId = Object.fromEntries(all.map(({ contract }) => [contract.id, contract]));
  const out = {};
  // Each widget drawn at each size, for its docs page: the markup comes from the trees, never written twice.
  const widgetDir = join(root, "packages", "patterns", "widgets");
  out._widgets = {};
  for (const name of existsSync(widgetDir) ? readdirSync(widgetDir).filter((n) => n.endsWith(".json")).sort() : []) {
    const w = JSON.parse(readFileSync(join(widgetDir, name), "utf8"));
    out._widgets[w.id] = Object.fromEntries(Object.entries(w.sizes).map(([size, u]) => [size, renderTree(u.tree, byId, { prefix: `doc-${w.id}-${size}-`, data: w.data || {} })]));
  }
  for (const { contract } of all) {
    const slug = contract.docs || contract.id;
    if (slug === "none") continue;
    if (Object.hasOwn(out, slug)) throw new Error(`Multiple component contracts claim Docs page ${slug}`);
    out[slug] = {
      contract,
      alternatives: docsAlternatives(contract.alternatives || [], byId),
      donts: (contract.donts || []).map((d) => ({ ...d, html: d.html ?? (d.tree ? renderTree(d.tree, byId) : render(contract, d.props)) })),
    };
  }
  return out;
}

// Run as a script (compared by real path: a temporary copy may sit behind a symlink, /var → /private/var on macOS).
const isMain = process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
if (isMain && process.argv.includes("--docs-extras")) {
  // Exit once the write has drained: a pipe takes 64 KB at a time, and exiting early would cut the JSON short.
  process.stdout.write(JSON.stringify(docsExtras()), () => process.exit(0));
}

if (isMain && !process.argv.includes("--docs-extras")) {
  const errors = checkContracts();
  for (const e of errors) console.log(`ERROR ${e}`);
  console.log(`contracts: ${loadContracts().length} contract(s), ${errors.length} error(s)`);
  process.exit(errors.length ? 1 : 0);
}
