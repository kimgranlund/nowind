#!/usr/bin/env node
// The design studio's eval: asks the studio agent (the playground gateway) to draw each prompt in evals/studio/prompts.json,
// draws what it sent in the studio's canvas page (apps/playground/studio/canvas.html, served at /site/playground/studio/) in headless Chromium at each width,
// runs the canvas's type, geometry and layout audits and the tree checks below, screenshots each drawing, and writes one
// record per prompt and seed. A sample passes when it drew a surface that passed the catalog and no audit or tree check
// found anything at any width. Compare two runs to see what a fix improved and what it made worse.
//
// Usage: node evals/studio-eval.mjs run [--prompts a,b] [--seeds n] [--repair n] [--max-turns n] [--label name]
//                                        [--model sonnet-5.6] [--thinking low] [--replay]
//        node evals/studio-eval.mjs compare [runA runB]     the last two runs by default; exits 1 on a regression
//        node evals/studio-eval.mjs --self-test             draws a surface broken four ways and confirms each check fires
//   --seeds      draws per prompt (answers vary; default 1)
//   --repair     rounds of sending the findings back to the agent and drawing again (default 0, as the first drawing)
//   --max-turns  stops before the gateway has been asked more than this many times (default 40): it spends API credits
//   --replay     draws the studio's recorded replay instead of asking the agent: no key, no cost; prompts without a
//                recording are skipped. It tests the harness itself.
// Writes review/eval/<run>/results.jsonl, summary.md and a screenshot per sample and width (review is not committed).
// The browser: $NOWIND_CHROME, else the newest Chromium headless shell in Playwright's cache.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : def; };
const OUT = join(root, "review", "eval");
const STUDIO = join(root, "apps/playground/studio");
const session = JSON.parse(readFileSync(join(STUDIO, "session.json"), "utf8"));
const suite = JSON.parse(readFileSync(join(root, "evals/studio/prompts.json"), "utf8"));

// ---- compare ------------------------------------------------------------------------------------------------------------
if (args[0] === "compare") {
  const runs = existsSync(OUT) ? readdirSync(OUT).filter((d) => existsSync(join(OUT, d, "results.jsonl"))).sort() : [];
  const [a, b] = args[1] && args[2] ? [args[1], args[2]].map((r) => r.replace(/\/+$/, "").split("/").pop()) : runs.slice(-2);
  if (!a || !b) { console.error("compare: needs two runs in review/eval. Fix: run the eval twice, or name two runs."); process.exit(2); }
  const load = (r) => new Map(readFileSync(join(OUT, r, "results.jsonl"), "utf8").trim().split("\n").map(JSON.parse).map((x) => [`${x.id}#${x.seed}`, x]));
  const A = load(a), B = load(b);
  const better = [], worse = [], same = [];
  for (const [k, y] of B) {
    const x = A.get(k); if (!x) continue;
    const d = y.hard - x.hard;
    (y.pass && !x.pass || d < 0 ? better : !y.pass && x.pass || d > 0 ? worse : same).push(`${k}: ${x.hard} → ${y.hard} finding(s)${y.holdout ? " (holdout)" : ""}`);
  }
  const rate = (M, h) => { const xs = [...M.values()].filter((x) => h === undefined || !!x.holdout === h); return xs.length ? `${Math.round(100 * xs.filter((x) => x.pass).length / xs.length)}% of ${xs.length}` : "none"; };
  console.log(`compare ${a} → ${b}`);
  console.log(`  pass rate: ${rate(A)} → ${rate(B)}; fixed against ${rate(A, false)} → ${rate(B, false)}; holdout ${rate(A, true)} → ${rate(B, true)}`);
  for (const [t, xs] of [["better", better], ["worse", worse]]) if (xs.length) console.log(`  ${t} (${xs.length}):\n${xs.map((x) => `    ${x}`).join("\n")}`);
  console.log(`  unchanged: ${same.length}`);
  process.exit(worse.length ? 1 : 0);
}
const selfTest = args.includes("--self-test");
if (args[0] !== "run" && !selfTest) { console.error("studio-eval: say run or compare. Usage is at the top of evals/studio-eval.mjs."); process.exit(2); }

