#!/usr/bin/env node
// Checks the rules AGENTS.md and the folder contracts it routes to state. Usage:
//   node tooling/checks/check.mjs              check this repository
//   node tooling/checks/check.mjs --self-test  break a copy over ninety ways (and run a few controls it must accept), several at once, and confirm each check fails;
//                                               skipped when no file in the repository has changed since it last passed on
//                                               this machine
//   node tooling/checks/check.mjs --self-test --force   run every break whatever the last pass (release.mjs does)
//   node tooling/checks/check.mjs --self-test --force --since main   a lane's gate: every break if a checker changed since main,
//                                               else only the breaks whose target file changed
//   node tooling/checks/check.mjs --lock-tokens  add every input and public token the manifests mark to packages/core/src/theme/tokens.lock.json (never removes one)
//   node tooling/checks/check.mjs --font-link  online: Inter Field pins the Inter file Google's stylesheet serves (release.mjs runs it)
import { readFileSync, readdirSync, statSync, cpSync, mkdtempSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { dirname, join, relative } from "node:path";
import { tmpdir, availableParallelism } from "node:os";
import { execFileSync, execFile } from "node:child_process";
import { validate } from "../../packages/components/lib/schema.mjs";
import { checkContracts } from "./contracts.mjs";
import { PACKAGES } from "../build/packages.mjs";

const DATA_PROPS = new Set(["--x", "--y", "--y0", "--w", "--h", "--lo", "--span", "--shape", "--anchor"]);
const repo = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

const walk = (dir) => readdirSync(dir).flatMap((n) => {
  const p = join(dir, n);
  return statSync(p).isDirectory() ? walk(p) : [p];
});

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

// What @nowind-ui/a2ui (packages/a2ui/) ships from packages/a2ui/dist, and nowind-ui no longer does.
const A2UI_FILES = [...["a2ui.js", "render.mjs", "chart-geometry.mjs", "schema.mjs", "a2ui.bundle.js", "a2ui.d.ts", "a2ui.bundle.d.ts"].map((n) => `js/${n}`),
  "nowind.catalog.json", "nowind.catalog.runtime.json", "manifests/components.manifest.json"];

const GENERATED = [
  "packages/core/generated/nowind.css",
  "packages/core/generated/reset.css",
  "packages/core/generated/defaults.css",
  "packages/core/generated/nowind.manifest.json",
  "packages/core/generated/classes.md",
  "packages/core/generated/theme/theme.typography.css",
  "packages/core/generated/theme/theme.typography.manifest.json",
  "packages/core/generated/theme/theme.space.css",
  "packages/core/generated/theme/theme.space.manifest.json",
  "packages/core/generated/theme/theme.shadows.css",
  "packages/core/generated/theme/theme.shadows.manifest.json",
  "packages/core/generated/theme/theme.motion.css",
  "packages/core/generated/theme/theme.motion.manifest.json",
  "packages/core/generated/theme/theme.materials.css",
  "packages/core/generated/theme/theme.materials.manifest.json",
  ...readdirSync(join(repo, "packages/core/generated", "theme", "colors-raw")).filter((n) => /\.(css|json)$/.test(n)).map((n) => `packages/core/generated/theme/colors-raw/${n}`),
  "packages/core/dist/nowind.bundle.css",
  "packages/core/dist/nowind.min.css",
  "packages/core/dist/nowind.classless.min.css",
  "packages/core/dist/nowind.fonts.css",
  "packages/core/dist/nowind.fonts.local.css",
  ...readdirSync(join(repo, "packages/core/generated", "fonts")).map((n) => `packages/core/dist/fonts/${n}`),
  "packages/core/dist/nowind.theme.min.css",
  "packages/core/dist/nowind.reset.min.css",
  "packages/core/dist/nowind.defaults.min.css",
  "packages/core/dist/nowind.utilities.min.css",
  "packages/core/dist/nowind.recipes.css",
  "packages/core/dist/nowind.recipes.min.css",
  "packages/core/generated/roles.css",
  "packages/core/generated/shorthands.css",
  "packages/core/dist/nowind.roles.css",
  "packages/core/dist/nowind.roles.min.css",
  "packages/core/dist/nowind.shorthands.css",
  "packages/core/dist/nowind.shorthands.min.css",
  "packages/core/dist/nowind.all.min.css",
  "packages/core/generated/nowind.recipes.manifest.json",
  "packages/core/generated/nowind.defaults.manifest.json",
  ...readdirSync(join(repo, "apps", "docs", "docs")).filter((n) => n.endsWith(".html")).map((n) => `apps/docs/docs/${n}`),
  "apps/docs/shared/search.json",
  "packages/core/generated/classes.manifest.json",
  "apps/docs/index.html",
  "apps/docs/components.html",
  "apps/docs/specimen.html",
  "apps/docs/utilities.html",
  "apps/playground/index.html",
  "apps/playground/agent-chat/index.html",
  "apps/playground/a2ui/index.html",
  "apps/playground/geometry/index.html",
  "apps/playground/studio/index.html",
  ...["a2ui.catalog.json", "nowind.catalog.json", "nowind.catalog.runtime.json", "components.manifest.json"].map((n) => `packages/catalogs/dist/${n}`),
  "packages/core/dist/js/nowind.lens.js",
  // nowind-ui: file copies of core and tools (tooling/build/runtime.mjs), since jsDelivr serves only its own tarball.
  ...walk(join(repo, "packages/core/dist")).map((p) => `packages/nowind-ui/dist/${relative(join(repo, "packages/core/dist"), p)}`),
  ...["nowind.purge.mjs", "nowind.plugins.mjs", "nowind.plugins.d.ts", "nowind.lint.mjs"].map((n) => `packages/nowind-ui/dist/js/${n}`),
  ...["README.md", "CHANGELOG.md", "examples/brand.css"].map((n) => `packages/nowind-ui/${n}`),
  ...A2UI_FILES.map((n) => `packages/a2ui/dist/${n}`),
  "packages/core/dist/manifests/index.json",
  "packages/core/dist/vscode/nowind.html-data.json",
  "packages/core/generated/nowind.tokens.json", "packages/core/dist/nowind.tokens.json",
  ...(existsSync(join(repo, "packages/core/dist", "manifests")) ? readdirSync(join(repo, "packages/core/dist", "manifests")).filter((n) => n !== "index.json").map((n) => `packages/core/dist/manifests/${n}`) : []),
];

// Inter Field (packages/core/src/fonts.css): Inter's latin file again with its ascent and descent raised by the same amount, so a field's
// caret is as tall as its line and the baseline stays where Inter's is (ascent less descent stays Inter's).
const INTER_SPREAD = 96.875 - 24.21875;
const fieldFace = (css) => (css.match(/@font-face\s*\{[^}]*font-family:\s*"Inter Field"[^}]*\}/) || [])[0];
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
function fieldFaceLinkErrors(themeCss, googleCss) {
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
const LOCK = "packages/core/src/theme/tokens.lock.json";
function tokenInterface(root) {
  const errors = [];
  const read = (f) => JSON.parse(readFileSync(join(root, f), "utf8"));
  const colors = read("packages/core/src/theme/theme.colors.manifest.json");
  const vocab = { palette: Object.keys(colors.palettes), status: ["danger", "warning", "success", "info"], role: read("packages/core/src/theme/theme.type-roles.manifest.json").roles.map((r) => r.role.slice(2)) };
  const files = [...["packages/core/src/theme", "packages/core/generated/theme"].flatMap((d) => readdirSync(join(root, d)).filter((n) => n.endsWith(".css")).map((n) => join(root, d, n))),
    ...readdirSync(join(root, "packages/core/src/theme/colors-semantic")).filter((n) => n.endsWith(".css")).map((n) => join(root, "packages/core/src/theme/colors-semantic", n))];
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
  const semver = (v) => String(v).split(".").map(Number).reduce((a, n) => a * 1000 + (n || 0), 0);
  if (!existsSync(join(root, LOCK))) return [...errors, `${LOCK}: missing. Fix: node tooling/checks/check.mjs --lock-tokens.`];
  const lock = JSON.parse(readFileSync(join(root, LOCK), "utf8"));
  const gone = new Map((lock.deprecated || []).map((d) => [d.token, d]));
  for (const d of lock.deprecated || []) {
    if (!d.since || !d.use || !d.removeIn) errors.push(`${LOCK}: the deprecation of ${d.token} lacks since, use or removeIn. Fix: give all three.`);
    if (!lock.inputs.includes(d.token) && !lock.public.includes(d.token)) errors.push(`${LOCK}: deprecates ${d.token}, which the interface never held. Fix: drop the entry.`);
    if (d.removeIn && semver(version) < semver(d.removeIn) && !known.has(d.token)) errors.push(`${LOCK}: ${d.token} is deprecated until ${d.removeIn}, but the theme no longer declares it (packages/core/package.json is ${version}). Fix: keep it, as an alias of ${d.use || "its replacement"}, until ${d.removeIn}.`);
  }
  for (const [kind, now] of [["inputs", inputs], ["public", pub]]) for (const t of lock[kind]) {
    if (gone.has(t)) continue;
    if (kind === "inputs" ? !inputs.has(t) : !inputs.has(t) && !pub.has(t)) errors.push(`${LOCK}: ${kind === "inputs" ? "input" : "public token"} ${t} disappeared from the interface without a deprecation entry. Fix: keep it (an alias is enough), or add {token, since, use, removeIn} to deprecated in ${LOCK}.`);
  }
  const example = join(root, "packages/core/examples/brand.css");
  if (existsSync(example)) for (const m of readFileSync(example, "utf8").matchAll(/(--[\w-]+)\s*:/g)) if (!inputs.has(m[1])) errors.push(`packages/core/examples/brand.css: sets ${m[1]}, which is not an input. Fix: set only the inputs the manifests mark (interface.inputs), or mark it.`);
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
  const errors = [], seen = new Set();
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
      if (!kind.has(name)) errors.push(`${DTCG}: holds ${name}, which isn't an input or public token in ${LOCK}. Fix: node tooling/build/tokens.mjs.`);
      else if (ext.interface !== kind.get(name)) errors.push(`${DTCG}: marks ${name} ${ext.interface}, but ${LOCK} has it ${kind.get(name)}. Fix: node tooling/build/tokens.mjs.`);
    }
  };
  visit(JSON.parse(readFileSync(join(root, DTCG), "utf8")), []);
  for (const t of kind.keys()) if (!seen.has(t)) errors.push(`${DTCG}: lacks ${t}, which ${LOCK} has. Fix: node tooling/build/tokens.mjs.`);
  return errors;
}

