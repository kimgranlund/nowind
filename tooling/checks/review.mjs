#!/usr/bin/env node
// Universal theme review: loads every site page in headless Chromium across a matrix and collects what each domain's
// rendered audit finds. No dependencies: it drives the browser over the DevTools protocol with Node's own WebSocket.
//
// Usage: node tooling/checks/review.mjs [domain] [--pages a,b] [--widths 375,768] [--roots 12,16] [--quick] [--strict] [--jobs n]
//        node tooling/checks/review.mjs all         the release gate: every domain with --strict (fail on any finding), then the self-test
//        node tooling/checks/review.mjs --self-test   confirm the layout, paint, behaviour and vocabulary checks catch deliberate regressions
//   domain  form (type, geometry, layout; the default), paint (colour by step in light and dark) behaviour (hover,
//           press, focus, on, disabled, targets and motion, forced per element over the DevTools protocol) or vocabulary
//           (each recipe renders as its utility stack, in every state); one width and root
//   --quick one width (1280) and one root (16)
//   --jobs  tabs that load pages at once, each in its own browser context (default: a third of the cores, at most 6); the
//           slowest pages start first, by the times the last run saved in review/timings.json
// Writes review/<domain>.json (every finding with its page, width and root) and review/<domain>.md (grouped by rule,
// each finding once with the contexts it appears in). The review folder is not committed.
// The browser: $NOWIND_CHROME, else the newest Chromium headless shell in Playwright's cache.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { availableParallelism, homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { toUrl } from "../../apps/mounts.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : def; };
const VALUE_FLAGS = ["--pages", "--widths", "--roots", "--jobs"];
const domain = args.find((a, i) => !a.startsWith("--") && !VALUE_FLAGS.includes(args[i - 1])) || "form";
const DOMAINS = {
  form: { audits: ["type", "geometry", "layout"], globals: { type: "nowindRunTypeAudit", geometry: "nowindRunGeometryAudit", layout: "nowindRunLayoutAudit" } },
  paint: { audits: ["paint"], globals: { paint: "nowindRunPaintAudit" }, widths: "1280", roots: "16" },
  behaviour: { audits: [], globals: {}, widths: "1280", roots: "16", custom: true },
  vocabulary: { audits: [], globals: {}, widths: "1280", roots: "16", custom: true, pages: "site/components.html" },
};
if (domain === "all") {
  // The release gate: every domain, then the self-test, each in its own run; fails if any finds anything.
  const { spawnSync } = await import("node:child_process");
  const me = fileURLToPath(import.meta.url);
  let failed = 0;
  for (const run of [...Object.keys(DOMAINS).map((d) => [d, "--strict"]), ["--self-test"]]) {
    console.log(`\n== review ${run.join(" ")}`);
    const r = spawnSync(process.execPath, [me, ...run, ...args.filter((a) => a !== "all")], { stdio: "inherit" });
    if (r.status !== 0) failed++;
  }
  console.log(failed ? `\nreview all: ${failed} run(s) failed` : "\nreview all: clean");
  process.exit(failed ? 1 : 0);
}
if (!DOMAINS[domain]) { console.error(`review: unknown domain "${domain}". Known: ${Object.keys(DOMAINS).join(", ")}`); process.exit(2); }
const quick = args.includes("--quick");
const widths = (opt("widths", quick ? "1280" : DOMAINS[domain]?.widths || "375,768,1280")).split(",").map(Number);
const roots = (opt("roots", quick ? "16" : DOMAINS[domain]?.roots || "12,16,18")).split(",").map(Number);
let PORT = 8765, BASE = `http://localhost:${PORT}`;

// A file on disk to the page URL the server serves it at (apps/mounts.mjs), without the leading slash.
const urlOf = (disk) => toUrl(disk).slice(1);

const pages = (() => {
  const want = opt("pages", "");
  const found = [
    // Audit the product directly. The old site index only redirects, so its load event can race the product.
    "index.html",
    ...readdirSync(join(root, "apps/docs")).filter((n) => n.endsWith(".html") && n !== "index.html").map((n) => urlOf(`apps/docs/${n}`)),
    ...readdirSync(join(root, "apps/docs/docs")).filter((n) => n.endsWith(".html")).map((n) => urlOf(`apps/docs/docs/${n}`)),
    // The playground: its index, each project's page, and the A2UI demo's gallery (every pattern and component drawn
    // through the runtime, as an agent's surfaces are).
    "site/playground/index.html",
    ...readdirSync(join(root, "apps/playground"), { withFileTypes: true }).filter((d) => d.isDirectory() && existsSync(join(root, "apps/playground", d.name, "index.html"))).map((d) => urlOf(`apps/playground/${d.name}/index.html`)),
    "site/playground/a2ui/index.html?gallery",
  ].filter((p) => p !== "site/docs/classes.html" && p !== "site/docs/roles.html" || want);
  if (!want && DOMAINS[domain]?.pages) return DOMAINS[domain].pages.split(",");
  return want ? found.filter((p) => want.split(",").some((w) => p.includes(w))) : found;
})();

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

// A page is ready when it has loaded, its fonts are in and site.js has run (its audit hooks exist), at most 10s more.
const READY = `(async () => { for (let i = 0; i < 100 && !(document.readyState === "complete" && window.nowindAudits); i++) await new Promise((r) => setTimeout(r, 100)); await document.fonts.ready; return 1; })()`;

const SELF_TEST = `(async () => {
  await document.fonts.ready;
  const has = (k) => [...window.nowindRunLayoutAudit(), ...(window.nowindRunGeometryAudit?.() || [])].some((f) => f.rule === k);
  const host = document.querySelector("#data .p-6.rounded-md");
  const add = (html) => { const d = document.createElement("div"); d.innerHTML = html; host.append(d); return () => d.remove(); };
  const breaks = {
    "page-overflow": () => add('<div style="width:3000px">x</div>'),
    "text-overflow": () => add('<p style="width:60px;white-space:nowrap">This text will not wrap here</p>'),
    "padding-symmetry": () => { host.style.paddingInlineEnd = "40px"; return () => host.style.paddingInlineEnd = ""; },
    "start-edge": () => add('<p>One line of text</p><p class="ps-3">Two indented</p><p>Three</p>'),
    "baseline": () => add('<div class="flex items-center gap-3"><span class="text-3xl">Big</span><span class="text-xs">small</span></div>'),
    "centering": () => { const st = document.createElement("style"); st.textContent = ".h-8{padding-top:8px!important}"; document.head.append(st); return () => st.remove(); },
    "measure": () => add('<p style="width:1200px">' + "Long running text. ".repeat(20) + "</p>"),
    "double-edge": () => add('<div class="border rounded-md"><div class="border-b border-neutral-6 p-4">Footer</div></div>'),
    // Its corner is the frame's less the offset alone, so the audit catches it only by reading --corner-factor.
    "nesting": () => add('<div class="p-3 rounded-md bg-neutral-3"><div class="p-4 bg-neutral-1" style="border-radius:calc(var(--radius-md) - var(--spacing) * 3)">Off its corner</div></div>'),
    "margin-gap": () => add('<div class="flex flex-col gap-3"><p class="mb-3">One</p><p>Two</p></div>'),
    "stretch": () => add('<div class="flex flex-col"><span class="inline-flex items-center h-6 px-2 rounded-full border bg-neutral-3 border-neutral-6 text-sm">Stretched</span></div>'),
    "proximity": () => add('<div class="flex flex-col gap-4"><span class="block text-lg font-semibold">€12</span><span class="block text-sm fg-neutral-11">per seat a month</span></div>'),
    "word-break": () => add('<div class="flex gap-2"><p class="grow text-base">A line long enough to take the whole row and squeeze what sits beside it</p><p class="w-6 break-words text-sm">14:05</p></div>'),
    "picker": () => add('<select id="nwt-p" class="select-base h-7 ps-3.5 pe-0 rounded-3.5 border border-neutral-5 bg-neutral-1 text-base"><button type="button"><selectedcontent></selectedcontent></button><option>One</option></select><style id="nwt-p2">#nwt-p option{min-block-size:40px!important}</style>'),
    "gutter": () => { const d = document.createElement("p"); d.textContent = "Flush to the edge"; d.style.cssText = "position:absolute;inset-inline-start:0;top:0"; document.body.append(d); return () => d.remove(); },
  };
  const out = {};
  for (const [k, f] of Object.entries(breaks)) {
    if (has(k)) { out[k] = "already reported before the break"; continue; }
    const undo = f(); await new Promise((r) => setTimeout(r, 60));
    out[k] = has(k) ? "caught" : "missed"; undo();
  }
  return JSON.stringify(out);
})()`;

