#!/usr/bin/env node
// The stable names (README.md, Stability): every class of nowind-ui, @nowind-ui/core and @nowind-ui/tools with the
// variants it takes and the file that ships it, the attributes markup writes, and every export, shipped file and command
// of the three. The lock is append-only: a name leaves it only through a deprecation entry, and ships until the major
// release the entry names. Its removal lands before that release is cut, so the lock's next names the major being
// prepared: removals for it pass, and tooling/release/release.mjs cuts nothing else until it clears next.
// tooling/checks/repo.mjs checks it; tokens have their own lock, packages/core/src/theme/tokens.lock.json. Usage:
//   node tooling/checks/check.mjs --lock-names   add every new name (never removes one); after npm run build
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { allFiles } from "../build/build.mjs";

export const NAMES = "packages/core/src/names.lock.json";
// The stable packages. The others (a2ui, catalogs, components, patterns) are experimental, so nothing here holds them.
const STABLE = { "nowind-ui": "packages/nowind-ui", "@nowind-ui/core": "packages/core", "@nowind-ui/tools": "packages/tools" };
// Classes the theme and the defaults define, which the class manifest doesn't list.
const THEME_CLASSES = ["light", "dark", "scope", "prose"];
// The attributes the README tells markup to write, which the core stylesheet reads.
const ATTRIBUTES = ["data-color-mode", "data-prose", "data-tone"];
const FILES = { core: "packages/core/dist/nowind.min.css", roles: "packages/core/dist/nowind.roles.min.css", recipes: "packages/core/dist/nowind.recipes.min.css" };
const DESCRIPTION = "The released names of the stable packages, append-only. classes: by the file that ships them (core is nowind.min.css), each class with the variants it takes; attributes: those markup writes; packages: each package's exports, the files it ships in dist (the fonts aside) and its commands. node tooling/checks/check.mjs --lock-names adds what the build ships and never removes a name. A name here leaves only with an entry in deprecated: {kind, name, since, use, removeIn}, where kind is class (name may carry a variant, hover:bg-x), attribute, export, file or command (name starts with its package: nowind-ui ./all.css) and removeIn is a major release, and it ships until then. next is the major release being prepared, or null: set it to land the removals that release makes, and tooling/release/release.mjs clears it when it cuts that release. tooling/checks/repo.mjs fails a name that disappears without one.";

const json = (root, p) => JSON.parse(readFileSync(join(root, p), "utf8"));
const unesc = (t) => t.replace(/\\([0-9a-fA-F]{1,6}) ?/g, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/\\(.)/g, "$1");
const semver = (v) => String(v).split(".").map(Number).reduce((a, n) => a * 1000 + (n || 0), 0);
const isMajor = (v) => /^[1-9]\d*\.0\.0$/.test(String(v));

// What both locks hold a deprecation entry to. what names it (class h-7), since, use and removeIn are the entry's, ships
// says whether the build still has it (given whether its removal is due: a token may stay declared as an internal one),
// and release is { version, next } (releaseState).
export function deprecationErrors(file, what, { since, use, removeIn }, ships, { version, next }) {
  if (!since || !use || !removeIn) return [`${file}: the deprecation of ${what} lacks since, use or removeIn. Fix: give all three.`];
  if (!/^\d+\.\d+\.\d+$/.test(since)) return [`${file}: ${what} is deprecated in ${since}, which is not a release. Fix: since is the release that first ships the entry, X.Y.Z.`];
  if (!isMajor(removeIn)) return [`${file}: ${what} is to be removed in ${removeIn}, which is not a major release. Fix: a stable name stays until the next major (README.md, Stability).`];
  if (semver(removeIn) <= semver(since)) return [`${file}: ${what} is deprecated in ${since} and removed in ${removeIn}, so no release warns of it. Fix: remove it in a later major.`];
  const due = semver(version) >= semver(removeIn);
  const there = ships(due);
  if (there && due) return [`${file}: ${what} was to be removed in ${removeIn}, and ${version} still ships it, so it stays until the next major. Fix: set its removeIn to that release.`];
  if (!there && !due && next !== removeIn) return [`${file}: ${what} is deprecated until ${removeIn}, but ${version} no longer ships it. Fix: keep it until ${removeIn}; to land what ${removeIn} removes, set next to it in ${NAMES}, and no other release can be cut.`];
  return [];
}
// The released version, and the major being prepared (the lock's next).
export function releaseState(root) {
  return { version: json(root, "packages/core/package.json").version, next: existsSync(join(root, NAMES)) ? json(root, NAMES).next ?? null : null };
}