// Adds every input and public token the manifests mark to the lock; never removes or narrows one.
function lockTokens(root) {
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

function check(root) {
  const errors = [];
  {
    // A sortable table sorts its cells by what they say: durations by length, figures by size, so a queue sorted by
    // waiting time puts 2 h 40 min above 48 min.
    const probe = `import { compareCells } from ${JSON.stringify(join(root, "packages", "a2ui", "src", "a2ui.js"))};
console.log(JSON.stringify([["48 min", "2 h 40 min", "31 min", "1 h 05 min"], ["\u20ac1.2M", "\u20ac950k", "9", "1,284"], ["99.98%", "100%", "\u22123.5%"]].map((l) => l.sort(compareCells))));`;
    const want = JSON.stringify([["31 min", "48 min", "1 h 05 min", "2 h 40 min"], ["9", "1,284", "\u20ac950k", "\u20ac1.2M"], ["\u22123.5%", "99.98%", "100%"]]);
    try {
      const got = execFileSync("node", ["--input-type=module", "-e", probe], { encoding: "utf8" }).trim();
      if (got !== want) errors.push(`packages/a2ui/src/a2ui.js: a sortable table sorts its cells out of order (${got}, not ${want}). Fix: compareCells, so durations and figures sort by their value.`);
    } catch (e) { errors.push(`packages/a2ui/src/a2ui.js: compareCells couldn't run (${e.message.split("\n")[0]}).`); }
  }
  const rel = (p) => relative(root, p);

  // 0. A page's own stylesheet (data-page-css) names no Nowind class: its rules are unlayered, so they would beat the
  // utility of the same name wherever the site's chrome uses it (the site map's grid, for one).
  {
    const bundle = readFileSync(join(root, "packages/core/dist", "nowind.min.css"), "utf8");
    const nowindClasses = new Set([...bundle.matchAll(/\.([a-zA-Z][\w-]*)(?![\w\\-])/g)].map((m) => m[1]));
    for (const file of ["apps/docs/specimen.html", "apps/docs/utilities.html", "apps/docs/components.html", "apps/docs/index.html"].map((f) => join(root, f)).filter(existsSync)) {
      const style = (readFileSync(file, "utf8").match(/<style data-page-css>([\s\S]*?)<\/style>/) || [, ""])[1];
      const selectors = [...style.matchAll(/([^{}]+)\{[^}]*\}/g)].flatMap((m) => m[1].split(",").map((x) => x.trim()));
      const clash = [...new Set(selectors.map((x) => (x.match(/^\.([a-zA-Z][\w-]*)$/) || [])[1]).filter((c) => c && nowindClasses.has(c)))];
      if (clash.length) errors.push(`${rel(file)}: its page stylesheet redefines ${clash.map((c) => "." + c).join(", ")}, which Nowind also defines, so the page's rule beats the utility everywhere on the page. Fix: give the page's class its own name (spec-grid).`);
    }
  }

  // 0b. The packs: the core (reset, defaults, packages/core/generated/nowind.css) names no class the roles or shorthands pack ships, so a page
  // that links only the core carries no rule for a class it can't use; and nothing sits directly in @layer nowind.utilities,
  // where it would beat every sublayer. Every height on the control ladder trims its label and counts as a control in
  // the audits, so a size added to the ladder can't miss one of the lists (h-9 once did).
  {
    const unesc = (t) => t.replace(/\\([0-9a-fA-F]{1,6}) ?/g, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/\\(.)/g, "$1");
    const packs = JSON.parse(readFileSync(join(root, "packages/core/generated/nowind.manifest.json"), "utf8")).packs;
    const packed = new Map(["roles", "shorthands"].flatMap((p) => packs[p].map((c) => [c, p])));
    for (const f of ["packages/core/generated/reset.css", "packages/core/generated/defaults.css", "packages/core/generated/nowind.css"]) {
      const css = readFileSync(join(root, f), "utf8");
      const named = new Set([...css.matchAll(/\.((?:\\[0-9a-fA-F]{1,6} ?|\\.|[\w-])+)/g)].map((m) => unesc(m[1]).split(":").pop()));
      const hits = [...named].filter((c) => packed.has(c));
      if (hits.length) errors.push(`${f}: names ${hits.slice(0, 5).map((c) => "." + c).join(", ")}, which the ${packed.get(hits[0])} pack ships, so the core carries a rule for a class it doesn't define. Fix: let the rule go with its pack (packOfRule in tooling/build/utilities.mjs), or give the core list numeric classes only.`);
    }
    for (const f of ["packages/core/generated/nowind.css", "packages/core/generated/roles.css", "packages/core/generated/shorthands.css"]) {
      if (/^@layer nowind(\.utilities)? \{/m.test(readFileSync(join(root, f), "utf8"))) errors.push(`${f}: has rules directly in @layer nowind.utilities, outside a sublayer, so they beat every utility in any sublayer. Fix: put each rule in its sublayer (subOf in tooling/build/utilities.mjs).`);
    }
    // A recipe whose stack sets a height is exempt from the defaults' minimum height (HAS_HEIGHT), as the h-* stack is,
    // or the recipe renders taller than its stack.
    const defaultsCss = readFileSync(join(root, "packages/core/generated/defaults.css"), "utf8");
    const exempt = [...(defaultsCss.split("\n").find((l) => l.includes("min-block-size") && l.includes("[class*=\"min-h-\"]")) || "").matchAll(/\[class([~*^])="([^"]+)"\]/g)];
    const isExempt = (cls) => exempt.some(([, op, v]) => op === "~" ? cls.split(/\s+/).includes(v) : op === "^" ? cls.startsWith(v) : cls.includes(v));
    const partEl = new Map();
    for (const f of readdirSync(join(root, "packages", "components", "components"))) {
      const c = JSON.parse(readFileSync(join(root, "packages", "components", "components", f), "utf8"));
      const walk = (p) => { for (const r of c.recipes || []) if (r.part === p.part) partEl.set(r.name, p.element); (p.children || []).forEach((k) => typeof k === "object" && walk(k)); };
      walk(c.root);
    }
    for (const r of JSON.parse(readFileSync(join(root, "packages/core/generated/nowind.recipes.manifest.json"), "utf8")).classes) {
      if (/(^|\s)(h|size|min-h)-/.test(r.recipe) && ["button", "input"].includes(partEl.get(r.class)) && !isExempt(r.class))
        errors.push(`packages/core/generated/defaults.css: the recipe ${r.class} sets a height but the defaults' minimum height still applies to it. Fix: add [class~="${r.class}"] to HAS_HEIGHT in tooling/build/utilities.mjs.`);
    }
    // Every role class and every relief is drawn on a docs page that links its stylesheet, so the review renders it.
    const drawn = (f) => { const h = readFileSync(join(root, f), "utf8"); return { h, used: new Set([...h.matchAll(/class="([^"]*)"/g)].flatMap((m) => m[1].split(/\s+/))) }; };
    const roles = drawn("apps/docs/docs/roles.html"), mats = drawn("apps/docs/docs/materials.html");
    if (!roles.h.includes('href="../../packages/core/generated/roles.css"')) errors.push(`apps/docs/docs/roles.html: doesn't link packages/core/generated/roles.css, so its previews draw nothing. Fix: classes_page in apps/docs/build/templates.py.`);
    else if (roles.h.indexOf('href="../../packages/core/generated/roles.css"') < roles.h.indexOf('href="../../packages/core/generated/nowind.css"')) errors.push(`apps/docs/docs/roles.html: links packages/core/generated/roles.css before packages/core/generated/nowind.css, so a core utility beats a role class on the same element. Fix: doc_page's packs slot in apps/docs/build/templates.py.`);
    const undrawn = packs.roles.filter((c) => !roles.used.has(c));
    if (undrawn.length) errors.push(`apps/docs/docs/roles.html: draws no preview for ${undrawn.slice(0, 5).map((c) => "." + c).join(", ")}${undrawn.length > 5 ? ` and ${undrawn.length - 5} more` : ""}, so no review renders it. Fix: ROLE_PREVIEW in apps/docs/build/templates.py.`);
    const reliefs = [...readFileSync(join(root, "packages/core/generated/nowind.css"), "utf8").matchAll(/\.(relief-[\w-]+)/g)].map((m) => m[1]);
    const unshown = [...new Set(reliefs)].filter((c) => !mats.used.has(c));
    if (unshown.length) errors.push(`apps/docs/docs/materials.html: shows no part with ${unshown.map((c) => "." + c).join(", ")}. Fix: MATERIAL_DEMOS["reliefs"] in apps/docs/build/templates.py.`);
    const reset = readFileSync(join(root, "packages/core/generated/reset.css"), "utf8").split("\n").find((l) => l.includes("text-box: trim-both cap")) || "";
    const siteJs = readFileSync(join(root, "apps/docs/shared/site.js"), "utf8");
    for (const n of ["6", "7", "8", "9", "10", "11"]) {
      for (const c of [`h-${n}`, `size-${n}`]) if (!new RegExp(`\\.${c}[,)]`).test(reset)) errors.push(`packages/core/generated/reset.css: a control sized ${c} doesn't trim its label to its cap height, as every other size on the ladder does. Fix: LADDER_NUM in tooling/build/utilities.mjs.`);
      if (!siteJs.includes(`.h-${n},`)) errors.push(`apps/docs/shared/site.js: the audits don't count h-${n} as a control height. Fix: add .h-${n} beside the other ladder heights in its control lists.`);
    }
  }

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
    for (const [, f] of localCss.matchAll(/url\("\.\/fonts\/([^"]+)"\)/g)) if (!existsSync(join(root, "packages/core/generated/fonts", f))) errors.push(`packages/core/generated/fonts.local.css: names fonts/${f}, which packages/core/generated/fonts/ doesn't hold. Fix: node tooling/build/fonts.mjs (online).`);
    const famsRemote = new Set([...decodeURIComponent((themeCss.match(/@import\s+url\("([^"]+)"\)/) || [, ""])[1]).matchAll(/family=([^:&]+)/g)].map((m) => m[1].replace(/\+/g, " ")));
    const famsLocal = new Set([...localCss.matchAll(/font-family:\s*"([^"]+)"/g)].map((m) => m[1]).filter((f) => f !== "Inter Field"));
    if ([...famsRemote].sort().join() !== [...famsLocal].sort().join()) errors.push(`packages/core/generated/fonts.local.css: holds ${[...famsLocal].join(", ") || "no faces"}, but packages/core/src/fonts.css imports ${[...famsRemote].join(", ")}. Fix: node tooling/build/fonts.mjs (online).`);
  }

  // 1. No comments in the CSS. 2. No color-mix().
  for (const file of ownCss(root)) {
    const css = readFileSync(file, "utf8");
    if (/\/\*/.test(css)) errors.push(`${rel(file)}: has a comment. Fix: move the note into its manifest.`);
    if (/color-mix\(/.test(css)) errors.push(`${rel(file)}: uses color-mix(). Fix: use an alpha step (--{palette}-a1..a12).`);
  }

  // 2b. Every Nowind layer sits under one nowind layer, so a page's own reset, defaults or styles layer (or Tailwind's)
  // never merges with one of Nowind's: each layer file opens with the full nested order, and no CSS of Nowind's
  // declares a bare reset, defaults, styles, recipes or utilities layer. The theme and the fonts are unlayered.
  {
    const steps = ["sm", "md", "lg", "xl", "2xl"];
    const order = "@layer nowind.reset,nowind.defaults,nowind.styles,nowind.recipes,nowind.utilities;"
      + `@layer ${["base", ...steps.map((b) => `bp-${b}`), ...steps.map((c) => `cq-${c}`), "scroll", "state"].map((x) => `nowind.utilities.${x}`).join(",")};`;
    const flat = (css) => css.replace(/\s+/g, " ").replace(/\s*([,;])\s*/g, "$1").trimStart();
    const layerFiles = ["packages/core/generated/reset.css", "packages/core/generated/defaults.css", "packages/core/generated/nowind.css", "packages/core/generated/roles.css", "packages/core/generated/shorthands.css",
      ...walk(join(root, "packages/core/dist")).filter((p) => p.endsWith(".css")).map(rel).filter((f) => !["packages/core/dist/nowind.theme.min.css", "packages/core/dist/nowind.fonts.css", "packages/core/dist/nowind.fonts.local.css"].includes(f))];
    for (const f of layerFiles) {
      if (!flat(readFileSync(join(root, f), "utf8")).startsWith(order)) errors.push(`${f}: doesn't open with Nowind's nested layer order (@layer nowind.reset, nowind.defaults, nowind.styles, nowind.recipes, nowind.utilities; then the nowind.utilities sublayers), so linked beside another part it can cascade differently. Fix: regenerate it (node tooling/build/utilities.mjs, bundle.mjs, recipes.mjs).`);
    }
    const css = [...new Set([...ownCss(root), ...["packages/core/generated/roles.css", "packages/core/generated/shorthands.css", "packages/core/examples/brand.css"].map((f) => join(root, f))])].filter(existsSync);
    for (const file of css) {
      const bare = readFileSync(file, "utf8").match(/@layer\s+(?:[\w.-]+\s*,\s*)*(reset|defaults|styles|recipes|utilities)\b(?![\w.-])/);
      if (bare) errors.push(`${rel(file)}: declares a bare @layer ${bare[1]}, outside the nowind layer, so it merges with any page's own ${bare[1]} layer. Fix: name it nowind.${bare[1]}.`);
    }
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
  const themeCss = [...["packages/core/src/theme", "packages/core/generated/theme"].flatMap((d) => readdirSync(join(root, d)).filter((n) => n.endsWith(".css")).map((n) => join(root, d, n))),
    ...readdirSync(join(root, "packages/core/src", "theme", "colors-semantic")).filter((n) => n.endsWith(".css")).map((n) => join(root, "packages/core/src", "theme", "colors-semantic", n))];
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

  // Tailwind classes Nowind leaves out (nowind.manifest.json's tailwind.omitted) stay out of the bundle, what to write
  // instead exists, and README.md's "What Nowind leaves out" names each.
  {
    const bundle = readFileSync(join(root, "packages/core/dist/nowind.all.min.css"), "utf8");
    const classes = new Set([...bundle.matchAll(/\.((?:[\w-]|\\.)+)/g)].map((m) => m[1].replace(/\\(.)/g, "$1")));
    const readme = readFileSync(join(root, "README.md"), "utf8");
    const section = (readme.split("### What Nowind leaves out")[1] || "").split(/\n## /)[0];
    for (const o of JSON.parse(readFileSync(join(root, "packages/core/generated/nowind.manifest.json"), "utf8")).tailwind?.omitted || []) {
      const re = new RegExp(o.match);
      const hit = [...classes].find((c) => re.test(c));
      if (hit) errors.push(`packages/core/generated/nowind.manifest.json: tailwind.omitted says ${o.names[0]} is left out, but the bundle defines ${hit}. Fix: drop the omission (and its README line), or the class.`);
      for (const u of o.use) if (!classes.has(u)) errors.push(`packages/core/generated/nowind.manifest.json: tailwind.omitted points ${o.names[0]} at ${u}, which the bundle doesn't define. Fix: name a class that exists.`);
      if (!o.names.some((n) => section.includes("`" + n.replace(/\*$/, "")))) errors.push(`README.md: "What Nowind leaves out" doesn't name ${o.names[0]}. Fix: list it with what to write instead.`);
    }
  }

  // CDN links point at the npm packages (cdn.jsdelivr.net/npm/nowind-ui@X/…, and @nowind-ui/<dir>@X/… for each package
  // in tooling/build/packages.mjs) and at files the package they name ships.
  {
    const packages = [...PACKAGES.filter(({ dir }) => existsSync(join(root, "packages", dir, "package.json"))).map(({ dir, name }) => [name, `packages/${dir}/package.json`, `packages/${dir}/`])];
    for (const page of ["README.md", ...PACKAGES.map(({ dir }) => `packages/${dir}/README.md`), "apps/docs/index.html", "apps/docs/build/templates.py"]) {
      if (!existsSync(join(root, page))) continue;
      const text = readFileSync(join(root, page), "utf8");
      if (/cdn\.jsdelivr\.net\/gh\/kimgranlund\/nowind@/.test(text)) errors.push(`${page}: links the GitHub copy on jsDelivr. Fix: link the npm package, https://cdn.jsdelivr.net/npm/nowind-ui@<version>/….`);
      for (const [name, file, dir] of packages) {
        if (!existsSync(join(root, file))) continue;
        const pkg = JSON.parse(readFileSync(join(root, file), "utf8"));
        const ships = (f) => (pkg.files || []).some((g) => g.endsWith("/") ? f.startsWith(g) : new RegExp("^" + g.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, "[^/]*") + "$").test(f));
        for (const m of text.matchAll(new RegExp(`cdn\\.jsdelivr\\.net\\/npm\\/${name.replace(/[./]/g, "\\$&")}@[^/]+\\/([^"'\`)\\s<&]+)`, "g"))) if (!ships(m[1]) || !existsSync(join(root, dir, m[1]))) errors.push(`${page}: links ${m[1]} on the CDN, which ${name} doesn't ship. Fix: link a file under ${file}'s files.`);
      }
    }
  }

  // 5. Controls share one recipe: every interactive element sized as a control has a border width (transparent on solid
  // or ghost fills, never border-0), a radius class and control padding. Examples have no control classes, so this covers the site's own chrome.
  const pages = [...readdirSync(join(root, "apps", "docs")).filter((n) => n.endsWith(".html")).map((n) => join(root, "apps", "docs", n)),
    ...readdirSync(join(root, "apps", "docs", "docs")).filter((n) => n.endsWith(".html")).map((n) => join(root, "apps", "docs", "docs", n))];
  for (const file of pages) {
    const text = readFileSync(file, "utf8");
    for (const m of text.matchAll(/<(a|button|summary|input|select|textarea)\b[^>]*\sclass="([^"]*)"/g)) {
      const t = m[2].split(/\s+/);
      const H = t.includes("h-control") || t.includes("h-8"), SQ = t.includes("size-control") || t.includes("size-8");
      if (!H && !SQ) continue;
      const miss = [];
      if (["px-0", "border-0", "bg-transparent"].every((x) => t.includes(x)) && (m[1] === "button" || m[1] === "summary")) {  // a text trigger: no box, so no border or padding
        if (!H) miss.push("h-8");
        if (!t.includes("rounded-xs")) miss.push("rounded-xs (the focus ring's corner)");
      } else {
      if (t.includes("border-0") || !t.some((x) => /^border(-[xytblr])?(-[24])?$/.test(x))) miss.push("a border width (border, with border-transparent on a fill)");
      if (!t.some((x) => /^rounded(-|$)/.test(x))) miss.push("a radius (rounded-sm)");
      if (H && !t.some((x) => /^p[xse]-/.test(x)) && !t.includes("w-full")) miss.push("inline padding (px-4, or ps-1 at an icon edge)");
      }
      if (miss.length) errors.push(`${rel(file)}: <${m[1]} class="${m[2].slice(0, 60)}…"> lacks ${miss.join(", ")}. Fix: follow the control recipe in apps/docs/INSTRUCTIONS.md.`);
    }
  }

  // 5b. The site's own chrome uses raw utilities too: no role class outside the scopes (tier-*, material-*, relief-*,
  // text-chrome, caret), except on the role class list, which shows each one.
  {
    const roleSet = new Set(JSON.parse(readFileSync(join(root, "packages/core/generated/classes.manifest.json"), "utf8")).classes.filter((c) => c.role).map((c) => c.class));
    const scopeClass = (c) => /^(tier|material|relief)-/.test(c) || c === "text-chrome" || c === "caret";
    const chrome = [...pages, ...["agent-chat", "a2ui", "geometry", "studio", ""].map((d) => join(root, "apps", "playground", d, "index.html")),
      ...["apps/docs/shared/site.js", "apps/playground/a2ui/demo.js", "apps/playground/agent-chat/chat.js", "apps/playground/geometry/jig.js", "apps/playground/studio/studio.js"].map((f) => join(root, f))]
      .filter((f) => existsSync(f) && !f.endsWith(join("docs", "roles.html")));
    for (const file of chrome) {
      const text = readFileSync(file, "utf8");
      const bad = new Set();
      for (const m of text.matchAll(/class(?:Name)?\s*=\s*"([^"]*)"/g))
        for (const t of m[1].split(/\s+/)) { const b = t.split(":").pop(); if (roleSet.has(b) && !scopeClass(b)) bad.add(b); }
      if (bad.size) errors.push(`${rel(file)}: role class ${[...bad].slice(0, 5).join(", ")} in the site's chrome. Fix: use the raw utility it stands for (fg-neutral-11 for fg-weak, a text-* step with weight and family for a type role, a space step for a level).`);
    }
  }

  // The purge keeps every dist stylesheet whole when every class is used, and a page's purge keeps its rules.
  try {
    execFileSync("node", [join(root, "packages/tools/src/purge.mjs"), "--self-test"], { cwd: root, encoding: "utf8", stdio: "pipe" });
  } catch (e) {
    const fails = String(e.stdout || "").split("\n").filter((l) => l.startsWith("FAIL"));
    errors.push(`packages/tools/src/purge.mjs --self-test: ${fails.slice(0, 3).join("; ") || String(e.stderr || e.message).trim().split("\n").pop()}. Fix: packages/tools/src/purge.mjs, or the stylesheet syntax it no longer reads.`);
  }

  // The build plugins (packages/tools/src/plugins.mjs, shipped as dist/js/nowind.plugins.mjs): the Vite plugin's hooks and the
  // PostCSS plugin's Once, called with stand-ins over packages/tools/fixtures/plugins, give what the purge command gives.
  try {
    execFileSync("node", [join(root, "packages/tools/src/plugins.mjs"), "--self-test"], { cwd: root, encoding: "utf8", stdio: "pipe" });
  } catch (e) {
    const fails = String(e.stdout || "").split("\n").filter((l) => l.startsWith("FAIL"));
    errors.push(`packages/tools/src/plugins.mjs --self-test: ${fails.slice(0, 3).join("; ") || String(e.stderr || e.message).trim().split("\n").pop()}. Fix: packages/tools/src/plugins.mjs, so a build plugin's output is the purge command's.`);
  }

  // 6. Examples (component snippets, showcase blocks) use regular classes only; apps/docs/build/templates.py --lint lists any role class.
  try {
    execFileSync("python3", [join(root, "apps", "docs", "build", "templates.py"), "--lint"], { cwd: root, encoding: "utf8" });
  } catch (e) {
    const lines = String(e.stdout || "").split("\n").filter(Boolean);
    if (lines.length) errors.push(...lines);
    else errors.push(`apps/docs/build/templates.py --lint failed: ${String(e.stderr || e.message).trim().split("\n").pop()}`);
  }

  // 6b. The page lint (templates.py --lint-file) passes a page written with recipes, expanding them to
  // their stacks, and still catches a real fault in one.
  {
    const dir = mkdtempSync(join(tmpdir(), "nowind-lintfile-"));
    const page = (inner) => `<!doctype html><html><body><main class="flex flex-col gap-6 p-6">${inner}</main></body></html>`;
    const good = page('<button class="btn btn-primary rounded-full"><span>Save</span></button><span class="badge badge-success"><span>Paid</span></span><div class="card"><p>Body</p></div>');
    const bad = page('<button class="btn btn-primary h-nested"><span>Save</span></button>');
    const gap = page('<div class="flex border-b border-neutral-6" role="tablist"><button role="tab" aria-selected="true" class="inline-flex items-center h-control px-control gap-gutter border-b-2 border-transparent selected:border-accent-1-8 bg-transparent fg-neutral-12 text-base font-medium rounded-none"><span>Profile</span></button></div>');
    writeFileSync(join(dir, "good.html"), good); writeFileSync(join(dir, "bad.html"), bad); writeFileSync(join(dir, "gap.html"), gap);
    const lint = (f) => { try { execFileSync("python3", [join(root, "apps", "docs", "build", "templates.py"), "--lint-file", join(dir, f)], { cwd: root, encoding: "utf8", stdio: "pipe" }); return ""; } catch (e) { return (e.stdout || "") + (e.stderr || "") || "failed"; } };
    const g = lint("good.html"), b = lint("bad.html");
    if (g) errors.push(`templates.py --lint-file: rejects a correct page with recipes: ${g.split("\n")[0].slice(0, 200)}. Fix: expand_recipes in apps/docs/build/templates.py.`);
    if (!/some sides only/.test(lint("gap.html"))) errors.push("templates.py --lint-file: passes a tab whose border-b-2 leaves the default border on its other sides. Fix: defaults_gap_audit in apps/docs/build/templates.py must see the author's own classes.");
    if (!b) errors.push("templates.py --lint-file: passes a page whose btn also carries h-nested. Fix: the page lint must expand recipes before the geometry rules run.");
    const packBody = '<main class="p-surface"><div class="p-md rounded-md border"><button class="inline-flex items-center control-sm rounded-control-sm border"><span>Save</span></button></div></main>';
    const links = (k) => k.map((x) => `<link rel="stylesheet" href="dist/nowind.${x}.min.css">`).join("");
    writeFileSync(join(dir, "packs.html"), `<!doctype html><html><head>${links(["roles", "shorthands"])}</head><body>${packBody}</body></html>`);
    writeFileSync(join(dir, "nopacks.html"), `<!doctype html><html><head>${links(["shorthands"])}</head><body>${packBody}</body></html>`);
    const pk = lint("packs.html");
    if (pk) errors.push(`templates.py --lint-file: rejects a page that links the roles and shorthands packs and uses their classes: ${pk.split("\n")[0].slice(0, 200)}. Fix: _LINKED and named_to_numeric in apps/docs/build/templates.py.`);
    if (!/p-surface is in the roles pack, which this page doesn't link/.test(lint("nopacks.html"))) errors.push("templates.py --lint-file: passes a page that uses p-surface without linking the roles pack. Fix: the pack check in lint_examples.");
    rmSync(dir, { recursive: true, force: true });
  }

  // 6c. The JS lint (packages/tools/src/lint.mjs, shipped as dist/js/nowind.lint.mjs) passes the good fixtures, reports each
  // finding its bad fixtures mark (an "expect: rule" comment on the line), finds in the TSX what it finds in the HTML
  // with the same markup, and says on the HTML what templates.py --lint-file says, so the port can't drift.
  {
    const fx = join(root, "packages/tools/fixtures/lint");
    const where = (f) => `packages/tools/fixtures/lint/${f}`;
    const js = (f) => {
      try { return JSON.parse(execFileSync(process.execPath, [join(root, "packages/tools/src/lint.mjs"), "--json", join(fx, f)], { cwd: root, encoding: "utf8", stdio: "pipe" })).findings; }
      catch (e) { try { return JSON.parse(e.stdout).findings; } catch { errors.push(`packages/tools/src/lint.mjs: fails on ${where(f)} (${String(e.stderr || e.message).trim().split("\n").pop()}). Fix: packages/tools/src/lint.mjs.`); return null; } }
    };
    const key = (x) => `${x.rule}@${x.line}`;
    for (const f of ["good.html", "good.tsx"]) {
      const got = js(f);
      if (got && got.length) errors.push(`packages/tools/src/lint.mjs: flags the good fixture ${where(f)}: ${got[0].line}: [${got[0].rule}] ${got[0].message.slice(0, 160)}. Fix: packages/tools/src/lint.mjs, or the fixture.`);
    }
    const found = {};
    for (const f of ["bad.html", "bad.tsx"]) {
      const got = js(f);
      if (!got) continue;
      found[f] = got;
      const want = readFileSync(join(fx, f), "utf8").split("\n").flatMap((l, i) => [...l.matchAll(/expect: ([\w-]+)/g)].map((m) => `${m[1]}@${i + 1}`)).sort();
      const have = got.map(key).sort();
      const missing = want.filter((w) => !have.includes(w)), extra = have.filter((h) => !want.includes(h));
      if (missing.length || extra.length) errors.push(`packages/tools/src/lint.mjs: ${where(f)} differs from its expect markers: missing ${missing.join(", ") || "none"}; extra ${extra.join(", ") || "none"}. Fix: packages/tools/src/lint.mjs.`);
      for (const r of ["undefined-class", "same-property", "variant-attribute", "step-by-job", "on-solid", "on-state", "defaults"]) if (!want.some((w) => w.startsWith(`${r}@`))) errors.push(`packages/tools/src/lint.mjs: ${where(f)} marks no ${r} finding, so nothing proves the rule. Fix: add a line that breaks it.`);
    }
    const full = (x) => `${x.rule}@${x.line} ${x.message}`;
    if (found["bad.html"] && found["bad.tsx"]) {
      const a = found["bad.html"].map(full).sort(), b = found["bad.tsx"].map(full).sort();
      const diff = [...a.filter((x) => !b.includes(x)), ...b.filter((x) => !a.includes(x))];
      if (diff.length) errors.push(`packages/tools/src/lint.mjs: reads bad.tsx unlike bad.html, the same markup: ${diff[0].slice(0, 200)}. Fix: the JSX reader in packages/tools/src/lint.mjs.`);
    }
    const py = (f) => { try { return { code: 0, out: execFileSync("python3", [join(root, "apps", "docs", "build", "templates.py"), "--lint-file", join(fx, f)], { cwd: root, encoding: "utf8", stdio: "pipe" }) }; } catch (e) { return { code: e.status, out: String(e.stdout || "") }; } };
    const good = py("good.html");
    if (good.code || /^note: /m.test(good.out)) errors.push(`templates.py --lint-file: flags the good fixture ${where("good.html")}: ${good.out.split("\n")[0].slice(0, 200)}. Fix: the fixture, so both lints pass it.`);
    if (found["bad.html"]) {
      const path = join(fx, "bad.html"), theirs = [];
      for (const line of py("bad.html").out.split("\n").filter(Boolean)) {
        const note = line.startsWith(`note: ${path}: `), body = line.slice(note ? `note: ${path}: `.length : `${path}: `.length);
        const tagged = /^(step-by-job|on-solid|on-state|variant-attribute): ([\s\S]*)$/.exec(body);
        if (note) theirs.push(`defaults ${body}`);
        else if (tagged) theirs.push(`${tagged[1]} ${tagged[2]}`);
        else if (/ both set [\w -]+; which wins depends on stylesheet order/.test(body)) theirs.push(`same-property ${body}`);
        else if (/^class \S+ is (not in the bundle|in the \w+ pack)/.test(body)) theirs.push(`undefined-class ${body}`);
        else errors.push(`templates.py --lint-file: reports on ${where("bad.html")} what packages/tools/src/lint.mjs doesn't port: ${line.slice(0, 200)}. Fix: keep the fixture to the ported rules.`);
      }
      const ours = found["bad.html"].map((x) => `${x.rule} ${x.message}`);
      const diff = [...theirs.filter((x) => !ours.includes(x)).map((x) => `only templates.py: ${x}`), ...ours.filter((x) => !theirs.includes(x)).map((x) => `only packages/tools/src/lint.mjs: ${x}`)];
      if (diff.length) errors.push(`packages/tools/src/lint.mjs: differs from templates.py --lint-file on ${where("bad.html")}: ${diff[0].slice(0, 220)}. Fix: port the change to packages/tools/src/lint.mjs.`);
    }
  }

  // 8. Every playground project (apps/playground/{id}) has a session, gateway and context that pass their JSON Schemas
  // (apps/playground/schemas) and agree with each other, and a replay that parses.
  const pg = join(root, "apps", "playground");
  if (existsSync(pg)) {
    const schema = (n) => JSON.parse(readFileSync(join(pg, "schemas", `${n}.schema.json`), "utf8"));
    for (const id of readdirSync(pg).filter((n) => n !== "schemas" && statSync(join(pg, n)).isDirectory())) {
      const dir = join(pg, id), where = `apps/playground/${id}`;
      if (!existsSync(join(dir, "session.json"))) continue;  // a demo without an agent has no agent files to check
      const read = (f, label) => { try { return JSON.parse(readFileSync(join(dir, f), "utf8")); } catch (e) { errors.push(`${where}/${f}: ${label} doesn't parse (${e.message}). Fix: valid JSON.`); return null; } };
      const session = read("session.json", "the session");
      if (!session) continue;
      validate(session, schema("session"), `${where}/session.json`, errors);
      if (session.id !== id) errors.push(`${where}/session.json: id is ${session.id}, not the folder name ${id}. Fix: make them match.`);
      const gateway = read(session.connection?.gateway ?? "gateway.json", "the gateway");
      const context = read(session.connection?.context ?? "context.json", "the context");
      if (gateway) validate(gateway, schema("gateway"), `${where}/${session.connection.gateway}`, errors);
      if (context) validate(context, schema("context"), `${where}/${session.connection.context}`, errors);
      if (gateway) {
        const model = gateway.models?.find((m) => m.value === session.composer?.model);
        if (!model) errors.push(`${where}/session.json: composer.model ${session.composer?.model} isn't a model in the gateway. Fix: use one of ${gateway.models?.map((m) => m.value).join(", ")}.`);
        else if (!model.thinkingOptions.some((t) => t.value === session.composer.thinking)) errors.push(`${where}/session.json: composer.thinking ${session.composer.thinking} isn't offered by ${model.value}.`);
        for (const m of gateway.models ?? []) if (!gateway.providers?.some((p) => p.id === m.provider)) errors.push(`${where}: model ${m.value} names provider ${m.provider}, which the gateway doesn't define.`);
      }
      if (context) {
        for (const sid of session.context?.sources ?? []) if (!context.sources?.some((x) => x.id === sid)) errors.push(`${where}/session.json: context source ${sid} isn't in the context file. Fix: use one of ${context.sources?.map((x) => x.id).join(", ")}.`);
        for (const src of context.sources ?? []) for (const f of src.files ?? []) if (!existsSync(join(root, f))) errors.push(`${where}: context source ${src.id} reads ${f}, which doesn't exist.`);
        // Every attached source fits its maxChars: a cut source loses its end (the catalog's widgets come last).
        const probe = `import { createPlaygroundGateway } from ${JSON.stringify(join(root, "apps", "playground", "playground-gateway.mjs"))};
const h = createPlaygroundGateway(${JSON.stringify(root)}), cut = [];
for (const s of ${JSON.stringify(session.context?.sources ?? [])}) await h({ method: "GET", url: "/api/playground/${id}/context?source=" + s, headers: { host: "x" } }, { writeHead() {}, setHeader() {}, end(b) { const j = JSON.parse(b); if (j.cut) cut.push(s); } });
console.log(cut.join(" "));`;
        try {
          const cut = execFileSync("node", ["--input-type=module", "-e", probe], { encoding: "utf8" }).trim();
          for (const s of cut ? cut.split(" ") : []) errors.push(`${where}: context source ${s} is longer than its maxChars, so the agent never sees its end. Fix: raise maxChars in ${session.connection.context} or shorten its projection in apps/playground/playground-gateway.mjs.`);
        } catch (e) { errors.push(`${where}: the gateway couldn't project the context (${e.message.split("\n")[0]}).`); }
      }
      const replay = join(dir, session.connection?.replay ?? "replay.jsonl");
      if (!existsSync(replay)) errors.push(`${where}: no replay at ${session.connection?.replay}. Fix: record one, so the demo works where no gateway answers.`);
      else readFileSync(replay, "utf8").split("\n").filter(Boolean).forEach((line, i) => {
        try {
          const t = JSON.parse(line);
          if (typeof t.prompt !== "string" || !Array.isArray(t.events) || t.events.some((e) => !["step", "delta", "ui", "complete", "error"].includes(e.type))) throw new Error("each line is {prompt, events: [{type: step|delta|ui|complete|error}]}");
          if (session.a2ui) for (const e of t.events.filter((x) => x.type === "ui")) {
            const cat = JSON.parse(readFileSync(join(dir, session.a2ui.catalog), "utf8"));
            const problems = [];
            for (const msg of e.messages) {
              validate(msg, cat.$defs.Message, `surface ${e.surfaceId}`, problems, "", cat);
              for (const c of msg.updateComponents?.components || []) validate(c, cat.components[c.component] || { const: "a catalog component" }, `${e.surfaceId}/${c.id}`, problems, "", cat);
            }
            if (problems.length) throw new Error(`its surface doesn't pass the A2UI catalog: ${problems[0]}`);
          }
        } catch (e) { errors.push(`${where}/${session.connection.replay}: line ${i + 1}: ${e.message}.`); }
      });
    }
  }

  // 9. Component contracts (packages/components/components/*.json) pass their schema and themselves, render lint-clean in every
  // combination, and match the docs examples (tooling/checks/contracts.mjs).
  if (existsSync(join(root, "packages", "components", "components"))) { try { errors.push(...checkContracts(root)); } catch (e) { errors.push(`tooling/checks/contracts.mjs: fails (${String(e.message).split("\n")[0]}). Fix: the contracts or the docs it reads.`); } }

  // 7. AGENTS.md and the folder contracts name every file in the repo (by path, glob or directory), and every path they
  // name exists. A folder contract (CONTEXT.md, INSTRUCTIONS.md, CONTRIBUTING.md, or a package root's AGENTS.md) names
  // files in its own folder and in the folders a root row hands it (a row whose first cell is only folders and that
  // links the folder's CONTEXT.md). A root route row reaches every contract, and no folder but the root has an
  // AGENTS.md or CLAUDE.md (every package under packages/ has a CONTEXT.md).
  {
    const PACKAGE_ROOTS = [];
    const mdFiles = (dir) => readdirSync(join(root, dir)).flatMap((n) => {
      const p = dir ? `${dir}/${n}` : n;
      if (statSync(join(root, p)).isDirectory()) return n.startsWith(".") || n === "node_modules" || n === "review" ? [] : mdFiles(p);
      return n.endsWith(".md") ? [p] : [];
    });
    const nested = mdFiles("").filter((p) => p.includes("/"));
    for (const p of nested.filter((p) => /(^|\/)(AGENTS|CLAUDE)\.md$/.test(p) && !PACKAGE_ROOTS.includes(dirname(p)))) errors.push(`${p}: a nested entry file, which Codex and Claude Code don't reach before the first edit. Fix: only the root has an AGENTS.md or CLAUDE.md; put the folder's routes and rows in its CONTEXT.md and its rules in its INSTRUCTIONS.md, reached by a route row in AGENTS.md.`);
    const contracts = nested.filter((p) => /(^|\/)(CONTEXT|INSTRUCTIONS|CONTRIBUTING)\.md$/.test(p) || PACKAGE_ROOTS.some((d) => p === `${d}/AGENTS.md`));
    const parse = (name) => {
      const text = readFileSync(join(root, name), "utf8");
      const fenced = [...text.matchAll(/```[^\n]*\n([\s\S]*?)```/g)].map((m) => m[1]);
      const prose = text.replace(/```[\s\S]*?```/g, "");
      const tokens = [...fenced, ...[...prose.matchAll(/`([^`\n]+)`/g)].map((m) => m[1])].flatMap((t) => t.split(/\s+/));
      const rows = text.split("\n").filter((l) => l.startsWith("| "));
      const handed = rows.filter((l) => /^\| (`[\w/-]+\/`(, )?)+ \|/.test(l) && /[\w/-]+\/CONTEXT\.md/.test(l));
      return { name, rows, handed, refs: new Set(tokens.filter((t) => /^[\w.*/-]+$/.test(t) && /[./]/.test(t))), rowDirs: rows.filter((l) => !handed.includes(l)).map((l) => /^\| `([\w/-]+\/)`/.exec(l)?.[1]).filter(Boolean), scope: [""] };
    };
    const top = parse("AGENTS.md");
    const docs = [top, ...contracts.map((c) => ({ ...parse(c), scope: [`${dirname(c)}/`] }))];
    for (const row of top.handed) {
      const folders = [...row.split(" | ")[0].matchAll(/`([\w/-]+\/)`/g)].map((m) => m[1]);
      const to = new Set([...row.matchAll(/([\w/-]+)\/CONTEXT\.md/g)].map((m) => `${m[1]}/`));
      for (const d of docs) if (to.has(d.scope[0])) d.scope.push(...folders);
    }
    const glob = (pat) => new RegExp("^" + pat.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, "[^/]*") + "$");
    const covers = (f) => docs.some((d) => d.scope.some((s) => f.startsWith(s)) && ([...d.refs].some((r) => r === f || (r.includes("*") && glob(r).test(f))) || d.rowDirs.some((dir) => f.startsWith(dir))));
    const home = (f) => docs.filter((d) => d.name.endsWith("CONTEXT.md") && d.scope.some((s) => f.startsWith(s))).sort((a, b) => b.scope[0].length - a.scope[0].length)[0]?.name || "the table in AGENTS.md, Files at the root";
    const listed = [
      ...readdirSync(root).filter((n) => n !== ".lane.json" && /\.(css|json|md|html)$/.test(n)),
      ...["apps", "apps/docs", "apps/docs/build", "apps/playground", "tooling/build", "tooling/checks", "tooling/release", "evals", "packages/core/src", "packages/core/src/theme", "packages/core/generated", "packages/core/generated/theme", "packages/core/dist", "packages/core/examples", "packages",
        ...PACKAGES.flatMap(({ dir }) => ["", "/lib", "/src", "/schema", "/dist", "/dist/js"].map((x) => `packages/${dir}${x}`))].flatMap((d) => existsSync(join(root, d)) ? readdirSync(join(root, d)).filter((n) => /\.(css|json|md|html|js|mjs|py)$/.test(n)).map((n) => `${d}/${n}`) : []),
    ];
    for (const f of listed) if (!covers(f)) errors.push(`${f}: neither AGENTS.md nor a contract of its folder names it. Fix: add its row to ${home(f)}.`);
    for (const d of docs) for (const r of d.refs) {
      if (!r.includes("/") || /^(https?:|\.\.?\/|@|--)/.test(r) || /[{}]/.test(r) || !/(\.(css|json|md|html|js|mjs|py)|\/)$/.test(r.split(/[#:]/)[0])) continue;
      const path = r.split(/[#:]/)[0];
      const ok = path.includes("*") ? existsSync(join(root, dirname(path))) && readdirSync(join(root, dirname(path))).some((n) => glob(path).test(`${dirname(path)}/${n}`)) : existsSync(join(root, path));
      if (!ok) errors.push(`${d.name}: names ${r}, which doesn't exist. Fix: update the path.`);
    }
    for (const c of contracts) if (!top.rows.some((l) => l.includes(c))) errors.push(`${c}: no route row in AGENTS.md reaches it, so no agent reads it. Fix: add a row to the route table in AGENTS.md that names it and says when to load it.`);
  }

  // nowind-ui (packages/nowind-ui), the easy install: its name, the exact repository URL provenance needs, every path it
  // exports, ships or runs, and none of the A2UI files; its version, folder and ranges are held with every package below.
  {
    const file = "packages/nowind-ui/package.json";
    const pkg = existsSync(join(root, file)) ? JSON.parse(readFileSync(join(root, file), "utf8")) : {};
    if (pkg.name !== "nowind-ui") errors.push(`${file}: name ${pkg.name}, but the npm package is nowind-ui.`);
    if (pkg.repository?.url !== "git+https://github.com/kimgranlund/nowind.git") errors.push(`${file}: repository.url must be git+https://github.com/kimgranlund/nowind.git, or npm's provenance check fails the publish.`);
    const leaves = (v) => typeof v === "string" ? [v] : Object.values(v || {}).flatMap(leaves);
    const targets = [pkg.style, ...Object.values(pkg.bin || {}), ...leaves(pkg.exports), ...(pkg.files || [])].filter((t) => !t.includes("*"));
    for (const t of targets) if (!existsSync(join(root, "packages/nowind-ui", t))) errors.push(`${file}: names ${t}, which doesn't exist in packages/nowind-ui/. Fix: the path, or tooling/build/runtime.mjs, which assembles it.`);
    // The A2UI runtime, catalogs and components manifest ship in @nowind-ui/a2ui, not here.
    const moved = A2UI_FILES.map((n) => `dist/${n}`);
    for (const t of [...leaves(pkg.exports), ...(pkg.files || [])]) if (moved.includes(t.replace(/^\.\//, ""))) errors.push(`${file}: ships ${t}, which moved to @nowind-ui/a2ui (packages/a2ui/). Fix: drop it from nowind-ui's files and exports.`);
    for (const k of Object.keys(pkg.exports || {})) if (/^\.\/(a2ui|catalog)/.test(k)) errors.push(`${file}: exports ${k}, which moved to @nowind-ui/a2ui (packages/a2ui/). Fix: drop it; import from @nowind-ui/a2ui.`);
    for (const m of moved.flatMap((x) => [`packages/nowind-ui/${x}`, `packages/core/${x}`])) if (existsSync(join(root, m))) errors.push(`${m}: still in nowind-ui's dist, which ships it, but it moved to @nowind-ui/a2ui (packages/a2ui/dist). Fix: delete it; node tooling/build/runtime.mjs writes packages/a2ui/dist.`);
  }

  // Every package under packages/ (tooling/build/packages.mjs): its name, the version every package shares (the newest
  // release in the changelog), the exact repository URL provenance needs with its own folder, every range on another
  // of Nowind's packages at that version, every path it exports, ships or runs, and a copy of the root's LICENSE.
  {
    const released = /^## (\d+\.\d+\.\d+) \(/m.exec(readFileSync(join(root, "CHANGELOG.md"), "utf8"))?.[1];
    const url = "git+https://github.com/kimgranlund/nowind.git";
    const ours = new Set([...PACKAGES.map((p) => p.name), "nowind-ui"]);
    const leaves = (v) => typeof v === "string" ? [v] : Object.values(v || {}).flatMap(leaves);
    const license = readFileSync(join(root, "LICENSE"));
    for (const { dir, name } of PACKAGES) {
      const at = `packages/${dir}`, file = `${at}/package.json`;
      if (!existsSync(join(root, at))) continue;
      if (!existsSync(join(root, file))) { errors.push(`${file}: missing. Fix: every folder under packages/ is a package (tooling/build/packages.mjs names it ${name}).`); continue; }
      const p = JSON.parse(readFileSync(join(root, file), "utf8"));
      if (p.name !== name) errors.push(`${file}: name ${p.name}, but tooling/build/packages.mjs names it ${name}.`);
      if (p.version !== released) errors.push(`${file}: version ${p.version}, but the newest release in CHANGELOG.md is ${released}. Fix: every package shares the version; tooling/release/release.mjs sets it.`);
      if (p.repository?.url !== url || p.repository?.directory !== at) errors.push(`${file}: repository must be ${url} with directory ${at}, or npm's provenance check fails the publish.`);
      for (const k of ["dependencies", "peerDependencies"]) for (const [dep, range] of Object.entries(p[k] || {})) if (ours.has(dep) && range !== released) errors.push(`${file}: depends on ${dep} ${range}, but every package is ${released}. Fix: set it to ${released}; tooling/release/release.mjs sets every range with the version.`);
      const targets = [p.style, p.types, ...Object.values(p.bin || {}), ...leaves(p.exports), ...(p.files || [])].filter((t) => t && !t.includes("*"));
      for (const t of targets) if (!existsSync(join(root, at, t))) errors.push(`${file}: names ${t}, which doesn't exist in ${at}/. Fix: the path, or the script that writes it (tooling/build/CONTEXT.md).`);
      if (!existsSync(join(root, at, "LICENSE")) || !readFileSync(join(root, at, "LICENSE")).equals(license)) errors.push(`${at}/LICENSE: isn't a copy of LICENSE. Fix: copy it.`);
      if (dir === "a2ui" && !p.peerDependenciesMeta?.["@nowind-ui/core"]?.optional) errors.push(`${file}: the @nowind-ui/core peer must be optional (peerDependenciesMeta), since the CSS may come from a link.`);
    }
  }

  // The colour roles are worked out on every scope the geometry is, so a palette set on a scoped region reaches them.
  {
    const scopesOf = (file) => {
      const m = /^(:root(?:, *\.[\w-]+)+) *\{/m.exec(readFileSync(join(root, file), "utf8"));
      return m ? m[1].split(",").map((x) => x.trim()).sort().join(", ") : "";
    };
    const geometry = scopesOf("packages/core/src/theme/theme.geometry.css"), roles = scopesOf("packages/core/src/theme/theme.colors.css");
    if (geometry !== roles) errors.push(`packages/core/src/theme/theme.colors.css: the role block is declared on ${roles || ":root alone"}, but the scopes are ${geometry}. Fix: declare it on the same selectors, so a palette set on a scope reaches its roles.`);
  }

  // 4. Generated files match what the scripts write.
  const tmp = mkdtempSync(join(tmpdir(), "nowind-check-"));
  try {
    cpSync(root, tmp, { recursive: true, filter: (p) => !p.includes(`${join(root, ".git")}`) });
    // A script that fails is a finding, not a crash: the remaining checks still report.
    const run = (cmd, args, label) => { try { execFileSync(cmd, args, { cwd: tmp, stdio: ["ignore", "ignore", "pipe"] }); return true; } catch (e) { errors.push(`${label}: fails (${String(e.stderr || e.message).trim().split("\n").filter((l) => /Error/.test(l))[0] || "exit " + e.status}). Fix: the script or the files it reads.`); return false; } };
    let generated = true;
    for (const script of ["alpha.mjs", "utopia.mjs", "shadows.mjs", "motion.mjs", "materials.mjs", "utilities.mjs", "bundle.mjs", "recipes.mjs", "a2ui.mjs", "tokens.mjs"]) generated = run(process.execPath, [join(tmp, "tooling", "build", script)], `tooling/build/${script}`) && generated;
    generated = run("python3", [join(tmp, "apps", "docs", "build", "templates.py"), join(tmp, "apps", "docs", "docs")], "apps/docs/build/templates.py") && generated;
    generated = run(process.execPath, [join(tmp, "tooling", "build", "runtime.mjs")], "tooling/build/runtime.mjs") && generated;
    if (generated)
    for (const f of GENERATED) {
      const a = join(root, f), b = join(tmp, f);
      if (!existsSync(a)) { errors.push(`${f}: missing. Fix: run the scripts in the order tooling/build/CONTEXT.md gives.`); continue; }
      if (!readFileSync(a).equals(readFileSync(b))) errors.push(`${f}: differs from what the scripts write. Fix: edit the script or the theme, then run node tooling/build/alpha.mjs, utopia.mjs, shadows.mjs, utilities.mjs, bundle.mjs, recipes.mjs, tokens.mjs and runtime.mjs.`);
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
  return errors;
}

// The files the checks are made of: a change to any runs every break under --since.
const SELF_TEST_CHECKERS = ["tooling/checks/check.mjs", "apps/docs/build/templates.py", "packages/tools/src/lint.mjs", "tooling/checks/contracts.mjs", "packages/components/lib/schema.mjs", "packages/components/lib/render.mjs", "packages/tools/src/purge.mjs", "packages/tools/src/plugins.mjs"];

// Each break: a name, the file it changes, the change, and a phrase the error it should cause contains.
const BREAKS = [
  ["role class in an example", "apps/docs/components.html", (s) => s.replace(/(md:col-span-9 min-w-0 flex flex-col gap-4">[\s\S]*?class="[^"]*?)\bp-6\b/, "$1p-surface"), "p-surface is a role class"],
  ["control without a border", "apps/docs/components.html", (s) => s.replace(/(<button[^>]*class="[^"]*\bh-8\b[^"]*?)(?<=\s)border(?=[\s"])/, "$1border-0"), "lacks a border width"],
  ["comment in theme CSS", "packages/core/src/theme/theme.colors.css", (s) => s.replace("--neutral-surface:", "/* note */ --neutral-surface:"), "has a comment"],
  ["color-mix()", "packages/core/src/theme/theme.type-roles.css", (s) => s.replace("{", "{\n  --x: color-mix(in oklab, red, blue);"), "uses color-mix()"],
  ["token no manifest names", "packages/core/src/theme/theme.geometry.css", (s) => s.replace(":root", ":root {\n  --undocumented-length: 1px;\n}\n:root"), "which no manifest names"],
  ["built-from slug that no entry has", "apps/docs/build/pattern_docs.py", (s) => s.replace('"components": ["card", "button", "text-field"]', '"components": ["card", "buton", "text-field"]'), "which no entry has"],
  ["entry without a release", "apps/docs/build/block_docs.py", (s) => s.replace('"slug": "hero", "since": "0.20.0",', '"slug": "hero",'), "since is"],
  ["playground session naming a missing context source", "apps/playground/agent-chat/session.json", (s) => s.replace(/("sources": \[\s*)"classes"/, '$1"clases"'), "isn't in the context file"],
  ["playground context source cut at its maxChars", "apps/playground/agent-chat/context.json", (s) => s.replace('"maxChars": 180000', '"maxChars": 90000'), "longer than its maxChars"],
  ["variant on a derived value its function doesn't make", "packages/components/components/trace.json", (s) => s.replace(/("roll\.state": \{[^}]*?)"failed"/, '$1"faild"'), "which roll.state can't be"],
  ["full-size control inside a table's frame", "apps/docs/build/pattern_docs.py", (s) => s.replace('class="inline-flex items-center justify-center h-7 rounded-3.5 state border border-transparent bg-danger-9', 'class="inline-flex items-center justify-center h-8 ps-1 pe-4 gap-1 rounded-sm state border border-transparent bg-danger-9'), "full-size control inside a table"],
  ["card spacing its text and controls at one text step", "apps/docs/build/component_docs.py", (s) => s.replace('shadow-sm max-w-form space-y-4">', 'shadow-sm max-w-form space-y-1">'), "at one text step"],
  ["playground gateway off its schema", "apps/playground/agent-chat/gateway.json", (s) => s.replace('"adapter": "anthropic-messages"', '"adapter": "openai"'), "must be"],
  ["docs example the recipe can't make", "apps/docs/build/component_docs.py", (s) => s.replace('h-8 px-4 rounded-sm state border border-transparent bg-accent-1-9 fg-accent-1-contrast text-base font-medium cursor-pointer"><span>Save changes', 'h-8 px-4 rounded-sm state border border-transparent bg-accent-1-9 fg-accent-1-contrast text-base font-medium cursor-pointer underline"><span>Save changes'), "which the recipe doesn't make"],
  ["pattern tree naming a missing child", "packages/patterns/patterns/sign-in.json", (s) => s.replace('"google",\n        "apple",', '"google",\n        "apples",'), "child apples isn't a component"],
  ["pattern tree using a component its docs entry doesn't name", "packages/patterns/patterns/details-panel.json", (s) => s.replace('"component": "badge"', '"component": "tag"').replace('"tone": "success"', '"face": "tinted"'), "which its docs entry doesn't name"],
  ["manifest naming a missing token inside var()", "packages/core/src/theme/theme.geometry.manifest.json", (s) => s.replace("var(--text-base)", "var(--text-basex)"), "--text-basex, which no CSS file defines"],
  ["widget tree whose root is the wrong size", "packages/patterns/widgets/weather.json", (s) => s.replace('"size": "large",', '"size": "medium",'), "make root a widget with size large"],
  ["card stacking its parts with a gap", "packages/components/components/card.json", (s) => s.replace('"p-6 rounded-md border space-y-4"', '"flex flex-col gap-4 p-6 rounded-md border"'), "card: gap gap-4"],
  ["example style setting a property that isn't data", "apps/docs/build/component_docs.py", (s) => s.replace('<table class="w-full">', '<table class="w-full" style="left: 2px; --w: 1%">'), "style sets left"],
  ["block tree embedding a pattern its docs entry doesn't name", "packages/patterns/blocks/dashboard.json", (s) => s.replace('"pattern": "page-header"', '"pattern": "faq"'), "which its docs entry doesn't name"],
  ["title spaced from its supporting line", "packages/patterns/patterns/settings-section.json", (s) => s.replace('"id": "head",\n      "component": "column",\n      "gap": "3xs",', '"id": "head",\n      "component": "column",\n      "gap": "md",'), "a title and its supporting line are one group"],
  ["section holding content straight", "packages/patterns/blocks/stats-band.json", (s) => s.replace('"component": "container"', '"component": "column"'), "a Section is a band and holds Containers"],
  ["gap between stacked sections", "packages/patterns/blocks/call-to-action.json", (s) => s.replace('"gap": "none"', '"gap": "md"'), "Sections stack with no gap"],
  ["page title at a section title's size", "packages/patterns/patterns/page-header.json", (s) => s.replace('"variant": "page"', '"variant": "title"'), "names the page, over"],
  ["stats one per row on a phone", "packages/patterns/blocks/dashboard.json", (s) => s.replace('"phone": "2",', ''), "Stats one per row fill a phone"],
  ["stat label too long for a phone's half row", "packages/patterns/blocks/dashboard.json", (s) => s.replace('"label": "Invoices"', '"label": "Invoices this quarter"'), "wraps on a phone, where two Stats share a row"],
  ["table cells sorted as plain text", "packages/components/lib/chart-geometry.mjs", (s) => s.replace("if (x !== null && y !== null) return x - y;", ""), "sorts its cells out of order"],
  ["headline stats two to a phone's row", "packages/patterns/blocks/stats-band.json", (s) => s.replace('"phone": "1",', '"phone": "2",'), "which a phone's half row can't hold"],
  ["table primary column without stack", "packages/patterns/patterns/data-table.json", (s) => s.replace('"label": "Customer"\n        }', '"label": "Customer",\n          "primary": true\n        }'), "a primary column only takes effect with stack"],
  ["shell column region that always shows", "packages/patterns/blocks/app-shell.json", (s) => s.replace('"show": "wider",', '"show": "always",'), "squeezes the shell on a phone"],
  ["block tree changing a node its pattern lacks", "packages/patterns/blocks/app-shell.json", (s) => s.replace('"edited": {', '"subtitle": {'), "has no node subtitle"],
  ["contract variant without a class set", "packages/components/components/button.json", (s) => s.replace('"soft": "border-transparent bg-accent-1-3 fg-accent-1-11 hover:fg-accent-1-12",', ""), "has no class set for tone=soft"],
  ["hand-edited A2UI catalog", "packages/catalogs/dist/a2ui.catalog.json", (s) => s.replace('"catalogId": "nowind"', '"catalogId": "nowind-edited"'), "packages/catalogs/dist/a2ui.catalog.json: differs"],
  ["pseudo part drawn by a class the contract doesn't render", "packages/components/components/carousel.json", (s) => s.replace('"utility": "scroll-markers"', '"utility": "scroll-dots"'), "which no part of the contract renders"],
  ["contract off the shared schema", "packages/components/components/button.json", (s) => s.replace('"type": "string",\n      "required": true', '"type": "text",\n      "required": true'), "must be one of string"],
  ["don't its rule doesn't flag", "packages/components/components/button.json", (s) => s.replace('"label": "Publish",\n          "tone": "primary"', '"label": "Publish",\n          "tone": "secondary"'), "doesn't flag it"],
  ["alternative that isn't a component", "packages/components/components/link.json", (s) => s.replace('"use": "breadcrumbs"', '"use": "breadcrumb-trail"'), "isn't a component or pattern"],
  ["contract since that disagrees with its docs entry", "packages/components/components/card.json", (s) => s.replace('"since": "0.6.0"', '"since": "0.5.0"'), "but its docs entry says"],
  ["manifest names an undefined token", "packages/core/src/theme/theme.geometry.manifest.json", (s) => s.replace('"--slot"', '"--slot-missing"'), "names --slot-missing"],
  ["runtime copy out of step", "packages/a2ui/dist/js/a2ui.js", (s) => s.replace('"./render.mjs"', '"../../components/lib/render.mjs"'), "packages/a2ui/dist/js/a2ui.js: differs from what the scripts write"],
  ["A2UI package version out of step with nowind-ui", "packages/a2ui/package.json", (s) => s.replace(/"version": "[^"]+"/, '"version": "0.0.1"'), "packages/a2ui/package.json: version 0.0.1, but the newest release in CHANGELOG.md is"],
  ["an internal range off the shared version", "packages/a2ui/package.json", (s) => s.replace(/"@nowind-ui\/catalogs": "[^"]+"/, '"@nowind-ui/catalogs": "0.0.1"'), "packages/a2ui/package.json: depends on @nowind-ui/catalogs 0.0.1"],
  ["an A2UI styles peer made required", "packages/a2ui/package.json", (s) => s.replace('"optional": true', '"optional": false'), "packages/a2ui/package.json: the @nowind-ui/core peer must be optional"],
  ["A2UI runtime back in nowind-ui's files", "packages/nowind-ui/package.json", (s) => s.replace('"dist/js/",', '"dist/js/",\n    "dist/nowind.catalog.json",'), "packages/nowind-ui/package.json: ships dist/nowind.catalog.json, which moved to @nowind-ui/a2ui"],
  ["lint that drops a rule", "packages/tools/src/lint.mjs", (s) => s.replace("if (solid && !variant && surface[0] !== pal", "if (false && solid && !variant && surface[0] !== pal"), "differs from its expect markers"],
  ["lint drifting from the Python lint", "packages/tools/src/lint.mjs", (s) => s.replace("(use opacity-70, which follows its colour)", "(use opacity-70)"), "differs from templates.py --lint-file"],
  ["purge that keeps an unused class", "packages/tools/src/purge.mjs", (s) => s.replace("if (name && !used(name)) return false;", "if (name && !used(name) && 0) return false;"), "packages/tools/src/purge.mjs --self-test"],
  ["build plugin that forgets keep", "packages/tools/src/plugins.mjs", (s) => s.replace("return { content: options.content || DEFAULT_CONTENT, keep, tokens", "return { content: options.content || DEFAULT_CONTENT, keep: [], tokens"), "packages/tools/src/plugins.mjs --self-test"],
  ["build plugin that misses Nowind's renamed layers", "packages/tools/src/plugins.mjs", (s) => s.replace("|nowind\\.reset\\b)/", ")/"), "packages/tools/src/plugins.mjs --self-test"],
  ["token purge that drops a token another reads", "packages/tools/src/purge.mjs", (s) => s.replace("for (const r of graph.get(n) || []) todo.push(r);", ""), "packages/tools/src/purge.mjs --self-test"],
  ["package version out of step with the changelog", "packages/nowind-ui/package.json", (s) => s.replace(/"version": "[^"]+"/, '"version": "0.0.1"'), "packages/nowind-ui/package.json: version 0.0.1, but the newest release in CHANGELOG.md is"],
  ["link address typed as a plain string", "packages/components/components/link.json", (s) => s.replace('"href": {\n      "type": "url"', '"href": {\n      "type": "string"'), "make href a url"],
  ["roles declared on the root alone", "packages/core/src/theme/theme.colors.css", (s) => s.replace(":root, .scope, .tier-product, .tier-content, .tier-brand {\n  --neutral-surface", ":root {\n  --neutral-surface"), "the role block is declared on"],
  ["hand-edited generated file", "packages/core/generated/nowind.css", (s) => s + "\n.hand-edit { color: red; }\n", "packages/core/generated/nowind.css: differs from what the scripts write"],
  ["file no entry names", "apps/docs/unlisted.html", () => "<!doctype html>\n", "apps/docs/unlisted.html: neither AGENTS.md nor a contract of its folder names it"],
  ["generated file no row names", "packages/core/generated/unlisted.css", () => "@layer nowind;\n", "packages/core/generated/unlisted.css: neither AGENTS.md nor a contract of its folder names it"],
  ["a build script no contract names", "tooling/build/stray.mjs", () => "export {};\n", "tooling/build/stray.mjs: neither AGENTS.md nor a contract of its folder names it"],
  ["a package file no entry names", "packages/tools/src/stray.mjs", () => "export {};\n", "packages/tools/src/stray.mjs: neither AGENTS.md nor a contract of its folder names it"],
  ["file named only by another folder's contract", [["apps/docs/stray.html", () => "<!doctype html>\n"], ["apps/playground/CONTEXT.md", (s) => s + "\n`apps/docs/stray.html` is named here.\n"]], null, "apps/docs/stray.html: neither AGENTS.md nor a contract of its folder names it"],
  ["folder contract naming a missing path", "apps/docs/CONTEXT.md", (s) => s + "\n`apps/docs/build/missing.mjs` is named here.\n", "apps/docs/CONTEXT.md: names apps/docs/build/missing.mjs, which doesn't exist"],
  ["folder contract no route reaches", "packages/components/schema/CONTEXT.md", () => "# packages/components/schema\n", "packages/components/schema/CONTEXT.md: no route row in AGENTS.md reaches it"],
  ["nested entry file", "apps/docs/AGENTS.md", () => "# site\n", "apps/docs/AGENTS.md: a nested entry file"],
  ["small control beside full-size ones", "apps/docs/components.html", (s) => s.replace(/(<button [^>]*aria-label="Settings">.*?<\/button>)/, '$1<button class="size-nested" aria-label="X"><i class="icon p-0.5 ph ph-x"></i></button>'), "sits beside larger controls"],
  ["padding beside an icon cell", "apps/docs/components.html", (s) => s.replace('h-8 ps-0 pe-4 rounded-sm state border border-transparent bg-danger-9', 'h-8 ps-1 pe-4 rounded-sm state border border-transparent bg-danger-9'), "pads the side its icon cell already fills"],
  ["gap beside an icon cell", "apps/docs/components.html", (s) => s.replace('h-8 ps-0 pe-4 rounded-sm state border border-transparent bg-danger-9', 'h-8 ps-0 pe-4 gap-1 rounded-sm state border border-transparent bg-danger-9'), "puts a gap beside its icon cell"],
  ["web font back in the theme", "packages/core/src/theme.css", (s) => '@import url("https://fonts.googleapis.com/css2?family=Inter");\n' + s, "from another host"],
  ["local fonts behind the import", "packages/core/src/fonts.css", (s) => s.replace("&family=IBM+Plex+Mono:wght@400;500", "&family=IBM+Plex+Mono:wght@400;500&family=Roboto"), "but packages/core/src/fonts.css imports"],
  ["local Inter Field off src/fonts.css", "packages/core/generated/fonts.local.css", (s) => s.replace("descent-override: 38.59375%", "descent-override: 40%"), "its Inter Field face isn't"],
  ["Inter Field off Inter's baseline", "packages/core/src/fonts.css", (s) => s.replace("descent-override: 38.59375%", "descent-override: 40%"), "isn't Inter's"],
  ["core names a pack class", "packages/core/generated/nowind.css", (s) => s.replace("@layer nowind.utilities.base {", "@layer nowind.utilities.base {\n  .control-sm { padding: 0; }"), "packages/core/generated/nowind.css: names .control-sm"],
  ["recipe the height defaults miss", "packages/core/generated/defaults.css", (s) => s.replaceAll(', [class~="tab"]', ""), "the recipe tab sets a height"],
  ["role class with no preview", "apps/docs/docs/roles.html", (s) => s.replaceAll(`class="text-display-sm truncate"`, `class="truncate"`), "draws no preview for .text-display-sm"],
  ["pack linked before the core", "apps/docs/docs/roles.html", (s) => s.replace('<link rel="stylesheet" href="../../packages/core/generated/roles.css">\n', "").replace('<link rel="stylesheet" href="../../packages/core/src/fonts.css">', '<link rel="stylesheet" href="../../packages/core/generated/roles.css">\n<link rel="stylesheet" href="../../packages/core/src/fonts.css">'), "links packages/core/generated/roles.css before packages/core/generated/nowind.css"],
  ["relief shown nowhere", "apps/docs/docs/materials.html", (s) => s.replaceAll("relief-etched ", ""), "shows no part with .relief-etched"],
  ["rule outside a sublayer", "packages/core/generated/roles.css", (s) => s + "@layer nowind.utilities {\n  .x-test { color: red; }\n}\n", "packages/core/generated/roles.css: has rules directly in @layer nowind.utilities"],
  ["bare layer outside nowind", "packages/core/generated/shorthands.css", (s) => s + "@layer styles {\n  .x-test { color: red; }\n}\n", "packages/core/generated/shorthands.css: declares a bare @layer styles"],
  ["layer order not nested", "packages/core/dist/nowind.roles.min.css", (s) => s.replace("nowind.utilities.base,", "nowind.base,"), "packages/core/dist/nowind.roles.min.css: doesn't open with Nowind's nested layer order"],
  ["ladder height the reset doesn't trim", "packages/core/generated/reset.css", (s) => s.replaceAll(".h-9, ", ""), "a control sized h-9 doesn't trim its label"],
  ["shorthand in an example", "apps/docs/components.html", (s) => s.replace("h-7 rounded-3.5 state", "control-sm rounded-3.5 state"), "class control-sm is in the shorthands pack"],
  ["ladder corner off its height", "apps/docs/components.html", (s) => s.replace("h-7 rounded-3.5 state", "h-7 rounded-sm state"), "control sm: corner rounded-sm"],
  ["control link with the browser's underline", "apps/docs/components.html", (s) => s.replace(/(<a href="#" class="[^"]*?size-8[^"]*?) no-underline([^"]*" aria-label="Previous")/, "$1$2"), "keeps the browser's underline"],
  ["role class in the chrome", "apps/docs/shared/site.js", (s) => s.replace('"w-full max-w-text h-96', '"w-full max-w-measure h-96'), "role class max-w-measure in the site's chrome"],
  ["control with no border width", "apps/docs/components.html", (s) => s.replace("h-7 rounded-3.5 state border border-transparent", "h-7 rounded-3.5 state"), "no border width"],
  ["badge off the geometry contract", "apps/docs/components.html", (s) => s.replace(/(class="inline-flex items-center w-fit h-6 )px-2( rounded-full border)/, "$1px-4$2"), "badge: padding px-4"],
  ["card off the geometry contract", "apps/docs/components.html", (s) => s.replace('<div class="p-6 rounded-md bg-neutral-0 border border-neutral-2', '<div class="p-6 rounded-sm bg-neutral-0 border border-neutral-2'), "card: corner rounded-sm"],
  ["class that doesn't exist", "apps/docs/components.html", (s) => s.replace("pressed:bg-accent-1-9", "pressed:bg-neutral-13"), "class pressed:bg-neutral-13 is not in the bundle"],
  ["state variant without its attribute", "apps/docs/components.html", (s) => s.replace('<button aria-pressed="false" class="inline-flex items-center h-full px-3.5', '<button class="inline-flex items-center h-full px-3.5'), "pressed: variants without aria-pressed"],
  ["palette step off its job", "apps/docs/components.html", (s) => s.replace('<span class="text-sm fg-neutral-11">6 min read</span>', '<span class="text-sm fg-neutral-5">6 min read</span>'), "fg-neutral-5"],
  ["text on a solid off its contrast token", "apps/docs/components.html", (s) => s.replace("bg-accent-1-9 fg-accent-1-contrast", "bg-accent-1-9 fg-neutral-12"), "on-solid: fg-neutral-12"],
  ["table header off the size contract", "apps/docs/components.html", (s) => s.replace('<th class="text-start py-2 px-4 text-sm font-medium', '<th class="text-start py-2 px-4 font-medium'), "header text is text-base"],
  ["text off the size contract", "apps/docs/components.html", (s) => s.replace('<li class="flex items-center gap-3 text-base">', '<li class="flex items-center gap-3 text-sm">'), "body text is text-sm"],
  ["field box sized by padding", "apps/docs/components.html", (s) => s.replace(/<div class="flex items-center gap-1 h-8 ps-0 pe-[14] rounded-sm border[^"]*">(\s*<i class="icon ph ph-magnifying-glass)/, '<div class="flex items-center py-3 ps-3 pe-4 gap-1 rounded-sm border bg-neutral-1">$1'), "a field box is sized by padding"],
  ["two classes set one property", "apps/docs/components.html", (s) => s.replace(/(md:col-span-9 min-w-0 flex flex-col gap-4">[\s\S]*?<button class="[^"]*?)\brounded-sm\b/, "$1rounded-sm rounded-full"), "both set border-radius"],
  ["oval round marker", "apps/docs/components.html", (s) => s.replace(/size-6 p-0 shrink-0 rounded-full border-2/, "p-1 shrink-0 rounded-full border-2"), "so it is an oval"],
  ["control gap from the space scale", "apps/docs/components.html", (s) => s.replace(/(md:col-span-9 min-w-0 flex flex-col gap-4">[\s\S]*?class="[^"]*?h-8 px-4 )/, "$1gap-xs "), "control: gap gap-xs"],
  ["control sized by padding", "apps/docs/components.html", (s) => s.replace(/(md:col-span-9 min-w-0 flex flex-col gap-4">[\s\S]*?<button class="[^"]*?)\bh-8 px-4\b/, "$1py-3 px-4"), "<button> is sized by padding"],
  ["text padding at an icon edge", "apps/docs/build/component_docs.py", (s) => s.replace("py-3 ps-3 pe-4 rounded-md bg-accent-1-9", "py-3 px-4 rounded-md bg-accent-1-9"), "pads its icon edge like a text edge"],
  ["page CSS reusing a Nowind class", "apps/docs/specimen.html", (s) => s.replace(".spec-grid {", ".grid {"), "redefines .grid"],
  ["text trigger off the geometry contract", "apps/docs/build/component_docs.py", (s) => s.replace('<button class="inline-flex items-center gap-0.5 h-8 px-0 rounded-xs border-0 bg-transparent', '<button class="inline-flex items-center gap-4 h-8 px-0 rounded-xs border-0 bg-transparent'), "text trigger: gap gap-4"],
  ["site text trigger without its corner", "apps/docs/specimen.html", (s) => s.replace("h-8 px-0 rounded-xs border-0", "h-8 px-0 rounded-sm border-0"), "lacks rounded-xs"],
  ["class that doesn't exist in a role demo", "apps/docs/components.html", (s) => s.replace('relief-ground bg-neutral-1 border border-neutral-2 space-y-4">', 'relief-ground bg-neutral-1 border border-neutral-2 space-y-nope">'), "class space-y-nope is not in the bundle"],
  ["frame border step on a control", "apps/docs/components.html", (s) => s.replace("border border-transparent hover:border-accent-1-7 focus-within:border-accent-1-8", "border border-neutral-2 hover:border-accent-1-7 focus-within:border-accent-1-8"), "border border-neutral-2 (borders take"],
  ["quiet text inside a chosen row", "apps/docs/components.html", (s) => s.replace('<i class="icon ph ph-file-plus size-8 p-1.5 -ms-px -me-1"></i><span class="grow">New document', '<i class="icon ph ph-file-plus size-8 p-1.5 -ms-px -me-1"></i><span class="grow fg-neutral-11">New document'), "inside an element that turns solid when chosen"],
  ["icon row with no alignment", "apps/docs/build/component_docs.py", (s) => s.replace('<aside class="flex items-first-line gap-1', '<aside class="flex gap-1'), "an icon leads a row of text with no alignment"],
  ["scroll-state variant with no container", "apps/docs/build/component_docs.py", (s) => s.replace('<aside class="flex items-first-line gap-1', '<aside class="flex items-first-line gap-1 stuck:shadow-sm'), "has no scroll-state container above it"],
  ["first-line row at another size", "apps/docs/build/component_docs.py", (s) => s.replace("border-s-4 text-lg border-info-7", "border-s-4 text-base border-info-7"), "items-first-line row text is text-base"],
  ["hover that keeps the text colour", "apps/docs/components.html", (s) => s.replace("fg-danger-11 hover:fg-danger-12", "fg-danger-11"), "keeps its text colour"],
  ["public token removed without a deprecation", "packages/core/src/theme/theme.geometry.css", (s) => s.replace(/\n\s*--max-w-form:[^;]*;/, ""), "public token --max-w-form disappeared from the interface without a deprecation entry"],
  ["input dropped from its manifest's marks", "packages/core/src/theme/theme.geometry.manifest.json", (s) => s.replace('"--F",\n', ""), "input --F disappeared from the interface"],
  ["deprecated token removed before its release", [["packages/core/src/theme/theme.geometry.css", (s) => s.replace(/\n\s*--max-w-form:[^;]*;/, "")], ["packages/core/src/theme/tokens.lock.json", (s) => s.replace('"deprecated": []', '"deprecated": [{ "token": "--max-w-form", "since": "0.46.0", "use": "--max-w-text", "removeIn": "999.0.0" }]')]], null, "--max-w-form is deprecated until 999.0.0, but the theme no longer declares it"],
  ["control: deprecated token removed in its release", [["packages/core/src/theme/theme.geometry.css", (s) => s.replace(/\n\s*--max-w-form:[^;]*;/, "")], ["packages/core/src/theme/tokens.lock.json", (s) => s.replace('"deprecated": []', '"deprecated": [{ "token": "--max-w-form", "since": "0.1.0", "use": "--max-w-text", "removeIn": "0.1.0" }]')],
    ...["packages/core/generated/nowind.tokens.json", "packages/core/dist/nowind.tokens.json"].map((f) => [f, (s) => { const j = JSON.parse(s); delete j["max-w"].form; return JSON.stringify(j, null, 2) + "\n"; }])], null, "!--max-w-form"],
  ["DTCG token left unresolved", "packages/core/generated/nowind.tokens.json", (s) => { const j = JSON.parse(s); j.spacing.$value = "calc(0.25 * var(--F))"; return JSON.stringify(j, null, 2) + "\n"; }, "--spacing's value isn't resolved"],
  ["DTCG tokens missing a lock token", "packages/core/generated/nowind.tokens.json", (s) => { const j = JSON.parse(s); delete j.spacing; return JSON.stringify(j, null, 2) + "\n"; }, "lacks --spacing, which packages/core/src/theme/tokens.lock.json has"],
  ["brand example setting an internal token", "packages/core/examples/brand.css", (s) => s.replace("--radius-units: 3;", "--radius-units: 3;\n  --q-slope: 2;"), "sets --q-slope, which is not an input"],
  ["Tailwind omission the bundle defines", "packages/core/generated/nowind.manifest.json", (s) => s.replace('"match": "^size-full$"', '"match": "^size-8$"'), "but the bundle defines size-8"],
  ["CDN link to a file the package doesn't ship", "README.md", (s) => s.replace(/(nowind-ui@[^/]+)\/dist\/nowind\.min\.css/, "$1/dist/nowind.bundle.css"), "links dist/nowind.bundle.css on the CDN"],
  ["hover tint in place of state", "apps/docs/components.html", (s) => s.replace(/(md:col-span-9 min-w-0 flex flex-col gap-4">[\s\S]*?class="[^"]*?)\bstate\b/, "$1hover:bg-neutral-4"), "tints its fill with hover:/active: bg variants"],
];

// One break in a copy of the repository: whether check() caught it, and the line that says so.
function runBreak([name, file, mutate, expect]) {
  const tmp = mkdtempSync(join(tmpdir(), "nowind-selftest-"));
  try {
    cpSync(repo, tmp, { recursive: true, filter: (p) => !p.includes(`${join(repo, ".git")}`) });
    // A break may change several files: file is then a list of [file, change] pairs.
    for (const [f, change] of Array.isArray(file) ? file : [[file, mutate]]) {
      const target = join(tmp, f);
      const before = existsSync(target) ? readFileSync(target, "utf8") : "";
      const after = change(before);
      if (after === before) return { ok: false, line: `FAIL  self-test "${name}": the mutation of ${f} did not apply` };
      writeFileSync(target, after);
    }
    const errors = check(tmp);
    if (!expect) return { ok: false, line: `FAIL  self-test "${name}": it names no expected error, so any error would pass it` };
    // A control (expect starting with !) is a change the checks must accept: no error may contain the phrase.
    if (expect.startsWith("!")) {
      const hit = errors.find((e) => e.includes(expect.slice(1)));
      return hit ? { ok: false, line: `FAIL  self-test control "${name}" was flagged: ${hit}` } : { ok: true, line: `PASS  self-test control "${name}" is accepted` };
    }
    const hit = errors.find((e) => e.includes(expect));
    return hit ? { ok: true, line: `PASS  self-test "${name}" is caught: ${hit}` } : { ok: false, line: `FAIL  self-test "${name}" was not caught by "${expect}"${errors.length ? `, only: ${errors[0].slice(0, 160)}` : ""}` };
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

const single = process.argv.indexOf("--self-test-break");
if (process.argv.includes("--lock-tokens")) {
  const errors = lockTokens(repo);
  for (const e of errors) console.log(e);
  if (!errors.length) { const l = JSON.parse(readFileSync(join(repo, LOCK), "utf8")); console.log(`${LOCK}: ${l.inputs.length} inputs, ${l.public.length} public, ${l.deprecated.length} deprecated`); }
  process.exitCode = errors.length ? 1 : 0;
} else if (process.argv.includes("--font-link")) {
  // Online: compare Inter Field's pinned file with the one Google's stylesheet serves today.
  const themeCss = readFileSync(join(repo, "packages/core/src/fonts.css"), "utf8");
  const url = (themeCss.match(/@import url\("(https:\/\/fonts\.googleapis\.com[^"]+)"\)/) || [])[1];
  const res = await fetch(url, { headers: { "user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36" } });
  const errors = res.ok ? fieldFaceLinkErrors(themeCss, await res.text()) : [`packages/core/src/fonts.css: Google's font stylesheet answered ${res.status}. Fix: check the import URL, or the network.`];
  for (const e of errors) console.log(e);
  console.log(`font link: ${errors.length ? "stale" : "Inter Field pins the file Google serves"}`);
  process.exitCode = errors.length ? 1 : 0;
} else if (single > -1) {
  // A worker the self-test starts: one break, by its index.
  const r = runBreak(BREAKS[Number(process.argv[single + 1])]);
  console.log(r.line);
  process.exitCode = r.ok ? 0 : 1;
} else if (process.argv.includes("--self-test")) {
  // The pass is keyed on every file the checks can read (all but git's, the review's output and local settings) and
  // every file a break changes. A key that passed before on this machine is skipped, unless --force.
  const skip = new Set([".git", "node_modules", "review", ".claude", ".env", ".DS_Store"]);
  const keyed = [...readdirSync(repo).filter((n) => !skip.has(n)).flatMap((n) => (statSync(join(repo, n)).isDirectory() ? walk(join(repo, n)) : [join(repo, n)])).filter((p) => !p.endsWith(".DS_Store")), ...BREAKS.flatMap((b) => (Array.isArray(b[1]) ? b[1].map((e) => e[0]) : [b[1]]).map((f) => join(repo, f)))];
  const hash = createHash("sha256");
  for (const f of [...new Set(keyed)].sort()) hash.update(`${relative(repo, f)}\0`).update(existsSync(f) ? readFileSync(f) : "").update("\0");
  const stamp = join(tmpdir(), `nowind-selftest-${hash.digest("hex").slice(0, 20)}.ok`);
  if (!process.argv.includes("--force") && existsSync(stamp)) {
    console.log("self-test: skipped, nothing it depends on changed since it last passed (--force runs it)");
  } else {
    // --since <ref>: a lane's gate. Every break when a file the checks are made of changed since ref, else only the
    // breaks whose target changed, else none. release.mjs runs it with --force and no --since.
    const sinceAt = process.argv.indexOf("--since");
    let picked = BREAKS.map((_, i) => i);
    if (sinceAt > -1) {
      const ref = process.argv[sinceAt + 1];
      const git = (...a) => execFileSync("git", a, { cwd: repo, encoding: "utf8" }).split("\n").filter(Boolean);
      const changed = new Set([...git("diff", "--name-only", ref), ...git("ls-files", "--others", "--exclude-standard")]);
      const checkers = [...changed].filter((f) => SELF_TEST_CHECKERS.includes(f));
      const targets = (b) => (Array.isArray(b[1]) ? b[1].map((e) => e[0]) : [b[1]]);
      if (!checkers.length) picked = picked.filter((i) => targets(BREAKS[i]).some((f) => changed.has(f)));
      console.log(checkers.length ? `self-test: ${checkers.join(", ")} changed since ${ref}, so every break runs` : `self-test: ${picked.length} of ${BREAKS.length} breaks target a file changed since ${ref}`);
    }
    if (!picked.length) { console.log("self-test: nothing a break tests changed, so none ran"); process.exit(0); }
    // Each break runs in its own process, several at once.
    const width = Math.max(1, Math.min(8, availableParallelism() - 2));
    // A repository with errors of its own would pass a break whose phrase one of them holds.
    const own = check(repo);
    if (own.length) { console.log(`FAIL  self-test: the repository has ${own.length} error(s) before any break: ${own[0]}`); process.exit(1); }
    const results = [];
    let next = 0;
    const worker = async () => {
      while (next < picked.length) {
        const i = picked[next++];
        results[i] = await new Promise((done) => execFile(process.execPath, [fileURLToPath(import.meta.url), "--self-test-break", String(i)], { maxBuffer: 1 << 26 }, (err, stdout, stderr) =>
          done({ ok: !err, line: stdout.trim() || `FAIL  self-test "${BREAKS[i][0]}": ${String(stderr || err?.message).trim().split("\n")[0]}` })));
      }
    };
    await Promise.all(Array.from({ length: width }, worker));
    for (const r of results.filter(Boolean)) console.log(r.line);
    const ok = results.filter(Boolean).every((r) => r.ok);
    if (ok && picked.length === BREAKS.length) writeFileSync(stamp, "");
    console.log(ok ? "self-test: every break was caught" : "self-test: a break was missed");
    process.exitCode = ok ? 0 : 1;
  }
} else {
  const errors = check(repo);
  for (const e of errors) console.log(`ERROR ${e}`);
  console.log(`check: ${errors.length} error(s)`);
  process.exitCode = errors.length ? 1 : 0;
}