const PAINT_SELF_TEST = `(async () => {
  const has = (k) => window.nowindRunPaintAudit().some((f) => f.rule === k);
  const host = document.querySelector("#data .p-6.rounded-md");
  const add = (html) => { const d = document.createElement("div"); d.innerHTML = html; host.append(d); return () => d.remove(); };
  const breaks = {
    "parity": () => add('<span class="block p-4" style="background:light-dark(var(--neutral-0),var(--neutral-4))">gone in light</span>'),
    "relief": () => add('<div class="relief-raised p-4">no material</div>'),
  };
  const out = {};
  for (const [k, f] of Object.entries(breaks)) {
    if (has(k)) { out[k] = "already reported before the break"; continue; }
    const undo = f(); await new Promise((r) => setTimeout(r, 60));
    out[k] = has(k) ? "caught" : "missed"; undo();
  }
  return JSON.stringify(out);
})()`;

// Behaviour (packages/core/src/theme/theme.behaviour.manifest.json): marks every interactive element, reads its transitions at rest, then
// freezes transitions and forces :hover, :hover:active and :focus-visible on each through CSS.forcePseudoState,
// comparing computed styles. Findings: hover, press, focus, on-vs-hover, disabled, target, motion-tokens.
const BEHAVIOUR_SETUP = `(() => {
  const SEL = "a[href], button, summary, select, input:not([type=hidden]), textarea, [role=button], [role=tab], [role=option], [role=menuitem], [role=switch], [role=checkbox], [role=radio]";
  const visible = (e) => { const c = getComputedStyle(e), r = e.getBoundingClientRect(); return c.display !== "none" && c.visibility !== "hidden" && r.width > 0 && r.height > 0 && !e.closest("dialog:not([open]), [popover]:not(:popover-open), [hidden], template, .sr-only, [data-page-css] ~ *"); };
  if (document.querySelector("style[data-page-css]")) return JSON.stringify({ info: [], durs: [], eases: [] });
  document.querySelectorAll("[data-nwb], [data-nwbox]").forEach((e) => { e.removeAttribute("data-nwb"); e.removeAttribute("data-nwbox"); });
  const els = window.nowindQuery(SEL).filter(visible).filter((e) => !e.closest("[data-role-demo]") && !(e.tagName === "BUTTON" && e.parentElement.closest("select")) && !(e.matches("li[role=option]") && e.querySelector("a[href]")) && !(e.tagName === "INPUT" && /^(range|color|file|hidden)$/.test(e.type)));
  els.forEach((e, i) => { e.setAttribute("data-nwb", i); const box = e.matches("input, select, textarea") && e.parentElement.closest(".cursor-text, .field"); if (box) box.setAttribute("data-nwbox", ((box.getAttribute("data-nwbox") || "") + " " + i).trim()); });
  const probe = document.createElement("div"); document.body.append(probe);
  const durs = new Set(["0s"]), eases = new Set();
  for (const n of ["fade", "snappy", "smooth", "bouncy"]) { probe.style.transitionDuration = "var(--duration-" + n + ")"; durs.add(getComputedStyle(probe).transitionDuration); }
  for (const n of ["standard", "smooth", "snappy", "bouncy", "out", "in"]) { probe.style.transitionTimingFunction = "var(--ease-" + n + ")"; eases.add(getComputedStyle(probe).transitionTimingFunction); }
  probe.style.transitionDuration = "var(--motion-duration)"; durs.add(getComputedStyle(probe).transitionDuration);
  probe.style.transitionTimingFunction = "var(--motion-easing)"; eases.add(getComputedStyle(probe).transitionTimingFunction);
  probe.remove();
  const where = (e) => { const s = e.closest("section[id], header, footer, [data-example]"); const tag = s ? (s.id ? "#" + s.id : s.tagName.toLowerCase()) : "?"; return tag + " " + e.tagName.toLowerCase() + "." + [...e.classList].slice(0, 5).join(".") + " “" + (e.textContent.trim() || e.getAttribute("aria-label") || e.value || "").replace(/\\s+/g, " ").slice(0, 24) + "”"; };
  // A partially selected parent is active even with checked=false. Compare its fill with an unchecked peer.
  const ON = (e) => e.matches("input[type=checkbox]:indeterminate") || !!e.closest('[aria-sort=ascending], [aria-sort=descending]') || e.matches('[aria-pressed=true], [aria-selected=true], [aria-checked=true], [aria-expanded=true], [open], :checked') || (e.matches("[aria-current]") && e.getAttribute("aria-current") !== "false");
  const info = els.map((e) => {
    const c = getComputedStyle(e), r = e.getBoundingClientRect();
    const inText = e.tagName === "A" && [...e.parentElement.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    const box = e.matches("input, select, textarea") && e.parentElement.closest(".cursor-text, .field");
    const field = e.matches("input:not([type=checkbox], [type=radio], [type=button], [type=submit], [type=reset]), select, textarea");
    return { where: where(e), w: r.width, h: r.height, x: r.left + r.width / 2, y: r.top + r.height / 2, rect: [r.left, r.top, r.right, r.bottom], boxed: !!box, field, bare: field && !box && c.borderBottomWidth === "0px",
      label: !!e.closest("label") && e.matches("input[type=checkbox], input[type=radio]"), reveal: e.hasAttribute("interestfor") && e.getAttribute("tabindex") === "-1", disabled: e.matches(":disabled, [aria-disabled=true]"), on: ON(e), state: e.classList.contains("state"), inText,
      sig: e.tagName + "|" + [...e.classList].filter((k) => !/^(pressed|selected|current|expanded|open):/.test(k)).sort().join(" "),
      prop: c.transitionProperty, dur: c.transitionDuration, ease: c.transitionTimingFunction };
  });
  const still = document.createElement("style"); still.id = "nwb-still"; still.textContent = "*, *::before, *::after { transition: none !important; animation: none !important; }"; document.head.append(still);
  window.__nwSnap = (i, box) => { const e = document.querySelector(box ? '[data-nwbox~="' + i + '"]' : '[data-nwb="' + i + '"]'), c = getComputedStyle(e), a = getComputedStyle(e, "::after"), b = getComputedStyle(e, "::before");
    return JSON.stringify([c.backgroundColor, c.color, c.outlineStyle + " " + c.outlineWidth + " " + c.outlineColor, c.borderTopColor, c.borderBottomColor, c.borderInlineStartColor, c.boxShadow, c.opacity, c.textDecorationLine, c.textDecorationColor, c.filter, c.transform, a.backgroundColor, a.opacity, b.backgroundColor, b.opacity]); };
  // What a state paints: the fill (the element's own over the surface behind it, with the state layer's wash on top), the
  // text, the border, and an underline, as OKLab, so the review can say how far hover moves it.
  const cv = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  const rgba = (str) => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = "rgba(0,0,0,0)"; cv.fillStyle = str; cv.fillRect(0, 0, 1, 1); const d = cv.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  const over = (t, u) => [0, 1, 2].map((k) => t[k] * t[3] + u[k] * (1 - t[3])).concat(1);
  const lab = ([r, g, b]) => { const f = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; const [R, G, B] = [f(r), f(g), f(b)]; const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B), m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B), s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B); return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]; };
  window.__nwPaint = (i, box) => { const e = document.querySelector(box ? '[data-nwbox~="' + i + '"]' : '[data-nwb="' + i + '"]'), c = getComputedStyle(e), a = getComputedStyle(e, "::after");
    const chain = []; for (let p = e; p; p = p.parentElement) { const f = rgba(getComputedStyle(p).backgroundColor); if (f[3]) chain.unshift(f); }
    let fill = [255, 255, 255, 1]; for (const f of chain) fill = over(f, fill);
    if (a.content !== "none" && +a.opacity) { const w = rgba(a.backgroundColor); w[3] *= +a.opacity; fill = over(w, fill); }
    const edge = parseFloat(c.borderBottomWidth) > 0 ? over(rgba(c.borderBottomColor), fill) : fill;
    return JSON.stringify({ fill: lab(fill), text: lab(over(rgba(c.color), fill)), border: lab(edge), underline: c.textDecorationLine.includes("underline"), shadow: c.boxShadow + c.transform + c.opacity }); };
  window.__nwRing = (i) => { const e = document.querySelector('[data-nwb="' + i + '"]'), c = getComputedStyle(e); const on = (x) => x.outlineStyle !== "none" && parseFloat(x.outlineWidth) > 0, pseudo = (p) => { const x = getComputedStyle(e, p); return x.content !== "none" && on(x); }; return JSON.stringify({ outline: on(c) || pseudo("::before") || pseudo("::after"), shadow: c.boxShadow }); };
  return JSON.stringify({ info, durs: [...durs], eases: [...eases] });
})()`;

