#!/usr/bin/env node
// Lint: the one lint, for authors' HTML, JSX and TSX, with no dependencies: only Node's own modules, so it runs from a copy
// (dist/js/nowind.lint.mjs) with nothing installed. The docs lint (node apps/docs/build/templates.mjs --lint and
// --lint-file) runs on the same rules: its exports are at "The docs lint's rules" below.
//
//   node nowind.lint.mjs <files or folders…> [--packs roles,recipes] [--json]
//   node nowind.lint.mjs --page <pages or folders…> [--json]    the page lint: every rule below plus the size, geometry,
//                                                              behaviour and defaults audits the docs' examples pass
//
// Exit codes: 0 no findings, 1 findings, 2 bad usage, a path that doesn't exist or paths that hold no file to check.
//
// Files are .html, .htm, .jsx, .tsx, .js and .mjs (a folder is searched for them, skipping node_modules and dot
// folders). It reports, as file:line: [rule] message, and exits 1 on any:
//   undefined-class    a class the bundle doesn't define, or a pack's class the file doesn't link or import
//   same-property      two classes on one element that set the same property (icon and its modifiers give way)
//   variant-attribute  an on-state variant (pressed:, selected:, …) without the attribute that fires it
//   step-by-job        a palette step off its job (fills, borders, text, icons)
//   on-solid, on-state text on a solid off its contrast token; quiet text in a row that turns solid
// and, as notes that never fail, what a partly styled button or field takes from the defaults layer ([defaults]).
// Recipes (btn, field, …) count as the utility stacks they stand for, and named space steps (p-md) as numeric ones.
//
// In JSX a class list is read from class= and className= strings, template literals (a part with ${…} in it is a
// pattern, which is skipped) and the string arguments of clsx, cn, classnames, classNames, twMerge and cx. A string
// inside a condition (cond && "h-6", a ternary, an object key) is an alternative: it is checked, but never paired with
// another class for same-property. Any other expression is a class it can't read: skipped, and counted. A component
// (<Button>) or an element with {...spread} props has attributes it can't see, so variant-attribute skips it. A pack
// counts as linked when the file links or imports its stylesheet (nowind-ui/roles.css, nowind.roles.min.css) or
// --packs names it, for an app that imports its CSS in another file.
//
// The data comes from the files beside it: the core stylesheet (nowind.min.css) and the class, pack and recipe
// manifests (dist/manifests in nowind-ui, packages/core/generated/ in the repository, or an installed @nowind-ui/core). As a module: lint(text, {file, packs}) and
// lintFiles(paths, {packs}) return {findings, skipped}; pageLint([{file, text}]) returns {problems, notes}.
import { readFileSync, readdirSync, statSync, existsSync, realpathSync } from "node:fs";
import { join, dirname, extname } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const here = dirname(fileURLToPath(import.meta.url));
// A data file: beside this copy (nowind-ui's dist/js), in the repository (packages/core), or in an installed @nowind-ui/core.
const installedCore = () => { try { return dirname(createRequire(import.meta.url).resolve("@nowind-ui/core/package.json")); } catch { return null; } };
const find = (beside, repo, pkg) => {
  const p = [join(here, beside), join(here, repo)].find((c) => existsSync(c)) || (() => { const core = installedCore(); return core && existsSync(join(core, pkg)) ? join(core, pkg) : null; })();
  if (!p) throw new Error(`nowind lint: can't find ${beside} beside ${here}, or @nowind-ui/core's ${pkg}`);
  return p;
};
const split = (s) => (s || "").split(/\s+/).filter(Boolean);
const meets = (a, b) => { for (const x of a) if (b.has(x)) return true; return false; };

// The control ladder, one margin a step: each size's height, square, padding, gap and corner classes. xs is the nested
// control and md the control; sm and lg are md scaled by their height (h-7 px-3.5 rounded-3.5, h-9 px-4.5 rounded-4.5).
const S = (...a) => new Set(a);
const union = (...sets) => new Set(sets.flatMap((x) => [...x]));
const minus = (a, b) => new Set([...a].filter((x) => !b.has(x)));
const LADDER = {
  xs: { h: S("h-6", "min-h-6"), sq: S("size-6"), pad: S("px-2.5", "ps-2.5", "pe-2.5", "ps-0", "pe-0", "p-0"), gap: S("gap-0"), r: S("rounded-inner", "rounded-xs") },
  md: { h: S("h-8", "min-h-8"), sq: S("size-8"), pad: S("px-4", "ps-4", "pe-4", "ps-1", "pe-1", "ps-0", "pe-0", "p-0"), gap: S("gap-1"), r: S("rounded-sm") },
  sm: { h: S("h-7", "min-h-7"), sq: S("size-7"), pad: S("ps-0", "pe-0", "p-0", "ps-1", "pe-1", "px-3.5", "ps-3.5", "pe-3.5"), gap: S("gap-1"), r: S("rounded-3.5") },
  lg: { h: S("h-9", "min-h-9"), sq: S("size-9"), pad: S("ps-0", "pe-0", "p-0", "ps-1", "pe-1", "px-4.5", "ps-4.5", "pe-4.5"), gap: S("gap-1"), r: S("rounded-4.5") },
};
const SMALL = union(LADDER.xs.h, LADDER.xs.sq);
const SIZED = new Set(Object.values(LADDER).flatMap((v) => [...v.h, ...v.sq]));
const SQUARE = new Set(Object.values(LADDER).flatMap((v) => [...v.sq]));
const BOX = new Set(["h-header", ...SIZED]);
const VOID = new Set(["input", "img", "br", "hr", "meta", "link", "source", "wbr", "area", "col", "embed", "track"]);
const PARSE_VOID = new Set(["input", "img", "br", "hr", "meta", "link", "source", "wbr", "col"]);
const MODIFIERS = new Set(["icon", "icon-xl", "icon-line"]);
const PACKS = ["roles", "recipes"];
const PACK_FIX = {
  roles: "write the utilities it stands for (a palette step, a numeric space step, a text size and weight); role classes are for authors who link the roles pack.",
  recipes: "write the utility stack the recipe stands for (nowind-ui/manifests/nowind.recipes.manifest.json lists it).",
};

let DATA = null;
function data() {
  if (DATA) return DATA;
  const json = (p) => JSON.parse(readFileSync(p, "utf8"));
  const classes = json(find("../manifests/classes.manifest.json", "../../core/generated/classes.manifest.json", "dist/manifests/classes.manifest.json")).classes;
  const { packs, retired } = json(find("../manifests/nowind.manifest.json", "../../core/generated/nowind.manifest.json", "dist/manifests/nowind.manifest.json"));
  const recipes = json(find("../manifests/nowind.recipes.manifest.json", "../../core/generated/nowind.recipes.manifest.json", "dist/manifests/nowind.recipes.manifest.json")).classes;
  const css = readFileSync(find("../nowind.min.css", "../../core/dist/nowind.min.css", "dist/nowind.min.css"), "utf8");
  const decl = (v) => v.split(";").filter((d) => d.includes(":") && !d.trim().startsWith("--")).map((d) => d.split(":")[0].trim());
  const props = new Map(classes.map((c) => [c.class, new Set(decl(c.declares))]));
  const box = new Map(classes.map((c) => [c.class, boxProps(decl(c.declares))]));
  const unesc = (m) => m.replace(/\\([0-9a-fA-F]{1,6}) ?/g, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/\\(.)/g, "$1");
  const defined = new Set([...css.matchAll(/\.((?:[a-zA-Z0-9_-]|\\[0-9a-fA-F]{1,6} ?|\\.)+)/g)].map((m) => unesc(m[1])));
  const steps = new Map([...css.matchAll(/--space-([\w]+): calc\(([\d.]+) \* var\(--F\)\)/g)].map((m) => [m[1], m[2]]));
  DATA = {
    props, box, defined, steps, retired: retired?.classes || {},
    recipes: new Map(recipes.map((r) => [r.class, split(r.recipe)])),
    replaces: new Map(recipes.filter((r) => r.replaces).map((r) => [r.class, { of: r.of, classes: new Set(split(r.replaces)) }])),
    packs: { roles: new Set(packs.roles), recipes: new Set(recipes.map((r) => r.class)) },
  };
  return DATA;
}

// The classes the bundle defines and each opt-in pack's classes, for the docs lint's class checks.
export function classData() {
  const { defined, packs } = data();
  return { defined, packs };
}

// Where class t comes from: null when the bundle defines it (or it is a Phosphor icon class), else the pack that ships
// it, or "" when nothing does.
export function classHome(t) {
  const { defined, packs } = data();
  if (defined.has(t) || /^ph(-|$)/.test(t)) return null;
  return PACKS.find((k) => packs[k].has(t)) ?? "";
}

// Why a class nothing ships does nothing, and the fix: for one a release removed, what to write instead, under the
// class's own variant (md:px-control) where the replacement takes it.
export function undefinedClass(t) {
  const { retired, defined } = data();
  const variant = t.slice(0, t.lastIndexOf(":") + 1), name = t.slice(variant.length);
  const was = Object.hasOwn(retired, name) ? retired[name] : null;
  const use = was && split(was.use).map((c) => variant + c);
  const fix = use && (use.every((c) => defined.has(c)) ? use.join(" ") : `${was.use}, which takes no ${variant} here`);
  return was ? `class ${t} was removed in ${was.removedIn}, so it does nothing. Fix: write ${fix}.`
    : `class ${t} is not in the bundle, so it does nothing. Fix: use a class Nowind defines (nowind-ui/manifests/classes.manifest.json lists them; nowind-ui/manifests/nowind.manifest.json names the variants each takes).`;
}

// A box's parts its properties set, so a shorthand covers its sides.
function boxProps(list) {
  const out = new Set();
  for (const p of list) {
    if (p === "padding") { out.add("padding-inline"); out.add("padding-block"); }
    else if (["padding-left", "padding-right", "padding-inline-start", "padding-inline-end", "padding-inline"].includes(p)) out.add("padding-inline");
    else if (["padding-top", "padding-bottom", "padding-block-start", "padding-block-end", "padding-block"].includes(p)) out.add("padding-block");
    else if (["block-size", "min-height", "min-block-size"].includes(p)) out.add("height");
    else if (["inline-size", "min-width", "min-inline-size"].includes(p)) out.add("width");
    else if (p === "border" || p === "border-width") out.add("border-width");
    else out.add(p);
  }
  return out;
}

// ---- Reading JSX and TSX into markup ----------------------------------------------------------------------------
// The file becomes the HTML its JSX would render, each element carrying data-nw-line (the line its tag opens on); a
// conditional class is written ?name and a pattern with * for each ${…}, which the rules below know.

