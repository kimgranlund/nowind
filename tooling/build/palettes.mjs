#!/usr/bin/env node
// Writes the nine palettes, packages/core/generated/theme/theme.palettes.css: each accent and status mixed from one seed
// colour, and neutral from two, the page (--paper-seed) and the text (--ink-seed). The seeds sit on :root, the steps on
// :root and .palette, so a seed set on the page recolours the page, and one set on a .palette region recolours that.
//
// An accent or status: step 9 is the seed. Steps 1 to 8 mix it into neutral, 10 to 12 into the ink; from step 5 the
// neutral it meets is a stronger one, which damps the chroma. Neutral flips between light and dark by itself, so one
// share serves both modes. An alpha step is the same share with transparent in the neutral's place.
// Neutral: every step mixes ink into paper, with a share for each mode, since sand's two ramps aren't even; the shares
// give sand back within 0.005 in OKLab (its alpha steps within 0.01). Which family gives a palette its default seed, and
// its label colour, is in packages/core/src/theme/theme.colors.manifest.json (palettes).
// Usage: node tooling/build/palettes.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const { palettes } = JSON.parse(readFileSync(join(root, "packages/core/src/theme/theme.colors.manifest.json"), "utf8"));

// Step: the share of the seed in percent, and the neutral step it is mixed into.
const STEPS = { 1: [4, 1], 2: [13, 1], 3: [25, 1], 4: [38, 1], 5: [44, 2], 6: [50, 3], 7: [54, 4], 8: [60, 6], 10: [77, 12], 11: [46, 12], 12: [5, 12] };
// The strong alpha steps are the solid step at an opacity.
const ALPHA = { 9: 82, 10: 92, 11: 97, 12: 100 };
// The share of ink in neutral 1 to 12, and in its alpha steps.
const INK = { light: [0, 3.8, 8.3, 13.4, 19.2, 25.7, 33.1, 41.5, 51.3, 63.5, 77.9, 100], dark: [0, 5.5, 13.5, 21.9, 30.8, 40.2, 49.8, 59.5, 69.4, 80.4, 90.5, 100] };
const INK_ALPHA = { light: [8.4, 12.4, 17.1, 22.4, 28.3, 34.9, 42.3, 50.6, 59.8, 71, 83.3, 100], dark: [0, 4.5, 11.4, 19, 27.4, 36.4, 46.1, 56.1, 66.7, 78.6, 89.9, 100] };

const mix = (a, share, b) => `color-mix(in oklab, ${a} ${share}%, ${b})`;
const v = (name) => `var(--${name})`;
const step = (family, n) => {
  const { light, dark } = JSON.parse(readFileSync(join(root, `packages/core/generated/theme/colors-raw/${family}.json`), "utf8")).steps[n];
  return light.css === dark.css ? light.css : `light-dark(${light.css}, ${dark.css})`;
};
// Light text below 70% lightness, dark above.
const label = (name, on) => `oklch(from ${v(on)} clamp(0.18, (0.7 - l) * 1000, 0.94) 0 0)`;

const seeds = [], steps = [];
for (const [name, p] of Object.entries(palettes)) {
  const rows = [];
  if (name === "neutral") {
    seeds.push(["paper-seed", step(p.family, 1)], ["ink-seed", step(p.family, 12)]);
    rows.push(["neutral-0", v("neutral-1")]);
    const inked = (table, n, under) => `light-dark(${mix(v("ink-seed"), table.light[n - 1], under)}, ${mix(v("ink-seed"), table.dark[n - 1], under)})`;
    for (let n = 1; n <= 12; n++) rows.push([`neutral-${n}`, n === 1 ? v("paper-seed") : n === 12 ? v("ink-seed") : inked(INK, n, v("paper-seed"))]);
    for (let n = 1; n <= 12; n++) rows.push([`neutral-a${n}`, inked(INK_ALPHA, n, "transparent")]);
  } else {
    const seed = v(`${name}-seed`);
    seeds.push([`${name}-seed`, step(p.family, 9)]);
    for (let n = 1; n <= 12; n++) rows.push([`${name}-${n}`, n === 9 ? seed : mix(seed, STEPS[n][0], v(`neutral-${STEPS[n][1]}`))]);
    for (let n = 1; n <= 12; n++) {
      const under = STEPS[n]?.[1];
      rows.push([`${name}-a${n}`, ALPHA[n] ? mix(v(`${name}-${n}`), ALPHA[n], "transparent") : mix(seed, STEPS[n][0], under === 1 ? "transparent" : v(`neutral-a${under - 1}`))]);
    }
  }
  seeds.push([`${name}-contrast-white`, "oklch(0.9397 0 202.2)"], [`${name}-contrast-black`, "oklch(0.1806 0 30.32)"]);
  rows.push([`${name}-contrast`, p.contrast]);
  if (p.contrast !== label(name, `${name}-9`) && p.contrast !== v(`${name}-contrast-white`)) throw new Error(`theme.colors.manifest.json: palettes.${name}.contrast is ${p.contrast}. Fix: ${label(name, `${name}-9`)}, or ${v(`${name}-contrast-white`)} to keep light text whatever the seed.`);
  steps.push(rows);
}

const block = (selector, groups) => `${selector} {\n${groups.map((rows) => rows.map(([k, x]) => `  --${k}: ${x};`).join("\n")).join("\n\n")}\n}\n`;
writeFileSync(join(root, "packages/core/generated/theme/theme.palettes.css"), `${block(":root", [seeds])}\n${block(":root, .palette", steps)}`);
console.log(`packages/core/generated/theme/theme.palettes.css: ${Object.keys(palettes).length} palettes`);
