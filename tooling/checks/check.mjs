#!/usr/bin/env node
// Checks the rules AGENTS.md and the folder contracts it routes to state, by running every check suite: the
// repository-wide one (tooling/checks/repo.mjs), each package's own (packages/<dir>/test/check.mjs) and the apps'
// (tooling/checks/apps.mjs). Each suite also runs on its own, and npm test -w <package> runs a package's. Usage:
//   node tooling/checks/check.mjs              check this repository
//   node tooling/checks/check.mjs --self-test  break a copy over a hundred ways (and run a few controls it must accept), several at once, and confirm each check fails;
//                                               skipped when no file in the repository has changed since it last passed on
//                                               this machine
//   node tooling/checks/check.mjs --self-test --force   run every break whatever the last pass (release.mjs does)
//   node tooling/checks/check.mjs --self-test --force --affected main   a lane's gate, before its PR: every break of a suite
//                                               that loads a checker changed since main, else only the breaks whose target file changed
//   node tooling/checks/check.mjs --self-test --force --since origin/main   GitHub's gate: every break of every suite if any
//                                               checker changed, else only the breaks whose target file changed
//   node tooling/checks/check.mjs --list-breaks  one line per break: suite, index, name, expected error, targets
//   node tooling/checks/check.mjs --lock-tokens  add every input and public token the manifests mark to packages/core/src/theme/tokens.lock.json (never removes one)
//   node tooling/checks/check.mjs --lock-names   add every new class, export, shipped file and command to packages/core/src/names.lock.json (never removes one)
//   node tooling/checks/check.mjs --font-link  online: Inter Field pins the Inter file Google's stylesheet serves (release.mjs runs it)
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { repo, builtErrors, selfTest, listBreaks } from "./breaks.mjs";
import { SUITE as repoSuite } from "./repo.mjs";
import { lockNames } from "./names.mjs";
import { SUITE as apps } from "./apps.mjs";
import { SUITE as core, LOCK, lockTokens, fieldFaceLinkErrors } from "../../packages/core/test/check.mjs";
import { SUITE as components } from "../../packages/components/test/check.mjs";
import { SUITE as patterns } from "../../packages/patterns/test/check.mjs";
import { SUITE as tools } from "../../packages/tools/test/check.mjs";
import { SUITE as a2ui } from "../../packages/a2ui/test/check.mjs";
import { SUITE as nowindUi } from "../../packages/nowind-ui/test/check.mjs";

const SUITES = [repoSuite, core, components, patterns, tools, a2ui, nowindUi, apps];

const argv = process.argv;
if (argv.includes("--lock-tokens")) {
  const errors = lockTokens(repo);
  for (const e of errors) console.log(e);
  if (!errors.length) { const l = JSON.parse(readFileSync(join(repo, LOCK), "utf8")); console.log(`${LOCK}: ${l.inputs.length} inputs, ${l.public.length} public, ${l.deprecated.length} deprecated`); }
  process.exitCode = errors.length ? 1 : 0;
} else if (argv.includes("--lock-names")) {
  const built = builtErrors(repo);
  for (const e of built) console.log(e);
  if (!built.length) console.log(lockNames(repo));
  process.exitCode = built.length ? 1 : 0;
} else if (argv.includes("--font-link")) {
  // Online: compare Inter Field's pinned file with the one Google's stylesheet serves today.
  const themeCss = readFileSync(join(repo, "packages/core/src/fonts.css"), "utf8");
  const url = (themeCss.match(/@import url\("(https:\/\/fonts\.googleapis\.com[^"]+)"\)/) || [])[1];
  const res = await fetch(url, { headers: { "user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36" } });
  const errors = res.ok ? fieldFaceLinkErrors(themeCss, await res.text()) : [`packages/core/src/fonts.css: Google's font stylesheet answered ${res.status}. Fix: check the import URL, or the network.`];
  for (const e of errors) console.log(e);
  console.log(`font link: ${errors.length ? "stale" : "Inter Field pins the file Google serves"}`);
  process.exitCode = errors.length ? 1 : 0;
} else if (argv.includes("--list-breaks")) {
  listBreaks(SUITES);
} else if (argv.includes("--self-test")) {
  await selfTest(SUITES, argv);
} else {
  const built = builtErrors(repo);
  const errors = built.length ? built : SUITES.flatMap((s) => s.check(repo, s === repoSuite ? { twice: true } : {}));
  for (const e of errors) console.log(`ERROR ${e}`);
  console.log(`check: ${errors.length} error(s)`);
  process.exitCode = errors.length ? 1 : 0;
}
