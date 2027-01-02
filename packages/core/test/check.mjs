#!/usr/bin/env node
// The core package's checks: its CSS, tokens, manifests, the token interface and the Inter Field face. Usage:
//   node packages/core/test/check.mjs                     check this repository
//   node packages/core/test/check.mjs --self-test [--force] [--since <ref>]   break a copy each way BREAKS lists and confirm each is caught
//   node packages/core/test/check.mjs --list-breaks       one line per break: suite, index, name, expected error, targets
// tooling/checks/check.mjs runs every suite; tooling/checks/breaks.mjs is the harness they share.
import { readFileSync, readdirSync, existsSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { repo, walk, CHECKERS as SHARED, collect, deprecating, unitErrors, isMain, main } from "../../../tooling/checks/breaks.mjs";
import { deprecationErrors } from "../../../tooling/checks/names.mjs";

const TESTS = "packages/core/test/signals.test.mjs";
// The Signals tests are this suite's alone.
export const CHECKERS = [...SHARED, TESTS];

const DATA_PROPS = new Set(["--x", "--y", "--y0", "--w", "--h", "--lo", "--span", "--shape", "--anchor"]);

// The CSS Nowind owns: everything except the copied colour library.
const ownCss = (root) => [
  join(root, "packages/core/src/theme.css"),
  join(root, "packages/core/src/fonts.css"),
  join(root, "packages/core/generated/reset.css"),
  join(root, "packages/core/generated/defaults.css"),
  join(root, "packages/core/generated/nowind.css"),
  ...[join(root, "packages/core/src", "theme"), join(root, "packages/core/generated", "theme")].flatMap((d) => walk(d)).filter((p) => p.endsWith(".css") && !p.includes(`${join("theme", "colors-raw")}`)),
  ...walk(join(root, "packages/core/dist")).filter((p) => p.endsWith(".css")),
];

// Companion suffixes (--{role}--line-height) are named on their own in prose; they are not tokens.
const COMPANIONS = new Set(["line-height", "font-weight", "font-family", "letter-spacing", "font-variant-numeric", "text-transform", "font-style", "font-variant-ligatures"]);

// Inter Field (packages/core/src/fonts.css): Inter's latin file again with its ascent and descent raised by the same amount, so a field's
// caret is as tall as its line and the baseline stays where Inter's is (ascent less descent stays Inter's).
const INTER_SPREAD = 96.875 - 24.21875;
export const fieldFace = (css) => (css.match(/@font-face\s*\{[^}]*font-family:\s*"Inter Field"[^}]*\}/) || [])[0];
function fieldFaceErrors(themeCss) {
  const face = fieldFace(themeCss);
  if (!face) return ['packages/core/src/fonts.css: no "Inter Field" @font-face, which --font-field names. Fix: declare it after the import (packages/core/src/INSTRUCTIONS.md, Fonts).'];
  const pct = (p) => Number((face.match(new RegExp(`${p}:\\s*([\\d.]+)%`)) || [])[1]);
  const a = pct("ascent-override"), d = pct("descent-override"), out = [];
  if (!(Math.abs(a - d - INTER_SPREAD) < 1e-6)) out.push(`packages/core/src/fonts.css: Inter Field's ascent-override (${a}%) less its descent-override (${d}%) isn't Inter's ${INTER_SPREAD}%, so typed text sits off the placeholder's baseline. Fix: raise both by the same amount.`);
  if (!/src:\s*url\("https:\/\/fonts\.gstatic\.com\/s\/inter\/v\d+\/[\w-]+\.woff2"\)/.test(face)) out.push("packages/core/src/fonts.css: Inter Field's src isn't an Inter file on fonts.gstatic.com. Fix: pin the latin, normal Inter file Google's stylesheet serves.");
  return out;
}
// Online (--font-link, which release.mjs runs): the file Google serves today for latin, normal Inter is the one Inter
// Field pins, so a version bump at Google can't quietly drop fields back to the short caret.
export function fieldFaceLinkErrors(themeCss, googleCss) {
  const pinned = ((fieldFace(themeCss) || "").match(/url\("([^"]+)"\)/) || [])[1];
  const block = googleCss.split("/* latin */").slice(1).map((b) => b.slice(0, b.indexOf("}"))).find((b) => /font-family:\s*'Inter';/.test(b) && /font-style:\s*normal/.test(b));
  const served = block && (block.match(/url\(([^)]+)\)/) || [])[1];
  if (!served) return ["packages/core/src/fonts.css: Google's stylesheet serves no latin, normal Inter file. Fix: check the font import URL."];
  return served === pinned ? [] : [`packages/core/src/fonts.css: Inter Field pins ${pinned}, but Google now serves ${served} for latin Inter. Fix: pin the new file (and its unicode-range).`];
}

// A manifest pattern as a regular expression: {a,b} a set, {1..12} a number, -N a number, {palette}, {status} and {role}
// the colour and type-role manifests' names, any other {name} one part. Null when nothing in it is fixed or bounded
// (--{role} alone would match every token).
function patternRegex(p, vocab) {
  let bounded = false;
  const src = p.replace(/[.,|]+$/, "").replace(/\{([^}]*)\}|-N(?=-|$)/g, (all, x) => {
    if (x === undefined) { bounded = true; return "-\\d+"; }
    if (/^\d+\.\.\d+$/.test(x)) { bounded = true; return "\\d+"; }
    if (x.includes(",")) { bounded = true; return `(${x.split(",").join("|")})`; }
    if (vocab[x]) { bounded = true; return `(${vocab[x].join("|")})`; }
    return "[a-z0-9-]+";
  });
  return bounded || /[a-zA-Z0-9]/.test(p.replace(/\{[^}]*\}/g, "").replace(/-N(?=-|$)/g, "")) ? new RegExp("^" + src + "$") : null;
}

// The token interface: the inputs and public tokens each manifest marks under interface, expanded over the tokens the
// theme declares (and the colour library files it imports) and the element defaults' tokens, which no CSS declares.
const INTERFACE_MANIFESTS = ["packages/core/src/theme/theme.colors.manifest.json", "packages/core/src/theme/theme.geometry.manifest.json", "packages/core/src/theme/theme.type-roles.manifest.json",
  "packages/core/generated/theme/theme.typography.manifest.json", "packages/core/generated/theme/theme.space.manifest.json", "packages/core/generated/theme/theme.shadows.manifest.json",
  "packages/core/generated/theme/theme.motion.manifest.json", "packages/core/generated/nowind.defaults.manifest.json"];
export const LOCK = "packages/core/src/theme/tokens.lock.json";
export function tokenInterface(root) {
  const errors = [];
  const read = (f) => JSON.parse(readFileSync(join(root, f), "utf8"));
  const colors = read("packages/core/src/theme/theme.colors.manifest.json");
  const vocab = { palette: Object.keys(colors.palettes), status: ["danger", "warning", "success", "info"], role: read("packages/core/src/theme/theme.type-roles.manifest.json").roles.map((r) => r.role.slice(2)) };
  const files = [...["packages/core/src/theme", "packages/core/generated/theme"].flatMap((d) => readdirSync(join(root, d)).filter((n) => n.endsWith(".css")).map((n) => join(root, d, n)))];
  for (const f of [...files]) for (const m of readFileSync(f, "utf8").matchAll(/@import\s+"([^"]*colors-raw\/[^"]+\.css)"/g)) files.push(join(dirname(f), m[1]));
  const universe = new Set();
  for (const f of new Set(files)) if (existsSync(f)) for (const m of readFileSync(f, "utf8").matchAll(/(--[\w-]+)\s*:/g)) universe.add(m[1]);
  const defaults = read("packages/core/generated/nowind.defaults.manifest.json").tokens.map((t) => t.token);
  for (const t of defaults) universe.add(t);
  const inputs = new Set(), pub = new Set();
  for (const f of INTERFACE_MANIFESTS) {
    const marks = read(f).interface;
    if (!marks) { errors.push(`${f}: has no interface block. Fix: mark its inputs and public tokens (an empty list when it has none).`); continue; }
    for (const kind of ["inputs", "public"]) for (const p of marks[kind] || []) {
      const re = patternRegex(p, vocab) || new RegExp("^" + p + "$");
      const hits = [...universe].filter((t) => re.test(t));
      if (!hits.length) errors.push(`${f}: interface.${kind} names ${p}, which matches no token. Fix: name a token the theme declares, or drop the mark.`);
      for (const t of hits) (kind === "inputs" ? inputs : pub).add(t);
    }
  }
  for (const t of inputs) pub.delete(t);
  return { errors, inputs, public: pub, defaults, universe };
}

// The released interface: every input and public token, in the lock, kept until a deprecation entry lets it go.
function interfaceErrors(root) {
  const { errors, inputs, public: pub, universe: known } = tokenInterface(root);
  const version = JSON.parse(readFileSync(join(root, "packages/core/package.json"), "utf8")).version;
  if (!existsSync(join(root, LOCK))) return [...errors, `${LOCK}: missing. Fix: node tooling/checks/check.mjs --lock-tokens.`];
  const lock = JSON.parse(readFileSync(join(root, LOCK), "utf8"));
  const gone = new Map((lock.deprecated || []).map((d) => [d.token, d]));
  for (const d of lock.deprecated || []) {
    if (!lock.inputs.includes(d.token) && !lock.public.includes(d.token)) errors.push(`${LOCK}: deprecates ${d.token}, which the interface never held. Fix: drop the entry.`);
    else errors.push(...deprecationErrors(LOCK, d.token, d, (due) => (due ? inputs.has(d.token) || pub.has(d.token) : known.has(d.token)), version));
  }
  for (const [kind, now] of [["inputs", inputs], ["public", pub]]) for (const t of lock[kind]) {
    if (gone.has(t)) continue;
    if (kind === "inputs" ? !inputs.has(t) : !inputs.has(t) && !pub.has(t)) errors.push(`${LOCK}: ${kind === "inputs" ? "input" : "public token"} ${t} disappeared from the interface without a deprecation entry. Fix: keep it (an alias is enough), or add {token, since, use, removeIn} to deprecated in ${LOCK}.`);
  }
  // A scope that declares an input again puts the default back over a value set on :root. --F is each scope's own by
  // design, and --section-gap follows the tier.
  for (const f of ["packages/core/src/theme/theme.colors.css", "packages/core/src/theme/theme.geometry.css", "packages/core/src/theme/theme.type-roles.css", "packages/core/generated/theme/theme.typography.css"].filter((x) => existsSync(join(root, x))))
    for (const m of readFileSync(join(root, f), "utf8").matchAll(/([^{};]*\.(?:scope|tier-)[^{};]*)\{([^{}]*)\}/g)) for (const d of m[2].matchAll(/(--[\w-]+)\s*:/g))
      if (inputs.has(d[1]) && !["--F", "--section-gap"].includes(d[1])) errors.push(`${f}: ${d[1]} is an input, but ${m[1].trim()} declares it again, so a value set on :root stops at a scope. Fix: declare it on :root alone.`);
  const example = join(root, "packages/core/examples/brand.css");
  if (existsSync(example)) for (const m of readFileSync(example, "utf8").matchAll(/(--[\w-]+)\s*:/g)) if (!inputs.has(m[1])) errors.push(`packages/core/examples/brand.css: sets ${m[1]}, which is not an input. Fix: set only the inputs the manifests mark (interface.inputs), or mark it.`);
  for (const t of inputs) if (lock.public.includes(t)) errors.push(`${LOCK}: ${t} is an input but still listed as public only. Fix: node tooling/checks/check.mjs --lock-tokens.`);
  for (const t of [...inputs, ...pub]) if (!lock.inputs.includes(t) && !lock.public.includes(t)) errors.push(`${LOCK}: ${t} is marked ${inputs.has(t) ? "an input" : "public"} but is not in the lock. Fix: node tooling/checks/check.mjs --lock-tokens, which adds it (and never removes one).`);
  return errors;
}

