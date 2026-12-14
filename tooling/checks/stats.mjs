#!/usr/bin/env node
// Statistical review (prototype): learns the system's norms from the rendered examples instead of checking hand-written
// rules, and ranks what is rare for its kind. Advisory: it never fails a run.
//
// Usage: node tooling/checks/stats.mjs [--pages site/components.html | all] [--widths 375,1280] [--roots 12,16,18] [--top 25]
//        node tooling/checks/stats.mjs --self-test   plants three breaks in the showcase (an off-rung button, a half-unit indent,
//                                             a p-10 card) and confirms each is found, and that a contract's value (the
//                                             choice cards' p-4) and a container level (a dialog's p-8) are not
//
// 1. Collect: every painted or padded box in the page's main region, at each width and root, measured in units of
//    --spacing (0.25 × the scope's F), so the renders stack into one sample.
// 2. Kind: what the element is (tag, role, painted surface, chip, icon-only), never its geometry classes, plus its height
//    in units for controls. Asymmetry is stratified by what could explain it (a leading or trailing icon or control).
// 3. Norms: per kind and feature, the mode, its share and n; a kind is judged only with n >= 8 from >= 3 sections.
// 4. Outliers: a value off a mode that holds at least 60% of its kind, scored by the mode's share and the distance.
//    A deviation every one of whose setting classes a component contract gives the part is listed as set by a contract.
//    Learned explanations: an icon condition that moves a kind's inline asymmetry off zero in >= 90% of its cases.
// 5. Alignment: each stacked column's text start offsets from the column's content edge; offsets that are common across
//    the page are learned peaks, and a rare offset within one unit of a peak is a near-miss.
// 6. Scaling: an element whose feature in units differs between roots does not scale with F.
// Writes review/stats.json and review/stats.md (the review folder is not committed).
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { toUrl } from "../../apps/mounts.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : d; };
const selfTest = args.includes("--self-test");
// --pages all: every site page the review loads (the A2UI demo as its gallery), less the specimen, whose own
// stylesheet draws tokens rather than examples.
const ALL = () => [
  ...readdirSync(join(root, "apps/docs")).filter((n) => n.endsWith(".html") && n !== "specimen.html" && n !== "index.html").map((n) => toUrl(`apps/docs/${n}`).slice(1)),
  ...readdirSync(join(root, "apps/docs/docs")).filter((n) => n.endsWith(".html")).map((n) => toUrl(`apps/docs/docs/${n}`).slice(1)),
  "site/playground/index.html", "site/playground/agent-chat/index.html", "site/playground/a2ui/index.html?gallery",
];
const pages = opt("pages", "site/components.html") === "all" ? ALL() : opt("pages", "site/components.html").split(",");
const widths = opt("widths", selfTest ? "1280" : "375,1280").split(",").map(Number);
const roots = opt("roots", selfTest ? "16" : "12,16,18").split(",").map(Number);
const TOP = Number(opt("top", "25"));

