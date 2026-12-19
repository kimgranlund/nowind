#!/usr/bin/env node
// Cuts a release locally, and only if everything passes. Never pushes.
//
// Usage: node tooling/release/release.mjs <version> --reviewed
//        node tooling/release/release.mjs <version> --dry-run   the version step and the build in a copy of the sources:
//          prints copy: <dir> and a would commit: <path> line per source it changes; no gate runs, nothing is written here
//   1. First review the changes since the last tag: run /code-review in Claude Code on that range (this script prints
//      it when run without --reviewed). --reviewed says the review is done and its findings are fixed.
//   2. The script then: checks the tree is clean and on main, and the version is newer than the last tag; dates the
//      changelog's Unreleased entries under the new version; moves the CDN links to the new tag (nowind-ui@, nowind-a2ui@
//      and each @nowind-ui/<dir>@, in README.md, every packages/<dir>/README.md, llms.txt and the landing page); stamps "since"; clears the names lock's next;
//      sets every package's version and its ranges on the others (setVersion, tooling/build/packages.mjs);
//      builds (tooling/build/build.mjs); runs check.mjs, its self-test, the link check, the pack smoke of every package
//      in tooling/build/packages.mjs and review.mjs all. If any step fails it puts every file back and stops. Otherwise
//      it commits "Release <version>" (sources only: it stops when a built file would be committed) and tags v<version>.
//   3. Push yourself, after reading the result: git push origin main && git push origin v<version>. Pushing the tag
//      publishes every package in tooling/build/packages.mjs, in order, to npm (.github/workflows/publish.yml).
import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { PACKAGES, setVersion } from "../build/packages.mjs";
import { build, isOutput, sourceFiles } from "../build/build.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const args = process.argv.slice(2);
const version = args.find((a) => !a.startsWith("--"));
const git = (...a) => execFileSync("git", a, { cwd: root, encoding: "utf8" }).trim();
const fail = (msg) => { console.error(`release: ${msg}`); process.exit(1); };

if (!version || !/^\d+\.\d+\.\d+$/.test(version)) fail("give the version as X.Y.Z, e.g. node tooling/release/release.mjs 0.12.1 --reviewed");
const last = git("describe", "--tags", "--abbrev=0").replace(/^v/, "");
const newer = (a, b) => { const [x, y] = [a, b].map((v) => v.split(".").map(Number)); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };
if (!newer(version, last)) fail(`${version} is not newer than the last release, ${last}`);
if (git("tag", "-l", `v${version}`)) fail(`the tag v${version} already exists`);

// A major being prepared (next in the names lock) holds its removals already, so no other release may ship them.
const NAMES = "packages/core/src/names.lock.json";
const { next } = JSON.parse(readFileSync(join(root, NAMES), "utf8"));
if (next && next !== version) fail(`main prepares ${next}: ${NAMES} says so, and its removals may have landed, so ${version} can't be cut from it. Fix: release ${next}, or put the names back and set next to null.`);

// The version step, applied to the tree at: dates the changelog's Unreleased entries under the version, moves the CDN
// links (README.md, every package README and the landing page), stamps "since" in the docs data and the contracts,
// clears the names lock's next, and sets every package's version and its ranges on the others.
function versionStep(at) {
  const changelog = join(at, "CHANGELOG.md");
  const today = new Date();
  const date = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  writeFileSync(changelog, readFileSync(changelog, "utf8").replace("## Unreleased\n", `## Unreleased\n\n## ${version} (${date})\n`));
  const [lmaj, lmin] = last.split("."), [vmaj, vmin] = version.split(".");
  // The CDN links: nowind-ui@, the retired nowind-a2ui@ and each scoped package's @nowind-ui/<dir>@.
  const links = (s) => [...new Set(["nowind-ui", "nowind-a2ui", ...PACKAGES.map((p) => p.name)])].reduce((t, n) => t.replaceAll(`${n}@${last}`, `${n}@${version}`), s);
  const readme = join(at, "README.md");
  writeFileSync(readme, links(readFileSync(readme, "utf8")).replaceAll(`v${last}`, `v${version}`).replaceAll(`Nowind ${lmaj}.${lmin}<`, `Nowind ${vmaj}.${vmin}<`));
  for (const file of [...PACKAGES.map(({ dir }) => join(at, "packages", dir, "README.md")), join(at, "llms.txt")]) {
    if (existsSync(file)) writeFileSync(file, links(readFileSync(file, "utf8")));
  }
  const contractFiles = ["components/components", "patterns/patterns", "patterns/blocks", "patterns/widgets"].flatMap((d) => readdirSync(join(at, "packages", d)).filter((n) => n.endsWith(".json")).map((n) => `packages/${d}/${n}`));
  for (const f of ["apps/docs/build/component_docs.mjs", "apps/docs/build/pattern_docs.mjs", "apps/docs/build/block_docs.mjs", "apps/docs/build/widget_docs.mjs", ...contractFiles]) {
    const file = join(at, f);
    writeFileSync(file, readFileSync(file, "utf8").replaceAll('"since": "unreleased"', `"since": "${version}"`));
  }
  writeFileSync(join(at, NAMES), readFileSync(join(at, NAMES), "utf8").replace(`"next": "${version}"`, '"next": null'));
  setVersion(at, version);
  const landing = join(at, "apps/docs/index.html");
  writeFileSync(landing, links(readFileSync(landing, "utf8")).replaceAll(`v${last}`, `v${version}`).replaceAll(`>${last}<`, `>${version}<`).replaceAll(`Nowind ${last}`, `Nowind ${version}`));
}

