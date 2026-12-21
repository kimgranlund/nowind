// The purge on text, with no imports and no Node: a browser, a worker or a build tool runs it on a stylesheet and content
// it holds. The command and the folder walk are in purge.mjs, which exports everything here too and says what is kept.
//
//   import { purgeContent } from "nowind-ui/purge/browser";
//   const { css } = purgeContent(stylesheet, [html, script], ["tier-*"], true);  // keep, and tokens dropped too
//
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
