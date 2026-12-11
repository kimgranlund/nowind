#!/usr/bin/env node
// Bundles src/theme.css (with every @import inlined), generated/reset.css, generated/defaults.css and generated/nowind.css into one file, plus a minified
// copy, and writes each part minified on its own (dist/nowind.{theme,reset,defaults,utilities}.min.css) for pages that
// take only some: classless (theme, reset, defaults) or with their own components (theme, reset, utilities).
// The web fonts stay apart: src/fonts.css (Google's stylesheet and the Inter Field face) is copied to dist/nowind.fonts.css,
// linked on its own, so the bundle and the parts make no request to another host.
// Usage: node scripts/bundle.mjs
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, relative } from "node:path";
import { gzipSync } from "node:zlib";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");

const stripComments = (css) => css.replace(/\/\*[\s\S]*?\*\//g, "");

// A remote import (a web font) is collected only to fail the build: remote fonts belong in fonts.css.
const remote = new Set();

function inline(file, seen = new Set()) {
  if (seen.has(file)) return "";
  seen.add(file);
  const css = stripComments(readFileSync(file, "utf8"));
  return css.replace(/@import\s+(?:url\()?["']([^"']+)["']\)?\s*;/g, (_, href) => {
    if (/^(https?:)?\/\//.test(href)) { remote.add(href); return ""; }
    return inline(join(dirname(file), href), seen);
  });
}

const theme = inline(join(root, "src/theme.css"));
// The layer order statement opens each layer file; the bundle declares it once, first, before any layered rule.
const layerFile = (name) => {
  const css = stripComments(readFileSync(join(root, name), "utf8"));
  const m = css.match(/@layer\s+[\w\s,-]+;/);
  if (!m) throw new Error(`${name} has no @layer order statement`);
  const rest = css.replace(m[0], "");
  const sub = rest.match(/@layer\s+nowind\.[\w\s,.-]+;/);
  if (!sub) throw new Error(`${name} has no nowind sublayer order statement`);
  return { order: m[0] + "\n" + sub[0], body: rest.replace(sub[0], "") };
};
const parts = { reset: layerFile("generated/reset.css"), defaults: layerFile("generated/defaults.css"), utilities: layerFile("generated/nowind.css") };
const order = [parts.utilities.order];
if (new Set(Object.values(parts).map((x) => x.order)).size !== 1) throw new Error("generated/reset.css, generated/defaults.css and generated/nowind.css declare different layer orders");
const utilities = [parts.reset.body, parts.defaults.body, parts.utilities.body].join("\n");

if (/@import/.test(theme + utilities)) throw new Error("A local @import was left unresolved");
if (remote.size) throw new Error(`src/theme.css imports from another host (${[...remote].join(", ")}); remote fonts belong in src/fonts.css`);

const tidy = (css) => css.replace(/[ \t]+$/gm, "").replace(/\n{3,}/g, "\n\n").trim();
const bundle = `${order[0]}\n\n${tidy(theme)}\n\n${tidy(utilities)}\n`;

function minify(css) {
  return css
    .replace(/\s+/g, " ")
    .replace(/\s*([{};])\s*/g, "$1")
    .replace(/;}/g, "}")
    .replace(/,\s+(?![^(]*\))/g, ",")
    .trim() + "\n";
}

// Check the braces balance before writing, so a broken bundle never ships.
for (const [name, css] of [["bundle", bundle]]) {
  let depth = 0;
  for (const ch of css) {
    if (ch === "{") depth++;
    if (ch === "}") depth--;
    if (depth < 0) throw new Error(`${name}: unbalanced braces`);
  }
  if (depth !== 0) throw new Error(`${name}: unbalanced braces`);
}

const min = minify(bundle);
mkdirSync(dist, { recursive: true });
writeFileSync(join(dist, "nowind.bundle.css"), bundle);
writeFileSync(join(dist, "nowind.min.css"), min);
// The lite core: the same file with the viewport breakpoints cut to md and lg (the sm, xl and 2xl variant blocks
// dropped; the layer order still names them, so a pack linked after it cascades the same). Container breakpoints stay.
const LITE_DROP = ["sm", "xl", "2xl"];
const dropLayer = (css, name) => {
  const head = `@layer nowind.${name}{`, at = css.indexOf(head);
  if (at < 0) throw new Error(`lite: no ${head} block in nowind.min.css`);
  let i = at + head.length, depth = 1;
  for (; depth && i < css.length; i++) { if (css[i] === "{") depth++; else if (css[i] === "}") depth--; }
  return css.slice(0, at) + css.slice(i);
};
const lite = LITE_DROP.reduce((css, bp) => dropLayer(css, `bp-${bp}`), min);
writeFileSync(join(dist, "nowind.lite.min.css"), lite);
const pieces = {
  theme: `${tidy(theme)}\n`,
  reset: `${order[0]}\n${tidy(parts.reset.body)}\n`,
  defaults: `${order[0]}\n${tidy(parts.defaults.body)}\n`,
  utilities: `${order[0]}\n${tidy(parts.utilities.body)}\n`,
};
for (const [name, css] of Object.entries(pieces)) writeFileSync(join(dist, `nowind.${name}.min.css`), minify(css));
writeFileSync(join(dist, "nowind.fonts.css"), stripComments(readFileSync(join(root, "src/fonts.css"), "utf8")).trim() + "\n");
// The packs: role classes and shorthands, each its own file, so a page that writes only utilities links neither.
const packs = { roles: layerFile("generated/roles.css"), shorthands: layerFile("generated/shorthands.css") };
for (const [name, x] of Object.entries(packs)) {
  if (x.order !== order[0]) throw new Error(`${name}.css declares a different layer order`);
  const css = `${x.order}\n\n${tidy(x.body)}\n`;
  writeFileSync(join(dist, `nowind.${name}.css`), css);
  writeFileSync(join(dist, `nowind.${name}.min.css`), minify(css));
}

const kib = (s) => (Buffer.byteLength(s) / 1024).toFixed(1);
const gz = (s) => (gzipSync(s).length / 1024).toFixed(1);
console.log(`dist/nowind.bundle.css  ${kib(bundle)} KiB (${gz(bundle)} KiB gzip)`);
console.log(`dist/nowind.min.css     ${kib(min)} KiB (${gz(min)} KiB gzip)`);
console.log(`dist/nowind.lite.min.css ${kib(lite)} KiB (${gz(lite)} KiB gzip), breakpoints md and lg only`);
for (const [name, css] of Object.entries(pieces)) console.log(`dist/nowind.${name}.min.css`.padEnd(32) + `${gz(minify(css))} KiB gzip`);
for (const name of Object.keys(packs)) { const css = readFileSync(join(dist, `nowind.${name}.min.css`), "utf8"); console.log(`dist/nowind.${name}.min.css`.padEnd(32) + `${kib(css)} KiB (${gz(css)} KiB gzip), opt-in`); }
console.log(`classless (theme, reset, defaults)     ${gz(minify(pieces.theme) + minify(pieces.reset) + minify(pieces.defaults))} KiB gzip, as three files`);
