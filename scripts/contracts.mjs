#!/usr/bin/env node
// Component contracts (contracts/components/*.json, schemas in contracts/schema): checks each against its schema and itself, renders every
// combination of its variant props and its examples through scripts/render.mjs and lints the result with the examples
// lint, and checks that every element in the component's docs examples that its recipe would render (same element,
// all the part's base classes) is a combination the recipe can make. Also builds the convenience classes a contract
// lists, for scripts/components.mjs.
// Usage: node scripts/contracts.mjs [--check]   (check.mjs runs it with --check; prints findings, exits 1 on any)
import { readFileSync, readdirSync, writeFileSync, mkdtempSync, rmSync, realpathSync } from "node:fs";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { validate } from "./schema.mjs";
import { render, renderTree, parts, holds } from "./render.mjs";

const defaultRoot = join(dirname(fileURLToPath(import.meta.url)), "..");

export function loadContracts(root = defaultRoot) {
  const dir = join(root, "contracts", "components");
  return readdirSync(dir).filter((n) => n.endsWith(".json")).sort()
    .map((n) => ({ file: `contracts/components/${n}`, contract: JSON.parse(readFileSync(join(dir, n), "utf8")) }));
}

// A convenience class's recipe: each from entry is base, prop.value, or literal classes that must be in the part's base.
export function convenienceRecipes(root = defaultRoot) {
  const out = [];
  for (const { contract } of loadContracts(root)) {
    for (const c of contract.convenience || []) {
      const part = parts(contract.root).find((p) => p.part === c.part);
      const classes = c.from.flatMap((k) => {
        if (k === "base") return (part.class || "").split(/\s+/);
        const m = k.match(/^([\w-]+)\.([\w-]+)$/);
        const key = m && Object.keys(part.variants || {}).find((k) => k.split("|")[0] === m[1]);
        if (key) return (part.variants[key][m[2]] || "").split(/\s+/);
        return k.split(/\s+/);
      }).filter(Boolean);
      out.push({ name: c.name, use: c.use, recipe: classes.join(" "), contract: contract.id });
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

function sample(contract) {
  const p = {};
  for (const [k, d] of Object.entries(contract.props)) {
    if (d.type === "string") p[k] = d.required ? `${contract.name} ${k}` : undefined;
    if (d.type === "id") p[k] = `cx-${contract.id}`;
    if (d.type === "options") p[k] = ["One", "Two"];
    if (d.type === "rows") p[k] = [["One a", "One b", "One c"], ["Two a", "Two b", "Two c"]];
    if (d.type === "items") p[k] = ["One", "Two", "Three"].map((label, i) => Object.fromEntries(Object.entries(d.fields).map(([f, fd]) =>
      [f, fd.type === "icon" ? "circle" : fd.type === "enum" ? fd.values[i % fd.values.length] : fd.type === "number" ? i + 1 : fd.type === "boolean" ? i === 0 : fd.type === "url" ? "#" : `${label} ${f}`])));
    if (d.type === "icon" && d.required) p[k] = "circle";
    if (d.type === "children") p[k] = ['<p class="text-base">A child</p>'];
    if (d.type === "number" && d.required) p[k] = 10;
    if (d.type === "url" && d.required) p[k] = "#";
  }
  return p;
}

export function checkContracts(root = defaultRoot) {
  const errors = [];
  const schemaDir = join(root, "contracts", "schema");
  const schema = JSON.parse(readFileSync(join(schemaDir, "component.schema.json"), "utf8"));
  const registry = Object.fromEntries(readdirSync(schemaDir).filter((n) => n.endsWith(".schema.json")).map((n) => [n, JSON.parse(readFileSync(join(schemaDir, n), "utf8"))]));
  const dumped = JSON.parse(execFileSync("python3", ["-c",
    "import json,sys;sys.path.insert(0,'scripts');from component_docs import COMPONENTS;from pattern_docs import PATTERNS;print(json.dumps({'docs':{c['slug']:[c['html']]+[x['html'] for x in c.get('examples',[])] for c in COMPONENTS},'since':{c['slug']:c.get('since') for c in COMPONENTS},'patterns':[x['slug'] for x in PATTERNS]}))"],
    { cwd: root, encoding: "utf8" }));
  const docs = dumped.docs, slugs = new Set([...Object.keys(docs), ...dumped.patterns]);
  const byId = Object.fromEntries(loadContracts(root).map(({ contract }) => [contract.id, contract]));
  const dontPages = [];
  const fixtures = [];
  const seen = new Set();
  for (const { file, contract } of loadContracts(root)) {
    validate(contract, schema, file, errors, "", schema, registry);
    if (errors.length && errors.some((e) => e.startsWith(file))) continue;
    if (seen.has(contract.id)) errors.push(`${file}: id ${contract.id} is used twice.`);
    seen.add(contract.id);
    const slug = contract.docs || contract.id;
    if (slug !== "none" && docs[slug] && dumped.since[slug] !== contract.since) errors.push(`${file}: since is ${contract.since}, but its docs entry says ${dumped.since[slug]}. Fix: make them match (release.mjs dates both).`);
    if (slug !== "none" && !docs[slug]) errors.push(`${file}: no docs entry ${slug} in scripts/component_docs.py. Fix: set docs to its slug, or none.`);
    const props = contract.props;
    for (const [k, p] of Object.entries(props)) {
      if (p.type === "enum" && !p.values) errors.push(`${file}: enum prop ${k} has no values.`);
      if (p.default !== undefined && p.type === "enum" && !p.values.includes(p.default)) errors.push(`${file}: prop ${k} defaults to ${p.default}, which isn't one of its values.`);
    }
    // A name a part may use: a prop, a repeat's index, ordinal and last, or a field of an items prop (item.icon).
    const fields = Object.assign({}, ...Object.values(props).filter((p) => p.type === "items").map((p) => p.fields));
    const REPEAT = { index: { type: "number" }, ordinal: { type: "number" }, first: { type: "boolean" }, last: { type: "boolean" }, item: { type: "string" } };
    const known = (n) => {
      const [head, rest] = n.split(".");
      if (rest === undefined) return props[n] || REPEAT[n];
      if (["item", "prev", "column"].includes(head) && fields[rest]) return { ...fields[rest], field: true, required: head !== "prev" && fields[rest].required };  // the first item has no prev
      if (head === "row") return REPEAT[rest];
    };
    const nameOf = (t) => t.replace(/^!/, "").split(/!?=|[<>]/)[0].trim();
    for (const part of parts(contract.root)) {
      for (const [key, values] of Object.entries(part.variants || {})) {
        const [prop, cond] = key.split("|");
        for (const t of (cond || "").split("&")) { const n = nameOf(t); if (n && !known(n)) errors.push(`${file}: part ${part.part}'s ${key} variants depend on ${n}, which isn't a prop.`); }
        const p = known(prop);
        if (!p) { errors.push(`${file}: part ${part.part} has variants for ${prop}, which isn't a prop.`); continue; }
        const want = [...(p.type === "boolean" ? ["false", "true"] : p.values || []), ...(p.field && !p.required ? ["undefined"] : [])];  // an optional field may be left out
        for (const v of want) if (!(v in values)) errors.push(`${file}: part ${part.part} has no class set for ${prop}=${v}. Fix: add one (empty when it adds nothing).`);
        for (const v of Object.keys(values)) if (!want.includes(v)) errors.push(`${file}: part ${part.part} has a class set for ${prop}=${v}, which ${prop} can't be.`);
      }
      if (part.slot && props[part.slot]?.type !== "children") errors.push(`${file}: part ${part.part} has slot ${part.slot}, which isn't a children prop.`);
      const texts = [part.class, part.text, part.when, part.each, ...Object.values(part.attrs || {}), ...Object.values(part.wrap?.attrs || {})].filter((x) => typeof x === "string").join(" ").replace(/\{\?([^:}]+):/g, "{$1:");
      for (const m of texts.matchAll(PROP_REF)) if (!known(m[1])) errors.push(`${file}: part ${part.part} names {${m[1]}}, which isn't a prop.`);
      for (const t of (part.when || "").split("&")) { const n = nameOf(t); if (n && !known(n)) errors.push(`${file}: part ${part.part} is shown when ${n}, which isn't a prop.`); }
    }
    for (const c of contract.convenience || []) {
      const part = parts(contract.root).find((p) => p.part === c.part);
      if (!part) { errors.push(`${file}: convenience ${c.name} takes part ${c.part}, which the anatomy doesn't have.`); continue; }
      const base = new Set((part.class || "").split(/\s+/));
      for (const k of c.from) {
        const m = k.match(/^([\w-]+)\.([\w-]+)$/);
        const key = m && Object.keys(part.variants || {}).find((x) => x.split("|")[0] === m[1]);
        if (k === "base" || (key && m[2] in part.variants[key])) continue;
        if (m) { errors.push(`${file}: convenience ${c.name} takes ${k}, which part ${c.part} has no class set for.`); continue; }
        for (const cls of k.split(/\s+/)) if (!base.has(cls)) errors.push(`${file}: convenience ${c.name} takes ${cls}, which isn't in part ${c.part}'s base.`);
      }
    }
    // Pseudo parts: each is drawn by a class this contract renders, and takes its recipe from a contract that exists.
    const rendered = new Set(parts(contract.root).flatMap((pt) => [...(pt.class || "").split(/\s+/), ...Object.values(pt.variants || {}).flatMap((v) => Object.values(v).flatMap((c) => c.split(/\s+/)))]));
    for (const ps of contract.pseudo || []) {
      if (!rendered.has(ps.utility)) errors.push(`${file}: pseudo ${ps.part} is drawn by ${ps.utility}, which no part of the contract renders. Fix: a variant that adds it.`);
      if (ps.from && !loadContracts(root).some(({ contract: c }) => c.id === ps.from.contract)) errors.push(`${file}: pseudo ${ps.part} takes its recipe from ${ps.from.contract}, which has no contract.`);
    }
    // Alternatives and don'ts: each names a real component or pattern; a don't renders, and one with a rule must be
    // flagged by the examples lint with that rule (checked below, one page per don't).
    for (const alt of contract.alternatives || []) if (!slugs.has(alt.use)) errors.push(`${file}: alternative ${alt.use} isn't a component or pattern.`);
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
    for (const combo of all.slice(0, 5000)) fixtures.push(`<div data-contract="${contract.id}">${render(contract, { ...sample(contract), ...combo })}</div>`);
    for (const ex of contract.examples) fixtures.push(`<div data-contract="${contract.id}" data-example="${ex.id}">${render(contract, ex.props)}</div>`);
    // The docs examples: every element a recipe part would render is a combination the recipe can make. An element
    // may carry the base classes of several parts (a caret and a mark icon are both icon icon-sm ph-bold): it passes
    // when one of them makes it, and an error names the most specific.
    const base = (part) => (part.class || "").split(/\s+/).filter((c) => c && !c.includes("{"));
    const judge = (part, cls) => {
      const base = (part.class || "").split(/\s+/).filter((c) => c && !c.includes("{"));
      const templated = (part.class || "").split(/\s+/).filter((c) => c.includes("{")).map((c) => new RegExp("^" + c.replace(/\{[^}]+\}/g, "[a-z0-9-]+") + "$"));
      let rest = new Set(cls);
      for (const c of base) rest.delete(c);
      // Keys for one prop (tone|style=soft, tone|style=solid) are tried together: the best match among them wins. When
      // every key for a prop carries a condition, the element may be one where none holds (the last step's rule).
      const byProp = {};
      for (const [key, values] of Object.entries(part.variants)) (byProp[key.split("|")[0]] ||= []).push([key, values]);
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
        const candidates = checked.filter(({ part, base }) => part.element === m[1] && base.every((c) => cls.includes(c))).sort((a, b) => b.base.length - a.base.length);
        if (!candidates.some(({ part }) => part.variants)) continue;
        if (candidates.some(({ part }) => !part.variants && base(part).length === cls.filter((c) => !LAYOUT.test(c)).length)) continue;
        const verdicts = candidates.filter(({ part }) => part.variants).map(({ part }) => [part, judge(part, cls)]);
        if (verdicts.some(([, v]) => !v)) continue;
        const [part, why] = verdicts[0];
        errors.push(`${file}: a ${part.part} in the ${slug} docs examples ${why}: class="${m[2]}". Fix: ${why.startsWith("adds") ? "a variant in the contract, or drop it from the example" : "the recipe, or the example"}.`);
      }
    }
  }
  if (dontPages.some((x) => x.d.rule)) {
    const dir = mkdtempSync(join(tmpdir(), "nowind-donts-"));
    try {
      const pages = dontPages.filter((x) => x.d.rule).map((x, i) => { const page = join(dir, `dont-${i}.html`); writeFileSync(page, `<!doctype html><body>\n${x.html}\n</body>`); return { ...x, page }; });
      let out = "";
      try { out = execFileSync("python3", [join(root, "scripts", "templates.py"), "--lint-file", ...pages.map((p) => p.page)], { cwd: root, encoding: "utf8" }); } catch (e) { out = String(e.stdout); }
      for (const p of pages) if (!out.split("\n").some((l) => l.startsWith(p.page) && l.includes(`[rule: ${p.d.rule}]`))) errors.push(`${p.file}: don't ${p.d.id} should break ${p.d.rule}, but the examples lint doesn't flag it. Fix: the example, or the rule.`);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  }
  if (fixtures.length) {
    const dir = mkdtempSync(join(tmpdir(), "nowind-contracts-"));
    const page = join(dir, "contracts.html");
    writeFileSync(page, `<!doctype html><body>\n${fixtures.join("\n")}\n</body>`);
    try {
      execFileSync("python3", [join(root, "scripts", "templates.py"), "--lint-file", page], { cwd: root, encoding: "utf8" });
    } catch (e) {
      for (const line of String(e.stdout).split("\n").filter((l) => l && !l.startsWith("note"))) errors.push(`components (rendered): ${line.replace(page, "contracts.html")}`);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }
  return errors;
}

// For the docs (scripts/templates.py): each contract's alternatives and rendered don'ts, by docs slug.
export function docsExtras(root = defaultRoot) {
  const all = loadContracts(root);
  const byId = Object.fromEntries(all.map(({ contract }) => [contract.id, contract]));
  const out = {};
  for (const { contract } of all) {
    const slug = contract.docs || contract.id;
    if (slug === "none") continue;
    out[slug] = {
      alternatives: contract.alternatives || [],
      donts: (contract.donts || []).map((d) => ({ ...d, html: d.html ?? (d.tree ? renderTree(d.tree, byId) : render(contract, d.props)) })),
    };
  }
  return out;
}

// Run as a script (compared by real path: a temporary copy may sit behind a symlink, /var → /private/var on macOS).
const isMain = process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
if (isMain && process.argv.includes("--docs-extras")) {
  process.stdout.write(JSON.stringify(docsExtras()));
  process.exit(0);
}

if (isMain) {
  const errors = checkContracts();
  for (const e of errors) console.log(`ERROR ${e}`);
  console.log(`contracts: ${loadContracts().length} contract(s), ${errors.length} error(s)`);
  process.exit(errors.length ? 1 : 0);
}
