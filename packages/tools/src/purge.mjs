#!/usr/bin/env node
// Purge: cuts a Nowind stylesheet down to the classes a site uses. It reads the CSS as ranges (rules, at-rules and the
// gaps between them), keeps each selector whose classes all appear in the content, drops the rest, and writes the
// original text of what it keeps, so a kept rule is byte for byte what it was and nothing is reprinted. No dependencies:
// only Node's own modules, so it runs from a copy (dist/nowind.purge.mjs) with nothing installed.
//
//   node nowind.purge.mjs <css> <content…> [--keep 'tier-*,material-*'] [--tokens] [--out file]
//
// Content is files or folders (searched for .html, .htm, .js, .mjs, .cjs, .jsx, .ts, .tsx, .vue, .svelte, .astro, .md,
// .json, .php, .erb, .twig, .liquid, .njk). Every file is read whole, so classes built in strings count. A page drawn by
// the A2UI runtime takes its classes from the catalog: pass nowind-a2ui's dist/ as content too. --keep keeps
// classes whose names match (a * matches any run), for names a script puts together at run time.
//
// A selector is kept when every class in it outside :not() is used; inside :is(), :where(), :has() and the other
// functional pseudo-classes one branch is enough. A selector with no class is always kept, so the theme, the reset and
// the element defaults stay whole. @keyframes, @property, @font-face and the @layer order statements are kept as they
// are; an @scope is kept when its root's classes are used; any other block whose rules are all dropped goes too.
//
// Exit codes: 0 done, 2 bad usage, a path that doesn't exist or content that holds no file to read (nothing is written).
//
// --tokens also drops every custom property (theme token) no kept rule reads, following var() through tokens that read
// other tokens. A token the content names (`var(--accent-1-9)` in your own CSS or a style attribute, `--x` in a script)
// stays, so pass your own stylesheets as content; --keep '--brand-*' keeps tokens by pattern.
//
//   node packages/tools/src/purge.mjs --self-test   every dist/*.css kept whole when every class is used, purging twice changes
//                                        nothing, and a page's purge keeps its rules and drops the others
import { readFileSync, writeFileSync, readdirSync, statSync, realpathSync, mkdirSync, existsSync } from "node:fs";
import { join, extname, dirname } from "node:path";
import { gzipSync } from "node:zlib";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const VERBATIM = new Set(["keyframes", "-webkit-keyframes", "property", "font-face", "counter-style", "font-feature-values", "page", "view-transition"]);

// Skip a string, an escape or a balanced group from i; return the index after it.
function skipString(s, i) {
  const q = s[i];
  for (i++; i < s.length; i++) {
    if (s[i] === "\\") i++;
    else if (s[i] === q) return i + 1;
  }
  return i;
}

// The end of the prelude starting at i: the index of the first { or ; outside strings, parens and brackets.
function preludeEnd(s, i) {
  let depth = 0;
  for (; i < s.length; i++) {
    const c = s[i];
    if (c === "\\") { i++; continue; }
    if (c === '"' || c === "'") { i = skipString(s, i) - 1; continue; }
    if (c === "/" && s[i + 1] === "*") { const e = s.indexOf("*/", i + 2); i = e < 0 ? s.length : e + 1; continue; }
    if (c === "(" || c === "[") depth++;
    else if (c === ")" || c === "]") depth--;
    else if (depth === 0 && (c === "{" || c === ";" || c === "}")) return i;
  }
  return i;
}

// The index of the } that closes the block whose { is at i.
function blockEnd(s, i) {
  let depth = 0;
  for (; i < s.length; i++) {
    const c = s[i];
    if (c === "\\") { i++; continue; }
    if (c === '"' || c === "'") { i = skipString(s, i) - 1; continue; }
    if (c === "/" && s[i + 1] === "*") { const e = s.indexOf("*/", i + 2); i = e < 0 ? s.length : e + 1; continue; }
    if (c === "{") depth++;
    else if (c === "}" && --depth === 0) return i;
  }
  return s.length - 1;
}

// Split at top-level commas, keeping each part's exact text.
function splitTop(s) {
  const out = [];
  let depth = 0, start = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === "\\") { i++; continue; }
    if (c === '"' || c === "'") { i = skipString(s, i) - 1; continue; }
    if (c === "(" || c === "[") depth++;
    else if (c === ")" || c === "]") depth--;
    else if (c === "," && depth === 0) { out.push(s.slice(start, i)); start = i + 1; }
  }
  out.push(s.slice(start));
  return out;
}

