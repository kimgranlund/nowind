#!/usr/bin/env node
// Generates packages/core/generated/nowind.css: Prewind-style utility classes over the Nowind theme tokens.
// Usage: node tooling/build/utilities.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { loadContracts } from "../checks/contracts.mjs";
import { classPrefix, linkedDefaults, linkedIcons, linkedControls } from "./linked.mjs";
import { packStyles } from "./packages.mjs";
import { partClasses, withDefaults } from "../../packages/components/lib/render.mjs";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const read = (p) => readFileSync(join(root, p), "utf8");
const props = (css) => [...css.matchAll(/^\s*(--[\w-]+)\s*:/gm)].map((m) => m[1]);

// ---- Tokens, read from the theme so the classes follow it ----
const paletteProps = [...new Set(props(read("packages/core/generated/theme/theme.palettes.css")))].filter((p) => !p.endsWith("-seed"));
// By palette name, so of two colour classes on one element the same one wins in every release.
const family = (p) => p.replace(/-(?:a?\d+|contrast.*)$/, "");
paletteProps.sort((a, b) => (family(a) < family(b) ? -1 : family(a) > family(b) ? 1 : 0));
const colorProps = props(read("packages/core/src/theme/theme.colors.css"));
const COLORS = [...paletteProps, ...colorProps]
  .filter((p) => !/-contrast-(white|black)$/.test(p) && !/^--shadow/.test(p))
  .map((p) => p.slice(2));
const typeProps = props(read("packages/core/generated/theme/theme.typography.css"));
const SIZES = typeProps.filter((p) => /^--text-[a-z0-9]+$/.test(p)).map((p) => p.slice(7));
// A heading sized by a text-* class reads as text at that size: the reset's heading role (face, weight, tracking) is for unsized headings only.
const SIZED = SIZES.map((z) => `.text-${z}`).join(", ");
const KICKERS = typeProps.filter((p) => /^--kicker-(sm|md|lg)$/.test(p)).map((p) => p.slice(2));
const roleProps = props(read("packages/core/src/theme/theme.type-roles.css"));
const ROLES = roleProps.filter((p) => p.endsWith("--font-family")).map((p) => p.slice(2, -"--font-family".length));
const roleHas = (r, prop) => roleProps.includes(`--${r}--${prop}`);
const NUM_SLOTS = ["ordinal", "zero", "figure", "spacing", "fraction"];
const NUMS = NUM_SLOTS.map((n) => `var(--_nums-${n}, )`).join(" ");
const NUM_SLOT = { ordinal: "ordinal", "slashed-zero": "zero", "lining-nums": "figure", "oldstyle-nums": "figure", "proportional-nums": "spacing", "tabular-nums": "spacing", "diagonal-fractions": "fraction", "stacked-fractions": "fraction" };
const SPACE = props(read("packages/core/generated/theme/theme.space.css")).filter((p) => p.startsWith("--space-")).map((p) => p.slice(8));

// ---- Class table ----
const D = new Map();
const add = (cls, decl) => D.set(cls, decl);
const sv = (s) => (s === "0" ? "0" : `var(--space-${s})`);
// Tailwind's numeric spacing scale (v3's list of steps), each a multiple of --spacing, a quarter of the base size.
// It sits beside the named steps: p-4 is p-sm, p-6 is p-md. "px" is one pixel, as in Tailwind.
const NUM = ["px", "0.5", "1", "1.5", "2", "2.5", "3", "3.5", "4", "4.5", "5", "6", "7", "8", "9", "10", "11", "12", "14", "16", "20", "24", "28", "32", "36", "40", "44", "48", "52", "56", "60", "64", "72", "80", "96"];
const nv = (n) => (n === "px" ? "1px" : `calc(var(--spacing) * ${n})`);
const STEPS = [["0", "0"], ...SPACE.map((s) => [s, `var(--space-${s})`]), ...NUM.map((n) => [n, nv(n)])];
const neg = (v) => (v === "1px" ? "-1px" : `calc(${v} * -1)`);
const box = { "": ["{p}"], t: ["{p}-top"], r: ["{p}-right"], b: ["{p}-bottom"], l: ["{p}-left"], x: ["{p}-inline"], y: ["{p}-block"], s: ["{p}-inline-start"], e: ["{p}-inline-end"] };

// Clamp the radius before curvature adjustment. Joined controls may use a different
// radius at either text edge. The height of a segment excludes its parent's frame.
const cap = (h, r, factor = "var(--corner-factor)") =>
  `calc((${h} + clamp(0px, ${r}, ${h} / 2) / ${factor}) / 3)`;
const capSide = side => `var(--_cap-${side}, var(--_cap, var(--control-padding)))`;
const caps = `${capSide("s")} ${capSide("e")}`;
const capHeight = value => `--_cap-h: ${value}; --_inner-h: calc(var(--_cap-h) - 2 * (var(--_bw) + var(--_inset)))`;

// Spacing
for (const [pre, prop] of [["p", "padding"], ["m", "margin"]]) {
  for (const [side, ps] of Object.entries(box)) {
    if (pre === "p" && ["x", "s", "e"].includes(side))
      add(`p${side}-cap`, `${ps[0].replace("{p}", prop)}: ${side === "x" ? caps : capSide(side)}`);
    for (const [s, v] of STEPS) add(`${pre}${side}-${s}`, ps.map((p) => `${p.replace("{p}", prop)}: ${v}`).join("; ") + (pre === "p" && side === "" ? `; --_inset: ${s === "0" ? "0px" : v}` : ""));
  }
}
for (const [side, ps] of Object.entries(box)) {
  for (const [s, v] of STEPS.slice(1)) add(`-m${side}-${s}`, ps.map((p) => `${p.replace("{p}", "margin")}: ${neg(v)}`).join("; "));
  add(`m${side}-auto`, ps.map((p) => `${p.replace("{p}", "margin")}: auto`).join("; "));
}
// space-y-*: Tailwind v4's stack spacing, a margin after each child but the last (and through a display: contents wrapper,
// such as the A2UI runtime's, to the element inside it), so a block's parts (a card's) stack
// in normal flow and their margins collapse. The class itself only records the step; the child rule is written below.
for (const [s, v] of STEPS) add(`space-y-${s}`, `--_space-y: ${v}`);
// push-last: in a flex column, the last child (through a display: contents wrapper too) goes to the bottom, so the
// actions of cards in one row line up however long each card's content is. The child rule is written below.
add("push-last", "--_push-last: auto");
for (const [s, v] of STEPS) {
  add(`gap-${s}`, `gap: ${v}`);
  add(`gap-x-${s}`, `column-gap: ${v}`);
  add(`gap-y-${s}`, `row-gap: ${v}`);
}
// Lengths on the numeric scale, as Tailwind's h-9, w-64, size-10, inset-4 (height, not min-height: the control
// classes keep min-height and the cell model).
for (const [n, v] of NUM.map((n) => [n, nv(n)])) {
  for (const [c, d] of [["h", "height"], ["w", "width"], ["min-w", "min-width"], ["min-h", "min-height"], ["max-h", "max-height"], ["max-w", "max-width"], ["inset", "inset"], ["top", "top"], ["bottom", "bottom"], ["start", "inset-inline-start"], ["end", "inset-inline-end"]]) add(`${c}-${n}`, `${d}: ${v}`);
  add(`size-${n}`, `width: ${v}; height: ${v}`);
  for (const prefix of ["h", "min-h"]) {
    const cls = `${prefix}-${n}`;
    add(cls, `${D.get(cls)}; ${capHeight(v)}`);
  }
}
for (const [s, v] of STEPS.slice(1)) add(`scroll-mt-${s}`, `scroll-margin-block-start: ${v}`);
for (const [s, v] of STEPS.slice(1)) add(`scroll-pt-${s}`, `scroll-padding-block-start: ${v}`);

// Layout
add("container", "width: min(100%, var(--container-max)); margin-inline: auto; padding-inline: var(--container-padding)");
// The page model's container widths: each centres its content at a width and pads it at the page gutter. text and
// form measure the content, so the gutter is added outside it; wide and full measure the box, as container does.
add("container-text", "width: min(100%, calc(var(--max-w-text) + 2 * var(--container-padding))); margin-inline: auto; padding-inline: var(--container-padding)");
add("container-form", "width: min(100%, calc(var(--max-w-form) + 2 * var(--container-padding))); margin-inline: auto; padding-inline: var(--container-padding)");
add("container-wide", "width: min(100%, var(--container-wide)); margin-inline: auto; padding-inline: var(--container-padding)");
add("container-full", "width: 100%; margin-inline: auto; padding-inline: var(--container-padding)");
for (const d of ["block", "inline-block", "inline", "flex", "inline-flex", "grid", "inline-grid", "contents", "table-cell"]) add(d, `display: ${d}`);
for (let n = 1; n <= 12; n++) add(`grid-cols-${n}`, `grid-template-columns: repeat(${n}, minmax(0, 1fr))`);
// As many columns as fit, each at least n spacing units (and never wider than the grid): compact items two or more to
// a row where they fit, one per row where they don't (a large root on a phone).
for (const n of [32, 38, 48, 64]) add(`grid-cols-fit-${n}`, `grid-template-columns: repeat(auto-fit, minmax(min(100%, calc(var(--spacing) * ${n})), 1fr))`);
add("grid-cols-none", "grid-template-columns: none");
for (let n = 1; n <= 12; n++) add(`col-span-${n}`, `grid-column: span ${n} / span ${n}`);
add("col-span-full", "grid-column: 1 / -1");
for (let n = 1; n <= 13; n++) add(`col-start-${n}`, `grid-column-start: ${n}`);
add("col-start-auto", "grid-column-start: auto");
for (let n = 1; n <= 13; n++) add(`col-end-${n}`, `grid-column-end: ${n}`);
add("col-end-auto", "grid-column-end: auto");
for (const f of ["normal", "flex-visual", "flex-flow", "grid-rows", "grid-columns", "grid-order", "source-order"]) add(`reading-flow-${f}`, `reading-flow: ${f}`);
add("hidden", "display: none");
for (const d of ["row", "col", "row-reverse", "col-reverse"]) add(`flex-${d}`, `flex-direction: ${d.replace("col", "column")}`);
add("flex-wrap", "flex-wrap: wrap");
add("flex-nowrap", "flex-wrap: nowrap");
for (const [k, v] of [["start", "flex-start"], ["center", "center"], ["end", "flex-end"], ["between", "space-between"], ["around", "space-around"], ["evenly", "space-evenly"]]) add(`justify-${k}`, `justify-content: ${v}`);
for (const k of ["start", "center", "end", "stretch"]) add(`justify-items-${k}`, `justify-items: ${k}`);
for (const k of ["auto", "start", "center", "end", "stretch"]) add(`justify-self-${k}`, `justify-self: ${k}`);
for (const [k, v] of [["start", "flex-start"], ["center", "center"], ["end", "flex-end"], ["stretch", "stretch"], ["baseline", "baseline"]]) {
  add(`items-${k}`, `align-items: ${v}`);
  add(`self-${k}`, `align-self: ${v}`);
}
add("self-auto", "align-self: auto");
add("items-first-line", "--first-line: 1lh; align-items: flex-start");
add("flex-1", "flex: 1 1 0%");
add("flex-auto", "flex: 1 1 auto");
add("flex-none", "flex: none");
add("grow", "flex-grow: 1");
add("grow-0", "flex-grow: 0");
add("shrink", "flex-shrink: 1");
add("shrink-0", "flex-shrink: 0");
for (const p of ["static", "relative", "absolute", "fixed", "sticky"]) add(p, `position: ${p}`);
add("inset-0", "inset: 0");
add("inset-auto", "inset: auto");
add("@container", "container-type: inline-size");
for (const p of ["top", "right", "bottom", "left"]) {
  add(`${p}-0`, `${p}: 0`);
  add(`${p}-full`, `${p}: 100%`);
}
for (const [p, prop] of [["start", "inset-inline-start"], ["end", "inset-inline-end"]]) {
  add(`${p}-0`, `${prop}: 0`);
  add(`${p}-full`, `${prop}: 100%`);
}
for (let z = 0; z <= 100; z += 10) add(`z-${z}`, `z-index: ${z}`);

// Data: a mark placed by a value the markup carries as a custom property (style="--x: 20%; --h: 64%"), with Tailwind
// v4's names for reading one. The set is fixed so the examples lint can hold style to these properties only.
export const DATA_PROPS = ["--x", "--y", "--y0", "--w", "--h", "--lo", "--span", "--shape", "--anchor"];
add("start-auto", "inset-inline-start: auto");
add("end-auto", "inset-inline-end: auto");
add("start-(--x)", "inset-inline-start: var(--x)");
add("start-(--lo)", "inset-inline-start: var(--lo)");
add("bottom-(--y)", "bottom: var(--y)");
add("top-(--y)", "top: var(--y)");
add("bottom-(--y0)", "bottom: var(--y0)");
add("w-(--w)", "width: var(--w)");
add("w-(--span)", "width: var(--span)");
add("h-(--h)", "height: var(--h)");
add("clip-(--shape)", "clip-path: var(--shape)");
add("anchor-name-(--anchor)", "anchor-name: var(--anchor)");
add("position-anchor-(--anchor)", "position-anchor: var(--anchor)");
add("interest-delay-0", "interest-delay: 0s");
add("h-mark", "height: var(--space-2xs)");
add("w-mark", "width: var(--space-3xs)");
add("bg-dash", "background-image: repeating-linear-gradient(to right, currentColor 0 var(--space-3xs), transparent var(--space-3xs) calc(var(--space-3xs) * 2))");
add("mask-fade", "mask-image: linear-gradient(to bottom, black, transparent 96%)");

// Typography
// A size sets its own line height unless a leading-* class on the same element names one (as Tailwind v4 does): --_leading does not inherit.
for (const t of SIZES) add(`text-${t}`, `font-size: var(--text-${t}); line-height: var(--_leading, var(--text-${t}--line-height))`);
for (const k of KICKERS) add(`text-${k}`, `font-size: var(--${k}); line-height: calc(var(--${k}) * 1.5 - 3px); font-family: var(--kicker-font); font-weight: var(--kicker-weight); letter-spacing: var(--kicker-tracking); text-transform: var(--kicker-transform)`);
for (const r of ROLES) {
  if (KICKERS.includes(r)) continue;
  const decl = [`font-size: var(--${r})`, `line-height: var(--${r}--line-height)`, `font-weight: var(--${r}--font-weight)`, `font-family: var(--${r}--font-family)`];
  for (const p of ["letter-spacing", "text-transform", "font-style", "font-variant-ligatures"]) if (roleHas(r, p)) decl.push(`${p}: var(--${r}--${p})`);
  // A role's figures fill the spacing slot, so a numeral class beside it (text-data slashed-zero) adds to them rather than replacing them.
  // A role's figures fill their own slots (tabular-nums the spacing slot, lining-nums the figure slot), read from its
  // token, so a numeral class beside the role (text-data oldstyle-nums) replaces one slot instead of clashing.
  if (roleHas(r, "font-variant-numeric")) {
    const value = (read("packages/core/src/theme/theme.type-roles.css").match(new RegExp(`--${r}--font-variant-numeric:\\s*([^;]+);`)) || [])[1] || "";
    for (const kw of value.trim().split(/\s+/)) decl.push(`--_nums-${NUM_SLOT[kw] || "spacing"}: ${kw}`);
    decl.push(`font-variant-numeric: ${NUMS}`);
  }
  add(`text-${r}`, decl.join("; "));
}
for (const a of ["left", "center", "right", "justify", "start", "end"]) add(`text-${a}`, `text-align: ${a}`);
add("italic", "font-style: italic");
add("not-italic", "font-style: normal");
add("underline", "text-decoration-line: underline");
add("line-through", "text-decoration-line: line-through");
add("no-underline", "text-decoration-line: none");
for (const w of ["normal", "medium", "semibold", "bold", "extrabold"]) add(`font-${w}`, `font-weight: var(--font-weight-${w})`);
for (const f of ["body", "heading", "display", "mono"]) add(`font-${f}`, `font-family: var(--font-${f}); font-feature-settings: var(--font-${f}--font-feature-settings); font-variation-settings: var(--font-${f}--font-variation-settings)${f === "body" ? "" : `; --font-field: var(--font-${f})`}`);
add("font-control", "font-family: var(--font-control)");
add("font-sans", "font-family: var(--font-body); font-feature-settings: var(--font-body--font-feature-settings); font-variation-settings: var(--font-body--font-variation-settings)");
for (const l of ["none", "tight", "snug", "normal", "relaxed"]) add(`leading-${l}`, `--_leading: var(--leading-${l}); line-height: var(--leading-${l})`);
for (const t of ["tight", "normal", "wide", "widest"]) add(`tracking-${t}`, `letter-spacing: var(--tracking-${t})`);
add("uppercase", "text-transform: uppercase");
add("lowercase", "text-transform: lowercase");
add("capitalize", "text-transform: capitalize");
add("normal-case", "text-transform: none");
add("normal-nums", `${NUM_SLOTS.map((n) => `--_nums-${n}: initial`).join("; ")}; font-variant-numeric: normal`);
for (const [c, slot, v] of [["ordinal", "ordinal", "ordinal"], ["slashed-zero", "zero", "slashed-zero"], ["lining-nums", "figure", "lining-nums"], ["oldstyle-nums", "figure", "oldstyle-nums"], ["proportional-nums", "spacing", "proportional-nums"], ["tabular-nums", "spacing", "tabular-nums"], ["diagonal-fractions", "fraction", "diagonal-fractions"], ["stacked-fractions", "fraction", "stacked-fractions"]])
  add(c, `--_nums-${slot}: ${v}; font-variant-numeric: ${NUMS}`);
add("antialiased", "-webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale");
add("subpixel-antialiased", "-webkit-font-smoothing: auto; -moz-osx-font-smoothing: auto");
add("text-balance", "text-wrap: balance");
add("text-pretty", "text-wrap: pretty");

// Color
// Each property takes only the roles made for it; raw palette steps go everywhere (alpha steps on backgrounds only).
const PALETTES = [...new Set(paletteProps.map((p) => p.match(/^--([a-z]+(?:-\d)?)-1$/)).filter(Boolean).map((m) => m[1]))];
const step = (c) => PALETTES.some((p) => new RegExp(`^${p}-\\d+$`).test(c));
const alphaStep = (c) => PALETTES.some((p) => new RegExp(`^${p}-a\\d+$`).test(c));
// The state layer's wash follows the text: black under a solid's label, so hover darkens the fill and the label keeps its
// edge; a palette's step 9 under its own text, so the tint is that colour, not a grey; the text colour itself otherwise.
const washOf = (c) => {
  if (contrastStep(c) || /^on-solid(-|$)/.test(c)) return "; --_wash: var(--neutral-contrast-black)";
  const p = PALETTES.find((x) => x !== "neutral" && (c === `${x}-11` || c === `fg-${x}-weak`));
  return p ? `; --_wash: var(--${p}-9)` : "";
};
const contrastStep = (c) => PALETTES.some((p) => c === `${p}-contrast`);
const forText = (c) => step(c) || contrastStep(c) || /^(fg|on-solid)(-|$)/.test(c);
const forBg = (c) => step(c) || alphaStep(c) || /^(bg|component|solid|scrim)(-|$)/.test(c) || /-(surface|indicator|track)$/.test(c);
const forBorder = (c) => step(c) || /^border(-|$)/.test(c);
// A colour class is the property prefix plus the token name, minus the role group when it matches the prefix:
// --fg-weak is fg-weak, --bg-accent-1 is bg-accent-1, --border-weak is border-weak. --border itself is border-default,
// because border is the width class (the reset already draws borders in --border).
const isRoleToken = (c) => !step(c) && !alphaStep(c) && !/^shadow/.test(c) && !/-(surface|indicator|track)$/.test(c);
const ROLE_CLASSES = new Set();
const colorAdd = (name, c, decl) => { add(name, decl); if (isRoleToken(c)) ROLE_CLASSES.add(name); };
for (const c of COLORS) {
  if (forText(c)) colorAdd(/^fg(-|$)/.test(c) ? c : `fg-${c}`, c, `color: var(--${c})${washOf(c)}`);
  if (forBg(c)) colorAdd(/^bg(-|$)/.test(c) ? c : `bg-${c}`, c, `background-color: var(--${c})`);
  if (forBorder(c)) colorAdd(c === "border" ? "border-default" : /^border-/.test(c) ? c : `border-${c}`, c, `border-color: var(--${c})`);
}
add("fg-inherit", "color: inherit");
add("fg-current", "color: currentColor");
// White and black that stay put in both modes (the neutral contrast ends), for a face that must not invert.
for (const [n, t] of [["white", "--neutral-contrast-white"], ["black", "--neutral-contrast-black"]]) { add(`fg-${n}`, `color: var(${t})${n === "white" ? "; --_wash: var(--neutral-contrast-black)" : ""}`); add(`bg-${n}`, `background-color: var(${t})`); }
add("bg-transparent", "background-color: transparent");
add("border-transparent", "border-color: transparent");
for (let o = 0; o <= 100; o += 10) add(`opacity-${o}`, `opacity: ${o / 100}`);