// The in-page collector: one row per box, one row per stacked column. Runs after fonts load.
const COLLECT = `(async () => {
  await document.fonts.ready;
  const scope = document.querySelector("main") || document.body;
  const unitCache = new Map();
  const unitOf = (e) => {
    const host = e.closest(".scope, [class*='tier-']") || document.documentElement;
    if (!unitCache.has(host)) { const p = document.createElement("div"); p.style.cssText = "position:absolute;visibility:hidden;width:var(--spacing)"; (host === document.documentElement ? document.body : host).append(p); unitCache.set(host, p.getBoundingClientRect().width); p.remove(); }
    return unitCache.get(host);
  };
  // Container levels in units, per scope: a padding equal to one is the system's level, not a one-off.
  const levelCache = new Map();
  const levelsOf = (e) => {
    const host = e.closest(".scope, [class*='tier-']") || document.documentElement;
    if (!levelCache.has(host)) {
      const u = unitOf(e), out = [];
      for (const v of ["--inset", "--surface-padding", "--dialog-padding", "--region-padding", "--page-margin"]) {
        const p = document.createElement("div"); p.style.cssText = "position:absolute;visibility:hidden;width:var(" + v + ")";
        (host === document.documentElement ? document.body : host).append(p); out.push(Math.round((p.getBoundingClientRect().width / u) * 4) / 4); p.remove();
      }
      // A band (a hero section, a slide, a footer's top) pads twice the surface level.
      out.push(out[1] * 2);
      levelCache.set(host, out);
    }
    return levelCache.get(host);
  };
  // Don'ts are drawn wrong on purpose.
  const hidden = (e) => !!e.closest("dialog:not([open]), [popover]:not(:popover-open), [hidden], template, .sr-only, [data-role-demo], [data-dont], [role=img], details:not([open]) > :not(summary)");
  const visible = (e) => { const r = e.getBoundingClientRect(); const c = getComputedStyle(e); return r.width > 0 && r.height > 0 && c.visibility !== "hidden" && c.display !== "contents" && !hidden(e); };
  const path = (e) => { const p = []; for (let n = e; n && n !== document.body; n = n.parentElement) { const i = [...(n.parentElement?.children || [])].indexOf(n); p.unshift(n.tagName.toLowerCase() + ":" + i); } return p.join("/"); };
  const section = (e) => e.closest("section[id]")?.id || "page";
  const ownText = (e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) || [...e.children].some((k) => !k.classList.contains("icon") && k.tagName !== "SVG" && k.textContent.trim() && getComputedStyle(k).display.startsWith("inline"));
  const isIcon = (k) => k.classList.contains("icon") || k.tagName === "svg" || k.tagName === "IMG";
  const isCtl = (k) => k.matches("button, input, select, a.inline-flex, [role=button]") || /^(h|size)-(6|8)\\b/.test(k.className);
  // A transparent border only reserves width (so a part sizes like its bordered neighbours); it paints nothing.
  const clear = (x) => x === "rgba(0, 0, 0, 0)" || x === "transparent";
  const painted = (c) => !clear(c.backgroundColor) || (parseFloat(c.borderTopWidth) > 0 && !clear(c.borderTopColor)) || c.boxShadow !== "none";
  const kindOf = (e, c, u) => {
    const tag = e.tagName.toLowerCase(), role = e.getAttribute("role");
    const kids = [...e.children].filter(visible);
    const iconOnly = kids.length > 0 && kids.every(isIcon) && !ownText(e) && !e.textContent.trim();
    const hU = Math.round((e.getBoundingClientRect().height / u) * 2) / 2;
    let k = null, control = false;
    if (tag === "button" || role === "button" || tag === "summary") { k = "button"; control = true; }
    else if (role && /^(tab|option|menuitem|menuitemradio|menuitemcheckbox|switch|radio|checkbox)$/.test(role)) { k = role; control = true; }
    else if (tag === "a" && c.display.includes("flex")) { k = "link-control"; control = true; }
    else if (tag === "select" || (tag === "input" && !/^(checkbox|radio|range|color|file|hidden)$/.test(e.type)) || tag === "textarea") { k = "field"; control = true; }
    else if (/^(td|th)$/.test(tag)) k = tag;
    else if (tag === "li" && painted(c)) k = "li-painted";
    else if (painted(c) && e.getBoundingClientRect().height / u <= 7 && e.textContent.trim() && !e.querySelector("button, input, select, a")) { k = "chip"; control = true; }
    else if (painted(c) && parseFloat(c.paddingTop) > 0 && parseFloat(c.paddingLeft) > 0) { const sides = ["Top", "Right", "Bottom", "Left"].filter((x) => parseFloat(c["border" + x + "Width"]) > 0 && !clear(c["border" + x + "Color"])).length; k = "surface:" + (sides === 4 ? "boxed" : sides ? "edged" : "filled"); }
    else if (painted(c) && parseFloat(c.borderTopLeftRadius) > 0 && !ownText(e)) k = "frame";
    if (!k) return null;
    return { kind: k + (iconOnly ? ":square" : "") + (control || k === "chip" ? "@h" + hU : ""), control };
  };
  const rows = [], columns = [];
  for (const e of scope.querySelectorAll("*")) {
    if (!visible(e) || e.closest("[data-nwstat-skip]")) continue;
    const c = getComputedStyle(e), u = unitOf(e), K = kindOf(e, c, u);
    if (!K) continue;
    const kids = [...e.children].filter(visible);
    const first = kids[0], last = kids[kids.length - 1];
    const rtl = c.direction === "rtl";
    const ps = parseFloat(rtl ? c.paddingRight : c.paddingLeft), pe = parseFloat(rtl ? c.paddingLeft : c.paddingRight);
    const r = (x) => Math.round((x / u) * 4) / 4;
    // A control stretched to the box's height (h-full: a field's submit button) sits flush, so its side pads 0.
    const part = (k) => (isIcon(k) ? "icon" : isCtl(k) ? (k.matches("button, [role=button], a") && k.classList.contains("h-full") ? "flush" : "control") : "text");
    // A table's first and last cells pad to the container's edge; a base select's end holds its picker icon.
    const cell = /^(TD|TH)$/.test(e.tagName);
    const lead = cell && !e.previousElementSibling ? "edge" : first ? part(first) : null;
    const trail = cell && !e.nextElementSibling ? "edge" : e.matches(".select-base") ? "icon" : last ? part(last) : null;
    // A gap only means something between two or more parts.
    const row = c.display.includes("flex") && !c.flexDirection.startsWith("column") && kids.length >= 2;
    const box = e.getBoundingClientRect(), rad = parseFloat(c.borderTopLeftRadius);
    // Joined: painted siblings touching it in a row or column (a segmented group, a list of option cards).
    const pc = getComputedStyle(e.parentElement), pg = parseFloat(pc.columnGap) || 0, pr = parseFloat(pc.rowGap) || 0;
    const sibs = [...e.parentElement.children].filter((k) => k !== e && visible(k) && painted(getComputedStyle(k)));
    const joined = sibs.length > 0 && (pc.display.includes("flex") || pc.display.includes("grid")) && (pg < 2 && pr < 2);
    // Inset: it sits inside a painted container whose padding is small (a toolbar, a segmented control, a field).
    let anc = e.parentElement; while (anc && anc !== scope && !painted(getComputedStyle(anc))) anc = anc.parentElement;
    const inset = !!anc && anc !== scope && parseFloat(getComputedStyle(anc).paddingLeft) / u <= 1.5;
    rows.push({
      path: path(e), section: section(e), kind: K.kind, control: K.control,
      label: (e.tagName.toLowerCase() + " " + (e.getAttribute("aria-label") || e.textContent.trim().replace(/\\s+/g, " ").slice(0, 28))).trim(),
      cls: e.className && typeof e.className === "string" ? e.className.split(/\\s+/).filter((x) => /^(-?[pm][xyseb]?|ps|pe|h|size|rounded|gap|text)-/.test(x) || /^(ps|pe|pt|pb)-/.test(x)).join(" ") : "",
      levels: levelsOf(e),
      // A table's toolbar or footer (a ruled sibling of the table, or of the box that scrolls it) pads to the table: its edge
      // cells' ps-5/pe-5 at the sides, and a block padding that makes it as tall as a row.
      tableBar: (parseFloat(c.borderTopWidth) > 0 || parseFloat(c.borderBottomWidth) > 0) && [...e.parentElement.children].some((k) => k !== e && (k.tagName === "TABLE" || !!k.querySelector?.(":scope > table"))),
      all: typeof e.className === "string" ? e.className.trim().split(/\\s+/) : [],
      // A row drawn only by a rule above or below (no fill, no side borders) is a divider inside its container's padding.
      ctx: { lead: lead || "none", trail: trail || "none", row, joined, inset, rule: clear(c.backgroundColor) && c.boxShadow === "none" && !(parseFloat(c.borderLeftWidth) > 0 && !clear(c.borderLeftColor)) && !(parseFloat(c.borderRightWidth) > 0 && !clear(c.borderRightColor)) },
      f: { ps: r(ps), pe: r(pe), pt: r(parseFloat(c.paddingTop)), pb: r(parseFloat(c.paddingBottom)), radius: rad >= Math.min(box.width, box.height) / 2 - 0.5 ? "full" : r(rad), gap: row ? r(parseFloat(c.columnGap) || 0) : null, font: K.control && e.textContent.trim() ? r(parseFloat(c.fontSize)) : null },
    });
  }
  // Columns: a block or flex-column parent of >= 2 stacked (not inline) children holding text; each child's text start from the
  // parent's content edge, in units.
  for (const p of scope.querySelectorAll("*")) {
    if (!visible(p) || p.closest("[data-nwstat-skip]")) continue;
    const c = getComputedStyle(p);
    if (!(c.display === "block" || (c.display.includes("flex") && c.flexDirection.startsWith("column")))) continue;
    // A painted child (a card, a table's box, a code frame) insets its text at its own level, and those levels differ on
    // purpose (a card at the surface padding, a table or code block one step below), so only plain text starts compare.
    const kids = [...p.children].filter(visible).filter((k) => { const kc = getComputedStyle(k); return kc.position === "static" && !kc.display.startsWith("inline") && !painted(kc) && k.textContent.trim(); });
    if (kids.length < 2) continue;
    const pr = p.getBoundingClientRect(), u = unitOf(p);
    const edge = pr.left + parseFloat(c.borderLeftWidth) + parseFloat(c.paddingLeft);
    const starts = [];
    for (const k of kids) {
      const w = document.createTreeWalker(k, NodeFilter.SHOW_TEXT, { acceptNode: (n) => n.textContent.trim() && visible(n.parentElement) ? 1 : 3 });
      const t = w.nextNode(); if (!t) continue;
      const rg = document.createRange(); rg.selectNodeContents(t); const rr = rg.getClientRects()[0]; if (!rr) continue;
      const lead = rr.left - edge; if (lead < -0.5) continue;
      const kc = getComputedStyle(t.parentElement);
      if (kc.textAlign === "center" || kc.textAlign === "right" || kc.textAlign === "end") continue;
      // Text centred in its own box (initials in an avatar, a date in a calendar dot) starts where its width puts it.
      if (kc.display.includes("flex") && kc.justifyContent === "center") continue;
      starts.push({ path: path(k), label: k.textContent.trim().replace(/\\s+/g, " ").slice(0, 28), off: Math.round((lead / u) * 4) / 4, px: lead, u });
    }
    if (starts.length >= 2) columns.push({ path: path(p), section: section(p), starts });
  }
  return JSON.stringify({ rows, columns });
})()`;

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