// Overlays: the page's closed dialogs and popovers, which no audit sees until they open. Defines window.__nwo: steps(chrome)
// lists them, a tabbed one once per tab; open(i) opens one (and any it sits in) as its invoker would and narrows the audits
// to it; close() puts the page back. The shell's own (the settings, search: outside main) are the same on
// every page, so chrome is true on CHROME_PAGES only.
const CHROME_PAGES = ["site/docs/docs-home.html", "site/components.html"];
const OVERLAYS = `(() => {
  if (window.__nwo) return 1;
  const OVER = "dialog, [popover]", shut = (e) => e.matches("dialog") ? !e.open : !e.matches(":popover-open");
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const list = [], atLoad = new Set([...document.querySelectorAll(OVER)].filter((e) => !shut(e)));
  // Overlays and disclosures fade and grow in (the reset's entry motion): audit them at rest, not mid-fade.
  if (!document.getElementById("nwo-still")) document.head.insertAdjacentHTML("beforeend", "<style id='nwo-still'>dialog, [popover], dialog::backdrop, [popover]::backdrop, details::details-content { transition: none !important; }</style>");
  const invoker = (e) => e.id && document.querySelector('[popovertarget="' + e.id + '"], [commandfor="' + e.id + '"], [interestfor="' + e.id + '"]');
  const show = async (e) => {
    const up = e.parentElement && e.parentElement.closest(OVER);
    if (up && shut(up)) await show(up);
    if (!shut(e)) return;
    const by = invoker(e);
    if (by) by.scrollIntoView({ block: "center", behavior: "instant" });
    if (e.matches('[aria-label="Search Nowind"]')) { document.querySelector("[data-search-open]").click(); await wait(400); }
    else if (e.matches("dialog")) e.showModal();
    else e.showPopover(by ? { source: by } : {});
  };
  window.__nwo = {
    steps(chrome) {
      list.length = 0;
      for (const e of document.querySelectorAll(OVER)) {
        if (e.closest("[data-page-css] ~ *, template") || (!e.closest("main") && !chrome) || !shut(e)) continue;
        const name = e.id || e.getAttribute("aria-label") || e.tagName.toLowerCase();
        const tabs = [...e.querySelectorAll("[role=tab]")].filter((t) => t.closest(OVER) === e);
        if (tabs.length) tabs.forEach((t) => list.push({ e, tab: t, name: name + " / " + t.textContent.trim() }));
        else list.push({ e, name });
      }
      return JSON.stringify(list.map((x) => x.name));
    },
    async open(i) {
      const { e, tab } = list[i];
      await show(e);
      if (tab) tab.click();
      document.activeElement?.blur?.();  // opening focuses a control, whose focus look would pass for its look at rest
      await wait(40);
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      window.nowindWithin = e;
      return !shut(e);
    },
    close() {
      window.nowindWithin = null;
      for (const e of [...document.querySelectorAll(OVER)].reverse()) if (!shut(e) && !atLoad.has(e)) { if (e.matches("dialog")) e.close(); else e.hidePopover(); }
      scrollTo({ top: 0, behavior: "instant" });
      return 1;
    },
  };
  return 1;
})()`;
// Runs what on each overlay of the page, open, and returns its findings named by the overlay. An overlay that won't open is a finding.
async function eachOverlay(ev, page, what) {
  const out = [];
  await ev(OVERLAYS);
  const names = JSON.parse(await ev(`__nwo.steps(${CHROME_PAGES.includes(page)})`));
  for (let i = 0; i < names.length; i++) {
    const open = await ev(`__nwo.open(${i}).catch((e) => String(e))`);
    if (open === true) for (const f of await what()) out.push({ ...f, where: `open ${names[i]}: ${f.where}` });
    else out.push({ rule: "overlay-opens", where: `open ${names[i]}`, detail: open === false ? "stays closed" : open });
    await ev("__nwo.close()");
  }
  return out;
}