const HELPERS = /^(clsx|cn|classnames|classNames|twMerge|cx)\s*\(/;
const JSX_WORDS = new Set(["return", "yield", "default", "case", "else", "do", "in", "of", "typeof", "void", "await", "throw", "new", "delete"]);

function jsxToHtml(src, stats) {
  const n = src.length;
  const starts = [0];
  for (let i = 0; i < n; i++) if (src[i] === "\n") starts.push(i + 1);
  const lineOf = (pos) => { let lo = 0, hi = starts.length - 1; while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (starts[mid] <= pos) lo = mid; else hi = mid - 1; } return lo + 1; };

  const skipStr = (i) => { const q = src[i]; for (i++; i < n; i++) { if (src[i] === "\\") i++; else if (src[i] === q || src[i] === "\n") return i + 1; } return n; };
  const skipRegex = (i) => { let cls = false; for (i++; i < n; i++) { const c = src[i]; if (c === "\\") i++; else if (c === "[") cls = true; else if (c === "]") cls = false; else if (c === "/" && !cls) { i++; while (i < n && /[a-z]/i.test(src[i])) i++; return i; } else if (c === "\n") return i; } return n; };
  const skipTemplate = (i) => { for (i++; i < n; i++) { const c = src[i]; if (c === "\\") i++; else if (c === "`") return i + 1; else if (c === "$" && src[i + 1] === "{") i = code(i + 2, [], true); } return n; };
  const after = (sig, word) => sig === "" || "(,=:?{}[&|!;>+-*%~^".includes(sig) || (sig === "w" && JSX_WORDS.has(word));

  // Walk code from i, collecting the JSX elements it holds into sink; with brace, stop at the } that closes the
  // expression and return its index.
  function code(i, sink, brace) {
    let depth = 0, sig = "", word = "";
    while (i < n) {
      const c = src[i];
      if (c === "/" && src[i + 1] === "/") { i = src.indexOf("\n", i); if (i < 0) i = n; continue; }
      if (c === "/" && src[i + 1] === "*") { const e = src.indexOf("*/", i + 2); i = e < 0 ? n : e + 2; continue; }
      if (c === '"' || c === "'") { i = skipStr(i); sig = '"'; continue; }
      if (c === "`") { i = skipTemplate(i); sig = "`"; continue; }
      if (/\s/.test(c)) { i++; continue; }
      if (c === "{" || c === "(" || c === "[") { depth++; sig = c; i++; continue; }
      if (c === "}" || c === ")" || c === "]") { if (depth === 0 && brace) return i; depth--; sig = c; i++; continue; }
      if (c === "/" && after(sig, word)) { i = skipRegex(i); sig = "/"; continue; }
      if (c === "<" && after(sig, word) && /[A-Za-z_$>]/.test(src[i + 1] || "")) {
        const r = element(i);
        if (r) { if (r.el) sink.push(r.el); i = r.end; sig = ")"; continue; }
      }
      if (/[\w$]/.test(c)) { let j = i; while (j < n && /[\w$]/.test(src[j])) j++; word = src.slice(i, j); sig = "w"; i = j; continue; }
      sig = c; word = ""; i++;
    }
    return i;
  }

  // The element whose < is at i: {el, end}, or null when it isn't JSX (a comparison, a type argument).
  function element(i) {
    const line = lineOf(i);
    let j = i + 1, tag = null;
    if (src[j] !== ">") {
      const m = /^[A-Za-z_$][\w$.:-]*/.exec(src.slice(j, j + 200));
      if (!m) return null;
      tag = m[0]; j += tag.length;
      if (!/[\s>/{]/.test(src[j] || "")) return null;
    }
    const attrs = [];
    let spread = false, closed = false;
    if (tag !== null) {
      for (;;) {
        while (j < n && /\s/.test(src[j])) j++;
        if (src.startsWith("/*", j)) { const e = src.indexOf("*/", j + 2); j = e < 0 ? n : e + 2; continue; }
        if (src.startsWith("//", j)) { j = src.indexOf("\n", j); if (j < 0) j = n; continue; }
        if (j >= n) return null;
        if (src.startsWith("/>", j)) { j += 2; closed = true; break; }
        if (src[j] === ">") { j++; break; }
        if (src[j] === "{") { const k = code(j + 1, [], true); if (/^\s*\.\.\./.test(src.slice(j + 1, k))) spread = true; j = k + 1; continue; }
        const m = /^[\w$:.-]+/.exec(src.slice(j, j + 200));
        if (!m) return null;
        const name = m[0]; j += name.length;
        while (j < n && /\s/.test(src[j])) j++;
        if (src[j] !== "=") { attrs.push([name, true]); continue; }
        j++;
        while (j < n && /\s/.test(src[j])) j++;
        if (src[j] === '"' || src[j] === "'") { const e = src.indexOf(src[j], j + 1); if (e < 0) return null; attrs.push([name, { s: src.slice(j + 1, e) }]); j = e + 1; }
        else if (src[j] === "{") { const k = code(j + 1, [], true); attrs.push([name, { expr: src.slice(j + 1, k) }]); j = k + 1; }
        else if (src[j] === "<") { const r = element(j); if (!r) return null; attrs.push([name, { expr: "" }]); j = r.end; }
        else return null;
      }
    }
    const kids = [];
    if (!closed) {
      for (;;) {
        if (j >= n) break;
        if (src.startsWith("</", j)) { const e = src.indexOf(">", j); j = e < 0 ? n : e + 1; break; }
        if (src[j] === "<") { const r = element(j); if (r) { if (r.el) kids.push(r.el); j = r.end; } else { kids.push({ text: "<" }); j++; } continue; }
        if (src[j] === "{") {
          const before = kids.length, k = code(j + 1, kids, true), expr = src.slice(j + 1, k).trim();
          const lit = /^(["'`])([\s\S]*)\1$/.exec(expr);
          if (lit && !/\$\{/.test(lit[2])) kids.push({ text: lit[2] });
          else if (kids.length === before && expr.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "").trim()) kids.push({ text: "…" });
          j = k + 1; continue;
        }
        let e = j; while (e < n && src[e] !== "<" && src[e] !== "{") e++;
        kids.push({ text: src.slice(j, e) }); j = e;
      }
    }
    return { el: { tag, attrs, spread, line, kids }, end: j };
  }

  const top = [];
  code(0, top, false);
  const esc = (s) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const text = (s) => s.replace(/</g, "&lt;").replace(/>/g, "&gt;");
  function html(el) {
    if (el.text !== undefined) return text(el.text);
    if (el.tag === null) return el.kids.map(html).join("");
    const component = /^[A-Z]|\./.test(el.tag);
    const tag = component ? "nw-c" : el.tag.toLowerCase();
    const out = [`data-nw-line="${el.line}"`];
    if (component) { out.push(`data-nw-tag="${esc(el.tag)}"`); stats.components++; }
    if (el.spread) out.push("data-nw-spread");
    let cls = null;
    for (const [name, v] of el.attrs) {
      if (name === "className" || name === "class") { cls = classList(v, stats); continue; }
      if (/^on[A-Z]/.test(name) || ["style", "key", "ref", "dangerouslySetInnerHTML", "children"].includes(name)) continue;
      const h = name === "htmlFor" ? "for" : name.toLowerCase();
      if (v === true) { out.push(h); continue; }
      if (v.s !== undefined) { out.push(`${h}="${esc(v.s)}"`); continue; }
      const e = v.expr.trim(), lit = /^(["'`])([^"'`$]*)\1$/.exec(e);
      if (lit) out.push(`${h}="${esc(lit[2])}"`);
      else if (e === "true") out.push(h);
      else if (["false", "null", "undefined"].includes(e)) { if (/^(aria|data)-/.test(h)) out.push(`${h}="${e === "false" ? "false" : ""}"`); }
      else out.push(`${h}=""`);
    }
    if (cls && cls.length) out.push(`class="${cls.join(" ")}"`);
    const open = `<${tag} ${out.join(" ")}>`;
    return VOID.has(tag) ? open : `${open}${el.kids.map(html).join("")}</${tag}>`;
  }
  return top.map(html).join("\n");
}

// Every string and template literal in a JS expression, with whether it is a comparison's operand (tone === "primary").
function literals(expr) {
  const out = [];
  const n = expr.length;
  let last = "";
  for (let i = 0; i < n; i++) {
    const c = expr[i];
    if (c === "/" && expr[i + 1] === "/") { const e = expr.indexOf("\n", i); i = e < 0 ? n : e; continue; }
    if (c === "/" && expr[i + 1] === "*") { const e = expr.indexOf("*/", i + 2); i = e < 0 ? n : e + 1; continue; }
    if (c === '"' || c === "'" || c === "`") {
      let j = i + 1;
      for (; j < n; j++) {
        if (expr[j] === "\\") j++;
        else if (expr[j] === c) break;
        else if (c === "`" && expr[j] === "$" && expr[j + 1] === "{") { let d = 0; for (j += 1; j < n; j++) { if (expr[j] === "{") d++; else if (expr[j] === "}" && --d === 0) break; } }
      }
      const next = expr.slice(j + 1).trimStart();
      const cmp = /(===|!==|==|!=)$/.test(last) || /^(===|!==|==|!=)/.test(next);
      out.push({ quote: c, body: expr.slice(i + 1, j), cmp });
      i = j; last = "";
      continue;
    }
    if (!/\s/.test(c)) last = (last + c).slice(-3);
  }
  return out;
}

// Split an argument list at its top-level commas.
function args(s) {
  const out = [];
  let depth = 0, start = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '"' || c === "'" || c === "`") { for (i++; i < s.length && s[i] !== c; i++) if (s[i] === "\\") i++; continue; }
    if ("([{".includes(c)) depth++;
    else if (")]}".includes(c)) depth--;
    else if (c === "," && depth === 0) { out.push(s.slice(start, i)); start = i + 1; }
  }
  out.push(s.slice(start));
  return out.map((a) => a.trim()).filter(Boolean);
}

// The classes a template literal's body names: a run with ${…} in it is a pattern (its parts as *); a ${…} that stands
// alone is an expression whose strings are alternatives.
function template(body, cond, stats) {
  const out = [];
  let tok = "", pattern = false, alone = [];
  const flush = () => {
    if (tok && pattern) { if (tok.replace(/\*/g, "")) { out.push((cond ? "?" : "") + tok); stats.patterns++; } else for (const e of alone) out.push(...strings(e, stats)); }
    else if (tok) out.push((cond ? "?" : "") + tok);
    tok = ""; pattern = false; alone = [];
  };
  for (let i = 0; i < body.length; i++) {
    const c = body[i];
    if (c === "$" && body[i + 1] === "{") {
      let d = 0, j = i + 1;
      for (; j < body.length; j++) { if (body[j] === "{") d++; else if (body[j] === "}" && --d === 0) break; }
      alone.push(body.slice(i + 2, j)); tok += "*"; pattern = true; i = j; continue;
    }
    if (/\s/.test(c)) { flush(); continue; }
    tok += c;
  }
  flush();
  return out;
}

// The alternatives an expression's strings name, or a count of what it can't read.
function strings(expr, stats) {
  const lits = literals(expr).filter((l) => !l.cmp);
  if (!lits.length) { stats.unread++; return []; }
  return lits.flatMap((l) => (l.quote === "`" ? template(l.body, true, stats) : split(l.body).map((t) => "?" + t)));
}

function classList(v, stats) {
  if (v === true) return [];
  if (v.s !== undefined) return split(v.s);
  const e = v.expr.trim();
  const lit = /^(["'`])([\s\S]*)\1$/.exec(e);
  if (lit && literals(e).length === 1) return lit[1] === "`" ? template(lit[2], false, stats) : split(lit[2]);
  const h = HELPERS.exec(e);
  if (h && e.endsWith(")")) {
    const out = [];
    for (const a of args(e.slice(h[0].length, -1))) {
      const one = /^(["'`])([\s\S]*)\1$/.exec(a);
      if (one && literals(a).length === 1) out.push(...(one[1] === "`" ? template(one[2], false, stats) : split(one[2])));
      else out.push(...strings(a, stats));
    }
    return out;
  }
  stats.unread++;
  return [];
}

// ---- The page as the lint sees it -------------------------------------------------------------------------------

// An author's named space step (p-md) is an alias of a numeric one (p-6): read it as that step.
export function namedToNumeric(body) {
  const { steps } = data();
  const pat = new RegExp(`(?<![\\w-])(-?(?:p|m)[trblxyse]?|space-y|gap|gap-x|gap-y|scroll-mt|scroll-pt)(-)(${[...steps.keys()].join("|")})(?![\\w-])`, "g");
  return body.replace(/class="([^"]*)"/g, (_, c) => `class="${c.replace(pat, (m, a, _d, s) => `${a}-${String(Number(steps.get(s)) * 4)}`)}"`);
}

// Each recipe becomes the stack it stands for; the author's own utility wins where both set a property,
// and a size (btn-sm) takes the place of the size classes of the base it is written with (btn).
export function expandRecipes(html) {
  const { recipes, replaces, box } = data();
  const base = (t) => t.replace(/^\?/, "");
  return html.replace(/class="([^"]*)"/g, (_, c) => {
    const toks = split(c);
    const own = toks.filter((t) => !recipes.has(base(t)));
    const owned = new Set(own.filter((t) => !t.includes(":")).flatMap((t) => [...(box.get(t) || [])]));
    const expanded = [];
    const sizes = toks.map((t) => replaces.get(base(t))).filter(Boolean);
    for (const t of toks) {
      const pre = t.startsWith("?") ? "?" : "";
      for (const r of recipes.get(base(t)) || []) {
        if (sizes.some((z) => z.of === base(t) && z.classes.has(r))) continue;
        const rr = pre + r;
        if (!expanded.includes(rr) && !own.includes(rr) && !(!r.includes(":") && meets(box.get(r) || [], owned))) expanded.push(rr);
      }
    }
    return `class="${[...expanded, ...own].join(" ")}"`;
  });
}

const TAG = /<(\/?)([a-z][a-z0-9]*)\b([^>]*)>/g;
const classOf = (attrs) => { const c = /class="([^"]*)"/.exec(attrs); return c ? split(c[1]) : []; };

// A control keeps its gap when it holds a field, a nested control, a second label or an icon in the middle.
export function keepsGap(inner) {
  const kids = [];
  let depth = 0;
  for (const t of inner.matchAll(TAG)) {
    if (t[1]) { depth--; continue; }
    if (depth === 0) kids.push([t[2], classOf(t[3])]);
    if (!VOID.has(t[2])) depth++;
  }
  const icon = (k) => k[0] === "i" && k[1].includes("icon");
  if (kids.some((k) => ["input", "select", "textarea", "button", "a"].includes(k[0]) || (k[1].some((x) => SMALL.has(x)) && !icon(k)))) return true;
  if (kids.filter((k) => !icon(k)).length >= 2) return true;
  return kids.slice(1, -1).some(icon);
}

// The classes of the element that holds the tag starting at pos.
function parentClasses(text, pos) {
  const stack = [];
  for (const t of text.slice(Math.max(0, pos - 4000), pos).matchAll(TAG)) {
    if (t[1]) { while (stack.length && stack.pop()[0] !== t[2]); }
    else if (!VOID.has(t[2]) && !t[3].endsWith("/")) stack.push([t[2], classOf(t[3])]);
  }
  return stack.length ? stack[stack.length - 1][1] : [];
}

// A start tag's attributes by lower-case name (the first of each, as a browser keeps it), its type in lower case. A value
// is read whole, so text in one (placeholder="type=image") is never an attribute, and neither is data-type a type.
function attributes(text) {
  const out = new Map();
  for (const [, name, value = ""] of text.matchAll(/([^\s"'>/=]+)(?:\s*=\s*("[^"]*"|'[^']*'|[^\s"'>]+))?/g)) {
    const k = name.toLowerCase(), v = value.replace(/^(["'])([\s\S]*)\1$/, "$2");
    if (!out.has(k)) out.set(k, k === "type" ? v.toLowerCase() : v);
  }
  return out;
}

// The defaults layer: each button, field, label and table header gets the stack its element default stands for, less
// what the author's own classes set.
export function expandDefaults(html) {
  const { box } = data();
  const STACKS = {
    button: "inline-flex items-center justify-center h-8 px-4 gap-1 rounded-sm border border-transparent bg-neutral-a2 font-medium",
    field: "h-8 px-4 rounded-sm border w-full",
    textarea: "px-4 rounded-sm border w-full",
    label: "block text-sm font-medium",
    th: "text-sm font-medium",
  };
  const NOT_FIELD = ["checkbox", "radio", "range", "color", "file", "hidden", "button", "submit", "reset", "image"];
  const stackFor = (tag, text, inner) => {
    const attrs = attributes(text);
    if (tag === "button") return STACKS.button;
    if (tag === "input" && !NOT_FIELD.includes(attrs.get("type"))) return STACKS.field;
    if (tag === "select" && !attrs.has("multiple") && !attrs.has("size")) return STACKS.field;
    if (tag === "textarea") return STACKS.textarea;
    if (tag === "label" && ![...(inner || "").matchAll(/<input\b([^>]*)>/gi)].some((m) => ["checkbox", "radio"].includes(attributes(m[1]).get("type")))) return STACKS.label;
    if (tag === "th") return (inner || "").includes("<button") || (inner || "").includes("<input") ? null : STACKS.th;
    return null;
  };
  const one = (whole, tag, attrs, offset, string) => {
    const end = offset + whole.length;
    const rest = string.slice(end, end + 1500);
    const inner = rest.split(`</${tag}>`)[0];
    let st = stackFor(tag, attrs, tag === "label" || tag === "th" ? inner : "");
    if (!st) return whole;
    const cm = /class="([^"]*)"/.exec(attrs);
    const own = cm ? split(cm[1]) : [];
    if (own.length) st = st.replaceAll("h-8 ", "");
    if (!keepsGap(inner)) st = st.replaceAll(" gap-1", "");
    if (own.includes("h-full") && !own.includes("aspect-square") && parentClasses(string, offset).some((x) => BOX.has(x))) st = st.replaceAll("h-8 ", "");
    const owned = new Set(own.filter((t) => !t.includes(":")).flatMap((t) => [...(box.get(t) || [])]));
    const keep = split(st).filter((t) => !own.includes(t) && !meets(box.get(t) || [], owned));
    const cls = [...keep, ...own].join(" ");
    const attrs2 = cm ? attrs.replace(/class="[^"]*"/g, () => `class="${cls}"`) : `${attrs} class="${cls}"`;
    return `<${tag}${attrs2}>`;
  };
  return html.split(/(<select\b[\s\S]*?<\/select>)/).map((part) => {
    if (part.startsWith("<select")) {
      const k = part.indexOf(">");
      const head = part.slice(0, k) + ">", body = part.slice(k + 1);
      let done = false;
      return head.replace(/<(select)\b([^>]*)>/g, (w, t, a, o, s) => { if (done) return w; done = true; return one(w, t, a, o, s); }) + body;
    }
    return part.replace(/<(button|input|select|textarea|label|th)\b([^>]*)>/g, one);
  }).join("");
}

// ---- The element tree -------------------------------------------------------------------------------------------

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const decode = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => e[0] === "#" ? String.fromCodePoint(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : ENTITIES[e.toLowerCase()] ?? m);

// The tag events an HTML parser reports, in order: start(tag, attrs, selfClosing), end(tag) and data(text, raw). A
// self-closing tag reports its start and then its end; script and style bodies are raw text.
function walkHtml(html, { start = () => {}, end = () => {}, data: text = () => {} }) {
  const re = /<!--[\s\S]*?(?:-->|$)|<![^>]*>|<\?[^>]*>|<\/([a-zA-Z][^\s/>]*)[^>]*>|<([a-zA-Z][^\s/>]*)((?:\s+[^\s"'>/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*(\/?)>/g;
  let at = 0, m;
  while ((m = re.exec(html))) {
    if (m.index > at) text(html.slice(at, m.index), false);
    at = re.lastIndex;
    if (m[1]) { end(m[1].toLowerCase()); continue; }
    if (!m[2]) continue;
    const tag = m[2].toLowerCase(), attrs = {};
    for (const a of m[3].matchAll(/([^\s"'>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) attrs[a[1].toLowerCase()] = decode(a[2] ?? a[3] ?? a[4] ?? "");
    if (attrs.type) attrs.type = attrs.type.toLowerCase();
    start(tag, attrs, Boolean(m[4]));
    if (tag === "script" || tag === "style") {
      const e = html.toLowerCase().indexOf(`</${tag}`, at);
      const stop = e < 0 ? html.length : e;
      text(html.slice(at, stop), true);
      re.lastIndex = at = stop;
      continue;
    }
    if (m[4]) end(tag);
  }
  if (at < html.length) text(html.slice(at), false);
}

// The docs lint reads a page as the HTML5 tokenizer does: an attribute name may hold a quote, so a broken attribute
// doesn't end the tag early; iframe, xmp, noembed and noframes bodies are raw text like script and style, and textarea
// and title bodies are text (their entities decoded) with no tags in them.
const WS = "\\t\\n\\r\\f ";
const TAG_END = new RegExp(`[a-zA-Z][^${WS}/>]*[${WS}/]*(?:(?<=['"${WS}/])[^${WS}/>][^${WS}/=>]*(?:[${WS}]*=[${WS}]*(?:'[^']*'|"[^"]*"|(?!['"])[^>${WS}]*))?[${WS}/]*)*>?`, "y");
const TAG_NAME = new RegExp(`([a-zA-Z][^${WS}/>]*)(?:[${WS}]|/(?!>))*`, "y");
const ATTR = new RegExp(`((?<=['"${WS}/])[^${WS}/>][^${WS}/=>]*)([${WS}]*=[${WS}]*('[^']*'|"[^"]*"|(?!['"])[^>${WS}]*))?(?:[${WS}]|/(?!>))*`, "y");
const DOCS_RAW = new Set(["script", "style", "xmp", "iframe", "noembed", "noframes"]);
const DOCS_RCDATA = new Set(["textarea", "title"]);
export const DOCS_VOID = new Set(["input", "img", "br", "hr", "meta", "link", "source", "wbr", "area", "col", "embed", "track"]);
function walkDocs(html, { start = () => {}, end = () => {}, data: text = () => {} }) {
  let at = 0, i = 0;
  const flush = (to) => { if (to > at) text(html.slice(at, to), false); };
  const tagAt = (k) => { TAG_END.lastIndex = k; const m = TAG_END.exec(html); return m && m[0].endsWith(">") ? k + m[0].length : -1; };
  while ((i = html.indexOf("<", i)) >= 0) {
    const c = html[i + 1] ?? "";
    let stop = -1;
    if (/[a-zA-Z]/.test(c)) {
      stop = tagAt(i + 1);
      if (stop < 0) break;
      TAG_NAME.lastIndex = i + 1;
      const tm = TAG_NAME.exec(html);
      const tag = tm[1].toLowerCase(), attrs = {};
      let k = TAG_NAME.lastIndex;
      while (k < stop) {
        ATTR.lastIndex = k;
        const a = ATTR.exec(html);
        if (!a) break;
        let v = a[2] ? a[3] : null;
        if (v !== null && v.length > 1 && (v[0] === "'" || v[0] === '"') && v.at(-1) === v[0]) v = v.slice(1, -1);
        if (!(a[1].toLowerCase() in attrs)) attrs[a[1].toLowerCase()] = v ? decode(v) : v ?? "";
        k = ATTR.lastIndex;
      }
      if (attrs.type) attrs.type = attrs.type.toLowerCase();
      const rest = html.slice(k, stop).trim();
      flush(i);
      at = stop;
      if (rest !== ">" && rest !== "/>") { text(html.slice(i, stop), false); i = stop; continue; }
      start(tag, attrs, rest === "/>");
      if (rest === "/>") end(tag);
      else if (DOCS_RAW.has(tag) || DOCS_RCDATA.has(tag)) {
        const close = new RegExp(`</${tag}(?=[${WS}/>])`, "ig");
        close.lastIndex = stop;
        const e = close.exec(html);
        const to = e ? e.index : html.length;
        text(DOCS_RCDATA.has(tag) ? decode(html.slice(stop, to)) : html.slice(stop, to), true);
        at = i = to;
        continue;
      }
      i = stop;
      continue;
    }
    if (c === "/") {
      if (/[a-zA-Z]/.test(html[i + 2] ?? "")) {
        stop = tagAt(i + 2);
        if (stop < 0) break;
        flush(i);
        TAG_NAME.lastIndex = i + 2;
        end(TAG_NAME.exec(html)[1].toLowerCase());
      } else {
        stop = html.indexOf(">", i + 2);
        if (stop < 0) break;
        stop++;
        flush(i);
      }
      at = i = stop;
      continue;
    }
    if (html.startsWith("<!--", i)) {
      const e = /--!?>/g;
      e.lastIndex = i + 4;
      const m = e.exec(html);
      stop = m ? m.index + m[0].length : html.length;
    } else if (c === "!" || c === "?") {
      const e = html.indexOf(">", i + 2);
      stop = e < 0 ? html.length : e + 1;
    } else { i++; continue; }
    flush(i);
    at = i = stop;
  }
  flush(html.length);
}

function parseTree(html, { docs = false } = {}) {
  const nodes = [];
  let cur = null, raw = null;
  const close = (tag) => { let x = cur; while (x && x.tag !== tag) x = x.parent; if (x) cur = x.parent; };
  (docs ? walkDocs : walkHtml)(html, {
    start(tag, attrs) {
      const node = { tag, attrs, parent: cur, toks: docs ? split(attrs.class) : split(attrs.class).map((t) => t.replace(/^\?/, "")), text: "", kids: [] };
      node.line = Number(attrs["data-nw-line"]) || 0;
      nodes.push(node);
      if (cur) cur.kids.push(node);
      if (docs ? DOCS_RAW.has(tag) || DOCS_RCDATA.has(tag) : tag === "script" || tag === "style") raw = node;
      else if (!(docs ? DOCS_VOID : PARSE_VOID).has(tag)) cur = node;
    },
    end: close,
    data(t, isRaw) {
      if (isRaw) { raw.text += t; raw = null; }
      else if (cur) cur.text += decode(t);
    },
  });
  return nodes;
}
// Each element's tag and class tokens as one reading of a page sees them (docs: the docs lint's tokenizer; otherwise
// the CLI's). The tools suite holds the two readings of one page together.
export function readClasses(html, { docs = false } = {}) {
  return parseTree(html, { docs }).map((n) => `${[...ancestors(n)].length} ${n.tag}${n.toks.map((t) => " " + t.replace(/^\?/, "")).join("")}`);
}
const ancestors = function* (n) { for (let a = n.parent; a; a = a.parent) yield a; };
const alltext = (n) => n.text + n.kids.map(alltext).join("");
const label = (n, k) => `<${n.tag} class="${n.toks.join(" ").slice(0, k)}">`;

// ---- The rules --------------------------------------------------------------------------------------------------

// Two classes on one element that set the same property, or padding on one side twice.
function sameProperty(html, out) {
  const { props } = data();
  const sides = { p: "xytbse", px: "se", py: "tb" };
  for (const m of html.matchAll(/<(\w+)\b([^>]*?)\sclass="([^"]*)"([^>]*)>/g)) {
    const line = Number((/data-nw-line="(\d+)"/.exec(m[2] + m[4]) || [])[1]) || 0;
    const toks = split(m[3]).filter((t) => !t.startsWith("?") && !t.includes("*"));
    const pads = toks.filter((t) => /^p[xytbse]?-[a-z0-9]+$/.test(t));
    for (const a of pads) for (const b of pads) {
      const fa = a.split("-")[0], fb = b.split("-")[0];
      if (a !== b && fa in sides && (sides[fa].includes(fb) || (fb.length === 2 && sides[fa].includes(fb[1]))) && fa !== fb)
        out.push({ line, rule: "same-property", message: `${a} and ${b} both set padding on one side; which wins depends on stylesheet order. Fix: keep one per side (ps- and pe-, or px-).` });
    }
    const seen = new Map();
    for (const t of toks) {
      if (t.includes(":") || MODIFIERS.has(t)) continue;
      for (const pr of props.get(t) || []) {
        if (pr === "line-height" && seen.has(pr) && (t.startsWith("leading-") || seen.get(pr).startsWith("leading-"))) continue;
        if (seen.has(pr) && seen.get(pr) !== t) out.push({ line, rule: "same-property", message: `${seen.get(pr)} and ${t} both set ${pr}; which wins depends on stylesheet order. Fix: keep one.` });
        seen.set(pr, t);
      }
    }
  }
}

// An on-state variant without the attribute or element that fires it (variant-attribute in the behaviour contract):
// {n, rule, problem} for each.
const BEHAVIOUR_FIX = "Fix: the behaviour contract (nowind-ui/manifests/theme.behaviour.manifest.json).";
function behaviourRules(nodes, stats = { unseen: 0 }) {
  const out = [];
  const FIELDS = ["input", "select", "textarea"];
  const hasDesc = (n, pred) => n.kids.some((k) => pred(k) || hasDesc(k, pred));
  const NEEDS = {
    pressed: ["aria-pressed", (n) => "aria-pressed" in n.attrs],
    selected: ["aria-selected or role tab, option, row or gridcell", (n) => "aria-selected" in n.attrs || ["tab", "option", "row", "gridcell"].includes(n.attrs.role)],
    current: ["aria-current, or a link", (n) => "aria-current" in n.attrs || n.tag === "a"],
    expanded: ["aria-expanded", (n) => "aria-expanded" in n.attrs],
    open: ["details, dialog or popover", (n) => ["details", "dialog"].includes(n.tag) || "popover" in n.attrs],
    invalid: ["a field, or aria-invalid", (n) => FIELDS.includes(n.tag) || "aria-invalid" in n.attrs],
    "has-invalid": ["a field inside", (n) => hasDesc(n, (k) => FIELDS.includes(k.tag))],
    disabled: ["a control that can be disabled, or aria-disabled", (n) => ["button", "fieldset", "option", "optgroup", ...FIELDS].includes(n.tag) || "aria-disabled" in n.attrs],
    "has-checked": ["a checkbox or radio inside", (n) => hasDesc(n, (k) => k.tag === "input" && ["checkbox", "radio"].includes(k.attrs.type))],
  };
  for (const n of nodes) {
    const seen = new Set();
    for (const t of n.toks) {
      const v = t.includes(":") ? t.split(":")[0] : null;
      if (!(v in NEEDS) || seen.has(v)) continue;
      seen.add(v);
      if ("data-nw-tag" in n.attrs || "data-nw-spread" in n.attrs) { stats.unseen++; continue; }
      const [what, ok] = NEEDS[v];
      if (!ok(n)) out.push({ n, rule: "variant-attribute", problem: `${v}: variants without ${what}, so they never apply` });
    }
  }
  return out;
}
function behaviour(nodes, out, stats) {
  for (const f of behaviourRules(nodes, stats)) out.push({ line: f.n.line, rule: f.rule, message: `${f.problem}. ${BEHAVIOUR_FIX} ${label(f.n, 70)}` });
}

// Each palette class's step suits its job, and text on a solid takes its contrast token (the paint contract): {n, rule,
// problem} for each.
const PAINT_FIX = "Fix: the paint contract (paintContract in nowind-ui/manifests/theme.colors.manifest.json).";
function paintRules(nodes) {
  const out = [];
  const PAL = "(neutral|accent-\\d|danger|warning|success|info)";
  const CLS = new RegExp(`^(?:([a-z-]+):)?(bg|fg|border(?:-[trblsexy])?)-${PAL}-(a?\\d+|contrast)$`);
  const WB = /^(?:([a-z-]+):)?(bg|fg)-(white|black)$/;
  const INVERSE_TEXT = new RegExp(`^(?:fg-${PAL}-(1|2|contrast)|fg-(white|black))$`);
  const num = (st) => parseInt(st.replace(/^a+/, ""), 10);
  const baseBg = (n) => {
    for (const t of n.toks) {
      let m = CLS.exec(t);
      if (m && !m[1] && m[2] === "bg") return [m[3], m[4]];
      m = WB.exec(t);
      if (m && !m[1] && m[2] === "bg") return ["wb", m[3]];
    }
    return null;
  };
  for (const n of nodes) {
    const chain = [n, ...ancestors(n)];
    const icon = n.tag === "i" || n.toks.includes("icon");
    const surface = chain.map(baseBg).find(Boolean) || null;
    const plain = surface && surface[0] !== "wb" && !surface[1].startsWith("a");
    const turns = [...ancestors(n)].find((a) => a.toks.some((x) => /^(selected|current|pressed):bg-[a-z]+(-\d)?-9$/.test(x)));
    if (turns && !chain.slice(0, chain.indexOf(turns)).some(baseBg)) {
      const own = n.toks.filter((x) => /^fg-(neutral|accent-\d)-\d+$/.test(x));
      if (own.length) out.push({ n, rule: "on-state", problem: `${own[0]} inside an element that turns solid when chosen (use opacity-70, which follows its colour)` });
    }
    const inverse = plain && num(surface[1]) >= 11;
    const solid = plain && [9, 10].includes(num(surface[1]));
    const ring = n.toks.includes("rounded-full") && n.toks.includes("border-2");
    for (const t of n.toks) {
      const m = CLS.exec(t);
      if (!m) continue;
      const [, variant, p, pal, st] = m;
      const prop = p.split("-")[0];
      if (st === "contrast") continue;
      const k = num(st), alpha = st.startsWith("a");
      if (prop === "bg") {
        let ok = alpha ? k <= 5 : k <= 5 || k === 9 || k === 10;
        if (!ok && k >= 11 && !alpha) ok = n.toks.some((x) => INVERSE_TEXT.test(x)) || !alltext(n).trim();
        if (!ok) out.push({ n, rule: "step-by-job", problem: `fill ${t} (fills take 1–5, 9–10, a1–a5; 11–12 only as an inverse surface with fg 1–2)` });
      } else if (prop === "border") {
        const frame = n.toks.some((x) => /^(?:rounded-(md|lg|xl)|border-[btyse])$/.test(x));
        const ok = (k >= 5 && k <= 8) || (k <= 2 && !alpha && ring) || ((k === 2 || k === 3) && !alpha && frame);
        if (!ok) out.push({ n, rule: "step-by-job", problem: `border ${t} (borders take 5–8; 2 or 3 on a container or a rule; 1–2 only as a cut-out ring)` });
      } else {
        const ok = icon ? k >= 6 : [8, 11, 12].includes(k) || (k <= 2 && (inverse || Boolean(variant)));
        if (!ok) out.push({ n, rule: "step-by-job", problem: `${icon ? "icon" : "text"} ${t} (${icon ? "icons take 6–12" : "text takes 11–12, 8 when quiet, 1–2 on an inverse surface"})` });
        if (solid && !variant && surface[0] !== pal && (icon || alltext(n).trim()))
          out.push({ n, rule: "on-solid", problem: `${t} on a solid ${surface[0]}-${surface[1]} fill (use fg-${surface[0]}-contrast, fg-white or fg-black)` });
      }
    }
  }
  return out;
}
function paint(nodes, out) {
  for (const f of paintRules(nodes)) out.push({ line: f.n.line, rule: f.rule, message: `${f.problem}. ${PAINT_FIX} ${label(f.n, 70)}` });
}

// A class the bundle doesn't define, or a pack's class the file doesn't link.
function undefinedClasses(html, linked, out) {
  const first = new Map();
  for (const m of html.matchAll(/<[^>]*\sclass="([^"]*)"[^>]*>/g)) {
    const line = Number((/data-nw-line="(\d+)"/.exec(m[0]) || [])[1]) || 0;
    for (const raw of split(m[1])) {
      if (raw.includes("*")) continue;
      const t = raw.replace(/^\?/, "");
      if (!first.has(t)) first.set(t, line);
    }
  }
  for (const [t, line] of [...first].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))) {
    const pk = classHome(t);
    if (pk === null) continue;
    if (pk && linked.has(pk)) continue;
    if (pk) out.push({ line, rule: "undefined-class", message: `class ${t} is in the ${pk} pack, which this page doesn't link. Fix: link dist/nowind.${pk}.min.css after dist/nowind.min.css, or ${PACK_FIX[pk]}` });
    else out.push({ line, rule: "undefined-class", message: undefinedClass(t) });
  }
}

// Notes: a button or field styled partly with utilities takes the element defaults for the parts its classes leave unset.
function notes(nodes, out = []) {
  const { props } = data();
  const BOXP = { height: ["height", "block-size", "min-height", "min-block-size"], padding: ["padding", "padding-inline", "padding-left", "padding-right", "padding-inline-start", "padding-inline-end"],
    fill: ["background-color", "background"], border: ["border-width", "border-color", "border"], corner: ["border-radius"] };
  const WANT = ["height", "padding", "fill", "border", "corner"];
  const NOT_FIELD = ["checkbox", "radio", "range", "color", "file", "hidden", "button", "submit", "reset"];
  for (const n of nodes) {
    const kind = n.tag === "button" && !(n.parent && n.parent.tag === "select") ? "button" : ["input", "select", "textarea"].includes(n.tag) && !NOT_FIELD.includes(n.attrs.type) ? "field" : null;
    if (!kind || !n.toks.length) continue;
    const got = new Set(n.toks.filter((t) => !t.includes(":")).flatMap((t) => [...(props.get(t) || [])]));
    if (!got.size) continue;
    const missing = WANT.filter((part) => !BOXP[part].some((x) => got.has(x)));
    if (n.toks.includes("border-0") && n.toks.includes("bg-transparent") && missing.includes("corner")) missing.splice(missing.indexOf("corner"), 1);
    if (missing.length && missing.length < WANT.length) out.push({ line: n.line, rule: "defaults", note: true, message: `${label(n, 60)} takes the default ${missing.join(", ")} (the defaults layer fills what its classes leave unset).` });
  }
  return out;
}

// ---- The docs lint's rules ---------------------------------------------------------------------------------------
// apps/docs/build/templates.mjs runs these over the docs examples (--lint) and over authors' pages (--lint-file). Each
// takes its sources as (where, html) pairs and reads no docs file; the messages are the docs lint's lines.

const has = (set, toks) => toks.some((t) => set.has(t));
const sortCp = (xs) => [...xs].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));

// The packs a page's <link>s load (roles, recipes).
export function linkedPacks(text) {
  return new Set(PACKS.filter((k) => linkRe(k).test(text)));
}

// One example's markup rules: accessible names, labels, alignment, rhythm, padding, icon cells, state and the small
// control's place, each line "where: problem. Fix: …". With examples, also the physical classes and role classes the
// examples may not use (an author's page may).
export function markupRules(html, where, { examples = false } = {}) {
  const { props, packs } = data();
  const out = [];
  const VARIANT = /^(hover|active|focus-visible|focus-within|selected|current|pressed|expanded|open|invalid|has-invalid|has-checked|disabled|group-hover|group-open|group-focus-within):/;
  const named = (n, keys) => keys.some((k) => k in n.attrs);
  const holds = (k) => ["button", "input", "select", "textarea"].includes(k.tag) || k.kids.some(holds);
  for (const n of parseTree(html, { docs: true })) {
    const inSelect = [...ancestors(n)].some((x) => x.tag === "select");
    if (["button", "a"].includes(n.tag) && !inSelect && !alltext(n).trim() && !named(n, ["aria-label", "aria-labelledby", "title"]))
      out.push(`${where}: a <${n.tag}> with no text and no aria-label has no accessible name. Fix: an aria-label that says what it does. [rule: named-control]`);
    if (["input", "select", "textarea"].includes(n.tag) && !["hidden", "submit", "button", "reset", "image"].includes(n.attrs.type) && !named(n, ["aria-label", "aria-labelledby", "title"])
      && ![...ancestors(n)].some((x) => x.tag === "label") && !(n.attrs.id && new RegExp(`<label\\b[^>]*\\bfor="${n.attrs.id.replace(/[.*+?^${}()|[\]\\/-]/g, "\\$&")}"`).test(html)))
      out.push(`${where}: a <${n.tag}> with no label, aria-label or <label for> has no name; a placeholder isn't one. Fix: a visible label. [rule: labelled-field]`);
    if ((n.tag === "dialog" || ["dialog", "alertdialog"].includes(n.attrs.role)) && !named(n, ["aria-label", "aria-labelledby"]))
      out.push(`${where}: a dialog with no aria-labelledby or aria-label has no name. Fix: point aria-labelledby at its title. [rule: named-dialog]`);
    if ((n.toks.includes("flex") || n.toks.includes("inline-flex")) && !n.toks.some((t) => ["items-", "flex-col", "h-", "min-h-", "size-"].some((p) => t.startsWith(p))) && !["button", "a", "label", "summary"].includes(n.tag)
      && n.kids.length && ["i", "span"].includes(n.kids[0].tag) && n.kids[0].toks.includes("icon") && n.kids.slice(1).some((k) => !k.toks.includes("icon")))
      out.push(`${where}: an icon leads a row of text with no alignment, so it sits at the top of the line box, not on the first line. Fix: items-first-line (and the text size on the row) for text that may wrap, items-center for one line.`);
    const ss = n.toks.filter((t) => t.startsWith("stuck:") || t.startsWith("snapped:"));
    if (ss.length && ![...ancestors(n)].some((x) => x.toks.includes("scroll-state")))
      out.push(`${where}: ${ss[0]} has no scroll-state container above it, so it never applies (a container can't query itself). Fix: scroll-state on the sticky bar or snap target that holds it. [rule: scroll-state]`);
    const tight = ["space-y-1", "space-y-2"].filter((t) => n.toks.includes(t));
    if (tight.length && n.kids.some(holds) && n.kids.some((k) => !holds(k)))
      out.push(`${where}: <${n.tag} class="${n.toks.join(" ").slice(0, 80)}"> spaces its text and its controls at one text step (${tight.join(" ")}), so the controls read as part of the text. Fix: space-y-1 within the text group, space-y-4 between it and the controls (nest the text in its own space-y-1). [rule: rhythm]`);
    const primaries = n.kids.filter((k) => k.tag === "button" && k.toks.includes("bg-accent-1-9"));
    if (primaries.length > 1 && !primaries.some((k) => "aria-haspopup" in k.attrs || "popovertarget" in k.attrs))
      out.push(`${where}: ${primaries.length} primary buttons side by side, so nothing says which one matters. Fix: one primary; make the others secondary or ghost. [rule: one-primary]`);
  }
  // Same property twice on one element.
  const same = [];
  sameProperty(html, same);
  for (const f of same) out.push(`${where}: ${f.message}`);
  // An element that changes with state animates the change: interactive elements get it from the reset; any other
  // element with a state or hover variant names a transition class.
  const STEP = "(3xs|2xs|xs|sm|0\\.5|1|1\\.5|2|2\\.5|3|3\\.5|4)";
  for (const m of html.matchAll(/<(\w+)\b([^>]*?)\sclass="([^"]*)"([^>]*)>/g)) {
    const t0 = m[1], toks = split(m[3]);
    const role = /role="(\w+)"/.exec(m[2] + m[4]);
    const rest = html.slice(m.index + m[0].length);
    const any = (re) => toks.some((t) => re.test(t));
    if (toks.includes("rounded-full") && any(new RegExp(`^p-${STEP}$`)) && /^[^<]*[A-Za-z0-9+]/.test(rest) && !/^\s*</.test(rest))
      out.push(`${where}: a round <${t0}> holding text is sized by padding, so it is an oval. Fix: size-6 or size-8 (with p-0 shrink-0).`);
    if (t0 === "a" && (has(SIZED, toks) || toks.includes("h-full")) && !toks.includes("no-underline") && !toks.includes("underline"))
      out.push(`${where}: a link drawn as a control keeps the browser's underline (under its icon or label). Fix: add no-underline.`);
    if (["button", "a"].includes(t0) && new RegExp(`^\\s*<i\\b[^>]*></i>\\s*</${t0}>`).test(rest)
      && (toks.some((t) => ["px-", "py-", "h-"].some((p) => t.startsWith(p)) && !(t === "h-full" && toks.includes("aspect-square"))) || !any(/^(?:p-[a-z0-9]+|size-[a-z0-9-]+|aspect-square)$/)))
      out.push(`${where}: an icon-only <${t0}> isn't square. Fix: size-8 p-0 or size-6 p-0 (or one padding on all sides), no px-/py-.`);
    if ((["button", "select"].includes(t0) || toks.includes("cursor-text") || (role && ["tab", "option", "menuitem"].includes(role[1]))) && toks.some((t) => t === "py-3" || t === "py-1") && any(/^p[xse]-.+$/))
      out.push(`${where}: <${t0}> is sized by padding. Fix: a control takes the control geometry (h-8 px-4, h-6 px-2.5; size-8 p-0 or size-6 p-0 when it holds only an icon).`);
    if (toks.includes("border") && any(new RegExp(`^py-${STEP}$`)) && /^\s*(?:<[^>]+>[^<]*<\/[^>]+>\s*|<[^/>][^>]*>\s*)?<(?:input|select|textarea)\b/.test(rest))
      out.push(`${where}: a field box is sized by padding. Fix: the field box geometry (flex items-center gap-1 h-8 px-4 rounded-sm border … cursor-text) with a bare input inside, ps-0 before an icon cell.`);
    const lead = /^\s*<i\b[^>]*class="([^"]*)"[^>]*><\/i>/.exec(rest);
    const cell = lead && split(lead[1]).includes("icon") && ["size-6", "size-7", "size-8", "size-9"].some((c) => split(lead[1]).includes(c));
    if (cell && any(/^p[sx]-(?!0$).+$/))
      out.push(`${where}: <${t0}> pads the side its icon cell already fills, so the glyph sits off its cell. Fix: ps-0 on that side; the cell covers the border with -ms-px.`);
    if (cell && any(/^gap-(0\.5|1|1\.5|2)$/) && !keepsGap(rest.split(`</${t0}>`)[0]) && !split(lead[1]).includes("-me-1"))
      out.push(`${where}: <${t0}> puts a gap beside its icon cell, which is its own space. Fix: drop the gap (or give it back with -me-1 on the cell where the control keeps one for its inner parts).`);
    if (toks.some((t) => t === "px-4" || t === "px-2") && /^\s*<(?:i|span)\b[^>]*class="[^"]*\bicon\b/.test(rest))
      out.push(`${where}: <${t0}> pads its icon edge like a text edge. Fix: at an icon edge pad nothing and make the icon a cell as tall as the control (ps-0 and icon size-8 p-1.5 -ms-px in an h-8 control).`);
    if (t0 !== "select" && any(/^(hover|active):bg-.+$/) && !any(/^(pressed|selected|current|open|expanded|has-checked):bg-.+$/))
      out.push(`${where}: <${t0}> tints its fill with hover:/active: bg variants. Fix: use state (keep bg variants only where a state changes the surface, such as current:bg-accent-1-9).`);
    if (["button", "a", "summary"].includes(t0) && toks.includes("state") && !toks.some((t) => t.startsWith("hover:fg-") || t.startsWith("group-hover:fg-")) && !any(/^fg-(?:[a-z0-9-]+-contrast|black|white|neutral-1)$/))
      out.push(`${where}: <${t0}> washes its fill on hover but keeps its text colour. Fix: hover lifts the text too: hover:fg-{p}-12 on text at step 11 of {p} (hover:fg-danger-12 on fg-danger-11), hover:fg-accent-1-11 on neutral text.`);
    if (["a", "button", "summary", "input", "select", "textarea", "label"].includes(t0) || (role && ["button", "tab", "option", "menuitem", "switch"].includes(role[1]))) continue;
    const physical = toks.filter((t) => /^(?:[a-z0-9@-]+:)?(?:-?[pm][lr]-.+|left-.+|right-.+|text-(?:left|right)|border-[lr](?:-\d)?)$/.test(t));
    if (physical.length && examples)
      out.push(`${where}: ${physical.join(" ")} is physical. Fix: use the logical class (ps-, pe-, ms-, me-, start-, end-, text-start, text-end, border-s, border-e).`);
    if (any(/^ph-caret-[a-z-]+$/) && toks.includes("icon") && !any(/^p-(0\.5|1\.5|2)$/))
      out.push(`${where}: a caret isn't the small glyph. Fix: give its icon cell the small step: p-0.5 beside text, p-2 in a control's cell (p-1.5 at size-6).`);
    if (t0 === "i" && toks.some((t) => t.startsWith("ph-")) && !toks.includes("icon"))
      out.push(`${where}: an icon isn't in an icon cell. Fix: give it icon (a size class for its cell, size-8 in a control, and a padding step for its glyph).`);
    if (toks.some((t) => VARIANT.test(t)) && !toks.some((t) => t.startsWith("transition")))
      out.push(`${where}: <${t0}> changes with state but has no transition class. Fix: add transition.`);
  }
  // The small control size belongs inside an inset container (toolbar, field, segmented control), never beside
  // full-size controls in one row.
  const stack = [[]];
  let rows = 0;
  const LARGER = minus(SIZED, SMALL);
  walkDocs(html, {
    start(t, attrs) {
      let cls = split(attrs.class);
      if (!["a", "button", "select", "input", "summary"].includes(t)) cls = cls.filter((c) => !SMALL.has(c));
      if (cls.includes("icon")) cls = [];
      stack.at(-1).push(cls);
      if (!DOCS_VOID.has(t)) stack.push([]);
    },
    end() {
      if (stack.length > 1) {
        const kids = stack.pop();
        if (kids.some((k) => has(SMALL, k)) && kids.some((k) => has(LARGER, k))) rows++;
      }
    },
  });
  if (rows) out.push(`${where}: a small control (h-6, size-6) sits beside larger controls. Fix: put it in an inset container (p-inset rounded-sm), such as a toolbar, or use a larger size (h-7 and up sit anywhere).`);
  if (examples) {
    for (const c of html.matchAll(/class="([^"]+)"/g)) {
      for (const t of split(c[1])) {
        const base = t.split(":").at(-1);
        if (props.has(base) && (packs.roles.has(base) || ROLE_SCOPE.test(base)))
          out.push(`${where}: ${t} is a role class. Fix: use regular classes in examples (the step, space or size it stands for).`);
      }
    }
  }
  return out;
}
// A role class ships in the roles pack, or is a scope (tier-*, material-*, relief-*, text-chrome, caret, scope), which stays in the core.
const ROLE_SCOPE = /^(?:(tier-|material-|relief-).+|text-chrome|caret|scope)$/;