async function browser() {
  let port = 8765, state = await probe(port);
  while (state === "other" && port < 8799) state = await probe(++port);
  if (state === "none") { server = spawn(process.execPath, [join(root, "apps/playground/serve.mjs"), String(port)], { stdio: "ignore" }); for (let i = 0; i < 50 && (await probe(port)) !== "ours"; i++) await new Promise((r) => setTimeout(r, 100)); }
  const bin = chromePath();
  if (!bin) { console.error("stats: no Chromium found. Fix: set NOWIND_CHROME."); process.exit(2); }
  chrome = spawn(bin, ["--headless", "--remote-debugging-port=0", "--no-first-run", "--hide-scrollbars", "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
  const wsUrl = await new Promise((res, rej) => { let b = ""; chrome.stderr.on("data", (d) => { b += d; const m = b.match(/DevTools listening on (ws:\/\/\S+)/); if (m) res(m[1]); }); chrome.on("exit", () => rej(new Error("Chromium exited"))); });
  const ws = new WebSocket(wsUrl);
  await new Promise((r) => ws.addEventListener("open", r, { once: true }));
  let id = 0; const waiting = new Map(), listeners = [];
  ws.addEventListener("message", (ev) => { const m = JSON.parse(ev.data); if (m.id && waiting.has(m.id)) { const w = waiting.get(m.id); waiting.delete(m.id); m.error ? w.rej(new Error(m.error.message)) : w.res(m.result); } else listeners.forEach((l) => l(m)); });
  const send = (method, params = {}, sessionId) => new Promise((res, rej) => { const i = ++id; waiting.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params, sessionId })); });
  const { browserContextId } = await send("Target.createBrowserContext");
  const { targetId } = await send("Target.createTarget", { url: "about:blank", browserContextId });
  const { sessionId: s } = await send("Target.attachToTarget", { targetId, flatten: true });
  await send("Page.enable", {}, s);
  const ev = async (expression) => { const { result, exceptionDetails } = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true }, s); if (exceptionDetails) throw new Error(exceptionDetails.exception?.description?.split("\n")[0] || exceptionDetails.text); return result.value; };
  let script = null;
  const load = async (page, width, rootSize) => {
    if (script) await send("Page.removeScriptToEvaluateOnNewDocument", { identifier: script }, s);
    ({ identifier: script } = await send("Page.addScriptToEvaluateOnNewDocument", { source: `try{localStorage.setItem("nowind-root-size","${rootSize}");localStorage.removeItem("nowind-tier");localStorage.removeItem("nowind-color-mode")}catch(e){}` }, s));
    await send("Emulation.setDeviceMetricsOverride", { width, height: 900, deviceScaleFactor: 1, mobile: width < 768 }, s);
    const loaded = new Promise((res) => { const l = (m) => { if (m.method === "Page.loadEventFired" && m.sessionId === s) { listeners.splice(listeners.indexOf(l), 1); res(); } }; listeners.push(l); setTimeout(res, 15000); });
    await send("Page.navigate", { url: `http://localhost:${port}/${page}` }, s); await loaded;
    await ev(`(async () => { for (let i = 0; i < 100 && !(document.readyState === "complete" && window.nowindAudits); i++) await new Promise((r) => setTimeout(r, 100)); await document.fonts.ready; return 1; })()`);
  };
  return { ev, load, close: () => ws.close() };
}

