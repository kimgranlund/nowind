#!/usr/bin/env node
// Self-hosted fonts: fetches the stylesheet packages/core/src/fonts.css imports from Google Fonts, keeps its latin and latin-ext faces,
// downloads each file into packages/core/generated/fonts/ with the fonts' licences, and writes packages/core/generated/fonts.local.css: the same faces
// read from ./fonts/, then the Inter Field face from packages/core/src/fonts.css pointed at its local copy. tooling/build/bundle.mjs copies both
// to dist/ (nowind.fonts.local.css and dist/fonts/), so a page links one stylesheet and makes no request to Google.
// Online. Run it after changing the import or Inter Field's pinned file in packages/core/src/fonts.css (check.mjs fails when they differ).
import { readFileSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const out = join(root, "packages/core/generated", "fonts");
const SUBSETS = ["latin", "latin-ext"];
const LICENCES = { inter: "Inter", intertight: "Inter Tight" };
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";

const src = readFileSync(join(root, "packages/core/src", "fonts.css"), "utf8");
const href = src.match(/@import\s+url\("([^"]+)"\)/)[1];
const field = src.match(/@font-face\s*\{[^}]*font-family:\s*"Inter Field"[^}]*\}/)[0];
const get = async (url, as) => {
  const r = await fetch(url, { headers: { "user-agent": UA } });
  if (!r.ok) throw new Error(`fonts: ${url} answered ${r.status}`);
  return as === "text" ? r.text() : Buffer.from(await r.arrayBuffer());
};

const sheet = await get(href, "text");
const faces = [...sheet.matchAll(/\/\* ([\w-]+) \*\/\s*@font-face\s*\{([^}]*)\}/g)].filter(([, subset]) => SUBSETS.includes(subset));
if (!faces.length) throw new Error("fonts: Google's stylesheet has no latin faces");
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const local = new Map();
const blocks = [];
for (const [, subset, body] of faces) {
  const url = body.match(/url\((\S+?)\)/)[1];
  const family = body.match(/font-family:\s*'([^']+)'/)[1];
  const style = body.match(/font-style:\s*(\w+)/)[1];
  const weight = body.match(/font-weight:\s*([\d ]+);/)[1].trim();
  const name = `${family.toLowerCase().replace(/\s+/g, "-")}-${subset}-${style}-${weight.replace(" ", "-")}.woff2`;
  writeFileSync(join(out, name), await get(url));
  local.set(url, name);
  const range = body.match(/unicode-range:\s*([^;]+);/)[1].trim();
  blocks.push(`@font-face { font-family: "${family}"; font-style: ${style}; font-weight: ${weight}; font-display: swap; src: url("./fonts/${name}") format("woff2"); unicode-range: ${range}; }`);
}
const pinned = field.match(/url\("([^"]+)"\)/)[1];
if (!local.has(pinned)) throw new Error(`fonts: Inter Field pins ${pinned}, which Google's stylesheet no longer serves; run node tooling/checks/check.mjs --font-link`);
blocks.push(field.replace(pinned, `./fonts/${local.get(pinned)}`).replace(/\s+/g, " "));
for (const [dir, family] of Object.entries(LICENCES)) {
  const text = await get(`https://raw.githubusercontent.com/google/fonts/main/ofl/${dir}/OFL.txt`, "text");
  writeFileSync(join(out, `OFL-${dir}.txt`), text.replace(/^/, `${family}\n\n`));
}
// The faces Google doesn't serve: their files are kept in packages/core/src/fonts/ with their licences, which bundle.mjs copies.
blocks.push(...[...src.matchAll(/@font-face\s*\{[^}]*url\("\.\/fonts\/[^}]*\}/g)].map((m) => m[0].replace(/\s+/g, " ")));
writeFileSync(join(root, "packages/core/generated", "fonts.local.css"), blocks.join("\n") + "\n");
console.log(`fonts: ${blocks.length - 1} faces and Inter Field in packages/core/generated/fonts.local.css, ${local.size} files in packages/core/generated/fonts/`);
