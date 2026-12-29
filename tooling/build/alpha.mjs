#!/usr/bin/env node
// Re-solves the alpha steps (a1..a12) of every family in packages/core/generated/theme/colors-raw/ with Radix's method (getAlphaColor in
// radix-ui/website's generateRadixColors): the least alpha whose colour, composited over the backdrop, gives the solid
// step. Light is solved over white, as Radix does; dark over the dark panel, neutral step 1 (sand-1 dark). The library
// solves both over a grey, which leaves light a1..a4 of the chromatic families opaque. Rewrites the alpha entries of
// each {family}.json, {family}.dtcg.json and {family}.css; the solid steps are untouched. Then it trims every stylesheet to
// what is read: the library writes each step as --x-light, --x-dark and a light-dark() of the two, and adds a 19-step tonal
// scale (--palette-{family}-050..950); here a step holds its two values itself and the tonal scale goes. Both stay in the
// .json and .dtcg.json files.
// Usage: node tooling/build/alpha.mjs
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const dir = join(root, "packages/core/generated/theme/colors-raw");
const page = JSON.parse(readFileSync(join(dir, "sand.json"), "utf8")).steps["1"].dark.srgb;
const BACKDROP = { light: [1, 1, 1], dark: page };

const r4 = (n) => Math.round(n * 10000) / 10000;
const num = (n) => (Object.is(n, -0) ? 0 : n);

const solve = (target, bg) => {
  let a = 0;
  for (let k = 0; k < 3; k++) {
    const want = target[k] > bg[k] ? 1 : 0;
    if (Math.abs(want - bg[k]) > 1e-9) a = Math.max(a, (target[k] - bg[k]) / (want - bg[k]));
  }
  a = Math.min(1, Math.max(0.001, Math.ceil(r4(a) * 1000) / 1000));
  const rgb = target.map((t, k) => num(r4(Math.min(1, Math.max(0, bg[k] + (t - bg[k]) / a)))));
  return { rgb, a };
};

const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const oklch = (rgb) => {
  const [r, g, b] = rgb.map(lin);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  const C = Math.hypot(A, B);
  const H = C < 1e-4 ? 0 : (Math.atan2(B, A) * 180) / Math.PI + (B < 0 ? 360 : 0);
  return [r4(L), r4(C), r4(H)].map(num);
};
const hex = (rgb) => "#" + rgb.map((c) => Math.round(c * 255).toString(16).padStart(2, "0")).join("");
const css = (rgb, a) => `color(srgb ${rgb.join(" ")} / ${a})`;

const trim = (sheet) => sheet
  .replace(/^  (--[\w-]+)-light: ([^;]+);\n  \1-dark: ([^;]+);\n  \1: light-dark\(var\(\1-light\), var\(\1-dark\)\);$/gm, "  $1: light-dark($2, $3);")
  .replace(/^  \/\* tonal scale[^\n]*\n(?:  --palette-[^\n]+\n)+/m, "");

writeFileSync(join(dir, "semantic.css"), trim(readFileSync(join(dir, "semantic.css"), "utf8")));
for (const file of readdirSync(dir).filter((f) => f.endsWith(".json") && !f.endsWith(".dtcg.json")).sort()) {
  const fam = file.replace(/\.json$/, "");
  const data = JSON.parse(readFileSync(join(dir, file), "utf8"));
  if (!data.steps || !data.alpha) continue;
  const dtcgPath = join(dir, `${fam}.dtcg.json`);
  const dtcg = JSON.parse(readFileSync(dtcgPath, "utf8"));
  let sheet = trim(readFileSync(join(dir, `${fam}.css`), "utf8"));
  for (let i = 1; i <= 12; i++) {
    const token = `--colors-${fam}-a${i}`;
    const value = {};
    for (const mode of ["light", "dark"]) {
      const { rgb, a } = solve(data.steps[String(i)][mode].srgb, BACKDROP[mode]);
      data.alpha[`a${i}`][mode] = { css: css(rgb, a), oklch: oklch(rgb), srgb: rgb, alpha: a, hex: hex(rgb) };
      dtcg.colors[fam].alpha[mode][`a${i}`].$value = { colorSpace: "srgb", components: rgb, alpha: a, hex: hex(rgb) };
      value[mode] = css(rgb, a);
    }
    const single = new RegExp(`^  ${token}: [^;]+;$`, "m");
    if (!single.test(sheet)) throw new Error(`${fam}.css: no ${token}`);
    sheet = sheet.replace(single, `  ${token}: ${value.light === value.dark ? value.light : `light-dark(${value.light}, ${value.dark})`};`);
  }
  sheet = sheet.replace(/\/\* alpha steps a1–a12 \([^)]*\) \*\//, "/* alpha steps a1–a12 (light over white, dark over sand step 1) */");
  writeFileSync(join(dir, file), JSON.stringify(data, null, 2) + "\n");
  writeFileSync(dtcgPath, JSON.stringify(dtcg, null, 2) + "\n");
  writeFileSync(join(dir, `${fam}.css`), sheet);
}
