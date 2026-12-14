#!/usr/bin/env node
// Lint: the author rules of the examples lint (python3 apps/docs/build/templates.py --lint-file) for HTML, JSX and TSX, with no
// dependencies: only Node's own modules, so it runs from a copy (dist/js/nowind.lint.mjs) with nothing installed.
//
//   node nowind.lint.mjs <files or folders…> [--packs roles,shorthands,recipes] [--json]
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
// lintFiles(paths, {packs}) return {findings, skipped}.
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

// The control ladder's height and square classes (SIZED_CLASSES and SMALL_CLASSES in apps/docs/build/templates.py).
const SMALL = new Set(["h-nested", "h-6", "min-h-6", "size-nested", "size-6"]);
const SIZED = new Set([...SMALL, "h-control", "h-8", "min-h-8", "size-control", "size-8", "control-sm", "h-7", "min-h-7", "control-square-sm", "size-7", "control-lg", "h-9", "min-h-9", "control-square-lg", "size-9"]);
const BOX = new Set(["h-header", ...SIZED]);
const VOID = new Set(["input", "img", "br", "hr", "meta", "link", "source", "wbr", "area", "col", "embed", "track"]);
const PARSE_VOID = new Set(["input", "img", "br", "hr", "meta", "link", "source", "wbr", "col"]);
const MODIFIERS = new Set(["icon", "icon-xl", "icon-line"]);
const PACKS = ["roles", "shorthands", "recipes"];
const PACK_FIX = {
  roles: "write the utilities it stands for (a palette step, a numeric space step, a text size and weight); role classes are for authors who link the roles pack.",
  shorthands: "write the numeric classes it stands for (control-sm is h-7 px-3.5, rounded-control-sm is rounded-3.5, h-control is h-8).",
  recipes: "write the utility stack the recipe stands for (packages/core/generated/nowind.recipes.manifest.json lists it).",
};

let DATA = null;
function data() {
  if (DATA) return DATA;
  const json = (p) => JSON.parse(readFileSync(p, "utf8"));
  const classes = json(find("../manifests/classes.manifest.json", "../../core/generated/classes.manifest.json", "dist/manifests/classes.manifest.json")).classes;
  const packs = json(find("../manifests/nowind.manifest.json", "../../core/generated/nowind.manifest.json", "dist/manifests/nowind.manifest.json")).packs;
  const recipes = json(find("../manifests/nowind.recipes.manifest.json", "../../core/generated/nowind.recipes.manifest.json", "dist/manifests/nowind.recipes.manifest.json")).classes;
  const css = readFileSync(find("../nowind.min.css", "../../core/dist/nowind.min.css", "dist/nowind.min.css"), "utf8");
  const decl = (v) => v.split(";").filter((d) => d.includes(":") && !d.trim().startsWith("--")).map((d) => d.split(":")[0].trim());
  const props = new Map(classes.map((c) => [c.class, new Set(decl(c.declares))]));
  const box = new Map(classes.map((c) => [c.class, boxProps(decl(c.declares))]));
  const unesc = (m) => m.replace(/\\([0-9a-fA-F]{1,6}) ?/g, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/\\(.)/g, "$1");
  const defined = new Set([...css.matchAll(/\.((?:[a-zA-Z0-9_-]|\\[0-9a-fA-F]{1,6} ?|\\.)+)/g)].map((m) => unesc(m[1])));
  const steps = new Map([...css.matchAll(/--space-([\w]+): calc\(([\d.]+) \* var\(--F\)\)/g)].map((m) => [m[1], m[2]]));
  DATA = {
    props, box, defined, steps,
    recipes: new Map(recipes.map((r) => [r.class, split(r.recipe)])),
    packs: { roles: new Set(packs.roles), shorthands: new Set(packs.shorthands), recipes: new Set(recipes.map((r) => r.class)) },
  };
  return DATA;
}

// A box's parts its properties set, so a shorthand covers its sides (_box_props in apps/docs/build/templates.py).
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

// ---- The page as the Python lint sees it ------------------------------------------------------------------------

// An author's named space step (p-md) is an alias of a numeric one (p-6): read it as that step.
function namedToNumeric(body) {
  const { steps } = data();
  const pat = new RegExp(`(?<![\\w-])(-?(?:p|m)[trblxyse]?|space-y|gap|gap-x|gap-y|scroll-mt|scroll-pt)(-)(${[...steps.keys()].join("|")})(?![\\w-])`, "g");
  return body.replace(/class="([^"]*)"/g, (_, c) => `class="${c.replace(pat, (m, a, _d, s) => `${a}-${String(Number(steps.get(s)) * 4)}`)}"`);
}