// ---- run ----------------------------------------------------------------------------------------------------------------
const replayMode = args.includes("--replay");
const seeds = Number(opt("seeds", "1")), repairs = Number(opt("repair", "0")), maxTurns = Number(opt("max-turns", "40"));
const model = opt("model", session.composer.model), thinking = opt("thinking", session.composer.thinking);
const want = opt("prompts", "");
const prompts = suite.prompts.filter((p) => !want || want.split(",").includes(p.id));
const recorded = replayMode ? readFileSync(join(STUDIO, "replay.jsonl"), "utf8").trim().split("\n").map(JSON.parse) : [];
const runId = `${new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19)}${opt("label", "") ? `-${opt("label")}` : ""}${replayMode ? "-replay" : ""}`;
const dir = join(OUT, runId);
mkdirSync(dir, { recursive: true });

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
async function probe(port) {
  try { const r = await fetch(`http://localhost:${port}/site/index.html`, { method: "HEAD" }); return r.ok && decodeURIComponent(r.headers.get("x-nowind-root") || "") === root ? "ours" : "other"; } catch { return "none"; }
}
let chrome = null, server = null;
process.on("exit", () => { try { chrome?.kill(); } catch {} try { server?.kill(); } catch {} });
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => process.exit(130));

// The agent: one turn through the gateway, read as the JSON lines it streams. Returns the last surface it drew.
let turns = 0;
async function agent(base, messages) {
  if (++turns > maxTurns) throw new Error(`stopped at --max-turns ${maxTurns}`);
  const started = Date.now();
  const res = await fetch(`${base}/api/playground/studio/chat`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ model, thinking, messages, context: { sources: session.context.sources } }) });
  if (!res.ok) { const j = await res.json().catch(() => ({})); throw new Error(j.code === "no-key" ? "the gateway has no key: set NOWIND_ANTHROPIC_API_KEY, or use --replay" : j.error || `gateway answered ${res.status}`); }
  let text = "", ui = null, tokens = 0, error = null, buf = "", catalogFails = 0, catalogDetail = "";
  for await (const chunk of res.body) {
    buf += Buffer.from(chunk).toString("utf8");
    let nl;
    while ((nl = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, nl); buf = buf.slice(nl + 1);
      if (!line.trim()) continue;
      const e = JSON.parse(line);
      if (e.type === "delta") text += e.text;
      else if (e.type === "ui") ui = e;
      else if (e.type === "complete") tokens = e.tokens;
      else if (e.type === "step" && /token limit$/.test(e.detail || "")) error = "the answer stopped at the token limit before a surface was drawn";
      else if (e.type === "error") error = e.message;
      else if (e.type === "step" && e.status === "failed" && /catalog/.test(e.label)) { catalogFails++; catalogDetail = e.detail || ""; }
    }
  }
  return { text, ui, tokens, error, catalogFails, catalogDetail, seconds: (Date.now() - started) / 1000 };
}

// Tree checks: what the A2UI tree says, before anything is drawn.
// One primary action per region: a surface's regions are its Regions, Sections, Cards and overlays (an app shell's
// sidebar and its reading pane each may have one), or the surface itself.
const REGIONS = new Set(["Region", "Section", "Card", "Modal", "Drawer", "Popover"]);
function treeChecks(components) {
  const out = [], byId = new Map(components.map((c) => [c.id, c])), parent = new Map();
  for (const c of components) for (const k of [].concat(c.children || [], c.child || [], c.trigger || [], c.content || [])) if (typeof k === "string") parent.set(k, c.id);
  const regionOf = (id) => { for (let p = parent.get(id); p; p = parent.get(p)) if (REGIONS.has(byId.get(p)?.component)) return p; return "the surface"; };
  const count = {};
  for (const c of components) if (c.component === "Button" && c.tone === "primary") { const r = regionOf(c.id); count[r] = (count[r] || 0) + 1; }
  for (const [r, n] of Object.entries(count)) if (n > 1) out.push({ audit: "tree", rule: "one-primary", detail: `${n} primary buttons in ${r}` });
  return out;
}

// In the canvas page: checks the audits don't make, because they need the drawing's own box.
const CANVAS_CHECKS = `(() => {
  const out = [], root = document.querySelector("[data-root]");
  for (const e of root.querySelectorAll("*")) {
    const c = getComputedStyle(e);
    if (/hidden|clip/.test(c.overflowX + c.overflowY) && !/auto|scroll/.test(c.overflowX + c.overflowY) && (e.scrollWidth > e.clientWidth + 2 || e.scrollHeight > e.clientHeight + 2) && !e.matches(".truncate, .line-clamp-1, .line-clamp-2, .line-clamp-3, img, video, [class*=aspect-]") && !e.closest(".sr-only, .table-stack > thead")) {
      out.push({ audit: "canvas", rule: "clipped", detail: e.tagName.toLowerCase() + "." + [...e.classList].slice(0, 4).join(".") + " hides " + Math.max(e.scrollWidth - e.clientWidth, e.scrollHeight - e.clientHeight) + "px of its content" });
    }
  }
  return out;
})()`;

