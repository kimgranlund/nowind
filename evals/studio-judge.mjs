#!/usr/bin/env node
// The studio eval's judged score: a model looks at the last round's screenshots of each sample in an eval run and scores
// it on a rubric (fit, hierarchy, spacing, alignment, polish, phone), naming the worst problems and where they are. The
// audits measure rules; the judge reads the drawing as a designer would, to catch what passes every rule and still looks
// wrong. Advisory: it never fails, until its scores have been checked against a person's (sheet.html is for that).
//
// Usage: node evals/studio-judge.mjs [run] [--prompts a,b] [--model claude-fable-5-2] [--effort high]
//   run        a folder in review/eval (the newest with results.jsonl by default)
// Writes judge.jsonl, judge.md and sheet.html (every sample's screenshots beside its scores) into the run's folder.
// Spends API credits: the key comes from ANTHROPIC_API_KEY, or .env at the repository root. It is the judge's own,
// apart from the playground's (NOWIND_ANTHROPIC_API_KEY), which only answers chats.
// The 1280px screenshot is cut into tiles 1000px tall in headless Chromium, so the API does not shrink a long page past
// reading; the browser is found as studio-eval.mjs finds it.
import { spawn } from "node:child_process";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : def; };
const OUT = join(root, "review", "eval");
const model = opt("model", "claude-fable-5-2"), effort = opt("effort", "high");
const PRICE = { "claude-fable-5-2": [8, 40], "claude-opus-5-5": [4, 20], "claude-sonnet-5-5": [2, 10] }[model];
const MAX_TILES = 5, TILE = 1000;

const runs = existsSync(OUT) ? readdirSync(OUT).filter((d) => existsSync(join(OUT, d, "results.jsonl"))).sort() : [];
const runArg = args[0] && !args[0].startsWith("--") ? args[0].replace(/\/+$/, "").split("/").pop() : runs.at(-1);
if (!runArg || !existsSync(join(OUT, runArg, "results.jsonl"))) { console.error("studio-judge: no eval run to judge. Fix: run `node evals/studio-eval.mjs run` first, or name a run in review/eval."); process.exit(2); }
const dir = join(OUT, runArg);
const suite = JSON.parse(readFileSync(join(root, "evals/studio/prompts.json"), "utf8"));
const promptOf = new Map(suite.prompts.map((p) => [p.id, p.prompt]));
const want = opt("prompts", "");
const records = readFileSync(join(dir, "results.jsonl"), "utf8").trim().split("\n").map(JSON.parse).filter((r) => !want || want.split(",").includes(r.id));

