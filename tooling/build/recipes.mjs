#!/usr/bin/env node
// Recipes: each is a recipe of Nowind utility classes, written out by copying every utility rule the recipe
// uses (pseudo-states, variants and media queries included) under the new class. A recipe is therefore the
// same as its utility stack, by construction. They ship in their own file, dist/nowind.recipes.css, in the
// `nowind.recipes` layer, which the main bundle orders before `nowind.utilities`, so any utility on the element still wins.
// Writes dist/nowind.recipes.css, its minified copy and nowind.recipes.manifest.json.
// Usage: node tooling/build/recipes.mjs   (run after utilities.mjs; check.mjs confirms the output matches)
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { recipeClasses } from "../checks/contracts.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

const BADGE_TONES = { neutral: "neutral", accent: "accent-1", success: "success", warning: "warning", danger: "danger", info: "info" };

// Button, field and card come from their contracts (packages/components/components/*.json), so a recipe is the same
// class set the contract's recipe renders; the rest are defined here until their components have contracts.
const fromContracts = Object.fromEntries(recipeClasses(root).map((r) => [r.name, r]));
const contract = (name) => { const r = fromContracts[name]; if (!r) throw new Error(`no contract lists the recipe ${name}`); return r; };

export const RECIPES = [
  contract("btn"),
  ...["primary", "secondary", "soft", "ghost", "danger"].map((t) => contract(`btn-${t}`)),
  ...["sm", "lg"].map((s) => contract(`btn-${s}`)),
  contract("icon-btn"),
  ...["sm", "lg"].map((s) => contract(`icon-btn-${s}`)),
  contract("field"),
  ...["sm", "lg"].map((s) => contract(`field-${s}`)),
  contract("badge"),
  ...Object.keys(BADGE_TONES).map((t) => contract(`badge-${t}`)),
  contract("card"),
  contract("segmented"),
  contract("segment"),
  contract("select"),
  ...["sm", "lg"].map((s) => contract(`select-${s}`)),
  contract("textarea"),
  contract("tab"),
  contract("menu-item"),
  contract("alert"),
  ...["info", "success", "warning", "danger"].map((t) => contract(`alert-${t}`)),
];

// A small CSS reader: rules and at-rules with their children. Nowind's CSS has no comments and no braces in strings.
function parse(css) {
  let i = 0;
  const block = () => {
    const out = [];
    while (i < css.length) {
      while (/\s/.test(css[i] || "")) i++;
      if (i >= css.length || css[i] === "}") { i++; return out; }
      const start = i;
      while (i < css.length && css[i] !== "{" && css[i] !== ";" && css[i] !== "}") i++;
      const head = css.slice(start, i).trim();
      if (css[i] === ";") { i++; out.push({ type: "statement", head }); continue; }
      if (css[i] === "}") continue;
      i++;
      if (head.startsWith("@")) out.push({ type: "at", head, kids: block() });
      else { const b = i; let d = 1; while (d) { if (css[i] === "{") d++; else if (css[i] === "}") d--; i++; } out.push({ type: "rule", head, body: css.slice(b, i - 1).trim() }); }
    }
    return out;
  };
  return block();
}

const esc = (cls) => cls.replace(/([:/.@\[\]%!])/g, "\\$1").replace(/^(\d)/, (d) => `\\3${d} `);  // CSS writes a leading digit as a hex escape: .\32 xl\:…