async function main() {
  let port = 8765, state = await probe(port);
  while (state === "other" && port < 8799) state = await probe(++port);
  if (state === "other") { console.error("studio-eval: ports 8765-8799 all serve something else. Fix: stop one of those servers."); process.exit(2); }
  const base = `http://localhost:${port}`;
  if (state === "none") {
    server = spawn(process.execPath, [join(root, "apps/playground/serve.mjs"), String(port)], { stdio: "ignore" });
    for (let i = 0; i < 50 && (await probe(port)) !== "ours"; i++) await new Promise((r) => setTimeout(r, 100));
  }
  const bin = chromePath();
  if (!bin) { console.error("studio-eval: no Chromium found. Fix: set NOWIND_CHROME, or run `npx playwright install chromium-headless-shell`."); process.exit(2); }
  chrome = spawn(bin, ["--headless", "--remote-debugging-port=0", "--no-first-run", "--hide-scrollbars", "--force-color-profile=srgb", "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
  const wsUrl = await new Promise((res, rej) => {
    let buf = "";
    chrome.stderr.on("data", (d) => { buf += d; const m = buf.match(/DevTools listening on (ws:\/\/\S+)/); if (m) res(m[1]); });
    chrome.on("exit", () => rej(new Error("Chromium exited before it listened")));
  });
  const ws = new WebSocket(wsUrl);
  await new Promise((r) => ws.addEventListener("open", r, { once: true }));
  let id = 0; const waiting = new Map(), listeners = [];
  ws.addEventListener("message", (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && waiting.has(msg.id)) { const { res, rej } = waiting.get(msg.id); waiting.delete(msg.id); msg.error ? rej(new Error(msg.error.message)) : res(msg.result); }
    else [...listeners].forEach((l) => l(msg));
  });
  const send = (method, params = {}, sessionId) => new Promise((res, rej) => { const i = ++id; waiting.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params, sessionId })); });
  const { targetId } = await send("Target.createTarget", { url: "about:blank" });
  const { sessionId: s } = await send("Target.attachToTarget", { targetId, flatten: true });
  await send("Page.enable", {}, s); await send("Runtime.enable", {}, s);
  const ev = async (expression) => { const { result, exceptionDetails } = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true }, s); if (exceptionDetails) throw new Error(exceptionDetails.exception?.description?.split("\n")[0] || exceptionDetails.text); return result.value; };
  const loaded = () => new Promise((r) => { const l = (m) => { if (m.method === "Page.loadEventFired" && m.sessionId === s) { listeners.splice(listeners.indexOf(l), 1); r(); } }; listeners.push(l); });

  // Draw a surface at one width, open its first dialog so the shot and the checks see it, and read what the checks find;
  // the canvas page is loaded fresh each time.
  async function render(messages, width, shot) {
    await send("Emulation.setDeviceMetricsOverride", { width, height: 900, deviceScaleFactor: 1, mobile: width < 768 }, s);
    const l = loaded(); await send("Page.navigate", { url: `${base}/site/playground/studio/canvas.html` }, s); await l;
    await ev(`(async () => { for (let i = 0; i < 100 && !window.canvasReady; i++) await new Promise((r) => setTimeout(r, 100)); await document.fonts.ready; return 1; })()`);
    const errors = await ev(`(async () => { const errs = []; window.draw(${JSON.stringify(messages)}, { onError: (e) => errs.push(...e) }); await document.fonts.ready; await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); return errs; })()`);
    await ev(`(async () => { const d = document.querySelector("[data-root] dialog:not([open])"); if (d) { d.showModal(); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); await Promise.all(document.getAnimations().map((a) => a.finished.catch(() => 0))); } return 1; })()`);
    const audits = await ev(`window.audit().flatMap((r) => r.findings.map((f) => ({ audit: r.id, rule: f.rule || r.id, detail: [f.detail, f.where].filter(Boolean).join(" · ") })))`);
    const canvas = await ev(CANVAS_CHECKS);
    const { cssContentSize } = await send("Page.getLayoutMetrics", {}, s);
    const { data } = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true, clip: { x: 0, y: 0, width, height: Math.min(6000, Math.ceil(cssContentSize.height)), scale: 1 } }, s);
    writeFileSync(shot, Buffer.from(data, "base64"));
    return [...errors.map((e) => ({ audit: "catalog", rule: "catalog", detail: String(e) })), ...audits, ...canvas];
  }

  if (selfTest) {
    // A price spaced from its unit (proximity), two primary buttons (one-primary), a box that hides its content (clipped)
    // and a component the catalog doesn't know (catalog).
    const comps = [
      { id: "root", component: "Card", title: "Team", children: ["p", "u", "a", "b", "box", "x"] },
      { id: "p", component: "Text", text: "€12", variant: "title" }, { id: "u", component: "Text", text: "per seat a month", variant: "supporting" },
      { id: "a", component: "Button", label: "Buy", tone: "primary" }, { id: "b", component: "Button", label: "Also buy", tone: "primary" },
      { id: "box", component: "Text", text: "A line far too long to fit in the box it was given, so it overflows" },
      { id: "x", component: "Nonsense" },
    ];
    const msgs = [{ createSurface: { surfaceId: "t", catalogId: "nowind" } }, { updateComponents: { surfaceId: "t", components: comps } }];
    const found = [...treeChecks(comps), ...(await render(msgs, 768, join(dir, "self-test.png")))];
    const clip = await (async () => { await ev(`(() => { const d = document.createElement("div"); d.className = "overflow-hidden h-6"; d.innerHTML = "<p>one</p><p>two</p><p>three</p>"; document.querySelector("[data-root]").append(d); return 1; })()`); return ev(CANVAS_CHECKS); })();
    found.push(...clip);
    let missed = 0;
    for (const rule of ["proximity", "one-primary", "clipped", "catalog"]) { const ok = found.some((f) => f.rule === rule); if (!ok) missed++; console.log(`${ok ? "PASS" : "FAIL"}  self-test "${rule}" ${ok ? "caught" : "missed"}`); }
    console.log(missed ? "studio-eval self-test: a break was missed" : "studio-eval self-test: every break was caught");
    process.exit(missed ? 1 : 0);
  }
  const widths = suite.widths;
  const results = [];
  const write = () => writeFileSync(join(dir, "results.jsonl"), results.map((r) => JSON.stringify(r)).join("\n") + "\n");
  outer: for (const p of prompts) {
    for (let seed = 1; seed <= seeds; seed++) {
      const rec = { id: p.id, kind: p.kind, holdout: !!p.holdout, seed, model: replayMode ? "replay" : model, thinking, rounds: [] };
      let messages = [{ role: "user", content: p.prompt }];
      try {
        for (let round = 0; round <= repairs; round++) {
          let got;
          if (replayMode) {
            const r = recorded.find((x) => x.prompt === p.prompt);
            if (!r) { rec.skipped = "no recording"; break; }
            const ui = r.events.find((e) => e.type === "ui");
            got = { text: r.events.filter((e) => e.type === "delta").map((e) => e.text).join(""), ui, tokens: r.events.find((e) => e.type === "complete")?.tokens || 0, error: null, catalogFails: 0, seconds: 0 };
          } else got = await agent(base, messages);
          const r = { round, tokens: got.tokens, seconds: got.seconds, catalogFails: got.catalogFails, ...(got.catalogDetail && !got.ui ? { catalogDetail: got.catalogDetail } : {}), error: got.error, findings: [] };
          if (!got.ui) { r.text = got.text.slice(0, 2000); r.findings.push({ audit: "surface", rule: "no-surface", detail: got.error || "the agent answered without drawing" }); }
          else {
            const comps = got.ui.messages.find((m) => m.updateComponents)?.updateComponents.components || [];
            r.surfaceId = got.ui.surfaceId; r.components = comps.length; r.messages = got.ui.messages;
            r.findings.push(...treeChecks(comps));
            // A drawing the runtime can't render is a finding of its own, with the surface kept to reproduce it.
            for (const w of widths) {
              try { for (const f of await render(got.ui.messages, w, join(dir, `${p.id}-${seed}-r${round}-${w}.png`))) r.findings.push({ ...f, width: w }); }
              catch (e) { r.findings.push({ audit: "surface", rule: "render-error", detail: String(e.message || e), width: w }); }
            }
          }
          rec.rounds.push(r);
          const distinct = [...new Set(r.findings.map((f) => `${f.rule}: ${f.detail}`))];
          if (!distinct.length || round === repairs || replayMode || !got.ui) break;
          messages = [...messages,
            { role: "assistant", content: [got.text, `[Drew surface ${got.ui.surfaceId}: ${JSON.stringify(got.ui.messages.find((m) => m.updateComponents)?.updateComponents.components)}]`].filter(Boolean).join("\n\n").slice(0, 19000) },
            { role: "user", content: `The canvas checks found ${distinct.length} problem(s) in surface ${got.ui.surfaceId}. Redraw the same surface with render_ui so none remain; keep everything else as it is.\n${distinct.slice(0, 20).map((d) => `- ${d}`).join("\n")}` }];
        }
      } catch (e) {
        rec.error = String(e.message || e);
        if (/max-turns|no key/.test(rec.error)) { console.error(`studio-eval: ${rec.error}`); if (rec.rounds.length) results.push(finish(rec)); break outer; }
      }
      if (rec.skipped) continue;
      results.push(finish(rec)); write();
      const last = rec.rounds.at(-1);
      console.log(`${rec.pass ? "PASS" : "FAIL"}  ${p.id}#${seed}${p.holdout ? " (holdout)" : ""}: ${rec.hard} finding(s) at the last round${rec.rounds.length > 1 ? `, ${rec.first} at the first` : ""}${last?.tokens ? `, ${last.tokens} tokens` : ""}`);
    }
  }
  write();
  writeFileSync(join(dir, "summary.md"), summary(results));
  console.log(`\nstudio-eval: ${results.filter((r) => r.pass).length} of ${results.length} passed, ${turns} gateway turn(s). Report: review/eval/${runId}/summary.md`);
  process.exit(0);
}

