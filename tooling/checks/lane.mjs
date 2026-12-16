#!/usr/bin/env node
// The lane gate: whether a pull request may merge yet, from its live state. Usage:
//   node tooling/checks/lane.mjs <pr.json> <files.txt>   pr.json is GET /repos/{owner}/{repo}/pulls/{n}, files.txt one
//                                                        changed path per line; prints the decision, exits 1 when the PR
//                                                        may not merge yet
//   node tooling/checks/lane.mjs --self-test             run CASES and confirm each decision
// .github/workflows/lane.yml runs it (from main, pull_request_target) on every PR event, with a renamed file's old path in
// files.txt too, as the required check lane (.github/rulesets/main.json), and
// tooling/checks/repo.mjs runs CASES. The lanes and the merge rules are in AGENTS.md, Lanes and merging.
import { readFileSync } from "node:fs";
import { isMain } from "./breaks.mjs";

export const LANES = ["quick", "standard", "deep"];

// A quick PR changes at most this many files, CHANGELOG.md and the contracts that describe it included.
export const QUICK_FILES = 4;

// Paths whose change waits for the owner's human-ok label, whatever the lane says.
export const HUMAN_PATHS = [
  [/^\.github\//, "CI, merge rules and workflows"],
  [/^\.claude\//, "Claude Code's permissions and agents"],
  [/(^|\/)package\.json$/, "what a package ships"],
  [/^package-lock\.json$/, "the lockfile"],
  [/^tooling\/release\//, "the release"],
  [/^tooling\/checks\/lane\.mjs$/, "the lane gate"],
  [/^packages\/core\/src\/theme\/tokens\.lock\.json$/, "the public token interface"],
];

export const LABELS = { human: "needs-human", ok: "human-ok", hold: "hold" };

// { body, labels, files, draft } -> { lane, reviewed, human: [reasons], errors: [why it may not merge yet] }
export function decide({ body = "", labels = [], files = [], draft = false }) {
  const errors = [], human = [];
  const text = (body || "").replace(/<!--[\s\S]*?-->/g, "");
  const lane = (/^Lane:\s*`?(\w+)/mi.exec(text)?.[1] || "").toLowerCase();
  const reviewed = /^Review:\s*`?pass\b/mi.test(text);
  if (!LANES.includes(lane)) errors.push(`no lane: the body needs a line "Lane: ${LANES.join(" | ")}" (.github/pull_request_template.md)`);
  if (lane === "quick" && files.length > QUICK_FILES) errors.push(`${files.length} files is more than a quick PR (${QUICK_FILES}); make it standard`);
  if ((lane === "standard" || lane === "deep") && !reviewed) errors.push(`a ${lane} PR waits for its review: the body needs "Review: pass" (AGENTS.md, Lanes and merging)`);
  if (lane === "deep") human.push("the deep lane");
  for (const f of files) for (const [re, why] of HUMAN_PATHS) if (re.test(f) && !human.includes(`${why} (${f})`)) human.push(`${why} (${f})`);
  if (human.length && !labels.includes(LABELS.ok)) errors.push(`needs the owner: ${human.join("; ")}; the ${LABELS.ok} label approves it`);
  if (labels.includes(LABELS.hold)) errors.push(`held: the ${LABELS.hold} label stops the merge`);
  if (draft) errors.push("a draft PR doesn't merge");
  return { lane, reviewed, human, errors };
}

// Each case: a name, the PR, and the error phrases it must give (none: it may merge). Negative controls included.
const PR = (lane, review, files, labels = [], extra = "") => ({ body: `${extra}Lane: ${lane}\nReview: ${review}\n`, labels, files });
export const CASES = [
  ["quick one-file fix merges", PR("quick", "none", ["apps/docs/docs/colors.html", "CHANGELOG.md"]), []],
  ["no lane line", { body: "A fix.", labels: [], files: ["README.md"] }, ["no lane"]],
  ["a lane in a comment only", { body: "<!-- Lane: quick -->", labels: [], files: ["README.md"] }, ["no lane"]],
  ["an unknown lane", PR("fast", "none", ["README.md"]), ["no lane"]],
  ["quick too big", PR("quick", "none", ["a.mjs", "b.mjs", "c.mjs", "d.mjs", "CHANGELOG.md"]), ["more than a quick PR"]],
  ["standard without review", PR("standard", "pending", ["packages/tools/src/lint.mjs"]), ["waits for its review"]],
  ["standard reviewed merges", PR("standard", "pass (fable)", ["packages/tools/src/lint.mjs"]), []],
  ["deep reviewed waits for the owner", PR("deep", "pass", ["packages/a2ui/src/kernel.mjs"]), ["needs the owner: the deep lane"]],
  ["deep reviewed and approved merges", PR("deep", "pass", ["packages/a2ui/src/kernel.mjs"], ["human-ok"]), []],
  ["a workflow change in a quick PR", PR("quick", "none", [".github/workflows/ci.yml"]), ["CI, merge rules and workflows"]],
  ["a package manifest", PR("standard", "pass", ["packages/tools/package.json"]), ["what a package ships"]],
  ["the token lock", PR("standard", "pass", ["packages/core/src/theme/tokens.lock.json"]), ["the public token interface"]],
  ["the lane gate itself", PR("standard", "pass", ["tooling/checks/lane.mjs"]), ["the lane gate"]],
  ["a file moved out of an owner's path", PR("quick", "none", ["tooling/scripts/release.mjs", "tooling/release/release.mjs"]), ["the release"]],
  ["held", PR("quick", "none", ["README.md"], ["hold"]), ["held"]],
  ["draft", { ...PR("quick", "none", ["README.md"]), draft: true }, ["a draft PR"]],
];

export function selfTest() {
  const errors = [];
  for (const [name, pr, want] of CASES) {
    const got = decide(pr).errors;
    if (!want.length && got.length) errors.push(`tooling/checks/lane.mjs: case "${name}" may merge, but decide says ${got.join("; ")}`);
    for (const w of want) if (!got.some((e) => e.includes(w))) errors.push(`tooling/checks/lane.mjs: case "${name}" should say "${w}", but decide says ${got.length ? got.join("; ") : "it may merge"}`);
  }
  return errors;
}

if (isMain(import.meta.url)) {
  if (process.argv[2] === "--self-test") {
    const errors = selfTest();
    for (const e of errors) console.log(e);
    console.log(`lane: ${CASES.length} cases, ${errors.length} error(s)`);
    process.exit(errors.length ? 1 : 0);
  }
  const [prFile, filesFile] = process.argv.slice(2);
  if (!prFile || !filesFile) { console.log("usage: node tooling/checks/lane.mjs <pr.json> <files.txt> | --self-test"); process.exit(2); }
  const pr = JSON.parse(readFileSync(prFile, "utf8"));
  const files = readFileSync(filesFile, "utf8").split("\n").map((l) => l.trim()).filter(Boolean);
  const d = decide({ body: pr.body, labels: (pr.labels || []).map((l) => l.name), files, draft: pr.draft });
  console.log(`lane: ${d.lane || "none"}; review: ${d.reviewed ? "pass" : "not yet"}; needs the owner: ${d.human.length ? d.human.join("; ") : "no"}`);
  for (const e of d.errors) console.log(`lane: ${e}`);
  if (process.env.GITHUB_OUTPUT) {
    const { appendFileSync } = await import("node:fs");
    appendFileSync(process.env.GITHUB_OUTPUT, `human=${d.human.length ? "true" : "false"}\n`);
  }
  process.exit(d.errors.length ? 1 : 0);
}