// Read an identifier at i (after a dot), unescaping it; return [name, end].
function readIdent(s, i) {
  let name = "";
  while (i < s.length) {
    const c = s[i];
    if (c === "\\") {
      const hex = /^[0-9a-fA-F]{1,6}/.exec(s.slice(i + 1, i + 7));
      if (hex) {
        name += String.fromCodePoint(parseInt(hex[0], 16));
        i += 1 + hex[0].length;
        if (s[i] === " " || s[i] === "\t" || s[i] === "\n") i++;
      } else { name += s[i + 1]; i += 2; }
      continue;
    }
    if (/[\w -￿-]/.test(c)) { name += c; i++; continue; }
    break;
  }
  return [name, i];
}

// The index of the ) that closes the ( at i.
function parenEnd(s, i) {
  let depth = 0;
  for (; i < s.length; i++) {
    const c = s[i];
    if (c === "\\") { i++; continue; }
    if (c === '"' || c === "'") { i = skipString(s, i) - 1; continue; }
    if (c === "(") depth++;
    else if (c === ")" && --depth === 0) return i;
  }
  return s.length;
}

// Every class a selector names (for the stylesheet's own set), :not() included.
function classesIn(sel, into) {
  for (let i = 0; i < sel.length; i++) {
    const c = sel[i];
    if (c === "\\") { i++; continue; }
    if (c === '"' || c === "'") { i = skipString(sel, i) - 1; continue; }
    if (c === "[") { while (i < sel.length && sel[i] !== "]") { if (sel[i] === '"' || sel[i] === "'") i = skipString(sel, i); else i++; } continue; }
    if (c === ".") { const [name, end] = readIdent(sel, i + 1); if (name) into.add(name); i = end - 1; }
  }
  return into;
}

// Whether a selector can match with only the used classes.
function alive(sel, used) {
  for (let i = 0; i < sel.length; i++) {
    const c = sel[i];
    if (c === "\\") { i++; continue; }
    if (c === '"' || c === "'") { i = skipString(sel, i) - 1; continue; }
    if (c === "[") { while (i < sel.length && sel[i] !== "]") { if (sel[i] === '"' || sel[i] === "'") i = skipString(sel, i); else i++; } continue; }
    if (c === ".") {
      const [name, end] = readIdent(sel, i + 1);
      if (name && !used(name)) return false;
      i = end - 1;
      continue;
    }
    if (c === ":") {
      let j = i + 1;
      if (sel[j] === ":") j++;
      const m = /^[\w-]+/.exec(sel.slice(j));
      if (!m) continue;
      j += m[0].length;
      if (sel[j] !== "(") { i = j - 1; continue; }
      const close = parenEnd(sel, j), inner = sel.slice(j + 1, close), fn = m[0].toLowerCase();
      if (fn !== "not" && /[.]/.test(inner) && !splitTop(inner).some((b) => alive(b, used))) return false;
      i = close;
    }
  }
  return true;
}

// Parse a block's content into items: [{gap, text}] where text is the rule or statement; then filter and rejoin.
function purgeBlock(s, used) {
  let out = "", i = 0;
  while (i < s.length) {
    let j = i;
    for (;;) {
      while (j < s.length && /\s/.test(s[j])) j++;
      if (s[j] !== "/" || s[j + 1] !== "*") break;
      const e = s.indexOf("*/", j + 2);
      j = e < 0 ? s.length : e + 2;
    }
    if (j >= s.length) { out += s.slice(i); break; }
    const gap = s.slice(i, j);
    const end = preludeEnd(s, j);
    if (end >= s.length) { out += s.slice(i); break; }
    if (s[end] === ";" || s[end] === "}") { out += gap + s.slice(j, end + 1); i = end + 1; continue; }
    const close = blockEnd(s, end), prelude = s.slice(j, end), body = s.slice(end + 1, close);
    i = close + 1;
    if (prelude[0] === "@") {
      const name = /^@([\w-]+)/.exec(prelude)?.[1].toLowerCase() || "";
      if (VERBATIM.has(name)) { out += gap + s.slice(j, close + 1); continue; }
      if (name === "scope") {
        const root = /^@scope\s*\(([^)]*)\)/i.exec(prelude);
        if (root && !splitTop(root[1]).some((b) => alive(b, used))) continue;
      }
      const inner = purgeBlock(body, used);
      if (!inner.trim()) continue;
      out += gap + prelude + "{" + inner + "}";
      continue;
    }
    const parts = splitTop(prelude), kept = parts.filter((p) => alive(p, used));
    if (!kept.length) continue;
    if (kept.length === parts.length) { out += gap + s.slice(j, close + 1); continue; }
    const sep = /,\s+/.test(prelude) ? ", " : ",";
    out += gap + kept.map((p) => p.trim()).join(sep) + (/\s$/.test(prelude) ? " " : "") + "{" + body + "}";
  }
  return out;
}