// Opens each customizable select's picker in turn, as a click would (showPicker needs a user gesture, which
// Runtime.evaluate grants), and runs the geometry audit's picker rule on it open, so options are measured as drawn.
// A picker that won't open is a finding. Escape closes it.
async function eachPicker(send, s) {
  const out = [], ev = async (expression, userGesture = false) => (await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true, userGesture }, s)).result?.value;
  const n = (await ev("window.nowindPickers ? window.nowindPickers() : 0")) || 0;
  for (let i = 0; i < n; i++) {
    const open = await ev(`window.nowindPickerOpen(${i})`, true);
    await ev("new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))");
    const found = open === true ? await ev(`JSON.stringify(window.nowindPickerAudit(${i}))`) : null;
    if (open !== true) out.push({ rule: "picker", where: `select ${i + 1}`, detail: `picker won't open: ${open}` });
    else for (const f of JSON.parse(found) || []) out.push({ ...f, where: `open ${f.where}` });
    for (const type of ["keyDown", "keyUp"]) await send("Input.dispatchKeyEvent", { type, key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 }, s);
  }
  return out;
}

// How far hover moves an element: the furthest of its fill, text and border, in OKLab. An underline, a shadow, a move or a
// fade counts as enough by itself.
const HOVER_MIN = 0.08, strengths = [];
const strength = (a, b) => (a.underline !== b.underline || a.shadow !== b.shadow ? 1 : Math.max(...["fill", "text", "border"].map((k) => Math.hypot(...a[k].map((v, n) => v - b[k][n])))));
async function behaviourPage(send, sessionId) {
  const out = [];
  await send("DOM.enable", {}, sessionId);
  await send("CSS.enable", {}, sessionId);
  const ev = async (expression) => { const { result, exceptionDetails } = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true }, sessionId); if (exceptionDetails) throw new Error(exceptionDetails.exception?.description?.split("\n")[0] || exceptionDetails.text); return result.value; };
  await ev(READY);
  // At rest nothing has the focus: a page may give it to its own search field as it opens.
  await ev("document.activeElement?.blur()");
  const { info, durs, eases } = JSON.parse(await ev(BEHAVIOUR_SETUP));
  const { root } = await send("DOM.getDocument", { depth: 0 }, sessionId);
  const { nodeIds } = await send("DOM.querySelectorAll", { nodeId: root.nodeId, selector: "[data-nwb]" }, sessionId);
  const LAYOUT = /\b(all|width|height|inline-size|block-size|margin|padding|inset|top|left|right|bottom)\b/;
  const boxIds = {};
  for (const id of (await send("DOM.querySelectorAll", { nodeId: root.nodeId, selector: "[data-nwbox]" }, sessionId)).nodeIds) {
    const { attributes } = await send("DOM.getAttributes", { nodeId: id }, sessionId);
    for (const k of attributes[attributes.indexOf("data-nwbox") + 1].split(" ")) boxIds[k] = id;
  }
  const force = (nodeId, forcedPseudoClasses) => send("CSS.forcePseudoState", { nodeId, forcedPseudoClasses }, sessionId);
  const snaps = [];
  for (let i = 0; i < info.length; i++) {
    const e = info[i], nodeId = nodeIds[i];
    // motion, read at rest before the freeze
    if (e.prop !== "none" && e.dur.split(",").some((d) => d.trim() !== "0s")) {
      if (LAYOUT.test(e.prop)) out.push({ rule: "motion-tokens", where: e.where, detail: `transitions ${e.prop.slice(0, 60)}` });
      const badDur = e.dur.split(",").map((d) => d.trim()).find((d) => !durs.includes(d));
      if (badDur) out.push({ rule: "motion-tokens", where: e.where, detail: `duration ${badDur} is not a motion token (${durs.filter((d) => d !== "0s").join(", ")})` });
      const ease = e.ease.split(/,(?![^(]*\))/).map((x) => x.trim()).find((x) => !eases.includes(x));
      if (ease) out.push({ rule: "motion-tokens", where: e.where, detail: `easing ${ease.slice(0, 40)} is not a motion token` });
    }
    if (!nodeId) continue;
    const boxId = e.boxed ? boxIds[i] : null, hoverId = boxId || nodeId, snap = () => ev(`__nwSnap(${i}, ${boxId ? "true" : "false"})`);
    // One element's states, sent together: a session runs its commands in the order sent, so each snapshot still reads
    // the state forced just before it, without a round trip between them.
    const paint = () => ev(`__nwPaint(${i}, ${boxId ? "true" : "false"})`);
    const sent = [snap(), paint(), force(hoverId, ["hover"]), snap(), paint(), force(hoverId, ["hover", "active"]), snap(), force(hoverId, []), force(nodeId, ["focus", "focus-visible"])];
    if (boxId) sent.push(force(boxId, ["focus-within"]));
    sent.push(snap(), ev(`__nwRing(${i})`), force(nodeId, []));
    if (boxId) sent.push(force(boxId, []));
    const got = await Promise.all(sent);
    const [rest, restPaint, , hover, hoverPaint, , press] = got.map((x, k) => (k === 1 || k === 4 ? JSON.parse(x) : x)), at = boxId ? 10 : 9, focused = got[at], ring = JSON.parse(got[at + 1]);
    snaps[i] = { rest, hover };
    if (e.disabled) { if (hover !== rest) out.push({ rule: "disabled", where: e.where, detail: "changes on hover while disabled" }); continue; }
    // A pointer-only reveal (an interest invoker out of the tab order: a chart's datum strip) answers hover with its
    // target, a tooltip in the top layer, and its data is also in the chart's table, so hover and target don't apply.
    if (e.reveal) continue;
    if (!e.on && !e.field && hover === rest && !e.inText && !e.label) out.push({ rule: "hover", where: e.where, detail: "no visible change on hover" });
    else if (!e.on && !e.inText && !e.label && !e.bare && hover !== rest) {
      const by = strength(restPaint, hoverPaint);
      if (process.env.NW_STRENGTH) strengths.push({ where: e.where, by });
      if (by < HOVER_MIN) out.push({ rule: "hover-strength", where: e.where, detail: `hover moves it ${by.toFixed(3)} (at least ${HOVER_MIN} in OKLab: a fill, a text or border colour, or an underline)` });
    }
    if (!e.on && e.state && press === hover) out.push({ rule: "press", where: e.where, detail: "press looks the same as hover" });
    const ringed = ring.outline || /\d/.test(ring.shadow);
    if (e.field ? focused === rest && !ringed : !ringed) out.push({ rule: "focus", where: e.where, detail: e.field ? "no change on focus" : "no ring on focus-visible" });
    if (!e.inText && !e.label && (e.w < 24 || e.h < 24)) {
      // WCAG 2.5.8 spacing exception: a 24px circle on the target's centre touches no other target.
      const dist = (x, y, [l, t, r, b]) => Math.hypot(Math.max(l - x, 0, x - r), Math.max(t - y, 0, y - b));
      const crowded = info.some((o, k) => k !== i && !o.inText && (dist(e.x, e.y, o.rect) < 12 || ((o.w < 24 || o.h < 24) && Math.hypot(o.x - e.x, o.y - e.y) < 24)));
      if (crowded) out.push({ rule: "target", where: e.where, detail: `${e.w.toFixed(0)}×${e.h.toFixed(0)}px with another target within 12px (24×24 minimum, or spacing)` });
    }
  }
  // on-vs-hover: a chosen element against a hovered sibling of the same kind that is not chosen
  for (let i = 0; i < info.length; i++) {
    const e = info[i];
    if (!e.on || e.disabled || !snaps[i]) continue;
    const j = info.findIndex((x, k) => k !== i && !x.on && !x.disabled && x.sig === e.sig && snaps[k]);
    if (j >= 0 && snaps[j].hover === snaps[i].rest) out.push({ rule: "on-vs-hover", where: e.where, detail: "the chosen item looks like a hovered one" });
  }
  await ev(`document.getElementById("nwb-still")?.remove(), 1`);
  await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] }, sessionId);
  const slow = JSON.parse(await ev(`JSON.stringify([...document.querySelectorAll("[data-nwb]")].filter((e) => getComputedStyle(e).transitionDuration.split(",").some((d) => parseFloat(d) * (d.trim().endsWith("ms") ? 1 : 1000) > 1)).slice(0, 5).map((e) => e.getAttribute("data-nwb")))`));
  for (const i of slow) out.push({ rule: "reduced", where: info[i].where, detail: "still transitions under prefers-reduced-motion: reduce" });
  await send("Emulation.setEmulatedMedia", { features: [] }, sessionId);
  return out;
}

