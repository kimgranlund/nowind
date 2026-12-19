#!/usr/bin/env node
// The stable names (README.md, Stability): every class of nowind-ui, @nowind-ui/core and @nowind-ui/tools with the
// variants it takes and the file that ships it, and every export, shipped file and command of the three. The lock is
// append-only: a name leaves it only through a deprecation entry, and ships until the major release the entry names.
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
const FILES = { core: "packages/core/dist/nowind.min.css", roles: "packages/core/dist/nowind.roles.min.css", recipes: "packages/core/dist/nowind.recipes.min.css" };
const DESCRIPTION = "The released names of the stable packages, append-only. classes: by the file that ships them (core is nowind.min.css), each class with the variants it takes; packages: each package's exports, the files it ships in dist (the fonts aside) and its commands. node tooling/checks/check.mjs --lock-names adds what the build ships and never removes a name. A name here leaves only with an entry in deprecated: {kind, name, since, use, removeIn}, where kind is class (name may carry a variant, hover:bg-x), export, file or command (name starts with its package: nowind-ui ./all.css) and removeIn is a major release, and it ships until then. tooling/checks/repo.mjs fails a name that disappears without one.";

const json = (root, p) => JSON.parse(readFileSync(join(root, p), "utf8"));
const unesc = (t) => t.replace(/\\([0-9a-fA-F]{1,6}) ?/g, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/\\(.)/g, "$1");
const semver = (v) => String(v).split(".").map(Number).reduce((a, n) => a * 1000 + (n || 0), 0);
const isMajor = (v) => /^[1-9]\d*\.0\.0$/.test(String(v));

// Every name the build ships now, in the lock's shape. A class comes from its manifest, since a selector may name one no
// rule sets (a list of heights); its variants come from the stylesheet.
export function shipped(root) {
  const classes = { core: {}, roles: {}, recipes: {} };
  for (const c of json(root, "packages/core/generated/classes.manifest.json").classes) classes[c.pack][c.class] = new Set();
  for (const c of json(root, "packages/core/generated/nowind.recipes.manifest.json").classes) classes.recipes[c.class] = new Set();
  for (const [pack, file] of Object.entries(FILES)) {
    const css = readFileSync(join(root, file), "utf8");
    for (const m of css.matchAll(/([^{};]+)\{/g)) {
      if (m[1].trim().startsWith("@")) continue;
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
  return { classes, packages };
}

// The lock against what ships, as error lines.
export function nameErrors(root) {
  const FIX = "node tooling/checks/check.mjs --lock-names";
  if (!existsSync(join(root, NAMES))) return [`${NAMES}: missing. Fix: ${FIX}.`];
  const errors = [], lock = json(root, NAMES), now = shipped(root), version = json(root, "packages/core/package.json").version;
  const held = new Set(), ships = new Set(), fresh = [];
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
      else if (!gone.has(id("class", `${v}:${c}`)) && !gone.has(id("class", c))) missing("class", `${v}:${c}`);
    }
  }
  for (const [pack, cs] of Object.entries(now.classes)) for (const [c, vs] of Object.entries(cs)) {
    const had = lock.classes[pack]?.[c];
    if (had === undefined) fresh.push(`class ${c} (${pack})`);
    else for (const v of vs) if (!had.split(" ").includes(v)) fresh.push(`class ${v}:${c}`);
  }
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
    if (!d.since || !d.use || !d.removeIn) errors.push(`${NAMES}: the deprecation of ${k} lacks since, use or removeIn. Fix: give all three.`);
    else if (!isMajor(d.removeIn)) errors.push(`${NAMES}: ${k} is to be removed in ${d.removeIn}, which is not a major release. Fix: a stable name stays until the next major (2.0.0).`);
    else if (semver(d.removeIn) <= semver(d.since)) errors.push(`${NAMES}: ${k} is deprecated in ${d.since} and removed in ${d.removeIn}, so no release warns of it. Fix: remove it in a later major.`);
    if (!held.has(k)) errors.push(`${NAMES}: deprecates ${k}, which the lock never held. Fix: drop the entry.`);
    else if (d.removeIn && semver(version) < semver(d.removeIn) && !ships.has(k)) errors.push(`${NAMES}: ${k} is deprecated until ${d.removeIn}, but ${version} no longer ships it. Fix: keep it until ${d.removeIn}.`);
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
  writeFileSync(path, JSON.stringify({ description: DESCRIPTION, classes, packages, deprecated: lock.deprecated || [] }, null, 2) + "\n");
  const n = Object.values(classes).reduce((a, c) => a + Object.keys(c).length, 0);
  return `${NAMES}: ${n} classes, ${Object.values(packages).reduce((a, p) => a + p.exports.length, 0)} exports, ${(lock.deprecated || []).length} deprecated`;
}
