#!/usr/bin/env node
// Bundles packages/core/src/theme.css (with every @import inlined), packages/core/generated/reset.css, packages/core/generated/defaults.css and packages/core/generated/nowind.css into one file, plus a minified
// copy, and writes each part minified on its own (dist/nowind.{theme,reset,defaults,utilities}.min.css) for pages that
// take only some: classless (theme, reset, defaults) or with their own components (theme, reset, utilities).
// The web fonts stay apart: packages/core/src/fonts.css (Google's stylesheet and the Inter Field face) is copied to dist/nowind.fonts.css,
// linked on its own, so the bundle and the parts make no request to another host.
// Usage: node tooling/build/bundle.mjs
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, relative } from "node:path";
import { gzipSync } from "node:zlib";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const dist = join(root, "packages/core/dist");

const stripComments = (css) => css.replace(/\/\*[\s\S]*?\*\//g, "");

// A remote import (a web font) is collected only to fail the build: remote fonts belong in fonts.css.
const remote = new Set();

function inline(file, seen = new Set()) {
  if (seen.has(file)) return "";
  seen.add(file);
  const css = stripComments(readFileSync(file, "utf8"));
  return css.replace(/@import\s+(?:url\()?["']([^"']+)["']\)?(?:\s+layer\(([\w.]+)\))?\s*;/g, (_, href, layer) => {
    if (/^(https?:)?\/\//.test(href)) { remote.add(href); return ""; }
    const css = inline(join(dirname(file), href), seen);
    return layer ? `@layer ${layer} {\n${css}\n}` : css;
  });
}

// The layer order statement opens each layer file; the bundle declares it once, first, before any layered rule.
const layerFile = (name, css = stripComments(readFileSync(join(root, name), "utf8"))) => {
  const m = css.match(/@layer\s+nowind\.theme\b[\w\s,.-]*;/);
  if (!m) throw new Error(`${name} has no @layer order statement`);
  const rest = css.replace(m[0], "");
  const sub = rest.match(/@layer\s+nowind\.utilities\.[\w\s,.-]+;/);
  if (!sub) throw new Error(`${name} has no nowind sublayer order statement`);
  return { order: m[0] + "\n" + sub[0], body: rest.replace(sub[0], "") };
};
// The theme's groups are one nowind.theme block in the bundle, as each import puts its group in that layer.
const parts = { theme: layerFile("packages/core/src/theme.css", inline(join(root, "packages/core/src/theme.css"))), reset: layerFile("packages/core/generated/reset.css"), defaults: layerFile("packages/core/generated/defaults.css"), utilities: layerFile("packages/core/generated/nowind.css") };
const order = [parts.utilities.order];
const theme = parts.theme.body.replace(/\n\}\s*@layer nowind\.theme \{\n/g, "\n");
if (new Set(Object.values(parts).map((x) => x.order)).size !== 1) throw new Error("packages/core/src/theme.css, packages/core/generated/reset.css, packages/core/generated/defaults.css and packages/core/generated/nowind.css declare different layer orders");
const utilities = [parts.reset.body, parts.defaults.body, parts.utilities.body].join("\n");

if (/@import/.test(theme + utilities)) throw new Error("A local @import was left unresolved");
if (remote.size) throw new Error(`packages/core/src/theme.css imports from another host (${[...remote].join(", ")}); remote fonts belong in packages/core/src/fonts.css`);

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
const pieces = {
  theme: `${order[0]}\n${tidy(theme)}\n`,
  reset: `${order[0]}\n${tidy(parts.reset.body)}\n`,
  defaults: `${order[0]}\n${tidy(parts.defaults.body)}\n`,
  utilities: `${order[0]}\n${tidy(parts.utilities.body)}\n`,
};
for (const [name, css] of Object.entries(pieces)) writeFileSync(join(dist, `nowind.${name}.min.css`), minify(css));
// The classless preset: theme, reset and element defaults in one file, for plain HTML (no utilities).
const classless = minify(`${order[0]}\n\n${tidy(theme)}\n\n${tidy([parts.reset.body, parts.defaults.body].join("\n"))}\n`);
writeFileSync(join(dist, "nowind.classless.min.css"), classless);
writeFileSync(join(dist, "nowind.fonts.css"), stripComments(readFileSync(join(root, "packages/core/src/fonts.css"), "utf8")).trim() + "\n");
// The self-hosted fonts (tooling/build/fonts.mjs): the same faces read from dist/fonts/, so a page makes no request to Google.
writeFileSync(join(dist, "nowind.fonts.local.css"), readFileSync(join(root, "packages/core/generated/fonts.local.css"), "utf8"));
rmSync(join(dist, "fonts"), { recursive: true, force: true });
for (const from of ["packages/core/generated/fonts", "packages/core/src/fonts"]) cpSync(join(root, from), join(dist, "fonts"), { recursive: true });
// The roles pack, its own file, so a page that writes only utilities doesn't link it.
const packs = { roles: layerFile("packages/core/generated/roles.css") };
for (const [name, x] of Object.entries(packs)) {
  if (x.order !== order[0]) throw new Error(`${name}.css declares a different layer order`);
  const css = `${x.order}\n\n${tidy(x.body)}\n`;
  writeFileSync(join(dist, `nowind.${name}.css`), css);
  writeFileSync(join(dist, `nowind.${name}.min.css`), minify(css));
}

const kib = (s) => (Buffer.byteLength(s) / 1024).toFixed(1);
const gz = (s) => (gzipSync(s).length / 1024).toFixed(1);
console.log(`packages/core/dist/nowind.bundle.css  ${kib(bundle)} KiB (${gz(bundle)} KiB gzip)`);
console.log(`packages/core/dist/nowind.min.css     ${kib(min)} KiB (${gz(min)} KiB gzip)`);
console.log(`packages/core/dist/nowind.classless.min.css ${kib(classless)} KiB (${gz(classless)} KiB gzip), theme, reset and defaults`);
for (const [name, css] of Object.entries(pieces)) console.log(`packages/core/dist/nowind.${name}.min.css`.padEnd(32) + `${gz(minify(css))} KiB gzip`);
for (const name of Object.keys(packs)) { const css = readFileSync(join(dist, `nowind.${name}.min.css`), "utf8"); console.log(`packages/core/dist/nowind.${name}.min.css`.padEnd(32) + `${kib(css)} KiB (${gz(css)} KiB gzip), opt-in`); }
console.log(`classless (theme, reset, defaults)     ${gz(minify(pieces.theme) + minify(pieces.reset) + minify(pieces.defaults))} KiB gzip, as three files`);
