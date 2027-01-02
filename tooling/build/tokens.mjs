#!/usr/bin/env node
// Writes packages/core/generated/nowind.tokens.json: Nowind's token interface (every input and public token in
// packages/core/src/theme/tokens.lock.json that isn't deprecated) as W3C Design Tokens (DTCG 2025.10), with resolved values, for
// Figma's variables, Tokens Studio and Style Dictionary. tooling/build/runtime.mjs copies it to dist/nowind.tokens.json.
//
// Values are resolved at the default base: a 16px root, --fluid 0, the product tier, no scope. A small evaluator
// reads the theme CSS (packages/core/src/theme.css and what it imports), keeps the :root declarations, substitutes var() (with its
// fallback), picks a light-dark() branch, evaluates calc(), min(), max() and clamp() in px (rem and em at 16px), and mixes
// the palettes: color-mix(in oklab), oklch(from …) and oklab(from …).
// The element defaults' tokens, which no CSS declares, resolve their fallback from packages/core/generated/nowind.defaults.manifest.json.
// A token that reads a library colour (--colors-{family}-...) takes the family's own DTCG colour from packages/core/generated/theme/colors-raw/*.dtcg.json;
// any other colour is converted to sRGB in the same shape. Every token resolves in light and dark; one whose value
// differs carries its dark value in $extensions["dev.nowind"].modes.dark. Anything left unresolved stops the script.
// It also writes packages/core/generated/tokens.registry.json (buildRegistry): one record per token for agents, with its
// derivation, whether it scales, when not to use it and what instead, and the theme's switches.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const read = (p) => readFileSync(join(root, p), "utf8");
const json = (p) => JSON.parse(read(p));
const ROOT_PX = 16;
// The base: --fluid 0 takes the viewport out of every text size, so --vw (its unit) is irrelevant and set to 0px.
const BASE = { "--fluid": "0", "--vw": "0px" };

// The theme CSS, its imports inlined in order, comments dropped.
function load(file) {
  const css = readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  return css.replace(/@import\s+"([^"]+)"(?:\s+layer\([\w.]+\))?\s*;/g, (_, p) => load(join(dirname(file), p)));
}

// The end of a balanced run starting at i (a block or an argument list), skipping strings.
function scan(s, i, stop) {
  let depth = 0;
  for (; i < s.length; i++) {
    const c = s[i];
    if (c === '"' || c === "'") { i = s.indexOf(c, i + 1); if (i < 0) return s.length; continue; }
    if (depth === 0 && stop.includes(c)) return i;
    if (c === "(" || c === "[" || c === "{") depth++;
    else if (c === ")" || c === "]" || c === "}") { if (depth === 0) return i; depth--; }
  }
  return s.length;
}

// Every custom property declared on :root (in source order, so the last wins), descending into @supports and @media.
// An @supports not block is the fallback for a browser without a feature, so its values aren't the tokens'.
function declarations(css, into = new Map(), selector = ":root") {
  let i = 0;
  while (i < css.length) {
    const end = scan(css, i, "{;");
    const prelude = css.slice(i, end).trim();
    if (end >= css.length || css[end] === ";") { i = end + 1; continue; }
    const close = scan(css, end + 1, "");
    const body = css.slice(end + 1, close);
    if (/^@supports\s+not\b/.test(prelude)) { i = close + 1; continue; }
    if (/^@(supports|media|layer)\b/.test(prelude)) declarations(body, into, selector);
    else if (selector === ":scope" && prelude === '@scope ([data-spacing="linked"])') declarations(body, into, selector);
    else if (!prelude.startsWith("@") && prelude.split(",").map((x) => x.trim()).includes(selector)) {
      let j = 0;
      while (j < body.length) {
        const k = scan(body, j, ";");
        const decl = body.slice(j, k);
        const colon = decl.indexOf(":");
        const name = decl.slice(0, colon).trim();
        if (colon > 0 && name.startsWith("--")) into.set(name, decl.slice(colon + 1).trim());
        j = k + 1;
      }
    }
    i = close + 1;
  }
  return into;
}

