// The break harness every check suite shares (tooling/checks/repo.mjs, tooling/checks/apps.mjs and each
// packages/<dir>/test/check.mjs). A suite exports check(root, options), which returns error strings, BREAKS, CHECKERS
// and SUITE = { name, file, check, BREAKS, CHECKERS }, and calls main(SUITE) when it is run directly. A break is
// [name, file | [[file, change], ...], change | null, expect, options?]: runBreak copies the repository, applies the
// change, runs the suite's check on the copy, and passes when an error contains expect (a control, expect starting
// with !, passes when none does).
import { readFileSync, readdirSync, statSync, cpSync, mkdtempSync, mkdirSync, rmSync, writeFileSync, existsSync, realpathSync } from "node:fs";
import { createHash } from "node:crypto";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join, sep } from "node:path";
import { tmpdir, availableParallelism } from "node:os";
import { execFileSync, execFile } from "node:child_process";
import { isOutput, allFiles } from "../build/build.mjs";

export const repo = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

export const walk = (dir) => readdirSync(dir).flatMap((n) => {
  const p = join(dir, n);
  return statSync(p).isDirectory() ? walk(p) : [p];
});

// The files the checks are made of: a change to any runs every break under --since, and every break of the suites that
// load it under --affected.
export const CHECKERS = ["tooling/checks/check.mjs", "tooling/checks/names.mjs", "tooling/build/build.mjs", "apps/docs/build/templates.mjs", "packages/tools/src/lint.mjs", "packages/tools/src/lint.browser.mjs", "tooling/checks/contracts.mjs", "packages/components/lib/schema.mjs", "packages/components/lib/render.mjs", "packages/components/lib/icons.mjs", "packages/tools/src/purge.mjs", "packages/tools/src/purge.browser.mjs", "packages/tools/src/find.mjs", "packages/tools/src/cli.mjs", "packages/tools/src/plugins.mjs",
  "tooling/checks/breaks.mjs", "tooling/checks/loads.mjs", "tooling/build/packages.mjs", "tooling/checks/repo.mjs", "tooling/checks/apps.mjs", "tooling/checks/lane.mjs", ...["core", "components", "patterns", "tools", "a2ui", "nowind-ui"].map((d) => `packages/${d}/test/check.mjs`)];

// The built files are ignored, so a fresh checkout has none until it builds.
export const builtErrors = (root) => existsSync(join(root, "packages/core/dist/nowind.min.css")) ? [] : ["packages/core/dist/nowind.min.css: missing, so the tree isn't built. Fix: npm run build."];

// Run as a script: compared by real path, since a temporary copy may sit behind a symlink (/var is /private/var on macOS).
export const isMain = (url) => Boolean(process.argv[1]) && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(url));

// The files the self-test's pass is keyed on, repository-relative: the sources and the built files (allFiles in
// tooling/build/build.mjs), so what else .gitignore ignores (git's folder, installs, the review's output, local
// settings) is skipped by the one list, and a stale build changes the key. tooling/checks/repo.mjs holds the two equal.
export const keyedFiles = (root) => allFiles(root);

const targets = (b) => (Array.isArray(b[1]) ? b[1].map((e) => e[0]) : [b[1]]);