if (args.includes("--dry-run")) {
  // What a release would commit: the version step and the build in a copy of the sources. No gate runs, nothing is
  // written into this repository, and the copy stays for a look.
  const copy = realpathSync(mkdtempSync(join(tmpdir(), "nowind-release-")));
  for (const f of sourceFiles(root)) { mkdirSync(dirname(join(copy, f)), { recursive: true }); cpSync(join(root, f), join(copy, f)); }
  console.log(`copy: ${copy}`);
  try { versionStep(copy); build(copy); } catch (e) { fail(`the dry run stopped: ${e.message}`); }
  for (const f of sourceFiles(copy)) if (!existsSync(join(root, f)) || !readFileSync(join(root, f)).equals(readFileSync(join(copy, f)))) console.log(`would commit: ${f}`);
  process.exit(0);
}

const commits = git("log", "--oneline", `v${last}..HEAD`).split("\n").filter(Boolean).length;
if (!commits) fail(`nothing to release: no commits since v${last}`);
if (!args.includes("--reviewed")) {
  console.log(`release: review the changes since v${last} first. In Claude Code, run /code-review on the range v${last}..HEAD:`);
  console.log(`  ${commits} commit${commits === 1 ? "" : "s"}, ${git("diff", "--shortstat", `v${last}..HEAD`)}`);
  console.log(`Fix what it finds, then run: node tooling/release/release.mjs ${version} --reviewed`);
  process.exit(1);
}
if (git("rev-parse", "--abbrev-ref", "HEAD") !== "main") fail("release from main");
if (git("status", "--porcelain")) fail("the working tree has changes; commit them first");

const m = readFileSync(join(root, "CHANGELOG.md"), "utf8").match(/## Unreleased\n([\s\S]*?)\n## /);
if (!m || !m[1].trim()) fail("CHANGELOG.md has nothing under ## Unreleased");

// git clean without -x leaves the ignored built files alone.
const restore = () => { try { git("checkout", "--", "."); git("clean", "-fdq"); } catch {} };
const steps = [];
try {
  versionStep(root);

  const run = (label, cmd, a) => {
    process.stdout.write(`release: ${label} … `);
    const r = spawnSync(cmd, a, { cwd: root, encoding: "utf8" });
    const out = (r.stdout || "") + (r.stderr || "");
    if (r.status !== 0) { console.log("failed"); console.log(out.split("\n").filter((l) => /error|fail|missed|finding/i.test(l)).slice(0, 20).join("\n")); throw new Error(label); }
    console.log("ok"); steps.push(label);
  };
  run("build", process.execPath, ["tooling/build/build.mjs"]);
  run("font link", process.execPath, ["tooling/checks/check.mjs", "--font-link"]);
  run("check", process.execPath, ["tooling/checks/check.mjs"]);
  run("check self-test", process.execPath, ["tooling/checks/check.mjs", "--self-test", "--force"]);
  run("links", process.execPath, ["tooling/checks/links.mjs"]);
  for (const { dir, name } of PACKAGES) run(`pack smoke ${name}`, process.execPath, ["tooling/checks/pack-smoke.mjs", `packages/${dir}`]);
  run("review all", process.execPath, ["tooling/checks/review.mjs", "all"]);
} catch (e) {
  restore();
  fail(`stopped at ${e.message}; every file is back as it was. Fix it, commit, and run again.`);
}
try {
  git("add", "-A");
  // Sources only: a built file staged here means .gitignore no longer lists its OUTPUTS pattern. Unstage first, since
  // restore() puts files back from the index.
  const built = git("diff", "--cached", "--name-only").split("\n").filter((f) => f && isOutput(f));
  if (built.length) {
    git("reset", "-q");
    restore();
    fail(`would commit a built file: ${built[0]}${built.length > 1 ? ` and ${built.length - 1} more` : ""}; every file is back as it was. Fix: list its OUTPUTS pattern in .gitignore.`);
  }
  git("commit", "-q", "-m", `Release ${version}`);
} catch (e) { restore(); fail(`the release commit failed (${e.message.split("\n")[0]}); every file is back as it was.`); }
try { git("tag", "-a", `v${version}`, "-m", `Nowind ${version}`); }
catch (e) { fail(`committed ${git("rev-parse", "--short", "HEAD")} but the tag failed (${e.message.split("\n")[0]}). Fix it with: git tag -a v${version} -m "Nowind ${version}"`); }
console.log(`release: committed and tagged v${version} (${git("rev-parse", "--short", "HEAD")}). Not pushed. When you're ready:`);
console.log(`  git push origin main && git push origin v${version}`);
