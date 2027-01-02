#!/usr/bin/env node
// The lane gate: whether a pull request may merge yet, from its live state. Usage:
//   node tooling/checks/lane.mjs <pr.json> <files.txt>   pr.json is GET /repos/{owner}/{repo}/pulls/{n}, files.txt one
//                                                        changed path per line; prints the decision, exits 1 only when
//                                                        the PR has something to fix, not when it waits
//   node tooling/checks/lane.mjs --self-test             run CASES and confirm each decision
// .github/workflows/lane.yml runs it (from main, pull_request_target) on every PR event, with a renamed file's old path in
// files.txt too, and posts state as the required status lane (.github/rulesets/main.json), and
// tooling/checks/repo.mjs runs CASES. The lanes and the merge rules are in AGENTS.md, Lanes and merging.
// It imports only node: modules, so no change elsewhere in the repository can stop it from deciding.
import { appendFileSync, readFileSync, realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const LANES = ["quick", "standard", "deep"];

// A quick PR changes at most this many files, its changelog entry and the contracts that describe it included.
export const QUICK_FILES = 4;

// The smallest lane a path may take (AGENTS.md, Lanes and merging), the first match deciding: deep where the path settles
// it, standard where it depends on the change, so the review judges it. No path waits for the owner.
export const LANE_FLOORS = [
  [/^\.github\//, "deep", "CI, merge rules and workflows"],
  [/^\.claude\//, "deep", "Claude Code's permissions and agents"],
  [/^\.codex\//, "deep", "Codex's settings and agents"],
  [/(^|\/)package\.json$/, "deep", "what a package ships"],
  [/^package-lock\.json$/, "deep", "the lockfile"],
  [/^tooling\/release\//, "deep", "the release"],
  [/^tooling\/checks\/lane\.mjs$/, "deep", "the lane gate"],
  [/^packages\/core\/src\/theme(\.css$|\/.*\.(css|json)$)/, "deep", "a token or a manifest contract"],
  [/^packages\/core\/src\/names\.lock\.json$/, "deep", "a public name"],
  [/^packages\/core\/generated\/theme\/.*\.(css|json)$/, "deep", "a palette's tokens"],
  [/^packages\/a2ui\/src\/kernel\./, "deep", "the A2UI runtime's kernel"],
  [/^packages\/a2ui\/src\//, "standard", "the A2UI runtime"],
  [/^packages\/components\/components\/.*\.json$/, "standard", "a component contract"],
  [/^packages\/patterns\/(patterns|blocks|widgets)\/.*\.json$/, "standard", "a pattern, block or widget tree"],
  [/^packages\/core\/(src\/[^/]+\.(css|js)|examples\/.*)$/, "standard", "code the core package ships"],
  [/^packages\/(components|patterns)\/schema\//, "standard", "a contract schema"],
  [/^packages\/components\/lib\//, "standard", "code the A2UI runtime ships"],
  [/^packages\/tools\/src\//, "standard", "code the tools package ships"],
  [/^packages\/[^/]+\/src\/.*\.([mc]?[jt]s|[jt]sx)$/, "standard", "a script or a type the type check reads"],
  [/^tooling\/build\/.*\.mjs$/, "standard", "a generator, which may write tokens, layers or the build's order"],
  [/^apps\/docs\/build\/templates\.mjs$/, "standard", "a generator"],
  [/^(tsconfig\.json|tooling\/checks\/ambient\.d\.ts)$/, "standard", "what the type check takes as given"],
  [/^(tooling\/checks|packages\/[^/]+\/test)\/.*\.mjs$/, "standard", "a check"],
];

export const LABELS = { hold: "hold" };

// The values of the body's lines that start with key and a colon, in order, without backticks or outer spaces.
const values = (text, key) => [...text.matchAll(new RegExp(`^${key}:(.*)$`, "gmi"))].map((m) => m[1].replaceAll("`", "").trim().toLowerCase());

// The commit a review read: the whole value is "pass (<model>) <sha>", 7 or more hex digits, so neither a hedged verdict
// nor a date in the model's name counts. The only temporary exception ends at 08:00 Pacific on January 2.
const SOL_UNTIL = Date.parse("2027-01-02T16:00:00Z");
const reviewSha = (value, now) => {
  if (now < SOL_UNTIL) {
    const sol = /^pass\s+\(gpt-6\.2-sol\)\s+([0-9a-f]{7,40})$/.exec(value);
    if (sol) return sol[1];
  }
  return /^pass\s+\((?:claude-)?(?:fable|opus|sonnet|haiku)[\w.-]*\)\s+([0-9a-f]{7,40})$/.exec(value)?.[1] || "";
};

// { body, labels, files, draft, head } -> { lane, reviewed, errors: [what to fix], waits: [what it waits for], state }.
// state is the commit status lane.yml posts: only "success" lets the PR merge. "pending" is the normal course of a PR
// (its review, a draft, the hold label), so it blocks the merge without a failed run and its email.
export function decide({ body = "", labels = [], files = [], draft = false, head = "" }, now = Date.now()) {
  const errors = [], waits = [];
  const text = (body || "").replace(/<!--[\s\S]*?-->/g, "");
  // One line each: two that disagree would leave the reader and the gate with different answers.
  const [laneLines, reviewLines] = [values(text, "Lane"), values(text, "Review")];
  const lane = laneLines.length === 1 && LANES.includes(laneLines[0]) ? laneLines[0] : "";
  const sha = reviewLines.length === 1 ? reviewSha(reviewLines[0], now) : "";
  const reviewed = Boolean(sha && head && head.toLowerCase().startsWith(sha));
  if (!lane) errors.push(`no lane: the body needs one line "Lane: ", then one of ${LANES.join(", ")} and nothing else (.github/pull_request_template.md)`);
  if (lane === "quick" && files.length > QUICK_FILES) errors.push(`${files.length} files is more than a quick PR (${QUICK_FILES}); make it standard`);
  if ((lane === "standard" || lane === "deep") && !reviewed) {
    const form = `"Review: pass (<model>) ${(head || "").slice(0, 7) || "<head sha>"}"`;
    // No verdict yet, a fail to act on, or a pass for an older commit is waiting. Anything else was meant as a verdict and
    // can't be read, so it fails: as a wait it would look like any other, and the PR would never merge.
    if (sha) waits.push(`the review passed another commit: a push after the review needs it again, then ${form}`);
    else if (!reviewLines.length || (reviewLines.length === 1 && /^(pending|fail\b.*)?$/.test(reviewLines[0]))) waits.push(`a ${lane} PR waits for its review, then the body's one Review line says ${form} (AGENTS.md, Lanes and merging)`);
    else errors.push(`the Review line can't be read: the body needs one line ${form} and nothing else on it, or "Review: pending"`);
  }
  if (lane) for (const f of files) {
    const floor = LANE_FLOORS.find(([re]) => re.test(f));
    if (floor && LANES.indexOf(lane) < LANES.indexOf(floor[1])) errors.push(`${lane} is too small a lane for ${floor[2]} (${f}); make it ${floor[1]}`);
  }
  if (labels.includes(LABELS.hold)) waits.push(`held: the ${LABELS.hold} label stops the merge`);
  if (draft) waits.push("a draft PR doesn't merge");
  return { lane, reviewed, errors, waits, state: errors.length ? "failure" : waits.length ? "pending" : "success" };
}

// Each case: a name, the PR, and the phrases it must give (none: it may merge). Negative controls included. A phrase in
// WAITS leaves the PR pending, any other fails it.
const WAITS = ["waits for its review", "the review passed another commit", "held", "a draft PR"];
const HEAD = "4f2e08ccd786a4237c816117d2ff6d47fa6e90c4";
const PR = (lane, review, files, labels = [], extra = "") => ({ body: `${extra}Lane: ${lane}\nReview: ${review}\n`, labels, files, head: HEAD });
const cutoff = Date.parse("2027-01-02T08:00:00-08:00");
const solPR = PR("deep", "pass (gpt-6.2-sol) 4f2e08c", ["tooling/checks/lane.mjs"]);
export const CASES = [
  ["SOL just before expiry", solPR, [], cutoff - 1],
  ["SOL at expiry", solPR, ["can't be read"], cutoff],
  ["SOL after expiry", solPR, ["can't be read"], cutoff + 1],
  ["Claude after SOL expires", PR("standard", "pass (fable) 4f2e08c", []), [], cutoff + 1],
  ["SOL on a standard PR", PR("standard", "pass (gpt-6.2-sol) " + HEAD, []), [], cutoff - 1],
  ["SOL on a stale head", { ...solPR, head: "2fb5fc2" }, ["the review passed another commit"], cutoff - 1],
  ["SOL on hold", { ...solPR, labels: ["hold"] }, ["held"], cutoff - 1],
  ["another SOL version", PR("standard", "pass (gpt-6.1-sol) 4f2e08c", []), ["can't be read"], cutoff - 1],
  ["a SOL name with a suffix", PR("standard", "pass (gpt-6.2-sol-test) 4f2e08c", []), ["can't be read"], cutoff - 1],
  ["quick one-file fix merges", PR("quick", "none", ["apps/docs/docs/colors.html", "CHANGELOG.md"]), []],
  ["no lane line", { body: "A fix.", labels: [], files: ["README.md"] }, ["no lane"]],
  ["a lane in a comment only", { body: "<!-- Lane: quick -->", labels: [], files: ["README.md"] }, ["no lane"]],
  ["an unknown lane", PR("fast", "none", ["README.md"]), ["no lane"]],
  ["quick too big", PR("quick", "none", ["a.mjs", "b.mjs", "c.mjs", "d.mjs", "CHANGELOG.md"]), ["more than a quick PR"]],
  ["standard without review", PR("standard", "pending", ["packages/tools/src/lint.mjs"]), ["waits for its review"]],
  ["standard reviewed merges", PR("standard", "pass (fable) 4f2e08c", ["packages/tools/src/lint.mjs"]), []],
  ["standard reviewed with no sha", PR("standard", "pass (fable)", ["packages/tools/src/lint.mjs"]), ["can't be read"]],
  ["a push after the review", PR("standard", "pass (fable) 2fb5fc2", ["packages/tools/src/lint.mjs"]), ["the review passed another commit"]],
  ["a dated model, then the head's sha", PR("standard", "pass (claude-opus-4-20250514) 4f2e08c", ["packages/tools/src/lint.mjs"]), []],
  ["a dated model and no sha", PR("standard", "pass (claude-opus-4-20250514)", ["packages/tools/src/lint.mjs"]), ["can't be read"]],
  ["a dated model, then another commit", PR("standard", "pass (claude-opus-4-20250514) 2fb5fc2", ["packages/tools/src/lint.mjs"]), ["the review passed another commit"]],
  ["a body with CRLF line ends", { body: "Lane: standard\r\nReview: pass (fable) 4f2e08c\r\n", files: ["packages/tools/src/lint.mjs"], head: HEAD }, []],
  ["a token in a quick PR", PR("quick", "none", ["packages/core/src/theme/theme.colors.css", "CHANGELOG.md"]), ["quick is too small a lane for a token"]],
  ["a name lock in a standard PR", PR("standard", "pass (fable) 4f2e08c", ["packages/core/src/names.lock.json"]), ["make it deep"]],
  ["the theme's entry in a standard PR", PR("standard", "pass (fable) 4f2e08c", ["packages/core/src/theme.css"]), ["make it deep"]],
  ["the kernel's types in a standard PR", PR("standard", "pass (fable) 4f2e08c", ["packages/a2ui/src/kernel.d.ts"]), ["make it deep"]],
  ["a manifest contract in a standard PR", PR("standard", "pass (fable) 4f2e08c", ["packages/core/src/theme/theme.geometry.manifest.json"]), ["make it deep"]],
  ["a raw palette in a quick PR", PR("quick", "none", ["packages/core/generated/theme/colors-raw/blue.css"]), ["a palette's tokens"]],
  ["the kernel in a reviewed standard PR", PR("standard", "pass (fable) 4f2e08c", ["packages/a2ui/src/kernel.js"]), ["the A2UI runtime's kernel"]],
  ["a generator in a quick PR", PR("quick", "none", ["tooling/build/utilities.mjs"]), ["make it standard"]],
  ["a generator in a reviewed standard PR merges", PR("standard", "pass (fable) 4f2e08c", ["tooling/build/utilities.mjs"]), []],
  ["the runtime outside its kernel in a quick PR", PR("quick", "none", ["packages/a2ui/src/bridge.js"]), ["make it standard"]],
  ["the docs beside the tokens and the generators merge quick", PR("quick", "none", ["packages/core/src/CONTEXT.md", "packages/core/src/INSTRUCTIONS.md", "tooling/build/INDEX.md"]), []],
  ["deep without review", PR("deep", "pending", ["packages/a2ui/src/kernel.js"]), ["waits for its review"]],
  ["deep reviewed merges", PR("deep", "pass (fable) 4f2e08c", ["packages/a2ui/src/kernel.js"]), []],
  ["a workflow change in a quick PR", PR("quick", "none", [".github/workflows/ci.yml"]), ["CI, merge rules and workflows"]],
  ["a workflow change, deep and reviewed, merges", PR("deep", "pass (fable) 4f2e08c", [".github/workflows/ci.yml"]), []],
  ["the reviewer agent in a standard PR", PR("standard", "pass (fable) 4f2e08c", [".claude/agents/reviewer.md"]), ["Claude Code's permissions and agents"]],
  ["Codex's reviewer agent in a standard PR", PR("standard", "pass (fable) 4f2e08c", [".codex/agents/reviewer.toml"]), ["Codex's settings and agents"]],
  ["the ruleset in a standard PR", PR("standard", "pass (fable) 4f2e08c", [".github/rulesets/main.json"]), ["CI, merge rules and workflows"]],
  ["the lockfile in a standard PR", PR("standard", "pass (fable) 4f2e08c", ["package-lock.json"]), ["the lockfile"]],
  ["the root's package.json in a standard PR", PR("standard", "pass (fable) 4f2e08c", ["package.json"]), ["what a package ships"]],
  ["the release's steps in a quick PR", PR("quick", "none", ["tooling/release/CONTEXT.md"]), ["the release"]],
  ["a package manifest", PR("standard", "pass (fable) 4f2e08c", ["packages/tools/package.json"]), ["what a package ships"]],
  ["the token lock", PR("standard", "pass (fable) 4f2e08c", ["packages/core/src/theme/tokens.lock.json"]), ["make it deep"]],
  ["the lane gate itself", PR("standard", "pass (fable) 4f2e08c", ["tooling/checks/lane.mjs"]), ["the lane gate"]],
  ["a file moved out of a deep path", PR("quick", "none", ["tooling/scripts/release.mjs", "tooling/release/release.mjs"]), ["the release"]],
  ["a component contract in a quick PR", PR("quick", "none", ["packages/components/components/button.json"]), ["a component contract"]],
  ["a contract schema in a quick PR", PR("quick", "none", ["packages/patterns/schema/block.schema.json"]), ["a contract schema"]],
  ["a component schema in a quick PR", PR("quick", "none", ["packages/components/schema/component.schema.json"]), ["a contract schema"]],
  ["a pattern in a quick PR", PR("quick", "none", ["packages/patterns/patterns/settings-section.json"]), ["a pattern, block or widget tree"]],
  ["the fonts in a quick PR", PR("quick", "none", ["packages/core/src/fonts.css"]), ["code the core package ships"]],
  ["the lens in a quick PR", PR("quick", "none", ["packages/core/src/lens.js"]), ["code the core package ships"]],
  ["the brand example in a quick PR", PR("quick", "none", ["packages/core/examples/brand.css"]), ["code the core package ships"]],
  ["the shared renderer in a quick PR", PR("quick", "none", ["packages/components/lib/render.mjs"]), ["code the A2UI runtime ships"]],
  ["the purge in a quick PR", PR("quick", "none", ["packages/tools/src/purge.mjs"]), ["code the tools package ships"]],
  ["the examples' generator in a quick PR", PR("quick", "none", ["apps/docs/build/templates.mjs"]), ["a generator"]],
  ["a check in a quick PR", PR("quick", "none", ["tooling/checks/repo.mjs"]), ["a check"]],
  ["the type check's settings in a quick PR", PR("quick", "none", ["tsconfig.json"]), ["what the type check takes as given"]],
  ["a new type file in a package's source in a quick PR", PR("quick", "none", ["packages/core/src/theme/globals.d.ts"]), ["a script or a type the type check reads"]],
  ["a package's suite in a quick PR", PR("quick", "none", ["packages/core/test/check.mjs"]), ["a check"]],
  ["a docs snippet merges quick", PR("quick", "none", ["apps/docs/build/pattern_docs.mjs", "CHANGELOG.md"]), []],
  ["a hedged verdict", PR("standard", "pass/fail (fable) 4f2e08c", ["packages/tools/src/lint.mjs"]), ["can't be read"]],
  ["a verdict with words after it", PR("standard", "pass? no, fail 4f2e08c", ["packages/tools/src/lint.mjs"]), ["can't be read"]],
  ["a fail, then a pass", PR("standard", "fail (fable) 4f2e08c\nReview: pass (fable) 4f2e08c", ["packages/tools/src/lint.mjs"]), ["can't be read"]],
  ["a pass, then a fail", PR("standard", "pass (fable) 4f2e08c\nReview: fail (fable) 4f2e08c", ["packages/tools/src/lint.mjs"]), ["can't be read"]],
  ["a fail where the model goes", PR("standard", "pass (fail) 4f2e08c", ["packages/tools/src/lint.mjs"]), ["can't be read"]],
  ["a hedge beside the model", PR("standard", "pass (fable, but see the fail below) 4f2e08c", ["packages/tools/src/lint.mjs"]), ["can't be read"]],
  ["a review with no model", PR("standard", "pass 4f2e08c", ["packages/tools/src/lint.mjs"]), ["can't be read"]],
  ["the template's lane choices pasted", PR("quick | standard | deep", "none", ["README.md"]), ["no lane"]],
  ["a failed review waits for the next one", PR("standard", "fail (fable) 4f2e08c", ["packages/tools/src/lint.mjs"]), ["waits for its review"]],
  ["no review line", { body: "Lane: standard\n", files: ["packages/tools/src/lint.mjs"], head: HEAD }, ["waits for its review"]],
  ["a verdict with a full stop", PR("standard", "pass (fable) 4f2e08c.", ["packages/tools/src/lint.mjs"]), ["can't be read"]],
  ["none on a standard PR", PR("standard", "none", ["packages/tools/src/lint.mjs"]), ["can't be read"]],
  ["two lane lines", PR("quick\nLane: deep", "none", ["README.md"]), ["no lane"]],
  ["held", PR("quick", "none", ["README.md"], ["hold"]), ["held"]],
  ["draft", { ...PR("quick", "none", ["README.md"]), draft: true }, ["a draft PR"]],
  ["a draft in too small a lane fails", { ...PR("quick", "none", ["package.json"]), draft: true }, ["a draft PR", "make it deep"]],
];

export function selfTest() {
  const errors = [];
  for (const [name, pr, want, now] of CASES) {
    const d = decide(pr, now), got = [...d.errors, ...d.waits];
    const state = !want.length ? "success" : want.every((w) => WAITS.includes(w)) ? "pending" : "failure";
    if (d.state !== state) errors.push(`tooling/checks/lane.mjs: case "${name}" should be ${state}, but decide says ${d.state}`);
    if (!want.length && got.length) errors.push(`tooling/checks/lane.mjs: case "${name}" may merge, but decide says ${got.join("; ")}`);
    for (const w of want) if (!got.some((e) => e.includes(w))) errors.push(`tooling/checks/lane.mjs: case "${name}" should say "${w}", but decide says ${got.length ? got.join("; ") : "it may merge"}`);
  }
  return errors;
}

// Run as a script, compared by real path (a temporary copy may sit behind a symlink).
const main = Boolean(process.argv[1]) && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
if (main) {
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
  const d = decide({ body: pr.body, labels: (pr.labels || []).map((l) => l.name), files, draft: pr.draft, head: pr.head?.sha || "" });
  console.log(`lane: ${d.lane || "none"}; review: ${d.reviewed ? "pass" : "not yet"}`);
  const reasons = [...d.errors, ...d.waits];
  for (const e of reasons) console.log(`lane: ${e}`);
  // A path is part of a reason and may hold any character, so the description is one line; GitHub takes 140 characters.
  const description = (reasons[0] || "may merge").replace(/[\r\n]+/g, " ").slice(0, 140);
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `state=${d.state}\ndescription=${description}\n`);
  process.exit(d.errors.length ? 1 : 0);
}
