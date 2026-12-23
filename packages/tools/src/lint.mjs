#!/usr/bin/env node
// Lint: the one lint, for authors' HTML, JSX and TSX, with no dependencies: only Node's own modules, so it runs from a copy
// (dist/js/nowind.lint.mjs) with nothing installed. The docs lint (node apps/docs/build/templates.mjs --lint and
// --lint-file) runs on the same rules. The rules are in lint.browser.mjs, which needs no Node; this file reads the files.
//
//   node nowind.lint.mjs <files or folders…> [--packs roles,recipes] [--json]
//   node nowind.lint.mjs --page <pages or folders…> [--json]    the page lint: every rule below plus the size, geometry,
//                                                              behaviour and defaults audits the docs' examples pass
//
// Exit codes: 0 no findings, 1 findings, 2 bad usage, a path that doesn't exist, paths that hold no
// file to check or Nowind's data not found or unreadable.
//
// Files are .html, .htm, .jsx, .tsx, .js and .mjs (a folder is searched for them, skipping node_modules and dot
// folders). It reports, as file:line: [rule] message, and exits 1 on any:
//   undefined-class    a class the bundle doesn't define, or a pack's class the file doesn't link or import
//   same-property      two classes on one element that set the same property (icon and its modifiers give way)
//   variant-attribute  an on-state variant (pressed:, selected:, …) without the attribute that fires it
//   step-by-job        a palette step off its job (fills, borders, text, icons)
//   on-solid, on-state text on a solid off its contrast token; quiet text in a row that turns solid
// and, as notes that never fail, what a partly styled button or field takes from the defaults layer ([defaults]).
// Recipes (btn, field, …) count as the utility stacks they stand for, and named space steps (p-md) as numeric ones.
//
// In JSX a class list is read from class= and className= strings, template literals (a part with ${…} in it is a
// pattern, which is skipped) and the string arguments of clsx, cn, classnames, classNames, twMerge and cx. A string
// inside a condition (cond && "h-6", a ternary, an object key) is an alternative: it is checked, but never paired with
// another class for same-property. Any other expression is a class it can't read: skipped, and counted. A component
// (<Button>) or an element with {...spread} props has attributes it can't see, so variant-attribute skips it. A pack
// counts as linked when the file links or imports its stylesheet (nowind-ui/roles.css, nowind.roles.min.css) or
// --packs names it, for an app that imports its CSS in another file.
//
// The data comes from the files beside it: the core and roles stylesheets (nowind.min.css, nowind.roles.min.css) and the class, pack and recipe
// manifests (dist/manifests in nowind-ui, packages/core/generated/ in the repository, or an installed @nowind-ui/core). As a module: lint(text, {file, packs}) and
// lintFiles(paths, {packs}) return {findings, skipped}; pageLint([{file, text}]) returns {problems, notes}.
import { readFileSync, readdirSync, statSync, existsSync, realpathSync } from "node:fs";
import { join, dirname, extname } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { KINDS, PACKS, lint, pageLint, setLintData } from "./lint.browser.mjs";
export * from "./lint.browser.mjs";

const here = dirname(fileURLToPath(import.meta.url));
// A data file: beside this copy (nowind-ui's dist/js), in the repository (packages/core), or in an installed @nowind-ui/core.
const installedCore = () => { try { return dirname(createRequire(import.meta.url).resolve("@nowind-ui/core/package.json")); } catch { return null; } };
const find = (beside, repo, pkg) => {
  const p = [join(here, beside), join(here, repo)].find((c) => existsSync(c)) || (() => { const core = installedCore(); return core && existsSync(join(core, pkg)) ? join(core, pkg) : null; })();
  if (!p) throw new Error(`nowind-lint: can't find Nowind's ${beside.split("/").pop()} under ${dirname(here)} or in @nowind-ui/core; nothing checked. Fix: run the lint of an installed nowind-ui, or install @nowind-ui/core.`);
  return p;
};
// What each manifest must hold for the rules to read it: valid JSON of another shape is as unreadable as a broken file.
const rows = (d, key) => d.classes.length > 0 && d.classes.every((c) => typeof c.class === "string" && typeof c[key] === "string");
const HOLDS = {
  "classes.manifest.json": (d) => rows(d, "declares"),
  "nowind.manifest.json": (d) => Array.isArray(d.packs.roles),
  "nowind.recipes.manifest.json": (d) => rows(d, "recipe"),
};
const shaped = (holds, d) => { try { return holds(d); } catch { return false; } };
function readData() {
  const read = (p, parse) => {
    try { return parse(readFileSync(p, "utf8")); } catch (e) { throw new Error(`nowind-lint: can't read Nowind's ${p} (${e.message.split("\n")[0]}); nothing checked. Fix: install the package again.`); }
  };
  const json = (n) => read(find(`../manifests/${n}`, `../../core/generated/${n}`, `dist/manifests/${n}`), (text) => {
    const d = JSON.parse(text);
    if (!shaped(HOLDS[n], d)) throw new Error("it doesn't hold what the lint reads");
    return d;
  });
  const sheet = (f) => read(find(`../${f}`, `../../core/dist/${f}`, `dist/${f}`), (text) => text);
  return { classes: json("classes.manifest.json"), manifest: json("nowind.manifest.json"), recipes: json("nowind.recipes.manifest.json"),
    css: sheet("nowind.min.css"), roles: sheet("nowind.roles.min.css") };
}
setLintData(readData);