// The paint contract over sources: [where, rule, problem, element] for each finding.
export function paintAudit(sources) {
  return sources.flatMap(([where, html]) => paintRules(parseTree(html, { docs: true })).map((f) => [where, f.rule, f.problem, label(f.n, 70)]));
}

// The behaviour contract over sources: [where, rule, problem, element] for each finding.
export function behaviourAudit(sources) {
  return sources.flatMap(([where, html]) => behaviourRules(parseTree(html, { docs: true })).map((f) => [where, f.rule, f.problem, label(f.n, 70)]));
}

// The size contract (sizeContract in packages/core/src/theme/theme.type-roles.manifest.json) over sources: each
// text-bearing element gets a kind from its tag, role, classes and content, and its effective size (its own text-*
// class, else the nearest ancestor's, else text-base) must be the kind's. Returns [findings, unclassified]: findings
// are [where, kind, size, wanted, element], unclassified [where, size, element].
export function typeAudit(sources) {
  const WANT = { inline: [], navigation: ["base"], control: ["base"], "code cell": ["xl"], "option label": ["base"], cell: ["base"], header: ["sm"], label: ["sm"], supporting: ["sm"], link: ["base", "sm"],
    body: ["base"], title: ["lg"], "page title": ["2xl"], "section heading": ["3xl"], byline: ["base"], "display headline": ["5xl"], "dialog title": ["lg"], badge: ["sm"], count: ["xs"], keycap: ["sm"], kicker: ["xs"], figure: ["2xl", "3xl", "4xl", "5xl"], "widget figure": ["2xl", "3xl", "5xl"] };
  const SIZE = /^text-(xs|sm|base|lg|xl|[2-6]xl)$/;
  const anc = (n) => [...ancestors(n)];
  const hasDesc = (n, pred) => n.kids.some((k) => pred(k) || hasDesc(k, pred));
  const own = (n) => { for (const t of n.toks) { const m = SIZE.exec(t); if (m) return m[1]; } return null; };
  const eff = (n) => own(n) || anc(n).map(own).find(Boolean) || "base";
  const strip = (n) => n.text.trim();
  const iterText = function* (n) { for (const k of n.kids) { if (k.text.trim() && !k.toks.includes("icon")) yield k; yield* iterText(k); } };
  const isControl = (n) => {
    const role = n.attrs.role ?? "";
    const sized = has(SIZED, n.toks) && ["a", "button", "div", "td", "input"].includes(n.tag);
    return ["button", "select", "summary", "textarea", "input"].includes(n.tag) || ["tab", "option", "menuitem"].includes(role) || sized || n.toks.includes("cursor-text");
  };
  const labelled = (n) => n.attrs.id && anc(n).some((a) => a.tag === "hgroup" || (a.tag === "section" && a.attrs["aria-labelledby"] === n.attrs.id));
  function kind(n) {
    const t = n.toks;
    if (anc(n).some((a) => isControl(a) || a.tag === "kbd")) return null;
    if (n.tag === "kbd") return "keycap";
    if (anc(n).some((a) => a.tag === "th") && n.tag === "input" && ["checkbox", "radio"].includes(n.attrs.type)) return null;
    if (anc(n).some((a) => a.tag === "th") && isControl(n)) return "header";
    if (n.tag === "th" && !strip(n) && hasDesc(n, isControl)) return null;
    if (t.includes("sr-only")) return null;
    if (n.tag === "input" && t.includes("aspect-square")) return "code cell";
    if (t.includes("font-display") && ["h1", "h2"].includes(n.tag) && labelled(n)) return "display headline";
    if (t.includes("font-display") && anc(n).some((a) => a.tag === "section" && a.toks.includes("@container") && a.toks.includes("overflow-clip"))) return "widget figure";
    if (t.includes("font-display")) return "figure";
    if (t.includes("uppercase")) return "kicker";
    if (isControl(n)) {
      const field = ["input", "textarea", "select"].includes(n.tag) || t.includes("cursor-text") || hasDesc(n, (k) => ["input", "textarea", "select"].includes(k.tag));
      return field || alltext(n).trim() ? "control" : null;
    }
    if (hasDesc(n, isControl) && t.some((x) => x.startsWith("bg-")) && !strip(n) && !t.includes("rounded-full")) return "control";
    if (n.tag === "th") return "header";
    if (n.tag === "td") return "cell";
    if (n.tag === "label" && t.includes("rounded-full") && hasDesc(n, (k) => k.tag === "input")) return "badge";
    if (n.tag === "label" && hasDesc(n, (k) => k.tag === "input" && ["checkbox", "radio"].includes(k.attrs.type))) return "option label";
    if (["label", "legend", "dt"].includes(n.tag) && !strip(n)) return null;
    if (["label", "legend", "dt"].includes(n.tag) || (n.tag === "dl" && own(n))) return "label";
    if (t.includes("rounded-full") && t.includes("size-6") && alltext(n).trim()) return "count";
    if (t.includes("rounded-full") && alltext(n).trim()) return "badge";
    if (n.tag === "h1") return t.includes("text-2xl") ? "page title" : null;
    if (n.attrs.role === "heading" && n.attrs["aria-level"] === "1") return "page title";
    if (n.tag === "h2" && labelled(n)) return "section heading";
    if (["h2", "h3", "h4"].includes(n.tag)) return anc(n).some((a) => a.tag === "dialog" || a.attrs.role === "dialog") ? "dialog title" : "title";
    if (n.tag === "p") return "body";
    const navlist = (a) => ["ol", "ul"].includes(a.tag) && anc(a).some((b) => b.tag === "nav");
    if (anc(n).some(navlist)) return null;
    if (navlist(n)) return "navigation";
    if (["span", "div", "li", "ol", "ul", "a"].includes(n.tag) && alltext(n).trim()) {
      if (n.parent && n.parent.text.trim()) return null;
      if (n.attrs.role !== "tooltip" && "popover" in n.attrs && !strip(n) && !t.some((x) => x.startsWith("text-")) && hasDesc(n, (k) => ["p", "form", "section", "article"].includes(k.tag))) return null;
      if (n.attrs.role === "tooltip" || ((t.includes("absolute") || t.some((x) => x.startsWith("anchor-"))) && t.some((x) => x.startsWith("bg-")))) return "supporting";
      if (anc(n).some((a) => a.tag === "figcaption") && t.includes("font-semibold")) return "byline";
      if (t.includes("font-semibold") || t.includes("font-bold")) return "title";
      const i = n.parent ? n.parent.kids.indexOf(n) : -1;
      const prev = i > 0 ? n.parent.kids[i - 1] : null;
      if (prev && t.includes("text-lg") && n.parent.toks.includes("items-baseline") && (prev.toks.includes("font-medium") || prev.toks.includes("font-semibold")) && prev.toks.includes("text-lg")) return "title";
      if (t.includes("font-medium") && (n.tag === "span" || t.includes("justify-between"))) {
        const sib = n.parent && i + 1 < n.parent.kids.length ? n.parent.kids[i + 1] : null;
        if (sib && ["span", "p"].includes(sib.tag) && !sib.kids.length) return "title";
        return "label";
      }
      if (n.tag === "a" && "href" in n.attrs) return t.includes("underline") && !own(n) ? null : "link";
      if (t.some((x) => /^fg-[a-z]+(-\d)?-(8|11)$/.test(x))) return "supporting";
      if (own(n)) return "body";
    }
    return null;
  }
  const findings = [], unclassified = [];
  for (const [where, html] of sources) {
    for (const n of parseTree(html, { docs: true })) {
      if (n.toks.includes("scope") || anc(n).some((a) => a.toks.includes("scope"))) continue;
      if (n.toks.includes("items-first-line")) {
        let first = null;
        for (const d of iterText(n)) if (!d.toks.includes("icon")) { first = d; break; }
        if (first && eff(first) !== eff(n)) findings.push([where, "items-first-line row", eff(n), eff(first), label(n, 70)]);
        continue;
      }
      const k = kind(n), lab = label(n, 70);
      if (k && !WANT[k].includes(eff(n))) findings.push([where, k, eff(n), sortCp(WANT[k]).join("/"), lab]);
      else if (!k && own(n) && n.parent && n.parent.text.trim()) { if (own(n) !== eff(n.parent)) findings.push([where, "inline", own(n), eff(n.parent), lab]); }
      else if (!k && own(n) && !anc(n).some(isControl)) unclassified.push([where, own(n), lab]);
    }
  }
  return [findings, unclassified];
}