// Backgrounds
add("bg-repeat", "background-repeat: repeat");
add("bg-repeat-x", "background-repeat: repeat-x");
add("bg-repeat-y", "background-repeat: repeat-y");
add("bg-no-repeat", "background-repeat: no-repeat");
add("lens", "--_lens: 1");
add("bg-page", "background-color: var(--bg-page)");
add("bg-dots", "background-image: radial-gradient(circle, currentColor var(--_dot, 1.5px), transparent calc(var(--_dot, 1.5px) + 0.75px)); background-size: var(--_dots, var(--space-sm)) var(--_dots, var(--space-sm)); background-position: center")
for (const [n, gap, dot] of [["xs", "--space-2xs", "0.75px"], ["sm", "--space-xs", "1px"], ["md", "--space-sm", "1.5px"], ["lg", "--space-md", "2px"]]) add(`bg-dots-${n}`, `--_dots: var(${gap}); --_dot: ${dot}`);
for (const s of ["cover", "contain", "auto"]) add(`bg-${s}`, `background-size: ${s}`);
for (const p of ["center", "top", "bottom", "left", "right", "left-top", "left-bottom", "right-top", "right-bottom"]) add(`bg-${p}`, `background-position: ${p.replace("-", " ")}`);
for (const a of ["fixed", "local", "scroll"]) add(`bg-${a}`, `background-attachment: ${a}`);
add("bg-clip-text", "-webkit-background-clip: text; background-clip: text");

// Borders, radius, outline, shadow
// The widest reach first, as Tailwind orders them: all four sides, then an axis, then one side, so border-0 border-t
// draws the top border whichever way the author writes it.
const WIDTHS = [["", "var(--border-width)"], ["-0", "0"], ["-2", "2px"], ["-4", "4px"]];
for (const [suf, w] of WIDTHS) add(`border${suf}`, `border-width: ${w}; --_bw: ${w === "0" ? "0px" : w}`);
for (const sides of [[["x", "inline"], ["y", "block"]], [["s", "inline-start"], ["e", "inline-end"], ["t", "top"], ["r", "right"], ["b", "bottom"], ["l", "left"]]])
  for (const [suf, w] of WIDTHS) for (const [s, p] of sides) add(`border-${s}${suf}`, `border-${p}-width: ${w}`);
for (const s of ["solid", "dashed", "dotted", "none"]) add(`border-${s}`, `border-style: ${s}`);
// Radii nest (after Affine UI): each step is one margin, times --corner-factor, from the next and the inset (margin − border) pads between
// levels, so rounded-md p-inset holds rounded-sm items concentrically, and likewise one step down anywhere. Each
// rounded-* class also hands its children the radius that runs parallel inside its own padding and border (--_nest),
// which rounded-inner reads for any other pairing. The reset sets --_inset and --_bw to 0 on every element, so they never leak from an ancestor.
// Nowind's own corners take the theme's curve where they set a radius, never through the reset: a circle or a pill in
// an author's own CSS stays round, unless it sits on an element a default already rounds (a button, a field).
const SHAPE = "corner-shape: var(--corner-shape)";
const shaped = (n, corners) => corners.map((c) => `; corner-${c}-shape: ${n === "full" ? "round" : "var(--corner-shape)"}`).join("");
// A radius utility replaces any pill or joined edge set by a recipe.
const capRadius = r => `--_cap-r: ${r}; --_cap-k: ${r === "9999px" ? "1" : "var(--corner-factor)"}; --_cap-s: initial; --_cap-e: initial`;
const nest = (cls, r, more = `; ${SHAPE}`) => add(cls, `border-radius: ${r}; ${capRadius(r)}; --_nest: max(0px, calc(${r} - var(--corner-factor) * (var(--_inset) + var(--_bw))))${more}`);
nest("rounded-none", "0px");
nest("rounded-2xs", "var(--radius-2xs)");
nest("rounded-xs", "var(--radius-xs)");
nest("rounded-sm", "var(--radius-sm)");
nest("rounded-md", "var(--radius-md)");
nest("rounded-lg", "var(--radius-lg)");
nest("rounded-xl", "var(--radius-xl)");
nest("rounded-full", "9999px", "; corner-shape: round");
// Numeric corners: rounded-4 is the control corner (rounded-sm), and each step a quarter of it, so rounded-3.5 and rounded-4.5 are the sm and lg controls' corners and follow --radius-units.
for (const n of ["1", "1.5", "2", "2.5", "3", "3.5", "4", "4.5", "5", "6"]) nest(`rounded-${n}`, `calc(var(--radius-control) * ${n} / 4)`);  // n quarters of the control corner: n spacing units at the default --radius-units, and every one follows the radius dial
add("rounded-inner", `${capRadius("var(--_nest, var(--radius-sm))")}; border-radius: var(--_nest, var(--radius-sm)); ${SHAPE}`);
for (const [n, r] of [["none", "0px"], ["2xs", "var(--radius-2xs)"], ["xs", "var(--radius-xs)"], ["sm", "var(--radius-sm)"], ["md", "var(--radius-md)"], ["lg", "var(--radius-lg)"], ["xl", "var(--radius-xl)"], ["full", "9999px"]]) {
  add(`rounded-s-${n}`, `--_cap-s: ${cap("var(--_cap-h)", r, n === "full" ? "1" : "var(--_cap-side-k)")}; border-start-start-radius: ${r}; border-end-start-radius: ${r}${shaped(n, ["start-start", "end-start"])}`);
  add(`rounded-e-${n}`, `--_cap-e: ${cap("var(--_cap-h)", r, n === "full" ? "1" : "var(--_cap-side-k)")}; border-start-end-radius: ${r}; border-end-end-radius: ${r}${shaped(n, ["start-end", "end-end"])}`);
}
// One logical corner each (Tailwind v4's names), after the sides so a corner beside rounded-* or rounded-s/e-* wins.
for (const [n, r] of [["none", "0px"], ["2xs", "var(--radius-2xs)"], ["xs", "var(--radius-xs)"], ["sm", "var(--radius-sm)"], ["md", "var(--radius-md)"], ["lg", "var(--radius-lg)"], ["xl", "var(--radius-xl)"], ["full", "9999px"]])
  for (const [c, prop] of [["ss", "start-start"], ["se", "start-end"], ["es", "end-start"], ["ee", "end-end"]]) add(`rounded-${c}-${n}`, `border-${prop}-radius: ${r}${shaped(n, [prop])}`);
// Rounded clipping without hiding overflow: a box with an aspect-ratio that clips this way still grows to fit its content.
for (const n of ["sm", "md", "lg"]) add(`clip-rounded-${n}`, `clip-path: inset(0 round var(--radius-${n}))`);
add("outline", "outline-width: var(--border-width); outline-style: solid");
add("outline-2", "outline-width: 2px; outline-style: solid");
add("outline-0", "outline-width: 0");
add("outline-none", "outline-style: none");
add("outline-offset-2", "outline-offset: 2px");
for (const s of ["solid", "dashed", "dotted"]) add(`outline-${s}`, `outline-style: ${s}`);
// A cast and a recess compose, as in Tailwind v4: each class sets its own part, and box-shadow draws both.
const SHADOW_BOX = "box-shadow: var(--_inset-shadow, 0 0 #0000), var(--_shadow, 0 0 #0000)";
for (const lv of ["xs", "sm", "md", "lg", "xl"]) add(`shadow-${lv}`, `--_shadow: var(--shadow-${lv}); ${SHADOW_BOX}`);
add("shadow", `--_shadow: var(--shadow-sm); ${SHADOW_BOX}`);
add("shadow-none", `--_shadow: 0 0 #0000; ${SHADOW_BOX}`);

// Motion (after Massimo's springs and Affine's single state change). The transition classes animate on the state
// change length and easing; duration-* and ease-* swap in a spring or curve.
const T = "transition-duration: var(--_duration, var(--motion-duration)); transition-timing-function: var(--_ease, var(--motion-easing))";
add("transition", `transition-property: color, background-color, border-color, outline-color, text-decoration-color, fill, stroke, opacity, box-shadow, transform, translate, scale, rotate; ${T}`);
add("transition-colors", `transition-property: color, background-color, border-color, outline-color, text-decoration-color, fill, stroke; ${T}`);
add("transition-opacity", `transition-property: opacity; ${T}`);
add("transition-shadow", `transition-property: box-shadow; ${T}`);
add("transition-transform", `transition-property: transform, translate, scale, rotate; ${T}`);
add("transition-all", `transition-property: all; ${T}`);
add("transition-none", "transition-property: none");
for (const d of [0, 45, 90, 180]) add(`rotate-${d}`, `rotate: ${d}deg`);
for (const d of [45, 90, 180]) add(`-rotate-${d}`, `rotate: -${d}deg`);

// Animations (Tailwind v4 names). The reset cuts them under prefers-reduced-motion.
add("animate-spin", "animation: nw-spin 1s linear infinite");
// Scroll snap, after Tailwind v4: snap-x/y/both set the axis and read --_snap (proximity unless snap-mandatory sets it).
for (const [c, axis] of [["snap-x", "x"], ["snap-y", "y"], ["snap-both", "both"]]) add(c, `scroll-snap-type: ${axis} var(--_snap, proximity)`);
add("snap-none", "scroll-snap-type: none");
add("snap-mandatory", "--_snap: mandatory");
add("snap-proximity", "--_snap: proximity");
for (const a of ["start", "center", "end"]) add(`snap-${a}`, `scroll-snap-align: ${a}`);
add("snap-align-none", "scroll-snap-align: none");
add("snap-normal", "scroll-snap-stop: normal");
add("snap-always", "scroll-snap-stop: always");
add("scroll-smooth", "scroll-behavior: smooth");
add("scroll-auto", "scroll-behavior: auto");
add("scrollbar-none", "scrollbar-width: none");
add("scrollbar-thin", "scrollbar-width: thin");
// A CSS carousel on a scroller: scroll-buttons adds previous and next keys (::scroll-button) over its inline ends,
// scroll-markers a row of dots under it (::scroll-marker-group, one ::scroll-marker per child). Browsers without them
// keep the scroller and its snapping. Styled in the generator below.
add("scroll-buttons", "anchor-name: --nw-carousel");
add("scroll-markers", "scroll-marker-group: after");
add("animate-pulse", "animation: nw-pulse 2s var(--ease-standard) infinite");
add("animate-none", "animation: none");

// Anchor positioning: a popover placed against its invoker (the implicit anchor of popovertarget), flipping when it
// would leave the screen. Where anchor positioning is missing, the popover falls back to the browser's centred box.
// Anchored popovers start flush with their trigger's edge, are at least as wide (or tall) as it, sit one 3xs gap away
// on the side facing it, and flip at the screen edge.
const ANCHOR = "position-try-fallbacks: flip-block, flip-inline; position-try-order: normal; inset: auto; margin: 0";
const BLOCK = `${ANCHOR}; margin-block: var(--space-3xs); min-inline-size: anchor-size(width)`;
const INLINE = `${ANCHOR}; margin-inline: var(--space-3xs); min-block-size: anchor-size(height)`;
add("anchor-bottom", `position-area: block-end span-inline-end; ${BLOCK}`);
add("anchor-top", `position-area: block-start span-inline-end; ${BLOCK}`);
add("anchor-end", `position-area: inline-end span-block-end; ${INLINE}`);
add("anchor-start", `position-area: inline-start span-block-end; ${INLINE}`);
add("anchor-bottom-end", `position-area: block-end span-inline-start; ${BLOCK}`);
add("anchor-center", `position-area: block-end center; ${BLOCK}`);
add("anchor-top-center", `position-area: block-start center; ${ANCHOR}; margin-block: var(--space-xs)`);
add("anchor-below", "max-width: none; max-height: none; inset: var(--shell-header-height) 0 0; margin: 0");

// The customizable select (appearance: base-select): the picker takes the theme's overlay look.
add("select-base", "appearance: base-select; align-items: center");
add("range-pair", "display: grid; align-items: center; isolation: isolate");
for (const k of ["round", "squircle", "bevel", "scoop", "notch", "square"]) {
  const edge = k === "round" ? "; --_cap-k: 1; --_cap-side-k: 1" : k === "square" ? `; ${capRadius("0px")}` : "";
  add(`corner-${k}`, `corner-shape: ${k}${edge}`);
}
add("stagger", "transition-delay: calc((sibling-index() - 1) * var(--duration-stagger)); animation-delay: calc((sibling-index() - 1) * var(--duration-stagger))");
add("scroll-state", "container-type: scroll-state");
// A table that stacks on a phone: below md each row is one item, its primary cell (data-primary, else the first) a
// line of its own and the other cells a line of supporting text after it, a gap apart, so a line that wraps starts on a cell.
add("table-stack", "border-collapse: collapse");
for (const d of ["fade", "snappy", "smooth", "bouncy"]) add(`duration-${d}`, `--_duration: var(--duration-${d}); transition-duration: var(--duration-${d})`);
for (const e of ["smooth", "snappy", "bouncy", "standard", "out", "in"]) add(`ease-${e}`, `--_ease: var(--ease-${e}); transition-timing-function: var(--ease-${e})`);
for (const ms of [75, 100, 150, 200, 300, 500, 700, 1000]) add(`duration-${ms}`, `--_duration: ${ms}ms; transition-duration: ${ms}ms`);
add("ease-linear", "--_ease: linear; transition-timing-function: linear");
add("ease-in-out", "--_ease: var(--ease-standard); transition-timing-function: var(--ease-standard)");
for (const lv of ["xs", "sm"]) add(`inset-shadow-${lv}`, `--_inset-shadow: var(--inset-shadow-${lv}); ${SHADOW_BOX}`);
add("inset-shadow-none", `--_inset-shadow: 0 0 #0000; ${SHADOW_BOX}`);

// Interaction and misc (as Prewind)
for (const c of ["auto", "default", "pointer", "wait", "text", "move", "not-allowed", "grab", "grabbing", "col-resize", "row-resize"]) add(`cursor-${c}`, `cursor: ${c}`);
add("list-none", "list-style-type: none");
add("list-disc", "list-style-type: disc");
add("list-decimal", "list-style-type: decimal");
add("list-inside", "list-style-position: inside");
add("list-outside", "list-style-position: outside");
for (const o of ["contain", "cover", "fill", "none", "scale-down"]) add(`object-${o}`, `object-fit: ${o}`);
for (const o of ["auto", "hidden", "clip", "visible", "scroll"]) {
  add(`overflow-${o}`, `overflow: ${o}`);
  add(`overflow-x-${o}`, `overflow-x: ${o}`);
  add(`overflow-y-${o}`, `overflow-y: ${o}`);
}
add("pointer-events-none", "pointer-events: none");
add("pointer-events-auto", "pointer-events: auto");
add("resize-none", "resize: none");
add("resize", "resize: both");
add("resize-y", "resize: vertical");
add("field-sizing-content", "field-sizing: content");
add("field-sizing-fixed", "field-sizing: fixed");
add("resize-x", "resize: horizontal");
for (const [d, p, u] of [["w", "width", "vw"], ["h", "height", "vh"]]) {
  add(`${d}-0`, `${p}: 0`);
  add(`${d}-auto`, `${p}: auto`);
  add(`${d}-full`, `${p}: 100%${d === "h" ? "; --_cap-h: var(--_inner-h, var(--control-height))" : ""}`);
  add(`${d}-screen`, `${p}: 100${u}`);
  add(`${d}-fit`, `${p}: fit-content`);
  add(`${d}-max`, `${p}: max-content`);
}
for (const [d, p, u] of [["min-w", "min-width", "vw"], ["max-w", "max-width", "vw"], ["min-h", "min-height", "vh"], ["max-h", "max-height", "vh"]]) {
  add(`${d}-0`, `${p}: 0`);
  add(`${d}-full`, `${p}: 100%`);
  add(`${d}-screen`, `${p}: 100${u}`);
}
for (const [d, p] of [["h", "height"], ["min-h", "min-height"], ["max-h", "max-height"]]) {
  for (const u of ["dvh", "svh", "lvh"]) add(`${d}-${u}`, `${p}: 100${u}`);
}
for (const [f, v] of [["1/2", "50%"], ["1/3", "33.333333%"], ["2/3", "66.666667%"], ["1/4", "25%"], ["3/4", "75%"], ["1/5", "20%"], ["2/5", "40%"], ["3/5", "60%"], ["4/5", "80%"]]) {
  add(`w-${f}`, `width: ${v}`);
  add(`basis-${f}`, `flex-basis: ${v}`);
}
add("basis-full", "flex-basis: 100%");
add("basis-auto", "flex-basis: auto");
add("basis-0", "flex-basis: 0%");
add("max-w-none", "max-width: none");
add("max-h-none", "max-height: none");
add("overscroll-contain", "overscroll-behavior: contain");
add("max-w-text", "max-width: var(--max-w-text)");
add("max-w-prose", "max-width: var(--max-w-text)");
add("max-w-form", "max-width: var(--max-w-form)");
add("max-w-container", "max-width: var(--container-max)");
for (const w of ["xs", "sm", "md", "lg", "xl", "2xl", "3xl", "4xl", "5xl", "6xl", "7xl"]) add(`max-w-${w}`, `max-width: var(--container-${w})`);
// The control ladder in plain numeric classes (xs to xl): a control set with one trims its label.
const LADDER_NUM = ["6", "7", "8", "9", "10", "11"];
const TRIM_H = LADDER_NUM.flatMap((n) => [`h-${n}`, `min-h-${n}`]), TRIM_ALL = [...TRIM_H, ...LADDER_NUM.map((n) => `size-${n}`)];

for (const k of ["ps-0", "pe-0"]) { const v = D.get(k); D.delete(k); D.set(k, v); }  // late, so an icon side pads nothing beside any px-*

// Container levels (after Affine UI): padding and gaps by what a box is, not by a size. A bordered level pads by its
// level minus the border, as Affine does, so content lands on the same line with or without a border.
const LEVEL_PAD = {
  surface: "calc(var(--surface-padding) - var(--border-width))",
  dialog: "calc(var(--dialog-padding) - var(--border-width))",
  region: "var(--region-padding)",
  page: "var(--page-margin)",
};
LEVEL_PAD.inset = "var(--inset)";
for (const [lv, v] of Object.entries(LEVEL_PAD)) {
  add(`p-${lv}`, `padding: ${v}; --_inset: ${v}`);
  add(`px-${lv}`, `padding-inline: ${v}`);
  add(`py-${lv}`, `padding-block: ${v}`);
  add(`pt-${lv}`, `padding-top: ${v}`);
  add(`pb-${lv}`, `padding-bottom: ${v}`);
}
// The inset also pads one inline side: a row whose start is text (padded ps-4) and whose end is a round key held at the inset.
add("gap-inset", "gap: var(--inset)");
add("ps-inset", "padding-inline-start: var(--inset)");
add("pe-inset", "padding-inline-end: var(--inset)");
add("gap-field", "gap: var(--field-gap)");
add("gap-row", "gap: var(--row-gap)");
add("gap-group", "gap: var(--group-gap)");
add("gap-section", "gap: var(--section-gap)");
const LEVEL_STACK = { field: "var(--field-gap)", row: "var(--row-gap)", group: "var(--group-gap)", section: "var(--section-gap)" };
for (const [lv, v] of Object.entries(LEVEL_STACK)) add(`space-y-${lv}`, `--_space-y: ${v}`);
add("gap-page", "gap: var(--page-margin)");
add("mt-section", "margin-top: var(--section-gap)");
add("mb-section", "margin-bottom: var(--section-gap)");

// Page grid and app shell (after Affine UI).
add("gap-grid", "gap: var(--grid-gutter)");
add("gap-x-grid", "column-gap: var(--grid-gutter)");
add("p-grid-inset", "padding: var(--grid-inset)");
add("px-grid", "padding-inline: var(--grid-margin-regular)");
add("px-grid-compact", "padding-inline: var(--grid-margin-compact)");
add("w-sidebar", "width: var(--shell-sidebar-width)");
add("w-rail", "width: var(--shell-rail-width)");
add("h-header", "min-height: var(--shell-header-height)");
add("min-h-header", "min-height: var(--shell-header-height)");
add("top-header", "top: var(--shell-header-height)");
add("scroll-pt-header", "scroll-padding-block-start: var(--shell-header-height)");
add("h-below-header", "height: calc(100dvh - var(--shell-header-height))");
add("h-command", "height: min(var(--shell-command-height), calc(100dvh - var(--shell-header-height)))");
add("max-h-below-header", "max-height: calc(100dvh - var(--shell-header-height))");
add("max-w-measure", "max-width: var(--shell-measure)");