// Each recipe becomes the stack it stands for; the author's own utility wins where both set a property.
function expandRecipes(html) {
  const { recipes, box } = data();
  const base = (t) => t.replace(/^\?/, "");
  return html.replace(/class="([^"]*)"/g, (_, c) => {
    const toks = split(c);
    const own = toks.filter((t) => !recipes.has(base(t)));
    const owned = new Set(own.filter((t) => !t.includes(":")).flatMap((t) => [...(box.get(t) || [])]));
    const expanded = [];
    for (const t of toks) {
      const pre = t.startsWith("?") ? "?" : "";
      for (const r of recipes.get(base(t)) || []) {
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
function keepsGap(inner) {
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

// The defaults layer: each button, field, label and table header gets the stack its element default stands for, less
// what the author's own classes set.
function expandDefaults(html) {
  const { box } = data();
  const STACKS = {
    button: "inline-flex items-center justify-center h-8 px-4 gap-1 rounded-sm border border-transparent bg-neutral-a2 font-medium",
    field: "h-8 px-4 rounded-sm border w-full",
    textarea: "px-4 rounded-sm border w-full",
    label: "block text-sm font-medium",
    th: "text-sm font-medium",
  };
  const NOT_FIELD = ["checkbox", "radio", "range", "color", "file", "hidden", "button", "submit", "reset", "image"];
  const stackFor = (tag, attrs, inner) => {
    if (tag === "button") return STACKS.button;
    if (tag === "input" && !NOT_FIELD.some((t) => attrs.includes(`type="${t}"`))) return STACKS.field;
    if (tag === "select" && !attrs.includes("multiple") && !attrs.includes(" size=")) return STACKS.field;
    if (tag === "textarea") return STACKS.textarea;
    if (tag === "label" && !/<input[^>]*type="(checkbox|radio)"/.test(inner || "")) return STACKS.label;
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

function parseTree(html) {
  const nodes = [];
  let cur = null;
  const add = (tag, attrs) => {
    const node = { tag, attrs, parent: cur, toks: split(attrs.class).map((t) => t.replace(/^\?/, "")), text: "", kids: [] };
    node.line = Number(attrs["data-nw-line"]) || 0;
    nodes.push(node);
    if (cur) cur.kids.push(node);
    return node;
  };
  const close = (tag) => { let x = cur; while (x && x.tag !== tag) x = x.parent; if (x) cur = x.parent; };
  const re = /<!--[\s\S]*?(?:-->|$)|<![^>]*>|<\?[^>]*>|<\/([a-zA-Z][^\s/>]*)[^>]*>|<([a-zA-Z][^\s/>]*)((?:\s+[^\s"'>/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*(\/?)>/g;
  let at = 0, m;
  while ((m = re.exec(html))) {
    if (m.index > at && cur) cur.text += decode(html.slice(at, m.index));
    at = re.lastIndex;
    if (m[1]) { close(m[1].toLowerCase()); continue; }
    if (!m[2]) continue;
    const tag = m[2].toLowerCase(), attrs = {};
    for (const a of m[3].matchAll(/([^\s"'>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) attrs[a[1].toLowerCase()] = decode(a[2] ?? a[3] ?? a[4] ?? "");
    const node = add(tag, attrs);
    if (tag === "script" || tag === "style") {
      const e = html.toLowerCase().indexOf(`</${tag}`, at);
      const stop = e < 0 ? html.length : e;
      node.text += html.slice(at, stop);
      re.lastIndex = at = stop;
      continue;
    }
    if (!PARSE_VOID.has(tag)) cur = node;
    if (m[4]) close(tag);
  }
  if (at < html.length && cur) cur.text += decode(html.slice(at));
  return nodes;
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

// An on-state variant without the attribute or element that fires it (variant-attribute in the behaviour contract).
function behaviour(nodes, out, stats) {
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
      if (!ok(n)) out.push({ line: n.line, rule: "variant-attribute", message: `${v}: variants without ${what}, so they never apply. Fix: the behaviour contract (packages/core/src/theme/theme.behaviour.manifest.json). ${label(n, 70)}` });
    }
  }
}

// Each palette class's step suits its job, and text on a solid takes its contrast token (the paint contract).
function paint(nodes, out) {
  const PAL = "(neutral|accent-\\d|danger|warning|success|info)";
  const CLS = new RegExp(`^(?:([a-z-]+):)?(bg|fg|border(?:-[trblsexy])?)-${PAL}-(a?\\d+|contrast)$`);
  const WB = /^(?:([a-z-]+):)?(bg|fg)-(white|black)$/;
  const INVERSE_TEXT = new RegExp(`^(?:fg-${PAL}-(1|2|contrast)|fg-(white|black))$`);
  const num = (st) => parseInt(st.replace(/^a+/, ""), 10);
  const FIX = "Fix: the paint contract (paintContract in packages/core/src/theme/theme.colors.manifest.json).";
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
    const lab = label(n, 70), chain = [n, ...ancestors(n)];
    const icon = n.tag === "i" || n.toks.includes("icon");
    const surface = chain.map(baseBg).find(Boolean) || null;
    const plain = surface && surface[0] !== "wb" && !surface[1].startsWith("a");
    const turns = [...ancestors(n)].find((a) => a.toks.some((x) => /^(selected|current|pressed):bg-[a-z]+(-\d)?-9$/.test(x)));
    if (turns && !chain.slice(0, chain.indexOf(turns)).some(baseBg)) {
      const own = n.toks.filter((x) => /^fg-(neutral|accent-\d)-\d+$/.test(x));
      if (own.length) out.push({ line: n.line, rule: "on-state", message: `${own[0]} inside an element that turns solid when chosen (use opacity-70, which follows its colour). ${FIX} ${lab}` });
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
        if (!ok) out.push({ line: n.line, rule: "step-by-job", message: `fill ${t} (fills take 1–5, 9–10, a1–a5; 11–12 only as an inverse surface with fg 1–2). ${FIX} ${lab}` });
      } else if (prop === "border") {
        const frame = n.toks.some((x) => /^(?:rounded-(md|lg|xl)|border-[btyse])$/.test(x));
        const ok = (k >= 5 && k <= 8) || (k <= 2 && !alpha && ring) || ((k === 2 || k === 3) && !alpha && frame);
        if (!ok) out.push({ line: n.line, rule: "step-by-job", message: `border ${t} (borders take 5–8; 2 or 3 on a container or a rule; 1–2 only as a cut-out ring). ${FIX} ${lab}` });
      } else {
        const ok = icon ? k >= 6 : [8, 11, 12].includes(k) || (k <= 2 && (inverse || Boolean(variant)));
        if (!ok) out.push({ line: n.line, rule: "step-by-job", message: `${icon ? "icon" : "text"} ${t} (${icon ? "icons take 6–12" : "text takes 11–12, 8 when quiet, 1–2 on an inverse surface"}). ${FIX} ${lab}` });
        if (solid && !variant && surface[0] !== pal && (icon || alltext(n).trim()))
          out.push({ line: n.line, rule: "on-solid", message: `${t} on a solid ${surface[0]}-${surface[1]} fill (use fg-${surface[0]}-contrast, fg-white or fg-black). ${FIX} ${lab}` });
      }
    }
  }
}

// A class the bundle doesn't define, or a pack's class the file doesn't link.
function undefinedClasses(html, linked, out) {
  const { defined, packs } = data();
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
    if (defined.has(t) || /^ph(-|$)/.test(t)) continue;
    const pk = PACKS.find((k) => packs[k].has(t));
    if (pk && linked.has(pk)) continue;
    if (pk) out.push({ line, rule: "undefined-class", message: `class ${t} is in the ${pk} pack, which this page doesn't link. Fix: link dist/nowind.${pk}.min.css after dist/nowind.min.css, or ${PACK_FIX[pk]}` });
    else out.push({ line, rule: "undefined-class", message: `class ${t} is not in the bundle, so it does nothing. Fix: use a class Nowind defines (packages/core/generated/classes.md lists them; variants cover the steps in packages/core/src/INSTRUCTIONS.md, Naming).` });
  }
}

// Notes: a button or field styled partly with utilities takes the element defaults for the parts its classes leave unset.
function notes(nodes, out) {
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
    console.log(`usage: nowind-lint <files or folders…> [--packs ${PACKS.join(",")}] [--json]${bad.length ? `\nunknown pack: ${bad.join(", ")}` : ""}`);
    return 2;
  }
  const { files, findings, skipped } = lintFiles(paths, { packs });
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