// Every class the stylesheet names.
export function stylesheetClasses(css) {
  const all = new Set();
  const walk = (s) => {
    let i = 0;
    while (i < s.length) {
      const end = preludeEnd(s, i);
      if (end >= s.length) break;
      if (s[end] !== "{") { i = end + 1; continue; }
      const close = blockEnd(s, end), prelude = s.slice(i, end).trim();
      if (prelude[0] === "@") {
        const name = /^@([\w-]+)/.exec(prelude)?.[1].toLowerCase() || "";
        if (!VERBATIM.has(name)) { classesIn(prelude.replace(/^@[\w-]+/, ""), all); walk(s.slice(end + 1, close)); }
      } else classesIn(prelude, all);
      i = close + 1;
    }
  };
  walk(css);
  return all;
}

// The candidate class names in content: every run of characters a class may hold, its colon-separated pieces, and
// each run of those pieces (so `{?item.count:pe-1:pe-4}` gives pe-1 and pe-4, and `md:hover:x` gives hover:x).
export function contentCandidates(text, into = new Set()) {
  for (const raw of text.split(/[\s"'`<>={};,\\|]+/)) {
    const token = raw.replace(/^[^\w@!-]+|[^\w)\]%-]+$/g, "");
    if (!token) continue;
    into.add(token);
    const parts = token.split(":");
    if (parts.length > 1 && parts.length < 8) {
      for (let a = 0; a < parts.length; a++) for (let b = a + 1; b <= parts.length; b++) into.add(parts.slice(a, b).join(":"));
    }
    if (token.startsWith("!")) into.add(token.slice(1));
    const ownTrim = token.replace(/^[^\w@-]+/, "").replace(/[^\w)\]%-]+$/, "");
    if (ownTrim) into.add(ownTrim);
    for (const p of token.split(/[()]/)) if (p) into.add(p);
  }
  return into;
}

