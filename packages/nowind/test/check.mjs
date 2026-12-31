#!/usr/bin/env node
// The nowind package's checks: it holds one command, and that command is nowind-ui's. Usage:
//   node packages/nowind/test/check.mjs                     check this repository
//   node packages/nowind/test/check.mjs --self-test [--force] [--since <ref>]   break a copy each way BREAKS lists and confirm each is caught
//   node packages/nowind/test/check.mjs --list-breaks       one line per break: suite, index, name, expected error, targets
// tooling/checks/check.mjs runs every suite; tooling/checks/breaks.mjs is the harness they share.
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { repo, CHECKERS, collect, isMain, main } from "../../../tooling/checks/breaks.mjs";

export function check(root, { until } = {}) {
  const errors = collect(until);
  const file = "packages/nowind/package.json";
  const pkg = JSON.parse(readFileSync(join(root, file), "utf8"));
  if (Object.keys(pkg.dependencies || {}).join() !== "nowind-ui") errors.push(`${file}: depends on ${Object.keys(pkg.dependencies || {}).join(", ") || "nothing"}, not on nowind-ui alone. Fix: nowind-ui holds the command and what it reads.`);
  if (Object.keys(pkg.bin || {}).join() !== "nowind" || pkg.exports) errors.push(`${file}: holds more than the nowind command. Fix: what people install or import goes in nowind-ui.`);

  // Laid out as npm installs them, side by side in node_modules, so the command finds nowind-ui as it does for people.
  const own = join(root, "packages/nowind-ui/dist/js/nowind.cli.mjs");
  if (!existsSync(own)) return errors;
  const tmp = realpathSync(mkdtempSync(join(tmpdir(), "nowind-command-")));
  try {
    const modules = join(tmp, "node_modules");
    mkdirSync(modules);
    cpSync(join(root, "packages/nowind"), join(modules, "nowind"), { recursive: true });
    symlinkSync(realpathSync(join(root, "packages/nowind-ui")), join(modules, "nowind-ui"), "dir");
    const run = (cli, args) => { const r = spawnSync(process.execPath, [cli, ...args], { cwd: tmp, encoding: "utf8" }); return { code: r.status, out: r.stdout, err: r.stderr }; };
    for (const [args, code] of [[["find", "btn", "--json"], 0], [["find", "no-such-name"], 1], [[], 2]]) {
      const ours = run(join(modules, "nowind", pkg.bin?.nowind || ""), args), theirs = run(own, args);
      const said = ["nowind", ...args].join(" ");
      if (theirs.code !== code) errors.push(`nowind-ui: ${said} exits ${theirs.code}, not ${code}, so this check compares nothing. Fix: the call here, or packages/tools/src/cli.mjs.`);
      if (JSON.stringify(ours) !== JSON.stringify(theirs)) errors.push(`packages/nowind/bin/nowind.mjs: ${said} doesn't answer as nowind-ui's command does (exit ${ours.code}, theirs ${theirs.code}${ours.err ? `; ${ours.err.split("\n").find((l) => /Error/.test(l)) || ours.err.split("\n")[0]}` : ""}). Fix: hand over to nowind-ui/dist/js/nowind.cli.mjs.`);
    }
  } finally { rmSync(tmp, { recursive: true, force: true }); }
  return errors;
}

// Each break: a name, the file it changes, the change, and a phrase the error it should cause contains.
const bin = "packages/nowind/bin/nowind.mjs";
export const BREAKS = [
  ["the short command naming a file nowind-ui doesn't ship", bin, (s) => s.replace("nowind.cli.mjs", "nowind.command.mjs"), "nowind find btn --json doesn't answer as nowind-ui's command does"],
  ["the short command loading nowind-ui's without running it", bin, (s) => s.replace("process.argv[1] = cli;", ""), "nowind find btn --json doesn't answer as nowind-ui's command does"],
  ["the short command dropping the exit code", bin, (s) => s + "process.exitCode = 0;\nprocess.on(\"exit\", () => { process.exitCode = 0; });\n", "nowind find no-such-name doesn't answer as nowind-ui's command does"],
  ["a second dependency in nowind", "packages/nowind/package.json", (s) => s.replace('"dependencies": {', '"dependencies": {\n    "@nowind-ui/tools": "1.0.0",'), "not on nowind-ui alone"],
  ["a second command in nowind", "packages/nowind/package.json", (s) => s.replace('"bin": {', '"bin": {\n    "nowind-lint": "bin/nowind.mjs",'), "holds more than the nowind command"],
];

export { CHECKERS };
export const SUITE = { name: "nowind", file: join(repo, "packages/nowind/test/check.mjs"), check, BREAKS, CHECKERS };

if (isMain(import.meta.url)) await main(SUITE);