// Tiers (after Affine's space tiers): each is a scope with its own font size and spacing multiplier.
add("text-chrome", "font-size: var(--text-chrome); line-height: var(--leading-snug)");
add("tier-product", "--tier: 1; --tier-text: 0px; font-size: var(--text-base)");
add("tier-content", "--tier: var(--tier-content); --tier-text: var(--tier-content-text); font-size: var(--text-base)");
add("tier-brand", "--tier: var(--tier-brand); --tier-text: var(--tier-brand-text); font-size: var(--text-base)");
add("gap-px", "gap: var(--border-width)");
add("icon", "display: inline-flex; align-items: center; justify-content: center; flex: none; box-sizing: border-box; container-type: size; line-height: 1");
add("caret", "font-size: var(--icon-sm)");
add("icon-xl", "width: calc(3 * var(--icon-box)); height: calc(3 * var(--icon-box))");
add("icon-line", "width: max(var(--first-line), var(--icon-box)); height: max(var(--first-line), var(--icon-box))");
add("mark-sm", "--_mark: var(--mark-sm)");
add("mark-md", "--_mark: var(--mark-md)");
add("mark-lg", "--_mark: var(--mark-lg)");
for (const s of ["none", "text", "all", "auto"]) add(`select-${s}`, `user-select: ${s}`);
for (const t of ["auto", "none", "pan-x", "pan-y"]) add(`touch-${t}`, `touch-action: ${t}`);
for (const a of ["baseline", "top", "middle", "bottom", "text-top", "text-bottom"]) add(`align-${a}`, `vertical-align: ${a}`);
add("visible", "visibility: visible");
add("invisible", "visibility: hidden");
for (const w of ["normal", "nowrap", "pre", "pre-wrap", "pre-line"]) add(`whitespace-${w}`, `white-space: ${w}`);
add("break-normal", "overflow-wrap: normal; word-break: normal");
add("break-words", "overflow-wrap: break-word");
add("wrap-anywhere", "overflow-wrap: anywhere");
add("break-all", "word-break: break-all");
add("truncate", "overflow: hidden; text-overflow: ellipsis; white-space: nowrap");
add("aspect-square", "aspect-ratio: 1 / 1");
add("aspect-video", "aspect-ratio: 16 / 9");
add("aspect-2/1", "aspect-ratio: 2 / 1");
add("aspect-auto", "aspect-ratio: auto");
add("backdrop-blur-xs", "backdrop-filter: blur(4px)");
add("backdrop-blur-sm", "backdrop-filter: blur(8px)");
add("backdrop-blur", "backdrop-filter: blur(8px)");
add("backdrop-blur-md", "backdrop-filter: blur(12px)");
add("backdrop-blur-lg", "backdrop-filter: blur(16px)");
add("backdrop-blur-none", "backdrop-filter: none");
add("sr-only", "position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border-width: 0");
add("not-sr-only", "position: static; width: auto; height: auto; margin: 0; overflow: visible; clip: auto; white-space: normal");
add("appearance-none", "appearance: none");
add("debug", "outline: 1px dashed red");
add("revert", "all: revert");

// The role set (the Medium set): a role class names a decision a raw step can't. Colour roles come for the
// palettes with a job (neutral, accent-1 the brand, and the four statuses), one ladder each, with only the rungs a UI
// reaches for; accent-2 to 4 are decorative and use raw steps. The tokens behind every retired class stay.
const JOB = ["accent-1", "danger", "warning", "success", "info"];
const RETIRED_RUNGS = JOB.flatMap((p) => [`bg-${p}-strong`, `bg-component-${p}-strong`, `fg-${p}-subtle`, `fg-${p}-strong`, `border-${p}-weak`, `border-${p}-strong`]);
const RETIRED = new Set([
  ...[...D.keys()].filter((c) => (ROLE_CLASSES.has(c) && /accent-[234]/.test(c) && !/-contrast$/.test(c)) || /^bg-.*-(surface|indicator|track)$/.test(c)),
  ...RETIRED_RUNGS,
  "text-display-lg", "text-display-md", "text-body-lg", "text-footnote", "text-quote", "text-mono", "text-kicker-lg",
  ...["surface", "dialog", "region"].flatMap((l) => [`pt-${l}`, `pb-${l}`]),
  "mt-section", "mb-section", "min-h-header",
]);
for (const c of RETIRED) { D.delete(c); ROLE_CLASSES.delete(c); }

// ---- Variants (Prewind's rules) ----
const esc = (c) => c.replace(/[:./@()]/g, (ch) => `\\${ch}`).replace(/^(\d)/, (d) => `\\3${d} `);
const rule = (sel, decl) => `  .${esc(sel)} { ${decl}; }`;
const ROLE_COLORS = colorProps.filter((p) => !/^--shadow/.test(p) && !/-(surface|indicator|track)$/.test(p)).map((p) => p.slice(2));
// Raw steps of the interactive palettes take hover and state variants too, so an example can be written in primitives only.
// The raw steps that take hover and state variants: the steps a control or item moves between (surfaces 1–5 and solids
// 9–10, text 11–12 and contrast, borders 6–8) in neutral, accent-1 and danger, plus neutral text 1 and 6 (text on an inverse
// band, bg-neutral-12). The state class covers tints elsewhere.
const STEP_STATES = /^(bg-neutral-1[12]|bg-(neutral|accent-1|danger)-([1-5]|9|10|a[2-5])|fg-(neutral|accent-1|danger)-(11|12|contrast)|fg-neutral-[16]|border-(neutral|accent-1|danger)-[6-8]|(bg|fg)-(white|black))$/;
const HOVER = [...D.keys()].filter((c) => ROLE_CLASSES.has(c) || STEP_STATES.test(c) || /^(fg|bg)-(inherit|current|transparent)$/.test(c) || /^opacity-|^cursor-/.test(c));
const LAYOUT = [...D.keys()].filter((c) => c !== "items-first-line" && /^(block|inline-block|inline|flex|inline-flex|grid|inline-grid|contents|table-cell|hidden|flex-(row|col)(-reverse)?|flex-wrap|flex-nowrap|justify-|items-|self-|text-(left|center|right|justify|start|end)$|col-(span|start|end)-|reading-flow-|w-(\d\/\d|full|auto|fit|sidebar|rail)$|(max-)?w-(1[2-9]|[2-9]\d)$|max-w-(none|full|screen|text|prose|form|container|measure)$|(start|end|inset)-(0|auto)$|basis-|gap-|p[xy]?-|grow$|shrink(-0)?$|m[se]-(0|auto)$)/.test(c));
// Container queries cover the classes that change a component's own layout; breakpoints cover the page's (LAYOUT).
const CQ_LAYOUT = LAYOUT.filter((c) => /^(block|inline-block|inline|flex|inline-flex|grid|hidden|flex-(row|col)(-reverse)?|flex-wrap|flex-nowrap|grid-cols-|col-(span|start|end)-|basis-|gap-|items-|justify-|text-(start|center|end)$)/.test(c));
const geometryCss = read("packages/core/src/theme/theme.geometry.css");
const BREAKPOINTS = [...geometryCss.matchAll(/--breakpoint-([\w]+):\s*(\d+)px/g)].map((m) => [m[1], Number(m[2])]);
const CONTAINERS = [...geometryCss.matchAll(/--container-(sm|md|lg|xl|2xl):\s*(\d+)px/g)].map((m) => [m[1], Number(m[2])]);

// Element defaults, in their own layer after the reset: buttons, fields, checks, sliders, links, labels and table cells
// get styled defaults. Every value reads a token with a fallback (var(--button-radius, var(--radius-sm))): the
// tokens are left undeclared, so setting one anywhere (:root or any region) takes effect, and the fallback
// resolves at the element, following scopes and tiers. All selectors are :where(), so any utility class wins.
// packages/core/generated/nowind.defaults.manifest.json lists every token, its fallback and its use.
const DEFAULT_TOKENS = [
  ["button-height", "var(--control-height)", "Button block size, for a button whose classes set no height (h-*, min-h-*, size-* or a recipe)"],
  ["button-padding", caps, "Button text insets from its height, radius and corner factor"],
  ["button-gap", "var(--gutter)", "Gap between a button's glyph and label when the glyph isn't an icon cell (an .icon spaces itself, so a button holding one has no gap)"],
  ["button-radius", "var(--radius-sm)", "Button corner"],
  ["button-border", "transparent", "Button border colour (the width is the border width)"],
  ["button-bg", "var(--neutral-a2)", "Button fill"],
  ["button-bg-hover", "var(--neutral-a5)", "Button fill on hover"],
  ["button-bg-active", "var(--neutral-a6)", "Button fill while pressed"],
  ["button-fg", "var(--fg)", "Button text"],
  ["button-weight", "var(--font-weight-medium)", "Button text weight"],
  ["button-primary-bg", "var(--bg-inverse)", "Submit button fill (type=submit)"],
  ["button-primary-bg-hover", "var(--neutral-11)", "Submit button fill on hover"],
  ["button-primary-fg", "var(--fg-inverse)", "Submit button text"],
  ["field-font", "var(--font-field)", "Text input face (the control face with a caret as tall as its line)"],
  ["field-height", "var(--control-height)", "Text input and select block size, for one whose classes set no height and that isn't drawn bare (p-0, border-0) in a field box"],
  ["field-width", "100%", "Text input, select and textarea inline size"],
  ["field-padding", caps, "Field text insets from its height, radius and corner factor"],
  ["field-padding-block", "var(--margin)", "Textarea block padding"],
  ["field-radius", "var(--radius-sm)", "Field corner"],
  ["field-bg", "var(--neutral-a2)", "Field fill: a translucent wash, a step darker than whatever it sits on, so a field reads by its fill"],
  ["field-border", "transparent", "Field border colour, on a bare field and on one drawn with border-transparent: none at rest (the border keeps its width, so the size never moves); hover and an invalid value colour it. var(--neutral-9) draws an edge that shows, initial takes it back in a region, transparent keeps the border away on hover and under more contrast too"],
  ["field-border-hover", "var(--neutral-7)", "Field border colour on hover: the edge's own when only --field-border is set"],
  ["field-border-invalid", "var(--border-danger)", "Field border colour once the user leaves it invalid"],
  ["check-size", "var(--mark-md)", "Checkbox, radio, switch and slider size"],
  ["check-accent", "var(--bg-inverse)", "Checked fill of a checkbox or radio"],
  ["link-color", "var(--fg-accent-1-weak)", "Link text"],
  ["link-color-hover", "var(--fg-accent-1)", "Link text on hover"],
  ["link-underline-offset", "0.15em", "Link underline offset"],
  ["label-size", "var(--text-sm)", "Field label size"],
  ["label-weight", "var(--font-weight-semibold)", "Field label weight"],
  ["label-gap", "var(--space-3xs)", "Space below a field label that has no class (a classed label is spaced by its stack)"],
  ["cell-padding", "var(--space-sm)", "Table cell inline padding"],
  ["cell-padding-block", "var(--space-xs)", "Table cell block padding"],
  ["cell-padding-edge", "calc(var(--cell-padding, var(--space-sm)) + var(--spacing))", "Inline padding at the table's edges (the first cell's start, the last cell's end): one spacing unit more than --cell-padding, 5 units by default, as the examples' ps-5 and pe-5. A cell under a rowspan counts as first by its place in its row"],
  ["cell-border", "var(--border-weak)", "Rule under each table row but the last"],
  ["table-width", "100%", "Width of a classless table"],
  ["section-gap", "var(--space-xl)", "Space before each section of a classless main after the first"],
  ["header-gap", "var(--space-sm)", "Space between the parts of a classless page header"],
  ["icon-button-size", "var(--control-height)", "Side of a square icon button (a labelled button holding only an icon)"],
  ["icon-button-glyph", "var(--icon-md)", "Glyph size in a square icon button"],
  ["page-width", "var(--container-max)", "Widest a classless main region grows"],
  ["page-padding", "var(--page-margin)", "Padding around a classless main region"],
  ["flow-gap", "var(--space-md)", "Space between blocks in a classless main, article, section or dialog, and in a prose scope (.prose or [data-prose])"],
  ["prose-heading-gap", "var(--space-xl)", "Space above a heading that follows a block in a prose scope"],
  ["list-indent", "var(--space-md)", "Inline start padding of a list in a prose scope"],
  ["list-gap", "var(--space-3xs)", "Space between the items of a list, and above a nested list, in a prose scope"],
  ["quote-padding", "var(--space-sm)", "Inline start padding of a blockquote in a prose scope, or with no class in a classless main, article, section or dialog"],
  ["quote-border", "var(--border-weak)", "The rule beside a blockquote"],
  ["quote-color", "var(--fg-weak)", "A blockquote's text colour"],
  ["pre-padding", "var(--space-sm)", "Padding of a pre in a prose scope, or with no class in a classless main, article, section or dialog"],
  ["pre-radius", "var(--radius-sm)", "Corner of a pre"],
  ["pre-bg", "var(--neutral-a2)", "Fill of a pre"],
  ["code-bg", "var(--neutral-a3)", "Fill of inline code (code outside a pre) in a prose scope"],
  ["caption-color", "var(--fg-weak)", "Text colour of a figcaption in a prose scope"],
  ["form-gap", "var(--space-sm)", "Space between the parts of a classless form"],
  ["form-width", "var(--max-w-form)", "Widest a classless form grows"],
  ["button-row-gap", "var(--space-xs)", "Space between the buttons of a classless row"],
  ["modal-padding", "var(--dialog-padding)", "Dialog padding"],
  ["modal-radius", "var(--radius-lg)", "Dialog corner"],
  ["modal-width", "var(--max-w-form)", "Widest a dialog grows"],
  ["modal-shadow", "var(--shadow-xl)", "Dialog shadow"],
  ["modal-bg", "var(--bg)", "Dialog fill"],
  ["alert-padding", "var(--space-xs) var(--space-sm)", "Alert padding (role alert, status or note)"],
  ["alert-radius", "var(--radius-md)", "Alert corner"],
  ["help-size", "var(--text-sm)", "Help text size (small)"],
  ["help-color", "var(--fg-weak)", "Help text colour (small)"],
  ["segment-bg", "var(--neutral-a2)", "Segmented group fill (role group holding aria-pressed buttons)"],
  ["segment-pressed-bg", "var(--neutral-contrast-white)", "A pressed segment's fill"],
  ["segment-pressed-fg", "var(--neutral-contrast-black)", "A pressed segment's text"],
];
// A field's border on hover, and both under more contrast: --field-border is the edge at rest, and hover never weakens it.
const EDGE_HOVER = "var(--field-border-hover, var(--field-border, var(--neutral-7)))", EDGE_MORE = "var(--field-border, var(--neutral-9))", EDGE_MORE_HOVER = "var(--field-border-hover, var(--field-border, var(--neutral-10)))";
const MORE = "(prefers-contrast: more)";
const DT = Object.fromEntries(DEFAULT_TOKENS.map(([t, f]) => [t, `var(--${t}, ${f})`]));
const DR = "";  // the defaults apply everywhere; each selector is :where(), so any class wins
const TEXT_INPUT = 'input:not([type="checkbox"], [type="radio"], [type="range"], [type="color"], [type="file"], [type="button"], [type="submit"], [type="reset"], [type="image"], [type="hidden"])';
const BUTTONS = 'button:not(select > button), input[type="button"], input[type="submit"], input[type="reset"]';  // a select's own button belongs to the select
// A control whose classes size it (h-8, min-h-6, size-8, h-full, a recipe) takes no default height, so a default never
// outgrows its own; nor does an input drawn bare inside a field box (p-0 or border-0). Any other control keeps one.
const HAS_HEIGHT = [classPrefix("h"), '[class*="min-h-"]', '[class*="size-"]', '[class*="btn"]', '[class*="segment"]', '[class*="field"]', '[class~="tab"]', '[class~="menu-item"]', '[class~="select"]', '[class~="select-sm"]', '[class~="select-lg"]'].join(", ");
const BARE_INPUT = ['[class~="p-0"]', '[class~="border-0"]'].join(", ");
// What a person presses, sets or reads as a name takes the control face; a paragraph inside one keeps the body's.
// A link at a control's height is a button to look at, so it takes the control face too; a link in text keeps the text's.
const LINKED = ["6", "7", "8", "9"].flatMap((n) => [`.h-${n}`, `.min-h-${n}`, `.size-${n}`]).join(", ");
const NAMED = 'button, select, textarea, input, label, legend, summary, th, [role="button"], [role="tab"], [role="option"], [role^="menuitem"]';
const DEFAULTS_CSS = [
  `:where(${BUTTONS}) { --_cap-h: ${DT["button-height"]}; --_cap-r: ${DT["button-radius"]}; display: inline-flex; align-items: center; justify-content: center; gap: ${DT["button-gap"]}; padding-inline: ${DT["button-padding"]}; border: var(--border-width) solid ${DT["button-border"]}; border-radius: ${DT["button-radius"]}; corner-shape: var(--corner-shape); background-color: ${DT["button-bg"]}; color: ${DT["button-fg"]}; font-weight: ${DT["button-weight"]}; }`,
  `:where(${BUTTONS}):where(:not(${HAS_HEIGHT})) { min-block-size: ${DT["button-height"]}; }`,
  `:where(${BUTTONS}):where(:has(> .icon)) { gap: 0; }`,
  `@media (hover: hover) { :where(${BUTTONS}):where(:not(:disabled)):hover { background-color: ${DT["button-bg-hover"]}; } }`,
  `:where(${BUTTONS}):where(:not(:disabled)):active { background-color: ${DT["button-bg-active"]}; }`,
  `:where(button[type="submit"], input[type="submit"]) { background-color: ${DT["button-primary-bg"]}; color: ${DT["button-primary-fg"]}; }`,
  `@media (hover: hover) { :where(button[type="submit"], input[type="submit"]):where(:not(:disabled)):hover { background-color: ${DT["button-primary-bg-hover"]}; } }`,
  `:where(button[type="submit"], input[type="submit"]):where(:not(:disabled)):active { background-color: ${DT["button-primary-bg-hover"]}; }`,
  `:where(${BUTTONS}):disabled { opacity: 0.5; cursor: not-allowed; }`,
  `:where(${NAMED}) { font-family: var(--font-control); }`,
  `:where(a:is(${LINKED})) { font-family: var(--font-control); }`,
  `:where(${NAMED}) :where(p) { font-family: var(--font-body); }`,
  `:where(${TEXT_INPUT}) { font-family: ${DT["field-font"]}; }`,
  `:where(${TEXT_INPUT}, select:not([multiple], [size])) { padding-inline: ${DT["field-padding"]}; }`,
  `:where(${TEXT_INPUT}, select:not([multiple], [size])):where(:not(${HAS_HEIGHT}, ${BARE_INPUT})) { min-block-size: ${DT["field-height"]}; }`,
  `:where(textarea) { padding-block: ${DT["field-padding-block"]}; padding-inline: ${DT["field-padding"]}; }`,
  `:where(${TEXT_INPUT}, select, textarea) { --_cap-h: ${DT["field-height"]}; --_cap-r: ${DT["field-radius"]}; inline-size: ${DT["field-width"]}; border-radius: ${DT["field-radius"]}; corner-shape: var(--corner-shape); border-color: ${DT["field-border"]}; background-color: ${DT["field-bg"]}; }`,
  `:where(.cursor-text) > :where(${TEXT_INPUT}, textarea) { border-radius: 0; }`,
  `@media (hover: hover) { :where(${TEXT_INPUT}, select, textarea):where(:not(:disabled)):hover { border-color: ${EDGE_HOVER}; } }`,
  `@media ${MORE} { :where(${TEXT_INPUT}, select, textarea) { border-color: ${EDGE_MORE}; } }`,
  `@media (hover: hover) and ${MORE} { :where(${TEXT_INPUT}, select, textarea):where(:not(:disabled)):hover { border-color: ${EDGE_MORE_HOVER}; } }`,
  `:where(${TEXT_INPUT}, select, textarea):user-invalid { border-color: ${DT["field-border-invalid"]}; }`,
  `:where(input[type="checkbox"], input[type="radio"], input[type="range"]) { --_mark: ${DT["check-size"]}; }`,
  `@media (forced-colors: none) { :where(input[type="checkbox"]:indeterminate, input[type="checkbox"]:checked, input[type="radio"]:checked) { background: ${DT["check-accent"]}; border-color: ${DT["check-accent"]}; } }`,
  `:where(a:not([class])) { color: ${DT["link-color"]}; text-underline-offset: ${DT["link-underline-offset"]}; }`,
  `@media (hover: hover) { :where(a:not([class])):hover { color: ${DT["link-color-hover"]}; } }`,
  `:where(label:not(:has(input[type="checkbox"], input[type="radio"])):not(:is(input[type="checkbox"], input[type="radio"]) + label)) { display: block; font-size: ${DT["label-size"]}; line-height: var(--text-sm--line-height); font-weight: ${DT["label-weight"]}; }`,
  `:where(label:not([class]):not(:has(input[type="checkbox"], input[type="radio"])):not(:is(input[type="checkbox"], input[type="radio"]) + label)) { margin-block-end: ${DT["label-gap"]}; }`,
  `:where(th, td) { padding: ${DT["cell-padding-block"]} ${DT["cell-padding"]}; border-block-end: var(--border-width) solid ${DT["cell-border"]}; text-align: start; }`,
  `:where(table > tr:last-child, tbody:last-child > tr:last-child, tfoot > tr:last-child) > :where(th, td) { border-block-end-width: 0; }`,
  `:where(th, td):where(:first-child) { padding-inline-start: ${DT["cell-padding-edge"]}; }`,
  `:where(th, td):where(:last-child) { padding-inline-end: ${DT["cell-padding-edge"]}; }`,
  `:where(th) { font-size: var(--text-sm); font-weight: var(--font-weight-medium); color: var(--fg-weak); }`,
  `:where(main:not([class])) { display: block; max-inline-size: ${DT["page-width"]}; margin-inline: auto; padding: ${DT["page-padding"]}; }`,
  `:where(main, article, section, dialog):where(:not([class])) > :where(* + *) { margin-block-start: ${DT["flow-gap"]}; }`,
  `:where(main:not([class])) > :where(* + section) { margin-block-start: ${DT["section-gap"]}; }`,
  `@scope (.prose, [data-prose]) to (:not(.prose, [data-prose])[class] > *) {`,
  `  :where(* + :is(p, ul, ol, dl, pre, blockquote, figure, table, hr, details, div, section, aside, img, video, iframe)) { margin-block-start: ${DT["flow-gap"]}; }`,
  `  :where(* + :is(h1, h2, h3, h4, h5, h6)) { margin-block-start: ${DT["prose-heading-gap"]}; }`,
  `  :where(:is(h1, h2, h3, h4, h5, h6) + *) { margin-block-start: ${DT["flow-gap"]}; }`,
  `  :where(ul, ol):where(:not([class], [role="list"])) { padding-inline-start: ${DT["list-indent"]}; }`,
  `  :where(li + li, li > :is(ul, ol)) { margin-block-start: ${DT["list-gap"]}; }`,
  `  :where(img, video):where(:not([class])) { max-inline-size: 100%; block-size: auto; }`,
  `  :where(blockquote:not([class])) { padding-inline-start: ${DT["quote-padding"]}; border-inline-start: calc(var(--border-width) * 2) solid ${DT["quote-border"]}; color: ${DT["quote-color"]}; }`,
  `  :where(pre:not([class])) { padding: ${DT["pre-padding"]}; border-radius: ${DT["pre-radius"]}; corner-shape: var(--corner-shape); background-color: ${DT["pre-bg"]}; font-size: var(--text-sm); overflow-x: auto; }`,
  `  :where(:not(pre) > code:not([class])) { padding-inline: 0.25em; border-radius: var(--radius-xs); corner-shape: var(--corner-shape); background-color: ${DT["code-bg"]}; font-size: 0.9em; }`,
  `  :where(figcaption:not([class])) { margin-block-start: var(--space-2xs); font-size: var(--text-sm); color: ${DT["caption-color"]}; }`,
  `}`,
  `:where(main, article, section, dialog):where(:not([class])) > :where(blockquote:not([class])) { padding-inline-start: ${DT["quote-padding"]}; border-inline-start: calc(var(--border-width) * 2) solid ${DT["quote-border"]}; color: ${DT["quote-color"]}; }`,
  `:where(main, article, section, dialog):where(:not([class])) > :where(pre:not([class])) { padding: ${DT["pre-padding"]}; border-radius: ${DT["pre-radius"]}; corner-shape: var(--corner-shape); background-color: ${DT["pre-bg"]}; font-size: var(--text-sm); overflow-x: auto; }`,
  `:where(body, main):where(:not([class])) > :where(header:not([class])) { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: ${DT["header-gap"]}; }`,
  `:where(table:not([class])) { inline-size: ${DT["table-width"]}; }`,
  `:where(div:not([class]):has(> table:only-child)) { overflow-x: auto; }`,
  `:where(button[aria-label]:not([class]):has(> :is(i, svg):only-child)) { inline-size: ${DT["icon-button-size"]}; padding-inline: 0; }`,
  `:where(button[aria-label]:not([class])) > :where(i:only-child) { font-size: ${DT["icon-button-glyph"]}; line-height: 1; }`,
  `:where(form:not([class])) { display: grid; justify-items: start; gap: ${DT["form-gap"]}; max-inline-size: ${DT["form-width"]}; }`,
  `:where(form:not([class])) > :where(*) { margin-block-start: 0; }`,
  `:where(form:not([class])) > :where(div:not([class], [role]), [role="alert"], [role="status"], [role="note"]) { justify-self: stretch; }`,
  `:where(form:not([class])) > :where(label:not([class])) { margin-block-end: 0; }`,
  `:where(div:not([class], [role]):has(> :is(button, input[type="submit"], input[type="button"])):not(:has(> :not(button, input[type="submit"], input[type="button"], input[type="reset"], a)))) { display: flex; flex-wrap: wrap; gap: ${DT["button-row-gap"]}; }`,
  `:where(dialog) :where(div:not([class], [role]):has(> :is(button, input[type="submit"])):not(:has(> :not(button, input[type="submit"], input[type="button"], input[type="reset"], a)))) { justify-content: flex-end; }`,
  `:where(dialog) { margin: auto; }`,
  `:where(dialog:not([class])) { padding: ${DT["modal-padding"]}; inline-size: calc(100% - 2 * var(--space-md)); max-inline-size: ${DT["modal-width"]}; border: 0; border-radius: ${DT["modal-radius"]}; corner-shape: var(--corner-shape); background-color: ${DT["modal-bg"]}; color: var(--fg); box-shadow: ${DT["modal-shadow"]}; }`,
  `:where(dialog:not([class])) > :where(h1, h2, h3, h4) { font-size: var(--text-lg); line-height: var(--text-lg--line-height); font-weight: var(--font-weight-semibold); }`,
  `:where([role="alert"], [role="status"], [role="note"]):where(:not([class])) { padding: ${DT["alert-padding"]}; border: var(--border-width) solid var(--_tone-border, var(--info-6)); border-radius: ${DT["alert-radius"]}; corner-shape: var(--corner-shape); background-color: var(--_tone-soft, var(--info-3)); }`,
  `:where([role="alert"]:not([class])) { --_tone-soft: var(--danger-3); --_tone-border: var(--danger-6); }`,
  `:where([role="note"]:not([class])) { --_tone-soft: var(--neutral-2); --_tone-border: var(--neutral-6); }`,
  `:where(small:not([class])) { font-size: ${DT["help-size"]}; line-height: var(--text-sm--line-height); color: ${DT["help-color"]}; }`,
  `:where(div:not([class])) > :where(input, select, textarea) + :where(small:not([class])) { display: block; margin-block-start: var(--space-3xs); }`,
  `:where([role="group"]:not([class]):has(> button[aria-pressed])) { display: inline-flex; align-items: center; min-block-size: var(--control-height); border: 2px solid transparent; border-radius: var(--radius-sm); corner-shape: var(--corner-shape); background-color: ${DT["segment-bg"]}; }`,
  `:where([role="group"]:not([class])) > :where(button[aria-pressed]) { align-self: stretch; min-block-size: 0; --_cap-h: calc(var(--control-height) - 4px); --_cap-r: max(0px, calc(var(--radius-sm) - var(--corner-factor) * 2px)); padding-inline: ${caps}; border: 0; border-radius: var(--_cap-r); corner-shape: var(--corner-shape); background-color: transparent; color: var(--fg-weak); }`,
  `:where([role="group"]:not([class])) > :where(button[aria-pressed="true"]) { background-color: ${DT["segment-pressed-bg"]}; color: ${DT["segment-pressed-fg"]}; }`,
  `@media (hover: hover) { :where([role="group"]:not([class])) > :where(button[aria-pressed="false"]):hover { background-color: var(--neutral-a5); } }`,
  `:where(button, [role="alert"], [role="status"], [role="note"])[data-tone="danger"] { --_tone-solid: var(--danger-9); --_tone-solid-hover: var(--danger-10); --_tone-on: var(--danger-contrast); --_tone-soft: var(--danger-3); --_tone-border: var(--danger-6); }`,
  `:where(button, [role="alert"], [role="status"], [role="note"])[data-tone="accent"] { --_tone-solid: var(--accent-1-9); --_tone-solid-hover: var(--accent-1-10); --_tone-on: var(--accent-1-contrast); --_tone-soft: var(--accent-1-3); --_tone-border: var(--accent-1-6); }`,
  `:where(button, [role="alert"], [role="status"], [role="note"])[data-tone="success"] { --_tone-solid: var(--success-9); --_tone-solid-hover: var(--success-10); --_tone-on: var(--success-contrast); --_tone-soft: var(--success-3); --_tone-border: var(--success-6); }`,
  `:where(button, [role="alert"], [role="status"], [role="note"])[data-tone="warning"] { --_tone-solid: var(--warning-9); --_tone-solid-hover: var(--warning-10); --_tone-on: var(--warning-contrast); --_tone-soft: var(--warning-3); --_tone-border: var(--warning-6); }`,
  `:where(button, [role="alert"], [role="status"], [role="note"])[data-tone="info"] { --_tone-solid: var(--info-9); --_tone-solid-hover: var(--info-10); --_tone-on: var(--info-contrast); --_tone-soft: var(--info-3); --_tone-border: var(--info-6); }`,
  `:where(button, [role="alert"], [role="status"], [role="note"])[data-tone="neutral"] { --_tone-solid: var(--neutral-a2); --_tone-solid-hover: var(--neutral-a3); --_tone-on: var(--fg); --_tone-soft: var(--neutral-2); --_tone-border: var(--neutral-6); }`,
  `:where(button[data-tone]) { background-color: var(--_tone-solid, ${DT["button-bg"]}); color: var(--_tone-on, ${DT["button-fg"]}); }`,
  `@media (hover: hover) { :where(button[data-tone]):where(:not(:disabled)):hover { background-color: var(--_tone-solid-hover, ${DT["button-bg-hover"]}); } }`,
  `:where(button[data-tone]):where(:not(:disabled)):active { background-color: var(--_tone-solid-hover, ${DT["button-bg-active"]}); }`,
  linkedDefaults(BUTTONS, TEXT_INPUT, [
    ["media", BREAKPOINTS, LAYOUT],
    ["container", CONTAINERS, CQ_LAYOUT],
  ].map(([kind, sizes, names]) => ({
    kind, sizes, displays: names.filter(name => D.get(name).startsWith("display:") && name !== "hidden"),
    selector: name => "." + esc(name),
  }))),
].map((r) => "  " + r).join("\n");