// Vocabulary (packages/core/generated/nowind.recipes.manifest.json): each recipe must render exactly as its utility stack. Builds a
// pair for every class (the recipe's utilities against the class, tones on their base), then compares every computed
// property, and the state layer's ::after, at rest and with :hover, :hover:active and :focus-visible forced.
async function vocabularyPage(send, sessionId) {
  const { classes } = JSON.parse(readFileSync(join(root, "packages/core/generated/nowind.recipes.manifest.json"), "utf8"));
  const byName = Object.fromEntries(classes.map((c) => [c.class, c.recipe]));
  const sized = Object.fromEntries(classes.filter((c) => c.of).map((c) => [c.class, c]));
  const base = (n) => sized[n]?.of || (n.startsWith("btn-") ? "btn" : n.startsWith("badge-") ? "badge" : n.startsWith("alert-") ? "alert" : null);
  const TAG = { btn: "button", "icon-btn": "button", segment: "button", badge: "span", field: "div", card: "div", segmented: "div", select: "select", textarea: "textarea", tab: "button", "menu-item": "a", alert: "div" };
  // A size recipe goes with its base (btn btn-lg) and stands for the base's stack with its md size swapped for this one.
  const stackOf = (b, n) => { if (!sized[n]) return `${byName[b]} ${byName[n]}`; const drop = new Set(sized[n].replaces.split(/\s+/)); return [...byName[b].split(/\s+/).filter((t) => !drop.has(t)), byName[n]].join(" "); };
  const pairs = classes.map(({ class: n }) => {
    const b = base(n), root2 = b || n;
    return { n, tag: TAG[root2] || "div", a: b ? stackOf(b, n) : byName[n], c: b ? `${b} ${n}` : n };
  });
  for (const n of Object.keys(sized)) for (const tone of classes.map((c) => c.class).filter((t) => base(t) === "btn" && !sized[t]))
    if (["btn", "icon-btn"].includes(sized[n].of)) pairs.push({ n: `${sized[n].of} ${n} ${tone}`, tag: "button", a: `${stackOf(sized[n].of, n)} ${byName[tone]}`, c: `${sized[n].of} ${n} ${tone}` });
  pairs.push({ n: "segment (pressed)", tag: "button", a: byName.segment, c: "segment", pressed: true });
  for (const holder of ["icon-btn"]) for (const tone of classes.map((c) => c.class).filter((n) => base(n) === "btn" && !sized[n]))
    pairs.push({ n: `${holder} ${tone}`, tag: "button", a: `${byName[holder]} ${byName[tone]}`, c: `${holder} ${tone}` });
  const ev = async (expression) => { const { result, exceptionDetails } = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true }, sessionId); if (exceptionDetails) throw new Error(exceptionDetails.exception?.description?.split("\n")[0] || exceptionDetails.text); return result.value; };
  await ev(READY);
  await ev(`new Promise((r) => { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "/packages/core/dist/nowind.recipes.css"; l.onload = r; document.head.append(l); })`);
  await ev(`(() => {
    const pairs = ${JSON.stringify(pairs)};
    const box = document.createElement("div"); box.id = "nwv"; box.className = "flex flex-wrap items-start gap-4 p-inset rounded-md border";
    const inner = (p) => p.n.startsWith("icon-btn") ? '<i class="icon ph ph-gear"></i>' : p.tag === "div" ? '<span>Body</span>' : '<i class="icon p-0.5 ph ph-check"></i><span>Label</span>';
    pairs.forEach((p, i) => {
      for (const [side, cls] of [["a", p.a], ["c", p.c]]) {
        const wrap = document.createElement("div"); wrap.className = p.n.startsWith("segment") ? "inline-flex items-center h-8 rounded-sm border-2 border-transparent bg-neutral-a2" : "";
        const e = document.createElement(p.tag); e.className = cls; e.innerHTML = inner(p); e.setAttribute("data-nwv", i + side);
        if (p.n.startsWith("segment")) e.setAttribute("aria-pressed", p.pressed ? "true" : "false");
        wrap.append(e); box.append(wrap);
      }
    });
    document.querySelector("main").prepend(box);
    const still = document.createElement("style"); still.id = "nwv-still"; still.textContent = "*, *::before, *::after { transition: none !important; }"; document.head.append(still);
    window.__nwvSnap = (id) => { const e = document.querySelector('[data-nwv="' + id + '"]'), c = getComputedStyle(e), a = getComputedStyle(e, "::after"), r = e.getBoundingClientRect(), o = {};
      for (const k of c) if (!/^(transition|animation|will-change|inset-|left|right|top|bottom|translate|block-size|inline-size|width|height|perspective-origin|transform-origin|anchor)/.test(k)) o[k] = c.getPropertyValue(k);
      for (const k of ["opacity", "background-color", "content", "border-radius"]) o["::after " + k] = a.getPropertyValue(k);
      o.w = Math.round(r.width * 10) / 10; o.h = Math.round(r.height * 10) / 10; return JSON.stringify(o); };
    return 1;
  })()`);
  const { root: doc } = await send("DOM.getDocument", { depth: 0 }, sessionId);
  await send("DOM.enable", {}, sessionId); await send("CSS.enable", {}, sessionId);
  const node = async (id) => (await send("DOM.querySelector", { nodeId: doc.nodeId, selector: `[data-nwv="${id}"]` }, sessionId)).nodeId;
  const out = [];
  for (let i = 0; i < pairs.length; i++) {
    const na = await node(i + "a"), nc = await node(i + "c");
    for (const state of [[], ["hover"], ["hover", "active"], ["focus", "focus-visible"]]) {
      await send("CSS.forcePseudoState", { nodeId: na, forcedPseudoClasses: state }, sessionId);
      await send("CSS.forcePseudoState", { nodeId: nc, forcedPseudoClasses: state }, sessionId);
      const A = JSON.parse(await ev(`__nwvSnap("${i}a")`)), C = JSON.parse(await ev(`__nwvSnap("${i}c")`));
      const diff = Object.keys(A).filter((k) => A[k] !== C[k]);
      if (diff.length) { out.push({ rule: "equivalence", where: `.${pairs[i].n}${state.length ? ":" + state.join(":") : ""}`, detail: diff.slice(0, 4).map((k) => `${k}: ${C[k]} (stack: ${A[k]})`).join("; ") }); break; }
    }
    await send("CSS.forcePseudoState", { nodeId: na, forcedPseudoClasses: [] }, sessionId);
    await send("CSS.forcePseudoState", { nodeId: nc, forcedPseudoClasses: [] }, sessionId);
  }
  await ev(`document.getElementById("nwv")?.remove(); document.getElementById("nwv-still")?.remove(); 1`);
  return out;
}