// The geometry contract (geometryContract in packages/core/src/theme/theme.geometry.manifest.json) over sources: each
// part gets a kind, and its height, padding, gap and corner classes must be the kind's. Returns [where, kind, problem,
// element] for each finding.
export function geometryAudit(sources) {
  const H = (t) => /^(?:h-(full|header|[0-9.]+)|size-[0-9.]+|min-h-.+)$/.test(t);
  const PAD = (t) => /^p[xytbse]?-[a-z0-9]+$/.test(t);
  const GAP = (t) => /^gap-[a-z0-9-]+$/.test(t) && !t.startsWith("gap-x-") && !t.startsWith("gap-y-");
  const RAD = (t) => /^(?:rounded(-[a-z]+)?|rounded-\d+(\.5)?)$/.test(t) && !/^(?:rounded-[se]-.+|rounded-[tblr]+-.+)$/.test(t);
  const anc = (n) => [...ancestors(n)];
  const isCtrl = (n) => ["button", "select", "summary"].includes(n.tag) || ["tab", "option", "menuitem"].includes(n.attrs.role) || (n.tag === "a" && (has(SIZED, n.toks) || n.toks.includes("h-full")));
  const subset = (xs, toks) => xs.every((x) => toks.has(x));
  function kind(n) {
    const t = n.tag, toks = new Set(n.toks), role = n.attrs.role ?? "";
    const meets = (set) => [...toks].some((x) => set.has(x));
    if (anc(n).some((a) => a.tag === "kbd")) return null;
    if (toks.has("scope") || anc(n).some((a) => a.toks.includes("scope"))) return null;
    if (t === "kbd") return "keycap";
    if (toks.has("border-2") && meets(LADDER.md.h) && ["group", "toolbar"].includes(role)) return "control box";
    if (isCtrl(n) && subset(["p-0", "border-0"], toks)) return null;
    if (isCtrl(n) && anc(n).some((a) => ["th", "td"].includes(a.tag)) && !meets(SIZED)) return "control in a cell";
    if (isCtrl(n)) {
      if (subset(["px-0", "border-0", "bg-transparent"], toks) && ["button", "summary"].includes(t)) return "text trigger";
      if (toks.has("h-full")) return "item in a control box";
      if (meets(SMALL)) return "small control";
      for (const z of ["sm", "lg"]) if (meets(union(LADDER[z].h, LADDER[z].sq))) return `control ${z}`;
      if (t === "summary" && !meets(union(LADDER.md.h, LADDER.md.sq))) return null;
      if (role === "tab" || toks.has("border-b-2")) return "tab";
      return "control";
    }
    if (toks.has("cursor-text") || (!["td", "th"].includes(t) && meets(LADDER.md.h) && n.kids.some((k) => ["input", "select", "textarea"].includes(k.tag)))) return "field box";
    if (toks.has("rounded-full") && alltext(n).trim() && !meets(SQUARE)) return "badge";
    if (toks.has("rounded-full") && meets(SQUARE)) return "round marker";
    if ("popover" in n.attrs || (toks.has("absolute") && toks.has("rounded-md"))) return toks.has("bg-neutral-12") ? "tooltip" : "popover";
    if (t === "dialog" || role === "dialog") return "dialog";
    if (["status", "alert"].includes(role)) {
      if (toks.has("bg-neutral-12")) return "toast";
      return [...toks].some((x) => /^bg-[a-z]+-3$/.test(x)) ? "alert" : null;
    }
    if (t === "label" && toks.has("rounded-sm") && toks.has("border")) return "option card";
    if (["div", "article", "section", "form"].includes(t) && toks.has("border") && [...toks].some((x) => /^rounded-(xs|sm|md|lg|xl)$/.test(x)) && [...toks].some(PAD) && !role && !toks.has("border-dashed")) return "card";
    return null;
  }
  // kind: [allowed height, allowed padding, allowed gap, allowed corner]; null means any, an empty set none.
  const L = LADDER, U = (a, ...b) => union(a, b);
  const RULES = {
    control: [union(L.md.h, L.md.sq), L.md.pad, L.md.gap, S("rounded-sm", "rounded-full", "rounded-none")],
    "text trigger": [S("h-8"), S("px-0"), S("gap-0.5"), S("rounded-xs")],
    tab: [S("h-8"), L.md.pad, S("gap-1"), S("rounded-none", "rounded-t-sm")],
    "control in a cell": [null, S(), S("gap-0.5"), S()],
    "field box": [L.md.h, U(L.md.pad, "pe-0"), L.md.gap, S("rounded-sm")],
    "small control": [SMALL, L.xs.pad, L.xs.gap, S("rounded-inner", "rounded-xs", "rounded-full")],
    "control sm": [union(L.sm.h, L.sm.sq), L.sm.pad, L.sm.gap, U(L.sm.r, "rounded-full")],
    "control lg": [union(L.lg.h, L.lg.sq), L.lg.pad, L.lg.gap, U(L.lg.r, "rounded-full")],
    "item in a control box": [S("h-full"), U(L.xs.pad, "ps-0", "pe-0", "ps-1", "pe-1", "pe-3.5", "px-3.5"), S("gap-0", "gap-0.5"), S("rounded-inner")],
    "control box": [L.md.h, S(), S(), S("rounded-sm")],
    badge: [minus(SMALL, S("size-6")), S("px-2.5", "ps-0", "pe-0", "pe-2.5", "ps-2.5", "px-2"), S(), S("rounded-full")],
    "round marker": [SQUARE, S("p-0"), null, S("rounded-full")],
    keycap: [S("h-6"), S("px-1"), S(), S("rounded-2xs", "rounded-3")],
    card: [null, S("p-6", "p-0"), S(), S("rounded-md")],
    "option card": [null, S("p-4"), S("gap-4"), S("rounded-sm")],
    popover: [null, S("p-inset"), null, S("rounded-md")],
    tooltip: [null, S("py-2", "px-3"), null, S("rounded-sm")],
    alert: [null, S("p-3"), S("gap-3", "gap-1"), S("rounded-md")],
    toast: [null, S("p-3"), S("gap-3"), S("rounded-md")],
    dialog: [null, S("p-8", "p-inset"), S("gap-6"), S("rounded-lg", "rounded-md")],
  };
  const REQUIRED = { control: "h", "control sm": "h", "control lg": "h", "text trigger": "h", tab: "h", "field box": "h", "small control": "h", "item in a control box": "h", "control box": "h", keycap: "h", "round marker": "h", card: "r", popover: "r", tooltip: "r", alert: "r", toast: "r", dialog: "r", badge: "r", "option card": "r" };
  const holdsTable = (a) => a.kids.some((k) => k.tag === "table" || holdsTable(k));
  const inTable = (n) => anc(n).some((a) => ["td", "th"].includes(a.tag) || (a.toks.some(RAD) && a.toks.includes("border") && holdsTable(a)));
  // A field box's two ends: the problem where bare text meets the box's edge, or where the icon there isn't a cell as
  // tall as the box. A border-2 box, whose cell the contract doesn't size, has only its text ends checked. An input with
  // its own padding (logical or physical), and any other part (a button, a badge, a submit input), is left to its own rules.
  const NOT_FIELD = ["checkbox", "radio", "range", "color", "file", "hidden", "button", "submit", "reset", "image"];
  const bare = (k) => (k.tag === "textarea" || (k.tag === "input" && !NOT_FIELD.includes(k.attrs.type))) && k.toks.includes("border-0");
  const padOf = (toks, side) => ["p", "px", side, { ps: "pl", pe: "pr" }[side]].map((p) => toks.filter((t) => new RegExp(`^${p}-[a-z0-9.]+$`).test(t)).at(-1)).filter(Boolean).at(-1);
  const none = (t) => !t || t.endsWith("-0");
  function fieldEnds(n) {
    const z = ["sm", "md", "lg"].find((x) => has(L[x].h, n.toks));
    const kids = n.kids.filter((k) => !k.toks.includes("sr-only") && !k.toks.includes("absolute") && k.attrs.type !== "hidden");
    if (!z || !kids.some(bare)) return [];
    const found = [], text = [...L[z].pad].filter((t) => /^p[se]-/.test(t) && !/-[01]$/.test(t));
    const [cell] = L[z].sq;
    for (const [side, at, k] of [["ps", "start", kids[0]], ["pe", "end", kids.at(-1)]]) {
      if (bare(k) && none(padOf(n.toks, side)) && none(padOf(k.toks, side))) found.push(`no padding at its ${at}, so its text touches the edge (contract: ${text.find((t) => t.startsWith(side))} on a side with text)`);
      if (["i", "span"].includes(k.tag) && k.toks.includes("icon") && !n.toks.includes("border-2") && !k.toks.includes(cell)) found.push(`the icon at its ${at} isn't a cell as tall as the field (contract: ${side}-0 on the field and ${cell} with a padding step on the icon)`);
    }
    return found;
  }
  const out = [];
  for (const [where, html] of sources) {
    for (const n of parseTree(html, { docs: true })) {
      const k = kind(n);
      if (!k) continue;
      let [hs, ps, gs, rs] = RULES[k];
      const lab = label(n, 400);
      if (k === "field box") for (const z of ["sm", "lg"]) if (has(L[z].h, n.toks)) [hs, ps, gs, rs] = [L[z].h, L[z].pad, L[z].gap, L[z].r];
      if (k === "control" && anc(n).some((a) => a.toks.includes("border-2") && a.toks.length)) rs = U(rs, "rounded-inner");
      if (["control", "field box"].includes(k) && inTable(n))
        out.push([where, k, "a full-size control inside a table (a cell, or the toolbar or footer of a table's frame) (contract: the small ladder, h-7 px-3.5 or size-7 p-0 with rounded-3.5, so it sits in a py-2 row) [rule: table-control]", lab]);
      for (const [name, test, allowed] of [["height", H, hs], ["padding", PAD, ps], ["gap", GAP, gs], ["corner", RAD, rs]]) {
        if (allowed === null) continue;
        const ok = name === "padding" && k === "control" && n.toks.includes("min-h-8") ? U(allowed, "py-1") : allowed;
        const bad = n.toks.filter((t) => test(t) && !ok.has(t));
        if (bad.length) out.push([where, k, `${name} ${bad.join(" ")} (contract: ${sortCp(ok).join(" or ") || "none"})`, lab]);
      }
      if (k === "field box") for (const p of fieldEnds(n)) out.push([where, k, p, lab]);
      const req = REQUIRED[k] ?? "";
      if (req.includes("h") && !n.toks.some(H) && k !== "badge") out.push([where, k, `no height class (contract: ${sortCp(hs).join(" or ")})`, lab]);
      if (["control", "control sm", "control lg", "small control", "field box"].includes(k) && !n.toks.some((t) => /^border(-[0-9])?$/.test(t)))
        out.push([where, k, "no border width (contract: border, with border-transparent where it shows none), so it sizes like the controls beside it", lab]);
      if (req.includes("r") && !n.toks.some(RAD)) out.push([where, k, `no corner class (contract: ${sortCp(rs).join(" or ")})`, lab]);
    }
  }
  return out;
}