// Replace .token with .name in a selector, outside :has() and :not() (where it would invert a rule), and only where
// the class name ends there.
function rename(selector, token, name) {
  const needle = "." + esc(token);
  let out = "", depth = 0, hasDepth = -1, i = 0;
  while (i < selector.length) {
    const fn = selector.startsWith(":has(", i) ? ":has(" : selector.startsWith(":not(", i) ? ":not(" : null;
    if (fn) { if (hasDepth < 0) hasDepth = depth; out += fn; depth++; i += fn.length; continue; }
    const ch = selector[i];
    if (ch === "(") depth++;
    if (ch === ")") { depth--; if (depth === hasDepth) hasDepth = -1; }
    if (hasDepth < 0 && selector.startsWith(needle, i) && !/[\w\\-]/.test(selector[i + needle.length] || "")) { out += "." + name; i += needle.length; continue; }
    out += ch; i++;
  }
  return out;
}
// A rule's :where(…) condition may name another class of the same stack (.px-control:where(.h-control …): a cell rule
// for controls only); the recipe carries the whole stack, so those names become it too.
function inWhere(sel, tokens, name) {
  let out = "", i = 0;
  while (i < sel.length) {
    const at = sel.indexOf(":where(", i);
    if (at < 0) { out += sel.slice(i); break; }
    let d = 0, j = at + 6;
    for (; j < sel.length; j++) { if (sel[j] === "(") d++; else if (sel[j] === ")" && --d === 0) break; }
    const body = tokens.reduce((acc, t) => rename(acc, t, name), sel.slice(at + 7, j));
    out += sel.slice(i, at) + ":where(" + body + ")";
    i = j + 1;
  }
  return out;
}
const splitList = (sel) => { const parts = []; let d = 0, s = 0; for (let i = 0; i < sel.length; i++) { if (sel[i] === "(") d++; else if (sel[i] === ")") d--; else if (sel[i] === "," && !d) { parts.push(sel.slice(s, i).trim()); s = i + 1; } } parts.push(sel.slice(s).trim()); return parts; };

const tree = ["packages/core/generated/reset.css", "packages/core/generated/defaults.css", "packages/core/generated/nowind.css"].flatMap((f) => parse(readFileSync(join(root, f), "utf8")));
// The utilities sit in nowind.utilities' sublayers (nowind.utilities.base, .bp-md, .state …), in cascade order: read them as one list.
const nowindLayers = tree.filter((n) => n.type === "at" && /^@layer nowind\.utilities\.[\w-]+$/.test(n.head));
const utilities = nowindLayers.length ? { kids: nowindLayers.flatMap((n) => n.kids) } : null;
const SUB_ORDER = readFileSync(join(root, "packages/core/generated/nowind.css"), "utf8").split("\n")[1];
const reset = tree.find((n) => n.type === "at" && n.head === "@layer nowind.reset");
const defaults = tree.find((n) => n.type === "at" && n.head === "@layer nowind.defaults");  // any rule there keyed on a recipe class follows the class (none today: its rules are on elements)
if (!utilities || !reset || !defaults) throw new Error("recipes: packages/core/generated/reset.css, packages/core/generated/defaults.css and packages/core/generated/nowind.css each need their @layer block");

const defined = new Set();
const walk = (nodes, fn) => nodes.forEach((n) => n.type === "at" ? walk(n.kids, fn) : n.type === "rule" && fn(n));
const unesc = (c) => c.replace(/\\([0-9a-fA-F]{1,6}) ?/g, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/\\(.)/g, "$1");
walk(utilities.kids, (r) => { for (const m of r.head.matchAll(/\.((?:[\w-]|\\[0-9a-fA-F]{1,6} ?|\\.)+)/g)) defined.add(unesc(m[1])); });