// One break in a copy of the repository: whether the suite's check caught it, and the line that says so.
export function runBreak(suite, [name, file, mutate, expect, options = {}]) {
  const tmp = mkdtempSync(join(tmpdir(), "nowind-selftest-"));
  try {
    cpSync(repo, tmp, { recursive: true, filter: (p) => p !== join(repo, ".git") && !p.startsWith(join(repo, ".git") + sep) });
    // A break may change several files: file is then a list of [file, change] pairs. A change that returns null
    // deletes the file, and applies only if the file was there; a new file's folder is made when the copy lacks it.
    for (const [f, change] of Array.isArray(file) ? file : [[file, mutate]]) {
      const target = join(tmp, f);
      const had = existsSync(target);
      const before = had ? readFileSync(target, "utf8") : "";
      const after = change(before);
      if (after === null ? !had : after === before) return { ok: false, line: `FAIL  self-test "${name}": the mutation of ${f} did not apply` };
      if (after === null) rmSync(target);
      else {
        mkdirSync(dirname(target), { recursive: true });
        writeFileSync(target, after);
      }
    }
    const errors = suite.check(tmp, options);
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

// Run node with args, and the CHECKERS it and the processes it starts load, wherever they load them from (a check runs
// the scripts of a temporary copy too).
export function scriptsLoaded(args, root = repo) {
  const dir = mkdtempSync(join(tmpdir(), "nowind-loads-")), to = join(dir, "loads");
  const env = { ...process.env, NOWIND_LOADS: to, NODE_OPTIONS: `${process.env.NODE_OPTIONS || ""} --import ${pathToFileURL(join(root, "tooling/checks/loads.mjs"))}`.trim() };
  return new Promise((done) => execFile(process.execPath, args, { cwd: root, env, maxBuffer: 1 << 26 }, (err, stdout, stderr) => {
    const urls = existsSync(to) ? readFileSync(to, "utf8").split("\n").map((u) => u.split("?")[0]) : [];
    rmSync(dir, { recursive: true, force: true });
    done({ ok: !err, out: `${stdout}${stderr}`, loaded: CHECKERS.filter((c) => urls.some((u) => u.endsWith(`/${c}`))) });
  }));
}

// The breaks of a suite a set of changed files asks for, by index, and the changed checkers that ask for all of them:
// every break when a file the checks are made of changed (under --affected, one this suite loads), else those whose
// target changed. git never reports an ignored built file as changed, so a break that edits one always runs.
export function pick(suite, changed, loaded = null) {
  const checkers = [...changed].filter((f) => suite.CHECKERS.includes(f) && (!loaded || loaded.includes(f)));
  const all = suite.BREAKS.map((_, i) => i);
  return { checkers, picked: checkers.length ? all : all.filter((i) => targets(suite.BREAKS[i]).some((f) => changed.has(f) || isOutput(f))) };
}

// One line per break: suite, index, name, expected error, and its target files joined with commas.
export function listBreaks(suites) {
  for (const s of suites) s.BREAKS.forEach((b, i) => console.log([s.name, i, b[0], b[3], targets(b).join(",")].join("\t")));
}

// The self-test over a list of suites, every break in its own process, several at once, pooled across the suites.
export async function selfTest(suites, argv = process.argv) {
  // The pass is keyed on every source and built file (keyedFiles: all but what else .gitignore ignores), every file a
  // break changes and the suites run. A key that passed before on this machine is skipped, unless --force.
  const keyed = [...keyedFiles(repo), ...suites.flatMap((s) => s.BREAKS.flatMap(targets))];
  const hash = createHash("sha256");
  for (const f of [...new Set(keyed)].sort()) hash.update(`${f}\0`).update(existsSync(join(repo, f)) ? readFileSync(join(repo, f)) : "").update("\0");
  hash.update(suites.map((s) => s.name).sort().join(","));
  const stamp = join(tmpdir(), `nowind-selftest-${hash.digest("hex").slice(0, 20)}.ok`);
  if (!argv.includes("--force") && existsSync(stamp)) {
    console.log("self-test: skipped, nothing it depends on changed since it last passed (--force runs it)");
    return true;
  }
  // --since <ref>: GitHub's gate, per suite (pick): every break of every suite when a file the checks are made of changed
  // since ref, else only the breaks whose target changed. --affected <ref>: a lane's gate, before its PR: the same, but a
  // changed checker runs the breaks of the suites that load it (scriptsLoaded), and the others' only where a target
  // changed. release.mjs runs it with --force and neither.
  const affected = argv.includes("--affected");
  const sinceAt = argv.indexOf(affected ? "--affected" : "--since");
  let changed = null;
  if (sinceAt > -1) {
    const git = (...a) => execFileSync("git", a, { cwd: repo, encoding: "utf8" }).split("\n").filter(Boolean);
    changed = new Set([...git("diff", "--name-only", argv[sinceAt + 1]), ...git("ls-files", "--others", "--exclude-standard")]);
  }
  // Under --affected each suite's own check runs here, traced, so it isn't run again below.
  let ran = null;
  if (affected) {
    const built = builtErrors(repo);
    if (built.length) { console.log(`FAIL  self-test: ${built[0]}`); process.exitCode = 1; return false; }
    ran = await Promise.all(suites.map((s) => scriptsLoaded([s.file])));
    const bad = ran.findIndex((r) => !r.ok);
    if (bad > -1) { console.log(`FAIL  self-test: ${suites[bad].name}: the repository has errors before any break: ${ran[bad].out.trim().split("\n")[0]}`); process.exitCode = 1; return false; }
    const blind = ran.findIndex((r) => !r.loaded.includes("tooling/checks/breaks.mjs"));
    if (blind > -1) { console.log(`FAIL  self-test: ${suites[blind].name}: --affected can't tell which scripts it loads (tooling/checks/loads.mjs needs Node 22.15 or later). Fix: a newer Node, or --since ${argv[sinceAt + 1]}.`); process.exitCode = 1; return false; }
  }
  const jobs = [];
  for (const [k, s] of suites.entries()) {
    let picked = s.BREAKS.map((_, i) => i);
    if (changed) {
      const ref = argv[sinceAt + 1];
      const p = pick(s, changed, ran?.[k].loaded), checkers = p.checkers;
      picked = p.picked;
      console.log(checkers.length ? `self-test: ${s.name}: ${checkers.join(", ")} changed since ${ref}, so every break runs` : `self-test: ${s.name}: ${picked.length} of ${s.BREAKS.length} breaks target a file changed since ${ref}`);
    }
    jobs.push(...picked.map((i) => [s, i]));
  }
  if (!jobs.length) { console.log("self-test: nothing a break tests changed, so none ran"); return true; }
  const built = builtErrors(repo);
  if (built.length) { console.log(`FAIL  self-test: ${built[0]}`); process.exitCode = 1; return false; }
  // A repository with errors of its own would pass a break whose phrase one of them holds.
  if (!ran) for (const s of suites.filter((x) => jobs.some(([j]) => j === x))) {
    const own = s.check(repo);
    if (own.length) { console.log(`FAIL  self-test: ${s.name}: the repository has ${own.length} error(s) before any break: ${own[0]}`); process.exitCode = 1; return false; }
  }
  // Each break runs in its own process, several at once: every core of a CI machine, which runs nothing else, and two
  // fewer than a person's machine has, up to eight.
  const width = process.env.CI ? availableParallelism() : Math.max(1, Math.min(8, availableParallelism() - 2));
  const results = [];
  let next = 0;
  const worker = async () => {
    while (next < jobs.length) {
      const k = next++;
      const [s, i] = jobs[k];
      results[k] = await new Promise((done) => execFile(process.execPath, [s.file, "--self-test-break", String(i)], { maxBuffer: 1 << 26 }, (err, stdout, stderr) =>
        done({ ok: !err, line: stdout.trim() || `FAIL  self-test "${s.BREAKS[i][0]}": ${String(stderr || err?.message).trim().split("\n")[0]}` })));
    }
  };
  await Promise.all(Array.from({ length: width }, worker));
  for (const r of results) console.log(r.line);
  const ok = results.every((r) => r.ok);
  if (ok && jobs.length === suites.reduce((n, s) => n + s.BREAKS.length, 0)) writeFileSync(stamp, "");
  console.log(ok ? "self-test: every break was caught" : "self-test: a break was missed");
  process.exitCode = ok ? 0 : 1;
  return ok;
}

// The command line every suite file runs when it is run directly.
export async function main(suite, argv = process.argv) {
  const single = argv.indexOf("--self-test-break");
  if (argv.includes("--list-breaks")) listBreaks([suite]);
  else if (single > -1) {
    // A worker the self-test starts: one break, by its index.
    const r = runBreak(suite, suite.BREAKS[Number(argv[single + 1])]);
    console.log(r.line);
    process.exitCode = r.ok ? 0 : 1;
  } else if (argv.includes("--self-test")) await selfTest([suite], argv);
  else {
    const built = builtErrors(repo);
    const errors = built.length ? built : suite.check(repo, { twice: true });
    for (const e of errors) console.log(`ERROR ${e}`);
    console.log(`${suite.name}: ${errors.length} error(s)`);
    process.exitCode = errors.length ? 1 : 0;
  }
}

// A break's mutation that adds a deprecation entry to a lock, whatever the lock already deprecates.
export const deprecating = (entry) => (s) => { const lock = JSON.parse(s); lock.deprecated.push(entry); return JSON.stringify(lock, null, 2) + "\n"; };