// Where a utility stack sets part of a property and the defaults layer fills the rest: a button or field given a
// border on some sides (the default border stays on the others), a button in a table cell with the default height
// and padding, and a field in a flex row with no width of its own (the default inline-size: 100% shares the row).
export function defaultsGapAudit(sources) {
  const { props } = data();
  const SIDES = { "border-width": "TBSE", border: "TBSE", "border-block-width": "TB", "border-inline-width": "SE", "border-top-width": "T", "border-block-start-width": "T", "border-bottom-width": "B", "border-block-end-width": "B",
    "border-left-width": "S", "border-inline-start-width": "S", "border-right-width": "E", "border-inline-end-width": "E" };
  const NOT_FIELD = ["checkbox", "radio", "range", "color", "file", "hidden", "submit", "button", "reset", "image"];
  const WIDTH = ["width", "inline-size", "flex-grow", "flex", "flex-basis", "max-width", "max-inline-size"];
  const out = [];
  for (const [where, html] of sources) {
    for (const n of parseTree(html, { docs: true })) {
      const button = n.tag === "button" && !(n.parent && n.parent.tag === "select");
      const field = ["select", "textarea"].includes(n.tag) || (n.tag === "input" && !NOT_FIELD.includes(n.attrs.type));
      if (!(button || field) || !n.toks.length) continue;
      const got = new Set(n.toks.filter((t) => !t.includes(":")).flatMap((t) => [...(props.get(t) || [])]));
      const sides = new Set([...got].filter((p) => p in SIDES).flatMap((p) => [...SIDES[p]]));
      const cls = n.toks.join(" ").slice(0, 60);
      if (sides.size && sides.size !== 4)
        out.push(`${where}: <${n.tag} class="${cls}"> sets a border on some sides only, so the default border shows on the others. Fix: set the other sides too (border-t-0 border-x-0 beside border-b-2).`);
      const ptoks = n.parent ? n.parent.toks : [];
      if (button && n.parent && ["th", "td"].includes(n.parent.tag) && !((got.has("min-height") || got.has("height")) && [...got].some((p) => p.startsWith("padding"))))
        out.push(`${where}: <button class="${cls}"> in a table cell takes the default button height and padding, so its row grows past the others. Fix: min-h-0 p-0, or the height and padding it needs.`);
      if (field && n.tag !== "textarea" && ptoks.some((t) => t === "flex" || t === "inline-flex") && !ptoks.includes("flex-col") && !WIDTH.some((p) => got.has(p)))
        out.push(`${where}: <${n.tag} class="${cls}"> sits in a flex row with no width of its own, so the default width (100%) makes it share the row. Fix: give it a width (w-fit shrink-0, or grow).`);
    }
  }
  return out;
}

