// The break harness every check suite shares (tooling/checks/repo.mjs, tooling/checks/apps.mjs and each
// packages/<dir>/test/check.mjs). A suite exports check(root, options), which returns error strings (collect), BREAKS, CHECKERS
// and SUITE = { name, file, check, BREAKS, CHECKERS }, and calls main(SUITE) when it is run directly. A break is
// [name, file | [[file, change], ...], change | null, expect, options?]: runBreak copies the sources, the built files and node_modules, applies the
// change, runs the suite's check on the copy, and passes when an error contains expect (a control, expect starting
// with !, passes when none does).
import { readFileSync, readdirSync, statSync, cpSync, mkdtempSync, mkdirSync, rmSync, writeFileSync, existsSync, realpathSync } from "node:fs";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { tmpdir, availableParallelism } from "node:os";
import { execFileSync, execFile, spawnSync } from "node:child_process";
import { isOutput, allFiles } from "../build/build.mjs";
import { PACKAGES } from "../build/packages.mjs";

export const repo = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

export const walk = (dir) => readdirSync(dir).flatMap((n) => {
  const p = join(dir, n);
  return statSync(p).isDirectory() ? walk(p) : [p];
});

// The files the checks are made of: a change to any runs every break under --since.
export const CHECKERS = ["tooling/checks/check.mjs", "tooling/checks/names.mjs", "tooling/build/build.mjs", "apps/docs/build/templates.mjs", "packages/tools/src/lint.mjs", "packages/tools/src/lint.browser.mjs", "tooling/checks/contracts.mjs", "packages/components/lib/schema.mjs", "packages/components/lib/render.mjs", "packages/components/lib/icons.mjs", "packages/tools/src/purge.mjs", "packages/tools/src/purge.browser.mjs", "packages/tools/src/find.mjs", "packages/tools/src/cli.mjs", "packages/tools/src/plugins.mjs",
  "tooling/checks/breaks.mjs", "tooling/build/packages.mjs", "tooling/release/changes.mjs", "tooling/checks/repo.mjs", "tooling/checks/apps.mjs", "tooling/checks/lane.mjs", "tooling/checks/types.mjs", "tooling/checks/workflows.mjs", "tooling/checks/ambient.d.ts", "tsconfig.json", "package-lock.json", ...PACKAGES.map(({ dir }) => `packages/${dir}/test/check.mjs`).filter((f) => existsSync(join(repo, f)))];

// The built files are ignored, so a fresh checkout has none until it builds.
export const builtErrors = (root) => existsSync(join(root, "packages/core/dist/nowind.min.css")) ? [] : ["packages/core/dist/nowind.min.css: missing, so the tree isn't built. Fix: npm run build."];

// Run as a script: compared by real path, since a temporary copy may sit behind a symlink (/var is /private/var on macOS).
export const isMain = (url) => Boolean(process.argv[1]) && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(url));

// The files the self-test's pass is keyed on, repository-relative: the sources and the built files (allFiles in
// tooling/build/build.mjs), so what else .gitignore ignores (git's folder, installs, the review's output, local
// settings) is skipped by the one list, and a stale build changes the key. tooling/checks/repo.mjs holds the two equal.
export const keyedFiles = (root) => allFiles(root);

const targets = (b) => (Array.isArray(b[1]) ? b[1].map((e) => e[0]) : [b[1]]);

// The list a suite's check adds its errors to. Under a break, until is the phrase the break expects: the check stops at
// the first error that holds it, thrown as Found, since a break needs that one error and not the rest of the check. So a
// check runs its slow part last. A catch that takes the Found for an error of its own stops at the error it adds.
class Found extends Error {}
export function collect(until) {
  const errors = [];
  if (!until) return errors;
  let hit;
  Object.defineProperty(errors, "push", { value: (...added) => {
    Array.prototype.push.apply(errors, added);
    hit ??= added.find((e) => e.includes(until));
    if (hit) throw new Found(hit);
    return errors.length;
  } });
  return errors;
}