// ---- analysis ----
const FEATURES = ["ps", "pe", "pt", "pb", "radius", "gap", "font"];
const MIN_N = 8, MIN_SECTIONS = 3, MIN_SHARE = 0.6;
const modeOf = (vals) => { const m = new Map(); for (const v of vals) m.set(v, (m.get(v) || 0) + 1); let best = null, bc = 0; for (const [v, c] of m) if (c > bc) { best = v; bc = c; } return { mode: best, share: bc / vals.length, counts: m }; };

// Contracts: a value a component's contract sets is the system's decision, not a slip. Each part with a base class of
// three or more classes, one of them geometry, is matched to an element whose classes hold its whole base; the part's
// classes are its base plus every variant's. A deviation is set by the contract when every class on the element that
// sets the feature is one of the part's.
const GEOM = /^-?(p[xysebt]?|ps|pe|pt|pb|rounded(-[se])?|gap|text|h|size)-/;
const PARTS = (() => {
  const out = [], dir = join(root, "packages/components/components");
  const strings = (x, acc) => { if (typeof x === "string") x.split(/\s+/).forEach((c) => c && acc.add(c)); else if (x && typeof x === "object") Object.values(x).forEach((v) => strings(v, acc)); return acc; };
  const walk = (id, x) => {
    if (Array.isArray(x)) return x.forEach((v) => walk(id, v));
    if (!x || typeof x !== "object") return;
    if (typeof x.class === "string" && !x.from) {
      // Matched on its structure: state variants and paint vary between a contract and an example drawn from it.
      const base = x.class.split(/\s+/).filter((c) => c && !c.includes(":") && !/^(bg|fg|cursor|transition|state$)/.test(c) && !/^border-[a-z]/.test(c));
      { const all = strings(x.variants || {}, new Set(x.class.split(/\s+/).filter(Boolean))); if (base.length >= 3 && [...all].some((c) => GEOM.test(c))) out.push({ id, base, all }); }
    }
    for (const [k, v] of Object.entries(x)) if (k !== "variants") walk(id, v);
  };
  for (const f of readdirSync(dir).filter((f) => f.endsWith(".json"))) { const j = JSON.parse(readFileSync(join(dir, f), "utf8")); walk(j.id, j.root); }
  return out;
})();
const SETS = { ps: /^(p|px|ps)-/, pe: /^(p|px|pe)-/, pt: /^(p|py|pt)-/, pb: /^(p|py|pb)-/, asym: /^(p|px|ps|pe)-/, radius: /^rounded/, gap: /^gap(-x)?-/, font: /^text-(xs|sm|base|lg|[0-9]?xl)$/ };
// A recipe class (btn-lg, field, badge) is built from a contract, so what it sets is set by that contract.
const RECIPES = new Set((() => { try { return JSON.parse(readFileSync(join(root, "packages/core/generated/nowind.recipes.manifest.json"), "utf8")); } catch { return {}; } })().classes?.map((r) => r.class) || []);
const RADIUS_STEP = /^rounded(-(ss|se|es|ee|s|e|t|b))?-(2xs|xs|sm|md|lg|xl|2xl|3xl|inner|control-(sm|lg|xl))$/;
const SIZE = /^control-(sm|lg|xl|square-(sm|lg|xl))$/;
function contractFor(all, feat) {
  const has = new Set(all), setters = all.filter((c) => SETS[feat]?.test(c) || (feat !== "radius" && feat !== "font" && SIZE.test(c)));
  // No class sets it: the value is the defaults layer's (a bare table cell, a plain button), the system's own default.
  if (!setters.length) { const r = all.find((c) => RECIPES.has(c)); return r ? `recipe ${r}` : feat === "font" || feat === "radius" || feat === "gap" ? null : "defaults"; }
  // The size ladder beside md (control-sm, control-lg) is the contracts' own scale.
  if (setters.every((c) => SIZE.test(c))) return `size ${setters[0]}`;
  const part = PARTS.find((p) => p.base.every((c) => has.has(c)) && setters.every((c) => p.all.has(c)));
  return part ? part.id : null;
}