// The focus ring is the main accent, which hardly shows on an accent band: what sits on one takes the black that stays put
// in both modes. It is set on a band's children, not on the band, since an accent button's own ring lies on what is
// behind it, and an opaque neutral ground or an overlay on the band puts the accent ring back. An overlay that is a band
// itself is a band, so the bands come last.
const RING = "var(--_ring, var(--border-accent-1-strong))";
// One rule a class: a recipe copies a whole rule for the one class it holds (recipes.mjs).
const rings = (l, ring) => l.map((s) => `  :where(${s}) > :where(*) { --_ring: ${ring}; }`).join("\n");
const BANDS = [1, 2, 3, 4].flatMap((n) => [`.bg-accent-${n}-9`, `.bg-accent-${n}-10`]);
const GROUNDS = [...Array.from({ length: 13 }, (_, n) => `.bg-neutral-${n}`), ".bg-page", ".bg-white", ".bg-black"];
const ROLE_BAND = /^bg-solid-accent-\d(-strong)?$/, ROLE_GROUND = /^bg(-strong|-component(-weak|-strong)?|-solid(-strong)?|-inverse)?$/;  // the roles pack's own
const reset = `@layer nowind.reset {
  :where(*, *::before, *::after) { box-sizing: border-box; border-width: 0; border-style: solid; border-color: var(--border); --_inset: 0px; --_bw: 0px; --_cap-h: var(--control-height); --_cap-r: 0px; --_cap-k: var(--corner-factor); --_cap-side-k: var(--corner-factor); --_cap-s: initial; --_cap-e: initial; --_cap: ${cap("var(--_cap-h)", "var(--_cap-r)", "var(--_cap-k)")}; }
  :where(hr) { block-size: 0; border-block-start-width: var(--border-width); color: inherit; }
  :where(input:not([type="checkbox"], [type="radio"], [type="range"], [type="color"], [type="file"], [type="button"], [type="submit"], [type="reset"], [type="image"], [type="hidden"]), textarea, select) { border-width: var(--border-width); border-color: var(--border-weak); }
  :where(button, select, input) { white-space: nowrap; }
  :where(a, button, summary, input, select, textarea, label, [role="button"], [role="tab"], [role="option"], [role="menuitem"], [role="switch"]) { transition-property: color, background-color, border-color, outline-color, text-decoration-color, fill, stroke, opacity, box-shadow, translate, scale, rotate; transition-duration: var(--motion-duration); transition-timing-function: var(--motion-easing); }
  :where(*) { margin: 0; }
  :where(.cursor-text) > :where(${TEXT_INPUT}) { margin-inline-start: -1px; text-indent: 1px; }
  :where(button) { padding: 0; background-color: transparent; }
  :where(legend) { padding: 0; }
  :where(:not(select):is(${TRIM_ALL.map((c) => "." + c).join(", ")})) > :where(:not(.icon, input, select, textarea)), :where(td, th):where(${TRIM_H.map((c) => "." + c).join(", ")}):not(:has(> *)) { text-box: trim-both cap alphabetic; }
  :where(:not(select):is(${TRIM_ALL.map((c) => "." + c).join(", ")})) > :where(.truncate) { padding-block: var(--truncate-bleed); margin-block: calc(-1 * var(--truncate-bleed)); }

  :where(html:not(.light, .dark, [data-color-mode])) { color-scheme: light dark; }
  :where(html) {
    interpolate-size: allow-keywords;
    -webkit-text-size-adjust: none;
    text-size-adjust: none;
    hanging-punctuation: first last;
    tab-size: 4;
    scrollbar-gutter: stable;
    accent-color: var(--bg-inverse);
    caret-color: var(--fg-accent-1-weak);
  }
  @media (prefers-reduced-motion: no-preference) {
    :where(html) { scroll-behavior: smooth; }
    :where(dialog, [popover]), :where(dialog, [popover])::backdrop { transition-property: opacity, display, overlay; transition-duration: var(--duration-fade); transition-timing-function: var(--ease-out); transition-behavior: allow-discrete; }
    :where(dialog:not([open], :popover-open), [popover]:not(:popover-open, [open])), :where(dialog:not([open], :popover-open), [popover]:not(:popover-open, [open]))::backdrop { opacity: 0; }
    @starting-style {
      :where(dialog[open], :popover-open), :where(dialog[open], :popover-open)::backdrop { opacity: 0; }
    }
    :where(details)::details-content { block-size: 0; overflow: clip; overflow-clip-margin: 4px; transition-property: block-size, content-visibility; transition-duration: var(--duration-fade); transition-timing-function: var(--ease-out); transition-behavior: allow-discrete; }
    :where(details[open])::details-content { block-size: auto; }
  }

  :where(body) {
    min-block-size: 100dvh;
    background: var(--bg-page);
    color: var(--fg);
    font-family: var(--font-body);
    font-feature-settings: var(--font-body--font-feature-settings);
    font-variation-settings: var(--font-body--font-variation-settings);
    font-size: var(--text-base);
    line-height: var(--text-base--line-height);
    font-synthesis: none;
    -webkit-font-smoothing: antialiased;
    -moz-osx-font-smoothing: grayscale;
  }

  :where(h1, h2, h3, h4, h5, h6) { text-wrap: balance; overflow-wrap: break-word; }
  :where(h1:not(${SIZED})) { font-size: var(--heading-xl); line-height: var(--heading-xl--line-height); font-weight: var(--heading-xl--font-weight); font-family: var(--heading-xl--font-family); letter-spacing: var(--heading-xl--letter-spacing); }
  :where(h2:not(${SIZED})) { font-size: var(--heading-lg); line-height: var(--heading-lg--line-height); font-weight: var(--heading-lg--font-weight); font-family: var(--heading-lg--font-family); letter-spacing: var(--heading-lg--letter-spacing); }
  :where(h3:not(${SIZED})) { font-size: var(--heading-md); line-height: var(--heading-md--line-height); font-weight: var(--heading-md--font-weight); font-family: var(--heading-md--font-family); letter-spacing: var(--heading-md--letter-spacing); }
  :where(h4:not(${SIZED})) { font-size: var(--heading-sm); line-height: var(--heading-sm--line-height); font-weight: var(--heading-sm--font-weight); font-family: var(--heading-sm--font-family); }
  :where(h5:not(${SIZED})) { font-size: var(--title); line-height: var(--title--line-height); font-weight: var(--title--font-weight); font-family: var(--title--font-family); }
  :where(h6:not(${SIZED})) { font-size: var(--title-sm); line-height: var(--title-sm--line-height); font-weight: var(--title-sm--font-weight); font-family: var(--title-sm--font-family); }
  :where(p, li, figcaption, blockquote, dd) { text-wrap: pretty; overflow-wrap: break-word; }

  :where(img, picture, video, canvas, svg, iframe) { display: block; max-inline-size: 100%; }
  :where(img, video) { block-size: auto; }
  :where(img) { font-style: italic; background-repeat: no-repeat; background-size: cover; shape-margin: 1rem; }
  :where(svg:not([fill])) { fill: currentColor; }

  :where(input, button, textarea, select) { font: inherit; color: inherit; letter-spacing: inherit; word-spacing: inherit; }

  :where(input[type="checkbox"], input[type="radio"]) {
    --_mark: var(--mark-md);
    appearance: none;
    display: inline-grid;
    place-content: center;
    flex: none;
    box-sizing: border-box;
    inline-size: var(--_mark);
    block-size: var(--_mark);
    margin: 0;
    vertical-align: middle;
    border: var(--border-width) solid var(--border);
    background: var(--bg);
    cursor: pointer;
    transition: background-color var(--motion-duration) var(--motion-easing), border-color var(--motion-duration) var(--motion-easing);
  }
  :where(input[type="checkbox"]) { border-radius: calc(var(--mark-corner) * var(--_mark)); corner-shape: var(--corner-shape); }
  :where(input[type="radio"]) { border-radius: 50%; corner-shape: round; }
  :where(input[type="checkbox"], input[type="radio"]):where(:not(:disabled)):hover { border-color: var(--neutral-11); }
  :where(input[type="checkbox"], input[type="radio"])::before {
    content: "";
    background: var(--fg-inverse);
    transform: scale(0);
    transition: transform var(--duration-snappy) var(--ease-snappy);
  }
  :where(input[type="checkbox"])::before {
    inline-size: calc(var(--_mark) * 0.6);
    block-size: calc(var(--_mark) * 0.6);
    clip-path: polygon(14% 44%, 0 65%, 50% 100%, 100% 16%, 80% 0%, 43% 62%);
  }
  :where(input[type="checkbox"]:indeterminate)::before { clip-path: inset(40% 10%); transform: scale(1); }
  :where(input[type="radio"])::before { inline-size: calc(var(--_mark) * 0.4); block-size: calc(var(--_mark) * 0.4); border-radius: 50%; corner-shape: round; }
  :where(input[type="checkbox"]:indeterminate, input[type="checkbox"]:checked, input[type="radio"]:checked) { background: var(--bg-inverse); border-color: var(--bg-inverse); }
  :where(input[type="checkbox"], input[type="radio"]):checked::before { transform: scale(1); }

  :where(input[type="checkbox"][role="switch"]) {
    inline-size: calc(2 * var(--_mark) - 4 * var(--border-width));
    border-radius: 9999px; corner-shape: round;
    place-content: center start;
    background: var(--component-strong);
  }
  :where(input[type="checkbox"][role="switch"])::before {
    inline-size: calc(var(--_mark) - 4 * var(--border-width));
    block-size: calc(var(--_mark) - 4 * var(--border-width));
    margin-inline-start: var(--border-width);
    border-radius: 50%; corner-shape: round;
    clip-path: none;
    background: var(--bg);
    box-shadow: var(--shadow-xs);
    transform: none;
  }
  :where(input[type="checkbox"][role="switch"]):checked::before {
    transform: translateX(calc(var(--_mark) - 4 * var(--border-width)));
    background: var(--fg-inverse);
  }
  :where(input[type="checkbox"], input[type="radio"], input[type="range"]):disabled { opacity: 0.5; cursor: not-allowed; }

  :where(input[type="range"]) {
    --_mark: var(--mark-md);
    --_track: max(calc((var(--_mark) - var(--range-track-cut)) / var(--range-track-parts)), var(--border-width));
    --_thumb: var(--_mark);
    appearance: none;
    block-size: var(--_mark);
    margin: 0;
    background: transparent;
    overflow-x: clip;
    cursor: pointer;
  }
  :where(input[type="range"])::-webkit-slider-runnable-track { block-size: var(--_track); border-radius: 9999px; corner-shape: round; background: var(--component-strong); }
  :where(input[type="range"])::-moz-range-track { block-size: var(--_track); border-radius: 9999px; corner-shape: round; background: var(--component-strong); }
  :where(input[type="range"])::-moz-range-progress { block-size: var(--_track); border-radius: 9999px; corner-shape: round; background: var(--bg-inverse); }
  :where(input[type="range"])::-webkit-slider-thumb {
    appearance: none;
    inline-size: var(--_thumb);
    block-size: var(--_thumb);
    margin-block-start: calc((var(--_track) - var(--_thumb)) / 2);
    border: 0;
    border-image: linear-gradient(transparent calc(50% - var(--_track) / 2), var(--bg-inverse) 0 calc(50% + var(--_track) / 2), transparent 0) 0 0 0 1 / 0 0 0 100vw / 0 0 0 100vw;
    border-radius: 50%; corner-shape: round;
    background: var(--bg);
    box-shadow: inset 0 0 0 var(--border-width) var(--border-strong), var(--shadow-xs);
  }
  :where(input[type="range"]:dir(rtl))::-webkit-slider-thumb { border-image-slice: 0 1 0 0; border-image-width: 0 100vw 0 0; border-image-outset: 0 100vw 0 0; }
  :where(input[type="range"][aria-orientation="vertical"]) { writing-mode: vertical-lr; direction: rtl; overflow: clip; }
  :where(input[type="range"][aria-orientation="vertical"])::-webkit-slider-thumb { border-image: linear-gradient(90deg, transparent calc(50% - var(--_track) / 2), var(--bg-inverse) 0 calc(50% + var(--_track) / 2), transparent 0) 0 0 1 0 / 0 0 100vh 0 / 0 0 100vh 0; }
  :where(input[type="range"])::-moz-range-thumb {
    box-sizing: border-box;
    inline-size: var(--_thumb);
    block-size: var(--_thumb);
    border: var(--border-width) solid var(--border-strong);
    border-radius: 50%; corner-shape: round;
    background: var(--bg);
    box-shadow: var(--shadow-xs);
  }
  :where(textarea) { field-sizing: content; resize: vertical; }
  :where(textarea:not([rows])) { min-block-size: 6lh; }
  :where(input[type="color"])::-webkit-color-swatch-wrapper { padding: 0; border-radius: inherit; corner-shape: inherit; }
  :where(input[type="color"])::-webkit-color-swatch { border: 0; border-radius: inherit; corner-shape: inherit; }
  :where(input[type="color"])::-moz-color-swatch { border: 0; border-radius: inherit; corner-shape: inherit; }
  :where(input[type="file"]) { max-inline-size: 100%; color: var(--fg-weak); }
  :where(input[type="file"])::file-selector-button { font: inherit; font-weight: var(--title-sm--font-weight); color: var(--fg); min-block-size: var(--control-height); padding-inline: var(--control-padding); margin-inline-end: var(--gutter); border: var(--border-width) solid transparent; border-radius: var(--radius-control); corner-shape: var(--corner-shape); background: var(--neutral-a2); cursor: pointer; transition: background-color var(--motion-duration) var(--motion-easing); }
  :where(input[type="file"])::file-selector-button:hover { background: var(--neutral-a3); }
  :where(progress, meter) { appearance: none; display: inline-block; inline-size: 100%; block-size: calc(var(--space-3xs) * 2); border: 0; border-radius: 9999px; corner-shape: round; background: var(--component-strong); overflow: hidden; vertical-align: middle; }
  :where(input)::-webkit-calendar-picker-indicator { box-sizing: border-box; inline-size: var(--icon-box); block-size: var(--icon-box); margin: 0; padding: calc((var(--icon-box) - var(--icon-md)) / 2); opacity: 0.7; cursor: pointer; }
  :where(progress)::-webkit-progress-bar { background: var(--component-strong); border-radius: 9999px; corner-shape: round; }
  :where(progress)::-webkit-progress-value { background: var(--bg-inverse); border-radius: 9999px; corner-shape: round; transition: inline-size var(--motion-duration) var(--motion-easing); }
  :where(progress)::-moz-progress-bar { background: var(--bg-inverse); border-radius: 9999px; corner-shape: round; }
  :where(progress:indeterminate) { background: linear-gradient(var(--bg-inverse) 0 0) 0 / 33% 100% no-repeat var(--component-strong); animation: nw-progress 1.5s var(--ease-standard) infinite alternate; }
  :where(progress:indeterminate)::-webkit-progress-bar { background: transparent; }
  :where(progress:indeterminate)::-moz-progress-bar { background: transparent; }
  @keyframes nw-progress { to { background-position-x: 100%; } }
  @supports selector(::-webkit-meter-bar) { :where(meter) { background: none; } }
  :where(meter)::-webkit-meter-bar { block-size: 100%; border: 0; border-radius: 9999px; corner-shape: round; background: var(--component-strong); }
  :where(meter)::-webkit-meter-optimum-value { background: var(--solid-success); border-radius: 9999px; corner-shape: round; }
  :where(meter)::-webkit-meter-suboptimum-value { background: var(--solid-warning); border-radius: 9999px; corner-shape: round; }
  :where(meter)::-webkit-meter-even-less-good-value { background: var(--solid-danger); border-radius: 9999px; corner-shape: round; }
  :where(meter:-moz-meter-optimum)::-moz-meter-bar { background: var(--solid-success); border-radius: 9999px; corner-shape: round; }
  :where(meter:-moz-meter-sub-optimum)::-moz-meter-bar { background: var(--solid-warning); border-radius: 9999px; corner-shape: round; }
  :where(meter:-moz-meter-sub-sub-optimum)::-moz-meter-bar { background: var(--solid-danger); border-radius: 9999px; corner-shape: round; }
  :where(button, [role="button"], label[for], select, summary) { cursor: pointer; }
  :where(:disabled) { cursor: not-allowed; }

  :where(a:not([class])) { color: var(--fg-accent-1-weak); text-decoration-thickness: from-font; text-underline-offset: 0.15em; text-decoration-skip-ink: auto; }
  :where(a:not([class]):hover) { color: var(--fg-accent-1); }

${rings(["dialog", "[popover]", ...GROUNDS], "initial")}
${rings(BANDS, "var(--neutral-contrast-black)")}
  :where(:focus-visible) { outline: 2px solid ${RING}; outline-offset: 2px; }
  :where(input:not([type="checkbox"], [type="radio"], [type="range"], [type="color"], [type="file"], [type="button"], [type="submit"], [type="reset"], [type="image"]), textarea, select):focus-visible { outline-offset: -1px; }
  :where(.cursor-text:focus-within) { outline: 2px solid ${RING}; outline-offset: -1px; }
  :where(:is(button, a).px-0.border-0.bg-transparent:focus-visible) { outline: none; position: relative; }
  :where(:is(button, a).px-0.border-0.bg-transparent:focus-visible)::before { content: ""; position: absolute; inset: 0 calc(-1.5 * var(--spacing)); border-radius: var(--radius-sm); corner-shape: var(--corner-shape); outline: 2px solid ${RING}; pointer-events: none; }
  :where(:is(button, a).px-0.border-0.bg-transparent:focus-visible:has(> .icon:first-child))::before { inset-inline-start: calc(-1.5 * var(--spacing)); }
  :where(:is(button, a).px-0.border-0.bg-transparent:focus-visible:has(> .icon:last-child))::before { inset-inline-end: calc(-1 * var(--spacing)); }
  :where(.cursor-text) :where(input, select, textarea):focus-visible { outline: none; }
  :where(:target) { scroll-margin-block: 5ex; }
  :where([hidden]:not([hidden="until-found"])) { display: none !important; }

  :where(ul, ol)[role="list"] { list-style: none; padding: 0; }
  :where(table) { border-collapse: collapse; }
  :where(td, th) { --_nums-spacing: tabular-nums; font-variant-numeric: var(--_nums-ordinal, ) var(--_nums-zero, ) var(--_nums-figure, ) var(--_nums-spacing, ) var(--_nums-fraction, ); }
  :where(code, kbd, samp, pre) { font-family: var(--font-mono); font-feature-settings: var(--font-mono--font-feature-settings); font-variation-settings: var(--font-mono--font-variation-settings); font-size: var(--code); }
  :where(code, kbd, samp, pre, .font-mono) { hanging-punctuation: none; }
  :where(kbd) { letter-spacing: var(--tracking-widest); text-indent: var(--tracking-widest); }
  :where(pre) { white-space: pre-wrap; }
  :where(:not(pre) > code) { white-space: nowrap; }

  :where(dialog, [popover]) { color: inherit; font: inherit; }
  dialog::backdrop { background: var(--scrim); }
  :where(mark) { background: var(--component-warning); color: inherit; }
  ::selection { background: var(--accent-1-a5); color: var(--fg); }
  ::placeholder { color: var(--neutral-10); opacity: 1; }

  @media (forced-colors: active) {
    :where(button, [role="button"], [role="tab"], summary, [popover], dialog) { outline: 1px solid ButtonText; outline-offset: -1px; }
    :where(input:not([type="checkbox"], [type="radio"], [type="range"], [type="color"], [type="file"], [type="button"], [type="submit"], [type="reset"], [type="image"]), textarea, select):focus-visible { outline: 2px solid Highlight; outline-offset: 0; }
    :where([aria-selected="true"], [aria-pressed="true"], [aria-current]:not([aria-current="false"])) { outline: 2px solid Highlight; outline-offset: -2px; }
    :where(input[type="checkbox"], input[type="radio"]) { forced-color-adjust: none; border-color: CanvasText; background: Canvas; }
    :where(input[type="checkbox"]:indeterminate, input[type="checkbox"]:checked, input[type="radio"]:checked) { border-color: Highlight; background: Highlight; }
    :where(input[type="checkbox"], input[type="radio"])::before { background: HighlightText; }
    :where(input[type="checkbox"][role="switch"])::before { background: CanvasText; }
    :where(input[type="checkbox"][role="switch"]):checked::before { background: HighlightText; }
    :where(input[type="range"]) { forced-color-adjust: none; }
    :where(progress, meter) { forced-color-adjust: none; background: Canvas; outline: 1px solid CanvasText; }
    :where(progress:indeterminate) { background: linear-gradient(Highlight 0 0) 0 / 33% 100% no-repeat Canvas; }
    :where(progress)::-webkit-progress-value { background: Highlight; }
    :where(progress)::-moz-progress-bar { background: Highlight; }
    :where(meter)::-webkit-meter-optimum-value, :where(meter)::-webkit-meter-suboptimum-value, :where(meter)::-webkit-meter-even-less-good-value { background: Highlight; }
    :where(meter)::-moz-meter-bar { background: Highlight; }
    :where(input[type="file"])::file-selector-button { border-color: ButtonText; }
    :where(input[type="range"])::-webkit-slider-runnable-track { background: CanvasText; }
    :where(input[type="range"])::-moz-range-track { background: CanvasText; }
    :where(input[type="range"])::-webkit-slider-thumb { background: Canvas; border: 1px solid CanvasText; border-image: none; box-shadow: none; }
    :where(input[type="range"])::-moz-range-thumb { background: Canvas; border-color: CanvasText; }
  }

  @media (prefers-reduced-motion: reduce) {
    :where(progress:indeterminate) { background-size: 100% 100%; opacity: 0.5; }
    :where(*, *::before, *::after) {
      animation-duration: 0.01ms !important;
      animation-iteration-count: 1 !important;
      transition-duration: 0.01ms !important;
      animation-delay: 0s !important;
      transition-delay: 0s !important;
      scroll-behavior: auto !important;
    }
  }
}
`;