// A rule that styles a child of the class (.h-nested > .icon) must stay in the nowind.utilities layer, where it outranks the
// child's own utilities (icon-sm) as it does for the stack; rules on the element itself go in recipes.
const flat = (sel) => { let o = "", d = 0; for (const ch of sel) { if (ch === "(") d++; if (!d) o += ch; if (ch === ")") d--; } return o; };
const targetsChild = (sel, name) => new RegExp(`\\.${name}(?![\\w-])[^\\s>+~]*\\s*[>+~\\s]\\s*[^\\s]`).test(flat(sel));
function emit(nodes, tokens, name, keep = () => true, base = null) {
  const out = [];
  for (const n of nodes) {
    if (n.type === "at") { const kids = emit(n.kids, tokens, name, keep, base); if (kids.length) out.push(`${n.head} {\n${kids.map((k) => "  " + k.replace(/\n/g, "\n  ")).join("\n")}\n}`); continue; }
    if (n.type !== "rule") continue;
    // A compound of two classes of the stack (.select-base.h-7) holds on the recipe's one class (.select-sm).
    // A size recipe's compound with its base's class (.select-base.h-7) holds on the pair (.select.select-sm).
    const compound = (p) => {
      if (/[\s>+~]/.test(flat(p).trim())) return null;
      const hit = tokens.filter((t) => p !== rename(p, t, "\u0000")), from = base ? base.tokens.filter((t) => !tokens.includes(t) && p !== rename(p, t, "\u0000")) : [];
      return hit.length && hit.length + from.length > 1 ? [hit, from] : null;
    };
    const one = (q, n) => q.replace(new RegExp(`(\\.${n}(?![\\w-]))+`, "g"), "." + n);
    const whole = (p, [hit, from]) => one(one(from.reduce((q, t) => rename(q, t, base.name), hit.reduce((q, t) => rename(q, t, name), p)), name), base?.name ?? name);
    const parts = splitList(n.head).flatMap((p) => { const hit = compound(p); return hit ? [inWhere(whole(p, hit), tokens, name)] : tokens.filter((t) => p !== rename(p, t, "\u0000")).map((t) => inWhere(rename(p, t, name), tokens, name)); }).filter((p) => keep(p));
    if (parts.length) out.push(`${[...new Set(parts)].join(", ")} { ${n.body} }`);
  }
  // Merge neighbouring rules with the same selector, so .btn reads as one block.
  const merged = [];
  for (const r of out) {
    const m = r.match(/^([^{@]+) \{ ([^{}]*) \}$/), last = merged[merged.length - 1], lm = last && last.match(/^([^{@]+) \{ ([^{}]*) \}$/);
    if (m && lm && m[1] === lm[1]) merged[merged.length - 1] = `${m[1]} { ${lm[2].replace(/;?\s*$/, ";")} ${m[2]} }`;
    else merged.push(r);
  }
  return merged;
}

const sections = [], childRules = [], resetRules = [], defaultRules = [], manifest = [];
for (const { name, use, recipe, of, replaces } of RECIPES) {
  const tokens = recipe.split(/\s+/);
  const missing = tokens.filter((t) => !defined.has(t));
  if (missing.length) throw new Error(`recipes: ${name} uses ${missing.join(", ")}, which packages/core/generated/nowind.css doesn't define`);
  if (of) {
    // A size recipe stands for the base's stack with its md classes swapped out: whatever those classes set on the
    // element that this recipe's classes don't (btn's own --_nest, from rounded-sm) goes back to the layer below.
    const props = (classes) => new Set(utilities.kids.filter((n) => n.type === "rule" && classes.some((c) => n.head === "." + esc(c)))
      .flatMap((n) => n.body.split(";").map((d) => d.split(":")[0].trim()).filter(Boolean)));
    const own = props(tokens), back = [...props(replaces.split(/\s+/))].filter((p) => !own.has(p));
    if (back.length) sections.push(`.${name} { ${back.map((p) => `${p}: revert-layer;`).join(" ")} }`);
  }
  const base = of ? { name: of, tokens: RECIPES.find((r) => r.name === of).recipe.split(/\s+/) } : null;
  sections.push(...emit(utilities.kids, tokens, name, (p) => !targetsChild(p, name), base));
  childRules.push(...emit(utilities.kids, tokens, name, (p) => targetsChild(p, name)));
  resetRules.push(...emit(reset.kids, tokens, name));
  defaultRules.push(...emit(defaults.kids, tokens, name));
  manifest.push({ class: name, recipe, use, ...(of ? { of, replaces } : {}) });
}

// A rule between two classes of one stack (.h-control > .h-full: a segment fills its group) holds between the two
// recipes of one contract too (.segmented > .segment), so the pair renders as its two stacks do.
for (const parent of RECIPES) for (const child of RECIPES) {
  if (parent === child || !parent.contract || parent.contract !== child.contract) continue;
  const pt = parent.recipe.split(/\s+/), ct = child.recipe.split(/\s+/);
  for (const r of utilities.kids.filter((n) => n.type === "rule")) {  // top-level rules only: one inside @media would lose its query
    for (const sel of splitList(r.head)) for (const a of pt) for (const b of ct) {
      const one = rename(sel, a, "\u0000"), both = rename(one, b, "\u0001");
      if (one === sel || both === one || !targetsChild(both.replace("\u0000", "p").replace("\u0001", "c"), "p")) continue;
      childRules.push(`${rename(rename(sel, a, parent.name), b, child.name)} { ${r.body} }`);
    }
  }
}

const block = (layer, rules) => rules.length ? `\n@layer ${layer} {\n${rules.map((s) => "  " + s.replace(/\n/g, "\n  ")).join("\n")}\n}\n` : "";
const ORDER = readFileSync(join(root, "packages/core/generated/nowind.css"), "utf8").split("\n")[0];
const css = `${ORDER}\n${SUB_ORDER}\n${block("nowind.reset", resetRules)}${block("nowind.defaults", defaultRules)}${block("nowind.recipes", sections)}${block("nowind.utilities.base", childRules)}`;
const min = css.replace(/\s+/g, " ").replace(/\s*([{};])\s*/g, "$1").replace(/;}/g, "}").replace(/,\s+(?![^(]*\))/g, ",").trim() + "\n";
let depth = 0; for (const ch of css) { depth += ch === "{" ? 1 : ch === "}" ? -1 : 0; if (depth < 0) throw new Error("recipes: unbalanced braces"); }
if (depth) throw new Error("recipes: unbalanced braces");

mkdirSync(join(root, "packages/core/dist"), { recursive: true });
writeFileSync(join(root, "packages/core/dist/nowind.recipes.css"), css);
writeFileSync(join(root, "packages/core/dist/nowind.recipes.min.css"), min);
// nowind.all.min.css: the core and every pack in one file, for a page that wants one link (a demo, a CodePen). Written
// here because this script runs last; each part declares the same layer order, so one statement opens the file.
{
  const read = (f) => readFileSync(join(root, "packages/core/dist", f), "utf8");
  const head = (css) => css.match(/^@layer[^;]+;@layer[^;]+;/)?.[0] ?? "";
  const files = ["nowind.min.css", "nowind.roles.min.css", "nowind.recipes.min.css", "nowind.shorthands.min.css"].map(read);
  const all = files.map((css, i) => (i ? css.slice(head(css).length) : css).trim()).join("\n") + "\n";
  writeFileSync(join(root, "packages/core/dist/nowind.all.min.css"), all);
}
writeFileSync(join(root, "packages/core/generated/nowind.recipes.manifest.json"), JSON.stringify({
  generated: "by tooling/build/recipes.mjs; edit the RECIPES there, not this file",
  description: "Recipes for the most repeated utility stacks in the examples (mined by count and length). Each is written by copying the utility rules its recipe uses, so it is the same as its stack. They ship in dist/nowind.recipes.css, in the recipes layer, which comes before nowind. A size recipe (btn-lg) goes with its base (btn btn-lg) and replaces the base's md size classes: any utility on the element still wins. The examples and the site use the utility classes; these are for people writing markup by hand or by generation.",
  layer: "nowind.recipes (declared between nowind.styles and nowind.utilities)",
  classes: manifest,
}, null, 2) + "\n");
console.log(`packages/core/dist/nowind.recipes.css  ${RECIPES.length} classes, ${(Buffer.byteLength(css) / 1024).toFixed(1)} KiB (${(gzipSync(min).length / 1024).toFixed(1)} KiB gzip minified)`);
