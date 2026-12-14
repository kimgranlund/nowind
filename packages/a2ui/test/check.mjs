#!/usr/bin/env node
// The A2UI runtime's checks: a sortable table sorts its cells by value. Usage:
//   node packages/a2ui/test/check.mjs                     check this repository
//   node packages/a2ui/test/check.mjs --self-test [--force] [--since <ref>]   break a copy each way BREAKS lists and confirm each is caught
//   node packages/a2ui/test/check.mjs --list-breaks       one line per break: suite, index, name, expected error, targets
// tooling/checks/check.mjs runs every suite; tooling/checks/breaks.mjs is the harness they share.
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { repo, CHECKERS, isMain, main } from "../../../tooling/checks/breaks.mjs";

export function check(root) {
  const errors = [];
  {
    // A sortable table sorts its cells by what they say: durations by length, figures by size, so a queue sorted by
    // waiting time puts 2 h 40 min above 48 min.
    const probe = `import { compareCells } from ${JSON.stringify(join(root, "packages", "a2ui", "src", "a2ui.js"))};
console.log(JSON.stringify([["48 min", "2 h 40 min", "31 min", "1 h 05 min"], ["\u20ac1.2M", "\u20ac950k", "9", "1,284"], ["99.98%", "100%", "\u22123.5%"]].map((l) => l.sort(compareCells))));`;
    const want = JSON.stringify([["31 min", "48 min", "1 h 05 min", "2 h 40 min"], ["9", "1,284", "\u20ac950k", "\u20ac1.2M"], ["\u22123.5%", "99.98%", "100%"]]);
    try {
      const got = execFileSync("node", ["--input-type=module", "-e", probe], { encoding: "utf8" }).trim();
      if (got !== want) errors.push(`packages/a2ui/src/a2ui.js: a sortable table sorts its cells out of order (${got}, not ${want}). Fix: compareCells, so durations and figures sort by their value.`);
    } catch (e) { errors.push(`packages/a2ui/src/a2ui.js: compareCells couldn't run (${e.message.split("\n")[0]}).`); }
  }
  return errors;
}

// Each break: a name, the file it changes, the change, and a phrase the error it should cause contains.
export const BREAKS = [
  ["table cells sorted as plain text", "packages/components/lib/chart-geometry.mjs", (s) => s.replace("if (x !== null && y !== null) return x - y;", ""), "sorts its cells out of order"],
];

export { CHECKERS };
export const SUITE = { name: "a2ui", file: join(repo, "packages/a2ui/test/check.mjs"), check, BREAKS, CHECKERS };

if (isMain(import.meta.url)) await main(SUITE);