// Every Nowind layer sits under one nowind layer, so a page's own reset, defaults or styles layer never merges with one of them.
const ORDER = "@layer nowind.theme, nowind.packs, nowind.reset, nowind.defaults, nowind.styles, nowind.recipes, nowind.utilities;\n";
const out = [];
out.push(ORDER);
// Normalize unitless zero from radius overrides to a length before using it in clamp().
out.push('@property --_cap-r { syntax: "<length>"; inherits: false; initial-value: 0px; }\n');
out.push("@property --_wash { syntax: \"*\"; inherits: false; }\n");
out.push("@property --_leading { syntax: \"*\"; inherits: false; }\n");
// The audit reads the winning utility on the control, never on its ancestors.
out.push("@property --_responsive-x { syntax: \"*\"; inherits: false; }\n");
out.push("@property --_responsive-y { syntax: \"*\"; inherits: false; }\n");
out.push("@property --first-line { syntax: \"<length>\"; inherits: true; initial-value: 0px; }\n");
out.push(reset);
out.push(`\n@layer nowind.defaults {\n${DEFAULTS_CSS}\n}\n`);
out.push("@layer nowind.utilities {");
add("state", "isolation: isolate");
for (const [c, d] of D) out.push(rule(c, d));
// The same for the roles pack's grounds: the reset may name only classes the core ships.
for (const c of D.keys()) {
  if (ROLE_BAND.test(c)) out.push(`  :where(.${c}) > :where(*) { --_ring: var(--neutral-contrast-black); }`);
  else if (ROLE_GROUND.test(c)) out.push(`  :where(.${c}) > :where(*) { --_ring: initial; }`);
}
// A field's edge: --field-border (the defaults' input token) reaches a field drawn with classes too, one that rests on
// border-transparent, so a page or a region turns the edge on in one place. Someone who asks for more contrast gets it.
// A box around a field is one by its cursor or by the border it takes with the focus; a field inside a box has the box's edge.
const BOX = [".cursor-text", `.${esc("focus-within:border-accent-1-8")}`];
const FIELD = `:where(:is(${TEXT_INPUT}, select, textarea):not(${BOX.map((b) => `${b} *`).join(", ")}), ${BOX.join(", ")})`;
out.push(`  ${FIELD}.border-transparent { border-color: var(--field-border, transparent); }`);
out.push(`  @media ${MORE} { ${FIELD}.border-transparent { border-color: ${EDGE_MORE}; } }`);