function analyse(samples) {
  // One instance per element and render; norms are learned per render context (width and root), so wrapping and
  // breakpoints never mix, and an element's deviation counts once however many renders show it.
  const byElement = new Map(); // path -> { label, section, kind, devs: [] }
  const norms = [], explanations = [], scaling = [], nearMiss = [];
  const renders = [...new Set(samples.map((s) => s.ctx))];
  for (const ctx of renders) {
    const rows = samples.filter((s) => s.ctx === ctx).flatMap((s) => s.rows);
    const kinds = new Map();
    for (const r of rows) (kinds.get(r.kind) || kinds.set(r.kind, []).get(r.kind)).push(r);
    for (const [kind, list] of kinds) {
      if (list.length < MIN_N || new Set(list.map((r) => r.section)).size < MIN_SECTIONS) continue;
      // Asymmetry, learned: inline difference (ps - pe) per lead/trail condition.
      const strata = new Map();
      for (const r of list) { const k = `${r.ctx.lead}|${r.ctx.trail}`; (strata.get(k) || strata.set(k, []).get(k)).push(r); }
      for (const [cond, sl] of strata) {
        if (sl.length < 4) continue;
        const { mode, share } = modeOf(sl.map((r) => r.f.ps - r.f.pe));
        if (mode !== 0 && share >= 0.9) explanations.push({ ctx, kind, cond, delta: mode, n: sl.length, share });
      }
      for (const feat of [...FEATURES, "asym"]) {
        const get = feat === "asym" ? null : (r) => r.f[feat];
        // For asymmetry, the norm is per stratum (what explains it); for the rest, per kind.
        // Each feature is judged among elements alike in what could explain it: start padding by the leading part, end
        // padding by the trailing part, the corner by whether the element is joined to its siblings or inset.
        const COND = { asym: (r) => `${r.ctx.lead}|${r.ctx.trail}`, ps: (r) => `${r.ctx.lead}|${r.ctx.trail}`, pe: (r) => `${r.ctx.lead}|${r.ctx.trail}`, radius: (r) => (r.ctx.joined ? "joined" : r.ctx.inset ? "inset" : "free") };
        const by = new Map();
        for (const r of list) { const k = COND[feat] ? COND[feat](r) : "*"; (by.get(k) || by.set(k, []).get(k)).push(r); }
        const groups = [...by.entries()].map(([k, sl]) => [k, sl, feat === "asym" ? (r) => (typeof r.f.ps === "number" ? r.f.ps - r.f.pe : null) : get]);
        for (const [cond, gl, g] of groups) {
          const vals = gl.map(g).filter((v) => v !== null && v !== undefined);
          if (vals.length < (COND[feat] ? 4 : MIN_N)) continue;
          const { mode, share, counts } = modeOf(vals);
          // The ladder: values used at least 3 times from at least 2 sections are accepted rungs (p-6 cards, p-3 alerts,
          // p-1 inset panels). A value off the ladder is a near-miss when it sits within a unit of a rung (it looks like
          // the rung, mistyped) and a one-off when it is farther (deliberate, listed but not ranked).
          const secs = new Map();
          for (const r of gl) { const v = g(r); if (v !== null && v !== undefined) (secs.get(v) || secs.set(v, new Set()).get(v)).add(r.section); }
          const rungs = [...counts].filter(([v, c]) => c >= 3 && secs.get(v).size >= 2).map(([v]) => v);
          norms.push({ ctx, kind, feat, cond, mode, share, n: vals.length, rungs, values: Object.fromEntries([...counts].sort((a, b) => b[1] - a[1])) });
          if (!rungs.length) continue;
          for (const r of gl) {
            const v = g(r); if (v === null || v === undefined || rungs.includes(v)) continue;
            const num = rungs.filter((x) => typeof x === "number");
            const near = typeof v === "number" && num.length ? num.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a)) : null;
            const dist = near === null ? Infinity : Math.abs(near - v);
            const rungShare = near === null ? 0 : counts.get(near) / vals.length;
            const contract = contractFor(r.all || [], feat);
            // A corner from the radius scale is a choice of level (the steps sit about a unit apart), never a slip.
            // So is a padding equal to a container level of its scope (inset, surface, dialog, region, page).
            const level = (feat === "radius" && (r.all || []).some((c) => RADIUS_STEP.test(c))) || (/^p[setb]$/.test(feat) && typeof v === "number" && (r.levels || []).some((l) => Math.abs(l - v) <= 0.25));
            // A row that bleeds past its container's padding pads by the same amount (-mx-3 px-3).
            // A table cell's inline asymmetry at the table's edge is the edge's, not the cell's.
            if (feat === "asym" && (r.ctx.lead === "edge" || r.ctx.trail === "edge")) continue;
            // A divider row (only a rule above or below) takes its container's inline padding.
            if (/^(ps|pe|asym)$/.test(feat) && r.ctx.rule && r.f.ps === 0 && r.f.pe === 0) continue;
            const bleed = /^(ps|pe|asym)$/.test(feat) && (r.all || []).some((c) => /^-mx-/.test(c) && (r.all || []).includes("px-" + c.slice(4)));
            if (bleed) continue;
            if (r.tableBar && /^(ps|pe|pt|pb|asym)$/.test(feat)) continue;
            const kindOf_ = contract ? "contract" : level ? "level" : dist > 1 ? "one-off" : "near-miss";
            const score = kindOf_ === "near-miss" || kindOf_ === "contract" ? rungShare * (1.25 - dist) * Math.min(1, vals.length / 12) * (1 - (counts.get(v) || 0) / vals.length) : 0;
            const e = byElement.get(r.path) || byElement.set(r.path, { path: r.path, label: r.label, section: r.section, kind, cls: r.cls, devs: new Map() }).get(r.path);
            const key = `${feat}${cond !== "*" ? ` [${cond}]` : ""}`;
            const prev = e.devs.get(key);
            if (!prev || prev.score < score) e.devs.set(key, { feat: key, value: v, mode: near ?? mode, share: near === null ? share : rungShare, rungs, n: vals.length, score, type: kindOf_, contract, renders: (prev?.renders || 0) + 1 });
            else prev.renders++;
          }
        }
      }
    }
    // Alignment: offsets across every column of this render; peaks are learned from the page.
    const cols = samples.filter((s) => s.ctx === ctx).flatMap((s) => s.columns);
    const offs = cols.flatMap((c) => c.starts.map((x) => x.off));
    const { counts } = modeOf(offs);
    const peaks = [...counts].filter(([, c]) => c >= Math.max(5, offs.length * 0.02)).map(([v]) => v);
    for (const c of cols) for (const x of c.starts) {
      if (peaks.includes(x.off)) continue;
      const unit = x.u;
      const near = peaks.filter((p) => Math.abs(p - x.off) <= 1 && !(unit && Math.abs(x.px - p * unit) < 1.25)).sort((a, b) => Math.abs(a - x.off) - Math.abs(b - x.off))[0];
      if (near === undefined) continue;
      // Within 1.25px of the peak is a border width (a bordered card's text sits 1px in), not a misalignment; measured in
      // pixels, since offsets are rounded to quarter units.
      // A sibling in this column on the peak makes it a real misalignment, not a column of its own.
      if (!c.starts.some((y) => y.off === near)) continue;
      nearMiss.push({ ctx, section: c.section, column: c.path, label: x.label, off: x.off, peak: near, px: x.px.toFixed(1), peakCount: counts.get(near) });
    }
  }
  // Scaling: the same element's feature in units, across roots at one width.
  const byWidth = new Map();
  for (const s of samples) for (const r of s.rows) { const k = `${s.width}|${r.path}`; (byWidth.get(k) || byWidth.set(k, []).get(k)).push({ root: s.root, r }); }
  for (const [k, list] of byWidth) {
    if (list.length < 2) continue;
    for (const feat of ["ps", "pe", "pt", "pb", "radius", "gap"]) {
      const vs = list.map((x) => x.r.f[feat]).filter((v) => v !== null);
      if (vs.length < 2) continue;
      const spread = Math.max(...vs) - Math.min(...vs);
      if (spread >= 0.75) scaling.push({ width: k.split("|")[0], label: list[0].r.label, section: list[0].r.section, kind: list[0].r.kind, feat, values: list.map((x) => `${x.root}px:${x.r.f[feat]}`).join(" "), spread });
    }
  }
  const outliers = [...byElement.values()].flatMap((e) => [...e.devs.values()].map((d) => ({ ...d, label: e.label, section: e.section, kind: e.kind, cls: e.cls, path: e.path }))).sort((a, b) => b.score - a.score || b.renders - a.renders);
  return { norms, explanations, outliers, nearMiss, scaling };
}