// Every name the build ships now, in the lock's shape. A class comes from its manifest, since a selector may name one no
// rule sets (a list of heights); its variants come from the stylesheet.
export function shipped(root) {
  const classes = { core: {}, roles: {}, recipes: {} };
  for (const c of json(root, "packages/core/generated/classes.manifest.json").classes) (classes[c.pack] ||= {})[c.class] = new Set();
  for (const c of json(root, "packages/core/generated/nowind.recipes.manifest.json").classes) classes.recipes[c.class] = new Set();
  for (const [pack, file] of Object.entries(FILES)) {
    const css = readFileSync(join(root, file), "utf8");
    for (const m of css.matchAll(/([^{};]+)\{/g)) {
      // An at-rule names no class, but @scope does (.prose).
      if (/^\s*@(?!scope)/.test(m[1])) continue;
      for (const [, raw] of m[1].matchAll(/\.((?:\\[0-9a-fA-F]{1,6} ?|\\.|[\w-])+)/g)) {
        const name = unesc(raw), i = name.lastIndexOf(":");
        if (i < 0) { if (pack === "core" && THEME_CLASSES.includes(name)) classes.core[name] ||= new Set(); continue; }
        classes[pack][name.slice(i + 1)]?.add(name.slice(0, i));
      }
    }
  }
  const packages = {};
  for (const [name, dir] of Object.entries(STABLE)) {
    const pkg = json(root, `${dir}/package.json`);
    const globs = (pkg.files || []).filter((f) => f.startsWith("dist/") && f !== "dist/fonts/").map((f) => new RegExp(`^${f.replace(/[.]/g, "\\.").replace(/\*/g, "[^/]*")}${f.endsWith("/") ? "" : "$"}`));
    const files = allFiles(root).filter((f) => f.startsWith(`${dir}/dist/`)).map((f) => f.slice(dir.length + 1)).filter((f) => globs.some((g) => g.test(f)));
    packages[name] = { exports: Object.keys(pkg.exports || {}).sort(), files: files.sort(), commands: Object.keys(pkg.bin || {}).sort() };
  }
  const core = readFileSync(join(root, FILES.core), "utf8");
  return { classes, attributes: ATTRIBUTES.filter((a) => new RegExp(`\\[${a}[\\]=~^$*|]`).test(core)), packages };
}

// The lock against what ships, as error lines.
export function nameErrors(root) {
  const FIX = "node tooling/checks/check.mjs --lock-names";
  if (!existsSync(join(root, NAMES))) return [`${NAMES}: missing. Fix: ${FIX}.`];
  const errors = [], lock = json(root, NAMES), now = shipped(root), release = releaseState(root);
  const held = new Set(), ships = new Set(), fresh = [];
  if (release.next !== null && !(isMajor(release.next) && semver(release.next) > semver(release.version))) errors.push(`${NAMES}: next is ${release.next}, which is not a major release after ${release.version}. Fix: name the major being prepared, or null.`);
  const id = (kind, name) => `${kind} ${name}`;
  const gone = new Map((lock.deprecated || []).map((d) => [id(d.kind, d.name), d]));
  const missing = (kind, name, what = `${kind} ${name}`) => errors.push(`${NAMES}: ${what} disappeared without a deprecation entry. Fix: keep it, or add {kind, name, since, use, removeIn} to deprecated in ${NAMES} and ship it until the major release removeIn names.`);
  for (const pack of Object.keys(FILES)) for (const [c, vs] of Object.entries(lock.classes[pack] || {})) {
    held.add(id("class", c));
    // The core is on every page, so a class may move into it from a pack, and not out of it.
    const home = now.classes[pack][c] || now.classes.core[c];
    if (home) ships.add(id("class", c));
    else if (!gone.has(id("class", c))) { missing("class", c, `class ${c} (${pack})`); continue; }
    for (const v of vs.split(" ").filter(Boolean)) {
      held.add(id("class", `${v}:${c}`));
      if (home?.has(v)) ships.add(id("class", `${v}:${c}`));
      // A class takes its variants with it; while it ships, deprecated or not, each of them does.
      else if (home && !gone.has(id("class", `${v}:${c}`))) missing("class", `${v}:${c}`);
    }
  }
  for (const [pack, cs] of Object.entries(now.classes)) for (const [c, vs] of Object.entries(cs)) {
    const had = lock.classes[pack]?.[c];
    if (had === undefined) fresh.push(`class ${c} (${pack})`);
    else for (const v of vs) if (!had.split(" ").includes(v)) fresh.push(`class ${v}:${c}`);
  }
  for (const a of lock.attributes || []) {
    held.add(id("attribute", a));
    if (now.attributes.includes(a)) ships.add(id("attribute", a));
    else if (!gone.has(id("attribute", a))) missing("attribute", a);
  }
  for (const a of now.attributes) if (!lock.attributes?.includes(a)) fresh.push(`attribute ${a}`);
  for (const [kind, key] of [["export", "exports"], ["file", "files"], ["command", "commands"]]) for (const p of Object.keys(STABLE)) {
    const had = lock.packages[p]?.[key] || [], has = now.packages[p][key];
    for (const n of had) {
      held.add(id(kind, `${p} ${n}`));
      if (has.includes(n)) ships.add(id(kind, `${p} ${n}`));
      else if (!gone.has(id(kind, `${p} ${n}`))) missing(kind, `${p} ${n}`);
    }
    for (const n of has) if (!had.includes(n)) fresh.push(`${kind} ${p} ${n}`);
  }
  for (const d of lock.deprecated || []) {
    const k = id(d.kind, d.name);
    if (!held.has(k)) errors.push(`${NAMES}: deprecates ${k}, which the lock never held. Fix: drop the entry.`);
    else errors.push(...deprecationErrors(NAMES, k, d, () => ships.has(k), release));
  }
  if (fresh.length) errors.push(`${NAMES}: doesn't hold ${fresh.slice(0, 5).join(", ")}${fresh.length > 5 ? ` and ${fresh.length - 5} more` : ""}. Fix: ${FIX}, which adds every new name and never removes one. A name in the lock stays until a major release, so check each first.`);
  return errors;
}

// Adds every name the build ships to the lock; never removes one.
export function lockNames(root) {
  const path = join(root, NAMES), now = shipped(root);
  const lock = existsSync(path) ? json(root, NAMES) : {};
  const sorted = (o) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
  const classes = {}, packages = {};
  for (const pack of Object.keys(FILES)) {
    const all = { ...lock.classes?.[pack] };
    for (const [c, vs] of Object.entries(now.classes[pack])) all[c] = [...new Set([...(all[c] || "").split(" ").filter(Boolean), ...vs])].join(" ");
    classes[pack] = sorted(all);
  }
  for (const p of Object.keys(STABLE)) packages[p] = Object.fromEntries(Object.entries(now.packages[p]).map(([k, has]) => [k, [...new Set([...(lock.packages?.[p]?.[k] || []), ...has])].sort()]));
  writeFileSync(path, JSON.stringify({ description: DESCRIPTION, next: lock.next ?? null, classes, attributes: [...new Set([...(lock.attributes || []), ...now.attributes])].sort(), packages, deprecated: lock.deprecated || [] }, null, 2) + "\n");
  const n = Object.values(classes).reduce((a, c) => a + Object.keys(c).length, 0);
  return `${NAMES}: ${n} classes, ${Object.values(packages).reduce((a, p) => a + p.exports.length, 0)} exports, ${(lock.deprecated || []).length} deprecated`;
}