function collect(p, out) {
  const st = statSync(p);
  if (st.isDirectory()) {
    for (const name of readdirSync(p).sort()) if (name !== "node_modules" && !name.startsWith(".")) collect(join(p, name), out);
  } else if (KINDS[extname(p).toLowerCase()]) out.push(p);
  return out;
}

// Lint files and folders; returns every finding and what it skipped, summed.
export function lintFiles(paths, { packs = [] } = {}) {
  const files = paths.flatMap((p) => collect(p, []));
  const findings = [], skipped = { unread: 0, patterns: 0, components: 0, unseen: 0 };
  for (const file of files) {
    const r = lint(readFileSync(file, "utf8"), { file, packs });
    findings.push(...r.findings);
    for (const k in skipped) skipped[k] += r.skipped[k];
  }
  return { files, findings, skipped };
}

function main(argv) {
  const opt = (name) => { const i = argv.indexOf(name); return i < 0 ? null : argv[i + 1]; };
  const packs = (opt("--packs") || "").split(",").map((s) => s.trim()).filter(Boolean);
  const bad = packs.filter((p) => !PACKS.includes(p));
  const paths = argv.filter((a, i) => !a.startsWith("--") && argv[i - 1] !== "--packs");
  if (!paths.length || bad.length) {
    console.log(`usage: nowind-lint <files or folders…> [--packs ${PACKS.join(",")}] [--json]\n       nowind-lint --page <page.html …>${bad.length ? `\nunknown pack: ${bad.join(", ")}` : ""}`);
    return 2;
  }
  const missing = paths.filter((p) => !existsSync(p));
  if (missing.length) {
    console.log(`nowind-lint: ${missing.join(", ")}: no such file or folder`);
    return 2;
  }
  // Nothing checked is never a pass: a wrong folder in a CI job would look clean.
  const nothing = (kinds) => {
    console.log(`nowind-lint: no file to check in ${paths.join(", ")}; nothing checked. Name the files or folders your classes are in (${kinds.join(" ")}; a folder is searched, skipping node_modules and dot folders)`);
    return 2;
  };
  const page = argv.includes("--page"), read = (p) => collect(p, []).filter((f) => !page || KINDS[extname(f).toLowerCase()] === "html");
  // One path of several that holds no file is said too, on stderr, so --json stays JSON; the others decide the exit code.
  const empty = paths.filter((p) => !read(p).length);
  if (empty.length && empty.length < paths.length) console.error(`nowind-lint: no file to check in ${empty.join(", ")}; only the other paths are checked`);
  // Data that can't be read is no finding either: it is said on stderr, in one line, and exits 2.
  if (empty.length < paths.length) try { const all = readData(); setLintData(all); } catch (e) { console.error(e.message); return 2; }
  if (page) {
    const pages = paths.flatMap(read);
    if (!pages.length) return nothing(Object.keys(KINDS).filter((k) => KINDS[k] === "html"));
    const { problems, notes } = pageLint(pages.map((file) => ({ file, text: readFileSync(file, "utf8") })));
    if (argv.includes("--json")) console.log(JSON.stringify({ files: pages.length, problems, notes }, null, 2));
    else {
      for (const l of [...problems, ...notes]) console.log(l);
      console.log(`${pages.length} page(s): ${problems.length ? `${problems.length} finding(s)` : "no findings"}${notes.length ? `, ${notes.length} note(s)` : ""}`);
    }
    return problems.length ? 1 : 0;
  }
  const { files, findings, skipped } = lintFiles(paths, { packs });
  if (!files.length) return nothing(Object.keys(KINDS));
  const fails = findings.filter((f) => !f.note), notesFound = findings.filter((f) => f.note);
  if (argv.includes("--json")) console.log(JSON.stringify({ files: files.length, findings, skipped }, null, 2));
  else {
    for (const f of [...fails, ...notesFound]) console.log(`${f.file}:${f.line}: ${f.note ? "note: " : ""}[${f.rule}] ${f.message}`);
    const skip = [skipped.unread && `${skipped.unread} class expression(s) it can't read`, skipped.patterns && `${skipped.patterns} pattern class(es)`, skipped.unseen && `${skipped.unseen} variant(s) on a component or spread element`].filter(Boolean);
    console.log(`${files.length} file(s): ${fails.length ? `${fails.length} finding(s)` : "no findings"}${notesFound.length ? `, ${notesFound.length} note(s)` : ""}${skip.length ? `; skipped ${skip.join(", ")}` : ""}`);
  }
  return fails.length ? 1 : 0;
}

const real = (p) => { try { return realpathSync(p); } catch { return p; } };
if (process.argv[1] && real(fileURLToPath(import.meta.url)) === real(process.argv[1])) process.exitCode = main(process.argv.slice(2));