// One line per element: equal sides fold into padding, px or py, so a card that is simply at another level reads once.
function fold(list) {
  const by = new Map();
  for (const o of list) { const k = o.path + "|" + o.type; (by.get(k) || by.set(k, []).get(k)).push(o); }
  return [...by.values()].map((os) => {
    const side = (f) => os.find((o) => o.feat.split(" ")[0] === f);
    const [ps, pe, pt, pb] = ["ps", "pe", "pt", "pb"].map(side);
    const eq = (...xs) => xs.every((x) => x && x.value === xs[0].value);
    const parts = [], used = new Set();
    if (eq(ps, pe, pt, pb)) { parts.push(`padding ${ps.value}`); [ps, pe, pt, pb].forEach((x) => used.add(x)); }
    else {
      if (eq(ps, pe)) { parts.push(`px ${ps.value}`); used.add(ps); used.add(pe); }
      if (eq(pt, pb)) { parts.push(`py ${pt.value}`); used.add(pt); used.add(pb); }
    }
    for (const o of os) if (!used.has(o)) parts.push(`${o.feat} ${o.value}`);
    const top = os.reduce((a, b) => (b.score > a.score ? b : a));
    return { ...top, what: parts.join(", "), score: Math.max(...os.map((o) => o.score)) };
  }).sort((a, b) => b.score - a.score);
}