function finish(rec) {
  const hard = (r) => r ? r.findings.length : 1;
  rec.first = hard(rec.rounds[0]); rec.hard = hard(rec.rounds.at(-1));
  rec.pass = !rec.error && rec.rounds.length > 0 && rec.hard === 0;
  rec.tokens = rec.rounds.reduce((n, r) => n + (r.tokens || 0), 0);
  return rec;
}

function summary(results) {
  const pct = (xs) => xs.length ? `${Math.round(100 * xs.filter((x) => x.pass).length / xs.length)}% (${xs.filter((x) => x.pass).length} of ${xs.length})` : "none";
  const firstPass = (xs) => xs.length ? `${Math.round(100 * xs.filter((x) => x.first === 0).length / xs.length)}%` : "none";
  const rules = {};
  for (const r of results) for (const f of r.rounds.at(-1)?.findings || []) (rules[`${f.audit}: ${f.rule}`] ||= new Set()).add(r.id);
  const kinds = [...new Set(results.map((r) => r.kind))];
  return [
    `# Studio eval: ${runId}`, "",
    `Model ${replayMode ? "replay" : `${model}, thinking ${thinking}`}; ${seeds} seed(s); ${repairs} repair round(s); widths ${suite.widths.join(", ")}.`, "",
    `- Pass rate: ${pct(results)}; first drawing alone: ${firstPass(results)}`,
    `- Fixed against: ${pct(results.filter((r) => !r.holdout))}; holdout: ${pct(results.filter((r) => r.holdout))}`,
    `- Tokens: ${results.reduce((n, r) => n + r.tokens, 0)}; gateway turns: ${turns}`, "",
    "## By kind", "", ...kinds.map((k) => `- ${k}: ${pct(results.filter((r) => r.kind === k))}`), "",
    "## Failure tags (prompts that end with each)", "",
    ...Object.entries(rules).sort((a, b) => b[1].size - a[1].size).map(([k, v]) => `- ${k}: ${v.size} (${[...v].join(", ")})`), "",
    "## Samples", "",
    ...results.map((r) => `- ${r.pass ? "pass" : "FAIL"} ${r.id}#${r.seed}${r.holdout ? " (holdout)" : ""}: ${r.hard} finding(s)${r.error ? `, error: ${r.error}` : ""}${(r.rounds.at(-1)?.findings || []).slice(0, 3).map((f) => `\n  - ${f.width ? `${f.width}px ` : ""}${f.audit} ${f.rule}: ${f.detail.slice(0, 160)}`).join("")}`),
    "",
  ].join("\n");
}

main().catch((e) => { console.error(`studio-eval: ${e.message}`); process.exit(1); });
