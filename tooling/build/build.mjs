#!/usr/bin/env node
// The one build: runs every generator in order and assembles each package's dist/ and the docs site. Usage:
//   npm run build   (node tooling/build/build.mjs)   build this repository; exits 1 when a script fails
// The built files are never committed: OUTPUTS lists them, .gitignore ignores each pattern, and tooling/checks/check.mjs
// builds two fresh copies of the sources and compares them, byte for byte, with each other and with the tree.
// fonts.mjs (online) and copying the colour library in are not part of it: their outputs are committed sources.
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync, realpathSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const repo = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

// What the build writes, as anchored .gitignore patterns: a leading /, * within one segment, a trailing / for a folder.
export const OUTPUTS = [
  "/packages/*/dist/",
  "/packages/core/generated/nowind.css",
  "/packages/core/generated/reset.css",
  "/packages/core/generated/defaults.css",
  "/packages/core/generated/roles.css",
  "/packages/core/generated/shorthands.css",
  "/packages/core/generated/*.json",
  "/packages/core/generated/classes.md",
  "/packages/core/generated/theme/theme.*",
  "/packages/nowind-ui/README.md",
  "/packages/nowind-ui/CHANGELOG.md",
  "/packages/nowind-ui/examples/",
  "/packages/*/llms.txt",
  "/packages/*/agents.json",
  "/apps/docs/docs/*.html",
  "/apps/docs/shared/search.json",
];

const patterns = OUTPUTS.map((p) => {
  const body = p.slice(1).replace(/\/$/, "").split("/").map((seg) => seg.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, "[^/]*")).join("/");
  return new RegExp("^" + body + (p.endsWith("/") ? "/" : "$"));
});

// Whether a repository-relative path (with / separators) is a built file.
export const isOutput = (relPath) => patterns.some((re) => re.test(relPath));

// Never sources: git's folder and what root's .gitignore ignores (installs, records, local settings, caches and the
// built files), read from the file itself so the two never disagree. The subset of .gitignore it reads: comments,
// blank lines, a leading / that anchors a pattern to the root (as does a / inside it), a trailing / for a folder, * within
// one segment and **/ for any folders; a ! negation throws, since this reader can't honour it.
export function ignoreRules(root) {
  let text = "";
  try { text = readFileSync(join(root, ".gitignore"), "utf8"); } catch {}
  return text.split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#")).map((line) => {
    if (line.startsWith("!")) throw new Error(`.gitignore: ${line}: a negation, which sourceFiles in tooling/build/build.mjs can't read. Fix: list what to ignore without one.`);
    const dir = line.endsWith("/");
    const body = line.replace(/\/$/, "");
    const anchored = body.includes("/");
    const re = body.replace(/^\//, "").split("/").map((seg) => seg === "**" ? "\u0000" : seg.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, "[^/]*")).join("/").replace(/\u0000\//g, "(?:[^/]+/)*").replace(/\/\u0000/g, "(?:/[^/]+)*");
    return { line, dir, re: new RegExp((anchored ? "^" : "(?:^|/)") + re + "$") };
  });
}

// Whether a repository-relative path (with / separators) is ignored by the rules ignoreRules read; isDir says whether it
// is a folder, since a pattern with a trailing / matches only folders.
export const isIgnored = (rules, relPath, isDir) => relPath === ".git" || rules.some((r) => (isDir || !r.dir) && r.re.test(relPath));

// Every source file under root, repository-relative with / separators: all but what root's .gitignore ignores and the
// built files, so a source is what a clean checkout has. One rule for a checkout and for a self-test copy, which has no
// .git.
export function sourceFiles(root) {
  const out = [];
  const rules = ignoreRules(root);
  const walk = (dir) => {
    for (const n of readdirSync(join(root, dir))) {
      const rel = dir ? `${dir}/${n}` : n;
      const isDir = statSync(join(root, rel)).isDirectory();
      if (isIgnored(rules, rel, isDir)) continue;
      if (isDir) walk(rel);
      else if (!isOutput(rel)) out.push(rel);
    }
  };
  walk("");
  return out.sort();
}

// The generators, in order (tooling/build/CONTEXT.md, After a change), each run from root's own copy with root as the
// working directory.
export const STEPS = [
  ...["alpha", "utopia", "shadows", "motion", "materials", "utilities", "bundle", "recipes", "a2ui", "tokens"].map((n) => [`tooling/build/${n}.mjs`, process.execPath]),
  ["apps/docs/build/templates.mjs", process.execPath],
  ["tooling/build/runtime.mjs", process.execPath],
  ["tooling/build/agents.mjs", process.execPath],
];

// Builds root, stopping at the first script that fails: the Error names the script and the first Error line it printed.
// Each script is named by root's real path, since a script that runs only as the main module compares its own
// resolved URL with the path it was started by (a temp folder on macOS is a symlink).
export function build(at) {
  const root = realpathSync(at);
  for (const [script, cmd] of STEPS) {
    try {
      execFileSync(cmd, [join(root, script)], { cwd: root, stdio: ["ignore", "ignore", "pipe"] });
    } catch (e) {
      const line = String(e.stderr || e.message).trim().split("\n").filter((l) => /Error/.test(l))[0] || `exit ${e.status}`;
      const err = new Error(`${script}: fails (${line})`);
      err.script = script;
      throw err;
    }
  }
}

// Every file under root, relative: the sources and the built files (what .gitignore ignores but OUTPUTS lists), what a
// build leaves, to compare two builds.
export function allFiles(root) {
  const out = [];
  const rules = ignoreRules(root);
  const junk = rules.filter((r) => !OUTPUTS.includes(r.line));  // .DS_Store, node_modules: never a built file, even inside a built folder
  const walk = (dir) => {
    for (const n of readdirSync(join(root, dir))) {
      const rel = dir ? `${dir}/${n}` : n;
      const isDir = statSync(join(root, rel)).isDirectory();
      if (isIgnored(junk, rel, isDir)) continue;
      if (isIgnored(rules, rel, isDir) && !isOutput(isDir ? `${rel}/` : rel)) continue;
      if (isDir) walk(rel);
      else out.push(rel);
    }
  };
  walk("");
  return out.sort();
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    build(repo);
    console.log(`build: ${STEPS.length} steps ran`);
  } catch (e) {
    console.log(`build: ${e.message}`);
    process.exitCode = 1;
  }
}