// A CSS value as a tree: ws, str, num {v, u}, hash, ident, delim, fn {name, args}, and color {value} once resolved.
function parse(s) {
  const out = [];
  let i = 0;
  while (i < s.length) {
    const rest = s.slice(i);
    let m;
    if ((m = /^\s+/.exec(rest))) { out.push({ t: "ws" }); i += m[0].length; continue; }
    if (rest[0] === '"' || rest[0] === "'") { const e = s.indexOf(rest[0], i + 1); out.push({ t: "str", v: s.slice(i + 1, e) }); i = e + 1; continue; }
    if ((m = /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?(%|[a-zA-Z]+)?/.exec(rest)) && !/^[+-]?\.?[a-zA-Z]/.test(rest)) {
      out.push({ t: "num", v: Number(m[1] + (m[2] || "")) * (rest[0] === "-" ? -1 : 1), u: (m[3] || "").toLowerCase() }); i += m[0].length; continue;
    }
    if ((m = /^#[0-9a-fA-F]+/.exec(rest))) { out.push({ t: "hash", v: m[0] }); i += m[0].length; continue; }
    if ((m = /^-{0,2}[a-zA-Z_][\w-]*/.exec(rest)) || rest[0] === "(") {
      const name = m ? m[0] : "";
      const at = i + name.length;
      if (s[at] === "(") {
        const close = scan(s, at + 1, "");
        out.push({ t: "fn", name: name.toLowerCase(), args: parse(s.slice(at + 1, close)) }); i = close + 1; continue;
      }
      out.push({ t: "ident", v: name }); i = at; continue;
    }
    out.push({ t: "delim", v: rest[0] }); i += 1;
  }
  return out;
}

const round = (n, d = 4) => { const r = Number(n.toFixed(d)); return Object.is(r, -0) ? 0 : r; };
const serialize = (nodes) => nodes.map((n) => {
  if (n.t === "ws") return " ";
  if (n.t === "str") return JSON.stringify(n.v);
  if (n.t === "num") return `${round(n.v)}${n.u}`;
  if (n.t === "fn") return `${n.name}(${serialize(n.args)})`;
  if (n.t === "color") return n.value.hex;
  return n.v;
}).join("").trim();
const split = (nodes) => nodes.reduce((parts, n) => (n.t === "delim" && n.v === "," ? parts.push([]) : parts[parts.length - 1].push(n), parts), [[]]);
const trim = (nodes) => nodes.filter((n) => n.t !== "ws");

// The colour library: a --colors-{family}-... name, in a mode, as the family's own DTCG colour.
const library = new Map();
function libraryColor(name, mode) {
  let m, path;
  if ((m = /^--colors-([a-z]+)-(\d+)$/.exec(name))) path = [m[1], mode, m[2]];
  else if ((m = /^--colors-([a-z]+)-a(\d+)$/.exec(name))) path = [m[1], "alpha", mode, `a${m[2]}`];
  else return null;
  const file = `packages/core/generated/theme/colors-raw/${m[1]}.dtcg.json`;
  if (!library.has(file)) library.set(file, existsSync(join(root, file)) ? json(file) : null);
  const lib = library.get(file);
  const leaf = lib && path.reduce((o, k) => o?.[k], lib.colors);
  return leaf?.$value ? { t: "color", value: leaf.$value } : null;
}

// var() and light-dark() substituted, in one mode.
function expand(nodes, decls, mode, stack) {
  const out = [];
  for (const n of nodes) {
    if (n.t !== "fn") { out.push(n); continue; }
    if (n.name === "var") {
      const [ref, ...fallback] = split(n.args);
      const name = serialize(ref);
      const lib = libraryColor(name, mode);
      if (lib) { out.push(lib); continue; }
      if (stack.includes(name)) throw new Error(`${stack[0]}: var(${name}) is circular`);
      if (decls.has(name)) out.push(...expand(parse(decls.get(name)), decls, mode, [...stack, name]));
      else if (fallback.length) out.push(...expand(fallback.flatMap((f, i) => (i ? [{ t: "delim", v: "," }, ...f] : f)), decls, mode, stack));
      else throw new Error(`${stack[0]}: var(${name}) is declared on no :root and has no fallback`);
      continue;
    }
    if (n.name === "light-dark") { const [light, dark] = split(n.args); out.push(...expand(mode === "dark" ? dark : light, decls, mode, stack)); continue; }
    out.push({ ...n, args: expand(n.args, decls, mode, stack) });
  }
  return out;
}

// Math: a quantity is {v, u}, u one of "" (a number), px, ms, deg, % or ch. rem and em are px at the root size.
const UNIT = { px: ["px", 1], rem: ["px", ROOT_PX], em: ["px", ROOT_PX], ms: ["ms", 1], s: ["ms", 1000], deg: ["deg", 1], "%": ["%", 1], ch: ["ch", 1], "": ["", 1] };
function quantity(n, who) {
  if (n.t === "num") {
    const unit = UNIT[n.u];
    if (!unit) throw new Error(`${who}: can't resolve the unit ${n.u}`);
    return { v: n.v * unit[1], u: unit[0] };
  }
  if (n.t === "fn" && MATH.has(n.name)) return math(n, who);
  throw new Error(`${who}: can't evaluate ${serialize([n])} in a calculation`);
}
const same = (a, b, op, who) => {
  if (a.u === b.u) return a.u;
  if (a.v === 0 && a.u === "") return b.u;
  if (b.v === 0 && b.u === "") return a.u;
  throw new Error(`${who}: can't ${op} ${a.u || "a number"} and ${b.u || "a number"}`);
};
function sum(nodes, who) {
  const items = trim(nodes);
  let i = 0;
  const factor = () => {
    const n = items[i++];
    if (!n) throw new Error(`${who}: a calculation ends early`);
    return quantity(n, who);
  };
  const product = () => {
    let a = factor();
    while (items[i]?.t === "delim" && "*/".includes(items[i].v)) {
      const op = items[i++].v, b = factor();
      if (op === "*") { if (a.u && b.u) throw new Error(`${who}: can't multiply two lengths`); a = { v: a.v * b.v, u: a.u || b.u }; }
      else if (b.u === a.u) a = { v: a.v / b.v, u: "" };
      else if (!b.u) a = { v: a.v / b.v, u: a.u };
      else throw new Error(`${who}: can't divide ${a.u || "a number"} by ${b.u}`);
    }
    return a;
  };
  let a = product();
  while (items[i]?.t === "delim" && "+-".includes(items[i].v)) {
    const op = items[i++].v, b = product();
    a = { v: op === "+" ? a.v + b.v : a.v - b.v, u: same(a, b, op === "+" ? "add" : "subtract", who) };
  }
  if (i < items.length) throw new Error(`${who}: can't read ${serialize(items.slice(i))} in a calculation`);
  return a;
}
const MATH = new Set(["calc", "", "min", "max", "clamp"]);
function math(n, who) {
  if (n.name === "calc" || n.name === "") return sum(n.args, who);
  const xs = split(n.args).map((a) => sum(a, who));
  const u = xs.reduce((u, x) => same({ v: 1, u }, x, "compare", who), xs[0].u);
  const vs = xs.map((x) => x.v);
  if (n.name === "min") return { v: Math.min(...vs), u };
  if (n.name === "max") return { v: Math.max(...vs), u };
  return { v: Math.max(vs[0], Math.min(vs[1], vs[2])), u };
}

// Colours: sRGB components, alpha and hex, in the shape the library's DTCG files use.
const hex = (c) => "#" + c.map((x) => Math.round(Math.min(1, Math.max(0, x)) * 255).toString(16).padStart(2, "0")).join("");
const srgb = (c, alpha = 1) => ({ colorSpace: "srgb", components: c.map((x) => round(Math.min(1, Math.max(0, x)))), alpha: round(alpha), hex: hex(c) });
function oklch(L, C, H) {
  const h = (H * Math.PI) / 180, a = C * Math.cos(h), b = C * Math.sin(h);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const lin = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
  return lin.map((x) => (x <= 0.0031308 ? 12.92 * x : 1.055 * Math.max(x, 0) ** (1 / 2.4) - 0.055));
}
function color(n, who) {
  if (n.t === "color") return n.value;
  if (n.t === "ident" && n.v === "transparent") return srgb([0, 0, 0], 0);
  if (n.t === "ident" && n.v === "white") return srgb([1, 1, 1]);
  if (n.t === "ident" && n.v === "black") return srgb([0, 0, 0]);
  if (n.t === "hash") {
    let h = n.v.slice(1);
    if (h.length <= 4) h = [...h].map((x) => x + x).join("");
    const c = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
    return srgb(c, h.length === 8 ? parseInt(h.slice(6), 16) / 255 : 1);
  }
  if (n.t === "fn" && ["rgb", "rgba", "oklch", "color"].includes(n.name)) {
    const parts = trim(n.args).filter((x) => !(x.t === "delim" && x.v === ","));
    const slash = parts.findIndex((x) => x.t === "delim" && x.v === "/");
    const chans = (slash < 0 ? parts : parts.slice(0, slash)).map((x) => x.t === "num" ? x : null);
    const alphaNode = slash < 0 ? (n.name === "rgba" ? parts[3] : null) : parts[slash + 1];
    const alpha = alphaNode ? (alphaNode.u === "%" ? alphaNode.v / 100 : alphaNode.v) : 1;
    if (n.name === "color" && parts[0]?.t === "ident" && parts[0].v === "srgb") return srgb(chans.slice(1).map((x) => x.v), alpha);
    if (n.name === "oklch" && chans.length >= 3) return srgb(oklch(chans[0].u === "%" ? chans[0].v / 100 : chans[0].v, chans[1].v, chans[2].v), alpha);
    if (n.name.startsWith("rgb") && chans.length >= 3) return srgb(chans.slice(0, 3).map((x) => (x.u === "%" ? x.v / 100 : x.v / 255)), alpha);
  }
  return null;
}
const isColor = (n) => n && (n.t === "color" || n.t === "hash" || (n.t === "ident" && ["transparent", "white", "black"].includes(n.v)) || (n.t === "fn" && ["rgb", "rgba", "oklch", "color"].includes(n.name)));

const linear = (x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
function oklab([r, g, b]) {
  [r, g, b] = [r, g, b].map(linear);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
const polar = ([L, a, b]) => [L, Math.hypot(a, b), ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360];
// A colour the theme writes as a function of others, resolved: one argument that may itself be such a function.
const colorOf = (nodes, who) => {
  const [n, ...more] = trim(compute(nodes, who)), c = n && !more.length && color(n, who);
  if (!c) throw new Error(`${who}: can't read the colour ${serialize(nodes)}`);
  return c;
};
// color-mix(in oklab, a N%, b), weighted by alpha as CSS does: the one form tooling/build/palettes.mjs writes.
function mixed(n, who) {
  const [space, first, second] = split(n.args), a = trim(first), share = a.at(-1);
  if (serialize(space) !== "in oklab" || share?.u !== "%") throw new Error(`${who}: can't read ${serialize([n])}: only color-mix(in oklab, <colour> N%, <colour>)`);
  const x = colorOf(a.slice(0, -1), who), y = colorOf(second, who), p = share.v / 100, alpha = x.alpha * p + y.alpha * (1 - p);
  const lx = oklab(x.components), ly = oklab(y.components);
  return srgb(alpha ? oklch(...polar(lx.map((c, i) => (c * x.alpha * p + ly[i] * y.alpha * (1 - p)) / alpha))) : [0, 0, 0], alpha);
}
// oklch(from <colour> l c h / alpha) or oklab(from <colour> l a b / alpha), each channel a number, a name or a calculation over the names.
function relative(n, who) {
  const [, from, ...rest] = trim(n.args), c = colorOf([from], who), lab = oklab(c.components), [l, ch, h] = polar(lab), rect = n.name === "oklab";
  const names = rect ? { l, a: lab[1], b: lab[2], alpha: c.alpha } : { l, c: ch, h, alpha: c.alpha };
  const fill = (nodes) => nodes.map((x) => (x.t === "ident" && x.v in names ? { t: "num", v: names[x.v], u: "" } : x.t === "fn" ? { ...x, args: fill(x.args) } : x));
  const filled = fill(rest).filter((x) => !(x.t === "delim" && x.v === "/")).map((x) => quantity(x, who).v);
  if (filled.length < 3) throw new Error(`${who}: can't read ${serialize([n])}`);
  return srgb(oklch(...(rect ? polar(filled.slice(0, 3)) : filled)), filled[3] ?? c.alpha);
}

// Math functions evaluated into numbers, anywhere in a value.
const compute = (nodes, who) => nodes.map((n) => (n.t === "fn" && n.name === "color-mix" ? { t: "color", value: mixed(n, who) }
  : n.t === "fn" && ["oklch", "oklab"].includes(n.name) && trim(n.args)[0]?.v === "from" ? { t: "color", value: relative(n, who) }
  : n.t === "fn" && MATH.has(n.name) ? { t: "num", ...math(n, who) } : n.t === "fn" ? { ...n, args: compute(n.args, who) } : n));

const px = (q, who) => {
  if (q.u === "px" || (q.u === "" && q.v === 0)) return { value: round(q.v), unit: "px" };
  throw new Error(`${who}: ${round(q.v)}${q.u} isn't a length in px`);
};

// One token's DTCG type and value, in one mode, or a reason it is only a CSS string.
function typed(name, decls, mode) {
  const raw = decls.get(name);
  const who = name;
  const nodes = expand(parse(raw), decls, mode, [name]);
  const items = trim(nodes);
  const one = items.length === 1 ? items[0] : null;
  // Letter spacing in em is relative to the text it sets: a type role's is resolved at the role's size, a bare tracking step stays em.
  if (/--letter-spacing$/.test(name) && one?.t === "num" && one.u === "em") {
    const size = typed(name.replace(/--letter-spacing$/, ""), decls, mode);
    return { type: "dimension", value: { value: round(one.v * size.value.value), unit: "px" } };
  }
  if (one?.t === "num" && one.u === "em") return { type: "string", value: serialize(nodes), note: "A length in em, relative to the font size of the text it sets, so it stays a CSS value." };
  if (one?.t === "num" && one.u === "ch") return { type: "string", value: serialize(nodes), note: "A length in ch, the width of the font's 0, so it stays a CSS value." };
  const values = compute(nodes, who);
  const vitems = trim(values);
  const v = vitems.length === 1 ? vitems[0] : null;
  if (/shadow/.test(name)) {
    const layers = split(values).map((layer) => {
      const parts = trim(layer);
      const inset = parts.some((p) => p.t === "ident" && p.v === "inset");
      const c = parts.find(isColor);
      const lengths = parts.filter((p) => p.t === "num").map((p) => px(quantity(p, who), who));
      if (!c || lengths.length < 2) throw new Error(`${who}: can't read the shadow layer ${serialize(layer)}`);
      return { color: color(c, who), offsetX: lengths[0], offsetY: lengths[1], blur: lengths[2] || { value: 0, unit: "px" }, spread: lengths[3] || { value: 0, unit: "px" }, inset };
    });
    return { type: "shadow", value: layers };
  }
  if (/font-family$|^--font-(body|heading|display|mono|control|field)$|^--field-font$/.test(name)) {
    return { type: "fontFamily", value: split(values).map((f) => { const p = trim(f); return p.length === 1 && p[0].t === "str" ? p[0].v : serialize(p); }) };
  }
  if (v && isColor(v)) {
    const c = color(v, who);
    if (!c) throw new Error(`${who}: can't convert the colour ${serialize([v])}`);
    return { type: "color", value: c };
  }
  if (v?.t === "fn" && v.name === "cubic-bezier") return { type: "cubicBezier", value: split(v.args).map((a) => round(sum(a, who).v)) };
  if (v?.t === "fn" && v.name === "linear") return { type: "string", value: serialize(values), note: "A spring as a CSS linear() easing, which DTCG's cubicBezier can't express, so it stays a CSS value." };
  if (v?.t === "num") {
    const q = quantity(v, who);
    if (/^--font-weight-|weight$/.test(name) && q.u === "") return { type: "fontWeight", value: round(q.v) };
    if (q.u === "ms") return { type: "duration", value: { value: round(q.v), unit: "ms" } };
    if (q.u === "px") return { type: "dimension", value: { value: round(q.v), unit: "px" } };
    if (q.u === "") return { type: "number", value: round(q.v) };
  }
  if (v?.t === "fn" && v.name === "superellipse") return { type: "string", value: serialize(values), note: "A CSS corner-shape, which DTCG has no type for, so it stays a CSS value." };
  if (v?.t === "num" && v.u === "%") return { type: "string", value: serialize(values), note: "A percentage of the containing block, so it stays a CSS value." };
  if (vitems.length && vitems.every((x) => x.t === "ident")) return { type: "string", value: serialize(values), note: `CSS keyword${vitems.length > 1 ? "s" : ""}, which DTCG has no type for, so ${vitems.length > 1 ? "they stay" : "it stays"} a CSS value.` };
  if (vitems.length > 1 && vitems.every((x) => x.t === "num")) return { type: "string", value: serialize(values), note: "A shorthand of several lengths (block, then inline), resolved in px, which one DTCG dimension can't hold, so it stays a CSS value." };
  throw new Error(`${who}: can't resolve ${raw} (got ${serialize(values)})`);
}

// Descriptions: the manifest entry naming the token, its type role, its colour role or its palette step.
function describer() {
  const exact = new Map(), patterns = [];
  const files = ["packages/core/src/theme/theme.colors.manifest.json", "packages/core/src/theme/theme.geometry.manifest.json", "packages/core/src/theme/theme.type-roles.manifest.json",
    "packages/core/generated/theme/theme.typography.manifest.json", "packages/core/generated/theme/theme.space.manifest.json", "packages/core/generated/theme/theme.shadows.manifest.json",
    "packages/core/generated/theme/theme.motion.manifest.json", "packages/core/generated/nowind.defaults.manifest.json"];
  const colors = json("packages/core/src/theme/theme.colors.manifest.json");
  const palettes = Object.keys(colors.palettes), statuses = ["danger", "warning", "success", "info"];
  const regex = (p) => new RegExp("^" + p.replace(/-N(?=-|$)/g, "-\\d+").replace(/\{(\d+\.\.\d+)\}/g, "\\d+").replace(/\{palette\}/g, `(${palettes.join("|")})`)
    .replace(/\{status\}/g, `(${statuses.join("|")})`).replace(/\{([^}]*,[^}]*)\}/g, (_, x) => `(${x.split(",").join("|")})`).replace(/\{[^}]*\}/g, "[a-z0-9-]+") + "$");
  const add = (token, use) => {
    if (typeof token !== "string" || typeof use !== "string" || !token.startsWith("--")) return;
    if (/[{}]|-N(-|$)/.test(token)) patterns.push([regex(token), use]);
    else if (!exact.has(token)) exact.set(token, use);
  };
  const walk = (o) => {
    if (Array.isArray(o)) return o.forEach(walk);
    if (!o || typeof o !== "object") return;
    const use = o.use || o.note;
    for (const k of ["token", "easing", "duration", "accent", "status"]) add(o[k], use);
    add(o.neutral, o.neutralUse ?? use);
    if (typeof o.role === "string") add(o.role, use);
    Object.values(o).forEach(walk);
  };
  for (const f of files) walk(json(f));
  // These two inputs share the page/panel relationship in the manifest. Neutral 0 is an alias, not a library step.
  for (const t of ["--neutral-0", "--bg-page"]) add(t, colors.accents.neutral);
  for (const [t, step] of Object.entries(colors.inverse?.tokens || {})) add(t, `${colors.inverse.use} (${step})`);
  const roles = new Map(json("packages/core/src/theme/theme.type-roles.manifest.json").roles.map((r) => [r.role, r.use]));
  return (token) => {
    let m;
    if (exact.has(token)) return exact.get(token);
    if ((m = /^(--[\w-]+?)--([\w-]+)$/.exec(token)) && roles.has(m[1])) return `The ${m[2].replace(/-/g, " ")} of the ${m[1].slice(2)} type role (${roles.get(m[1]).replace(/\.$/, "")}).`;
    if ((m = new RegExp(`^--(${palettes.join("|")})-(a?)(\\d+)$`).exec(token))) {
      const p = colors.palettes[m[1]];
      const from = m[1] === "neutral" ? "--paper-seed and --ink-seed" : `--${m[1]}-seed`;
      return `${p.use}. ${m[2] ? "Alpha step" : "Step"} ${m[3]}, ${m[1] !== "neutral" && m[3] === "9" && !m[2] ? "which is" : "mixed from"} ${from}.`;
    }
    if ((m = /^--colors-([a-z]+)-(a?)(\d+)$/.exec(token))) return `The colour library's ${m[1]}, ${m[2] ? "alpha step" : "step"} ${m[3]}.`;
    const hit = patterns.find(([re]) => re.test(token));
    return hit ? hit[1] : undefined;
  };
}

// The token's path: its name split at each hyphen, a palette name (accent-1) and a role's companion
// (--heading-md--line-height: heading / md / line-height) kept whole.
function pathOf(name, palettes) {
  const [head, ...companions] = name.slice(2).split("--");
  const parts = [];
  const words = head.split("-");
  for (let i = 0; i < words.length; i++) {
    const pair = `${words[i]}-${words[i + 1]}`;
    if (palettes.includes(pair) || pair === "on-solid" || pair === "inset-shadow" || pair === "max-w") { parts.push(pair); i++; }
    else parts.push(words[i]);
  }
  return [...parts, ...companions];
}

export function buildTokens() {
  const decls = declarations(load(join(root, "packages/core/src/theme.css")));
  for (const t of json("packages/core/generated/nowind.defaults.manifest.json").tokens) if (!decls.has(t.token)) decls.set(t.token, t.fallback);
  for (const [k, v] of Object.entries(BASE)) decls.set(k, v);
  // Keep the default export classic. Read the profile's replacements from its
  // own scope, with the same evaluator and reference size as the root values.
  const linked = json("packages/core/src/theme/theme.geometry.manifest.json").linked;
  const overrides = declarations(read("packages/core/src/theme/theme.geometry.css"), new Map(), ":scope");
  const profile = new Map([...decls, ...overrides]);
  const lock = json("packages/core/src/theme/tokens.lock.json");
  const gone = new Set((lock.deprecated || []).map((d) => d.token));
  const inputs = new Set(lock.inputs);
  const names = [...lock.inputs, ...lock.public].filter((t) => !gone.has(t)).sort();
  const palettes = Object.keys(json("packages/core/src/theme/theme.colors.manifest.json").palettes);
  const describe = describer();
  const errors = [];
  const tree = {
    $description: "Nowind's token interface: every input (a token you may set) and public token (one you may read) in packages/core/src/theme/tokens.lock.json, as W3C Design Tokens (DTCG 2025.10). Values are resolved at the default base: a 16px root, --fluid 0 (no viewport scaling), the product tier, no scope, light mode; a colour or shadow that differs in dark mode carries its dark value in $extensions[\"dev.nowind\"].modes.dark. $extensions[\"dev.nowind\"].css names the CSS custom property and derivation the declaration the theme gives it. Written by tooling/build/tokens.mjs; edit the theme, not this file.",
    $extensions: { "dev.nowind": { base: { rootFontSize: { value: ROOT_PX, unit: "px" }, fluid: 0, tier: "product", scope: "none", mode: "light" } } },
  };
  let count = 0;
  for (const name of names) {
    if (!decls.has(name)) { errors.push(`${name}: declared on no :root and in no defaults entry`); continue; }
    let light, dark;
    try { light = typed(name, decls, "light"); dark = typed(name, decls, "dark"); } catch (e) { errors.push(e.message); continue; }
    const ext = { css: name, interface: inputs.has(name) ? "input" : "public", derivation: decls.get(name) };
    const role = linked.roles.find((item) => item.token === name);
    if (role || overrides.has(name)) {
      const derivation = profile.get(name);
      const reads = [...new Set([...derivation.matchAll(/var\((--[\w-]+)/g)].map((m) => m[1]))];
      ext.linked = { ...role, derivation, reads, value: typed(name, profile, "light").value };
    }
    if (JSON.stringify(light.value) !== JSON.stringify(dark.value)) ext.modes = { dark: dark.value };
    const note = name === "--fluid" ? "Resolved at 0, the base this file is written at; the CSS default is 1, which scales the type and space with the viewport." : light.note;
    const description = [describe(name), note].filter(Boolean).join(" ");
    const token = { $type: light.type, $value: light.value, ...(description ? { $description: description } : {}), $extensions: { "dev.nowind": ext } };
    if (name === "--fluid") token.$value = 0;
    const path = pathOf(name, palettes);
    let node = tree;
    for (const [i, key] of path.entries()) {
      const last = i === path.length - 1;
      if (last) {
        if (node[key] && "$value" in node[key]) { errors.push(`${name}: its path ${path.join(".")} is another token's`); break; }
        if (node[key]) node[key].$root = token; else node[key] = token;
      } else {
        if (node[key] && "$value" in node[key]) node[key] = { $root: node[key] };
        node = node[key] ||= {};
      }
    }
    count++;
  }
  if (errors.length) throw new Error(`tooling/build/tokens.mjs: ${errors.length} token(s) unresolved:\n  ${errors.join("\n  ")}`);
  return { tree, count };
}

// Every token in a DTCG tree, with its path: a node with $value is a token, $root a group's own token.
export function tokensOf(tree, path = []) {
  return Object.entries(tree).flatMap(([k, v]) => (k.startsWith("$") && k !== "$root") || !v || typeof v !== "object" ? [] : "$value" in v ? [{ path: [...path, k], token: v }] : tokensOf(v, [...path, k]));
}

// When not to use a token, and what to use instead: one rule per family of names, first match wins. Every input or
// public token gets the first that matches; the last matches all.
const AVOID = [
  [/^--(accent-\d|neutral|danger|warning|success|info)-a?\d+$/, "Text from a step its surface doesn't take, a fill from 6 to 8 or a border off 5 to 8: each step has a job.", "Fills 1 to 5 (9 for a solid with its -contrast), borders 5 to 8, text 11 and 12 (8 when quiet; on a dark bar 1 and 2, 6 when quiet); or a colour role (--fg-*, --bg-*, --border-*)."],
  [/^--colors-/, "In page CSS: the library is the raw ramp, under the palettes, so a rebrand doesn't reach it.", "The palette step or colour role it feeds (--accent-1-9, --fg-accent-1)."],
  [/^--(fg|bg|border|component|surface|on-solid)/, "As a raw value copied into CSS, or on a surface of another palette.", "Read it with var() in @layer nowind.styles; a utility class (fg-*, bg-*, border-*) in markup."],
  [/^--(space|spacing)/, "For a control's height or a corner: space steps are gaps and insets.", "--h-control and the control ladder for heights; --radius-* for corners."],
  [/^--radius/, "On a box nested in another without stepping in: corners nest concentrically.", "The step the radius scale gives the nested level (rounded-* classes)."],
  [/^--(text|font|leading|tracking|heading|body|label|caption|display|kicker|mono)/, "A size with no role: pick the type role for the job.", "The type role (--heading-*, --body, --label…) or a text-* class."],
  [/^--(shadow|inset-shadow)/, "For a focus ring or a border.", "--ring-* for focus; border classes for edges."],
  [/^--(motion|ease|duration|spring)/, "Animating layout (width, height, top): motion here is for state changes.", "Transform and opacity with --motion-duration and --motion-easing."],
  [/^--F$/, "Set in px on one component: everything derived from it changes too.", "A .scope with a font size, or a tier-* class, for a region."],
  [/./, "As a literal copied into CSS: the value changes with the theme, the base size and the mode.", "var() in @layer nowind.styles, or the utility class that reads it."],
];

// The token registry: one record per input and public token, for agents: its kind, family, purpose, how it is
// derived (the declaration the theme gives it, and the tokens it reads), whether it scales with the base size (--F)
// or the viewport (--fluid), its value at the base in light and dark, when not to use it and what to use instead,
// and the switches that change the theme around it.
export function buildRegistry() {
  const decls = declarations(load(join(root, "packages/core/src/theme.css")));
  const defaults = json("packages/core/generated/nowind.defaults.manifest.json").tokens;
  for (const t of defaults) if (!decls.has(t.token)) decls.set(t.token, t.fallback);
  const lock = json("packages/core/src/theme/tokens.lock.json");
  const gone = new Set((lock.deprecated || []).map((d) => d.token));
  const inputs = new Set(lock.inputs);
  const palettes = Object.keys(json("packages/core/src/theme/theme.colors.manifest.json").palettes);
  const describe = describer();
  const reads = (name) => [...new Set([...(decls.get(name) || "").matchAll(/var\((--[\w-]+)/g)].map((m) => m[1]))];
  const memo = new Map();
  const deps = (name, trail = new Set()) => {
    if (memo.has(name)) return memo.get(name);
    if (trail.has(name)) return new Set();
    trail.add(name);
    const out = new Set();
    for (const r of reads(name)) { out.add(r); for (const x of deps(r, trail)) out.add(x); }
    memo.set(name, out);
    return out;
  };
  const { tree } = buildTokens();
  const values = new Map(tokensOf(tree).map(({ token }) => [token.$extensions["dev.nowind"].css, token]));
  const flat = (x) => x && typeof x === "object" ? (x.hex ? (x.alpha !== undefined && x.alpha < 1 ? `${x.hex} / ${x.alpha}` : x.hex) : "value" in x && "unit" in x ? `${x.value}${x.unit}` : Array.isArray(x) ? x.map(flat) : JSON.stringify(x)) : x;
  const tokens = [...lock.inputs, ...lock.public].filter((t) => !gone.has(t) && values.has(t)).sort().map((name) => {
    const d = deps(name), v = values.get(name), [avoid, instead] = AVOID.find(([re]) => re.test(name)).slice(1);
    return {
      token: name, kind: inputs.has(name) ? "input" : "public", family: pathOf(name, palettes)[0], type: v.$type,
      purpose: describe(name) || null,
      ...(v.$extensions["dev.nowind"].linked ? { linked: v.$extensions["dev.nowind"].linked } : {}),
      derivation: decls.get(name), reads: reads(name),
      scales: { base: name === "--F" || d.has("--F"), viewport: name === "--fluid" || d.has("--fluid") || d.has("--vw") },
      value: flat(v.$value), ...(v.$extensions["dev.nowind"].modes ? { dark: flat(v.$extensions["dev.nowind"].modes.dark) } : {}),
      avoid, instead,
    };
  });
  return {
    description: "Nowind's token registry: one record per input (a token you may set) and public token (one you may read), for agents writing page CSS. derivation is the declaration the theme gives it (a token in it is read with var()), reads the tokens it reads, scales.base whether it grows with the base size (--F, set by the root size, a .scope or a tier) and scales.viewport whether it grows with the viewport (--fluid); value is resolved at a 16px root, --fluid 0, light mode (a colour as hex, with its alpha after a slash), and dark is its dark value where that differs. Write page CSS in @layer nowind.styles with var() of a public token, never its value. Written by tooling/build/tokens.mjs from the theme and packages/core/src/theme/tokens.lock.json.",
    themes: {
      spacing: json("packages/core/src/theme/theme.geometry.manifest.json").linked,
      mode: { how: "color-scheme on the root or any element (light, dark, or light dark to follow the system); every colour is light-dark(), so there is no dark class", values: ["light", "dark", "light dark"] },
      tier: { how: "a class on any region: every length inside recomputes", classes: ["tier-product", "tier-content", "tier-brand"] },
      scope: { how: "the scope class with a font size: --F follows that size inside it", classes: ["scope"] },
      material: { how: "a class on a region: the paint, never a length", classes: Object.keys(json("packages/core/generated/theme/theme.materials.manifest.json").materials).map((m) => `material-${m}`) },
      brand: { how: "a stylesheet after Nowind's that sets inputs only", example: "nowind-ui/brand.example.css" },
    },
    tokens,
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { tree, count } = buildTokens();
  writeFileSync(join(root, "packages/core/generated/nowind.tokens.json"), JSON.stringify(tree, null, 2) + "\n");
  const registry = buildRegistry();
  const { tokens, ...head } = registry;
  writeFileSync(join(root, "packages/core/generated/tokens.registry.json"), JSON.stringify(head, null, 2).replace(/\n\}$/, `,\n  "tokens": [\n${tokens.map((t) => "    " + JSON.stringify(t)).join(",\n")}\n  ]\n}`) + "\n");
  console.log(`packages/core/generated/nowind.tokens.json: ${count} tokens; packages/core/generated/tokens.registry.json: ${registry.tokens.length} records`);
}