// State layer (after Material's): .state lays a wash of the text colour over the element, under its content, at the
// --state-* opacity for each state, so one class gives any element, in any palette, hover, focus, selected and
// pressed states. position: relative sits in :where() so a position class still wins.
out.push(`  :where(.state) { position: relative; }`);
out.push(`  .state::after { content: ""; position: absolute; inset: calc(-1 * var(--_bw, 0px)); z-index: -1; border-radius: inherit; corner-shape: inherit; --_wash: inherit; --_bw: inherit; background-color: var(--_wash, currentColor); opacity: 0; pointer-events: none; transition-property: opacity; ${T}; }`);
out.push(`  @media (hover: hover) { .state:hover::after { opacity: var(--state-hover); } }`);
out.push(`  .state:focus-visible::after { opacity: var(--state-focus); }`);
out.push(`  .state:is([aria-selected="true"], [aria-pressed="true"], [aria-expanded="true"], [aria-current]:not([aria-current="false"]), :has(:checked))::after { opacity: var(--state-selected); }`);
out.push(`  .state:active::after { opacity: var(--state-active); }`);
out.push(`  .state:is(:disabled, [aria-disabled="true"])::after { opacity: 0; }`);
out.push(`  .focus\\:not-sr-only:focus, .focus-visible\\:not-sr-only:focus-visible { position: static; width: auto; height: auto; margin: 0; overflow: visible; clip: auto; white-space: normal; }`);
out.push("  :where(.icon) { width: var(--icon-box); height: var(--icon-box); }");
out.push(linkedIcons(), linkedControls("contracts"));
out.push("  .icon::before { font-size: 100cqmin; }");
out.push("  .icon > svg { width: 100%; height: 100%; fill: currentColor; }");
out.push("  .items-first-line > .icon { height: var(--first-line); }");
out.push("  .list-none::-webkit-details-marker { display: none; }");
out.push("  @keyframes nw-spin { to { rotate: 360deg; } }");
out.push("  @keyframes nw-pulse { 50% { opacity: 0.5; } }");
out.push("  .cursor-text:has(> .select-base) { anchor-name: --nw-field; anchor-scope: --nw-field; }");
out.push("  .cursor-text > .select-base::picker(select) { position-anchor: --nw-field; }");
out.push("  .select-base::picker(select) { appearance: base-select; position-area: block-end span-inline-end; position-try-fallbacks: flip-block; position-try-order: most-block-size; inset: auto; margin: 0; margin-block: var(--space-3xs); min-inline-size: anchor-size(width); padding: var(--inset); border: var(--border-width) solid var(--border-weak); border-radius: calc(var(--_option-r, var(--radius-sm)) + var(--corner-factor) * (var(--inset) + var(--border-width))); corner-shape: var(--corner-shape); background: var(--bg); box-shadow: var(--shadow-lg); }");
// The picker's options follow the select's size on the control ladder (h-7, h-9; h-8 is the default), and the picker's
// corner nests theirs: an option's corner plus the picker's padding and border.
out.push("  .select-base.h-7 { --_option-h: calc(var(--spacing) * 7); --_option-r: calc(var(--radius-control) * 3.5 / 4); }");
out.push("  .select-base.h-9 { --_option-h: calc(var(--spacing) * 9); --_option-r: calc(var(--radius-control) * 4.5 / 4); }");
out.push("  .select-base:open::picker(select) { display: flex; flex-direction: column; gap: var(--inset); }");  // only while open: a display on the closed picker would show it
out.push(`  .select-base option { display: flex; align-items: center; gap: var(--gutter); min-block-size: var(--_option-h, var(--control-height)); padding-inline: max(0px, calc(var(--control-icon-padding) - var(--inset) - var(--border-width))) ${cap("var(--_option-h, var(--control-height))", "var(--_option-r, var(--radius-sm))")}; border: var(--border-width) solid transparent; border-radius: var(--_option-r, var(--radius-sm)); corner-shape: var(--corner-shape); }`);
out.push("  .select-base optgroup { font-size: var(--text-sm); line-height: var(--text-sm--line-height); font-weight: var(--font-weight-medium); color: var(--fg-weak); }");
// Undo the group heading's smaller type. A linked option must resolve em
// lengths in the same type as the select, including inside a local scope.
out.push("  .select-base optgroup option { font-size: var(--_option-font, var(--text-base)); line-height: var(--_option-line, var(--text-base--line-height)); font-weight: var(--font-weight-normal); }");
out.push("  .select-base optgroup option:not(:disabled, :checked) { color: var(--fg); }");
out.push("  .select-base option::checkmark { content: \"\"; flex: none; inline-size: var(--icon-box); block-size: var(--icon-sm); background: currentColor; mask: var(--glyph-check) center / var(--icon-sm) no-repeat; }");
// WebKit paints the value the field shows with its option's own rules, so a state's paint leaves that copy out.
out.push("  .select-base option:is(:hover, :focus-visible):not(selectedcontent *) { background: var(--component-weak); outline: none; }");
out.push("  .caret::before, .select-base::picker-icon { content: \"\"; flex: none; inline-size: var(--icon-sm); block-size: var(--icon-sm); background: currentColor; mask: var(--glyph-caret) center / contain no-repeat; transition: rotate var(--motion-duration) var(--motion-easing); }");
out.push("  .select-base { min-inline-size: 0; }");
// Two range inputs over one track, the lowest and the highest: the pair draws the track and the fill from --lo and --span,
// each input lets the pointer through except at its handle, and the focused one lies on top. Both inputs fill the same
// place, so the focus ring goes round the handle, not the input; nothing clips it at the track's ends.
out.push("  .range-pair { --_track: max(calc((var(--mark-md) - var(--range-track-cut)) / var(--range-track-parts)), var(--border-width)); }");
out.push("  .range-pair::before, .range-pair::after, .range-pair > input { grid-area: 1 / 1; }");
out.push("  .range-pair::before, .range-pair::after { content: \"\"; block-size: var(--_track); border-radius: 9999px; corner-shape: round; background: var(--component-strong); }");
out.push("  .range-pair::after { margin-inline-start: var(--lo, 0%); inline-size: var(--span, 100%); background: var(--bg-inverse); }");
out.push("  .range-pair:has(> input:disabled)::before, .range-pair:has(> input:disabled)::after { opacity: 0.5; }");
out.push("  .range-pair > input { z-index: 1; min-inline-size: 0; overflow: visible; pointer-events: none; }");
out.push("  .range-pair > input:focus { z-index: 2; }");
out.push("  .range-pair > input:focus-visible { outline: none; }");
for (const thumb of ["-webkit-slider-thumb", "-moz-range-thumb"]) out.push(`  .range-pair > input:focus-visible::${thumb} { outline: 2px solid ${RING}; outline-offset: 2px; }`);
out.push("  .range-pair > input::-webkit-slider-runnable-track { background: transparent; }");
out.push("  .range-pair > input::-moz-range-track, .range-pair > input::-moz-range-progress { background: transparent; }");
out.push("  .range-pair > input::-webkit-slider-thumb { border-image: none; pointer-events: auto; }");
out.push("  .range-pair > input::-moz-range-thumb { pointer-events: auto; }");
out.push("  @media (forced-colors: active) { .range-pair::before, .range-pair::after { forced-color-adjust: none; background: CanvasText; } .range-pair::after { background: Highlight; } }");
// A base select's own minimum block size (24px in Chromium) and block padding would hold it above h-6 at a small root, taller than its
// height class; under :where so a min-h- utility still wins.
out.push("  :where(.select-base) { min-block-size: 0; padding-block: 0; }");
// The browser sets 0.5em between a base select's value and its picker icon; the icon box already holds the glyph off the text, so the gap is half the gutter.
out.push("  .select-base { gap: calc(var(--gutter) / 2); }");
out.push("  .select-base::picker-icon { color: var(--fg-weak); align-self: stretch; inline-size: auto; block-size: auto; aspect-ratio: 1; mask-size: calc(var(--spacing) * 4); margin-inline: auto 0; }");  // an icon cell as tall as the select inside its border, so the caret centres where a button's trailing cell does; the glyph is the small step, the text's size, at every control size
out.push("  :is([open] > summary, [aria-expanded=\"true\"]) .caret::before, .select-base:open::picker-icon { rotate: 180deg; }");
out.push("  :root[data-lens=\"on\"] .lens { -webkit-backdrop-filter: var(--_lens-filter, url(#nowind-lens)) saturate(1.8) brightness(1.05); backdrop-filter: var(--_lens-filter, url(#nowind-lens)) saturate(1.8) brightness(1.05); }");
out.push("  .select-base option:checked:not(selectedcontent *) { background: var(--bg-inverse); color: var(--fg-inverse); }");
{
  const md = BREAKPOINTS.find(([b]) => b === "md")[1];
  const P = ":is(td[data-primary], tr:not(:has(> [data-primary])) > td:first-child)";
  out.push(`  @media (width < ${md}px) {`);
  out.push("    .table-stack, .table-stack > tbody { display: block; }");
  out.push("    .table-stack > thead { position: absolute; inline-size: 1px; block-size: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }");
  out.push("    .table-stack > tbody > tr { display: flex; flex-wrap: wrap; align-items: center; column-gap: calc(var(--spacing) * 4); row-gap: var(--spacing); padding: calc(var(--spacing) * 3) calc(var(--spacing) * 5); }");
  out.push("    .table-stack > tbody > tr:not(:last-child) { border-block-end: var(--border-width) solid var(--neutral-2); }");
  out.push("    .table-stack > tbody > tr > td { display: block; padding: 0; border: 0; color: var(--neutral-11); font-size: var(--text-sm); line-height: var(--text-sm--line-height); white-space: normal; }");
  out.push(`    .table-stack > tbody > tr > td${P} { order: -1; flex-basis: 100%; color: var(--neutral-12); font-size: var(--text-base); line-height: var(--text-base--line-height); font-weight: var(--font-weight-medium); }`);
  out.push("    .table-stack > tbody > tr > td:empty { display: none; }");
  out.push("  }");
}
// A spinning icon turns its glyph, not its box: the glyph sits on the font's metrics a hair off the box's centre, so
// turning the box makes it wobble. The glyph's own em square turns about its centre.
out.push("  .icon.animate-spin { animation: none; }");
// The carousel's keys and dots. A key is a round control on the scroller's inline end, anchored to it; a dot is a
// nested-size mark, the accent when its slide is the current one. A parent scopes the anchor, so carousels don't share it.
// A CSS carousel's keys and dots. Placement is here: the keys float over the scroller's inline ends, anchored to its
// middle, where the neighbouring slides peek in (slides take 3/4 of the row), so they sit over a slide's edge, not its content. Their
// look is the carousel contract's (packages/components/components/carousel.json, pseudo): each is built from another contract's
// recipe (the keys from Button at size icon), with a class set per state and a glyph, so they follow the button recipe.
out.push("  :where(:has(> .scroll-buttons)) { anchor-scope: --nw-carousel; }");
out.push("  .scroll-buttons::scroll-button(*) { position: absolute; position-anchor: --nw-carousel; top: anchor(center); translate: 0 -50%; box-sizing: border-box; display: inline-flex; align-items: center; justify-content: center; padding: 0; border-style: solid; line-height: 1; transition: opacity var(--motion-duration) var(--motion-easing), background-color var(--motion-duration) var(--motion-easing); }");
out.push("  .scroll-buttons::scroll-button(inline-start) { inset-inline-start: calc(anchor(start) + var(--space-xs)); }");
out.push("  .scroll-buttons::scroll-button(inline-end) { inset-inline-end: calc(anchor(end) + var(--space-xs)); }");
// The dots sit under the scroller, on what the scroller sits on, so they take the scroller's own ring, not its children's.
out.push("  .scroll-markers { --_dot-ring: var(--_ring, var(--solid-accent-1)); }");
out.push("  .scroll-buttons::scroll-button(*):focus-visible { outline: 2px solid var(--_ring, var(--solid-accent-1)); outline-offset: 2px; }");
out.push("  .scroll-markers > *::scroll-marker:focus-visible { outline: 2px solid var(--_dot-ring); outline-offset: 2px; }");
// A scroll button lies over the scroller but belongs to it, not to a child of it, so a scroller with a ground of its own says which ring.
for (const c of D.keys()) {
  const ring = BANDS.includes(`.${c}`) || ROLE_BAND.test(c) ? "neutral-contrast-black" : GROUNDS.includes(`.${c}`) || ROLE_GROUND.test(c) ? "solid-accent-1" : "";
  if (ring) out.push(`  .${c}.scroll-buttons::scroll-button(*):focus-visible { outline-color: var(--${ring}); }`);
}
out.push("  .scroll-markers::scroll-marker-group { display: flex; justify-content: center; gap: var(--space-2xs); padding-block-start: var(--space-xs); }");
out.push("  .scroll-markers > *::scroll-marker { content: \"\"; inline-size: calc(var(--nested-height) / 2.5); block-size: calc(var(--nested-height) / 2.5); transition: background-color var(--motion-duration) var(--motion-easing); }");
{
  const all = loadContracts(root);
  const byId = Object.fromEntries(all.map(({ contract }) => [contract.id, contract]));
  const decls = (classes, where) => classes.map((c) => { if (!D.has(c)) throw new Error(`${where}: ${c} isn't a class`); return D.get(c); }).join("; ");
  const STATE = { hover: ":hover", disabled: ":disabled", current: ":target-current" };
  for (const { file, contract } of all) {
    for (const p of contract.pseudo || []) {
      const sel = `.${p.utility}${p.selector}`;
      let classes = [];
      if (p.from) {
        const src = byId[p.from.contract];
        if (!src) throw new Error(`${file}: pseudo ${p.part} takes its recipe from ${p.from.contract}, which has no contract`);
        classes = partClasses(src.root, withDefaults(src, p.from.props)).filter((c) => !(p.from.drop || []).includes(c)).concat(p.from.add || []);
      }
      classes = classes.concat((p.class || "").split(/\s+/).filter(Boolean));
      const glyph = p.glyph ? `; content: "\\${p.glyph.codepoint}" / "${p.label}"; font-family: "${p.glyph.font}"; ${decls([p.glyph.size], file)}` : "";
      out.push(`  ${sel} { ${decls(classes, `${file} pseudo ${p.part}`)}${glyph}; }`);
      if (p.glyph?.rtl) out.push(`  .${p.utility}:dir(rtl)${p.selector} { content: "\\${p.glyph.rtl}" / "${p.label}"; }`);
      for (const [state, cls] of Object.entries(p.states || {})) out.push(`  ${sel}${STATE[state]} { ${decls(cls.split(/\s+/), `${file} pseudo ${p.part} ${state}`)}; }`);
    }
  }
}
out.push("  .icon.animate-spin::before { display: block; animation: nw-spin 1s linear infinite; }");
// An item that fills its control box takes the box's height, not a control height of its own (the defaults layer gives every
// button one): without min-height: 0 a segmented control grows by its 2px inset on each side.
// A square item (aspect-square) keeps the minimum: its width comes from it, and stretching can't give it one.
for (const [s, v] of STEPS) { const c = `.space-y-${s.replace(".", "\\.")}`; out.push(`  :where(${c} > :not(:last-child), ${c} > .contents:not(:last-child) > *) { margin-block-end: ${v}; }`); }
for (const [lv, v] of Object.entries(LEVEL_STACK)) out.push(`  :where(.space-y-${lv} > :not(:last-child), .space-y-${lv} > .contents:not(:last-child) > *) { margin-block-end: ${v}; }`);
out.push("  :where(.push-last > :last-child, .push-last > .contents:last-child > :last-child) { margin-block-start: auto; }");
out.push("  .h-header > .h-full { height: auto; align-self: stretch; }", "  .h-header > .h-full:not(.aspect-square) { min-height: 0; }");
// anchor-below: under its invoker, the full width and down to the bottom; without anchor positioning it sits under the
// header instead (its base rule), never the browser's centred box over the bar.
out.push(`  @supports (position-area: block-end) { .anchor-below { position-area: block-end span-all; inset: auto; } }`);
out.push("  input.appearance-none::-webkit-inner-spin-button, input.appearance-none::-webkit-outer-spin-button { appearance: none; margin: 0; }");
out.push("  input.appearance-none[type=\"number\"] { -moz-appearance: textfield; }");
// ---- Materials (after massimo-v4): a region's material paints the reliefs inside it. The nearest material wins:
// each block is an @scope that stops at a nested material region. Flat is the default and paints nothing but casts.
const MATERIALS = ["flat", "physical", "frosted", "glass", "outline"];
const RELIEFS = ["raised", "raised-solid", "recessed", "field", "etched", "ground", "overlay"];
const shading = (top, bottom) => `linear-gradient(var(--paint-${top}), transparent, transparent, var(--paint-${bottom}))`;
// The bevel sits on the part's own edge: the border takes the light on top and the shade below (sides clear, so the
// colours meet in a crescent at each corner), and a hairline ring outside closes the contour. Every control already
// has a border width, so painting it changes no length; an inset shadow would draw a second line inside the border.
const EDGE = (top) => `border-color: var(--paint-${top}) transparent var(--paint-bevel-bottom); background-origin: border-box`;
const BEVEL = "0 0 0 0.5px var(--paint-bevel-ring)";
const RECESS = (lv) => `var(--inset-shadow-${lv}), inset 0 0 0 0.5px var(--paint-recess-ring), 0 1px 0 var(--paint-recess-lip)`;
const rim = (k) => `inset 0 1px 0 var(--paint-rim-${k}-top), inset 0 -1px 0 var(--paint-rim-${k}-bottom), inset 0 0 0 0.5px var(--paint-rim-${k}-ring), inset 0 0 var(--q) 0 var(--paint-rim-${k}-glow), 0 0 0 0.5px var(--paint-rim-${k}-outer)`;
const LIT = {
  "raised": `background-image: ${shading("face-top", "face-bottom")}; ${EDGE("bevel-top")}; box-shadow: ${BEVEL}, var(--shadow-sm)`,
  "raised:active": `background-image: none; border-color: transparent; box-shadow: ${RECESS("xs")}`,
  "raised-solid": `background-image: ${shading("face-top-solid", "face-bottom-solid")}; ${EDGE("bevel-top-solid")}; box-shadow: var(--shadow-sm)`,
  "raised-solid:active": `background-image: none; border-color: transparent; box-shadow: ${RECESS("xs")}`,
  "recessed": `box-shadow: ${RECESS("sm")}`,
  "field": `box-shadow: ${RECESS("sm")}`,
  "etched": "box-shadow: inset 0 1px 0 var(--paint-etch-top), inset 0 -1px 0 var(--paint-etch-ledge)",
  "ground": "border-block-start-color: var(--paint-bevel-top); box-shadow: var(--shadow-md)",
  "overlay": "box-shadow: var(--shadow-lg)",
};
// Clear glass after Apple's Liquid Glass: no gloss band, and the light catches the rim as two thin crescents on opposite
// corners (top left bright, bottom right softer) over a faint inner glow, instead of a lit top edge.
const rimLiquid = (k) => `inset 1.5px 1.5px 0 -0.5px var(--paint-rim-${k}-top), inset -1.5px -1.5px 0 -0.5px var(--paint-rim-${k}-bottom), inset 0 0 0 0.5px var(--paint-rim-${k}-ring), inset 0 0 calc(var(--q) * 2) 0 var(--paint-rim-${k}-glow), 0 0 0 0.5px var(--paint-rim-${k}-outer)`;
const glassPart = (k, face, filter, sheen, cast) =>
  `background-color: var(--glass-face-${face}); border-color: transparent; -webkit-backdrop-filter: ${filter}; backdrop-filter: ${filter}; background-image: ${sheen ? `linear-gradient(var(--paint-specular-${face}), transparent ${sheen})` : "none"}; box-shadow: ${sheen ? rim(k) : rimLiquid(k)}, var(--shadow-${cast})`;
const GLASS = (k, face, filter, sheen) => ({
  ...LIT,
  "raised": glassPart(k, face, filter, sheen, "sm"),
  "ground": glassPart(k, face, filter, sheen, "md"),
  "overlay": glassPart(k, face, filter, sheen, "lg"),
});
const LINE = "background-color: transparent; background-image: none; border-color: transparent; box-shadow: inset 0 0 0 1px var(--fg-weak)";
const PAINT = {
  flat: {},
  physical: LIT,
  frosted: GLASS("frosted", "frosted", "blur(8px) saturate(1.6)", "45%"),
  glass: GLASS("clear", "clear", "blur(0.5px) saturate(1.8) brightness(1.05)", null),
  outline: { "raised": LINE, "recessed": LINE, "field": LINE, "etched": LINE, "ground": LINE, "overlay": "background-color: var(--bg); background-image: none; border-color: transparent; box-shadow: inset 0 0 0 1px var(--fg-weak)" },
};
const materialCss = [];
for (const r of RELIEFS) add(`relief-${r}`, r === "overlay" ? "box-shadow: var(--shadow-lg)" : "--_relief: 1");
for (const m of MATERIALS) add(`material-${m}`, `--_material: ${m}`);
for (const m of MATERIALS) {
  const entries = Object.entries(PAINT[m]);
  if (!entries.length) continue;
  const others = MATERIALS.filter((x) => x !== m).map((x) => `.material-${x}`).join(", ");
  materialCss.push(`  @scope (.material-${m}) to (${others}) {`);
  for (const [part, decl] of entries) {
    const [name, state] = part.split(":");
    const st = state ? `:${state}` : "";
    materialCss.push(`    .relief-${name}${st}, :scope.relief-${name}${st} { ${decl}; }`);
  }
  materialCss.push("  }");
}
out.push(...materialCss);

out.push("  @media (hover: hover) {");
// A disabled element never hovers; :where() keeps the rule as specific as before.
for (const c of [...HOVER, "underline"]) out.push(`    .${esc(`hover:${c}`)}:hover:where(:not(:disabled, [aria-disabled="true"])) { ${D.get(c)}; }`);
out.push(`    ${FIELD}.${esc("hover:border-neutral-7")}:hover:where(:not(:disabled, [aria-disabled="true"])) { border-color: ${EDGE_HOVER}; }`);
out.push("  }");
// On a screen that can't hover, a press shows what hover would have, so a tap is as clear as a click.
out.push("  @media (hover: none) {");
for (const c of [...HOVER, "underline"]) out.push(`    .${esc(`hover:${c}`)}:active:where(:not(:disabled, [aria-disabled="true"])) { ${D.get(c)}; }`);
out.push(`    ${FIELD}.${esc("hover:border-neutral-7")}:active:where(:not(:disabled, [aria-disabled="true"])) { border-color: ${EDGE_HOVER}; }`);
out.push("  }");

for (const [can, state] of [["hover", "hover"], ["none", "active"]]) out.push(`  @media (hover: ${can}) and ${MORE} { ${FIELD}.${esc("hover:border-neutral-7")}:${state}:where(:not(:disabled, [aria-disabled="true"])) { border-color: ${EDGE_MORE_HOVER}; } }`);

// ---- State variants (Tailwind v4 names). Like hover, they change color only, plus opacity and cursor for disabled.
// Interaction states cover the neutral and accent roles; invalid covers the neutral and danger roles. Each rule is a
// class plus one state (specificity 0,2,0), so it beats the base class it pairs with.
const roleOf = (c) => c.replace(/^(text|bg|border)-/, "");
const inPalettes = (pals) => (c) => {
  const r = roleOf(c);
  const pal = r.match(/(?:^|-)(accent-\d|danger|warning|success|info)(-|$)/);
  return pal ? pals.includes(pal[1]) : pals.includes("neutral");
};
const ROLE_STATE = HOVER.filter((c) => !/^opacity-|^cursor-/.test(c));
const interactive = ROLE_STATE.filter(inPalettes(["neutral", "accent-1", "accent-2", "accent-3", "accent-4"]));
const lifted = [...interactive, "shadow-xs", "shadow-sm", "shadow-none"];
const STATES = [
  ["active", ":active", interactive],
  ["focus-visible", ":focus-visible", ROLE_STATE.filter((c) => /^border-/.test(c)).filter(inPalettes(["neutral", "accent-1", "accent-2", "accent-3", "accent-4"]))],
  ["focus-within", ":focus-within", ROLE_STATE.filter((c) => /^border-/.test(c)).filter(inPalettes(["neutral", "accent-1", "accent-2", "accent-3", "accent-4"]))],
  ["has-focus", ':has(:is(input:not([type="checkbox"], [type="radio"], [type="range"], [type="color"], [type="file"], [type="button"], [type="submit"], [type="reset"], [type="image"]), textarea):focus)', ROLE_STATE.filter((c) => /^border-/.test(c)).filter(inPalettes(["neutral", "accent-1", "accent-2", "accent-3", "accent-4"]))],
  ["selected", '[aria-selected="true"]', lifted],
  ["current", ':is([aria-current]:not([aria-current="false"]))', lifted],
  ["pressed", '[aria-pressed="true"]', lifted],
  ["expanded", '[aria-expanded="true"]', interactive],
  ["open", ":is([open], :popover-open)", lifted],
  ["invalid", ':is([aria-invalid="true"], :user-invalid)', ROLE_STATE.filter((c) => /^(text|border|fg)(-|$)/.test(c)).filter(inPalettes(["neutral", "danger"]))],
  ["has-invalid", ':has(:is([aria-invalid="true"], :user-invalid))', ROLE_STATE.filter((c) => /^(text|border|fg)(-|$)/.test(c)).filter(inPalettes(["neutral", "danger"]))],
  ["has-checked", ":has(:checked)", lifted],
  ["disabled", ':is(:disabled, [aria-disabled="true"])', [...ROLE_STATE.filter(inPalettes(["neutral"])), ...[...D.keys()].filter((c) => /^opacity-|^cursor-/.test(c))]],
];
for (const [prefix, sel, list] of STATES) {
  for (const c of list) out.push(`  .${esc(`${prefix}:${c}`)}${sel} { ${D.get(c)}; }`);
}


