#!/usr/bin/env node
// Runs the build steps of the two workflows locally, as Actions would, so a change that breaks a deploy or a publish
// fails here first. Usage:
//   node tooling/checks/workflows.mjs
// For .github/workflows/pages.yml, then .github/workflows/publish.yml: every step whose id starts with build, in file
// order, each run: script in bash in a fresh copy of the sources (sourceFiles in tooling/build/build.mjs). GITHUB_REF_NAME
// is v<packages/core/package.json version>, RUNNER_TEMP a temp folder, and each KEY=value line a step writes to
// GITHUB_ENV is exported into the later steps. It never runs a uses: step or a step without a build id (the publish).
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { sourceFiles } from "../build/build.mjs";

const repo = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const WORKFLOWS = [".github/workflows/pages.yml", ".github/workflows/publish.yml"];

const indentOf = (l) => l.length - l.trimStart().length;

// The steps of a workflow with a run: script, in file order, read line by line: [{ id, run, soft }]. id is null without
// one; soft says the step may be skipped or fail and the job still go on (if:, continue-on-error:). With every, a uses:
// step counts too, its run empty.
export function steps(text, { every = false } = {}) {
  const lines = text.split("\n");
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    const m = /^(\s*)- /.exec(lines[i]);
    if (!m) continue;
    // A step runs from its "- " line to the next line at its indent or less.
    const at = m[1].length;
    const body = [lines[i].slice(0, at) + "  " + lines[i].slice(at + 2)];
    let j = i + 1;
    for (; j < lines.length; j++) {
      if (lines[j].trim() && indentOf(lines[j]) <= at) break;
      body.push(lines[j]);
    }
    const key = at + 2;
    let id = null, run = null, soft = false;
    for (let k = 0; k < body.length; k++) {
      const l = body[k];
      if (indentOf(l) !== key) continue;
      const kv = /^\s*([\w-]+):\s*(.*)$/.exec(l);
      if (!kv) continue;
      if (kv[1] === "id") id = kv[2].trim().replace(/^["']|["']$/g, "");
      if (kv[1] === "if" || kv[1] === "continue-on-error") soft = true;
      if (kv[1] === "run") {
        if (/^[|>][-+]?\s*$/.test(kv[2])) {
          const block = [];
          for (let b = k + 1; b < body.length && (!body[b].trim() || indentOf(body[b]) > key); b++) block.push(body[b]);
          const strip = Math.min(...block.filter((x) => x.trim()).map(indentOf));
          run = block.map((x) => x.slice(strip)).join("\n").replace(/\s+$/, "") + "\n";
        } else run = kv[2].trim() + "\n";
      }
    }
    if (run || every) out.push({ id, run: run ?? "", soft });
    i = j - 1;
  }
  return out;
}

function main() {
  const version = JSON.parse(readFileSync(join(repo, "packages/core/package.json"), "utf8")).version;
  let ran = 0, failed = false;
  for (const file of WORKFLOWS) {
    const build = steps(readFileSync(join(repo, file), "utf8")).filter((s) => s.id?.startsWith("build"));
    if (!build.length) { console.log(`workflows: ${file} has no step whose id starts with build`); failed = true; continue; }
    const tmp = realpathSync(mkdtempSync(join(tmpdir(), "nowind-workflow-")));
    const src = join(tmp, "src"), runner = join(tmp, "runner"), envFile = join(runner, "github_env");
    try {
      for (const f of sourceFiles(repo)) { mkdirSync(dirname(join(src, f)), { recursive: true }); cpSync(join(repo, f), join(src, f)); }
      mkdirSync(runner, { recursive: true });
      writeFileSync(envFile, "");
      const env = { ...process.env, GITHUB_REF_NAME: `v${version}`, RUNNER_TEMP: runner, GITHUB_ENV: envFile };
      for (const { id, run } of build) {
        const r = spawnSync("bash", ["--noprofile", "--norc", "-eo", "pipefail", "-c", run], { cwd: src, env, encoding: "utf8", maxBuffer: 1 << 28 });
        ran++;
        if (r.status !== 0) {
          console.log(`workflows: ${file} ${id} failed`);
          console.log(((r.stdout || "") + (r.stderr || "")).trim().split("\n").slice(-15).map((l) => `  ${l}`).join("\n"));
          failed = true;
          break;
        }
        console.log(`workflows: ${file} ${id} ok`);
        for (const line of readFileSync(envFile, "utf8").split("\n")) {
          const kv = /^([A-Za-z_][\w]*)=(.*)$/.exec(line);
          if (kv) env[kv[1]] = kv[2];
        }
      }
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  }
  console.log(`workflows: ${ran} steps ran`);
  return failed ? 1 : 0;
}

if (process.argv[1] && existsSync(process.argv[1]) && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = main();