// Which checkout a port serves: "ours", "other" (another root, or not Nowind's server) or "none".
async function probe(port) {
  try {
    const r = await fetch(`http://localhost:${port}/site/index.html`, { method: "HEAD" });
    return r.ok && decodeURIComponent(r.headers.get("x-nowind-root") || "") === root ? "ours" : "other";
  } catch { return "none"; }
}

// Headless Chromium and the server this run started; killed however the run ends.
let chrome = null, server = null;
process.on("exit", () => { try { chrome?.kill(); } catch {} try { server?.kill(); } catch {} });
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => process.exit(130));

async function main() {
  // Use a server that serves this checkout, or start one on the first free port, so a run never audits another tree.
  let port = 8765, state = await probe(port);
  while (state === "other" && port < 8799) state = await probe(++port);
  if (state === "other") { console.error("review: ports 8765-8799 all serve something else. Fix: stop one of those servers."); process.exit(2); }
  PORT = port; BASE = `http://localhost:${PORT}`;
  if (state === "none") {
    server = spawn(process.execPath, [join(root, "apps/playground/serve.mjs"), String(PORT)], { stdio: "ignore" });
    for (let i = 0; i < 50 && (await probe(PORT)) !== "ours"; i++) await new Promise((r) => setTimeout(r, 100));
  }
  const bin = chromePath();
  if (!bin) { console.error("review: no Chromium found. Fix: set NOWIND_CHROME to a Chrome or chrome-headless-shell binary, or run `npx playwright install chromium-headless-shell`."); process.exit(2); }
  chrome = spawn(bin, ["--headless", "--remote-debugging-port=0", "--no-first-run", "--hide-scrollbars", "--force-color-profile=srgb", "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
  const wsUrl = await new Promise((res, rej) => {
    let buf = "";
    chrome.stderr.on("data", (d) => { buf += d; const m = buf.match(/DevTools listening on (ws:\/\/\S+)/); if (m) res(m[1]); });
    chrome.on("exit", () => rej(new Error("Chromium exited before it listened")));
    chrome.on("error", (e) => rej(new Error(`Chromium did not start: ${e.message}`)));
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
  // An event listener; a timeout removes it, so a stale one never takes the tab's next event.
  const once = (method, sessionId, ms) => new Promise((res) => { const drop = () => { const k = listeners.indexOf(l); if (k > -1) listeners.splice(k, 1); }; const l = (m) => { if (m.method === method && m.sessionId === sessionId) { drop(); res(m.params); } }; listeners.push(l); if (ms) setTimeout(() => { drop(); res(null); }, ms); });

  // A tab in a browser context of its own, so its stored root size never reaches another tab.
  const openTab = async () => {
    const { browserContextId } = await send("Target.createBrowserContext");
    const { targetId } = await send("Target.createTarget", { url: "about:blank", browserContextId });
    const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
    await send("Page.enable", {}, sessionId);
    await send("Runtime.enable", {}, sessionId);
    return sessionId;
  };
  const sessionId = await openTab();
  // Navigate and wait for load, at most 15 seconds, so a page that never finishes loading cannot hang the run.
  const go = async (url, sessionId_ = sessionId) => {
    const sessionId = sessionId_;
    const loaded = once("Page.loadEventFired", sessionId, 15000); await send("Page.navigate", { url }, sessionId); await loaded;
    // A page that draws after load (the A2UI gallery) says so on the root; wait for it, at most 10s.
    await send("Runtime.evaluate", { expression: `(async () => { for (let i = 0; i < 100 && document.documentElement.dataset.gallery !== "ready" && (document.documentElement.dataset.gallery || /[?&]gallery/.test(location.search)); i++) await new Promise((r) => setTimeout(r, 100)); return 1; })()`, awaitPromise: true }, sessionId);
  };
  const evIn = (s) => async (expression) => { const { result, exceptionDetails } = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true }, s); if (exceptionDetails) throw new Error(exceptionDetails.exception?.description?.split("\n")[0] || exceptionDetails.text); return result.value; };
  if (args.includes("--self-test")) {
    // Break the showcase deliberately (one in the A2UI gallery, four in a closed dialog) and confirm the layout, geometry, paint, behaviour and vocabulary checks report each rule.
    await send("Emulation.setDeviceMetricsOverride", { width: 768, height: 900, deviceScaleFactor: 1, mobile: false }, sessionId);
    await go(`${BASE}/site/components.html?audit=layout,paint,geometry`);
    const res = {};
    for (const expr of [SELF_TEST, PAINT_SELF_TEST]) {
      const { result } = await send("Runtime.evaluate", { awaitPromise: true, returnByValue: true, expression: expr }, sessionId);
      Object.assign(res, JSON.parse(result.value));
    }
    const ev = async (expression) => (await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true }, sessionId)).result.value;
    const host = `document.querySelector("#data .p-6.rounded-md")`;
    const BREAKS = {
      hover: `${host}.insertAdjacentHTML("beforeend", '<button id="nwt" class="inline-flex items-center h-8 px-4 border border-transparent bg-neutral-3"><span>No hover</span></button>')`,
      "hover-strength": `${host}.insertAdjacentHTML("beforeend", '<button id="nwt" class="inline-flex items-center h-8 px-4 border border-transparent bg-neutral-3 hover:bg-neutral-4"><span>Weak</span></button>')`,
      press: `${host}.insertAdjacentHTML("beforeend", '<button id="nwt" class="inline-flex items-center h-8 px-4 border border-transparent bg-neutral-3 state"><span>Press</span></button><style id="nwt2">#nwt:active::after{opacity:var(--state-hover)!important}</style>')`,
      focus: `${host}.insertAdjacentHTML("beforeend", '<button id="nwt" class="inline-flex items-center h-8 px-4 border state bg-neutral-3 outline-none"><span>No ring</span></button><style id="nwt2">#nwt:focus-visible{outline:none!important}</style>')`,
      disabled: `${host}.insertAdjacentHTML("beforeend", '<button id="nwt" disabled class="inline-flex items-center h-8 px-4 border border-transparent bg-neutral-3"><span>Disabled</span></button><style id="nwt2">#nwt:hover{background-color:var(--neutral-5)!important}</style>')`,
      "on-vs-hover": `${host}.insertAdjacentHTML("beforeend", '<div id="nwt"><button aria-pressed="true" class="inline-flex items-center h-8 px-4 border-0 bg-transparent hover:bg-neutral-4 pressed:bg-neutral-4"><span>A</span></button><button aria-pressed="false" class="inline-flex items-center h-8 px-4 border-0 bg-transparent hover:bg-neutral-4 pressed:bg-neutral-4"><span>B</span></button></div>')`,
      target: `${host}.insertAdjacentHTML("beforeend", '<div id="nwt" class="flex"><button class="state bg-neutral-3" style="width:12px;height:12px;padding:0" aria-label="a"></button><button class="state bg-neutral-3" style="width:12px;height:12px;padding:0" aria-label="b"></button></div>')`,
      "motion-tokens": `${host}.insertAdjacentHTML("beforeend", '<button id="nwt" class="inline-flex items-center h-8 px-4 border state bg-neutral-3"><span>Slow</span></button><style id="nwt2">#nwt{transition-duration:333ms!important}</style>')`,
      reduced: `${host}.insertAdjacentHTML("beforeend", '<button id="nwt" class="inline-flex items-center h-8 px-4 border state bg-neutral-3" style="transition-duration:160ms !important"><span>Moves</span></button>')`,
    };
    {
      // Vocabulary: a recipe that drifts from its stack is caught.
      await go(`${BASE}/site/components.html`);
      const before = await vocabularyPage(send, sessionId), clean = before.length === 0;
      if (!clean) console.error("vocabulary before the break:", JSON.stringify(before.slice(0, 3)));
      await ev(`(() => { const s = document.createElement("style"); s.id = "nwt-v"; s.textContent = "@layer nowind.recipes { .btn { padding-inline: 3px !important; } }"; document.head.append(s); return 1; })()`);
      const got = (await vocabularyPage(send, sessionId)).some((f) => f.rule === "equivalence");
      res.equivalence = !clean ? "already reported before the break" : got ? "caught" : "missed";
    }
    {
      // The A2UI gallery: the review reaches what the runtime draws, so a break inside a gallery frame is caught.
      await go(`${BASE}/site/playground/a2ui/index.html?gallery&audit=layout`);
      const count = async () => await ev(`(async () => { for (let i = 0; i < 50 && typeof window.nowindRunLayoutAudit !== "function"; i++) await new Promise((r) => setTimeout(r, 100)); await document.fonts.ready; return window.nowindRunLayoutAudit().filter((f) => f.rule === "text-overflow").length; })()`);
      const before = await count();
      await ev(`(() => { document.querySelector('[data-example^="pattern-"]').insertAdjacentHTML("beforeend", '<p id="nwt-g" style="width:60px;white-space:nowrap">This text will not wrap here</p>'); return 1; })()`);
      const after = await count();
      res["gallery-reached"] = after > before ? "caught" : "missed";
    }
    await go(`${BASE}/site/components.html`);
    const base = new Set((await behaviourPage(send, sessionId)).map((f) => f.rule));
    for (const [rule, js] of Object.entries(BREAKS)) {
      if (base.has(rule)) { res[rule] = "already reported before the break"; continue; }
      await ev(js);
      const got = (await behaviourPage(send, sessionId)).some((f) => f.rule === rule);
      await ev(`document.getElementById("nwt")?.remove(); document.getElementById("nwt2")?.remove(); 1`);
      res[rule] = got ? "caught" : "missed";
    }
    {
      // Neither box is checked. Only the indeterminate one should count as chosen.
      const box = '<input type="checkbox" class="nwt-mixed" style="appearance:none;background:transparent;border:0;width:32px;height:32px;box-shadow:none;outline:none">';
      await ev(`${host}.insertAdjacentHTML("beforeend", '<div id="nwt">${box}${box}</div>'); document.querySelector("#nwt input").indeterminate = true`);
      const got = (await behaviourPage(send, sessionId)).some(f => f.rule === "on-vs-hover" && f.where.includes("input.nwt-mixed"));
      await ev('document.getElementById("nwt").remove()');
      res["mixed-checkbox"] = got ? "caught" : "missed";
    }
    {
      // Overlays: a break inside a closed dialog, or one that won't open, is caught by the layout and behaviour checks.
      await go(`${BASE}/site/components.html?audit=layout`);
      await ev(READY);
      const layout = async () => await eachOverlay(evIn(sessionId), "site/utilities.html", async () => JSON.parse(await ev("JSON.stringify(window.nowindRunLayoutAudit())")));
      const press = async () => await eachOverlay(evIn(sessionId), "site/utilities.html", () => behaviourPage(send, sessionId));
      const dlg = `document.getElementById("confirm-dialog")`;
      const OVER_BREAKS = {
        "overlay-text-overflow": [layout, "text-overflow", `${dlg}.insertAdjacentHTML("beforeend", '<p id="nwt" style="width:60px;white-space:nowrap">This text will not wrap here</p>')`],
        "overlay-overflow": [layout, "overlay-overflow", `${dlg}.style.cssText = "width:3000px;max-width:none"`],
        "overlay-opens": [layout, "overlay-opens", `${dlg}.showModal = () => {}`],
        "overlay-hover": [press, "hover", `${dlg}.insertAdjacentHTML("beforeend", '<button id="nwt" class="inline-flex items-center h-8 px-4 border border-transparent bg-neutral-3"><span>No hover</span></button>')`],
      };
      for (const [name, [run, rule, js]] of Object.entries(OVER_BREAKS)) {
        const seen = async () => (await run()).filter((f) => f.rule === rule && f.where.startsWith("open confirm-dialog")).length;
        if (await seen()) { res[name] = "already reported before the break"; continue; }
        await ev(`${js}; 1`);
        res[name] = (await seen()) ? "caught" : "missed";
        await ev(`document.getElementById("nwt")?.remove(); ${dlg}.style.cssText = ""; delete ${dlg}.showModal; 1`);
      }
    }
    {
      // An open picker: options the browser draws taller than their declared size are caught only with the picker open.
      await go(`${BASE}/site/components.html?audit=geometry`);
      const drawn = async () => { await ev(`(async () => { for (let i = 0; i < 50 && typeof window.nowindRunGeometryAudit !== "function"; i++) await new Promise((r) => setTimeout(r, 100)); await document.fonts.ready; window.nowindRunGeometryAudit(); return 1; })()`); return (await eachPicker(send, sessionId)).filter((f) => / as drawn /.test(f.detail)).length; };
      if (await drawn()) res["picker-drawn"] = "already reported before the break";
      else {
        await ev(`(() => { document.head.insertAdjacentHTML("beforeend", "<style id='nwt-pd'>.select-base option { padding-block: 6px !important; }</style>"); return 1; })()`);
        res["picker-drawn"] = (await drawn()) ? "caught" : "missed";
        await ev(`document.getElementById("nwt-pd")?.remove(); 1`);
      }
    }
    ws.close();
    for (const [rule, v] of Object.entries(res)) console.log(`${v === "caught" ? "PASS" : "FAIL"}  self-test "${rule}" ${v}`);
    const bad = Object.values(res).some((v) => v !== "caught");
    console.log(bad ? "review self-test: a break went unreported" : "review self-test: every break was caught");
    process.exit(bad ? 1 : 0);
  }
  const { audits, globals } = DOMAINS[domain];
  const findings = [];
  const total = pages.length * widths.length * roots.length;
  let done = 0;
  // Every page at every width and root, shared out among the tabs; findings keep the matrix's order.
  const jobs = roots.flatMap((rootSize) => widths.flatMap((width) => pages.map((page) => ({ rootSize, width, page }))));
  const results = [];
  const audit = async (s, { rootSize, width, page }) => {
    const out = [];
    const url = `${BASE}/${page}${page.includes("?") ? "&" : "?"}audit=${audits.join(",")}`;
    await go(url, s);
    if (DOMAINS[domain].custom) {
      const put = (list) => { for (const f of list) out.push({ domain, audit: domain, page, width, root: rootSize, ...f }); };
      if (domain === "vocabulary") put(await vocabularyPage(send, s));
      else { put(await behaviourPage(send, s)); put(await eachOverlay(evIn(s), page, () => behaviourPage(send, s))); }
      return out;
    }
    // A just-loaded transparent control can still be fading from the browser's default fill.
    // Measure settled borders and padding, without waiting on looping keyframe animations.
    const settle = domain === "form" ? "await Promise.allSettled(document.getAnimations().filter(a => a instanceof CSSTransition && a.playState === 'running').map(a => a.finished));" : "";
    const expr = `(async () => { for (let i = 0; i < 100 && !(document.readyState === "complete" && ${JSON.stringify(Object.values(globals))}.every((g) => typeof window[g] === "function")); i++) await new Promise((r) => setTimeout(r, 100)); await document.fonts.ready; await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); ${settle} const out = {}; ${audits.map((a) => `out.${a} = window.${globals[a]} ? window.${globals[a]}() : [{ rule: \"missing\", where: \"page\", detail: \"${globals[a]} is not defined\" }];`).join(" ")} return JSON.stringify(out); })()`;
    let { result, exceptionDetails } = await send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true }, s);
    if (!exceptionDetails && /"rule":"missing"/.test(result.value)) {
      // A page that loaded too slowly to run site.js gets one more try before its audits count as missing.
      await go(url, s);
      ({ result, exceptionDetails } = await send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true }, s));
    }
    if (exceptionDetails) out.push({ domain, audit: "harness", rule: "error", page, width, root: rootSize, where: "page", detail: exceptionDetails.exception?.description?.split("\n")[0] || exceptionDetails.text });
    else {
      const put = (a, list) => { for (const f of list || []) out.push({ domain, audit: a, page, width, root: rootSize, ...f }); };
      for (const [a, list] of Object.entries(JSON.parse(result.value))) put(a, list);
      const ev = evIn(s);
      const over = await eachOverlay(ev, page, async () => Object.entries(JSON.parse(await ev(`(() => { const out = {}; ${audits.map((a) => `out.${a} = window.${globals[a]}();`).join(" ")} return JSON.stringify(out); })()`))).flatMap(([a, list]) => list.map((f) => ({ ...f, audit: a }))));
      for (const f of over) if (f.rule !== "page-overflow") put(f.audit || "layout", [f]);
      if (audits.includes("geometry")) for (const f of await eachPicker(send, s)) put("geometry", [f]);
    }
    return out;
  };
  // The slowest jobs start first, by the times the last run on this machine saved, so no tab is left with a long page
  // at the end (the A2UI gallery takes most of a minute in behaviour); a job with no saved time counts as the slowest.
  const timingsFile = join(root, "review", "timings.json"), key = ({ rootSize, width, page }) => `${domain}|${page}|${width}|${rootSize}`;
  let timings = {};
  try { timings = JSON.parse(readFileSync(timingsFile, "utf8")); } catch {}
  const order = jobs.map((_, i) => i).sort((a, b) => (timings[key(jobs[b])] ?? Infinity) - (timings[key(jobs[a])] ?? Infinity) || a - b);
  let next = 0;
  const worker = async (s) => {
    let rootNow = null, script = null;
    while (next < order.length) {
      const i = order[next++], job = jobs[i];
      if (job.rootSize !== rootNow) {
        if (script) await send("Page.removeScriptToEvaluateOnNewDocument", { identifier: script }, s);
        ({ identifier: script } = await send("Page.addScriptToEvaluateOnNewDocument", { source: `try{localStorage.setItem("nowind-root-size","${job.rootSize}");localStorage.removeItem("nowind-tier");localStorage.removeItem("nowind-color-mode")}catch(e){}` }, s));
        rootNow = job.rootSize;
      }
      await send("Emulation.setDeviceMetricsOverride", { width: job.width, height: 900, deviceScaleFactor: 1, mobile: job.width < 768 }, s);
      const t0 = Date.now();
      results[i] = await audit(s, job);
      timings[key(job)] = Date.now() - t0;
      done++;
      if (process.stdout.isTTY) process.stdout.write(`\rreview ${domain}: ${done}/${total}`);
    }
  };
  const asked = opt("jobs", String(Math.min(6, Math.max(1, Math.floor(availableParallelism() / 3)))));
  if (!/^[1-9]\d*$/.test(asked || "")) { console.error(`review: --jobs takes a positive whole number, not ${asked}`); process.exit(2); }
  const width_ = Math.min(jobs.length, Number(asked));
  const tabs = [sessionId, ...(await Promise.all(Array.from({ length: width_ - 1 }, openTab)))];
  await Promise.all(tabs.map(worker));
  mkdirSync(dirname(timingsFile), { recursive: true }); writeFileSync(timingsFile, JSON.stringify(timings) + "\n");
  findings.push(...results.flat());
  if (process.stdout.isTTY) process.stdout.write("\n");
  ws.close();
  if (process.env.NW_STRENGTH) writeFileSync(process.env.NW_STRENGTH, JSON.stringify(strengths));

  const dir = join(root, "review"); mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `${domain}.json`), JSON.stringify({ domain, pages, widths, roots, findings }, null, 1) + "\n");
  const groups = new Map();
  for (const f of findings) {
    const key = `${f.audit}|${f.rule}|${f.page}|${f.where}`;
    if (!groups.has(key)) groups.set(key, { ...f, contexts: [] });
    groups.get(key).contexts.push(`${f.width}/${f.root}`);
  }
  const byRule = {};
  for (const g of groups.values()) (byRule[`${g.audit}: ${g.rule}`] ||= []).push(g);
  const lines = [`# Review: ${domain}`, "", `${pages.length} pages × widths ${widths.join(", ")} × roots ${roots.join(", ")}: ${findings.length} findings, ${groups.size} distinct.`, ""];
  for (const [rule, gs] of Object.entries(byRule).sort((a, b) => b[1].length - a[1].length)) {
    lines.push(`## ${rule} (${gs.length})`, "");
    for (const g of gs) lines.push(`- ${g.page} ${g.where}: ${g.detail} [${g.contexts.length === widths.length * roots.length ? "all" : g.contexts.join(" ")}]`);
    lines.push("");
  }
  writeFileSync(join(dir, `${domain}.md`), lines.join("\n"));
  console.log(`review ${domain}: ${findings.length} findings, ${groups.size} distinct, across ${Object.keys(byRule).length} rules. Report: review/${domain}.md`);
  for (const [rule, gs] of Object.entries(byRule).sort((a, b) => b[1].length - a[1].length)) console.log(`  ${String(gs.length).padStart(4)}  ${rule}`);
  process.exit(args.includes("--strict") && findings.length ? 1 : 0);
}
main().catch((e) => { console.error(`review: ${e.message}`); process.exit(1); });