// Group variants (Tailwind v4 names): a child reacts to its .group ancestor being hovered, focused or open (an open
// details or popover, aria-expanded, or a group holding an open popover), for tooltips, reveals and carets that turn.
// Opacity, visibility, rotation and the role colors of text only.
add("group", "--_group: 1");
const GROUP_CLASSES = [...D.keys()].filter((c) => /^opacity-|^(visible|invisible)$|^-?rotate-/.test(c) || (/^fg(-|$)/.test(c) && ROLE_COLORS.includes(c)));
const GROUP_VARIANTS = [
  ["group-hover", ".group:hover ", true],
  ["group-focus-within", ".group:focus-within ", false],
  // A closed details.group between the child and an open group holds it: nested disclosures (a trace's steps inside its
  // summary) each turn their own caret.
  ["group-open", ".group:is([open], :popover-open, [aria-expanded=\"true\"], :has(> :popover-open)) ", false, ":not(details.group:not([open]) *)"],
];
for (const [prefix, pre, hoverOnly, post = ""] of GROUP_VARIANTS) {
  if (hoverOnly) out.push("  @media (hover: hover) {");
  for (const c of GROUP_CLASSES) out.push(`  ${hoverOnly ? "  " : ""}${pre}.${esc(`${prefix}:${c}`)}${post} { ${D.get(c)}; }`);
  if (hoverOnly) out.push("  }");
}
// The geometry audit needs the winning gap, including query conditions,
// source order and the axis. Let the cascade resolve it alongside the utility.
const layoutRule = (prefix, name) => {
  const decl = D.get(name);
  const gap = /^(?:(row|column)-)?gap: (.+)$/.exec(decl);
  if (!gap) return rule(prefix + ":" + name, decl);
  const x = gap[1] === "row" ? "" : `; --_responsive-x: ${gap[2]}`;
  const y = gap[1] === "column" ? "" : `; --_responsive-y: ${gap[2]}`;
  return rule(prefix + ":" + name, decl + x + y);
};
for (const [bp, w] of BREAKPOINTS) {
  out.push(`  @media (min-width: ${w}px) {`);
  for (const c of LAYOUT) out.push(`  ${layoutRule(bp, c)}`);
  out.push("  }");
}
// Container queries (Tailwind v4 names): @container marks a query container; @sm: to @2xl: apply a layout class when
// the nearest one is at least that wide, so a component adapts to its slot, not the window.
for (const [cq, w] of CONTAINERS) {
  out.push(`  @container (min-width: ${w}px) {`);
  for (const c of CQ_LAYOUT) out.push(`  ${layoutRule("@" + cq, c)}`);
  out.push("  }");
}
// Scroll-state queries: a child of a scroll-state container (a sticky bar, a snap target) changes when the container
// sticks to the start of its scroller (stuck:) or is the snapped item (snapped:). Shadows, the neutral and accent-1
// fills, borders and text, and opacity: a bar that lifts when it sticks, a slide that brightens when it lands.
const SCROLL_STATE_CLASSES = [...D.keys()].filter((c) => /^shadow-(xs|sm|md|none)$|^opacity-|^bg-neutral-[1-3]$|^bg-accent-1-9$|^border-(neutral-[2-8]|transparent)$|^fg-(neutral-(11|12)|accent-1-(11|contrast))$/.test(c));
const SCROLL_STATES = [["stuck", "stuck: block-start"], ["snapped", "snapped: inline"]];
for (const [prefix, q] of SCROLL_STATES) {
  out.push(`  @container scroll-state(${q}) {`);
  for (const c of SCROLL_STATE_CLASSES) out.push(`  ${rule(`${prefix}:${c}`, D.get(c))}`);
  out.push("  }");
}
out.push("}");
const css = out.join("\n") + "\n";
// One file per layer: packages/core/generated/reset.css, packages/core/generated/defaults.css and packages/core/generated/nowind.css (the utilities). Each opens with the full layer order, so
// the parts cascade the same whichever order a page links them in.
const iDefaults = css.indexOf("\n@layer nowind.defaults {"), iNowind = css.indexOf("@layer nowind.utilities {");
if (!css.startsWith(ORDER) || iDefaults < 0 || iNowind < 0) throw new Error("utilities: expected the layer order, then nowind.reset, nowind.defaults and nowind.utilities blocks");
const GROUPS = [
  ["Controls and icons", (c) => /^(icon|mark-|gap-px)/.test(c)],
  ["Levels and tiers", (c) => /^(p[xy]?-(surface|dialog|region|page)|gap-(field|row|group|section|page)|m[tb]-section|tier-)/.test(c)],
  ["Materials", (c) => /^(material|relief)-/.test(c)],
  ["Motion, anchors and select", (c) => /^(transition|duration-|ease-|animate-|anchor-|select-base|range-pair$|-?rotate-|stagger$|scroll-state$|table-stack$)/.test(c)],
  ["Page grid and shell", (c) => /^(gap-(x-)?grid|p-grid-inset|px-grid|w-sidebar|w-rail|(min-)?h-header|top-header|(max-)?h-below-header|h-command|max-w-measure)/.test(c)],
  ["Type", (c, d) => /font-size/.test(d)],
  ["Text color", (c, d) => /^color:/.test(d)],
  ["Background color", (c, d) => /^background-color:/.test(d)],
  ["Border color", (c, d) => /^border-color:/.test(d)],
  ["Borders, radius, shadow", (c, d) => /border|outline|box-shadow|corner-shape/.test(d)],
  ["Spacing", (c, d) => /^(padding|margin|gap|column-gap|row-gap)/.test(d) && c !== "container"],
  ["Typography", (c, d) => /font-|line-height|letter-spacing|text-|white-space|word-break|overflow-wrap|list-style|vertical-align/.test(d)],
  ["Layout and misc", () => true],
];
// ---- Packs: the core (packages/core/generated/nowind.css) holds the utilities and the scopes; an opt-in file holds the rest, so a page that
// writes only utilities carries none of it. packages/core/generated/roles.css: the role classes (a colour role, a type role, a container
// level, the shell, motion and marks), in the nowind.utilities layer beside the utilities. Every rule that names a pack class
// goes with it, variants included, so the core names none.
const SCOPE_CLASS = /^(tier-|material-|relief-)|^(text-chrome|caret|scope)$/;
const ROLE_GROUPS = new Set(["Controls and icons", "Levels and tiers", "Materials", "Page grid and shell"]);
const ROLE_WORDS = /-(surface|dialog|region|page|field|row|group|section|control|nested|gutter|grid|sidebar|rail|header|measure)(-|$)/;
const NAMED_SPACE = new RegExp(`^(-?(p|m)[trblxyse]?|space-y|gap|gap-x|gap-y|scroll-mt|scroll-pt)-(${SPACE.join("|")})$`);
const groupOf = (c) => GROUPS.find(([, f]) => f(c, D.get(c) || ""))[0];
function isRoleClass(c) {
  if (/^icon(-|$)/.test(c) || NAMED_SPACE.test(c) || c === "gap-px" || c === "bg-page") return false;
  const g = groupOf(c);
  if (ROLE_GROUPS.has(g) || (g !== "Layout and misc" && ROLE_WORDS.test(c))) return true;
  if (["Text color", "Background color", "Border color"].includes(g)) return !/(accent-\d|neutral|danger|warning|success|info)-(a?\d+|contrast)$|-(inherit|current|transparent|white|black)$/.test(c);
  if (g === "Type") return !/^text-(xs|sm|base|lg|\d?xl)$/.test(c);
  if (g === "Typography") return ["font-body", "font-heading", "font-control"].includes(c);
  if (g === "Motion, anchors and select") return /^(duration|ease)-(fade|snappy|smooth|bouncy)$/.test(c);
  return false;
}
const PACK = new Map();
for (const c of D.keys()) {
  if (isRoleClass(c) && !SCOPE_CLASS.test(c)) PACK.set(c, "roles");
}
const unesc = (t) => t.replace(/\\([0-9a-f]{1,6}) ?/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/\\(.)/g, "$1");
const packOfRule = (line) => {
  const found = new Set();
  for (const m of line.matchAll(/\.((?:\\[0-9a-f]{1,6} ?|\\.|[\w-])+)/gi)) { const p = PACK.get(unesc(m[1]).split(":").pop()); if (p) found.add(p); }
  if (found.size > 1) throw new Error(`utilities: a rule names classes from two packs: ${line.trim().slice(0, 160)}`);
  return [...found][0] || "core";
};
// Sublayers of nowind.utilities, so the core and the packs cascade as one file did: each kind of rule has its own sublayer, in
// the order one file gave it. A pack's base classes sit in base after the core's (a page links packs after the core),
// as they sat late in the one file, so a compound rule (.items-first-line > .icon) still wins by specificity; a breakpoint
// variant beats every base class and the smaller breakpoints, from any file; interaction states (hover, focus, aria
// states, group) come last, as their higher specificity made them win before.
const SUB = ["base", ...BREAKPOINTS.map(([b]) => `bp-${b}`), ...CONTAINERS.map(([c]) => `cq-${c}`), "scroll", "state"];
const SUB_ORDER = `@layer ${SUB.map((x) => `nowind.utilities.${x}`).join(", ")};\n`;
const STATE_PREFIX = /^(hover|active|focus-visible|focus-within|has-focus|selected|current|pressed|expanded|open|invalid|has-invalid|has-checked|disabled|group-hover|group-focus-within|group-open)$/;
const subOf = (chain, line) => {
  for (const w of chain) {
    const t = w.trim();
    const bp = BREAKPOINTS.find(([, px]) => t === `@media (min-width: ${px}px) {`);
    if (bp) return `bp-${bp[0]}`;
    const cq = CONTAINERS.find(([, px]) => t === `@container (min-width: ${px}px) {`);
    if (cq) return `cq-${cq[0]}`;
    if (t.startsWith("@container scroll-state(")) return "scroll";
    if (t.startsWith("@media (hover:")) return "state";
  }
  for (const m of line.matchAll(/\.((?:\\[0-9a-f]{1,6} ?|\\.|[\w-])+)/gi)) {
    const c = unesc(m[1]);
    if (c.includes(":") && STATE_PREFIX.test(c.slice(0, c.lastIndexOf(":")))) return "state";
  }
  return "base";
};
function splitPacks(block) {
  const files = { core: [], roles: [] }, stack = [];
  for (const line of block.split("\n")) {
    const t = line.trim();
    if (!t || t === "@layer nowind.utilities {") continue;
    if (t.endsWith("{") && !t.includes("}")) { stack.push(line); continue; }
    if (t === "}") { if (stack.length) stack.pop(); continue; }
    const p = packOfRule(line);
    const sub = subOf(stack, line);
    files[p].push({ sub, chain: [...stack], rule: line });
  }
  return files;
}
const emitPack = (items) => {
  const out = [];
  for (const sub of SUB) {
    const mine = items.filter((x) => x.sub === sub);
    if (!mine.length) continue;
    out.push(`@layer nowind.utilities.${sub} {`);
    let open = [];
    for (const { chain, rule } of mine) {
      if (chain.join("\n") !== open.join("\n")) { open.forEach(() => out.push("  }")); open = chain; open.forEach((w) => out.push(w)); }
      out.push(rule);
    }
    open.forEach(() => out.push("  }"));
    out.push("}");
  }
  return out;
};
const parts = splitPacks(css.slice(iNowind).trim());
const pack = (items, extra = []) => ORDER + SUB_ORDER + "\n" + [...extra, ...emitPack(items)].join("\n").trim() + "\n";
writeFileSync(join(root, "packages/core/generated/reset.css"), ORDER + SUB_ORDER + "\n" + css.slice(ORDER.length, iDefaults).trim() + "\n");
writeFileSync(join(root, "packages/core/generated/defaults.css"), ORDER + SUB_ORDER + "\n" + css.slice(iDefaults, iNowind).trim() + "\n");
writeFileSync(join(root, "packages/core/generated/nowind.css"), pack(parts.core));
writeFileSync(join(root, "packages/core/generated/roles.css"), pack(parts.roles));

