#!/usr/bin/env node
// The one build: runs every generator in order and assembles each package's dist/ and the docs site. Usage:
//   npm run build   (node tooling/build/build.mjs)   build this repository; exits 1 when a script fails
// The built files are never committed: OUTPUTS lists them, .gitignore ignores each pattern, and tooling/checks/check.mjs
// builds two fresh copies of the sources and compares them, byte for byte, with each other and with the tree.
// fonts.mjs (online) and copying the colour library in are not part of it: their outputs are committed sources.
import { execFileSync } from "node:child_process";
import { readdirSync, realpathSync, statSync } from "node:fs";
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
  "/apps/docs/docs/*.html",
  "/apps/docs/shared/search.json",
];

const patterns = OUTPUTS.map((p) => {
  const body = p.slice(1).replace(/\/$/, "").split("/").map((seg) => seg.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, "[^/]*")).join("/");
  return new RegExp("^" + body + (p.endsWith("/") ? "/" : "$"));
});

// Whether a repository-relative path (with / separators) is a built file.
export const isOutput = (relPath) => patterns.some((re) => re.test(relPath));

// Never sources: git's folder, installs, records and local settings, caches.
const EXCLUDED = new Set([".git", "node_modules", ".sdlc", "review", ".claude", ".env", ".DS_Store", "__pycache__"]);

// Every source file under root, repository-relative with / separators: all but EXCLUDED and the built files. One rule
// for a checkout and for a self-test copy, which has no .git.
export function sourceFiles(root) {
  const out = [];
  const walk = (dir) => {
    for (const n of readdirSync(join(root, dir))) {
      if (EXCLUDED.has(n)) continue;
      const rel = dir ? `${dir}/${n}` : n;
      if (statSync(join(root, rel)).isDirectory()) walk(rel);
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

// Every file under root, relative, but EXCLUDED: what a build leaves, to compare two builds.
export function allFiles(root) {
  const out = [];
  const walk = (dir) => {
    for (const n of readdirSync(join(root, dir))) {
      if (EXCLUDED.has(n)) continue;
      const rel = dir ? `${dir}/${n}` : n;
      if (statSync(join(root, rel)).isDirectory()) walk(rel);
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