function env() {
  const vars = { ...process.env }, file = join(root, ".env");
  if (existsSync(file)) for (const line of readFileSync(file, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !(m[1] in process.env)) vars[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
  return vars;
}
const vars = env();
if (!vars.ANTHROPIC_API_KEY) { console.error("studio-judge: no ANTHROPIC_API_KEY. Fix: set it, or put it in .env at the repository root."); process.exit(2); }

const RUBRIC = `You judge drawings made by the Nowind design studio's agent. Nowind is a plain-CSS design system: warm sand greys, charcoal main buttons, an orange accent for focus, links and live states, Paper Mono on controls with Inter to read, squarish corners that nest, a 4px spacing unit. The agent was given a short brief and drew a screen or a page; you see it at 1280px wide (in tiles, top to bottom) and at 375px wide (a phone).

Automated checks have already passed this drawing: nothing overflows, sizes and spacings sit on the scale, text keeps a gutter. Your job is what they cannot see: whether a senior product designer would ship it. Be strict. A drawing that is merely tidy is a 3, not a 4.

Score each criterion from 1 to 5:
- fit: it answers the brief with real, specific content (names, numbers, copy that fits the product), nothing missing that the brief implies and nothing padded in.
- hierarchy: one clear place to look first, headings that rank, a primary action that stands out and only one per region.
- spacing: related things close, groups apart, a steady rhythm; nothing cramped, nothing floating in empty space, no band or card that is mostly air.
- alignment: shared start edges, columns that line up, controls of one height in a row, nothing ragged or off by a few pixels.
- polish: nothing broken or amateur: no wrapped labels or times, no orphaned words, no empty or stretched boxes, no odd icon placement, no default-looking leftovers.
- phone: the 375px drawing works on its own: one column where it should be, nothing squeezed, nothing hidden that matters.
1 is broken, 2 is poor, 3 is acceptable, 4 is good, 5 is what a design team would show off.

Then give overall, 1 to 10, as your judgement of the whole, not an average. Give a one-sentence verdict, and up to five issues, worst first: where it is (the part, and the width if it shows at one width only), what is wrong, and the fix in Nowind's terms (a component, its props or its layout).`;

const SCHEMA = {
  type: "object", additionalProperties: false, required: ["scores", "overall", "verdict", "issues"],
  properties: {
    scores: { type: "object", additionalProperties: false, required: ["fit", "hierarchy", "spacing", "alignment", "polish", "phone"],
      properties: Object.fromEntries(["fit", "hierarchy", "spacing", "alignment", "polish", "phone"].map((k) => [k, { type: "integer" }])) },
    overall: { type: "integer" },
    verdict: { type: "string" },
    issues: { type: "array", items: { type: "object", additionalProperties: false, required: ["where", "problem", "fix"], properties: { where: { type: "string" }, problem: { type: "string" }, fix: { type: "string" } } } },
  },
};

// The browser, only to cut a tall screenshot into tiles.
function chromePath() {
  if (process.env.NOWIND_CHROME) return process.env.NOWIND_CHROME;
  const cache = join(homedir(), process.platform === "darwin" ? "Library/Caches/ms-playwright" : ".cache/ms-playwright");
  if (!existsSync(cache)) return null;
  const shells = readdirSync(cache).filter((n) => n.startsWith("chromium_headless_shell-")).sort((a, b) => Number(b.split("-")[1]) - Number(a.split("-")[1]));
  for (const s of shells) for (const d of readdirSync(join(cache, s))) {
    const bin = join(cache, s, d, process.platform === "win32" ? "chrome-headless-shell.exe" : "chrome-headless-shell");
    if (existsSync(bin)) return bin;
  }
  return null;
}
let chrome = null;
process.on("exit", () => { try { chrome?.kill(); } catch {} });
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => process.exit(130));

async function browser() {
  const bin = chromePath();
  if (!bin) { console.error("studio-judge: no Chromium found. Fix: set NOWIND_CHROME, or run `npx playwright install chromium-headless-shell`."); process.exit(2); }
  chrome = spawn(bin, ["--headless", "--remote-debugging-port=0", "--no-first-run", "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
  const wsUrl = await new Promise((res, rej) => {
    let buf = "";
    chrome.stderr.on("data", (d) => { buf += d; const m = buf.match(/DevTools listening on (ws:\/\/\S+)/); if (m) res(m[1]); });
    chrome.on("exit", () => rej(new Error("Chromium exited before it listened")));
  });
  const ws = new WebSocket(wsUrl);
  await new Promise((r) => ws.addEventListener("open", r, { once: true }));
  let id = 0; const waiting = new Map();
  ws.addEventListener("message", (ev) => { const m = JSON.parse(ev.data); if (m.id && waiting.has(m.id)) { const { res, rej } = waiting.get(m.id); waiting.delete(m.id); m.error ? rej(new Error(m.error.message)) : res(m.result); } });
  const send = (method, params = {}, sessionId) => new Promise((res, rej) => { const i = ++id; waiting.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params, sessionId })); });
  const { targetId } = await send("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
  return async (png, tile) => {
    const expression = `(async () => {
      const img = new Image(); img.src = "data:image/png;base64,${png}"; await img.decode();
      const out = [];
      for (let y = 0; y < img.height && out.length < ${MAX_TILES}; y += ${tile}) {
        const h = Math.min(${tile}, img.height - y), c = document.createElement("canvas"); c.width = img.width; c.height = h;
        c.getContext("2d").drawImage(img, 0, y, img.width, h, 0, 0, img.width, h);
        out.push(c.toDataURL("image/png").split(",")[1]);
      }
      return { tiles: out, height: img.height };
    })()`;
    const { result, exceptionDetails } = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true }, sessionId);
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description || "tiling failed");
    return result.value;
  };
}

