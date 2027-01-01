#!/usr/bin/env node
// The nowind command: nowind lint and nowind purge run the lint and the purge beside this file, as nowind-lint and
// nowind-purge do, so their output and exit codes are the same by construction; nowind find looks a name up (find.mjs).
import { readFileSync, existsSync, realpathSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";
import { find } from "./find.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const USAGE = `usage: nowind <command>

  nowind lint <files or folders…>            check the classes in HTML, JSX and TSX
  nowind lint --page <page.html …>           check whole pages: sizes, geometry, behaviour
  nowind purge <css> <files or folders…>     cut the stylesheet to the classes your files use
  nowind find <name…> [--json]               what a class, recipe or token is, or the names that hold a text

nowind lint and nowind purge take every option of nowind-lint and nowind-purge.
Exit codes: 0 fine; 1 findings, or for find a name you can't write as it is; 2 bad usage, nothing to read or Nowind's data not found or unreadable.`;

// A data file: beside this copy (nowind-ui's dist), in the repository (packages/core), or in an installed @nowind-ui/core.
function data(path, parse = (text) => text) {
  const name = path.split("/").pop(), repo = path.startsWith("manifests/") ? `generated/${name}` : `dist/${name}`;
  const installed = () => { try { return join(dirname(createRequire(import.meta.url).resolve("@nowind-ui/core/package.json")), "dist", path); } catch { return null; } };
  const file = [join(here, "..", path), join(here, "../../core", repo), installed()].find((p) => p && existsSync(p));
  if (!file) throw new Error(`nowind find: can't find ${path} beside ${here}, or in @nowind-ui/core`);
  try { return parse(readFileSync(file, "utf8")); } catch (e) { throw new Error(`nowind find: can't read Nowind's ${file} (${e.message.split("\n")[0]}). Fix: install the package again.`); }
}
// A manifest, parsed, and its list of rows (each with these keys as text): valid JSON of another shape is as unreadable as
// a broken file.
function manifest(name, list, keys) {
  return data(`manifests/${name}`, (text) => {
    const d = JSON.parse(text);
    let rows = null;
    try { rows = list(d); } catch { /* another shape */ }
    if (!Array.isArray(rows) || !rows.length || !rows.every((r) => keys.every((k) => typeof r?.[k] === "string"))) throw new Error("it doesn't hold what the lookup reads");
    return d;
  });
}

// A token's value on one line: a font's faces and an easing's points are lists, and a shadow's layers are left to the
// declaration under it.
const value = (v) => Array.isArray(v) ? (v.some((x) => String(x).startsWith("{")) ? "" : v.join(", ")) : String(v);
// A name you can write as it is: a token, or a class or recipe Nowind ships, under the variant named.
const usable = ({ exact }) => exact.some((e) => ["token", "class", "recipe"].includes(e.is) && e.ships !== false);

const LIMIT = 40;
function print({ query, exact, matches }) {
  const out = [];
  for (const e of exact) {
    if (e.is === "recipe") out.push(`${e.name}: a recipe`, `  pack      ${e.pack}`, `  classes   ${e.recipe}`, `  use       ${e.use}`, `  needs     nowind-ui/recipes.css after nowind-ui/core.css (or nowind-ui/all.css), or write the classes`);
    if (e.is === "class") out.push(`${e.name}: a class (${e.category})`, `  pack      ${e.pack}`, `  declares  ${e.declares}`, ...(e.note ? [`  note      ${e.note}`] : []), e.pack === "core" ? "  needs     nowind-ui/core.css" : `  needs     nowind-ui/${e.pack}.css after nowind-ui/core.css (or nowind-ui/all.css)`, `  docs      https://nowind.nonoun.io/${e.page}`);
    if (e.variants?.length) out.push(`  variants  ${e.variants.join(" ")}`);
    if (e.variant && !e.ships) out.push(`  Nowind doesn't ship ${e.variant}${e.name}, so it does nothing`);
    if (e.is === "token") out.push(`${e.name}: a token you may ${e.kind === "input" ? "set" : "read, not set"}`, ...(e.purpose ? [`  is        ${e.purpose}`] : []), ...(value(e.value) ? [`  value     ${value(e.value)}${e.dark === undefined ? "" : ` (dark: ${value(e.dark)})`}`] : []), `  from      ${e.derivation}`, ...(e.avoid ? [`  avoid     ${e.avoid}`] : []), ...(e.instead ? [`  instead   ${e.instead}`] : []));
    if (e.is === "token" && e.linked) {
      const linked = e.linked, v = linked.value;
      const resolved = typeof v === "number" ? v : v.value + v.unit;
      out.push(`  linked    ${resolved} from ${linked.derivation}`);
      if (linked.term) out.push(`  role      ${linked.term} (${linked.scope}, ${linked.change})`);
    }
    if (e.is === "removed") out.push(`${e.name}: removed in ${e.removedIn}; write ${e.use}`);
    if (e.is === "omitted") out.push(`${e.name}: not in Nowind; write classes such as ${e.use.join(", ")} (${e.why})`);
  }
  const groups = Object.entries(matches).filter(([, names]) => names.length);
  if (!out.length) out.push(groups.length ? `${query}: no name is exactly this; names that hold it:` : `${query}: no class, recipe or token holds this`);
  else if (groups.length) out.push("  see also");
  for (const [kind, names] of groups) out.push(`  ${kind.padEnd(8)}  ${names.slice(0, LIMIT).join(" ")}${names.length > LIMIT ? ` … and ${names.length - LIMIT} more (--json lists all)` : ""}`);
  return out.join("\n");
}

function main([command, ...args]) {
  if (command === "lint" || command === "purge") {
    const tool = [`nowind.${command}.mjs`, `${command}.mjs`].map((f) => join(here, f)).find((f) => existsSync(f));
    const r = spawnSync(process.execPath, [tool, ...args], { stdio: "inherit" });
    return r.status ?? 1;
  }
  if (command === "find") {
    const names = args.filter((a) => a !== "--json" && a !== "--" && a.trim());
    if (names.includes("--help") || names.includes("-h")) { console.log(USAGE); return 0; }
    if (!names.length) { console.error("usage: nowind find <name…> [--json]"); return 2; }
    let all;
    try {
      all = {
        classes: manifest("classes.manifest.json", (d) => d.classes, ["class", "declares"]),
        manifest: manifest("nowind.manifest.json", (d) => d.retired.classes && d.tailwind.omitted, ["match"]),
        recipes: manifest("nowind.recipes.manifest.json", (d) => d.classes, ["class", "recipe"]),
        tokens: manifest("tokens.registry.json", (d) => d.tokens, ["token"]),
        css: data("nowind.all.min.css"),
      };
    } catch (e) { console.error(e.message); return 2; }
    const found = names.map((n) => find(n, all));
    console.log(args.includes("--json") ? JSON.stringify(found, null, 2) : found.map(print).join("\n\n"));
    return found.every(usable) ? 0 : 1;
  }
  if (command === "--help" || command === "-h" || command === "help") { console.log(USAGE); return 0; }
  console.error(command ? `nowind: no command ${command}\n\n${USAGE}` : USAGE);
  return 2;
}

// Only as the command: an import of the file (nowind-ui/dist/js/nowind.cli.mjs) runs nothing.
const real = (p) => { try { return realpathSync(p); } catch { return p; } };
if (process.argv[1] && real(fileURLToPath(import.meta.url)) === real(process.argv[1])) process.exitCode = main(process.argv.slice(2));