// Class names a template fills in (`fg-{tone}-12` in a contract, `fg-${tone}-11` in a script): each becomes a pattern,
// the placeholder matching any run, so every class the template could make is kept. A pattern needs a letter and a
// dash of its own on one side of the placeholder (`h-*`, `*-12` alone is too loose to mean anything).
export function contentPatterns(text, into = new Set()) {
  for (const m of text.matchAll(/[\w:.@\/-]*(?:(?:\$\{[^{}]{1,60}\}|\{[^{}\s"'`<>]{1,40}\})[\w:.@\/-]*)+/g)) {
    const pattern = m[0].replace(/\$?\{[^{}]*\}/g, "*");
    if (!/[a-z]{1,}[\w:.@]*-\*|\*-[\w:.@-]*[a-z]/i.test(pattern) || /^\*?-?\*?$/.test(pattern)) continue;
    if (!/^[a-z@*]/i.test(pattern)) continue;
    into.add(pattern);
  }
  return into;
}

const real = (p) => { try { return realpathSync(p); } catch { return p; } };
const EXT = new Set([".html", ".htm", ".js", ".mjs", ".cjs", ".jsx", ".ts", ".tsx", ".vue", ".svelte", ".astro", ".md", ".json", ".php", ".erb", ".twig", ".liquid", ".njk"]);
export function files(path, out = [], walked = false) {
  if (statSync(path).isDirectory()) {
    for (const name of readdirSync(path)) if (name !== "node_modules" && !name.startsWith(".")) files(join(path, name), out, true);
  } else if ((!walked || EXT.has(extname(path).toLowerCase())) && real(path) !== real(fileURLToPath(import.meta.url))) out.push(path);
  return out;
}

// Split a declaration block at top-level semicolons, each piece keeping its own semicolon.
function declarations(body) {
  const out = [];
  let depth = 0, start = 0;
  for (let i = 0; i < body.length; i++) {
    const c = body[i];
    if (c === "\\") { i++; continue; }
    if (c === '"' || c === "'") { i = skipString(body, i) - 1; continue; }
    if (c === "(" || c === "[") depth++;
    else if (c === ")" || c === "]") depth--;
    else if (c === ";" && depth === 0) { out.push(body.slice(start, i + 1)); start = i + 1; }
  }
  if (start < body.length) out.push(body.slice(start));
  return out;
}

const varRefs = (text) => [...text.matchAll(/var\(\s*(--[\w-]+)/g)].map((m) => m[1]);
const customName = (decl) => /^\s*(--[\w-]+)\s*:/.exec(decl)?.[1] || null;

// Visit every style rule, @keyframes and other verbatim block in a stylesheet; `rule(prelude, body)` returns the new
// body (or null to drop the rule), `verbatim(text)` sees a block kept as it is. Returns the stylesheet rebuilt.
function eachRule(s, rule, verbatim) {
  let out = "", i = 0;
  while (i < s.length) {
    const end = preludeEnd(s, i);
    if (end >= s.length) { out += s.slice(i); break; }
    if (s[end] !== "{") { out += s.slice(i, end + 1); i = end + 1; continue; }
    const close = blockEnd(s, end), prelude = s.slice(i, end), body = s.slice(end + 1, close), at = prelude.trim();
    i = close + 1;
    if (at[0] === "@") {
      const name = /^@([\w-]+)/.exec(at)?.[1].toLowerCase() || "";
      if (VERBATIM.has(name)) { verbatim(prelude + "{" + body + "}"); out += prelude + "{" + body + "}"; continue; }
      const inner = eachRule(body, rule, verbatim);
      if (inner.trim() || !body.trim()) out += prelude + "{" + inner + "}";
      continue;
    }
    const next = rule(prelude, body);
    if (next !== null) out += prelude + "{" + next + "}";
  }
  return out;
}

// Drop every custom property no kept rule reads: the seeds are what the rules' own values read (var() outside a custom
// property), what the content names (`--x` in markup, a script or the reader's own CSS) and `keep`; a custom property
// that is read keeps every custom property its value reads, through any number of steps.
export function pruneTokens(css, named = new Set(), keep = []) {
  const graph = new Map(), seeds = new Set();
  const add = (name, refs) => { if (!graph.has(name)) graph.set(name, new Set()); for (const r of refs) graph.get(name).add(r); };
  eachRule(css, (prelude, body) => {
    for (const d of declarations(body)) { const n = customName(d); if (n) add(n, varRefs(d.slice(d.indexOf(":") + 1))); else for (const r of varRefs(d)) seeds.add(r); }
    return body;
  }, (text) => { for (const r of varRefs(text)) seeds.add(r); });
  const patterns = keep.map(toPattern);
  for (const name of graph.keys()) if (named.has(name) || patterns.some((p) => p.test(name))) seeds.add(name);
  const used = new Set(), todo = [...seeds];
  while (todo.length) { const n = todo.pop(); if (used.has(n)) continue; used.add(n); for (const r of graph.get(n) || []) todo.push(r); }
  return eachRule(css, (prelude, body) => {
    const parts = declarations(body);
    const kept = parts.filter((d) => { const n = customName(d); return !n || used.has(n); });
    if (kept.length === parts.length) return body;
    if (!kept.some((d) => d.trim() && d.trim() !== ";")) return null;
    return kept.join("");
  }, () => {});
}

// The custom property names content mentions, as names and as patterns (`--neutral-${step}`).
export function contentTokens(text, names = new Set(), patterns = new Set()) {
  for (const m of text.matchAll(/--[\w-]*(?:(?:\$\{[^{}]{1,60}\}|\{[^{}\s"'`<>]{1,40}\})[\w-]*)*/g)) {
    if (/[{}]/.test(m[0])) { const p = m[0].replace(/\$?\{[^{}]*\}/g, "*"); if (/^--[a-z][\w-]*\*/i.test(p)) patterns.add(p); }
    else if (m[0].length > 2) names.add(m[0].replace(/-+$/, (t) => (m[0].length - t.length > 2 ? "" : t)));
  }
  return { names, patterns };
}

const toPattern = (k) => new RegExp("^" + k.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*") + "$");

export function purge(css, candidates, keep = [], tokens = null) {
  const patterns = keep.map(toPattern);
  const used = (name) => candidates.has(name) || patterns.some((p) => p.test(name));
  const rules = purgeBlock(css, used);
  return tokens ? pruneTokens(rules, tokens.names, [...keep, ...tokens.patterns]) : rules;
}

// What the command does with the content it read: its classes, the patterns its templates make (after `keep`) and,
// with `tokens`, the custom properties it names, then the purge. The build plugins (plugins.mjs) call it too, so a
// plugin's output is the command's.
export function purgeContent(css, texts, keep = [], tokens = false) {
  const candidates = new Set(), patterns = new Set(keep), names = new Set(), tokenPatterns = new Set();
  for (const text of texts) { contentCandidates(text, candidates); contentPatterns(text, patterns); if (tokens) contentTokens(text, names, tokenPatterns); }
  return { css: purge(css, candidates, [...patterns], tokens ? { names, patterns: [...tokenPatterns] } : null), patterns: patterns.size };
}

function selfTest() {
  const corePkg = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "core");
  const dist = join(corePkg, "dist");
  let failed = 0;
  if (!existsSync(join(corePkg, "generated", "classes.manifest.json"))) { console.log("purge self-test: runs only in the Nowind repository (packages/tools/src/purge.mjs)"); process.exit(0); }
  const ok = (cond, what) => { console.log(`${cond ? "PASS" : "FAIL"}  ${what}`); if (!cond) failed++; };
  const manifest = JSON.parse(readFileSync(join(corePkg, "generated", "classes.manifest.json"), "utf8"));
  const names = (Array.isArray(manifest) ? manifest : manifest.classes || Object.values(manifest)).map((c) => c.class || c.name).filter(Boolean);
  const core = readFileSync(join(dist, "nowind.min.css"), "utf8");
  const sheetSet = stylesheetClasses(readFileSync(join(dist, "nowind.all.min.css"), "utf8"));
  const missing = names.filter((n) => !sheetSet.has(n));
  ok(names.length > 0 && !missing.length, `every class in the classes manifest is read from the stylesheet (${names.length}; missing ${missing.slice(0, 3).join(", ") || "none"})`);
  for (const f of readdirSync(dist).filter((f) => f.endsWith(".css"))) {
    const css = readFileSync(join(dist, f), "utf8");
    ok(purgeBlock(css, () => true) === css, `${f}: kept whole when every class is used`);
  }
  const page = '<div class="flex md:grid gap-4 hover:fg-accent-1-11 p-0.5 start-(--x)"><button class="h-8 px-4 rounded-sm">';
  const once = purge(core, contentCandidates(page)), twice = purge(once, contentCandidates(page));
  ok(once === twice, "purging twice changes nothing");
  const kept = stylesheetClasses(once);
  for (const c of ["flex", "md:grid", "gap-4", "hover:fg-accent-1-11", "p-0.5", "start-(--x)", "h-8", "px-4", "rounded-sm"]) ok(kept.has(c), `a page's class is kept: ${c}`);
  for (const c of ["block", "p-4", "hover:fg-accent-1-12", "lg:grid"]) ok(!kept.has(c), `an unused class is dropped: ${c}`);
  ok(once.startsWith("@layer nowind.reset,nowind.defaults,nowind.styles,nowind.recipes,nowind.utilities;"), "the layer order statement stays first");
  ok(/--accent-1-9:/.test(once), "the theme's tokens stay");
  ok(once.length < core.length / 3, `the page's stylesheet is a fraction of the core (${once.length} of ${core.length} bytes)`);
  ok([...contentCandidates("{?item.count:pe-1:pe-4}")].includes("pe-4"), "a class inside a template's choice is found");
  const tpl = [...contentPatterns('class="text-base fg-{tone}-12" `fg-${t}-11 h-${h}` {?item.icon:ps-0:ps-4} {size} `bg-${TONES[tone] || "accent-1"}-${step}`')];
  ok(tpl.includes("fg-*-12") && tpl.includes("fg-*-11") && tpl.includes("h-*") && tpl.includes("bg-*-*") && tpl.length === 4, `a template's class is a pattern (${tpl.join(" ")})`);
  ok(stylesheetClasses(purge(core, new Set(), tpl)).has("fg-info-12"), "a pattern keeps every class it could make");
  ok(purge(core, new Set(), ["material-*", "relief-*"]).includes("@scope (.material-glass)"), "--keep keeps a pattern, and an @scope by its root");
  ok(!purge(core, new Set()).includes("@scope (.material-glass)"), "an @scope whose root is unused is dropped");
  const commented = "/* a */ @media (width>1px){.flex{display:flex}.grid{display:grid}} /* .grid */ .block{display:block}";
  ok(purge(commented, new Set(["flex"])) === "/* a */ @media (width>1px){.flex{display:flex}}", "a comment before a rule is kept as a gap, not read as its selector");
  const tokenCss = "@layer a;:root{--a:1;--b:var(--a);--c:2;--d:var(--c)}.x{color:var(--b)}@keyframes k{to{opacity:var(--e)}}:root{--e:3;--f:4}";
  ok(pruneTokens(tokenCss) === "@layer a;:root{--a:1;--b:var(--a);}.x{color:var(--b)}@keyframes k{to{opacity:var(--e)}}:root{--e:3;}", "--tokens drops what no rule reads and keeps what a kept token reads");
  ok(pruneTokens(tokenCss, new Set(["--f"])).endsWith("--f:4}") && pruneTokens(tokenCss, new Set(), ["--c*"]).includes("--c:2"), "--tokens keeps a token the content names, and one --keep matches");
  const all = readFileSync(join(dist, "nowind.all.min.css"), "utf8"), allNames = new Set(all.match(/--[\w-]+/g));
  ok(pruneTokens(all, allNames) === all, "--tokens keeps nowind.all.min.css whole when every token is named");
  const slim = purge(core, contentCandidates(page), [], contentTokens(page));
  ok(slim.length < once.length * 0.8 && /--accent-1-11:/.test(slim) && /--spacing:/.test(slim) && !/--warning-a7:/.test(slim), `--tokens keeps the tokens a page's rules read and drops the rest (${once.length} → ${slim.length} bytes)`);
  console.log(failed ? `purge self-test: ${failed} failed` : "purge self-test: every check passed");
  process.exit(failed ? 1 : 0);
}

const isMain = process.argv[1] && real(fileURLToPath(import.meta.url)) === real(process.argv[1]);
if (isMain) {
  const args = process.argv.slice(2);
  if (args.includes("--self-test")) selfTest();
  else {
    const opt = (name) => { const i = args.indexOf(name); if (i < 0) return null; const v = args[i + 1]; args.splice(i, 2); return v; };
    const tokensAt = args.indexOf("--tokens"), tokens = tokensAt >= 0;
    if (tokensAt >= 0) args.splice(tokensAt, 1);
    const outFile = opt("--out"), keep = (opt("--keep") || "").split(",").map((s) => s.trim()).filter(Boolean);
    // A stylesheet or content folder may be named as a package path (nowind-ui/core.css, @nowind-ui/a2ui), resolved from
    // the working folder as an import would be, so no command needs a node_modules/ path.
    // The stylesheet is the file the path imports; content named as a whole package (nowind-ui, @nowind-ui/a2ui) is its
    // folder, since its entry file alone holds few of the classes its files use.
    const resolve = (p, content) => {
      if (existsSync(p)) return p;
      const req = createRequire(join(process.cwd(), "noop.js"));
      const folder = () => { try { return dirname(req.resolve(`${p}/package.json`)); } catch { return null; } };
      const file = () => { try { return req.resolve(p); } catch { return null; } };
      const bare = /^(@[^/]+\/)?[^/@.][^/]*$/.test(p);
      return (content && bare ? folder() || file() : file() || folder()) || p;
    };
    const [cssFile, ...content] = args.map((p, i) => resolve(p, i > 0));
    if (!cssFile || !content.length) {
      console.error("usage: node nowind.purge.mjs <css> <content files or folders…> [--keep 'tier-*'] [--tokens] [--out file]");
      process.exit(2);
    }
    const missing = [cssFile, ...content].filter((p) => !existsSync(p));
    if (missing.length) { console.error(`purge: no such file or folder: ${missing.join(", ")}`); process.exit(2); }
    const found = content.map((c) => files(c)), empty = content.filter((c, i) => !found[i].length);
    const css = readFileSync(cssFile, "utf8"), texts = found.flat().map((f) => readFileSync(f, "utf8")), n = texts.length;
    if (!n) { console.error(`purge: no content file read from ${content.join(", ")}; nothing written. Name the files or folders your classes are in (folders are searched for ${[...EXT].join(" ")}; a file named directly is always read)`); process.exit(2); }
    if (empty.length) console.error(`purge: no content file in ${empty.join(", ")}; classes used only there are dropped`);
    const { css: result, patterns } = purgeContent(css, texts, keep, tokens);
    if (outFile) { mkdirSync(dirname(outFile), { recursive: true }); writeFileSync(outFile, result); } else process.stdout.write(result);
    const gz = (s) => gzipSync(s).length;
    const bytes = (s) => Buffer.byteLength(s);
    console.error(`purge: ${n} file(s), ${patterns} pattern(s); ${bytes(css)} → ${bytes(result)} bytes, ${gz(css)} → ${gz(result)} gzipped`);
  }
}