// The failures of a file of unit tests (node:test) in root, one error each, named by its test. Under a break, until is the
// name of the test the break fails, and that test runs alone.
export function unitErrors(root, file, until) {
  const only = until ? [`--test-name-pattern=${until.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")}`] : [];
  const r = spawnSync(process.execPath, ["--test-reporter=spec", ...only, join(root, file)], { cwd: root, encoding: "utf8", timeout: 120000, maxBuffer: 1 << 26 });
  if (r.status === 0) return [];
  // The report (spec's: Node 22 and before print TAP to a pipe unless told) ends with each failed test under its name, and what it found.
  const [, report = ""] = (r.stdout ?? "").split(/^✖ failing tests:$/m);
  const failed = report.split(/^✖ /m).slice(1).map((t) => [t.split("\n")[0].replace(/ \([\d.]+ms\)$/, ""), t.split("\n").slice(1).map((l) => l.trim()).filter(Boolean).slice(0, 8).join(" ").slice(0, 300)]);
  if (failed.length) return failed.map(([name, found]) => `${file}: "${name}" fails: ${found}`);
  return [`${file}: couldn't run (${r.error?.message ?? ((r.stderr ?? "").split("\n").find((l) => /Error/.test(l)) || `exit ${r.status}`).trim()}). Fix: the file it names, or the test file.`];
}

// Whether a suite's check gives the error a break expects of the tree at root (or, for a control, doesn't), and the line
// that says so.
export function verdict(suite, root, name, expect, options = {}) {
  if (!expect) return { ok: false, line: `FAIL  self-test "${name}": it names no expected error, so any error would pass it` };
  // A control (expect starting with !) is a change the checks must accept: no error may contain the phrase, so all of it runs.
  if (expect.startsWith("!")) {
    const hit = suite.check(root, options).find((e) => e.includes(expect.slice(1)));
    return hit ? { ok: false, line: `FAIL  self-test control "${name}" was flagged: ${hit}` } : { ok: true, line: `PASS  self-test control "${name}" is accepted` };
  }
  let errors;
  try { errors = suite.check(root, { ...options, until: expect }); } catch (e) { if (!(e instanceof Found)) throw e; errors = [e.message]; }
  const hit = errors.find((e) => e.includes(expect));
  return hit ? { ok: true, line: `PASS  self-test "${name}" is caught: ${hit}` } : { ok: false, line: `FAIL  self-test "${name}" was not caught by "${expect}"${errors.length ? `, only: ${errors[0].slice(0, 160)}` : ""}` };
}

// One break in a copy of the sources, the built files and node_modules: whether the suite's check caught it, and the line that says so.
export function runBreak(suite, [name, file, mutate, expect, options = {}]) {
  const tmp = mkdtempSync(join(tmpdir(), "nowind-selftest-"));
  try {
    // The sources, the built files and the installed links: what else .gitignore ignores (the review's output) can be large,
    // and so is TypeScript, which the type check runs from this repository.
    for (const f of allFiles(repo)) cpSync(join(repo, f), join(tmp, f));
    if (existsSync(join(repo, "node_modules"))) cpSync(join(repo, "node_modules"), join(tmp, "node_modules"), { recursive: true, filter: (f) => !/[\\/]@?typescript$/.test(f) });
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
    return verdict(suite, tmp, name, expect, options);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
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
  // --since <ref>: what GitHub runs on a PR, per suite. Every break of a suite when a file the checks are made of changed since
  // ref, else only the breaks whose target changed, else none. release.mjs runs it with --force and no --since.
  const sinceAt = argv.indexOf("--since");
  let changed = null;
  if (sinceAt > -1) {
    const git = (...a) => execFileSync("git", a, { cwd: repo, encoding: "utf8" }).split("\n").filter(Boolean);
    changed = new Set([...git("diff", "--name-only", argv[sinceAt + 1]), ...git("ls-files", "--others", "--exclude-standard")]);
  }
  const jobs = [];
  for (const s of suites) {
    let picked = s.BREAKS.map((_, i) => i);
    if (changed) {
      const ref = argv[sinceAt + 1];
      const checkers = [...changed].filter((f) => s.CHECKERS.includes(f));
      // git never reports an ignored built file as changed, so a break that edits one always runs.
      if (!checkers.length) picked = picked.filter((i) => targets(s.BREAKS[i]).some((f) => changed.has(f) || isOutput(f)));
      console.log(checkers.length ? `self-test: ${s.name}: ${checkers.join(", ")} changed since ${ref}, so every break runs` : `self-test: ${s.name}: ${picked.length} of ${s.BREAKS.length} breaks target a file changed since ${ref}`);
    }
    jobs.push(...picked.map((i) => [s, i]));
  }
  if (!jobs.length) { console.log("self-test: nothing a break tests changed, so none ran"); return true; }
  const built = builtErrors(repo);
  if (built.length) { console.log(`FAIL  self-test: ${built[0]}`); process.exitCode = 1; return false; }
  // A repository with errors of its own would pass a break whose phrase one of them holds.
  for (const s of suites.filter((x) => jobs.some(([j]) => j === x))) {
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