async function judge(record, cut) {
  const last = record.rounds.at(-1).round;
  const shot = (w) => join(dir, `${record.id}-${record.seed}-r${last}-${w}.png`);
  if (!existsSync(shot(1280)) || !existsSync(shot(375))) return { error: "no screenshots for its last round" };
  const wide = await cut(readFileSync(shot(1280)).toString("base64"), TILE);
  const phone = await cut(readFileSync(shot(375)).toString("base64"), 3000);
  const image = (data) => ({ type: "image", source: { type: "base64", media_type: "image/png", data } });
  const content = [
    { type: "text", text: `The brief: ${promptOf.get(record.id) || record.id}` },
    { type: "text", text: `At 1280px wide, in ${wide.tiles.length} tile(s) of ${TILE}px, top to bottom${wide.height > TILE * MAX_TILES ? ` (the page is ${wide.height}px tall; the rest is not shown)` : ""}:` },
    ...wide.tiles.map(image),
    { type: "text", text: `At 375px wide${phone.tiles.length > 1 ? `, in ${phone.tiles.length} tiles` : ""}:` },
    ...phone.tiles.map(image),
  ];
  const headers = { "content-type": "application/json", "x-api-key": vars.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" };
  if (vars.ANTHROPIC_WORKSPACE_ID) headers["anthropic-workspace-id"] = vars.ANTHROPIC_WORKSPACE_ID;
  const body = { model, max_tokens: 16000, system: RUBRIC, output_config: { effort, format: { type: "json_schema", schema: SCHEMA } }, messages: [{ role: "user", content }] };
  const res = await fetch("https://api.anthropic.com/v1/messages", { method: "POST", headers, body: JSON.stringify(body) });
  const j = await res.json();
  if (!res.ok) return { error: j.error?.message || `the API answered ${res.status}` };
  const usage = j.usage || {};
  if (j.stop_reason === "refusal") return { error: `refused (${j.stop_details?.category || "no category"})`, usage };
  if (j.stop_reason === "max_tokens") return { error: "stopped at max_tokens", usage };
  const text = (j.content || []).filter((b) => b.type === "text").map((b) => b.text).join("");
  try { return { ...JSON.parse(text), usage }; } catch { return { error: "the answer was not JSON", usage }; }
}

const KEYS = ["fit", "hierarchy", "spacing", "alignment", "polish", "phone"];
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

async function main() {
  const cut = await browser();
  const out = [];
  let tin = 0, tout = 0;
  for (const r of records) {
    const j = await judge(r, cut);
    tin += j.usage?.input_tokens || 0; tout += j.usage?.output_tokens || 0;
    const row = { id: r.id, seed: r.seed, holdout: !!r.holdout, pass: r.pass, round: r.rounds.at(-1).round, ...j };
    out.push(row);
    console.log(j.error ? `ERROR ${r.id}#${r.seed}: ${j.error}` : `${String(j.overall).padStart(2)}/10  ${r.id}#${r.seed}${r.holdout ? " (holdout)" : ""}: ${j.verdict}`);
  }
  writeFileSync(join(dir, "judge.jsonl"), out.map((x) => JSON.stringify(x)).join("\n") + "\n");
  const ok = out.filter((x) => !x.error);
  const mean = (f) => ok.length ? (ok.reduce((a, x) => a + f(x), 0) / ok.length).toFixed(1) : "–";
  const cost = PRICE ? ` (about $${((tin * PRICE[0] + tout * PRICE[1]) / 1e6).toFixed(2)})` : "";
  const md = [
    `# Judged score: ${runArg}`, "",
    `Judge ${model} at effort ${effort}; advisory. ${ok.length} of ${out.length} judged; ${tin} input and ${tout} output tokens${cost}.`, "",
    `Overall ${mean((x) => x.overall)}/10 · ${KEYS.map((k) => `${k} ${mean((x) => x.scores[k])}`).join(" · ")} (of 5)`, "",
    "## Worst first", "",
    ...[...ok].sort((a, b) => a.overall - b.overall).flatMap((x) => [
      `### ${x.overall}/10 ${x.id}#${x.seed}${x.holdout ? " (holdout)" : ""}`, "", x.verdict, "",
      KEYS.map((k) => `${k} ${x.scores[k]}`).join(" · "), "",
      ...x.issues.map((i) => `- **${i.where}**: ${i.problem} Fix: ${i.fix}`), "",
    ]),
    ...out.filter((x) => x.error).map((x) => `- ${x.id}#${x.seed}: ${x.error}`),
  ];
  writeFileSync(join(dir, "judge.md"), md.join("\n") + "\n");
  const card = (x) => `<article class="grid grid-cols-1 lg:grid-cols-[1fr_16rem] gap-6 p-6 rounded-md border border-neutral-3 bg-neutral-1">
  <div class="space-y-4 min-w-0">
    <div class="space-y-1"><h2 class="text-lg font-semibold">${esc(x.id)}#${x.seed}${x.holdout ? ' <span class="text-sm fg-neutral-11">holdout</span>' : ""}</h2><p class="text-sm fg-neutral-11">${esc(promptOf.get(x.id) || "")}</p></div>
    ${x.error ? `<p class="fg-danger-11">${esc(x.error)}</p>` : `<p class="text-base"><strong class="text-2xl font-semibold tabular-nums">${x.overall}/10</strong> ${esc(x.verdict)}</p>
    <p class="text-sm fg-neutral-11 tabular-nums">${KEYS.map((k) => `${k} ${x.scores[k]}`).join(" · ")}</p>
    <ul class="list-disc ps-5 space-y-1 text-sm">${x.issues.map((i) => `<li><strong>${esc(i.where)}</strong>: ${esc(i.problem)} <span class="fg-neutral-11">Fix: ${esc(i.fix)}</span></li>`).join("")}</ul>`}
    <img class="w-full rounded-sm border border-neutral-3" loading="lazy" src="${esc(`${x.id}-${x.seed}-r${x.round}-1280.png`)}" alt="${esc(x.id)} at 1280px">
  </div>
  <img class="w-full rounded-sm border border-neutral-3" loading="lazy" src="${esc(`${x.id}-${x.seed}-r${x.round}-375.png`)}" alt="${esc(x.id)} at 375px">
</article>`;
  writeFileSync(join(dir, "sheet.html"), `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Judged: ${esc(runArg)}</title>
<link rel="stylesheet" href="../../../packages/core/src/fonts.css"><link rel="stylesheet" href="../../../packages/core/dist/nowind.min.css"></head>
<body class="bg-neutral-2 fg-neutral-12"><main class="block container py-12 space-y-8">
<div class="space-y-1"><h1 class="text-3xl font-semibold">Judged: ${esc(runArg)}</h1><p class="fg-neutral-11">${esc(model)} at effort ${esc(effort)}, advisory. Overall ${mean((x) => x.overall)}/10. Worst first.</p></div>
${[...out].sort((a, b) => (a.overall ?? -1) - (b.overall ?? -1)).map(card).join("\n")}
</main></body></html>
`);
  console.log(`\nstudio-judge: overall ${mean((x) => x.overall)}/10 over ${ok.length} sample(s)${cost}. Report: ${join("review/eval", runArg, "judge.md")}; sheet: ${join("review/eval", runArg, "sheet.html")}`);
  process.exit(0);
}
main().catch((e) => { console.error(`studio-judge: ${e.message}`); process.exit(1); });