function report(res, samples) {
  const n = (x) => (x > 0 ? "+" : "") + x;
  const L = [`# Statistical review (prototype)`, "", `${pages.join(", ")} × widths ${widths.join(", ")} × roots ${roots.join(", ")}: ${samples.reduce((a, s) => a + s.rows.length, 0)} boxes, ${samples.reduce((a, s) => a + s.columns.length, 0)} columns. Lengths in units of --spacing (0.25 F).`, ""];
  const near = fold(res.outliers.filter((o) => o.type === "near-miss")), one = fold(res.outliers.filter((o) => o.type === "one-off"));
  L.push(`## Near-miss values (${near.length})`, "", "Within a unit of a rung its kind uses often, but not on it: the likeliest mistakes. Each line: the value, the nearest rung and its share of n, the kind's rungs. \`asym\` is start minus end padding among elements with the same leading and trailing part.", "");
  for (const o of near.slice(0, TOP * 2)) L.push(`- **${o.section}** ${o.label} (\`${o.kind}\`${o.cls ? `, ${o.cls}` : ""}): ${o.what}; nearest rung ${o.mode} (${Math.round(o.share * 100)}% of ${o.n}; rungs ${o.rungs.join(", ")}) [score ${o.score.toFixed(2)}, ${o.renders} render(s)]`);
  const set = fold(res.outliers.filter((o) => o.type === "contract"));
  L.push("", `## Set by a contract (${set.length})`, "", "Off the kind's rungs, but every class that sets the value is one a component contract gives this part: the system's choice, listed so a contract that disagrees with its neighbours can be weighed.", "");
  for (const o of set.slice(0, TOP * 2)) L.push(`- **${o.section}** ${o.label} (\`${o.kind}\`, ${o.cls}): ${o.what}, from \`${o.contract}\` (rungs ${o.rungs.join(", ")})`);
  L.push("", `Container levels and radius steps off a kind's rungs are the system's own levels, not listed: ${fold(res.outliers.filter((o) => o.type === "level")).length}.`);
  L.push("", `## One-offs (${one.length})`, "", "Off every rung by more than a unit: deliberate, or a level the system lacks.", "");
  for (const o of one.slice(0, TOP * 2)) L.push(`- **${o.section}** ${o.label} (\`${o.kind}\`): ${o.what} (rungs ${o.rungs.join(", ")})`);
  L.push("", `## Near-miss alignment (${res.nearMiss.length})`, "", "Text starting just off an offset the page uses often, in a column where a sibling sits on it.", "");
  const seen = new Set();
  for (const m of res.nearMiss) { const k = m.section + m.label + m.off; if (seen.has(k)) continue; seen.add(k); L.push(`- **${m.section}** “${m.label}” starts at ${m.off} (${m.px}px), its siblings at ${m.peak} [${m.ctx}]`); }
  L.push("", `## Does not scale with F (${res.scaling.length})`, "", "", ...[...new Map(res.scaling.map((s) => [s.section + s.label + s.feat, s])).values()].slice(0, 40).map((s) => `- **${s.section}** ${s.label} (\`${s.kind}\`) ${s.feat}: ${s.values} at width ${s.width}`));
  L.push("", `## Learned explanations (${res.explanations.length})`, "", "Conditions under which a kind's inline padding is uneven in at least 90% of cases: candidates for the geometry contract.", "");
  for (const e of [...new Map(res.explanations.map((e) => [`${e.kind}|${e.cond}|${e.delta}`, e])).values()]) L.push(`- \`${e.kind}\` lead|trail = ${e.cond}: start − end = ${n(e.delta)} (${e.n}, ${Math.round(e.share * 100)}%)`);
  L.push("", `## Proposed rules (${res.norms.filter((x) => x.share >= 0.98 && x.n >= 30 && x.feat !== "asym").length})`, "", "Features that hold in at least 98% of 30 or more cases.", "");
  for (const x of [...new Map(res.norms.filter((x) => x.share >= 0.98 && x.n >= 30 && x.feat !== "asym").map((x) => [`${x.kind}|${x.feat}|${x.mode}`, x])).values()]) L.push(`- \`${x.kind}\` ${x.feat} = ${x.mode} (${x.n}, ${Math.round(x.share * 100)}%, ${x.ctx})`);
  return L.join("\n") + "\n";
}