// The token interface as DTCG tokens (packages/core/generated/nowind.tokens.json, which design tools load): exactly the lock's inputs
// and public tokens that aren't deprecated, each with a $type and a resolved $value (no var(), calc() or light-dark(),
// in light or dark), found by the CSS name each carries, not by its path.
const DTCG = "packages/core/generated/nowind.tokens.json";
function dtcgErrors(root) {
  if (!existsSync(join(root, DTCG))) return [`${DTCG}: missing. Fix: node tooling/build/tokens.mjs.`];
  const lock = JSON.parse(readFileSync(join(root, LOCK), "utf8"));
  const gone = new Set((lock.deprecated || []).map((d) => d.token));
  const kind = new Map([...lock.inputs.map((t) => [t, "input"]), ...lock.public.map((t) => [t, "public"])].filter(([t]) => !gone.has(t)));
  const errors = [], seen = new Set(), values = new Map();
  const visit = (node, path) => {
    for (const [k, v] of Object.entries(node)) {
      if ((k.startsWith("$") && k !== "$root") || !v || typeof v !== "object") continue;
      if (!("$value" in v)) { visit(v, [...path, k]); continue; }
      const ext = v.$extensions?.["dev.nowind"] || {};
      const name = ext.css || [...path, k].join(".");
      if (!ext.css) errors.push(`${DTCG}: the token at ${[...path, k].join(".")} names no CSS property ($extensions["dev.nowind"].css). Fix: node tooling/build/tokens.mjs.`);
      if (!v.$type) errors.push(`${DTCG}: ${name} has no $type. Fix: give tooling/build/tokens.mjs a type for it.`);
      const residue = /var\(|calc\(|light-dark\(/.exec(JSON.stringify([v.$value, ext.modes?.dark ?? null]));
      if (residue) errors.push(`${DTCG}: ${name}'s value isn't resolved: it keeps ${residue[0]}. Fix: resolve it in tooling/build/tokens.mjs.`);
      if (seen.has(name)) errors.push(`${DTCG}: holds ${name} twice.`);
      seen.add(name);
      values.set(name, v.$value);
      if (!kind.has(name)) errors.push(`${DTCG}: holds ${name}, which isn't an input or public token in ${LOCK}. Fix: node tooling/build/tokens.mjs.`);
      else if (ext.interface !== kind.get(name)) errors.push(`${DTCG}: marks ${name} ${ext.interface}, but ${LOCK} has it ${kind.get(name)}. Fix: node tooling/build/tokens.mjs.`);
    }
  };
  visit(JSON.parse(readFileSync(join(root, DTCG), "utf8")), []);
  // A browser without corner-shape gets its own values in @supports not; they aren't the tokens'.
  const geometry = readFileSync(join(root, "packages/core/src/theme/theme.geometry.css"), "utf8"), [main, fallback = ""] = geometry.split(/@supports not/);
  for (const [, name] of fallback.matchAll(/(--[\w-]+):/g)) {
    const want = Number(new RegExp(`${name}:\\s*([\\d.]+);`).exec(main)?.[1]);
    if (values.has(name) && Number(values.get(name)) !== want) errors.push(`${DTCG}: ${name} is ${values.get(name)}, the fallback's value, not ${want}. Fix: declarations() in tooling/build/tokens.mjs skips @supports not.`);
  }
  for (const t of kind.keys()) if (!seen.has(t)) errors.push(`${DTCG}: lacks ${t}, which ${LOCK} has. Fix: node tooling/build/tokens.mjs.`);
  return errors;
}

// The token registry (packages/core/generated/tokens.registry.json, for agents): one record for every input and public
// token in the lock that isn't deprecated, each with its kind, derivation, scaling, avoid and instead.
const REGISTRY = "packages/core/generated/tokens.registry.json";
function registryErrors(root) {
  if (!existsSync(join(root, REGISTRY))) return [`${REGISTRY}: missing. Fix: node tooling/build/tokens.mjs.`];
  const lock = JSON.parse(readFileSync(join(root, LOCK), "utf8"));
  const gone = new Set((lock.deprecated || []).map((d) => d.token));
  const want = [...lock.inputs, ...lock.public].filter((t) => !gone.has(t));
  const { tokens = [] } = JSON.parse(readFileSync(join(root, REGISTRY), "utf8"));
  const by = new Map(tokens.map((t) => [t.token, t]));
  const errors = [];
  const colors = JSON.parse(readFileSync(join(root, "packages/core/src/theme/theme.colors.manifest.json"), "utf8"));
  const border = colors.roles.flatMap(group => group.tokens).find(row => row.neutral === "--border");
  const roles = [...Object.keys(colors.palettes).filter(name => name.startsWith("accent-")), ...colors.statuses.palettes];
  for (const name of ["--border", ...roles.map(role => "--border-" + role)]) {
    const purpose = name === "--border" ? border?.neutralUse : border?.use;
    if (!purpose || border.neutralUse === border.use || by.get(name)?.purpose !== purpose) {
      errors.push(`${REGISTRY}: ${name} needs its own border purpose. Fix: keep neutralUse separate from use in the color manifest and rebuild.`);
    }
  }
  for (const t of want) {
    const r = by.get(t);
    if (!r) { errors.push(`${REGISTRY}: lacks ${t}, which ${LOCK} has. Fix: buildRegistry in tooling/build/tokens.mjs.`); continue; }
    const kind = lock.inputs.includes(t) ? "input" : "public";
    if (r.kind !== kind) errors.push(`${REGISTRY}: ${t} must be marked ${kind} to match ${LOCK}. Fix: node tooling/build/tokens.mjs.`);
    for (const k of ["derivation", "avoid", "instead"]) if (typeof r[k] !== "string" || !r[k]) errors.push(`${REGISTRY}: ${t} has no ${k}. Fix: buildRegistry in tooling/build/tokens.mjs.`);
    if (typeof r.scales?.base !== "boolean" || typeof r.scales?.viewport !== "boolean") errors.push(`${REGISTRY}: ${t} doesn't say whether it scales. Fix: buildRegistry in tooling/build/tokens.mjs.`);
  }
  return errors;
}

// Adds every input and public token the manifests mark to the lock; never removes or narrows one.
export function lockTokens(root) {
  const { errors, inputs, public: pub } = tokenInterface(root);
  if (errors.length) return errors;
  const path = join(root, LOCK);
  const lock = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : { description: "", inputs: [], public: [], deprecated: [] };
  lock.description = "The released token interface, append-only: every input (a token you may set) and public token (one you may read) Nowind has marked. node tooling/checks/check.mjs --lock-tokens adds what the manifests' interface blocks mark and never removes a name. A token here leaves the theme only with an entry in deprecated: {token, since, use, removeIn}. check.mjs fails a token that disappears without one.";
  lock.inputs = [...new Set([...lock.inputs, ...inputs])].sort();
  lock.public = [...new Set([...lock.public, ...pub])].filter((t) => !lock.inputs.includes(t)).sort();
  lock.deprecated ||= [];
  writeFileSync(path, JSON.stringify(lock, null, 2) + "\n");
  return [];
}

export function check(root, { until } = {}) {
  const errors = collect(until);
  const rel = (p) => relative(root, p);

  // The Inter Field face keeps Inter's baseline, and the online link check fails on a stylesheet that serves another file.
  {
    const theme = readFileSync(join(root, "packages/core/src/theme.css"), "utf8");
    if (/@import\s+(url\()?["']?(https?:)?\/\//.test(theme) || /@font-face/.test(theme)) errors.push("packages/core/src/theme.css: imports or declares a font from another host, so the bundle makes an external request. Fix: keep web fonts in packages/core/src/fonts.css (packages/core/src/INSTRUCTIONS.md, Fonts).");
    const themeCss = readFileSync(join(root, "packages/core/src/fonts.css"), "utf8");
    errors.push(...fieldFaceErrors(themeCss));
    const pinned = ((fieldFace(themeCss) || "").match(/url\("([^"]+)"\)/) || [])[1];
    const sheet = (url) => `/* latin */\n@font-face {\n  font-family: 'Inter';\n  font-style: normal;\n  src: url(${url}) format('woff2');\n}`;
    if (pinned && (fieldFaceLinkErrors(themeCss, sheet(pinned)).length || !fieldFaceLinkErrors(themeCss, sheet("https://fonts.gstatic.com/s/inter/v99/new.woff2")).length)) errors.push("tooling/checks/check.mjs: the font link check misreads a Google stylesheet. Fix: fieldFaceLinkErrors.");
    // The self-hosted fonts (tooling/build/fonts.mjs) follow packages/core/src/fonts.css: Inter Field is the same face read from its local copy,
    // and every file a local face names is in packages/core/generated/fonts/.
    const localCss = existsSync(join(root, "packages/core/generated/fonts.local.css")) ? readFileSync(join(root, "packages/core/generated/fonts.local.css"), "utf8") : "";
    const localField = fieldFace(localCss);
    const strip = (face) => (face || "").replace(/url\("[^"]+"\)/, "url()").replace(/\s+/g, " ").trim();
    if (!localField || strip(localField) !== strip(fieldFace(themeCss))) errors.push("packages/core/generated/fonts.local.css: its Inter Field face isn't packages/core/src/fonts.css's. Fix: node tooling/build/fonts.mjs (online), then node tooling/build/bundle.mjs.");
    for (const [, f] of localCss.matchAll(/url\("\.\/fonts\/([^"]+)"\)/g)) if (!["generated", "src"].some((d) => existsSync(join(root, "packages/core", d, "fonts", f)))) errors.push(`packages/core/generated/fonts.local.css: names fonts/${f}, which neither packages/core/generated/fonts/ nor packages/core/src/fonts/ holds. Fix: node tooling/build/fonts.mjs (online), or add the file.`);
    const famsRemote = new Set([...decodeURIComponent((themeCss.match(/@import\s+url\("([^"]+)"\)/) || [, ""])[1]).matchAll(/family=([^:&]+)/g)].map((m) => m[1].replace(/\+/g, " ")).concat([...themeCss.matchAll(/font-family:\s*"([^"]+)"/g)].map((m) => m[1]).filter((f) => f !== "Inter Field")));
    const famsLocal = new Set([...localCss.matchAll(/font-family:\s*"([^"]+)"/g)].map((m) => m[1]).filter((f) => f !== "Inter Field"));
    if ([...famsRemote].sort().join() !== [...famsLocal].sort().join()) errors.push(`packages/core/generated/fonts.local.css: holds ${[...famsLocal].join(", ") || "no faces"}, but packages/core/src/fonts.css loads ${[...famsRemote].join(", ")}. Fix: node tooling/build/fonts.mjs (online).`);
  }

  // 1. No comments in the CSS. 2. color-mix() only in the palette steps tooling/build/palettes.mjs writes.
  for (const file of ownCss(root)) {
    const css = readFileSync(file, "utf8");
    if (/\/\*/.test(css)) errors.push(`${rel(file)}: has a comment. Fix: move the note into its manifest.`);
    const built = /^packages\/core\/(generated\/theme\/theme\.palettes\.css|dist\/)/.test(rel(file));
    const steps = built ? css.replace(/--(?:accent-\d|neutral|danger|warning|success|info)-a?\d+\s*:[^;}]*/g, "") : css;
    if (/color-mix\(/.test(steps)) errors.push(`${rel(file)}: uses color-mix() outside the palette steps. Fix: use an alpha step (--{palette}-a1..a12).`);
    // Chromium 158 and 159 lose the hue of a near-grey here, so the colour turns pink.
    if (/oklch\(from [^;}]*\bh\b/.test(css)) errors.push(`${rel(file)}: keeps a hue in oklch(from …), which Chromium 158 and 159 lose on a near-grey. Fix: oklab(from … l a b).`);
  }

  // The colours manifest names the family each palette takes its default seed from (the docs and the token descriptions
  // print it).
  for (const [name, p] of Object.entries(JSON.parse(readFileSync(join(root, "packages/core/src/theme/theme.colors.manifest.json"), "utf8")).palettes)) {
    const [seed, n] = name === "neutral" ? ["paper", 1] : [name, 9];
    const css = readFileSync(join(root, "packages/core/generated/theme/theme.palettes.css"), "utf8"), step = JSON.parse(readFileSync(join(root, `packages/core/generated/theme/colors-raw/${p.family}.json`), "utf8")).steps[n];
    if (!css.includes(`--${seed}-seed: ${step.light.css === step.dark.css ? step.light.css : `light-dark(${step.light.css}, ${step.dark.css})`};`)) errors.push(`packages/core/src/theme/theme.colors.manifest.json: says ${name} is ${p.family}, but --${seed}-seed isn't ${p.family} ${n}. Fix: node tooling/build/palettes.mjs, and the palette's use and contrastNote.`);
  }

  // The text edge uses the rendered corner, including a pill's height limit.
  const reset = readFileSync(join(root, "packages/core/generated/reset.css"), "utf8");
  if (!reset.includes("--_cap: calc((var(--_cap-h) + clamp(0px, var(--_cap-r), var(--_cap-h) / 2) / var(--_cap-k)) / 3)"))
    errors.push("packages/core/generated/reset.css: text padding must use a third of the height and a third of the clamped, curve-adjusted radius. Fix: the cap formula in tooling/build/utilities.mjs.");
  if (!reset.includes('@property --_cap-r { syntax: "<length>"; inherits: false; initial-value: 0px; }'))
    errors.push("packages/core/generated/reset.css: normalize unitless zero radii to 0px before computing text padding.");
  const utilities = readFileSync(join(root, "packages/core/generated/nowind.css"), "utf8");
  if (!/\.corner-round \{[^}]*--_cap-side-k: 1/.test(utilities) ||
      !["s", "e"].every(side => utilities.split(".rounded-" + side + "-sm {")[1]?.split("}")[0].includes("var(--_cap-side-k)")))
    errors.push("packages/core/generated/nowind.css: corner-round must apply to both logical text edges.");
  // 2d. Nowind's own corners take the theme's curve and only they do: a radius sets corner-shape: var(--corner-shape)
  // beside it, a pill or a circle round, an inherited radius inherit; no rule on * sets it, so an author's circle stays
  // round. What a person presses takes the control face.
  for (const name of ["reset", "defaults", "nowind", "roles", "recipes"]) {
    const rel = name === "recipes" ? "packages/core/dist/nowind.recipes.css" : `packages/core/generated/${name}.css`, file = join(root, rel);
    if (!existsSync(file)) continue;
    const css = readFileSync(file, "utf8");
    for (const m of css.matchAll(/([^{};]+)\{([^{}]*radius:\s*(?:9999px|50%)[^{}]*)\}/g))
      if (!/(^|[;\s])corner-shape:\s*round/.test(m[2]) && (m[2].match(/-shape:\s*round/g) ?? []).length < (m[2].match(/radius:/g) ?? []).length) errors.push(`${rel}: ${m[1].trim()} is a pill or a circle without corner-shape: round, so --corner-shape squares it. Fix: add it in tooling/build/utilities.mjs.`);
    for (const m of css.matchAll(/([^{};]+)\{([^{}]*)\}/g)) {
      const body = m[2], radius = [...body.matchAll(/(?:^|[;\s])border-(?:[a-z-]+-)?radius:\s*([^;]+)/g)].map((x) => x[1].trim()).filter((v) => !/^0(px)?$/.test(v));
      if (radius.length && !/corner-(?:[a-z-]+-)?shape:/.test(body)) errors.push(`${rel}: ${m[1].trim()} sets a radius without a corner-shape, so it draws a rounder corner than the rest. Fix: corner-shape: var(--corner-shape) beside it in tooling/build/utilities.mjs.`);
      if (/(?:^|[,(])\s*\*/.test(m[1]) && /corner-shape:/.test(body)) errors.push(`${rel}: ${m[1].trim()} sets corner-shape on every element, so an author's own circle is squared. Fix: set it beside each radius.`);
    }
    // corner-shape doesn't inherit by itself, so a wash drawn over a control would be rounder than the control.
    for (const m of css.matchAll(/([^{};]+)\{([^{}]*border-radius:\s*inherit[^{}]*)\}/g))
      if (!/corner-shape:\s*inherit/.test(m[2])) errors.push(`${rel}: ${m[1].trim()} inherits its radius without corner-shape: inherit, so it draws another corner than the part it covers. Fix: add it in tooling/build/utilities.mjs.`);
    // The chosen option's fill is inverse, so a rule that colours the options of a group must leave it out.
    for (const m of css.matchAll(/([^{};]*optgroup option[^{};]*)\{[^{}]*(?:^|[;\s{])color:[^{}]*\}/g))
      if (!/:not\([^)]*:checked/.test(m[1])) errors.push(`${rel}: ${m[1].trim()} colours the chosen option too, so its text disappears into its fill. Fix: :not(:checked) in tooling/build/utilities.mjs.`);
    if (name === "defaults") for (const [sel, what] of [["button, select, textarea", "a control"], ["a:is(.h-6,", "a link at a control's height"], [".size-8,", "a square link at a control's height"]])
      if (![...css.matchAll(/([^{};]+)\{([^{}]*)\}/g)].some((m) => m[1].includes(sel) && m[2].includes("font-family: var(--font-control)"))) errors.push(`packages/core/generated/defaults.css: ${what} doesn't take --font-control. Fix: NAMED and LINKED in tooling/build/utilities.mjs.`);
  }

  // 2e. The border widths are written widest reach first (all sides, an axis, one side), so border-0 border-t and
  // border-2 border-b-0 do what they say.
  {
    const rel = "packages/core/generated/nowind.css", file = join(root, rel);
    const at = existsSync(file) ? [...readFileSync(file, "utf8").matchAll(/^  \.border(?:-([trblsexy]))?(?:-[024])? \{/gm)].map((m) => [m[0].trim().slice(0, -2), !m[1] ? 0 : /[xy]/.test(m[1]) ? 1 : 2]) : [];
    if (at.length !== 36) errors.push(`${rel}: ${at.length} border width classes, not 36, so their order isn't checked. Fix: this check, or the widths in tooling/build/utilities.mjs.`);
    const late = at.find(([, reach], i) => i && reach < at[i - 1][1]);
    if (late) errors.push(`${rel}: ${late[0]} is written after a class for fewer sides, so it overrides it (border-0 border-t draws nothing). Fix: all sides, then an axis, then one side in tooling/build/utilities.mjs.`);
  }

  // 2c. Every colour outside the theme reads a token: no hex, colour function or named colour in a declaration of the
  // reset, the defaults, the utilities or the packs once its var() reads are set aside. Allowed: transparent,
  // currentColor, Tailwind's empty shadow #0000, a mask (its colours are alpha, not paint) and the .debug class's red
  // outline, a development aid.
  {
    const NAMED = "red|green|blue|black|white|gray|grey|silver|yellow|orange|purple|pink|magenta|cyan|aqua|lime|navy|teal|maroon|olive|fuchsia|brown|gold|violet|indigo";
    const raw = new RegExp(`#[0-9a-f]{3,8}\\b|\\b(?:rgba?|hsla?|hwb|oklch|oklab|lab|lch|color)\\(|(?<![\\w-])(?:${NAMED})(?![\\w-])`, "i");
    const strip = (v) => { let out = v, prev; do { prev = out; out = out.replace(/var\([^()]*\)/g, ""); } while (out !== prev); return out; };
    for (const name of ["reset", "defaults", "nowind", "roles"]) {
      const file = join(root, "packages/core/generated", `${name}.css`);
      if (!existsSync(file)) continue;
      for (const m of readFileSync(file, "utf8").matchAll(/([^{};]+)\{([^{}]*)\}/g)) {
        const sel = m[1].trim();
        if (sel === ".debug") continue;
        for (const d of m[2].split(";")) {
          const i = d.indexOf(":");
          if (i < 0 || /^(-webkit-)?mask/.test(d.slice(0, i).trim())) continue;
          const value = strip(d.slice(i + 1)).replace(/#0000\b/g, "");
          const hit = raw.exec(value);
          if (hit) errors.push(`packages/core/generated/${name}.css: ${sel} { ${d.trim()} } sets a colour, ${hit[0]}, that reads no token. Fix: read a palette step or role (var(--{palette}-{step})) in its script in tooling/build/.`);
        }
      }
    }
  }

  // 2f. The reset colours a field's placeholder from a neutral step at full opacity, or each browser draws its own grey.
  if (!/::placeholder \{ color: var\(--neutral-\d+\); opacity: 1; \}/.test(readFileSync(join(root, "packages/core/generated/reset.css"), "utf8")))
    errors.push("packages/core/generated/reset.css: ::placeholder takes no neutral step at opacity 1, so each browser draws its own grey. Fix: set it beside ::selection in tooling/build/utilities.mjs.");
  // 2h. An option's state paint leaves out the copy in the field (selectedcontent): WebKit draws that copy with the option's rules.
  for (const m of readFileSync(join(root, "packages/core/generated/nowind.css"), "utf8").matchAll(/([^{}]*\.select-base option:(?!:)[^{}]*)\{[^{}]*background:/g)) for (const sel of m[1].split(/,(?![^(]*\))/))
    if (!sel.includes(":not(selectedcontent *)")) errors.push(`packages/core/generated/nowind.css: ${sel.trim()} paints the value in the field too, a dark bar in WebKit. Fix: add :not(selectedcontent *) in tooling/build/utilities.mjs.`);
  // 2g. --field-border reaches a field drawn with classes, at rest and on hover, more contrast gives every field an edge that
  // hover and a press don't weaken, and what sits on an accent band takes a focus ring other than the accent's, which a
  // neutral ground or an overlay on the band puts back.
  {
    const text = (f) => readFileSync(join(root, "packages/core/generated", f), "utf8"), css = text("nowind.css"), base = text("reset.css"), bare = text("defaults.css"), roles = text("roles.css");
    const drawn = "\\.focus-within\\\\:border-accent-1-8\\)", not = "[^{]*", more = "and \\(prefers-contrast: more\\) \\{\\s*", hover = "var\\(--field-border-hover, var\\(--field-border, var\\(--neutral-10\\)\\)\\)";
    for (const [what, sheet, pattern] of [
      ["--field-border doesn't reach a field drawn with border-transparent", css, `${drawn}\\.border-transparent \\{ border-color: var\\(--field-border, transparent\\)`],
      ["--field-border doesn't reach a drawn field's hover", css, `${drawn}\\.hover\\\\:border-neutral-7:hover${not}\\{ border-color: var\\(--field-border-hover, var\\(--field-border, `],
      ["more contrast gives a drawn field no edge", css, `prefers-contrast: more\\) \\{\\s*:where\\(${not}${drawn}\\.border-transparent \\{ border-color: var\\(--field-border, var\\(--neutral-9`],
      ["under more contrast hover weakens a drawn field's edge", css, `\\(hover: hover\\) ${more}:where\\(${not}:hover${not}\\{ border-color: ${hover}`],
      ["under more contrast a press weakens a drawn field's edge", css, `\\(hover: none\\) ${more}:where\\(${not}:active${not}\\{ border-color: ${hover}`],
      ["under more contrast hover weakens a bare field's edge", bare, `\\(hover: hover\\) ${more}:where\\(${not}:hover \\{ border-color: ${hover}`],
      ["a scroller that is an accent band keeps the accent ring on its scroll buttons", css, "\\.bg-accent-1-9\\.scroll-buttons::scroll-button\\(\\*\\):focus-visible \\{ outline-color: var\\(--neutral-contrast-black"],
      ["a neutral scroller on an accent band takes the black ring on its scroll buttons", css, "\\.bg-neutral-1\\.scroll-buttons::scroll-button\\(\\*\\):focus-visible \\{ outline-color: var\\(--solid-accent-1"],
      ["a carousel's dots take its children's ring, not the ring of what it sits on", css, "\\.scroll-markers \\{ --_dot-ring: var\\(--_ring, var\\(--solid-accent-1\\)\\); \\}[^]*::scroll-marker:focus-visible \\{ outline: 2px solid var\\(--_dot-ring\\)"],
      ["what sits on bg-solid-accent-1 keeps the accent ring", roles, "\\.bg-solid-accent-1\\) > :where\\(\\*\\) \\{ --_ring: var\\(--neutral-contrast-black"],
    ]) if (!new RegExp(pattern).test(sheet)) errors.push(`packages/core/generated: ${what}. Fix: keep the FIELD, EDGE and BANDS rules in tooling/build/utilities.mjs.`);
    const rings = [...base.matchAll(/^ *:where\(([^)]*)\) > :where\(\*\) \{ --_ring: ([^;]+); \}/gm)].map((m) => [m[1], m[2]]), last = rings.findLastIndex(([, v]) => v === "initial");
    const lacks = [1, 2, 3, 4].flatMap((n) => [`.bg-accent-${n}-9`, `.bg-accent-${n}-10`]).filter((c) => rings.findIndex(([on, v]) => on === c && v !== "initial") <= last);
    if (lacks.length || !base.includes(":where(:focus-visible) { outline: 2px solid var(--_ring, "))
      errors.push(`packages/core/generated/reset.css: the focus ring keeps the accent on ${lacks.join(", ") || "every band"}, where it hardly shows. Fix: keep BANDS, after GROUNDS, and RING in tooling/build/utilities.mjs.`);
    const grounds = ["[popover]", "dialog", ".bg-page", ".bg-white", ".bg-black", ...Array.from({ length: 13 }, (_, n) => `.bg-neutral-${n}`)].filter((c) => !rings.some(([on, v]) => v === "initial" && on === c))
      .concat(["bg", "bg-strong", "bg-component-weak", "bg-component", "bg-component-strong", "bg-solid", "bg-solid-strong", "bg-inverse"].filter((c) => !roles.includes(`:where(.${c}) > :where(*) { --_ring: initial; }`)).map((c) => `.${c}`));
    if (grounds.length) errors.push(`packages/core/generated: a neutral ground on an accent band keeps the black focus ring (${grounds.join(", ")}). Fix: keep GROUNDS and the roles pack's own in tooling/build/utilities.mjs.`);
  }
  // 2b. Every Nowind layer sits under one nowind layer, so a page's own reset, defaults or styles layer (or Tailwind's)
  // never merges with one of Nowind's: each layer file opens with the full nested order, and no CSS of Nowind's
  // declares a bare theme, packs, reset, defaults, styles, recipes or utilities layer. The fonts are unlayered. The theme's tokens sit in
  // nowind.theme, under nowind.packs, so a pack beats a default and an unlayered value of yours beats both.
  {
    const steps = ["sm", "md", "lg", "xl", "2xl"];
    const order = "@layer nowind.theme,nowind.packs,nowind.reset,nowind.defaults,nowind.styles,nowind.recipes,nowind.utilities;"
      + `@layer ${["base", ...steps.map((b) => `bp-${b}`), ...steps.map((c) => `cq-${c}`), "scroll", "state"].map((x) => `nowind.utilities.${x}`).join(",")};`;
    const flat = (css) => css.replace(/\s+/g, " ").replace(/\s*([,;])\s*/g, "$1").trimStart();
    const layerFiles = ["packages/core/src/theme.css", "packages/core/generated/reset.css", "packages/core/generated/defaults.css", "packages/core/generated/nowind.css", "packages/core/generated/roles.css",
      ...walk(join(root, "packages/core/dist")).filter((p) => p.endsWith(".css")).map(rel).filter((f) => !["packages/core/dist/nowind.fonts.css", "packages/core/dist/nowind.fonts.local.css"].includes(f))];
    for (const f of layerFiles) {
      if (!flat(readFileSync(join(root, f), "utf8")).startsWith(order)) errors.push(`${f}: doesn't open with Nowind's nested layer order (@layer nowind.theme, nowind.packs, nowind.reset, nowind.defaults, nowind.styles, nowind.recipes, nowind.utilities; then the nowind.utilities sublayers), so linked beside another part it can cascade differently. Fix: regenerate it (node tooling/build/utilities.mjs, bundle.mjs, recipes.mjs).`);
    }
    const css = [...new Set([...ownCss(root), ...["packages/core/generated/roles.css", "packages/core/examples/brand.css"].map((f) => join(root, f))])].filter(existsSync);
    for (const file of css) {
      const bare = readFileSync(file, "utf8").match(/@layer\s+(?:[\w.-]+\s*,\s*)*(theme|packs|reset|defaults|styles|recipes|utilities)\b(?![\w.-])/);
      if (bare) errors.push(`${rel(file)}: declares a bare @layer ${bare[1]}, outside the nowind layer, so it merges with any page's own ${bare[1]} layer. Fix: name it nowind.${bare[1]}.`);
    }
  }

  // 2k. The reset comes after the theme, whose [data-color-mode] and .light, .dark rules pick a page's mode: a color-scheme
  // the reset or the defaults set leaves out a page that picks one.
  for (const f of ["packages/core/generated/reset.css", "packages/core/generated/defaults.css"]) {
    for (const m of readFileSync(join(root, f), "utf8").matchAll(/([^{};]+)\{[^{}]*\bcolor-scheme\s*:/g)) {
      if (!m[1].includes(":not(.light, .dark, [data-color-mode])")) errors.push(`${f}: ${m[1].trim()} sets color-scheme after the theme, so data-color-mode no longer switches the page. Fix: :where(html:not(.light, .dark, [data-color-mode])) in tooling/build/utilities.mjs.`);
    }
  }
  // 2j. Every token the theme declares is in nowind.theme: one outside a layer would beat a pack and an app's own earlier value.
  for (const m of readFileSync(join(root, "packages/core/src/theme.css"), "utf8").matchAll(/@import\s+"([^"]+)"([^;]*);/g)) {
    if (m[2].trim() !== "layer(nowind.theme)") errors.push(`packages/core/src/theme.css: imports ${m[1]} outside nowind.theme, so its tokens beat a pack and an app's own. Fix: @import "${m[1]}" layer(nowind.theme);`);
  }
  for (const file of walk(join(root, "packages/core/dist")).filter((p) => p.endsWith(".css"))) {
    // The blocks around each declaration: one of them has to be a layer, whatever @media or @supports it also sits in.
    const open = [];
    const css = readFileSync(file, "utf8").replace(/"(?:\\.|[^"\\])*"/g, '""');
    for (const m of css.matchAll(/([^{};]*)([{};])/g)) {
      if (m[2] === "{") { open.push(m[1].trim()); continue; }
      if (open.length && !open.some((at) => /^@(?:layer\s+nowind\.|(?:-webkit-)?keyframes\b)/.test(at)) && /^\s*--[\w-]+\s*:/.test(m[1])) { errors.push(`${rel(file)}: sets ${m[1].trim().split(":")[0]} on ${open.at(-1).slice(0, 60)} outside any nowind layer. Fix: node tooling/build/bundle.mjs, which keeps the theme in nowind.theme.`); break; }
      if (m[2] === "}") open.pop();
    }
  }

  // 2i. The colour library ships only what is read: a step holds its light and dark values itself, and its 19-step tonal
  // scale stays in the .json files. Copying the library in brings both back until tooling/build/alpha.mjs runs.
  for (const file of walk(join(root, "packages/core/generated", "theme", "colors-raw")).filter((p) => p.endsWith(".css"))) {
    const unread = readFileSync(file, "utf8").match(/(--(?:palette-[\w-]+|colors-[\w-]+-(?:light|dark)))\s*:/);
    if (unread) errors.push(`${rel(file)}: declares ${unread[1]}, which nothing reads. Fix: node tooling/build/alpha.mjs, which trims the library as it was copied; take out by hand a line it leaves.`);
  }

  // 3. Every concrete token a manifest names is defined in the CSS.
  const defined = new Set();
  for (const file of [...ownCss(root), ...walk(join(root, "packages/core/generated", "theme", "colors-raw")).filter((p) => p.endsWith(".css"))]) {
    for (const m of readFileSync(file, "utf8").matchAll(/(--[\w-]+)\s*:/g)) defined.add(m[1]);
  }
  const manifests = [join(root, "packages/core/generated/nowind.manifest.json"), ...["packages/core/src/theme", "packages/core/generated/theme"].flatMap((d) => readdirSync(join(root, d)).filter((n) => n.endsWith(".manifest.json")).map((n) => join(root, d, n)))];
  for (const file of manifests) {
    const text = readFileSync(file, "utf8");
    JSON.parse(text);
    // A token followed by "-{", "-N" or a placeholder is a pattern, a flag followed by a number is a CLI option, and a
    // data property a class reads (h-(--h)) is set by the markup, not the theme (DATA_PROPS in tooling/build/utilities.mjs).
    for (const m of text.matchAll(/(?<![\w}-])--[a-z][a-z0-9-]*[a-z0-9](?![\w{-]|\s\d)/g)) {
      if (COMPANIONS.has(m[0].slice(2)) || DATA_PROPS.has(m[0])) continue;
      if (!defined.has(m[0])) errors.push(`${rel(file)}: names ${m[0]}, which no CSS file defines. Fix: update the manifest in the same change as the CSS.`);
    }
  }

  // 4. Every token the theme declares is in a manifest: named outright, or matched by a manifest pattern
  // ({a,b} for a set, {name} for any part, -N for a number), so a new token can't ship undocumented.
  const docText = [...manifests, join(root, "packages/core/generated/nowind.defaults.manifest.json")].map((f) => readFileSync(f, "utf8")).join("\n");
  const named = new Set(docText.match(/--[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?/g));
  // A pattern names a family: {a,b} is a set, {1..12} a number, {palette}, {status} and {role} the colour and type-role manifests' names, and any
  // other {name} one part. A pattern counts only with a fixed or bounded part: --{role} alone would match every token.
  const colors = JSON.parse(readFileSync(join(root, "packages/core/src", "theme", "theme.colors.manifest.json"), "utf8"));
  const roles = JSON.parse(readFileSync(join(root, "packages/core/src", "theme", "theme.type-roles.manifest.json"), "utf8")).roles.map((r) => r.role.slice(2));
  const VOCAB = { palette: Object.keys(colors.palettes), status: ["danger", "warning", "success", "info"], role: roles };
  const shapes = [...new Set(docText.match(/--[a-zA-Z0-9{},.|-]*(\{[^}]*\}|-N\b|-N-)[a-zA-Z0-9{},.|-]*/g) || [])].map((p) => patternRegex(p, VOCAB)).filter(Boolean);
  const themeCss = [...["packages/core/src/theme", "packages/core/generated/theme"].flatMap((d) => readdirSync(join(root, d)).filter((n) => n.endsWith(".css")).map((n) => join(root, d, n)))];
  const seen = new Set();
  for (const file of themeCss) {
    for (const m of readFileSync(file, "utf8").matchAll(/(--[\w-]+)\s*:/g)) {
      const t = m[1];
      if (seen.has(t) || t.startsWith("--_")) continue;
      seen.add(t);
      if (!named.has(t) && !shapes.some((r) => r.test(t))) errors.push(`${rel(file)}: declares ${t}, which no manifest names or matches. Fix: add it (or its pattern) to the manifest in the same change.`);
    }
  }

  // 4b. The token interface holds: no released input or public token disappears without a deprecation entry.
  errors.push(...interfaceErrors(root));
  errors.push(...dtcgErrors(root));
  errors.push(...registryErrors(root));

  // 4c. A retired class stays gone, and an author who wrote it finds what to write instead: the CSS and the manifests ship
  // none, each replacement is made of classes the core ships, and the README's table lists every one with it.
  {
    const manifest = JSON.parse(readFileSync(join(root, "packages/core/generated/nowind.manifest.json"), "utf8"));
    const shipped = new Set(JSON.parse(readFileSync(join(root, "packages/core/generated/classes.manifest.json"), "utf8")).classes.map((c) => c.class));
    const readme = readFileSync(join(root, "README.md"), "utf8");
    for (const [c, { use }] of Object.entries(manifest.retired.classes)) {
      if (shipped.has(c)) errors.push(`packages/core/generated/nowind.manifest.json: retired names ${c}, which still ships. Fix: drop the class, or its entry (manifest.retired in tooling/build/utilities.mjs).`);
      const lost = use.split(" ").filter((u) => !shipped.has(u) || manifest.packs.roles.includes(u));
      if (lost.length) errors.push(`packages/core/generated/nowind.manifest.json: retired says to write ${use} for ${c}, but the core ships no ${lost.join(", ")}. Fix: name classes the core ships (manifest.retired in tooling/build/utilities.mjs).`);
      if (!readme.includes(`| \`${c}\` | \`${use}\` |`)) errors.push(`README.md: From the shorthands doesn't list ${c} with ${use}. Fix: add the row | \`${c}\` | \`${use}\` |.`);
    }
  }

  // 4d. Where the README writes a recipe out, it is the recipe's own stack, in any order: the recipes table's rows, and the
  // Card, Select, Segmented control and Badge rows of Patterns (a tone with its base: badge badge-success). A size is
  // written without what it shares with its base. A field in the README's examples (a box with cursor-text) holds the
  // field recipe's stack, with its own padding beside it.
  {
    const recipes = new Map(JSON.parse(readFileSync(join(root, "packages/core/generated/nowind.recipes.manifest.json"), "utf8")).classes.map((r) => [r.class, r]));
    const rows = readFileSync(join(root, "README.md"), "utf8").split("\n").filter((l) => l.startsWith("| ")).map((l) => l.split(" | "));
    const sorted = (xs) => [...new Set(xs)].sort().join(" ");
    for (const [name, inRow] of [...["btn", "btn-primary", "btn-lg", "field", "card", "textarea", "alert"].map((c) => [c, (cell) => cell.includes(`\`${c}\``)]), ["card", (cell) => cell === "| Card"], ["select", (cell) => cell === "| Select"], ["segmented", (cell) => cell === "| Segmented control"], ["segment", (cell) => cell === "| Segmented control"], ["badge badge-success", (cell) => cell === "| Badge"]]) {
      const parts = name.split(" ").map((c) => recipes.get(c)), r = parts.every(Boolean) && parts[0];
      const base = new Set(r?.of ? recipes.get(r.of).recipe.split(" ") : []);
      const want = r && parts.flatMap((p) => p.recipe.split(" ")).filter((c) => !base.has(c)), row = rows.find(([cell]) => inRow(cell));
      const spans = row ? [...row.slice(1).join(" | ").matchAll(/`(?:<\w+ class="([^"]+)">|([^`]+))`/g)].map((m) => sorted((m[1] || m[2]).split(" "))) : [];
      if (!want || !spans.includes(sorted(want))) errors.push(`README.md: the ${row ? row[0].slice(2) : name} row doesn't give the ${name} recipe's stack${want ? `. Fix: write ${want.join(" ")}` : ", which the recipes manifest doesn't hold. Fix: the list in packages/core/test/check.mjs 4d"}.`);
    }
    const field = recipes.get("field").recipe.split(" ");
    for (const [, cls] of readFileSync(join(root, "README.md"), "utf8").matchAll(/<div class="([^"]*\bcursor-text\b[^"]*)"/g)) {
      const missing = field.filter((c) => !cls.split(" ").includes(c));
      if (missing.length) errors.push(`README.md: the field example "${cls.slice(0, 60)}…" lacks the field recipe's ${missing.join(" ")}. Fix: write the field recipe's stack, with the example's own padding.`);
    }
  }

  // The colour roles are worked out on every scope the geometry is, so a palette set on a scoped region reaches them.
  {
    const scopesOf = (file) => {
      const m = /^(:root(?:, *\.[\w-]+)+) *\{/m.exec(readFileSync(join(root, file), "utf8"));
      return m ? m[1].split(",").map((x) => x.trim()).sort().join(", ") : "";
    };
    const geometry = scopesOf("packages/core/src/theme/theme.geometry.css"), every = scopesOf("packages/core/src/theme/theme.colors.css"), roles = every.replace(/\.palette, /, "");
    if (every === roles) errors.push("packages/core/src/theme/theme.colors.css: the role block isn't declared on .palette, so a seed set on a region doesn't reach its roles. Fix: add .palette to its selector.");
    if (geometry !== roles) errors.push(`packages/core/src/theme/theme.colors.css: the role block is declared on ${roles || ":root alone"}, but the scopes are ${geometry}. Fix: declare it on the same selectors, so a palette set on a scope reaches its roles.`);
  }

  // 5. Signals do what their unit tests say.
  errors.push(...unitErrors(root, TESTS, until));
  return errors;
}

// Each break: a name, the file it changes, the change, and a phrase the error it should cause contains.
export const BREAKS = [
  ["a token to be removed in a minor", "packages/core/src/theme/tokens.lock.json", deprecating({ token: "--F", since: "1.1.0", use: "--G", removeIn: "1.2.0" }), "which is not a major release"],
  ["a token removed in an old minor", [["packages/core/src/theme/theme.geometry.css", (s) => s.replace(/\n\s*--max-w-form:[^;]*;/, "")], ["packages/core/src/theme/tokens.lock.json", deprecating({ token: "--max-w-form", since: "0.1.0", use: "--max-w-text", removeIn: "0.2.0" })]], null, "--max-w-form is to be removed in 0.2.0, which is not a major release"],
  ["a token deprecated in the release that removes it", "packages/core/src/theme/tokens.lock.json", deprecating({ token: "--F", since: "2.0.0", use: "--G", removeIn: "2.0.0" }), "so no release warns of it"],
  ["comment in theme CSS", "packages/core/src/theme/theme.colors.css", (s) => s.replace("--neutral-surface:", "/* note */ --neutral-surface:"), "has a comment"],
  ["a utility colour that reads no token", "packages/core/generated/nowind.css", (s) => s.replace(".appearance-none { appearance: none; }", ".appearance-none { appearance: none; color: #336699; }"), "sets a colour, #336699, that reads no token"],
  ["a unitless zero that invalidates control padding", "packages/core/generated/reset.css", (s) => s.replace("@property --_cap-r", "@property --_lost-radius"), "normalize unitless zero radii"],
  ["a round logical edge with the theme curve", "packages/core/generated/nowind.css", (s) => s.replace("--_cap-side-k: 1", "--_cap-side-k: var(--corner-factor)"), "corner-round must apply to both logical text edges"],
  ["text padding that ignores the corner", "packages/core/generated/reset.css", (s) => s.replace("clamp(0px, var(--_cap-r), var(--_cap-h) / 2)", "0px"), "text padding must use a third"],
  ["a placeholder left to the browser", "packages/core/generated/reset.css", (s) => s.replace(/::placeholder \{[^}]*\}/, ""), "::placeholder takes no neutral step"],
  ["a chosen option's fill in the field", "packages/core/generated/nowind.css", (s) => s.replace("option:checked:not(selectedcontent *)", "option:checked"), "paints the value in the field too"],
  ["a field's edge that stops at bare fields", "packages/core/generated/nowind.css", (s) => s.replaceAll("var(--field-border, transparent)", "transparent"), "--field-border doesn't reach a field drawn"],
  ["a bare field's edge that hover weakens", "packages/core/generated/defaults.css", (s) => s.replaceAll("var(--neutral-10)", "var(--neutral-7)"), "hover weakens a bare field's edge"],
  ["a drawn field's edge that a press weakens", "packages/core/generated/nowind.css", (s) => s.replaceAll("(hover: none) and (prefers-contrast: more)", "(hover: none) and (prefers-contrast: less)"), "a press weakens a drawn field's edge"],
  ["an accent ring on an accent band", "packages/core/generated/reset.css", (s) => s.replace(":where(.bg-accent-2-9) >", ":where(.x) >"), "the focus ring keeps the accent on .bg-accent-2-9"],
  ["a black ring on a role's ground", "packages/core/generated/roles.css", (s) => s.replace(":where(.bg-component) > :where(*) { --_ring: initial; }", ""), "keeps the black focus ring (.bg-component)"],
  ["a carousel's dots with its children's ring", "packages/core/generated/nowind.css", (s) => s.replace("solid var(--_dot-ring)", "solid var(--_ring, var(--solid-accent-1))"), "a carousel's dots take its children's ring"],
  ["an accent ring on a band's own scroll buttons", "packages/core/generated/nowind.css", (s) => s.replace(".bg-accent-1-9.scroll-buttons::scroll-button", ".x::scroll-button"), "keeps the accent ring on its scroll buttons"],
  ["a pill the corner shape squares", "packages/core/generated/nowind.css", (s) => s.replace("; corner-start-start-shape: round", "; corner-start-start-shape: var(--corner-shape)"), "without corner-shape: round"],
  ["a corner without the theme's curve", "packages/core/generated/nowind.css", (s) => s.replace(/(\.rounded-md \{[^}]*); corner-shape: var\(--corner-shape\)/, "$1"), "without a corner-shape"],
  ["a reset that squares every circle", "packages/core/generated/reset.css", (s) => s.replace("--_bw: 0px;", "--_bw: 0px; corner-shape: var(--corner-shape);"), "on every element"],
  ["a chosen option in a group that loses its text", "packages/core/generated/nowind.css", (s) => s.replace("option:not(:disabled, :checked)", "option:not(:disabled)"), "colours the chosen option too"],
  ["a square link in the reading face", "packages/core/generated/defaults.css", (s) => s.replace(/, \.size-\d(?=[,)])/g, ""), "a square link at a control's height doesn't take"],
  ["a hover wash rounder than its control", "packages/core/generated/nowind.css", (s) => s.replace("border-radius: inherit; corner-shape: inherit", "border-radius: inherit"), "without corner-shape: inherit"],
  ["a control-height link off the control face", "packages/core/generated/defaults.css", (s) => s.replace("a:is(.h-6,", "a:is(.h-60,"), "a link at a control's height doesn't take --font-control"],
  ["color-mix()", "packages/core/src/theme/theme.type-roles.css", (s) => s.replace("{", "{\n  --x: color-mix(in oklab, red, blue);"), "uses color-mix() outside the palette steps"],
  ["color-mix() in a seed", "packages/core/generated/theme/theme.palettes.css", (s) => s.replace(/--accent-1-seed: [^;]+;/, "--accent-1-seed: color-mix(in oklab, red, blue);"), "uses color-mix() outside the palette steps"],
  ["a region whose seed misses its roles", "packages/core/src/theme/theme.colors.css", (s) => s.replace(":root, .palette, .scope", ":root, .scope"), "isn't declared on .palette"],
  ["a reset that beats a page's colour mode", "packages/core/generated/reset.css", (s) => s.replace("html:not(.light, .dark, [data-color-mode])", "html"), "so data-color-mode no longer switches the page"],
  ["a theme group outside its layer", "packages/core/src/theme.css", (s) => s.replace('theme.motion.css" layer(nowind.theme)', 'theme.motion.css"'), "outside nowind.theme, so its tokens beat a pack"],
  ["a shipped token outside any layer", "packages/core/dist/nowind.theme.min.css", (s) => s + ":root{--F:17px}\n", "sets --F on :root outside any nowind layer"],
  ["a shipped token outside any layer, in a media query", "packages/core/dist/nowind.theme.min.css", (s) => s + "@media (min-width:1px){:root{--F:17px}}\n", "sets --F on :root outside any nowind layer"],
  ["a library step split into its two modes", "packages/core/generated/theme/colors-raw/blue.css", (s) => s.replace(":root {", ":root {\n  --colors-blue-1-light: oklch(0.9 0 0);"), "declares --colors-blue-1-light, which nothing reads"],
  ["the library's tonal scale", "packages/core/generated/theme/colors-raw/blue.css", (s) => s.replace(":root {", ":root {\n  --palette-blue-050: oklch(0.9 0 0);"), "declares --palette-blue-050, which nothing reads"],
  ["token no manifest names", "packages/core/src/theme/theme.geometry.css", (s) => s.replace(":root", ":root {\n  --undocumented-length: 1px;\n}\n:root"), "which no manifest names"],
  ["manifest naming a missing token inside var()", "packages/core/src/theme/theme.geometry.manifest.json", (s) => s.replace("var(--text-base)", "var(--text-basex)"), "--text-basex, which no CSS file defines"],
  ["manifest names an undefined token", "packages/core/src/theme/theme.geometry.manifest.json", (s) => s.replace('"--slot"', '"--slot-missing"'), "names --slot-missing"],
  ["an input a scope sets back to its default", "packages/core/src/theme/theme.type-roles.css", (s) => s.replace(":root {\n  --font-control", ":root, .scope {\n  --font-control"), "a value set on :root stops at a scope"],
  ["roles declared on the root alone", "packages/core/src/theme/theme.colors.css", (s) => s.replace(":root, .palette, .scope, .tier-product, .tier-content, .tier-brand {\n  --neutral-surface", ":root {\n  --neutral-surface"), "the role block is declared on"],
  ["web font back in the theme", "packages/core/src/theme.css", (s) => '@import url("https://fonts.googleapis.com/css2?family=Inter");\n' + s, "from another host"],
  ["local fonts behind the import", "packages/core/src/fonts.css", (s) => s.replace("&display=swap", "&family=Roboto&display=swap"), "but packages/core/src/fonts.css loads"],
  ["Paper Mono without its file", "packages/core/generated/fonts.local.css", (s) => s.replace("fonts/paper-mono.woff2", "fonts/paper.woff2"), "names fonts/paper.woff2"],
  ["local Inter Field off src/fonts.css", "packages/core/generated/fonts.local.css", (s) => s.replace("descent-override: 38.59375%", "descent-override: 40%"), "its Inter Field face isn't"],
  ["Inter Field off Inter's baseline", "packages/core/src/fonts.css", (s) => s.replace("descent-override: 38.59375%", "descent-override: 40%"), "isn't Inter's"],
  ["retired class missing from the README", "README.md", (s) => s.replace("| `control-sm` | `h-7 px-3.5` |\n", ""), "From the shorthands doesn't list control-sm"],
  ["README recipe row off its recipe", "README.md", (s) => s.replace("| `card` | `p-6 rounded-md border bg-neutral-0 border-transparent` |", "| `card` | `p-6 rounded-md border bg-neutral-1 border-transparent` |"), "row doesn't give the card recipe's stack"],
  ["README badge row off its recipe", "README.md", (s) => s.replace("h-6 shrink-0 px-2 rounded-full", "h-6 px-2 rounded-full"), "the Badge row doesn't give the badge badge-success recipe's stack"],
  ["README segment off its recipe", "README.md", (s) => s.replace("text-base font-medium cursor-pointer`", "font-medium`"), "the Segmented control row doesn't give the segment recipe's stack"],
  ["README field example off its recipe", "README.md", (s) => s.replace("ps-0 pe-cap rounded-sm border border-transparent hover:border-neutral-7", "ps-0 pe-cap rounded-sm border bg-neutral-1 hover:border-neutral-7"), "lacks the field recipe's border-transparent"],
  ["README pattern row off its recipe", "README.md", (s) => s.replace('<select class="select-base h-8 ps-cap pe-0', '<select class="select-base h-8 px-cap'), "the Select row doesn't give the select recipe's stack"],
  ["retired class whose replacement doesn't ship", "packages/core/generated/nowind.manifest.json", (s) => s.replace('"h-7 px-3.5"', '"h-7 px-33"'), "the core ships no px-33"],
  ["retired class that still ships", "packages/core/generated/classes.manifest.json", (s) => s.replace('"class": "h-7"', '"class": "h-control"'), "retired names h-control, which still ships"],
  ["border width of all sides written after one side", "packages/core/generated/nowind.css", (s) => { const rule = /^  \.border-0 \{.*\n/m.exec(s)[0]; return s.replace(rule, "").replace(/^  \.border-t \{.*\n/m, (m) => m + rule); }, ".border-0 is written after a class for fewer sides"],
  ["bare layer outside nowind", "packages/core/generated/roles.css", (s) => s + "@layer styles {\n  .x-test { color: red; }\n}\n", "packages/core/generated/roles.css: declares a bare @layer styles"],
  ["a bare theme layer, which would merge with Tailwind's", "packages/core/generated/roles.css", (s) => s + "@layer theme {\n  .x-test { color: red; }\n}\n", "packages/core/generated/roles.css: declares a bare @layer theme"],
  ["layer order not nested", "packages/core/dist/nowind.roles.min.css", (s) => s.replace("nowind.utilities.base,", "nowind.base,"), "packages/core/dist/nowind.roles.min.css: doesn't open with Nowind's nested layer order"],
  ["public token removed without a deprecation", "packages/core/src/theme/theme.geometry.css", (s) => s.replace(/\n\s*--max-w-form:[^;]*;/, ""), "public token --max-w-form disappeared from the interface without a deprecation entry"],
  ["input dropped from its manifest's marks", "packages/core/src/theme/theme.geometry.manifest.json", (s) => s.replace('"--F",\n', ""), "input --F disappeared from the interface"],
  ["deprecated token removed before its release", [["packages/core/src/theme/theme.geometry.css", (s) => s.replace(/\n\s*--max-w-form:[^;]*;/, "")], ["packages/core/src/theme/tokens.lock.json", deprecating({ token: "--max-w-form", since: "0.46.0", use: "--max-w-text", removeIn: "999.0.0" })]], null, "--max-w-form is deprecated until 999.0.0, but"],
  ["control: deprecated token removed in its release", [["packages/core/src/theme/theme.geometry.css", (s) => s.replace(/\n\s*--max-w-form:[^;]*;/, "")], ["packages/core/src/theme/tokens.lock.json", deprecating({ token: "--max-w-form", since: "0.1.0", use: "--max-w-text", removeIn: "9.0.0" })], ["packages/core/package.json", (s) => s.replace(/"version": "[^"]+"/, '"version": "9.0.0"')],
    ...["packages/core/generated/nowind.tokens.json", "packages/core/dist/nowind.tokens.json"].map((f) => [f, (s) => { const j = JSON.parse(s); delete j["max-w"].form; return JSON.stringify(j, null, 2) + "\n"; }])], null, "!--max-w-form"],
  ["DTCG token with the fallback's value", "packages/core/generated/nowind.tokens.json", (s) => s.replace(/("\$value": )1\.57\b/, "$11"), "the fallback's value"],
  ["a palette whose manifest names another family", "packages/core/src/theme/theme.colors.manifest.json", (s) => s.replace('"family": "orange"', '"family": "blue"'), "says accent-1 is blue"],
  ["DTCG token left unresolved", "packages/core/generated/nowind.tokens.json", (s) => { const j = JSON.parse(s); j.spacing.$value = "calc(0.25 * var(--F))"; return JSON.stringify(j, null, 2) + "\n"; }, "--spacing's value isn't resolved"],
  ["DTCG tokens missing a lock token", "packages/core/generated/nowind.tokens.json", (s) => { const j = JSON.parse(s); delete j.spacing; return JSON.stringify(j, null, 2) + "\n"; }, "lacks --spacing, which packages/core/src/theme/tokens.lock.json has"],
  ["a promoted input left public only in the lock", LOCK, (s) => {
    const lock = JSON.parse(s);
    lock.inputs = lock.inputs.filter(t => t !== "--border");
    lock.public.push("--border");
    return JSON.stringify(lock);
  }, "--border is an input but still listed as public only"],
  ["registry gives an accent border the input instructions", REGISTRY, (s) => {
    const data = JSON.parse(s);
    const get = token => data.tokens.find(row => row.token === token);
    get("--border-accent-1").purpose = get("--border").purpose;
    return JSON.stringify(data);
  }, "--border-accent-1 needs its own border purpose"],
  ["registry drops a supported input", REGISTRY, (s) => s.replace('"token":"--border","kind":"input"', '"token":"--border","kind":"public"'), "--border must be marked input"],
  ["token registry missing a lock token", "packages/core/generated/tokens.registry.json", (s) => s.replace(/\n    \{"token":"--spacing",[^\n]*/, ""), "tokens.registry.json: lacks --spacing"],
  ["brand example setting an internal token", "packages/core/examples/brand.css", (s) => s.replace("--radius-units: 3;", "--radius-units: 3;\n  --q-slope: 2;"), "sets --q-slope, which is not an input"],
  ["a page colour that loses its hue in Chromium 159", "packages/core/src/theme/theme.colors.css", (s) => s.replace("oklab(from var(--paper-seed) calc(l * 0.766) calc(a * 0.6) calc(b * 0.6))", "oklch(from var(--paper-seed) calc(l * 0.766) calc(c * 0.6) h)"), "keeps a hue in oklch(from"],
  ["a second read that hides an effect's own set", "packages/core/src/signals.js", (s) => s.replace("if (reader.inputs.has(source)) return;\n", "if (reader.inputs.has(source)) reader.inputs.delete(source);\n"), "an effect that reads, sets and reads again runs again"],
  ["an effect run with nothing new to read", "packages/core/src/signals.js", (s) => s.replace("if (task.ran && !changed(task)) return;", ""), "an effect whose computed value comes out the same doesn't run"],
  ["an adapted value watched for ever", "packages/core/src/signals.js", (s) => s.replace("try { stop?.(); } catch (caught) { report(caught); }", ""), "an adapted value is watched only while an effect reads it"],
  ["a short cut past an adapted value read later", "packages/core/src/signals.js", (s) => s.replace("    volatile ||= source.volatile;\n", "    volatile ||= observer.volatile;\n"), "a computed value sees an adapted one that was read later"],
  ["an inner effect run before the outer one that stops it", "packages/core/src/signals.js", (s) => s.replace("if (queue.has(outer)) next = outer;", ";"), "an outer effect runs before the ones inside it"],
  ["an inner effect run while its outer one stops", "packages/core/src/signals.js", (s) => s.replace("if (over(task)) { queue.delete(task); break; }", "").replace("batch(clean);", "clean();"), "no inner effect runs once its outer one is stopping"],
  ["an old subscribe error kept above a computed value", "packages/core/src/signals.js", (s) => s.replace("  reader.waiting ||= source.waiting;\n", ""), "a source that couldn't be subscribed to is tried again from any height"],
  ["an effect that waits for a source and isn't told", "packages/core/src/signals.js", (s) => s.replace("if (waited && !source.waiting) invalidate(source);", ""), "whoever connects to a source tells every effect that waited for it"],
  ["cleanups that let others run in the middle of a stop", "packages/core/src/signals.js", (s) => s.replace("batch(clean);", "clean();"), "what cleanups set reaches others once"],
  ["a failed first run that runs again", "packages/core/src/signals.js", (s) => s.replace("try { task.run(); } catch (error) { quit(); throw error; }", "task.run();"), "an effect that sets a signal and throws in its first run"],
  ["a connected source read again without a callback", "packages/core/src/signals.js", (s) => s.replace("        told = false;\n", ""), "a connected source is read once for each callback"],
  ["an effect run in the middle of a read", "packages/core/src/signals.js", (s) => s.replace("if (depth || flushing || pulls) return;", "if (depth || flushing) return;"), "effects wait for the end of a read whose source sets a signal"],
  ["a watched source taken for an unwatched one", "packages/core/src/signals.js", (s) => s.replace("connect() { seen = -1; }", "connect() {}"), "a source read unwatched and then watched in one read"],
  ["a wait for a source forgotten when nothing is new", "packages/core/src/signals.js", (s) => s.replace("    waiting ||= source.waiting;\n", ""), "a wait for a source outlives a look that finds nothing new"],
  ["a store that saves before it checks", "packages/core/src/signals.js", (s) => s.replace("problems = check(next, before);", "problems = check(next, before); own.set(next);"), "a refused change alters nothing and says why"],
  ["a store that writes to the first of two rows", "packages/core/src/signals.js", (s) => s.replace("found?.length === 1", "found?.length"), "update refuses an ID it can't place"],
  ["a store write that builds on an old state", "packages/core/src/signals.js", (s) => s.replace("(outside ? options.get() : own.get())", "state.get()"), "a write builds on what a session holds"],
  ["a store that looks for a row in another copy", "packages/core/src/signals.js", (s) => s.replace("return write(from, () => ({ ...from, [list]: from[list]", "return set((all) => ({ ...all, [list]: all[list]"), "a session that hands out copies saves a row and a draft"],
  ["one draft for the IDs 1 and \"1\"", "packages/core/src/signals.js", (s) => s.replace("typeof id, String(id), String(field)", "String(id), String(field)"), "drafts tell 1 from"],
  ["a long list spread into one call", "packages/core/src/signals.js", (s) => s.replace("for (const inner of Object.values(next)) open.push(inner);", "open.push(...Object.values(next));"), "a long list is held whole"],
  ["a check whose answer isn't a list let through", "packages/core/src/signals.js", (s) => s.replace(/    if \(!Array\.isArray\(problems\)\) throw.*\n/, ""), "a check that answers with anything but a list saves nothing"],
  ["a look counted across the effects that ran", "packages/core/src/signals.js", (s) => s.replace("      looks.clear();\n", ""), "a chain of effects may look at one many times"],
  ["a state marked as held before all of it is frozen", "packages/core/src/signals.js", (s) => s.replace("Object.freeze(one);\n  for (const one of found) held.add(one);", "held.add(Object.freeze(one));"), "a long list is held whole"],
  ["a symbol taken for a field's name", "packages/core/src/signals.js", (s) => s.replace("    texts(Reflect.ownKeys(fields));\n", ""), "a list and a field have a text for a name"],
  ["a commit's answer that isn't a list taken for saved", "packages/core/src/signals.js", (s) => s.replace("if (said !== undefined && !Array.isArray(said)) throw", "if (said !== undefined && !Array.isArray(said)) return []; else if (false) throw"), "a commit returns a list or nothing"],
  ["a class or a list turned into a plain object", "packages/core/src/signals.js", (s) => s.replace("if (from && !plain(from)) throw", "if (false) throw"), "update and drafts want a plain object, and set takes any"],
  ["a draft lost when its save is refused", "packages/core/src/signals.js", (s) => s.replace("if (!problems.length) discard(); return problems", "discard(); return problems"), "a draft that isn't valid stays"],
  ["a list that builds its rows again", "packages/core/src/signals.js", (s) => s.replace("const made = rows.get(id) || build(data, task);", "const made = build(data, task);"), "each builds a row once and runs only what changed"],
  ["a list that moves every row", "packages/core/src/signals.js", (s) => s.replace("const stay = staying(places),", "const stay = new Set(),"), "each moves the fewest rows"],
  ["a list that moves the row in use", "packages/core/src/signals.js", (s) => s.replace("if (held.length && !waiting) {", "if (false) {"), "each leaves a row in use where it is"],
  ["a repeated key let through", "packages/core/src/signals.js", (s) => s.replace("    if (rows.has(id)) throw", "    if (false) throw"), "each refuses a list it can't draw and changes nothing"],
  ["a refused list that leaves a new row's effects running", "packages/core/src/signals.js", (s) => s.replace("all([...fresh.map((made) => made.stop), () => { throw error; }]);", "throw error;"), "each refuses a list it can't draw and changes nothing"],
  ["a row whose effects go on after it left", "packages/core/src/signals.js", (s) => s.replace("for (const made of left) safely(made.stop);", ""), "each builds a row once and runs only what changed"],
  ["a row in use moved with insertBefore", "packages/core/src/signals.js", (s) => s.replace("if (native && el.parentNode === parent)", "if (false)"), "each moves a row in use with moveBefore, so it keeps the focus"],
  ["a textarea in use moved with moveBefore", "packages/core/src/signals.js", (s) => s.replace('deep?.localName === "textarea" && holds(el, active)', "false"), "each moves the other rows around a textarea in use"],
  ["a move that waits for ever", "packages/core/src/signals.js", (s) => s.replace("if (waiting) setTimeout", "if (false) setTimeout"), "two rows in use that would cross wait until one is let go"],
  ["two rows in use that cross at once", "packages/core/src/signals.js", (s) => s.replace("waiting = held.some((el, n) => n && was(el) < was(held[n - 1])) ? held : null;", "waiting = null;"), "two rows in use that would cross wait until one is let go"],
  ["a list stopped as a row leaves that puts its rows back", "packages/core/src/signals.js", (s) => s.replaceAll("if (halted()) return leave();", ""), "each stopped in the middle of an update leaves nothing on the page"],
  ["a list stopped by a new row that puts its rows back", "packages/core/src/signals.js", (s) => s.replace("if (halted()) return all(fresh.map((made) => made.stop));", "").replace("if (halted()) break;", ""), "each stopped in the middle of an update leaves nothing on the page"],
  ["a wait that a removed field doesn't end", "packages/core/src/signals.js", (s) => s.replace("if (waiting?.some((el) => !inUse(el, root().activeElement))) letGo();", ""), "two rows in use that would cross go on when what has the focus is removed"],
  ["a row that is its own list let through", "packages/core/src/signals.js", (s) => s.replace("if (node === el) throw", "if (false) throw"), "each refuses a row that is its list or another row"],
  ["the focus of a row that leaves kept from the same control", "packages/core/src/signals.js", (s) => s.replace("nth < 0 ? row : ", ""), "the focus of a row goes to the same control though the Tab key passes it by"],
  ["the focus of a row that leaves lost", "packages/core/src/signals.js", (s) => s.replace("const pass = () => { if (spot) passFocus(from, spot, [old", "const pass = () => { if (false) passFocus(from, spot, [old"), "the focus of a row that leaves goes to the next"],
  ["a served row built again", "packages/core/src/signals.js", (s) => s.replace("const el = found || runAs(", "const el = runAs("), "hydrate takes over the rows a server wrote"],
  ["typed text lost when the script comes", "packages/core/src/signals.js", (s) => s.replace("    if (typed) return void [written, named].forEach((map) => map.set(el, null));\n", ""), "hydrate takes over the rows a server wrote"],
  ["a field written again at every change of its row", "packages/core/src/signals.js", (s) => s.replace("          if (news) write(", "          if (true) write("), "hydrate takes over the rows a server wrote"],
  ["a served row the list doesn't have left on the page", "packages/core/src/signals.js", (s) => s.replace("[...stale, ...served.values()]", "[...stale]"), "hydrate takes over the rows a server wrote"],
  ["an inherited name taken for a list", "packages/core/src/signals.js", (s) => s.replace("if (!Object.hasOwn(lists, name))", "if (!lists[name])"), "hydrate draws nothing until every template is in order"],
  ["a hydrated list whose stop takes its rows and template out", "packages/core/src/signals.js", (s) => s.replace("if (!keep) { clearOut(next.values()); end.remove(); }", "clearOut(next.values()); end.remove();"), "hydrate stopped in the middle of an update leaves the rows and the template"],
  ["a template that takes another list's rows", "packages/core/src/signals.js", (s) => s.replace('el && !(el.localName === "template" && el.hasAttribute(EACH)); el = el.previousElementSibling) if (', "el; el = el.previousElementSibling) if (el.localName !== \"template\" && ").replace(" && !busy(el)) before", ") before"), "hydrate keeps two lists in one parent apart"],
  ["a page drawn before its last list is looked at", "packages/core/src/signals.js", (s) => s.replace("    identify(runAs(null, () => lists[name].get()), key, true);\n", ""), "hydrate draws nothing until every template is in order"],
  ["a template that stays taken when its effect stops", "packages/core/src/signals.js", (s) => s.replace("return !!task && !over(task); };", "return !!task; };"), "hydrate stops with its signal and its effect, and starts again"],
  ["a stop in the first draw that draws on", "packages/core/src/signals.js", (s) => s.replace("ended || over(task)", "ended").replace("    if (over(reader)) return;\n", ""), "hydrate stops with its signal and its effect, and starts again"],
  ["a field a list wrote taken for typed", "packages/core/src/signals.js", (s) => s.replace("if (written.has(el)) return String(el.value) !== written.get(el);", ""), "hydrate writes what it wrote itself, and nothing a person typed"],
  ["a stale row that comes back", "packages/core/src/signals.js", (s) => s.replace("    served.clear();\n", ""), "hydrate takes a stale row out for good"],
  ["a list that can't take the focus left with a tabindex", "packages/core/src/signals.js", (s) => s.replace("{ once: true }); else bare();", "{ once: true });"), "a list that can't take the focus stays bare"],
  ["a list refused twice", "packages/core/src/signals.js", (s) => s.replace("    waiting = null;\n    watcher?.disconnect();\n", ""), "a list refused while an order waits is refused once"],
  ["a list on no element", "packages/core/src/signals.js", (s) => s.replace("if (!parent?.ownerDocument) throw", "if (false) throw"), "each and hydrate say what they take"],
  ["what is read as a stale row goes starts the lists again", "packages/core/src/signals.js", (s) => s.replace("runAs(null, () => { pass(); for (const el of out) takeOut(el); pass(); });", "pass(); for (const el of out) takeOut(el); pass();"), "hydrate isn't started again by what is read as a stale row goes"],
  ["a stop in the first draw that takes rows out", "packages/core/src/signals.js", (s) => s.replace("    if (over(reader)) return;\n", ""), "hydrate stopped or failed at its start leaves the rest and starts again"],
  ["templates that stay taken after an error in mount", "packages/core/src/signals.js", (s) => s.replace("return !!task && !over(task); };", "return !!task; };"), "hydrate stopped or failed at its start leaves the rest and starts again"],
  ["a control without a default taken for typed", "packages/core/src/signals.js", (s) => s.replace("first !== undefined && ", ""), "hydrate writes a control that has no default"],
  ["a look at the lists that is watched", "packages/core/src/signals.js", (s) => s.replace("identify(runAs(null, () => lists[name].get()), key, true)", "identify(lists[name].get(), key, true)"), "hydrate in an effect isn't run again by its lists"],
  ["an ID that changes its kind builds the row again", "packages/core/src/signals.js", (s) => s.replace("text: true, keep: true", "text: !!template.nope, keep: true"), "hydrate counts an ID by its text in an update too"],
  ["a row made where custom elements don't run", "packages/core/src/signals.js", (s) => s.replace("parent.ownerDocument.importNode(pattern, registry && registry !== parent.ownerDocument.customElementRegistry ? { customElementRegistry: registry } : true)", "pattern.cloneNode(true)"), "hydrate makes a row in the page's document"],
  ["a binding that stops an element's own effect", "packages/core/src/signals.js", (s) => s.replace("runAs(null, () => BINDS[bind](part, value, keeps))", "BINDS[bind](part, value, keeps)"), "an effect an element starts as it is told its value goes on"],
  ["a list that forgets its rows as a mount throws in an update", "packages/core/src/signals.js", (s) => s.replace("} catch (error) { all([...fresh.map((made) => made.stop), () => { throw error; }]); }", "} catch (error) { for (const { el } of rows.values()) el.remove(); all([...fresh.map((made) => made.stop), () => { throw error; }]); }"), "a mount that throws in an update reaches the setter, and the page stays"],
  ["a fragment taken for a page", "packages/core/src/signals.js", (s) => s.replace("root?.nodeType === 11 && root.host", "root?.nodeType === 11"), "hydrate takes a page, an element or a shadow root"],
  ["a document that isn't shown taken for a page", "packages/core/src/signals.js", (s) => s.replace(" || !(root.ownerDocument ?? root).defaultView", ""), "hydrate takes a page, an element or a shadow root"],
  ["an element with options taken for a select", "packages/core/src/signals.js", (s) => s.replace('if (el.localName === "select") return el.cloneNode(true).value;', "if (el.options) return [...el.options][0].value;"), "hydrate writes an element that has options of its own"],
  ["a default the browser wrote otherwise taken for typed", "packages/core/src/signals.js", (s) => s.replace('if (el.localName !== "input") return', "return"), "hydrate writes an input whose default the browser wrote otherwise"],
  ["a choice list's start guessed", "packages/core/src/signals.js", (s) => s.replace("return el.cloneNode(true).value;", "return el.options[0].value;"), "hydrate writes a choice list nobody touched"],
  ["a waiting custom element told its value", "packages/core/src/signals.js", (s) => s.replace("defaultView.customElements?.upgrade(root)", "defaultView"), "hydrate makes the custom elements of its root before it draws"],
  ["a choice list left without its value", "packages/core/src/signals.js", (s) => s.replace("for (const go of after) go();", ""), "a choice list whose options mount makes gets its value"],
  ["a field kept for a person forgotten at the next start", "packages/core/src/signals.js", (s) => s.replace("return void [written, named].forEach((map) => map.set(el, null))", "return"), "a field a person set back to its first value is kept at the next start"],
  ["an element not told a value it doesn't show", "packages/core/src/signals.js", (s) => s.replace(" || own(el) ||", " ||"), "an element of the page's own is told each new value"],
  ["rows put in from the last on", "packages/core/src/signals.js", (s) => s.replace("of goes.reverse()", "of goes"), "rows go in from the first on"],
  ["100 runs for a list of any length", "packages/core/src/signals.js", (s) => s.replace("Math.max(100, runs.size * 2)", "100"), "one write per row of a long list settles"],
  ["a form's control taken for its method", "packages/core/src/signals.js", (s) => s.replace("{ el.parentNode?.removeChild(el); }", "{ el.remove(); }"), "a row and a list that are forms with a control named as a method"],
  ["a refilled field taken for typed", "packages/core/src/signals.js", (s) => s.replace("refilled ? undefined : start(el)", "start(el)"), "after Back or a reload the data is shown, but not over the field a person is in"],
  ["what the browser fills in between two starts taken for typed", "packages/core/src/signals.js", (s) => s.replace("  if (filling.has(el.ownerDocument)) return typedSince.has(el);\n", ""), "after Back a row built here is put right too"],
  ["an element of the page's own left as the browser filled it in", "packages/core/src/signals.js", (s) => s.replace("(!own(el) && el.value === text)", "el.value === text || own(el)"), "after Back a row built here is put right too"],
  ["an element put right before the browser tells it", "packages/core/src/signals.js", (s) => s.replace("put = () => queueMicrotask(() => {", "put = () => ((go) => go())(() => {"), "after Back a row built here is put right too"],
  ["an element not put right when the lists start at pageshow", "packages/core/src/signals.js", (s) => s.replace('view.event?.type === "pageshow" && !view.event.persisted && put()', "0"), "after Back an element of the page's own gets its data when the lists start at pageshow"],
  ["a page shown again as it was put right", "packages/core/src/signals.js", (s) => s.replace(" && !view.event.persisted", ""), "after Back an element of the page's own gets its data when the lists start at pageshow"],
  ["a page shown again as it was taken for a refilled one", "packages/core/src/signals.js", (s) => s.replace("if (!came.has(page)) ", ""), "a page shown again as it was still keeps what a person typed"],
  ["what a person typed inside an element not heard", "packages/core/src/signals.js", (s) => s.replace("for (const el of event.composedPath()) typedSince.add(el);", "typedSince.add(event.composedPath()[0]);"), "after Back what a person did in an element of the page's own stays"],
  ["what a person typed in an element lost at a new start", "packages/core/src/signals.js", (s) => s.replace("  if (bind === VALUE && filling.has(el.ownerDocument) && (typedSince.has(el) || own(el))) return typedSince.has(el);\n", ""), "after Back what a person did in an element of the page's own stays"],
  ["text typed before the browser's turn written over", "packages/core/src/signals.js", (s) => s.replace("|| typedSince.has(el) ", ""), "after Back a row built here is put right too"],
  ["the focus taken back from a root around the list's", "packages/core/src/signals.js", (s) => s.replace("if (el) return el !== body;", ""), "the focus stays where the page puts it, also in a root around the list's"],
  ["a field Chromium refills after load left", "packages/core/src/signals.js", (s) => s.replace('addEventListener("pageshow"', 'addEventListener("load"'), "after Back or a reload the data is shown, but not over the field a person is in"],
  ["a choice list left as the browser filled it in", "packages/core/src/signals.js", (s) => s.replace('el.localName === "select" && ![...el.options].some((option) => option.value === text)', 'el.localName === "select"'), "after Back a row built here is put right too"],
  ["another list's rows taken for served ones", "packages/core/src/signals.js", (s) => s.replace(" && !busy(el)) before", ") before"), "a list that runs keeps its rows as a new template comes before its own"],
  ["an inner row's bindings taken for the outer one's", "packages/core/src/signals.js", (s) => s.replace(" && !inner(el, row))", ")"), "a row in a row is another list's"],
  ["a list that heard no abort yet taken for one at work", "packages/core/src/signals.js", (s) => s.replace("return !!task && !over(task); };", "return !!task; };"), "a page starts again as it hears its signal abort"],
  ["half a number a person is typing emptied", "packages/core/src/signals.js", (s) => s.replace('(el.validity?.badInput && !el.matches(":focus"))', "el.validity?.badInput"), "a value an element threw at counts as told, and half a number as typed"],
  ["a list's template taken for a row", "packages/core/src/signals.js", (s) => s.replace('(pattern.localName === "template" && pattern.hasAttribute(EACH)) || ', ""), "a template whose row is a list's template is refused"],
  ["a getter of a row's class left out", "packages/core/src/signals.js", (s) => s.replace(" || !(field in Object.prototype) ?", " ?"), "a field reads a class's getter, but not what every object has"],
  ["a value an element threw at told again", "packages/core/src/signals.js", (s) => s.replace("          last = value; // Before", "          if (news) write(value, begins && typed); last = value; // Before"), "a value an element threw at counts as told, and half a number as typed"],
  ["half a number taken for an empty field", "packages/core/src/signals.js", (s) => s.replace("if (el.validity?.badInput) return true;", ""), "a value an element threw at counts as told, and half a number as typed"],
  ["a template at work for two lists", "packages/core/src/signals.js", (s) => s.replace("filter((template) => !busy(template) && ", "filter((template) => "), "hydrate again takes up only what is new"],
  ["a draft that compares with what a session last told", "packages/core/src/signals.js", (s) => s.replace("Object.is(value, kept())", "Object.is(value, runAs(null, saved))"), "a draft set back to what a session holds is gone"],
];

export const SUITE = { name: "core", file: join(repo, "packages/core/test/check.mjs"), check, BREAKS, CHECKERS };

if (isMain(import.meta.url)) await main(SUITE);