// Notes, never failures: what a partly styled button or field takes from the defaults layer, one line each.
export function defaultNotes(sources) {
  return sources.flatMap(([where, html]) => notes(parseTree(html, { docs: true })).map((f) => `note: ${where}: ${f.message}`));
}

// The page lint: every rule the docs hold their examples to, on whole pages, for authors and agents. Each page is
// {file, text}. On top of lint()'s class and paint rules it runs the size, geometry, behaviour and defaults audits, the
// pack check against what the page links, and the data-property rule for style="". The examples-only rules (role
// classes, physical sides) are skipped. Returns {problems, notes}: sorted lines, each naming the page, the rule and the
// fix; notes never fail. apps/docs/build/templates.mjs --lint-file runs this function, so the two can't drift.
export function pageLint(pages) {
  const srcs = [], raw = [], linked = {};
  for (const { file, text } of pages) {
    linked[file] = linkedPacks(text);
    let body = text.includes("<body") ? text.slice(text.indexOf("<body")) : text;
    body = namedToNumeric(body.replace(/class='([^']*)'/g, 'class="$1"'));
    srcs.push([file, expandDefaults(expandRecipes(body))]);
    raw.push([file, expandRecipes(body)]);
  }
  const errors = [];
  for (const [w, h] of srcs) errors.push(...markupRules(h, w));
  errors.push(...geometryAudit(srcs).map(([w, k, prob, lab]) => `${w}: ${k}: ${prob}. Fix: the contract's classes (geometryContract in nowind-ui/manifests/theme.geometry.manifest.json). ${lab}`));
  errors.push(...paintAudit(srcs).map(([w, k, prob, lab]) => `${w}: ${k}: ${prob}. ${PAINT_FIX} ${lab}`));
  errors.push(...behaviourAudit(srcs).map(([w, k, prob, lab]) => `${w}: ${k}: ${prob}. ${BEHAVIOUR_FIX} ${lab}`));
  for (const [w, h] of srcs) {
    for (const t of [...new Set([...h.matchAll(/class="([^"]*)"/g)].flatMap((m) => split(m[1])))].sort()) {
      const pk = classHome(t);
      if (pk === null || (pk && linked[w].has(pk))) continue;
      if (pk) errors.push(`${w}: class ${t} is in the ${pk} pack, which this page doesn't link. Fix: link dist/nowind.${pk}.min.css after dist/nowind.min.css, or ${PACK_FIX[pk]}`);
      else errors.push(`${w}: ${undefinedClass(t)}`);
    }
  }
  const dataProps = new Set([...[...classData().defined].join(" ").matchAll(/\(--([\w-]+)\)/g)].map((m) => m[1]));
  const allowed = [...dataProps].sort().map((d) => "--" + d).join(", ");
  for (const [w, h] of srcs) {
    for (const st of h.matchAll(/style="([^"]*)"/g)) {
      for (const decl of st[1].split(";").map((d) => d.trim()).filter(Boolean)) {
        const name = decl.split(":")[0].trim();
        if (!name.startsWith("--") || !dataProps.has(name.slice(2)))
          errors.push(`${w}: style sets ${name}, but an example's style may hold only the data properties the utilities read (${allowed}). Fix: a class for the look, a data property for where a mark sits.`);
      }
    }
  }
  errors.push(...defaultsGapAudit(raw));
  const [findings, unclassified] = typeAudit(srcs);
  errors.push(...findings.map(([w, k, eff, want, lab]) => `${w}: ${k} text is text-${eff}; the size contract wants text-${want}. Fix: the contract's size (sizeContract in nowind-ui/manifests/theme.type-roles.manifest.json). ${lab}`));
  errors.push(...unclassified.map(([w, own, lab]) => `${w}: ${lab} sets text-${own} but has no kind in the size contract. Fix: give it a kind's classes, or let it inherit.`));
  return { problems: [...new Set(errors)].sort(), notes: defaultNotes(srcs) };
}

// ---- Running it -------------------------------------------------------------------------------------------------

const KINDS = { ".html": "html", ".htm": "html", ".jsx": "jsx", ".tsx": "jsx", ".js": "jsx", ".mjs": "jsx" };
const linkRe = (k) => new RegExp(`<link[^>]+href="[^"]*(nowind\\.${k}(\\.min)?|nowind\\.all\\.min|(?<![\\w.])${k})\\.css"`);
const importRe = (k) => new RegExp(`(nowind\\.${k}(\\.min)?|nowind\\.all\\.min|(?<![\\w.])(${k}|all))\\.css$`);

// Lint one file's text. kind is html or jsx (from the file's extension when not given); packs names packs it may use.
export function lint(text, { file = "page.html", kind, packs = [] } = {}) {
  kind = kind || KINDS[extname(file).toLowerCase()] || "html";
  const stats = { unread: 0, patterns: 0, components: 0, unseen: 0 };
  const linked = new Set(packs);
  let body;
  if (kind === "jsx") {
    for (const m of text.matchAll(/\b(?:import\s*(?:[^'"`;]*?\bfrom\s*)?|import\s*\(\s*|require\s*\(\s*)["']([^"']+)["']/g))
      for (const k of PACKS) if (importRe(k).test(m[1])) linked.add(k);
    body = jsxToHtml(text, stats);
    for (const k of PACKS) if (linkRe(k).test(body)) linked.add(k);
  } else {
    let n = 1;
    const lines = text.replace(/\n|<([a-zA-Z][\w:-]*)(?=[\s>/])/g, (m, tag) => (m === "\n" ? (n++, m) : `<${tag} data-nw-line="${n}"`));
    for (const k of PACKS) if (linkRe(k).test(text)) linked.add(k);
    body = lines.includes("<body") ? lines.slice(lines.indexOf("<body")) : lines;
    body = body.replace(/class='([^']*)'/g, 'class="$1"');
  }
  body = namedToNumeric(body);
  const src = expandDefaults(expandRecipes(body));
  const nodes = parseTree(src);
  const found = [];
  sameProperty(src, found);
  paint(nodes, found);
  behaviour(nodes, found, stats);
  undefinedClasses(src, linked, found);
  notes(nodes, found);
  const seen = new Set();
  const findings = found.filter((f) => { const k = `${f.line}\0${f.rule}\0${f.message}`; if (seen.has(k)) return false; seen.add(k); return true; })
    .sort((a, b) => (a.note === b.note ? 0 : a.note ? 1 : -1) || a.line - b.line || (a.rule < b.rule ? -1 : a.rule > b.rule ? 1 : 0) || (a.message < b.message ? -1 : 1))
    .map((f) => ({ file, ...f, note: Boolean(f.note) }));
  return { findings, skipped: { unread: stats.unread, patterns: stats.patterns, components: stats.components, unseen: stats.unseen } };
}

function collect(p, out) {
  const st = statSync(p);
  if (st.isDirectory()) {
    for (const name of readdirSync(p).sort()) if (name !== "node_modules" && !name.startsWith(".")) collect(join(p, name), out);
  } else if (KINDS[extname(p).toLowerCase()]) out.push(p);
  return out;
}

// Lint files and folders; returns every finding and what it skipped, summed.
export function lintFiles(paths, { packs = [] } = {}) {
  const files = paths.flatMap((p) => collect(p, []));
  const findings = [], skipped = { unread: 0, patterns: 0, components: 0, unseen: 0 };
  for (const file of files) {
    const r = lint(readFileSync(file, "utf8"), { file, packs });
    findings.push(...r.findings);
    for (const k in skipped) skipped[k] += r.skipped[k];
  }
  return { files, findings, skipped };
}

function main(argv) {
  const opt = (name) => { const i = argv.indexOf(name); return i < 0 ? null : argv[i + 1]; };
  const packs = (opt("--packs") || "").split(",").map((s) => s.trim()).filter(Boolean);
  const bad = packs.filter((p) => !PACKS.includes(p));
  const paths = argv.filter((a, i) => !a.startsWith("--") && argv[i - 1] !== "--packs");
  if (!paths.length || bad.length) {
    console.log(`usage: nowind-lint <files or folders…> [--packs ${PACKS.join(",")}] [--json]\n       nowind-lint --page <page.html …>${bad.length ? `\nunknown pack: ${bad.join(", ")}` : ""}`);
    return 2;
  }
  const missing = paths.filter((p) => !existsSync(p));
  if (missing.length) {
    console.log(`nowind-lint: ${missing.join(", ")}: no such file or folder`);
    return 2;
  }
  // Nothing checked is never a pass: a wrong folder in a CI job would look clean.
  const nothing = (kinds) => {
    console.log(`nowind-lint: no file to check in ${paths.join(", ")}; nothing checked. Name the files or folders your classes are in (${kinds.join(" ")}; a folder is searched, skipping node_modules and dot folders)`);
    return 2;
  };
  const page = argv.includes("--page"), read = (p) => collect(p, []).filter((f) => !page || KINDS[extname(f).toLowerCase()] === "html");
  // One path of several that holds no file is said too, on stderr, so --json stays JSON; the others decide the exit code.
  const empty = paths.filter((p) => !read(p).length);
  if (empty.length && empty.length < paths.length) console.error(`nowind-lint: no file to check in ${empty.join(", ")}; only the other paths are checked`);
  if (page) {
    const pages = paths.flatMap(read);
    if (!pages.length) return nothing(Object.keys(KINDS).filter((k) => KINDS[k] === "html"));
    const { problems, notes } = pageLint(pages.map((file) => ({ file, text: readFileSync(file, "utf8") })));
    if (argv.includes("--json")) console.log(JSON.stringify({ files: pages.length, problems, notes }, null, 2));
    else {
      for (const l of [...problems, ...notes]) console.log(l);
      console.log(`${pages.length} page(s): ${problems.length ? `${problems.length} finding(s)` : "no findings"}${notes.length ? `, ${notes.length} note(s)` : ""}`);
    }
    return problems.length ? 1 : 0;
  }
  const { files, findings, skipped } = lintFiles(paths, { packs });
  if (!files.length) return nothing(Object.keys(KINDS));
  const fails = findings.filter((f) => !f.note), notesFound = findings.filter((f) => f.note);
  if (argv.includes("--json")) console.log(JSON.stringify({ files: files.length, findings, skipped }, null, 2));
  else {
    for (const f of [...fails, ...notesFound]) console.log(`${f.file}:${f.line}: ${f.note ? "note: " : ""}[${f.rule}] ${f.message}`);
    const skip = [skipped.unread && `${skipped.unread} class expression(s) it can't read`, skipped.patterns && `${skipped.patterns} pattern class(es)`, skipped.unseen && `${skipped.unseen} variant(s) on a component or spread element`].filter(Boolean);
    console.log(`${files.length} file(s): ${fails.length ? `${fails.length} finding(s)` : "no findings"}${notesFound.length ? `, ${notesFound.length} note(s)` : ""}${skip.length ? `; skipped ${skip.join(", ")}` : ""}`);
  }
  return fails.length ? 1 : 0;
}

const real = (p) => { try { return realpathSync(p); } catch { return p; } };
if (process.argv[1] && real(fileURLToPath(import.meta.url)) === real(process.argv[1])) process.exitCode = main(process.argv.slice(2));