const BREAKS = `(() => {
  const row = [...document.querySelectorAll("#buttons button.h-8")].find((b) => b.parentElement.querySelectorAll(":scope > button.h-8").length >= 3)?.parentElement;
  const a = document.createElement("button"); a.className = "inline-flex items-center h-8 px-3.5 border border-neutral-7 rounded-sm text-base"; a.innerHTML = "<span>Planted padding</span>"; a.dataset.nwstatBreak = "padding"; row.append(a);
  const col = document.querySelector("#data .p-6.rounded-md");
  const d = document.createElement("div"); d.innerHTML = '<p>Aligned one</p><p class="ps-0.5">Planted indent</p><p>Aligned two</p>'; d.dataset.nwstatBreak = "align"; col.append(d);
  const lv = document.createElement("div"); lv.className = "p-10 rounded-md border border-neutral-2"; lv.innerHTML = "<p>Planted level</p>"; col.append(lv);
  return 1;
})()`;

async function main() {
  const b = await browser(), samples = [];
  for (const page of pages) for (const width of widths) for (const rootSize of roots) {
    await b.load(page, width, rootSize);
    if (selfTest) await b.ev(BREAKS);
    const { rows, columns } = JSON.parse(await b.ev(COLLECT));
    // Across pages a section and a path are the page's: both repeat from page to page (every docs page has its examples).
    if (pages.length > 1) { const tag = page.replace(/^site\//, "").replace(/(\/index)?\.html(\?.*)?$/, ""); for (const x of [...rows, ...columns]) { x.section = `${tag}#${x.section}`; x.path = `${tag}|${x.path}`; } }
    samples.push({ page, width, root: rootSize, ctx: `${width}/${rootSize}`, rows, columns });
  }
  if (process.stdout.isTTY) process.stdout.write("\n");
  b.close();
  const res = analyse(samples);
  if (selfTest) {
    const top = res.outliers.filter((o) => o.type === "near-miss").slice(0, 5).map((o) => o.label);
    const pad = top.some((l) => l.includes("Planted padding"));
    const align = res.nearMiss.some((m) => m.label.includes("Planted indent"));
    console.log(`${pad ? "PASS" : "FAIL"}  planted px-3.5 button ranks in the top five outliers${pad ? "" : ` (top: ${top.join("; ")})`}`);
    console.log(`${align ? "PASS" : "FAIL"}  planted 0.5-unit indent is a near-miss`);
    const set = res.outliers.some((o) => o.type === "contract" && o.contract === "choice-group");
    console.log(`${set ? "PASS" : "FAIL"}  the choice cards' p-4 is set by the choice-group contract, not a near-miss`);
    const lvl = res.outliers.some((o) => o.type === "one-off" && o.label.includes("Planted level")) && !res.outliers.some((o) => o.type === "one-off" && /^div Delete project/.test(o.label));
    console.log(`${lvl ? "PASS" : "FAIL"}  a p-10 card is a one-off, while a dialog at the dialog level (p-8) is not`);
    process.exit(pad && align && set && lvl ? 0 : 1);
  }
  const dir = join(root, "review"); mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "stats.json"), JSON.stringify({ pages, widths, roots, ...res }, null, 1) + "\n");
  writeFileSync(join(dir, "stats.md"), report(res, samples));
  console.log(`stats: ${res.outliers.length} outliers, ${res.nearMiss.length} near-misses, ${res.scaling.length} scaling, ${res.explanations.length} learned explanations. Report: review/stats.md`);
  for (const o of fold(res.outliers.filter((o) => o.type === "near-miss")).slice(0, TOP)) console.log(`  ${o.score.toFixed(2)}  ${o.section.padEnd(14)} ${o.label.slice(0, 34).padEnd(34)} ${o.kind.padEnd(16)} ${o.what} (rung ${o.mode}, ${Math.round(o.share * 100)}% of ${o.n})`);
}
main().then(() => process.exit(0)).catch((e) => { console.error(`stats: ${e.message}`); process.exit(1); });