const stylesheets = packStyles(root);
const manifest = {
  file: "packages/core/generated/nowind.css",
  generated: "tooling/build/utilities.mjs",
  description: "Utility classes over the Nowind theme. Read pack to choose a stylesheet. The file, generated, linkWhileDeveloping and bundle fields describe repository builds.",
  setup: {
    order: `@layer nowind.theme, nowind.packs, nowind.reset, nowind.defaults, nowind.styles, nowind.recipes, nowind.utilities; (declared at the top of every layer file, with the utilities' sublayers after it; every layer sits under one nowind layer, so a page's own reset or styles layer never merges with Nowind's; nowind.defaults styles bare elements, and your CSS in nowind.styles beats it; nowind.recipes holds the optional recipes pack from ${stylesheets.recipes})`,
    link: [stylesheets.core],
    stylesheets,
    linkWhileDeveloping: ["packages/core/src/theme.css", "packages/core/generated/nowind.css"],
    bundle: "node tooling/build/bundle.mjs writes dist/nowind.bundle.css and dist/nowind.min.css: packages/core/src/theme.css with every @import inlined, then this file. Run it after this script.",
    rule: "Put your own global CSS in @layer nowind.styles. Unlayered CSS beats every utility.",
  },
  counts: { classes: D.size, hover: HOVER.length, state: STATES.reduce((n, [, , l]) => n + l.length, 0), group: GROUP_CLASSES.length * GROUP_VARIANTS.length, responsive: LAYOUT.length * BREAKPOINTS.length, container: CQ_LAYOUT.length * CONTAINERS.length, bytes: Buffer.byteLength(css) },
  naming: "property-value, as Prewind and Tailwind: p-md, gap-lg, bg-solid-accent-1. Colour classes take the token name without --; text-color roles are the token name alone (fg-weak, fg-accent-1).",
  variants: {
    hover: "Inside @media (hover: hover), as Tailwind v4, so taps on touch screens don't stick. hover:border-* for the border roles, hover:fg-* and hover:bg-* for the colour role tokens only (bg, component, border, solid, on-solid, fg and their palette versions), hover:opacity-*, hover:cursor-*. Raw steps of neutral, accent-1 to accent-4 and danger take hover too (hover:bg-neutral-4), so examples can use primitives only; alpha steps and the status palettes' steps have no hover class.",
    breakpoints: Object.fromEntries(BREAKPOINTS.map(([b, w]) => [b, `${w}px`])),
    responsive: "sm:, md:, lg:, xl:, 2xl: (read from the --breakpoint-* tokens) apply to layout: display, grid columns and spans, flex direction, wrap, basis, justify, align, text alignment, widths, inline and all-side padding and gaps. Margins, colours, type, position, heights and overflow have no breakpoint variants.",
    container: "@sm:, @md:, @lg: (384, 448 and 512px, read from the --container-* tokens) apply a component's layout classes (display, flex direction and wrap, grid columns and spans, basis, gaps, alignment, text alignment) when the nearest ancestor with @container (container-type: inline-size) is at least that wide, so a component lays itself out by its own width rather than the viewport's.",
    groups: "group on a parent; group-hover:, group-focus-within: and group-open: on a child, for opacity, visibility, rotation and the fg roles. group-open matches an open details or popover, aria-expanded=\"true\", or a group holding an open popover (unless a closed details.group sits between, so nested disclosures turn their own carets), so a caret with transition group-open:rotate-180 turns when its disclosure or menu opens.",
    states: "active:, focus-visible:, focus-within: (a field wrapper whose input has focus), has-focus: (a row whose text input has focus, not its buttons: a table toolbar's rule under its search), selected: (aria-selected=\"true\"), current: (aria-current), pressed: (aria-pressed=\"true\"), expanded: (aria-expanded=\"true\"), open: (details, popovers), invalid: (aria-invalid=\"true\" or :user-invalid), has-invalid: (a wrapper holding an invalid input), has-checked: (a wrapper holding a checked radio or checkbox, such as a choice card) and disabled: (also aria-disabled). Colors only (one exception: focus:not-sr-only and focus-visible:not-sr-only show an sr-only element while it has focus, for a skip link: <a class=\"sr-only focus-visible:not-sr-only\" href=\"#main\">Skip to content</a>) (plus opacity and cursor for disabled), for the neutral and accent roles and the raw steps of neutral, accent-1 to accent-4 and danger; invalid: and has-invalid: for neutral and danger.",
    none: "No group- or dark: variants. Dark mode comes from the theme's light-dark() tokens.",
  },
  categories: {
    spacing: `p-, px-, py-, pt-, pr-, pb-, pl-, m-*, -m-*, m*-auto, gap-, gap-x-, gap-y-, push-last (in a flex column, its last child goes to the bottom: the actions of cards in a row line up), space-y- (a margin after each child but the last, as Tailwind v4: how a card's parts stack, since a card takes no gap) with 0 and ${SPACE.join(", ")}, and Tailwind's numeric steps ${NUM.join(", ")} (each × --spacing, a quarter of the base size; px is 1px), which also size h-, w-, size-, min-w-, min-h-, max-w-, max-h-, inset-, top-, bottom-, start- and end- (height and width, not min-height); p-inset (margin − border, the padding between radius levels); scroll-mt-*, scroll-pt-* (where a linked element stops under sticky bars) with the same steps, no 0`,
    typeScale: `text-{${SIZES.join(", ")}} (sets size and line height)`,
    kicker: `text-{${KICKERS.filter((k) => D.has(`text-${k}`)).join(", ")}} (size and the kicker style)`,
    typeRoles: `text-{${ROLES.filter((r) => !KICKERS.includes(r)).join(", ")}} (every role companion)`,
    colors: "A colour class is the property prefix plus the token name, minus the role group when it matches the prefix (fg-weak, bg-accent-1, border-weak; bg-component-accent-1 keeps its group). --border is border-default, because border is the width class; the reset draws every border in --border. Each property takes only its own roles: fg- with fg-*, on-solid-* and each palette's contrast (fg-accent-1-contrast, the primitive for text on a solid); bg- with bg-*, component-*, solid-*, surface, indicator and track; border- with border-*. Raw palette steps (fg-accent-1-9, bg-accent-1-9, border-accent-1-9) work with all three; alpha steps (neutral-a4) with bg- only. No outline colour classes: the reset sets the focus ring.",
    weights: "font-normal, font-medium, font-semibold, font-bold",
    faces: "font-body (alias font-sans), font-heading, font-display (Inter Tight, for figures; a face, so a regular class), font-mono (each also sets the face's feature and variation settings tokens, as Tailwind v4 does), font-control; weights font-normal to font-extrabold (800, Inter Tight only)",
    numerals: "Tailwind v4's font-variant-numeric classes: normal-nums, ordinal, slashed-zero, lining-nums, oldstyle-nums, proportional-nums, tabular-nums, diagonal-fractions, stacked-fractions. Each fills one slot (ordinal, zero, figure, spacing, fraction) and writes all five, so they combine on one element (tabular-nums slashed-zero). With Google-served faces only tabular, proportional and the fractions take effect.",
    smoothing: "antialiased (the body default), subpixel-antialiased",
    leading: "leading-none, tight, snug, normal, relaxed. Beside a text-{size} class on the same element a leading-* class wins whatever the order, as in Tailwind v4: it sets --_leading (registered not to inherit), which the size reads before its own line height.",
    tracking: "tracking-tight, normal, wide, widest",
    radius: "rounded-none, rounded-xs (a step under the control), rounded-sm (control), rounded-md (a step over it: cards, popovers), rounded-lg (two steps: dialogs), rounded-xl (three), rounded-full; rounded-1 to rounded-6 in quarters of the control corner (rounded-3.5 and rounded-4.5 are the h-7 and h-9 controls' corners). One name per value. rounded-s-* and rounded-e-* round one inline side, and rounded-ss-*, -se-*, -es-*, -ee-* one corner (logical, Tailwind v4 names), each winning over rounded-* on the same element. After Affine, one margin times --corner-factor per step and p-inset (margin − border) between levels, so rounded-md p-inset border holds rounded-sm items concentrically. rounded-inner gives any item its parent's radius minus --corner-factor times the parent's padding and border. clip-rounded-sm, -md, -lg clip a box to that radius with clip-path, so a box with an aspect-ratio (a widget) still grows to fit its content where overflow-hidden would cut it off.",
    shadows: "shadow-xs, shadow-sm (and bare shadow), shadow-md, shadow-lg, shadow-xl, shadow-none; inset-shadow-xs, inset-shadow-sm, inset-shadow-none. Compound shadows after Massimo (theme.shadows.css); a cast and a recess on one element compose, as in Tailwind v4.",
    borders: "border, border-0, -2, -4, with sides t r b l x y; border-solid/dashed/dotted/none",
    layout: "container (and container-text, -form, -wide, -full: the page model's containers, centred at a width with the page gutter), display, grid-cols-1…12, col-span-1…12 and -full, col-start-1…13 and col-end-1…13 (and -auto), flex, basis-0, basis fractions, position, inset, z-; reading-flow-normal, -flex-visual, -flex-flow, -grid-rows, -grid-columns, -grid-order and -source-order (with the breakpoint variants), so Tab and a screen reader follow a grid or flex container in the order it is drawn, not its source order, once col-start-* or order moves its items. The breakpoint variants (sm: to 2xl:) also cover w-12 to w-96 and max-w-12 to max-w-96, the named max-w-* (none, full, screen, text, prose, form, container, measure) and start-, end- and inset-0 and -auto (start-auto and end-auto release a side): a panel that spans a phone (fixed start-4 end-4) and is a fixed width from md up (md:end-auto md:w-96)",
    corners: "corner-round, corner-squircle, corner-bevel, corner-scoop, corner-notch, corner-square: corner-shape, the curve drawn at each rounded-* radius (squircle: a superellipse, smoother into the straight side). A browser without corner-shape draws the round corner. Every rounded-* class draws --corner-shape unless one of these is beside it (rounded-full draws round, and takes one of these too). clip-rounded-* clips with clip-path and stays round, and rounded-inner's nesting is parallel for --corner-shape at --corner-factor: another curve reads concentric but is not exact.",
    stagger: "stagger: each sibling waits its sibling-index() less one times --duration-stagger (40ms) before its transition or animation starts, so a list fades in one after another. Put it on each item. A browser without sibling-index() starts them together; prefers-reduced-motion cuts the delay.",
    scrollState: "scroll-state on a sticky bar or a snap target makes it a scroll-state container (container-type: scroll-state); stuck: and snapped: on a child apply shadow-xs, -sm, -md and -none, opacity-*, bg-neutral-1 to -3, bg-accent-1-9, border-neutral-2 to -8, border-transparent and fg-neutral-11, -12, fg-accent-1-11 and -contrast when the container is stuck to the start of its scroller (stuck: block-start) or is the snapped item (snapped: inline). A container can't query itself, so the class goes on a child: a sticky header's inner bar takes stuck:shadow-sm. scroll-state can't share an element with @container (one container-type); the examples lint fails a stuck: or snapped: class with no scroll-state ancestor.",
    data: "start-(--x), start-(--lo), bottom-(--y), top-(--y), bottom-(--y0), w-(--w), w-(--span), h-(--h), clip-(--shape), anchor-name-(--anchor), position-anchor-(--anchor): Tailwind v4's names for a length read from a custom property the markup carries (style=\"--x: 20%\"), so a chart's marks sit where their data puts them in any container. style may hold only these properties (the examples lint). h-mark: the thickness of a thin mark (a range bar, a track), the 2xs space; w-mark the width of an upright one (an agenda entry's bar), the 3xs space. mask-fade: fades an element to transparent towards its bottom (an area chart's fill). bg-dash: dashes in the text colour along the inline axis (a chart's bridge over missing data). interest-delay-0: an interest invoker (interestfor) shows its target at once, as a chart's tooltip does.",
    caps: "px-cap pads both text edges, ps-cap the start and pe-cap the end. Each uses (height + min(radius, height / 2) / corner factor) / 3. Keep icon edges at zero.",
    controls: "the control ladder: h-8 px-cap rounded-sm (a square is size-8 p-0), small h-7 px-cap rounded-3.5 and large h-9 px-cap rounded-4.5 (28, 32 and 36px at a 16px base), and h-6 px-cap for a control nested in an inset; min-h-* where the box may grow; gap-px (one border width: the hairline between the buttons of a group or a split button)",
    levels: "p-surface, p-dialog (each minus the border), p-region, p-page, with px- and py- versions; gap-field, gap-row, gap-group, gap-section, gap-page; space-y-field, space-y-row, space-y-group, space-y-section (the same levels as a card's stack); mt-section, mb-section. After Affine's container levels.",
    materials: "material-flat, -physical, -frosted, -glass, -outline set a region's material (nearest wins, by @scope); relief-raised, -raised-solid, -recessed, -field, -etched, -ground, -overlay say what a part is. After Massimo.",
    grid: "gap-grid, gap-x-grid (2M), p-grid-inset (M), px-grid (slot), px-grid-compact; shell: w-sidebar (16F + 16), w-rail, h-header (a minimum height: keep its content on one line, since top-header and h-below-header, h-command (a command palette: 600px, at most the viewport below the header) assume that height), top-header (a sticky offset under the header), scroll-pt-header (on <html>, so in-page links land below a sticky header), h-below-header, max-h-below-header, max-w-measure (44F). After Affine.",
    chrome: "text-chrome: a fixed 14px (--text-chrome) for a site's own settings panels; with scope, --F and every length inside are fixed too, whatever the root size or tier.",
    tiers: "tier-product (1×), tier-content (font +2px, spacing 1.5×), tier-brand (font +4px, spacing 2×). Each is a scope: it sets its font size to the base plus its own step (var(--text-base)), never to what it inherits, so a tier inside another tier replaces it rather than adding to it; --F and everything derived recompute inside it.",
    animation: "animate-spin, animate-pulse, animate-none (cut by the reset under reduced motion).",
    anchor: "anchor-below (the whole area under the invoker: the full viewport width and down to its bottom, for a menu that covers the page under a bar; size it with w-full h-full), anchor-bottom, -bottom-end (below, aligned to the invoker's end edge), -top, -start, -end, -center: each starts flush with its invoker's edge, is at least the invoker's width (or height, beside it), sits a 3xs gap away; anchor-top-center centres a popover above its anchor (a point, not a box) an xs gap away, as a chart's tooltip. They place a popover against its invoker (or the anchor position-anchor-(--anchor) names) with CSS anchor positioning, flipping at the screen edge.",
    select: "select-base: the customizable select (appearance: base-select), its picker and options in the theme: the picker is padded by the inset, its corner an option's plus --corner-factor times that inset and its border, opens below the field flush with its edge and at least its width (inside a field box, cursor-text, it anchors to the box, not the bare select), so its options (the select's own height and corner on the control ladder, h-7, h-8 or h-9, with rounded-sm at h-8; a small h-6 select inside a field opens full-size ones; a Phosphor check on the selected one) nest concentrically; an option's start padding is the field's icon padding less the picker's inset and border, and its gap the field's, so its check sits on the field's leading icon and its label on the field's value, and the picker icon is Phosphor's caret. The value is centred in the field and never wraps; a <button> holding <selectedcontent class=\"block truncate\"> lets a long value end in an ellipsis before the caret, which is drawn small and sits at the end. The highlighted option shows by its background, not a focus ring, and neither that nor the selected option's fill reaches the value in the field (WebKit draws it with the option's own rules).",
    motion: "transition, transition-colors, -opacity, -shadow, -transform, -none (state-change length and easing by default); duration-fade, -snappy, -smooth, -bouncy; ease-smooth, -snappy, -bouncy (Massimo springs as linear()), ease-standard, -out, -in. transition-all; duration-75 to duration-1000 (Tailwind's fixed lengths in ms), ease-linear, ease-in-out (the standard curve).",
    marks: "The reset draws checkboxes, radios, switches (<input type=checkbox role=switch>) and sliders at Affine's mark size (between F and the slot), filled with the inverse surface when checked; mark-sm and mark-lg pick another size.",
    state: "state: a state layer. An ::after wash under the content, at --state-hover (0.3), --state-focus (0.3), --state-selected (0.2, also pressed, expanded, current and a checked child) and --state-active (0.46); its colour follows the text class (a palette's step 9 under its step 11, black under a contrast colour, else currentColor); none when disabled. One class covers every state in any palette, in place of a hover: and active: class per step; the element keeps its own radius.",
    icons: "items-first-line: a row whose icons sit on its text's first line, like bullets. It aligns to the start and makes each .icon child as tall as the row's own line (1lh, carried as a registered length so the icon's own font size doesn't change it), so the glyph centres on the first line's capitals however the text wraps. Give the row the text size of that first line (text-base on the row, not only on its span). icon (a slot-square box, glyph --icon-md), icon-sm, icon-md, icon-lg, icon-xl (the box and glyph at three times, for a feature mark in size-24), and icon-line (in an items-first-line row, a square box and glyph as tall as the row's line, so a status icon matches its heading's line height; outside one, icon-lg): lengths from the base size, so they count as regular classes and examples use them. Every Phosphor glyph sits in an icon box (<i class=\"icon ph ph-floppy-disk\">); carets are icon icon-sm. Or an inline <svg> inside .icon.",
    sizing: "w-, h-, min-/max- with 0, full, screen (100vw/100vh), fit; w-1/2, 1/3, 2/3, 1/4, 3/4 and fifths; h-dvh, h-svh, h-lvh and min-/max- versions; max-w-text (alias max-w-prose), max-w-form, max-w-container, max-w-xs to max-w-7xl (Tailwind's widths, from --container-*)",
  },
  changesFromPrewind: [
    "container: width min(100%, --container-max), so it never overflows a narrow screen (Prewind's 360px minimum did).",
    "No bg-opacity-*: it relied on relative colour syntax with no fallback and was inherited by children. Use the alpha steps (bg-accent-1-a3, bg-neutral-a5) instead.",
    "No m-full / p-full: margin and padding percentages are of the width, not a full size.",
    "Margins and padding x/y use logical properties (margin-inline, padding-block).",
    "text-{size} also sets the matching line height, as Tailwind v4.",
    "The reset keeps link underlines, zeroes button padding as Tailwind's preflight does, before the defaults layer gives bare buttons control padding (p-0 zeroes it again beside size-8, for an icon-only button), and adds a 2026 baseline: :where() selectors (no specificity), interpolate-size, text-size-adjust, font-synthesis none, headings set from the type roles (h1 heading-xl … h6 title-sm) unless a text-{size} class sizes them, in which case they read as text at that size (body face, normal tracking; add font-heading or a weight to change it), text-wrap balance/pretty, field-sizing content, accent and caret colours, a :focus-visible ring (the main accent, black on an accent band), :target scroll margin, [hidden] enforced, role=list, tabular table figures, ::backdrop, ::selection and ::placeholder (neutral-10, the same in every browser) from tokens, and reduced-motion handling, and a forced-colors (Windows High Contrast) block: controls and overlays keep an outline, selected, pressed and current items a Highlight outline, and checkboxes, radios, switches and sliders are redrawn in system colors. Focus: buttons, links and checkable controls get a 2px accent ring on :focus-visible, 2px out; text fields (text-like inputs, textarea, select) draw the same ring over their own border, a Highlight outline in forced colours. Native controls without a base appearance are themed in the reset: the file input's button looks like a secondary button, progress is an inverse-surface bar on a component track (with no value, a third of it moves from end to end), a range fills its track up to the thumb, mark takes the warning tint, and meter turns success, warning or danger from its low, high and optimum attributes; each gets system colours in forced colours. field-sizing-content and field-sizing-fixed size a field to its content or not (textareas grow by default). Controls share one recipe in utilities, enforced by tooling/checks/check.mjs: h-8 px-cap (or size-8 p-0), a border width (border-transparent on solid fills, never border-0), rounded-sm and a control type role. caret, on an icon box (icon caret), is the one disclosure chevron; select-base draws the same chevron as its picker icon, and both turn over when open. bg-dots paints a dot grid in currentColor (set the colour with fg-*), spaced by bg-dots-xs, -sm, -md or -lg. lens refracts the backdrop through an SVG displacement filter (id nowind-lens, a bend along the rim with an R/G/B fringe) when the page sets data-lens=\"on\" on the root; only Chromium applies an SVG filter in backdrop-filter, so the page sets it after checking the engine, and without it the material's own blur applies. Every interactive element (links, buttons, summaries, fields, labels and the button, tab, option, menuitem and switch roles) transitions its colours, opacity, shadow and transforms by default, at the motion duration and easing; prefers-reduced-motion cuts it to nothing. Indicators turn with state: rotate-* classes and group-open:rotate-180 on a caret inside a .group. Single-line controls (buttons, selects, inputs) never wrap their text; in select-base, a <button> holding <selectedcontent> (grow min-w-0 with a truncate child) lets a long value end in an ellipsis before the caret. Carets are always the small icon size, in caret, the select picker and the examples. Borders start at zero width and a solid style on every element, as Tailwind's preflight does, so border width classes set only the width; text fields, textareas and selects keep a default one-border-width border, and hr draws its top border.",
    "No outline-{colour} classes, no text-/border- classes for alpha steps, and no class that pairs a role with another property (no bg-fg-*, text-bg-*, bg-border-*). Text-color roles are named by their token alone: fg, fg-weak, fg-accent-1-weak.",
    "Tailwind v4 names where v4 renamed v3 ones: rounded-xs/sm, shadow-xs/sm, backdrop-blur-xs/sm; h-screen is 100vh with h-dvh/svh/lvh separate; a 2xl breakpoint; aliases max-w-prose and font-sans.",
    "Added: grid display, text-start/end, justify-evenly, items-baseline, tabular-nums, text-balance/pretty, w-fit, kicker and type-role classes.",
  ],
};
manifest.tailwind = {
  note: "Tailwind classes Nowind leaves out on purpose, each with what to write instead. check.mjs fails when the bundle defines a class one of these matches, when a class under use is missing, or when README.md's \"What Nowind leaves out\" doesn't name it.",
  omitted: [
    { names: ["text-{color}-{50…950}", "bg-{color}-{50…950}", "border-{color}-{50…950}"], match: "^(text|bg|border)-neutral-(50|[1-9]00|950)$|^(text|bg|border)-(slate|gray|zinc|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\\d+$", use: ["fg-neutral-11", "bg-accent-1-9", "border-neutral-6"], why: "colour is a Radix 12-step palette under Nowind's names: fg-* for text, steps 1 to 12" },
    { names: ["text-white", "text-black"], match: "^text-(white|black)$", use: ["fg-white", "fg-black"], why: "text-* is the size; colour is fg-*" },
    { names: ["focus:*"], match: "^focus:(?!not-sr-only)", use: ["focus-visible:border-accent-1-8"], why: "state variants change colours and the focus ring is the reset's; write focus-visible:" },
    { names: ["place-*"], match: "^place-", use: ["items-center", "justify-items-center", "justify-center"], why: "write the two axes" },
    { names: ["space-x-*"], match: "^space-x-", use: ["gap-2"], why: "a row takes a gap" },
    { names: ["divide-*"], match: "^divide-", use: ["border-t"], why: "give each item its own border" },
    { names: ["ring-*"], match: "^ring-", use: ["border", "focus-visible:border-accent-1-8"], why: "a border and its state colours" },
    { names: ["line-clamp-*"], match: "^line-clamp-", use: ["truncate"], why: "one line" },
    { names: ["order-*", "translate-*", "scale-*", "inset-x-*"], match: "^(order|translate|scale|inset-x)-", use: ["col-start-2", "start-0", "end-0"], why: "placement by the grid and logical insets" },
    { names: ["size-full"], match: "^size-full$", use: ["w-full", "h-full"], why: "two classes" },
    { names: ["dark:*", "bg-opacity-*", "arbitrary values ([…])"], match: "^(dark:|bg-opacity-)|\\[", use: ["bg-accent-1-a3"], why: "colours are light-dark(), transparency is an alpha step, and a missing value belongs in the tokens" },
  ],
};
manifest.packs = {
  description: `Link ${stylesheets.core} first. The roles list identifies classes that require ${stylesheets.roles}. A role such as scope can ship in core. Recipe classes are listed in nowind.recipes.manifest.json and require ${stylesheets.recipes}.`,
  roles: [...PACK].filter(([, p]) => p === "roles").map(([c]) => c),
};
// Classes a release removed, each with what to write instead: the lints name it, README.md's "From the shorthands" lists
// it, and packages/core/test/check.mjs holds both to this map.
manifest.retired = {
  description: "Classes Nowind no longer ships, each with the release that removed it and the classes to write instead.",
  classes: Object.fromEntries(Object.entries({
    "control-sm": "h-7 px-3.5", "control-lg": "h-9 px-4.5", "control-square-sm": "size-7 p-0", "control-square-lg": "size-9 p-0",
    "rounded-control-sm": "rounded-3.5", "rounded-control-lg": "rounded-4.5",
    "h-control": "min-h-8", "size-control": "size-8 p-0", "min-w-control": "min-w-8", "px-control": "px-4", "ps-control": "ps-4", "pe-control": "pe-4",
    "h-nested": "min-h-6", "size-nested": "size-6 p-0", "min-w-nested": "min-w-6", "px-nested": "px-2.5",
    "size-feature": "size-24 p-0", "ps-glyph": "ps-1.5", "gap-gutter": "gap-1", "gap-gutter-half": "gap-0.5",
  }).map(([c, use]) => [c, { removedIn: "1.0.0", use }])),
};
writeFileSync(join(root, "packages/core/generated/nowind.manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
writeFileSync(join(root, "packages/core/generated/nowind.defaults.manifest.json"), JSON.stringify({
  generated: "by tooling/build/utilities.mjs; edit DEFAULT_TOKENS there, not this file",
  description: "Element defaults, in the nowind.defaults layer (after nowind.reset, before nowind.styles): buttons, text fields, selects, textareas, checkboxes, radios, sliders, links, labels, table cells and dialogs take styled defaults wherever they are. Classless structure is styled too: main (the page), form (stacked parts), a div of buttons (a row), small after a field (help), role status, alert and note (notes), a role group of aria-pressed buttons (segmented), and data-tone on a button or note. Each value reads a token with a fallback; the tokens are not declared anywhere, so setting one on :root or on any region takes effect, and the fallback follows the element's scope and tier. Your CSS in @layer styles beats the defaults, and so does any utility class. Every selector is :where(), so a utility class on the element always wins; the defaults fill only the properties its classes leave unset, so a utility-built control inside the region can still pick up a default it does not set. A button takes the primary fill only with an explicit type=submit; an untyped button in a form submits but stays neutral.",
  interface: { note: "Every token here is an input: set it on :root or a region. See interface in packages/core/src/theme/theme.colors.manifest.json for the deprecation rule.", inputs: DEFAULT_TOKENS.map(([token]) => `--${token}`), public: [] },
  layer: "nowind.defaults",
  tokens: DEFAULT_TOKENS.map(([token, fallback, use]) => ({ token: `--${token}`, fallback, use })),
}, null, 2) + "\n");

// ---- packages/core/generated/classes.md: every base class and its declarations, for readers without a local server ----
const CLASS_NOTES = {
  "table-stack": "On a <table> of rows and cells (the Table component with stack). Below md (768px) each row stacks: the cell marked data-primary (else the first) is a line of its own, at the body size and medium weight, and the other cells follow as one supporting line, small and weak, a gap apart (a wrapped line starts on a cell, with no separator to strand); the header row is kept for screen readers only, so give the table role attributes (role=\"table\", \"row\", \"cell\") so it still reads as one.",
  "select-base": "Not a select on its own: it expects the Select structure, a growing <button type=\"button\"> holding <selectedcontent>, with the field's height, padding and border classes (site/docs/c-select.html). Alone, the caret follows the text and the box is shorter than a control.",
};
// The scope classes the theme and the element defaults define, not a utility: listed first, since a page sets them on a region.
const SCOPES = [
  ["scope", "--F: 1em", "Every length and text token inside recomputes from this element's own font size: scope text-sm makes a small region, scope text-lg a large one."],
  ["palette", "--{palette}-1 to -12, -a1 to -a12, -contrast", "A region with colours of its own: every palette is mixed again from the seeds set on it (--accent-1-seed, --paper-seed), and the colour roles follow."],
  ["light", "color-scheme: light", "Light mode for this region, whatever the page's mode. data-color-mode=\"light\" is the same."],
  ["dark", "color-scheme: dark", "Dark mode for this region, whatever the page's mode. data-color-mode=\"dark\" is the same."],
  ["prose", "@scope (.prose)", "For content you don't write element by element (Markdown, a CMS's body): the blocks inside take the element defaults. data-prose is the same."],
];
for (const [c, , note] of SCOPES) CLASS_NOTES[c] = note;
const buckets = new Map([["Scopes", SCOPES.map(([c, d]) => [c, d])], ...GROUPS.map(([g]) => [g, []])]);
for (const [c, d] of D) buckets.get(GROUPS.find(([, f]) => f(c, d))[0]).push([c, d]);
const md = [
  "# Nowind classes",
  "",
  "Generated by `tooling/build/utilities.mjs` from the theme tokens; do not edit. Every base class in `packages/core/generated/nowind.css` with its declarations, after the scopes the theme and the element defaults define.",
  "",
  `Variants: \`hover:\` on the ${HOVER.length} role-colour, opacity and cursor classes (inside \`@media (hover: hover)\`); ` +
    `${BREAKPOINTS.map(([b, w]) => `\`${b}:\` ${w}px`).join(", ")} on the ${LAYOUT.length} layout classes (display, flex, alignment, text alignment).`,
  "",
  [...buckets.keys()].map((g) => `[${g}](#${g.toLowerCase().replace(/[^a-z0-9 ]/g, "").replace(/ /g, "-")})`).join(" · "),
];
for (const [g, list] of buckets) {
  md.push("", `## ${g}`, "", `${list.length} classes.`, "", "| Class | Declarations |", "|---|---|");
  for (const [c, d] of list) md.push(`| \`.${c}\` | \`${d.replace(/\|/g, "\\|")}\`${CLASS_NOTES[c] ? ` — ${CLASS_NOTES[c]}` : ""} |`);
}
writeFileSync(join(root, "packages/core/generated/classes.md"), md.join("\n") + "\n");
console.log(`packages/core/generated/nowind.css and packages/core/generated/classes.md: ${D.size} classes, ${HOVER.length} hover, ${STATES.reduce((n, [, , l]) => n + l.length, 0)} state, ${LAYOUT.length * BREAKPOINTS.length} responsive, ${(Buffer.byteLength(css) / 1024).toFixed(1)} KiB`);
