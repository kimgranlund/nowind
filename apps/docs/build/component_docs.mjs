// Component docs data for apps/docs/build/templates.mjs: one entry per component, each a single HTML snippet that is both
// rendered live and shown as code, with when to use it and when not to. Utility classes only.

const escape = (s) => String(s).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#x27;");
const range = (a, b) => (b === undefined ? [...Array(a).keys()] : Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i));
const split = (s) => s.split(/\s+/).filter(Boolean);
const splitlines = (s) => { const l = s.split(/\r\n|\r|\n/); if (l.at(-1) === "") l.pop(); return l; };

import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { render, renderTree } from "../../../packages/components/lib/render.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");

export const BTN = "inline-flex items-center justify-center h-8 px-4 rounded-sm";
export const BTN_PRIMARY = `${BTN} state border border-transparent bg-neutral-12 fg-neutral-1 text-base font-medium cursor-pointer`;
export const TEXT_TRIGGER = "inline-flex items-center gap-0.5 h-8 px-0 rounded-xs border-0 bg-transparent fg-neutral-11 hover:fg-neutral-12 disabled:fg-neutral-11 text-base cursor-pointer";
export const BTN_SECONDARY = `${BTN} state border border-transparent bg-neutral-a2 fg-neutral-12 text-base font-medium cursor-pointer`;
export const FIELD = "h-8 px-4 rounded-sm border border-transparent hover:border-neutral-7 invalid:border-danger-7 bg-neutral-a2 text-base w-full";
export const BOX = "flex items-center gap-1 h-8 px-4 rounded-sm border border-transparent hover:border-neutral-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-a2 text-base cursor-text transition";
export const BARE = "grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12";
export const KBD = "inline-flex items-center justify-center h-6 min-w-6 px-1 rounded-2xs border border-neutral-6 bg-neutral-2 fg-neutral-11 text-sm font-mono";
export const NESTED_SELECT = "select-base w-fit shrink-0 h-6 ps-2.5 pe-0 rounded-xs border border-transparent bg-transparent hover:bg-neutral-4 active:bg-neutral-5 fg-neutral-12 text-base cursor-pointer";
export const NESTED_ICON = "inline-flex items-center justify-center size-6 p-0 rounded-xs state border border-transparent bg-transparent fg-neutral-11 hover:fg-neutral-12 cursor-pointer";
export const CARD = "p-6 rounded-md bg-neutral-1 border border-neutral-6";
export const MENU_ITEM = "flex items-center h-8 px-4 border border-transparent rounded-sm no-underline text-base fg-neutral-12 hover:bg-neutral-4 active:bg-neutral-5 selected:bg-neutral-12 selected:fg-neutral-1";

export const CALENDAR_DAYS = `    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-neutral-12 fg-neutral-12 pressed:fg-neutral-1 text-base tabular-nums cursor-pointer" aria-pressed="false" aria-label="1 March 2027"><span>1</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-neutral-12 fg-neutral-12 pressed:fg-neutral-1 text-base tabular-nums cursor-pointer" aria-pressed="false" aria-label="2 March 2027"><span>2</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-neutral-12 fg-accent-1-11 hover:fg-neutral-12 pressed:fg-neutral-1 text-base tabular-nums cursor-pointer font-semibold" aria-pressed="false" aria-current="date" aria-label="3 March 2027"><span>3</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-neutral-12 fg-neutral-12 pressed:fg-neutral-1 text-base tabular-nums cursor-pointer" aria-pressed="false" aria-label="4 March 2027"><span>4</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-neutral-12 fg-neutral-12 pressed:fg-neutral-1 text-base tabular-nums cursor-pointer" aria-pressed="true" aria-label="5 March 2027"><span>5</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-neutral-12 fg-neutral-12 pressed:fg-neutral-1 text-base tabular-nums cursor-pointer" aria-pressed="false" aria-label="6 March 2027"><span>6</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-neutral-12 fg-neutral-12 pressed:fg-neutral-1 text-base tabular-nums cursor-pointer" aria-pressed="false" aria-label="7 March 2027"><span>7</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-neutral-12 fg-neutral-12 pressed:fg-neutral-1 text-base tabular-nums cursor-pointer" aria-pressed="false" aria-label="8 March 2027"><span>8</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-neutral-12 fg-neutral-12 pressed:fg-neutral-1 text-base tabular-nums cursor-pointer" aria-pressed="false" aria-label="9 March 2027"><span>9</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-neutral-12 fg-neutral-12 pressed:fg-neutral-1 text-base tabular-nums cursor-pointer" aria-pressed="false" aria-label="10 March 2027"><span>10</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-neutral-12 fg-neutral-12 pressed:fg-neutral-1 text-base tabular-nums cursor-pointer" aria-pressed="false" aria-label="11 March 2027"><span>11</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-neutral-12 fg-neutral-12 pressed:fg-neutral-1 text-base tabular-nums cursor-pointer" aria-pressed="false" aria-label="12 March 2027"><span>12</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-neutral-12 fg-neutral-12 pressed:fg-neutral-1 text-base tabular-nums cursor-pointer" aria-pressed="false" aria-label="13 March 2027"><span>13</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-neutral-12 fg-neutral-12 pressed:fg-neutral-1 text-base tabular-nums cursor-pointer" aria-pressed="false" aria-label="14 March 2027"><span>14</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-neutral-12 fg-neutral-12 pressed:fg-neutral-1 text-base tabular-nums cursor-pointer" aria-pressed="false" aria-label="15 March 2027"><span>15</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-neutral-12 fg-neutral-12 pressed:fg-neutral-1 text-base tabular-nums cursor-pointer" aria-pressed="false" aria-label="16 March 2027"><span>16</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-neutral-12 fg-neutral-12 pressed:fg-neutral-1 text-base tabular-nums cursor-pointer" aria-pressed="false" aria-label="17 March 2027"><span>17</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-neutral-12 fg-neutral-12 pressed:fg-neutral-1 text-base tabular-nums cursor-pointer" aria-pressed="false" aria-label="18 March 2027"><span>18</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-neutral-12 fg-neutral-12 pressed:fg-neutral-1 text-base tabular-nums cursor-pointer" aria-pressed="false" aria-label="19 March 2027"><span>19</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-neutral-12 fg-neutral-12 pressed:fg-neutral-1 text-base tabular-nums cursor-pointer" aria-pressed="false" aria-label="20 March 2027"><span>20</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-neutral-12 fg-neutral-12 pressed:fg-neutral-1 text-base tabular-nums cursor-pointer" aria-pressed="false" aria-label="21 March 2027"><span>21</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-neutral-12 fg-neutral-12 pressed:fg-neutral-1 text-base tabular-nums cursor-pointer" aria-pressed="false" aria-label="22 March 2027"><span>22</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-neutral-12 fg-neutral-12 pressed:fg-neutral-1 text-base tabular-nums cursor-pointer" aria-pressed="false" aria-label="23 March 2027"><span>23</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-neutral-12 fg-neutral-12 pressed:fg-neutral-1 text-base tabular-nums cursor-pointer" aria-pressed="false" aria-label="24 March 2027"><span>24</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-neutral-12 fg-neutral-12 pressed:fg-neutral-1 text-base tabular-nums cursor-pointer" aria-pressed="false" aria-label="25 March 2027"><span>25</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-neutral-12 fg-neutral-12 pressed:fg-neutral-1 text-base tabular-nums cursor-pointer" aria-pressed="false" aria-label="26 March 2027"><span>26</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-neutral-12 fg-neutral-12 pressed:fg-neutral-1 text-base tabular-nums cursor-pointer" aria-pressed="false" aria-label="27 March 2027"><span>27</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-neutral-12 fg-neutral-12 pressed:fg-neutral-1 text-base tabular-nums cursor-pointer" aria-pressed="false" aria-label="28 March 2027"><span>28</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-neutral-12 fg-neutral-12 pressed:fg-neutral-1 text-base tabular-nums cursor-pointer" aria-pressed="false" aria-label="29 March 2027"><span>29</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-neutral-12 fg-neutral-12 pressed:fg-neutral-1 text-base tabular-nums cursor-pointer" aria-pressed="false" aria-label="30 March 2027"><span>30</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-neutral-12 fg-neutral-12 pressed:fg-neutral-1 text-base tabular-nums cursor-pointer" aria-pressed="false" aria-label="31 March 2027"><span>31</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-neutral-12 fg-neutral-8 pressed:fg-neutral-1 text-base tabular-nums cursor-pointer hover:fg-neutral-12" aria-pressed="false" aria-label="1 April 2027"><span>1</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-neutral-12 fg-neutral-8 pressed:fg-neutral-1 text-base tabular-nums cursor-pointer hover:fg-neutral-12" aria-pressed="false" aria-label="2 April 2027"><span>2</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-neutral-12 fg-neutral-8 pressed:fg-neutral-1 text-base tabular-nums cursor-pointer hover:fg-neutral-12" aria-pressed="false" aria-label="3 April 2027"><span>3</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-neutral-12 fg-neutral-8 pressed:fg-neutral-1 text-base tabular-nums cursor-pointer hover:fg-neutral-12" aria-pressed="false" aria-label="4 April 2027"><span>4</span></button>`;

export const GHOST_ICON = "inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent fg-neutral-11 cursor-pointer hover:fg-neutral-12";

// Components drawn from their contracts: the snippet is the contract's example rendered by packages/components/lib/render.mjs, so the
// markup lives once, in the contract, and the docs, the A2UI catalog and the runtime draw the same thing.
let _DRAWN = null;

// The markup of contract cid's example eid, drawn by packages/components/lib/render.mjs; with no eid, pattern cid's tree.
export function drawn(cid, eid = null) {
  if (_DRAWN == null) {
    const read = (d) => readdirSync(join(ROOT, d)).filter((n) => n.endsWith(".json")).map((n) => JSON.parse(readFileSync(join(ROOT, d, n), "utf8")));
    const byId = {};
    _DRAWN = {};
    for (const c of read("packages/components/components")) {
      byId[c.id] = c;
      _DRAWN[c.id] = Object.fromEntries((c.examples || []).map((x) => [x.id, render(c, x.props)]));
    }
    _DRAWN._patterns = Object.fromEntries(read("packages/patterns/patterns").map((p) => [p.id, renderTree(p.tree, byId, { prefix: "doc-" + p.id + "-", data: p.data || {} })]));
  }
  return eid == null ? _DRAWN._patterns[cid] : _DRAWN[cid][eid];
}

// A contract drawn with a docs page's own props, where its examples say something else.
export const drawnWith = (cid, props) => render(JSON.parse(readFileSync(join(ROOT, `packages/components/components/${cid}.json`), "utf8")), props);
const ACCORDION = (title, body, open = false) => drawnWith("accordion", { title, open, group: "doc-faq", children: [`<p class="text-base fg-neutral-11">${body}</p>`] });

export function response_actions({ meta = "Just now · 340 tokens", versions = true } = {}) {
  const v = (versions ? `
    <div class="flex items-center gap-1" role="group" aria-label="Response versions">
      <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent fg-neutral-11 cursor-pointer hover:fg-neutral-12" aria-label="Previous version"><i class="icon ph-bold ph-caret-left size-8 p-2 -m-px"></i></button>
      <span class="text-sm fg-neutral-11 tabular-nums whitespace-nowrap">2 / 3</span>
      <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent fg-neutral-11 cursor-pointer hover:fg-neutral-12" aria-label="Next version"><i class="icon ph-bold ph-caret-right size-8 p-2 -m-px"></i></button>
    </div>` : "");
  return `<div class="flex flex-wrap items-center gap-3" role="group" aria-label="Response actions">
  <div class="flex flex-wrap items-center gap-1" role="toolbar" aria-label="Response actions">
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent fg-neutral-11 cursor-pointer hover:fg-neutral-12" aria-label="Copy"><i class="icon ph ph-copy size-8 p-1.5 -m-px"></i></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent fg-neutral-11 cursor-pointer hover:fg-neutral-12 pressed:bg-neutral-12 pressed:fg-neutral-1" aria-pressed="true" aria-label="Helpful"><i class="icon ph ph-thumbs-up size-8 p-1.5 -m-px"></i></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent fg-neutral-11 cursor-pointer hover:fg-neutral-12 pressed:bg-neutral-12 pressed:fg-neutral-1" aria-pressed="false" aria-label="Not helpful"><i class="icon ph ph-thumbs-down size-8 p-1.5 -m-px"></i></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent fg-neutral-11 cursor-pointer hover:fg-neutral-12" aria-label="Retry"><i class="icon ph ph-arrow-clockwise size-8 p-1.5 -m-px"></i></button>${v}
  </div>
  <span class="text-sm fg-neutral-11">${meta}</span>
</div>`;
}

export function trace_step(status, label, { note = "", detail = "", open_ = false, first = false, last = false, prev = "done" } = {}) {
  const marks = {"done": ["bg-success-3 fg-success-11", "ph-check", ""],
             "running": ["bg-accent-1-3 fg-accent-1-11", "ph-circle-notch", " animate-spin"],
             "pending": ["bg-neutral-3 fg-neutral-11", "ph-dots-three", ""],
             "failed": ["bg-danger-3 fg-danger-11", "ph-x", ""]};
  const [tone, icon, spin] = marks[status];
  const words = {"done": note, "running": "Running", "pending": "Waiting", "failed": "Failed"};
  const ink = ({"failed": "fg-danger-11"}[status] ?? "fg-neutral-11");
  const rule = (st) => (st === "done" ? "border-s border-neutral-7" : "border-s border-dashed border-neutral-6");
  const after = rule(status);
  const seg = (on, cls) => `<span class="grow${(on ? " " + cls : "")}" aria-hidden="true"></span>`;
  const body = (detail ? `
      <div class="flex items-center min-h-8 ps-0 pe-4 py-1 border border-transparent"><span class="icon size-8 p-1.5 -ms-px -my-1.5" aria-hidden="true"></span><p class="text-base fg-neutral-11 whitespace-pre-line">${detail}</p></div>` : "");
  return `  <li class="relative">
    <div class="absolute top-0 bottom-0 start-0 min-w-8 flex flex-col items-center" aria-hidden="true"><span class="flex flex-col items-center h-8">${seg(!first, rule(prev))}<span class="size-6 p-0 shrink-0"></span>${seg(!last, after)}</span>${seg(!last, after)}</div>
    <details class="group"${(open_ ? " open" : "")}>
      <summary class="relative flex items-baseline gap-1 min-h-8 ps-0 pe-0 rounded-sm state border border-transparent list-none text-base fg-neutral-12 cursor-pointer" aria-label="${label}, ${(words[status] || "done")}"><span class="icon self-start size-8 p-1.5 -my-px -ms-px -me-1" aria-hidden="true"><span class="inline-flex items-center justify-center size-6 p-0 shrink-0 rounded-full ${tone}"><i class="icon ph-bold ${icon}${spin} p-0.5"></i></span></span><span class="grow min-w-0 py-2.5 -my-px wrap-anywhere">${label}</span><span class="text-sm ${ink} tabular-nums whitespace-nowrap">${words[status]}</span><i class="icon self-start ph-bold ph-caret-right fg-neutral-11 transition group-open:rotate-90 size-8 p-2 -my-px -me-px -ms-1" aria-hidden="true"></i></summary>${body}
    </details>
  </li>`;
}

export const TRACE = [
    `<div class="flex flex-col">`,
    `<ol class="flex flex-col list-none p-0" role="list" aria-label="Agent trace">`,
    trace_step("done", "Read configuration", { note: "0.2 s", detail: "Found nowind.config.json and three page templates.", first: true }),
    trace_step("running", "Build assets", { detail: "Bundling 34 stylesheets into dist/nowind.min.css.", open_: true }),
    trace_step("pending", "Review output", { prev: "running" }),
    trace_step("failed", "Validate content", { detail: "One example is missing a label.", last: true, prev: "pending" }),
    "</ol>",
    "</div>",
].join("\n");

// A trace whose steps fold under one line: the summary, its done mark, the whole turn's time, and the steps behind it.
export function trace_rolled(summary, time, steps, open_ = false) {
  [summary, time] = [escape(summary), escape(time)];
  return [
        `<div class="flex flex-col">`,
        `<details class="group"${(open_ ? " open" : "")}>`,
        `  <summary class="flex items-center gap-1 h-8 ps-0 pe-0 rounded-sm state border border-transparent list-none text-base fg-neutral-12 cursor-pointer" aria-label="${summary}, ${time}"><span class="icon size-8 p-1.5 -ms-px -me-1" aria-hidden="true"><span class="inline-flex items-center justify-center size-6 p-0 shrink-0 rounded-full bg-success-3 fg-success-11"><i class="icon ph-bold ph-check p-0.5"></i></span></span><span class="grow min-w-0 truncate">${summary}</span><span class="text-sm tabular-nums whitespace-nowrap fg-neutral-11">${time}</span><i class="icon ph-bold ph-caret-right fg-neutral-11 transition group-open:rotate-90 size-8 p-2 -me-px -ms-1" aria-hidden="true"></i></summary>`,
        `<ol class="flex flex-col list-none ps-0 pe-0 pb-0 pt-1" role="list" aria-label="Agent trace">`,
        ...steps,
        "</ol>",
        "</details>",
        "</div>",
    ].join("\n");
}

export const TRACE_ROLLED = trace_rolled("Read 4 sources, wrote 64 words, drew settings-row", "8.7 s", [
    trace_step("done", "Read 4 context sources", { note: "38 ms", detail: `Class registry: 85,429 characters
Component registry: 84,401 characters`, first: true }),
    trace_step("done", "Wrote 64 words, then planned settings-row", { note: "3.7 s", detail: `Sonnet 5.5, thinking off
Read 102,340 tokens of input, 98% from the cache
Stopped to draw a surface` }),
    trace_step("done", "Drew settings-row", { note: "12 ms", detail: `3 components: Column, Text, CheckBox
Binds /mentions
Passed the catalog check`, last: true }),
]);

// The menus, Toolbar, Resizable split, Range slider, Password field and Avatar take their keys, drag, handles, show key and failed picture from the A2UI runtime's controls(), the same code a surface runs.
export const CONTROLS_SCRIPT = `<script type="module">
import { controls } from "../../packages/a2ui/src/a2ui.js";
controls(document);
</script>`;

export const COMPOSER_SCRIPT = `<script>
document.querySelectorAll("[data-composer]:not([data-composer-ready])").forEach((form) => {
  form.dataset.composerReady = "";
  const text = form.querySelector("textarea");
  const dictate = form.querySelector("[data-when=empty]");
  const send = form.querySelector("[data-when=text]");
  if (!text || !dictate || !send) return;
  const sync = () => { const empty = !text.value.trim(); dictate.hidden = !empty; send.hidden = empty; };
  text.addEventListener("input", sync);
  form.addEventListener("submit", (e) => { e.preventDefault(); text.value = ""; sync(); text.focus(); });
  text.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && text.value.trim()) { e.preventDefault(); form.requestSubmit(send); } });
  const sources = [...form.querySelectorAll('[role="switch"]')], trigger = form.querySelector("[data-context]");
  for (const s of sources) {
    s.addEventListener("change", () => {
      const on = sources.filter((x) => x.checked).length;
      trigger.querySelector("[data-context-count]").textContent = on;
      trigger.setAttribute("aria-label", "Context: " + on + " of " + sources.length + " sources on");
    });
    s.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); if (!e.repeat) s.click(); } });
  }
  form.addEventListener("click", (e) => {
    const opt = e.target.closest('[role="option"]');
    if (!opt) return;
    for (const o of opt.parentElement.querySelectorAll('[role="option"]')) { o.setAttribute("aria-selected", o === opt); o.querySelector("[data-check]")?.classList.toggle("invisible", o !== opt); }
    form.querySelector("[data-chosen]").textContent = opt.dataset.value;
    opt.closest("[popover]").hidePopover();
  });
  sync();
});
</script>`;

const CONTEXT = [
  ["ph-file-text", "Release notes", "What shipped in each version.", true],
  ["ph-database", "Component registry", "What each component is for.", true],
  ["ph-chats", "Past threads", "Answers from this project.", false],
];

export function composer({ running = false, context = true, ident = "doc-composer", value = "", script = true, flush = false } = {}) {
  let end;
  // Standing context, sent with every message: one button with a count opens a switch for each source.
  const picker = (context ? `
    <button class="inline-flex items-center h-8 ps-0 pe-4 shrink-0 rounded-sm state border border-transparent bg-transparent fg-neutral-11 hover:fg-neutral-12 text-base cursor-pointer" type="button" popovertarget="${ident}-context" aria-haspopup="dialog" aria-label="Context: ${CONTEXT.filter((c) => c[3]).length} of ${CONTEXT.length} sources on" data-context><i class="icon ph ph-stack size-8 p-1.5 -ms-px" aria-hidden="true"></i><span class="font-medium tabular-nums" data-context-count>${CONTEXT.filter((c) => c[3]).length}</span></button>
    <div id="${ident}-context" popover role="dialog" aria-labelledby="${ident}-context-title" class="anchor-bottom w-80 p-inset rounded-md bg-neutral-1 border border-neutral-3 shadow-lg">
      <div class="px-4 pt-3 pb-1"><span class="text-lg font-semibold" id="${ident}-context-title">Context</span></div>${CONTEXT.map(([icon, label, what, on], k) => `
      <label class="flex flex-col gap-0.5 px-4 py-2 fg-neutral-12 hover:fg-accent-1-11 cursor-pointer transition-colors">
        <span class="flex items-center gap-3"><i class="icon ph ${icon} size-6 p-0.5 fg-neutral-11" aria-hidden="true"></i><span class="grow text-sm font-medium">${label}</span><input type="checkbox" role="switch" aria-label="${label}" aria-describedby="${ident}-context-${k}"${on ? " checked" : ""}></span>
        <span class="ps-9 text-sm fg-neutral-11" id="${ident}-context-${k}">${what}</span>
      </label>`).join("")}
    </div>` : "");
  const round_ = "inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-full state border border-transparent cursor-pointer";
  const empty = !value;
  if (running) {
    end = `<button class="${round_} bg-neutral-12 fg-neutral-1" type="button" aria-label="Stop"><i class="icon ph-bold ph-stop size-6"></i></button>`;
  } else {
    end = `<button class="${round_} bg-transparent fg-neutral-11 hover:fg-neutral-12" type="button" aria-label="Dictate" data-when="empty"${(empty ? "" : " hidden")}><i class="icon ph ph-microphone size-6"></i></button>
    <button class="${round_} bg-neutral-12 fg-neutral-1" type="submit" aria-label="Send" data-when="text"${(empty ? " hidden" : "")}><i class="icon ph-bold ph-arrow-up size-6"></i></button>`;
  }
  const off = (running ? " disabled" : "");
  const tail = ((script && !running) ? "\n" + COMPOSER_SCRIPT : "");
  return `<form class="flex flex-col ${(flush ? "border-t" : "border rounded-lg")} border-neutral-6 hover:border-neutral-7 focus-within:border-accent-1-8 bg-neutral-1 transition" role="group" aria-label="Message" data-composer>
  <textarea id="${ident}" rows="2" class="px-4 py-4 border-0 bg-transparent resize-none field-sizing-content outline-0 text-base w-full" aria-label="Message" placeholder="How can I help you today?"${off}>${value}</textarea>
  <div class="flex flex-wrap items-center gap-3 px-2 pb-2 select-none" role="toolbar" aria-label="Message actions">
    <button class="${round_} bg-transparent fg-neutral-11 hover:fg-neutral-12" type="button" aria-label="Attach"><i class="icon ph ph-plus size-6"></i></button>${picker}
    <span class="grow"></span>
    <button class="inline-flex items-center gap-0.5 h-8 px-0 rounded-xs border-0 bg-transparent fg-neutral-11 hover:fg-neutral-12 disabled:fg-neutral-11 text-base cursor-pointer" type="button" popovertarget="${ident}-models" aria-haspopup="listbox"${off}><span class="font-medium" data-chosen>Balanced model</span></button>
    <div id="${ident}-models" popover class="anchor-bottom-end w-fit p-inset rounded-md bg-neutral-1 border border-neutral-3 shadow-lg">
      <span class="block ps-4 pe-4 pt-3 pb-1 text-sm fg-neutral-11" id="${ident}-models-head">Model</span>
      <div class="flex flex-col gap-inset" role="listbox" aria-labelledby="${ident}-models-head">
        <button class="flex items-center justify-between h-8 ps-4 pe-0 rounded-sm state border border-transparent bg-transparent fg-neutral-12 text-base text-start cursor-pointer selected:bg-neutral-12 selected:fg-neutral-1" type="button" role="option" data-value="Balanced model" aria-selected="true"><span>Balanced model</span><i class="icon ph ph-check size-8 p-1.5 -me-px" data-check aria-hidden="true"></i></button>
        <button class="flex items-center justify-between h-8 ps-4 pe-0 rounded-sm state border border-transparent bg-transparent fg-neutral-12 text-base text-start cursor-pointer selected:bg-neutral-12 selected:fg-neutral-1" type="button" role="option" data-value="Fast model" aria-selected="false"><span>Fast model</span><i class="icon ph ph-check invisible size-8 p-1.5 -me-px" data-check aria-hidden="true"></i></button>
      </div>
    </div>
    ${end}
  </div>
</form>${tail}`;
}

export const OTP_CELL = "w-full min-w-0 h-auto min-h-0 aspect-square p-0 rounded-sm border border-transparent hover:border-neutral-7 focus-visible:border-accent-1-8 invalid:border-danger-7 bg-neutral-a2 fg-neutral-12 text-center text-xl font-mono tabular-nums transition";
export const OTP_SCRIPT = `<script>
document.querySelectorAll("[data-otp]:not([data-otp-ready])").forEach((group) => {
  group.dataset.otpReady = "";
  const cells = [...group.querySelectorAll("input")];
  cells.forEach((cell, i) => {
    cell.addEventListener("input", () => {
      const digits = cell.value.replace(/\\D/g, "");
      if (digits.length > 1) {
        [...digits].slice(0, cells.length - i).forEach((d, j) => { cells[i + j].value = d; });
        cells[Math.min(i + digits.length, cells.length - 1)].focus();
        return;
      }
      cell.value = digits;
      if (digits && cells[i + 1]) cells[i + 1].focus();
    });
    cell.addEventListener("keydown", (e) => {
      if (e.key === "Backspace" && !cell.value && cells[i - 1]) cells[i - 1].focus();
      if (e.key === "ArrowLeft" && cells[i - 1]) cells[i - 1].focus();
      if (e.key === "ArrowRight" && cells[i + 1]) cells[i + 1].focus();
    });
  });
});
</script>`;

export function otp(fid, label, { value = "", invalid = false, script = true } = {}) {
  const vals = [...[...value], ...Array(6).fill("")].slice(0, 6);
  function cell(n) {
    const auto = (n === 0 ? ` autocomplete="one-time-code"` : ` autocomplete="off"`);
    const bad = (invalid ? ` aria-invalid="true"` : "");
    const v = (vals[n] ? ` value="${vals[n]}"` : "");
    const first = (n === 0 ? ` id="${fid}"` : "");
    return `<input${first} class="w-full min-w-0 h-auto min-h-0 aspect-square p-0 rounded-sm border border-transparent hover:border-neutral-7 focus-visible:border-accent-1-8 invalid:border-danger-7 bg-neutral-a2 fg-neutral-12 text-center text-xl font-mono tabular-nums transition" inputmode="numeric" pattern="[0-9]*"${auto}${bad}${v} aria-label="Digit ${n + 1} of 6">`;
  }
  const group = (a, b) => `<div class="grow grid grid-cols-3 gap-2">${range(a, b).map((n) => cell(n)).join("")}</div>`;
  return `<div class="flex flex-col gap-2">
  <label for="${fid}" class="text-sm font-semibold">${label}</label>
  <div class="flex items-center gap-3" role="group" aria-label="${label}" data-otp>
    ${group(0, 3)}
    <span class="text-sm fg-neutral-8" aria-hidden="true">–</span>
    ${group(3, 6)}
  </div>
</div>` + (script ? "\n" + OTP_SCRIPT : "");
}

// The same commands are also reachable by touch and on platforms without a context-menu key.
function contextMenuExample(id) {
  const html = drawn("context-menu", id).replace('class="w-fit p-inset', 'class="anchor-bottom w-fit p-inset');  // under the button, when that opens it
  const target = html.match(/data-context-menu="([^"]+)"/)[1];
  return `<div class="flex flex-col items-start gap-3">
  <button type="button" popovertarget="${target}" aria-haspopup="menu" class="${BTN_SECONDARY}"><span>Actions</span></button>
  <div class="w-full">${html}</div>
</div>`;
}

// Keep each button on its own line in the copyable example, including the split button's menu.
function groupedButtons(component, example, depth = 0) {
  return drawn(component, example).split(/(?=<\/?div\b|<button\b)/).map((line) => {
    if (line.startsWith("</div>")) depth--;
    const indent = "  ".repeat(depth);
    if (line.startsWith("<div")) depth++;
    return indent + line;
  }).join("\n");
}

export const COMPONENTS = [
    {
        "slug": "button", "since": "0.6.0", "name": "Button", "icon": "ph-cursor-click", "group": "Actions",
        "summary": "Starts an action. One control height tall by default, with a small and a large size beside it. Plain numeric classes set the default: <code>h-8 px-4 rounded-sm</code>. An icon is a square cell as tall as the button (<code>size-8</code>), so the side it sits on has no padding (<code>ps-0</code>) and there is no gap: its padding step picks the glyph (<code>p-1.5</code>, 20px at a 16px base).",
        "html": `<div class="flex flex-wrap items-center gap-3">
  <button class="inline-flex items-center justify-center h-8 px-4 rounded-sm state border border-transparent bg-neutral-12 fg-neutral-1 text-base font-medium cursor-pointer"><span>Save changes</span></button>
  <button class="inline-flex items-center justify-center h-8 ps-0 pe-4 rounded-sm state border border-transparent bg-neutral-a2 fg-neutral-12 text-base font-medium cursor-pointer"><i class="icon ph ph-download-simple size-8 p-1.5 -ms-px"></i><span>Export</span></button>
  <button class="inline-flex items-center justify-center h-8 px-4 rounded-sm state border border-transparent bg-transparent fg-neutral-12 text-base font-medium cursor-pointer"><span>Cancel</span></button>
  <button class="inline-flex items-center justify-center h-8 ps-0 pe-4 rounded-sm state border border-transparent bg-danger-9 fg-danger-contrast text-base font-medium cursor-pointer"><i class="icon ph ph-trash size-8 p-1.5 -ms-px"></i><span>Delete</span></button>
</div>`,
        "examples": [
            {"id": "showcase", "label": "Button showcase",
             "summary": 'Use utilities to change the width, icon placement and corners. Fit keeps the first six buttons together at their natural widths. Fill puts each in a grid cell and adds <code>w-full</code>. With <code>justify-between</code>, the extra space goes between the words and the icon. Save stays centered. As in a <a href="c-text-field.html#slots">text field</a>, each icon sits in a square at the edge. Send uses <code>p-2</code> for a smaller icon. Try File details to open a preview. The other actions are visual examples.',
             "html": `<div class="@container flex flex-col gap-4">
  <div class="flex flex-col gap-3">
    <div data-button-width class="inline-flex items-center w-fit h-8 rounded-sm border-2 border-transparent bg-neutral-a2" role="group" aria-label="Button width">
      <button type="button" value="fit" aria-pressed="true" class="inline-flex items-center h-full px-3.5 rounded-inner border-0 state bg-transparent pressed:bg-neutral-12 fg-neutral-11 hover:fg-neutral-12 pressed:fg-neutral-1 text-base font-medium cursor-pointer"><span>Fit</span></button>
      <button type="button" value="fill" aria-pressed="false" class="inline-flex items-center h-full px-3.5 rounded-inner border-0 state bg-transparent pressed:bg-neutral-12 fg-neutral-11 hover:fg-neutral-12 pressed:fg-neutral-1 text-base font-medium cursor-pointer"><span>Fill</span></button>
    </div>
    <div data-button-examples class="flex flex-wrap gap-3 grid-cols-1 @xl:grid-cols-3">
      <div>
        <button type="button" class="inline-flex items-center justify-between h-8 ps-0 pe-4 rounded-sm state border border-transparent bg-neutral-a2 fg-neutral-12 text-base font-medium cursor-pointer">
          <i class="icon ph ph-eye size-8 p-1.5 -ms-px" aria-hidden="true"></i>
          <span>Preview</span>
        </button>
      </div>
      <div>
        <button type="button" class="inline-flex items-center justify-between h-8 ps-4 pe-0 rounded-sm state border border-neutral-6 bg-transparent fg-neutral-12 text-base font-medium cursor-pointer">
          <span>Send</span>
          <i class="icon ph ph-paper-plane-tilt size-8 p-2 -me-px" aria-hidden="true"></i>
        </button>
      </div>
      <div>
        <button type="button" class="inline-flex items-center justify-center h-8 px-4 rounded-sm state border border-transparent bg-neutral-12 fg-neutral-1 text-base font-medium cursor-pointer"><span>Save</span></button>
      </div>
      <div>
        <button type="button" class="inline-flex items-center justify-between h-8 ps-0 pe-4 rounded-sm state border border-transparent bg-accent-1-9 fg-accent-1-contrast text-base font-medium cursor-pointer">
          <i class="icon ph ph-copy size-8 p-1.5 -ms-px" aria-hidden="true"></i>
          <span>Copy link</span>
        </button>
      </div>
      <div>
        <button type="button" class="inline-flex items-center justify-between h-8 ps-0 pe-4 rounded-sm state border border-transparent bg-accent-1-9 fg-accent-1-contrast text-base font-medium cursor-pointer">
          <i class="icon ph ph-user-plus size-8 p-1.5 -ms-px" aria-hidden="true"></i>
          <span>Send invite</span>
        </button>
      </div>
      <div>
        <button type="button" class="inline-flex items-center justify-between h-8 max-w-full ps-4 pe-0 rounded-sm state border border-transparent bg-neutral-a2 fg-neutral-12 text-base font-medium cursor-pointer">
          <span class="truncate">Download original</span>
          <i class="icon ph ph-download-simple size-8 p-1.5 -me-px" aria-hidden="true"></i>
        </button>
      </div>
    </div>
  </div>
  <div class="flex flex-col gap-2">
    <span class="text-sm font-medium fg-neutral-11">Two icons</span>
    <div class="group">
      <button type="button" popovertarget="doc-file-details" class="inline-flex items-center justify-between w-full h-8 ps-0 pe-0 rounded-sm state border border-neutral-6 bg-transparent fg-neutral-12 text-base font-medium cursor-pointer">
        <i class="icon ph ph-file-text size-8 p-1.5 -ms-px" aria-hidden="true"></i>
        <span>File details</span>
        <i class="icon ph ph-caret-down size-8 p-2 -me-px transition group-open:rotate-180" aria-hidden="true"></i>
      </button>
      <div id="doc-file-details" popover class="anchor-bottom w-fit text-sm p-inset rounded-md bg-neutral-1 border border-neutral-3 shadow-lg">
        <div class="flex flex-col gap-1 p-3">
          <span class="text-lg font-semibold">Project brief.pdf</span>
          <span class="text-sm fg-neutral-11">4 pages · 820 KB</span>
        </div>
      </div>
    </div>
  </div>
  <div class="flex flex-col gap-2">
    <span class="text-sm font-medium fg-neutral-11">Tones</span>
    <div class="flex flex-wrap items-center gap-3">
      ${drawnWith("button", { label: "Save", tone: "primary" })}
      ${drawnWith("button", { label: "Duplicate", tone: "secondary" })}
      ${drawnWith("button", { label: "Share", tone: "soft" })}
      ${drawnWith("button", { label: "Cancel", tone: "ghost" })}
      ${drawnWith("button", { label: "Delete", tone: "danger" })}
    </div>
  </div>
  <div class="flex flex-col gap-2">
    <span class="text-sm font-medium fg-neutral-11">Small, medium and large</span>
    <div class="flex flex-wrap items-center gap-3">
      ${drawnWith("button", { label: "Add", icon: "plus", size: "sm" })}
      ${drawnWith("button", { label: "Add", icon: "plus", size: "md" })}
      ${drawnWith("button", { label: "Add", icon: "plus", size: "lg" })}
    </div>
  </div>
  <div class="flex flex-col gap-2">
    <span class="text-sm font-medium fg-neutral-11">Pill, rounded and square corners</span>
    <div class="flex flex-wrap items-center gap-3">
      <button type="button" class="inline-flex items-center justify-between h-8 ps-0 pe-4 rounded-full state border border-transparent bg-neutral-12 fg-neutral-1 text-base font-medium cursor-pointer"><i class="icon ph ph-user-plus size-8 p-1.5 -ms-px" aria-hidden="true"></i><span>Invite</span></button>
      ${drawnWith("button", { label: "Copy link", icon: "link", tone: "soft" })}
      <button type="button" class="inline-flex items-center justify-between h-8 ps-4 pe-0 rounded-none state border border-neutral-6 bg-transparent fg-neutral-12 text-base font-medium cursor-pointer"><span>Send</span><i class="icon ph ph-paper-plane-tilt size-8 p-2 -me-px" aria-hidden="true"></i></button>
    </div>
  </div>
</div>
<script>
{
  const gallery = document.currentScript.previousElementSibling;
  const widths = gallery.querySelectorAll("[data-button-width] button");
  const examples = gallery.querySelector("[data-button-examples]");
  const details = gallery.querySelector("[popover]");
  if (document.getElementById(details.id) !== details) {
    let n = 2;
    while (document.getElementById(details.id + "-" + n)) n++;
    details.id += "-" + n;
    gallery.querySelector("[popovertarget]").setAttribute("popovertarget", details.id);
  }
  for (const width of widths) {
    width.addEventListener("click", () => {
      for (const choice of widths) choice.setAttribute("aria-pressed", String(choice === width));
      const fill = width.value === "fill";
      examples.classList.toggle("grid", fill);
      examples.classList.toggle("flex", !fill);
      for (const button of examples.querySelectorAll("button")) button.classList.toggle("w-full", fill);
    });
  }
}
</script>`},
            {"id": "accent", "label": "In the brand colour",
             "summary": "<code>tone: accent</code> (the recipe <code>btn-accent</code>) is the main action in the accent's solid, in place of the charcoal primary. Use it where the page has one thing to do, such as signing up; one per view, like the primary.",
             "html": `<div class="flex flex-wrap items-center gap-3">
  <button class="inline-flex items-center justify-center h-8 px-4 rounded-sm state border border-transparent bg-accent-1-9 fg-accent-1-contrast text-base font-medium cursor-pointer"><span>Start free</span></button>
  <button class="inline-flex items-center justify-center h-8 px-4 rounded-sm state border border-transparent bg-transparent fg-neutral-12 text-base font-medium cursor-pointer"><span>See the plans</span></button>
</div>`},
        ],
        "use": ["One primary button per view, for the action most people take.", "Wrap the label in a <code>&lt;span&gt;</code>, and put the icon in its own <code>&lt;i&gt;</code> beside it.", 'For an action without a visible label, use an <a href="c-icon-button.html">icon button</a> with an accessible name.'],
        "avoid": ["A button for navigation; use a link styled the same way.", "Two primary buttons side by side; make the second secondary."],
    },
    {
        "slug": "icon-button", "since": "0.6.0", "name": "Icon button", "icon": "ph-plus-circle", "group": "Actions",
        "summary": "A single action shown as a named icon. The glyph stays the same size as the hit area grows.",
        "html": `<div class="flex items-center gap-3">
  <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-neutral-a2 fg-neutral-12 cursor-pointer" aria-label="Settings"><i class="icon ph ph-gear size-8 p-1.5 -m-px"></i></button>
  <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-full state border border-transparent bg-neutral-12 fg-neutral-1 cursor-pointer" aria-label="Add"><i class="icon ph-bold ph-plus size-8 p-1.5 -m-px"></i></button>
</div>`,
        "examples": [
            {"id": "toolbar", "label": "In a toolbar",
             "summary": "This utility example uses <code>h-full aspect-square</code> to fit Close inside the toolbar’s 2 px inset. Use the arrow keys to move between tools. Tab leaves the toolbar. Connect the commands to your app.",
             "html": `<div class="inline-flex h-8 rounded-sm border-2 border-transparent bg-neutral-a2" role="toolbar" aria-label="Table tools">
  <button type="button" class="inline-flex items-center h-full ps-1 pe-3.5 gap-0.5 rounded-inner state border-0 bg-transparent fg-neutral-12 text-base font-medium cursor-pointer"><i aria-hidden="true" class="icon ph-bold ph-funnel p-0.5"></i><span>Filter</span></button>
  <button type="button" class="inline-flex items-center h-full ps-1 pe-3.5 gap-0.5 rounded-inner state border-0 bg-transparent fg-neutral-12 text-base font-medium cursor-pointer"><i aria-hidden="true" class="icon ph-bold ph-sort-ascending p-0.5"></i><span>Sort</span></button>
  <span class="mx-1 my-2 border-s border-neutral-2" aria-hidden="true"></span>
  <button type="button" class="inline-flex items-center justify-center h-full aspect-square p-0 rounded-inner state border-0 bg-transparent fg-neutral-11 cursor-pointer hover:fg-neutral-12" aria-label="Close"><i aria-hidden="true" class="icon ph-bold ph-x p-0.5"></i></button>
</div>
<script>
  {
    const bar = document.currentScript.previousElementSibling;
    const tools = bar.querySelectorAll("button");
    for (const tool of tools) tool.tabIndex = tool === tools[0] ? 0 : -1;
    bar.addEventListener("focusin", event => {
      for (const tool of tools) tool.tabIndex = tool === event.target ? 0 : -1;
    });
  }
</script>
${CONTROLS_SCRIPT}`},
        ],
        "use": ["Name the action with <code>aria-label</code>, such as Settings or Add.", "Match the height of neighboring buttons. Inside a toolbar, fit the icon button to the inner height."],
        "avoid": ["An unfamiliar symbol that needs an explanation. Put the action in a visible label."],
    },
    {
        "slug": "text-trigger", "since": "0.27.0", "name": "Text trigger", "icon": "ph-caret-circle-down", "group": "Actions",
        "summary": "A label that opens something, with no box. It has no fill, border or side padding, so its text lines up with the text above and below; <code>h-8</code> keeps the tap target, and the caret says it opens.",
        "html": `<div class="flex flex-col items-start">
  <div class="group inline-block">
    <button class="inline-flex items-center gap-0.5 h-8 px-0 rounded-xs border-0 bg-transparent fg-neutral-11 hover:fg-neutral-12 disabled:fg-neutral-11 text-base cursor-pointer" type="button" popovertarget="doc-text-trigger" aria-haspopup="listbox"><span class="font-medium">Last edited</span><i class="icon ph ph-caret-down transition group-open:rotate-180 p-0.5" aria-hidden="true"></i></button>
    <div id="doc-text-trigger" popover class="anchor-bottom w-fit p-inset rounded-md bg-neutral-1 border border-neutral-3 shadow-lg">
      <div class="flex flex-col gap-inset" role="listbox" aria-label="Sort by">
        <a href="#" class="flex items-center h-8 px-4 border border-transparent rounded-sm no-underline text-base fg-neutral-12 hover:bg-neutral-4 active:bg-neutral-5 selected:bg-neutral-12 selected:fg-neutral-1" role="option" aria-selected="true"><span class="grow">Last edited</span></a>
        <a href="#" class="flex items-center h-8 px-4 border border-transparent rounded-sm no-underline text-base fg-neutral-12 hover:bg-neutral-4 active:bg-neutral-5 selected:bg-neutral-12 selected:fg-neutral-1" role="option" aria-selected="false"><span class="grow">Name</span></a>
      </div>
    </div>
  </div>
  <p class="text-base fg-neutral-11">Twelve files, newest first.</p>
</div>`,
        "examples": [
            {"id": "parts", "label": "Icon, detail and disabled",
             "summary": "An icon may lead, and a lighter word may follow the label. Disabled, it keeps its place and doesn't answer hover.",
             "html": `<div class="flex flex-wrap items-center gap-8">
  <button class="inline-flex items-center gap-0.5 h-8 px-0 rounded-xs border-0 bg-transparent fg-neutral-11 hover:fg-neutral-12 disabled:fg-neutral-11 text-base cursor-pointer" type="button" aria-haspopup="dialog"><i class="icon ph ph-funnel" aria-hidden="true"></i><span class="font-medium">Filters</span><i class="icon ph ph-caret-down transition group-open:rotate-180 p-0.5" aria-hidden="true"></i></button>
  <button class="inline-flex items-center gap-0.5 h-8 px-0 rounded-xs border-0 bg-transparent fg-neutral-11 hover:fg-neutral-12 disabled:fg-neutral-11 text-base cursor-pointer" type="button" aria-haspopup="listbox"><span class="font-medium">Balanced model</span><span>High</span><i class="icon ph ph-caret-down transition group-open:rotate-180 p-0.5" aria-hidden="true"></i></button>
  <button class="inline-flex items-center gap-0.5 h-8 px-0 rounded-xs border-0 bg-transparent fg-neutral-11 hover:fg-neutral-12 disabled:fg-neutral-11 text-base cursor-pointer" type="button" aria-haspopup="listbox" disabled><span class="font-medium">Balanced model</span><i class="icon ph ph-caret-down transition group-open:rotate-180 p-0.5" aria-hidden="true"></i></button>
</div>`},
        ],
        "use": ["A trigger that should start on the text's edge: a page's place in a bar, a sort under a heading, a model beside a key.", "Put it and its popover in one <code>group</code>, so the caret turns while it is open."],
        "avoid": ["An action such as Save; use a button, which has a box to press.", "Two side by side with little space; with no boxes, only the gap tells them apart."],
    },
    {
        "slug": "segmented", "since": "0.6.0", "name": "Segmented control", "icon": "ph-squares-four", "group": "Actions",
        "summary": "A set of mutually exclusive options. The pressed segment is styled by <code>aria-pressed</code>, not by a class.",
        "html": `<div class="inline-flex items-center w-fit h-8 rounded-sm border-2 border-transparent bg-neutral-a2" role="group" aria-label="Range">
  <button aria-pressed="true" class="inline-flex items-center h-full px-3.5 rounded-inner border-0 bg-transparent hover:bg-neutral-4 active:bg-neutral-5 hover:fg-neutral-12 pressed:bg-neutral-12 fg-neutral-11 pressed:fg-neutral-1 text-base font-medium cursor-pointer"><span>Day</span></button>
  <button aria-pressed="false" class="inline-flex items-center h-full px-3.5 rounded-inner border-0 bg-transparent hover:bg-neutral-4 active:bg-neutral-5 hover:fg-neutral-12 pressed:bg-neutral-12 fg-neutral-11 pressed:fg-neutral-1 text-base font-medium cursor-pointer"><span>Week</span></button>
  <button aria-pressed="false" class="inline-flex items-center h-full px-3.5 rounded-inner border-0 bg-transparent hover:bg-neutral-4 active:bg-neutral-5 hover:fg-neutral-12 pressed:bg-neutral-12 fg-neutral-11 pressed:fg-neutral-1 text-base font-medium cursor-pointer"><span>Month</span></button>
</div>`,
        "examples": [
            {"id": "icons", "label": "Icons",
             "summary": "This utility example uses square buttons for alignment. Each icon has a name and the same 2 px frame inset as the text version. Use <code>p-0.5</code> to match the toolbar glyphs. Try changing the alignment. The component accepts text options only.",
             "html": `<div class="inline-flex items-center w-fit h-8 rounded-sm border-2 border-transparent bg-neutral-a2" role="group" aria-label="Alignment">
  <button type="button" class="inline-flex items-center justify-center h-full aspect-square p-0 rounded-inner border-0 bg-transparent hover:bg-neutral-4 active:bg-neutral-5 hover:fg-neutral-12 pressed:bg-neutral-12 fg-neutral-11 pressed:fg-neutral-1 cursor-pointer" aria-label="Align start" aria-pressed="true"><i aria-hidden="true" class="icon ph ph-text-align-left p-0.5"></i></button>
  <button type="button" class="inline-flex items-center justify-center h-full aspect-square p-0 rounded-inner border-0 bg-transparent hover:bg-neutral-4 active:bg-neutral-5 hover:fg-neutral-12 pressed:bg-neutral-12 fg-neutral-11 pressed:fg-neutral-1 cursor-pointer" aria-label="Align center" aria-pressed="false"><i aria-hidden="true" class="icon ph ph-text-align-center p-0.5"></i></button>
  <button type="button" class="inline-flex items-center justify-center h-full aspect-square p-0 rounded-inner border-0 bg-transparent hover:bg-neutral-4 active:bg-neutral-5 hover:fg-neutral-12 pressed:bg-neutral-12 fg-neutral-11 pressed:fg-neutral-1 cursor-pointer" aria-label="Align end" aria-pressed="false"><i aria-hidden="true" class="icon ph ph-text-align-right p-0.5"></i></button>
</div>
<script>
  for (const choice of document.currentScript.previousElementSibling.querySelectorAll("button")) {
    choice.addEventListener("click", () => {
      for (const button of choice.parentElement.querySelectorAll("button")) {
        button.setAttribute("aria-pressed", String(button === choice));
      }
    });
  }
</script>`},
        ],
        "use": ["Offer two to five short options for one view, such as Day, Week and Month.", "Set <code>aria-pressed</code> to true on the current choice and false on the others."],
        "avoid": ["Choices that open a new page. Use links for navigation."],
    },
    {
        "slug": "badge", "since": "0.6.0", "name": "Badge", "icon": "ph-tag", "group": "Status",
        "summary": "A short label for a status or category, at the nested control size.",
        "html": `<div class="flex flex-wrap items-center gap-2">
  <span class="inline-flex items-center w-fit h-6 px-2 rounded-full border bg-neutral-a3 border-neutral-6 fg-neutral-11 text-sm font-mono font-medium shrink-0 whitespace-nowrap"><span>Draft</span></span>
  <span class="inline-flex items-center w-fit h-6 ps-0 pe-2.5 rounded-full border bg-success-3 border-success-6 fg-success-11 text-sm font-mono font-medium shrink-0 whitespace-nowrap"><i class="icon ph-bold ph-check size-6 p-1.5 -ms-px"></i><span>Paid</span></span>
  <span class="inline-flex items-center w-fit h-6 ps-0 pe-2.5 rounded-full border bg-warning-3 border-warning-6 fg-warning-11 text-sm font-mono font-medium shrink-0 whitespace-nowrap"><i class="icon ph-bold ph-clock size-6 p-1.5 -ms-px"></i><span>Pending</span></span>
  <span class="inline-flex items-center w-fit h-6 px-2 rounded-full border border-transparent bg-info-9 fg-info-contrast text-sm font-mono font-medium shrink-0 whitespace-nowrap"><span>New</span></span>
</div>`,
        "use": ["Pair a status color with its word, never color alone."],
        "avoid": ["A badge as a button; badges aren't interactive."],
    },
    {
        "slug": "alert", "since": "0.6.0", "name": "Alert", "icon": "ph-warning-circle", "group": "Status",
        "summary": "A message about the page or a task, tinted by its status. One line sits in the geometry of a field; a titled alert puts a large icon beside its title and the detail below.",
        "html": `<div class="flex flex-col gap-3 max-w-form">
  <div class="flex items-center gap-3 p-3 rounded-md border border-info-6 bg-info-3" role="status">
    <i class="icon ph ph-info fg-info-11 size-6"></i>
    <span class="text-base fg-info-12">A new version is available.</span>
  </div>
  <div class="flex flex-col gap-1 p-3 rounded-md border border-warning-6 bg-warning-3" role="status">
    <div class="flex items-center gap-3">
      <i class="icon ph ph-warning fg-warning-11 size-6"></i>
      <span class="text-lg font-semibold fg-warning-12">Your trial ends in 3 days</span>
    </div>
    <p class="ps-9 text-base fg-warning-11">Add a payment method to keep your projects active.</p>
  </div>
</div>`,
        "examples": [
            {"id": "single-line", "label": "One line",
             "summary": "One sentence, no title: the alert takes a field's height and padding (py-3, ps-3 at the icon edge) and the titled alert's corner (rounded-md) and the large icon size, so it lines up with the controls around it.",
             "html": `<div class="flex items-center gap-3 p-3 rounded-md border border-success-6 bg-success-3 max-w-form" role="status">
  <i class="icon ph ph-check-circle fg-success-11 size-6"></i>
  <span class="text-base fg-success-12">Payment received.</span>
</div>`},
            {"id": "titled", "label": "Title, detail and actions",
             "summary": "A title, a line of detail and actions: a large icon (<code>icon size-6</code>) sits on the title row, centred on it; the detail starts where the title does (<code>ps-9</code>: the icon's <code>size-6</code> plus the row's <code>gap-3</code>) and the actions sit at the end (<code>justify-end</code>). <code>p-3</code> in <code>rounded-md</code>, the toast's padding, and its actions are full-size buttons (<code>h-8 rounded-sm</code>).",
             "html": `<div class="flex flex-col gap-1 p-3 rounded-md border border-danger-6 bg-danger-3 max-w-form" role="alert">
  <div class="flex items-center gap-3">
    <i class="icon ph ph-warning-octagon fg-danger-11 size-6"></i>
    <span class="text-lg font-semibold fg-danger-12">Deployment failed</span>
  </div>
  <p class="ps-9 text-base fg-danger-11">The build stopped at step 4 of 6.</p>
  <div class="flex justify-end gap-2 pt-2">
    <button class="inline-flex items-center h-8 px-4 rounded-sm state border border-transparent bg-danger-9 fg-danger-contrast text-base font-medium cursor-pointer"><span>View logs</span></button>
    <button class="inline-flex items-center h-8 px-4 rounded-sm state border border-transparent bg-danger-a3 fg-danger-11 hover:fg-danger-12 text-base font-medium cursor-pointer"><span>Dismiss</span></button>
  </div>
</div>`},
        ],
        "use": ["One line for a single sentence; a title row with a large icon (<code>icon size-6</code>) when there is detail or an action.", `<code>role="status"</code> for information, <code>role="alert"</code> only for errors that need attention now.`],
        "avoid": ["Stacking several alerts; merge them into one.", "A base icon in an alert, one line or titled; both take <code>size-6</code>."],
    },
    {
        "slug": "toast", "since": "0.6.0", "name": "Toast", "icon": "ph-bell-ringing", "group": "Status",
        "summary": "A brief confirmation on the inverse colours. One line keeps its action inline; a toast with detail stacks title, detail and actions in one text column, with the icon and dismiss on the first line.",
        "html": `<div class="flex items-center gap-3 p-3 w-fit rounded-md bg-neutral-12 fg-neutral-1 shadow-lg" role="status">
  <i class="icon ph ph-check-circle fg-success-9 size-6"></i>
  <span class="text-base fg-neutral-1">Changes saved</span>
  <button class="inline-flex items-center h-8 px-4 rounded-sm state border border-transparent bg-neutral-1 fg-neutral-12 text-base font-medium cursor-pointer"><span>Undo</span></button>
</div>`,
        "examples": [
            {"id": "timed", "label": "One that closes by itself",
             "summary": "Toasts gather in a corner, newest at the bottom, each with a close button. This script gives each its time (6 seconds) and stops the clock while the pointer or the focus is on any of them; Escape closes the newest. In a surface the A2UI runtime keeps the time of a toast with <code>seconds</code> the same way; the corner and Escape are the page's.",
             "html": `<button type="button" id="copy-link" class="inline-flex items-center h-8 px-4 rounded-sm state border border-transparent bg-neutral-a2 fg-neutral-12 text-base font-medium cursor-pointer"><span>Copy link</span></button>
<ol id="toasts" role="list" aria-label="Notifications" class="fixed bottom-4 end-4 z-50 flex flex-col items-end gap-2 m-0 p-0 list-none"></ol>
<template id="toast">
  <li class="flex items-center gap-3 p-3 w-fit rounded-md bg-neutral-12 fg-neutral-1 shadow-lg" role="status">
    <i class="icon ph ph-check-circle fg-success-9 size-6"></i>
    <span class="text-base fg-neutral-1">Link copied</span>
    <button type="button" class="inline-flex items-center justify-center size-6 p-0 shrink-0 rounded-inner state border-0 bg-transparent fg-neutral-8 cursor-pointer hover:fg-neutral-12" aria-label="Close"><i class="icon ph-bold ph-x p-0.5"></i></button>
  </li>
</template>
<script>
const corner = document.getElementById("toasts");
function toast(message, seconds = 6) {
  const item = document.getElementById("toast").content.firstElementChild.cloneNode(true);
  item.querySelector("span").textContent = message;
  item.querySelector("button").onclick = () => item.remove();
  corner.append(item);
  const clock = setInterval(() => {
    if (!document.hidden && !corner.matches(":hover, :focus-within")) seconds -= 0.25;
    if (seconds <= 0) item.remove();
    if (!item.isConnected) clearInterval(clock);
  }, 250);
}
document.addEventListener("keydown", (e) => { if (e.key === "Escape") corner.lastElementChild?.remove(); });
document.getElementById("copy-link").onclick = () => toast("Link copied");
</script>`},
            {"id": "stack", "label": "A stack",
             "summary": `Several toasts at once sit in one list at the end edge, newest at the bottom, a small gap apart (<code>gap-2</code>), each its own width. An error takes <code>role="alert"</code>; the others stay <code>status</code>.`,
             "html": `<ol role="list" aria-label="Notifications" class="flex flex-col items-end gap-2">
    <li class="flex items-center gap-3 p-3 w-fit rounded-md bg-neutral-12 fg-neutral-1 shadow-lg" role="alert">
      <i class="icon ph ph-x-circle fg-danger-9 size-6"></i>
      <span class="text-base fg-neutral-1">Upload failed</span>
      <button class="inline-flex items-center h-8 px-4 rounded-sm state border border-transparent bg-neutral-1 fg-neutral-12 text-base font-medium cursor-pointer"><span>Retry</span></button>
    </li>
    <li class="flex items-center gap-3 p-3 w-fit rounded-md bg-neutral-12 fg-neutral-1 shadow-lg" role="status">
      <i class="icon ph ph-info fg-info-9 size-6"></i>
      <span class="text-base fg-neutral-1">Export started</span>
    </li>
    <li class="flex items-center gap-3 p-3 w-fit rounded-md bg-neutral-12 fg-neutral-1 shadow-lg" role="status">
      <i class="icon ph ph-check-circle fg-success-9 size-6"></i>
      <span class="text-base fg-neutral-1">Changes saved</span>
      <button class="inline-flex items-center h-8 px-4 rounded-sm state border border-transparent bg-neutral-1 fg-neutral-12 text-base font-medium cursor-pointer"><span>Undo</span></button>
    </li>
</ol>`},
            {"id": "detail", "label": "Title, detail and action",
             "summary": "Fixed slots: icon, a text column (title, detail, actions) and dismiss. <code>items-start</code> keeps the icon and dismiss on the title's line however the text wraps (the icon box and the title's line are both one slot tall). The toast pads <code>p-3</code> on every side and the dismiss nests its corner with <code>rounded-inner</code>.",
             "html": `<div class="flex flex-col gap-2 max-w-form">
  <div class="flex items-start gap-3 p-3 rounded-md bg-neutral-12 fg-neutral-1 shadow-lg" role="status">
    <i class="icon ph ph-check-circle fg-success-9 size-6"></i>
    <div class="grow min-w-0 flex flex-col gap-1">
      <span class="text-lg font-medium fg-neutral-1">Invite sent</span>
      <span class="text-sm fg-neutral-8">grace@example.com can now join the workspace.</span>
      <div class="flex gap-1 pt-1"><button class="inline-flex items-center h-8 px-4 rounded-sm state border border-transparent bg-neutral-1 fg-neutral-12 text-base font-medium cursor-pointer"><span>Undo</span></button></div>
    </div>
    <button class="inline-flex items-center justify-center size-6 p-0 shrink-0 rounded-inner state border-0 bg-transparent fg-neutral-8 cursor-pointer hover:fg-neutral-12" aria-label="Dismiss"><i class="icon ph-bold ph-x p-0.5"></i></button>
  </div>
  <div class="flex items-start gap-3 p-3 rounded-md bg-neutral-12 fg-neutral-1 shadow-lg" role="status">
    <i class="icon ph ph-x-circle fg-danger-9 size-6"></i>
    <div class="grow min-w-0 flex flex-col gap-1">
      <span class="text-lg font-medium fg-neutral-1">Upload failed</span>
      <span class="text-sm fg-neutral-8">report.pdf is over the 10 MB limit.</span>
      <div class="flex gap-1 pt-1"><button class="inline-flex items-center h-8 px-4 rounded-sm state border border-transparent bg-neutral-1 fg-neutral-12 text-base font-medium cursor-pointer"><span>Retry</span></button></div>
    </div>
    <button class="inline-flex items-center justify-center size-6 p-0 shrink-0 rounded-inner state border-0 bg-transparent fg-neutral-8 cursor-pointer hover:fg-neutral-12" aria-label="Dismiss"><i class="icon ph-bold ph-x p-0.5"></i></button>
  </div>
</div>`},
        ],
        "use": ["Confirm an action that already happened, with Undo when it can be reversed.", "One line when the message is a few words; title and detail when it needs a second sentence."],
        "avoid": ["Errors the person must fix; use an alert near the problem."],
    },
    {
        "slug": "text-field", "since": "0.6.0", "name": "Text field", "icon": "ph-textbox", "group": "Forms",
        "summary": "A labelled field built from slots: a leading icon that says what kind of value it takes, a prefix, the input, a suffix and a trailing action. The box is the control; the input inside is bare.",
        "html": `<div class="flex flex-col gap-4 max-w-form">
  <div class="flex flex-col gap-2">
    <label for="doc-name" class="text-sm font-semibold">Full name</label>
    <div class="flex items-center gap-1 h-8 ps-0 pe-4 rounded-sm border border-transparent hover:border-neutral-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-a2 text-base cursor-text transition">
      <i class="icon ph ph-user-circle fg-neutral-11 size-8 p-1.5 -ms-px -me-1" aria-hidden="true"></i>
      <input id="doc-name" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12" autocomplete="name" placeholder="Ada Lovelace" aria-describedby="doc-name-help">
    </div>
    <span id="doc-name-help" class="text-sm fg-neutral-11">Shown on your profile.</span>
  </div>
  <div class="flex flex-col gap-2">
    <label for="doc-email" class="text-sm font-semibold">Email</label>
    <div class="flex items-center gap-1 h-8 ps-0 pe-0 rounded-sm border border-transparent hover:border-neutral-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-a2 text-base cursor-text transition">
      <i class="icon ph ph-envelope-simple fg-neutral-11 size-8 p-1.5 -ms-px -me-1" aria-hidden="true"></i>
      <input id="doc-email" type="email" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12" autocomplete="email" value="ada@" aria-invalid="true" aria-describedby="doc-email-error">
      <i class="icon ph ph-warning-circle fg-danger-11 size-8 p-1.5 -me-px -ms-1" aria-hidden="true"></i>
    </div>
    <span id="doc-email-error" class="text-sm fg-danger-11">Enter a complete email address.</span>
  </div>
  <div class="flex flex-col gap-2">
    <label for="doc-photo" class="text-sm font-semibold">Photo</label>
    <input id="doc-photo" type="file" accept="image/*" aria-describedby="doc-photo-help">
    <span id="doc-photo-help" class="text-sm fg-neutral-11">PNG or JPEG, up to 5 MB. The reset themes the button.</span>
  </div>
</div>`,
        "examples": [
            {"id": "slots", "label": "Slots",
             "summary": "Five slots, always in this order: leading icon, prefix, input, suffix, trailing. Any of them can be left out. An icon or a nested control at either end sits one margin from the edge, the same as in a button.",
             "html": `<div class="flex flex-col gap-4 max-w-form">
  <div class="flex flex-col gap-2">
    <label for="doc-user" class="text-sm font-semibold">Username <span class="fg-neutral-11">· leading icon</span></label>
    <div class="flex items-center gap-1 h-8 ps-0 pe-4 rounded-sm border border-transparent hover:border-neutral-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-a2 text-base cursor-text transition">
      <i class="icon ph ph-at fg-neutral-11 size-8 p-1.5 -ms-px -me-1" aria-hidden="true"></i>
      <input id="doc-user" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12" autocomplete="username" spellcheck="false" placeholder="ada">
    </div>
  </div>
  <div class="flex flex-col gap-2">
    <label for="doc-site" class="text-sm font-semibold">Website <span class="fg-neutral-11">· prefix</span></label>
    <div class="flex items-center gap-1 h-8 px-4 rounded-sm border border-transparent hover:border-neutral-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-a2 text-base cursor-text transition">
      <span class="fg-neutral-11 whitespace-nowrap" aria-hidden="true">https://</span>
      <input id="doc-site" type="text" inputmode="url" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12" autocomplete="url" spellcheck="false" placeholder="yoursite.com">
    </div>
  </div>
  <div class="flex flex-col gap-2">
    <label for="doc-find" class="text-sm font-semibold">Search <span class="fg-neutral-11">· leading icon and trailing key</span></label>
    <div class="flex items-center gap-1 h-8 ps-0 pe-1 rounded-sm border border-transparent hover:border-neutral-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-a2 text-base cursor-text transition">
      <i class="icon ph ph-magnifying-glass fg-neutral-11 size-8 p-1.5 -ms-px -me-1" aria-hidden="true"></i>
      <input id="doc-find" type="search" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12" placeholder="Search…">
      <kbd class="inline-flex items-center justify-center h-6 min-w-6 px-1 rounded-3 border border-neutral-6 bg-neutral-1 fg-neutral-11 text-sm font-mono">⌘S</kbd>
    </div>
  </div>
  <div class="flex flex-col gap-2">
    <label for="doc-amount" class="text-sm font-semibold">Amount <span class="fg-neutral-11">· prefix and trailing select</span></label>
    <div class="flex items-center gap-1 h-8 ps-4 pe-1 rounded-sm border border-transparent hover:border-neutral-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-a2 text-base cursor-text transition">
      <span class="fg-neutral-8" aria-hidden="true">$</span>
      <input id="doc-amount" type="text" inputmode="decimal" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12 tabular-nums" placeholder="0.00">
      <select class="select-base w-fit shrink-0 h-6 ps-2.5 pe-0 rounded-xs border border-transparent bg-transparent hover:bg-neutral-4 active:bg-neutral-5 fg-neutral-12 text-base cursor-pointer" aria-label="Currency"><option>USD</option><option>EUR</option><option>GBP</option></select>
    </div>
  </div>
  <div class="flex flex-col gap-2">
    <label for="doc-phone" class="text-sm font-semibold">Phone <span class="fg-neutral-11">· leading select</span></label>
    <div class="flex items-center gap-1 h-8 ps-1 pe-4 rounded-sm border border-transparent hover:border-neutral-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-a2 text-base cursor-text transition">
      <select class="select-base w-fit shrink-0 h-6 ps-2.5 pe-0 rounded-xs border border-transparent bg-transparent hover:bg-neutral-4 active:bg-neutral-5 fg-neutral-12 text-base cursor-pointer" aria-label="Country code"><option>US +1</option><option>FI +358</option><option>GB +44</option></select>
      <input id="doc-phone" type="tel" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12 tabular-nums" autocomplete="tel-national" placeholder="Phone number">
    </div>
  </div>
</div>`},
            {"id": "types", "label": "Data types",
             "summary": "The leading icon names the kind of value; <code>type</code>, <code>inputmode</code> and <code>autocomplete</code> give the right keyboard and autofill. Units sit in the suffix, never in the value.",
             "html": `<div class="grid grid-cols-1 md:grid-cols-2 gap-4">
  <div class="flex flex-col gap-2">
    <label for="doc-pass" class="text-sm font-semibold">Password</label>
    <div class="flex items-center gap-1 h-8 ps-0 pe-1 rounded-sm border border-transparent hover:border-neutral-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-a2 text-base cursor-text transition">
      <i class="icon ph ph-lock-simple fg-neutral-11 size-8 p-1.5 -ms-px -me-1" aria-hidden="true"></i>
      <input id="doc-pass" type="password" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12" autocomplete="new-password" value="correct horse">
      <button type="button" class="inline-flex items-center justify-center size-6 p-0 shrink-0 rounded-xs state border border-transparent bg-transparent fg-neutral-11 hover:fg-neutral-12 cursor-pointer" aria-label="Show password" aria-pressed="false" onclick="const i=this.parentElement.querySelector('input');i.type=i.type==='password'?'text':'password';this.setAttribute('aria-pressed',i.type==='text')"><i class="icon ph ph-eye size-6 p-1 -m-px"></i></button>
    </div>
  </div>
  <div class="flex flex-col gap-2">
    <label for="doc-card" class="text-sm font-semibold">Card number</label>
    <div class="flex items-center gap-1 h-8 ps-0 pe-4 rounded-sm border border-transparent hover:border-neutral-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-a2 text-base cursor-text transition">
      <i class="icon ph ph-credit-card fg-neutral-11 size-8 p-1.5 -ms-px -me-1" aria-hidden="true"></i>
      <input id="doc-card" type="text" inputmode="numeric" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12 tabular-nums" autocomplete="cc-number" placeholder="1234 5678 9012 3456">
    </div>
  </div>
  <div class="flex flex-col gap-2">
    <label for="doc-start" class="text-sm font-semibold">Start date</label>
    <div class="flex items-center gap-1 h-8 ps-4 pe-1 rounded-sm border border-transparent hover:border-neutral-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-a2 text-base cursor-text transition">
      <input id="doc-start" type="date" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12 tabular-nums" value="2027-03-01">
    </div>
  </div>
  <div class="flex flex-col gap-2">
    <label for="doc-time" class="text-sm font-semibold">Meeting time</label>
    <div class="flex items-center gap-1 h-8 ps-4 pe-1 rounded-sm border border-transparent hover:border-neutral-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-a2 text-base cursor-text transition">
      <input id="doc-time" type="time" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12 tabular-nums" value="09:30">
    </div>
  </div>
  <div class="flex flex-col gap-2">
    <label for="doc-weight" class="text-sm font-semibold">Weight</label>
    <div class="flex items-center gap-1 h-8 ps-0 pe-4 rounded-sm border border-transparent hover:border-neutral-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-a2 text-base cursor-text transition">
      <i class="icon ph ph-scales fg-neutral-11 size-8 p-1.5 -ms-px -me-1" aria-hidden="true"></i>
      <input id="doc-weight" type="text" inputmode="decimal" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12 tabular-nums" value="72.5">
      <span class="fg-neutral-8" aria-hidden="true">kg</span>
    </div>
  </div>
  <div class="flex flex-col gap-2">
    <label for="doc-discount" class="text-sm font-semibold">Discount</label>
    <div class="flex items-center gap-1 h-8 ps-0 pe-4 rounded-sm border border-transparent hover:border-neutral-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-a2 text-base cursor-text transition">
      <i class="icon ph ph-tag fg-neutral-11 size-8 p-1.5 -ms-px -me-1" aria-hidden="true"></i>
      <input id="doc-discount" type="number" min="0" max="100" step="5" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12 appearance-none tabular-nums" value="15">
      <span class="fg-neutral-8" aria-hidden="true">%</span>
    </div>
  </div>
  <div class="flex flex-col gap-2">
    <label for="doc-quantity" class="text-sm font-semibold">Quantity</label>
    <div class="flex items-center gap-1 h-8 ps-0 pe-4 rounded-sm border border-transparent hover:border-neutral-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-a2 text-base cursor-text transition">
      <i class="icon ph ph-hash fg-neutral-11 size-8 p-1.5 -ms-px -me-1" aria-hidden="true"></i>
      <input id="doc-quantity" type="number" min="1" step="1" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12 appearance-none tabular-nums" value="3">
      <span class="fg-neutral-8" aria-hidden="true">seats</span>
    </div>
  </div>
  <div class="flex flex-col gap-2">
    <label for="doc-hex" class="text-sm font-semibold">Brand colour</label>
    <div class="flex items-center gap-1 h-8 ps-0 pe-1 rounded-sm border border-transparent hover:border-neutral-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-a2 text-base cursor-text transition">
      <i class="icon ph ph-palette fg-neutral-11 size-8 p-1.5 -ms-px -me-1" aria-hidden="true"></i>
      <span class="fg-neutral-8" aria-hidden="true">#</span>
      <input id="doc-hex" type="text" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12 tabular-nums" spellcheck="false" maxlength="6" value="0090FF">
      <input type="color" class="size-6 p-0 shrink-0 rounded-xs border-0 bg-transparent cursor-pointer" value="#0090ff" aria-label="Pick a colour">
    </div>
  </div>
  <div class="flex flex-col gap-2">
    <label for="doc-zip" class="text-sm font-semibold">Postal code</label>
    <div class="flex items-center gap-1 h-8 ps-0 pe-4 rounded-sm border border-transparent hover:border-neutral-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-a2 text-base cursor-text transition">
      <i class="icon ph ph-map-pin fg-neutral-11 size-8 p-1.5 -ms-px -me-1" aria-hidden="true"></i>
      <input id="doc-zip" type="text" inputmode="numeric" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12 tabular-nums" autocomplete="postal-code" placeholder="00100">
    </div>
  </div>
  <div class="flex flex-col gap-2">
    <label for="doc-duration" class="text-sm font-semibold">Duration</label>
    <div class="flex items-center gap-1 h-8 ps-0 pe-4 rounded-sm border border-transparent hover:border-neutral-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-a2 text-base cursor-text transition">
      <i class="icon ph ph-timer fg-neutral-11 size-8 p-1.5 -ms-px -me-1" aria-hidden="true"></i>
      <input id="doc-duration" type="number" min="0" step="15" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12 appearance-none tabular-nums" value="45">
      <span class="fg-neutral-8" aria-hidden="true">min</span>
    </div>
  </div>
</div>`},
            {"id": "states", "label": "States",
             "summary": "The box shows every state of the input inside it: <code>focus-within:</code> turns the border accent, <code>has-invalid:</code> turns it danger. A disabled or read-only field says so with its fill as well as its text.",
             "html": `<div class="grid grid-cols-1 md:grid-cols-2 gap-4">
  <div class="flex flex-col gap-2">
    <label for="doc-handle" class="text-sm font-semibold">Handle</label>
    <div class="flex items-center gap-1 h-8 ps-0 pe-4 rounded-sm border border-transparent hover:border-neutral-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-a2 text-base cursor-text transition">
      <i class="icon ph ph-at fg-neutral-11 size-8 p-1.5 -ms-px -me-1" aria-hidden="true"></i>
      <input id="doc-handle" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12" value="ada lovelace" pattern="[a-z0-9_]+" aria-invalid="true" aria-describedby="doc-handle-error">
    </div>
    <span id="doc-handle-error" class="text-sm fg-danger-11">Use lowercase letters, numbers and underscores.</span>
  </div>
  <div class="flex flex-col gap-2">
    <label for="doc-title" class="text-sm font-semibold">Title</label>
    <div class="flex items-center gap-1 h-8 ps-0 pe-4 rounded-sm border border-transparent hover:border-neutral-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-a2 text-base cursor-text transition">
      <i class="icon ph ph-text-t fg-neutral-11 size-8 p-1.5 -ms-px -me-1" aria-hidden="true"></i>
      <input id="doc-title" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12" maxlength="40" value="Analytical Engine notes" aria-describedby="doc-title-count">
      <span id="doc-title-count" class="fg-neutral-11 text-sm tabular-nums">23/40</span>
    </div>
  </div>
  <div class="flex flex-col gap-2">
    <label for="doc-id" class="text-sm font-semibold">Account ID</label>
    <div class="flex items-center gap-1 h-8 ps-0 pe-0 rounded-sm border border-neutral-5 focus-within:border-accent-1-8 bg-transparent text-base cursor-text transition">
      <i class="icon ph ph-identification-card fg-neutral-11 size-8 p-1.5 -ms-px -me-1" aria-hidden="true"></i>
      <input id="doc-id" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-11 tabular-nums" value="AC-20481" readonly>
      <i class="icon ph ph-lock-simple fg-neutral-8 size-8 p-1.5 -me-px -ms-1" aria-hidden="true"></i>
    </div>
  </div>
  <div class="flex flex-col gap-2">
    <label for="doc-seat" class="text-sm font-semibold fg-neutral-11">Seat</label>
    <div class="flex items-center h-8 ps-0 pe-4 rounded-sm border border-transparent hover:border-neutral-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-3 text-base cursor-not-allowed transition opacity-50">
      <i class="icon ph ph-armchair fg-neutral-11 size-8 p-1.5 -ms-px" aria-hidden="true"></i>
      <input id="doc-seat" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12" value="14C" disabled>
    </div>
  </div>
</div>`},
        ],
        "use": ["A leading icon for the kind of value, so a long form scans by shape.", "Prefixes and suffixes for parts the person doesn't type: a scheme, a currency sign, a unit.", "Use <code>gap-2</code> between the label, field and help text. Leave <code>gap-4</code> between fields."],
        "avoid": ["A placeholder instead of a label.", `A unit inside the value ("72.5 kg"): it breaks number keyboards and parsing.`, "More than one trailing action in a box."],
    },
    {
        "slug": "password-field", "since": "1.7.0", "name": "Password field", "icon": "ph-password", "group": "Forms",
        "summary": "A password with a key that shows what was typed. The key is a toggle: <code>aria-pressed</code> says whether the password shows, and the input's <code>type</code> follows.",
        "html": `<div class="flex flex-col gap-4 max-w-form">
${drawn("password-field", "current")}
${drawn("password-field", "new")}
${drawn("password-field", "error")}
</div>
` + CONTROLS_SCRIPT,
        "use": ["Use <code class=\"whitespace-normal wrap-anywhere\">autocomplete=\"new-password\"</code> so a password manager can suggest a strong password.", "The rule for a new password as help, before they type.", "Hide it again when the form is sent, so the browser doesn't save it as plain text; <code>controls()</code> does."],
        "avoid": ["A second field to confirm it; the show key lets people check.", "Blocking paste: it breaks password managers."],
    },
    {
        "slug": "select", "since": "0.6.0", "name": "Select", "icon": "ph-list-dashes", "group": "Forms",
        "summary": "A native select. <code>select-base</code> turns on the customizable select, so the picker takes the theme; a <code>&lt;button&gt;</code> holding <code>&lt;selectedcontent&gt;</code> lets a long value end in an ellipsis instead of wrapping.",
        "html": `<div class="flex flex-col gap-2 max-w-form">
  <label for="doc-tz" class="text-sm font-semibold">Time zone</label>
  <select id="doc-tz" class="select-base h-8 ps-4 pe-0 rounded-sm border border-transparent hover:border-neutral-7 invalid:border-danger-7 bg-neutral-a2 text-base w-full">
    <button type="button" class="grow min-w-0 p-0 border-0 bg-transparent text-start"><selectedcontent class="block truncate"></selectedcontent></button>
    <option>Europe/Helsinki (UTC+2)</option>
    <option>Europe/London (UTC+0)</option>
    <option>America/New_York (UTC−5)</option>
  </select>
</div>`,
        "examples": [
            {"id": "groups", "label": "Groups",
             "summary": `<code>&lt;optgroup&gt;</code> names a group, <code>&lt;hr&gt;</code> draws a rule between groups, and <code>disabled</code> dims an option.`,
             "html": `<div class="flex flex-col gap-2 max-w-form">
  <label for="doc-model" class="text-sm font-semibold">Paper size</label>
  <select id="doc-model" class="select-base h-8 ps-4 pe-0 rounded-sm border border-transparent hover:border-neutral-7 invalid:border-danger-7 bg-neutral-a2 text-base w-full">
    <button type="button" class="grow min-w-0 p-0 border-0 bg-transparent text-start"><selectedcontent class="block truncate"></selectedcontent></button>
    <optgroup label="ISO">
      <option>A4</option>
      <option>A3</option>
      <option disabled>A2</option>
    </optgroup>
    <hr>
    <optgroup label="North America">
      <option>Letter</option>
      <option>Legal</option>
    </optgroup>
  </select>
</div>`},
        ],
        "use": ["Five or more options; fewer fit a segmented control or radios."],
        "avoid": ["Options people need to compare side by side."],
    },
    {
        "slug": "form-controls", "since": "0.6.0", "name": "Checkbox, radio and switch", "icon": "ph-toggle-right", "group": "Forms",
        "summary": `Native inputs drawn by the reset at Affine's mark size. A switch is a checkbox with <code>role="switch"</code>.`,
        "html": `<div class="flex flex-col gap-3">
  <label class="inline-flex items-center gap-3 text-base cursor-pointer"><input type="checkbox" checked> Product updates</label>
  <label class="inline-flex items-center gap-3 text-base cursor-pointer"><input type="radio" name="doc-plan" checked> Team plan</label>
  <label class="inline-flex items-center gap-3 text-base cursor-pointer"><input type="radio" name="doc-plan"> Business plan</label>
  <label class="flex items-center justify-between gap-4 max-w-form text-base cursor-pointer"><span>Email me about mentions</span><input type="checkbox" role="switch" checked></label>
  <input type="range" class="max-w-form" value="60" aria-label="Volume">
</div>`,
        "examples": [
            {"id": "mixed", "label": "Select all",
             "summary": `A checkbox over a list shows a dash while only some are on. HTML has no attribute for it: a line of script sets <code>indeterminate</code>.`,
             "html": `<fieldset class="flex flex-col gap-3 border-0 p-0" id="doc-topics">
  <legend class="sr-only">Notifications</legend>
  <label class="inline-flex items-center gap-3 text-base cursor-pointer"><input type="checkbox" data-all> All notifications</label>
  <div class="flex flex-col gap-3 ps-6">
    <label class="inline-flex items-center gap-3 text-base cursor-pointer"><input type="checkbox" checked> Mentions</label>
    <label class="inline-flex items-center gap-3 text-base cursor-pointer"><input type="checkbox"> Replies</label>
    <label class="inline-flex items-center gap-3 text-base cursor-pointer"><input type="checkbox"> Weekly summary</label>
  </div>
</fieldset>
<script>
{
  const set = document.getElementById("doc-topics"), all = set.querySelector("[data-all]"), each = [...set.querySelectorAll("input:not([data-all])")];
  const sync = () => { const on = each.filter((i) => i.checked).length; all.checked = on === each.length; all.indeterminate = on > 0 && on < each.length; };
  all.addEventListener("change", () => each.forEach((i) => { i.checked = all.checked; }));
  each.forEach((i) => i.addEventListener("change", sync));
  sync();
}
</script>`},
        ],
        "use": ["A switch for a setting that applies at once; a checkbox for one that waits for Save.", "Wrap each one in its label, so the text is part of the target."],
        "avoid": ["Wrapping inputs in custom elements; the reset styles the native ones."],
    },
    {
        "slug": "card", "since": "0.6.0", "name": "Card", "icon": "ph-cards", "group": "Layout",
        "summary": "A surface that groups related content, padded at the surface level.",
        "html": `<article class="p-6 rounded-md bg-neutral-0 border border-transparent shadow-sm max-w-form space-y-4">
  <div class="space-y-1">
    <span class="block text-xs font-mono uppercase tracking-widest fg-neutral-11">Guide</span>
    <h3 class="text-lg font-semibold">Designing with fluid type</h3>
    <p class="text-base fg-neutral-11">Sizes that grow with the screen, without a single media query.</p>
  </div>
  <div class="flex gap-4"><button class="inline-flex items-center justify-center h-8 px-4 rounded-sm state border border-transparent bg-neutral-a2 fg-neutral-12 text-base font-medium cursor-pointer"><span>Read</span></button></div>
</article>`,
        "use": ["<code>p-6</code> for padding, the same on every card.", "Space by relation: <code>space-y-1</code> between the lines of one text group (kicker, title, body), <code>space-y-4</code> between groups (the text and the actions)."],
        "avoid": ["Cards inside cards; use a divider or a subtle background instead."],
    },
    {
        "slug": "tabs", "since": "0.6.0", "name": "Tabs", "icon": "ph-tabs", "group": "Navigation",
        "summary": "Switches between views of the same thing. The selected tab is styled by <code>aria-selected</code>.",
        "html": `<div class="flex gap-3 border-b border-neutral-2 overflow-x-auto" role="tablist">
  <button role="tab" aria-selected="true" class="inline-flex items-center h-8 ps-0 pe-4 border-t-0 border-x-0 border-b-4 border-transparent selected:border-neutral-8 bg-transparent fg-neutral-11 hover:fg-neutral-12 selected:fg-neutral-12 text-base font-medium cursor-pointer rounded-none"><i class="icon ph ph-user size-8 p-1.5"></i><span>Profile</span></button>
  <button role="tab" aria-selected="false" class="inline-flex items-center h-8 ps-0 pe-4 border-t-0 border-x-0 border-b-4 border-transparent selected:border-neutral-8 bg-transparent fg-neutral-11 hover:fg-neutral-12 selected:fg-neutral-12 text-base font-medium cursor-pointer rounded-none"><i class="icon ph ph-credit-card size-8 p-1.5"></i><span>Billing</span></button>
  <button role="tab" aria-selected="false" class="inline-flex items-center h-8 ps-0 pe-4 border-t-0 border-x-0 border-b-4 border-transparent selected:border-neutral-8 bg-transparent fg-neutral-11 hover:fg-neutral-12 selected:fg-neutral-12 text-base font-medium cursor-pointer rounded-none"><i class="icon ph ph-users size-8 p-1.5"></i><span>Members</span></button>
</div>`,
        "examples": [
            {"id": "links", "label": "Tab links",
             "summary": `When each tab is a page of its own, use links in a <code>&lt;nav&gt;</code>: the look is the same, read from <code>aria-current</code>, and the back button works.`,
             "html": `<nav class="flex gap-3 border-b border-neutral-2 overflow-x-auto" aria-label="Account">
  <a href="#" aria-current="page" class="inline-flex items-center h-8 px-4 border-t-0 border-x-0 border-b-4 border-transparent current:border-neutral-8 bg-transparent fg-neutral-11 hover:fg-neutral-12 current:fg-neutral-12 text-base font-medium no-underline rounded-none">Profile</a>
  <a href="#" class="inline-flex items-center h-8 px-4 border-t-0 border-x-0 border-b-4 border-transparent current:border-neutral-8 bg-transparent fg-neutral-11 hover:fg-neutral-12 current:fg-neutral-12 text-base font-medium no-underline rounded-none">Billing</a>
  <a href="#" class="inline-flex items-center h-8 px-4 border-t-0 border-x-0 border-b-4 border-transparent current:border-neutral-8 bg-transparent fg-neutral-11 hover:fg-neutral-12 current:fg-neutral-12 text-base font-medium no-underline rounded-none">Members</a>
</nav>`},
        ],
        "use": ["Moving <code>aria-selected</code> is all the script a tab needs for its look."],
        "avoid": ["More than six tabs; use a sidebar."],
    },
    {
        "slug": "breadcrumbs", "since": "0.6.0", "name": "Breadcrumbs", "icon": "ph-caret-right", "group": "Navigation",
        "summary": "Shows where a page sits in the hierarchy.",
        "html": `<nav aria-label="Breadcrumb">
  <ol role="list" class="flex flex-wrap items-center gap-1 text-base fg-neutral-11">
    <li class="inline-flex items-center gap-1"><a href="#" class="fg-neutral-11 hover:fg-neutral-12 no-underline">Projects</a><i class="icon ph-bold ph-caret-right fg-neutral-8 p-0.5" aria-hidden="true"></i></li>
    <li class="inline-flex items-center gap-1"><a href="#" class="fg-neutral-11 hover:fg-neutral-12 no-underline">Nowind</a><i class="icon ph-bold ph-caret-right fg-neutral-8 p-0.5" aria-hidden="true"></i></li>
    <li class="fg-neutral-12" aria-current="page">Settings</li>
  </ol>
</nav>`,
        "use": ["Three or more levels deep."],
        "avoid": ["Repeating the page title right below it."],
    },
    {
        "slug": "pagination", "since": "0.6.0", "name": "Pagination", "icon": "ph-dots-three", "group": "Navigation",
        "summary": "Moves through pages of results. The current page is styled by <code>aria-current</code>.",
        "html": `<nav aria-label="Pagination" class="inline-flex items-center gap-1">
  <a href="#" class="inline-flex items-center justify-center size-8 p-0 shrink-0 state border border-transparent rounded-sm fg-neutral-11 no-underline hover:fg-neutral-12" aria-label="Previous"><i class="icon ph ph-caret-left size-8 p-2 -m-px"></i></a>
  <a href="#" class="inline-flex items-center justify-center size-8 p-0 shrink-0 border border-transparent rounded-sm fg-neutral-11 hover:bg-neutral-4 active:bg-neutral-5 hover:fg-neutral-12 current:bg-neutral-12 current:fg-neutral-1 no-underline text-base font-medium tabular-nums leading-none">2</a>
  <a href="#" aria-current="page" class="inline-flex items-center justify-center size-8 p-0 shrink-0 border border-transparent rounded-sm fg-neutral-11 hover:bg-neutral-4 active:bg-neutral-5 hover:fg-neutral-12 current:bg-neutral-12 current:fg-neutral-1 no-underline text-base font-medium tabular-nums leading-none">3</a>
  <a href="#" class="inline-flex items-center justify-center size-8 p-0 shrink-0 border border-transparent rounded-sm fg-neutral-11 hover:bg-neutral-4 active:bg-neutral-5 hover:fg-neutral-12 current:bg-neutral-12 current:fg-neutral-1 no-underline text-base font-medium tabular-nums leading-none">4</a>
  <a href="#" class="inline-flex items-center justify-center size-8 p-0 shrink-0 state border border-transparent rounded-sm fg-neutral-11 no-underline hover:fg-neutral-12" aria-label="Next"><i class="icon ph ph-caret-right size-8 p-2 -m-px"></i></a>
</nav>`,
        "use": ["Long lists where people jump to a page; show the total near it."],
        "avoid": ["Feeds people scroll through; load more instead."],
    },
    {
        "slug": "menu", "since": "0.6.0", "name": "Popover menu", "icon": "ph-list", "group": "Overlays",
        "summary": "A menu that opens with <code>popovertarget</code> and sits against its button with <code>anchor-bottom</code>. No script.",
        "html": `<div class="group inline-block">
<button class="inline-flex items-center justify-between h-8 ps-0 pe-0 rounded-sm state border border-transparent bg-neutral-a2 fg-neutral-12 text-base font-medium cursor-pointer" popovertarget="doc-sort"><i class="icon ph ph-sort-ascending size-8 p-1.5 -ms-px"></i><span>Sort</span><i class="icon ph ph-caret-down transition group-open:rotate-180 size-8 p-2 -me-px" aria-hidden="true"></i></button>
<div id="doc-sort" popover class="anchor-bottom w-fit p-inset rounded-md bg-neutral-1 border border-neutral-3 shadow-lg">
  <div class="flex flex-col gap-inset" role="listbox" aria-label="Sort by">
    <a href="#" class="flex items-center h-8 ps-0 pe-4 border border-transparent rounded-sm no-underline text-base fg-neutral-12 hover:bg-neutral-4 active:bg-neutral-5 selected:bg-neutral-12 selected:fg-neutral-1" role="option" aria-selected="true"><i class="icon ph ph-clock size-8 p-1.5 -ms-px"></i><span class="grow">Last edited</span></a>
    <a href="#" class="flex items-center h-8 ps-0 pe-4 border border-transparent rounded-sm no-underline text-base fg-neutral-12 hover:bg-neutral-4 active:bg-neutral-5 selected:bg-neutral-12 selected:fg-neutral-1" role="option" aria-selected="false"><i class="icon ph ph-text-aa size-8 p-1.5 -ms-px"></i><span class="grow">Name</span></a>
  </div>
</div>
</div>`,
        "use": ["Put layout classes such as <code>flex</code> on an inner element: on the popover itself they would keep it visible when closed."],
        "avoid": ["A menu for the page's main navigation."],
    },
    {
        "slug": "dialog", "since": "0.6.0", "name": "Dialog", "icon": "ph-app-window", "group": "Overlays",
        "summary": "A modal <code>&lt;dialog&gt;</code> opened with the <code>command</code> attribute; the reset dims the page behind it.",
        "html": `<button class="inline-flex items-center justify-center h-8 ps-0 pe-4 rounded-sm state border border-transparent bg-neutral-a2 fg-neutral-12 text-base font-medium cursor-pointer" commandfor="doc-dialog" command="show-modal"><i class="icon ph ph-trash size-8 p-1.5 -ms-px"></i><span>Delete project…</span></button>
<dialog id="doc-dialog" class="m-auto p-8 rounded-lg bg-neutral-1 border-0 shadow-xl max-w-form w-full" aria-labelledby="doc-dialog-title">
  <div class="flex flex-col gap-6">
    <h3 id="doc-dialog-title" class="text-lg font-semibold">Delete project?</h3>
    <p class="text-base fg-neutral-11">This removes the project for everyone. You can't undo this.</p>
    <div class="flex justify-end gap-3">
      <button class="inline-flex items-center justify-center h-8 px-4 rounded-sm state border border-transparent bg-neutral-a2 fg-neutral-12 text-base font-medium cursor-pointer" commandfor="doc-dialog" command="close"><span>Cancel</span></button>
      <button class="inline-flex items-center justify-center h-8 px-4 rounded-sm state border border-transparent bg-danger-9 fg-danger-contrast text-base font-medium cursor-pointer" commandfor="doc-dialog" command="close"><span>Delete</span></button>
    </div>
  </div>
</dialog>`,
        "examples": [
            {"id": "alert", "label": "Alert dialog",
             "summary": "Cancel takes focus first. Cancel and Escape close this alert. Connect Delete to your app and close the dialog after the project is removed.",
             "html": drawn("dialog", "alert")},
        ],
        "use": ["<code>m-auto</code> centers it; the reset zeroes margins.", "Confirm destructive actions with the action's own word, not OK."],
        "avoid": ["Dialogs that open on page load."],
    },
    {
        "slug": "accordion", "since": "0.6.0", "name": "Accordion", "icon": "ph-rows", "group": "Disclosure",
        "summary": "Sections that open and close, built from <code>&lt;details&gt;</code>.",
        "html": `<div class="max-w-form">
  <details class="group border-b border-neutral-2" open>
    <summary class="flex items-center justify-between gap-4 py-4 list-none cursor-pointer text-base font-semibold hover:fg-accent-1-11">Do I need a build step?<i class="icon ph-bold ph-caret-down fg-neutral-11 transition group-open:rotate-180 p-0.5" aria-hidden="true"></i></summary>
    <div class="flex flex-col gap-3 pb-4"><p class="text-base fg-neutral-11">No. Link one stylesheet; every class already exists.</p></div>
  </details>
  <details class="group border-b border-neutral-2">
    <summary class="flex items-center justify-between gap-4 py-4 list-none cursor-pointer text-base font-semibold hover:fg-accent-1-11">Does it work in a CMS?<i class="icon ph-bold ph-caret-down fg-neutral-11 transition group-open:rotate-180 p-0.5" aria-hidden="true"></i></summary>
    <div class="flex flex-col gap-3 pb-4"><p class="text-base fg-neutral-11">Yes. Any class works in any HTML.</p></div>
  </details>
</div>`,
        "examples": [
            {"id": "one-at-a-time", "label": "One open at a time",
             "summary": `Give each <code>&lt;details&gt;</code> the same <code>name</code> and the browser closes the open one when another opens. No script.`,
             "html": `<div class="max-w-form">
${[["Do I need a build step?", "No. Link one stylesheet; every class already exists.", true], ["Does it work in a CMS?", "Yes. Any class works in any HTML."], ["Can I change the colours?", "Yes. Set the accent tokens; everything follows."]].map(([title, body, open]) => ACCORDION(title, body, open)).join("\n")}
</div>`},
        ],
        "use": ["<code>list-none</code> on the summary hides the marker, including Safari's."],
        "avoid": ["Hiding content most people need; show it."],
    },
    {
        "slug": "avatar", "since": "0.6.0", "name": "Avatar and group", "icon": "ph-user-circle", "group": "Data display",
        "summary": "Initials on a solid, charcoal or an accent, one control height square; a group overlaps them.",
        "html": `<div class="flex items-center">
  <span class="relative inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-full border-2 border-neutral-1 bg-neutral-12 fg-neutral-1 text-sm font-medium leading-none">AL</span>
  <span class="relative inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-full border-2 border-neutral-1 bg-accent-2-9 fg-accent-2-contrast text-sm font-medium -ms-2 leading-none">GH</span>
  <span class="relative inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-full border-2 border-neutral-1 bg-accent-3-9 fg-accent-3-contrast text-sm font-medium -ms-2 leading-none">KJ</span>
  <span class="relative inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-full border-2 border-neutral-1 bg-neutral-4 fg-neutral-11 text-sm font-medium -ms-2 leading-none">+5</span>
</div>`,
        "examples": [
            {"id": "picture", "label": "Picture",
             "summary": `The picture sits over the initials, so they show while it loads. When it can't, the A2UI runtime's <code>controls()</code> takes the picture away (<code>data-fallback</code>), or some browsers would draw a broken image over them. Its <code>alt</code> is empty: the initials already say who it is.`,
             "html": `<div class="flex items-center gap-4">
  ${drawn("avatar", "picture")}
  ${drawn("avatar", "person")}
</div>` + "\n" + CONTROLS_SCRIPT},
        ],
        "use": ["A border in the panel's colour separates overlapping avatars."],
        "avoid": ["More than five in a row; end with a count."],
    },
    {
        "slug": "progress", "since": "0.6.0", "name": "Progress bar", "icon": "ph-chart-bar-horizontal", "group": "Data display",
        "summary": "Native <code>progress</code> and <code>meter</code>, themed by the reset, or a track and a fill sized with a fraction class.",
        "html": `<div class="flex flex-col gap-4 max-w-form">
  <div class="flex flex-col gap-2">
    <div class="flex justify-between text-sm font-medium"><label for="doc-upload">Uploading</label><span class="fg-neutral-11 tabular-nums">64%</span></div>
    <progress id="doc-upload" value="64" max="100">64%</progress>
  </div>
  <div class="flex flex-col gap-2">
    <div class="flex justify-between text-sm font-medium"><label for="doc-disk">Disk</label><span class="fg-neutral-11 tabular-nums">9.1 of 10 GB</span></div>
    <meter id="doc-disk" value="9.1" min="0" max="10" low="6" high="8.5" optimum="2">9.1 of 10 GB</meter>
  </div>
  <div class="flex flex-col gap-2">
    <div class="flex justify-between text-sm font-medium"><span>Storage</span><span class="fg-neutral-11 tabular-nums">6.4 of 10 GB</span></div>
    <div class="h-2 rounded-full bg-neutral-4 overflow-hidden" role="progressbar" aria-valuenow="64" aria-valuemin="0" aria-valuemax="100" aria-label="Storage used">
      <div class="w-2/3 h-full rounded-full bg-neutral-12"></div>
    </div>
  </div>
</div>`,
        "examples": [
            {"id": "unknown", "label": "Unknown time",
             "summary": `Leave out <code>value</code> and the bar moves from end to end: work is under way, for a time nobody knows. With reduced motion it fills the track, still and faded.`,
             "html": `<div class="max-w-form">${drawn("progress", "unknown")}</div>`},
        ],
        "use": ["Always print the value next to the bar.", "<code>progress</code> for a task under way; <code>meter</code> for a level within a range, which turns warning or danger past its <code>high</code> and <code>low</code>."],
        "avoid": ["A bar for something that isn't a share of a whole."],
    },
    {
        "slug": "table", "since": "0.6.0", "name": "Table", "icon": "ph-table", "group": "Data display",
        "summary": "Rows of records in a surface that scrolls sideways on narrow screens.",
        "html": `<div class="rounded-md bg-neutral-0 border border-transparent overflow-x-auto">
  <table class="w-full">
    <thead>
      <tr><th class="text-start py-2 ps-5 pe-4 text-sm font-medium fg-neutral-8 border-b border-neutral-2">Invoice</th><th class="text-start py-2 ps-4 pe-4 text-sm font-medium fg-neutral-8 border-b border-neutral-2">Status</th><th class="text-end py-2 ps-4 pe-5 text-sm font-medium fg-neutral-8 border-b border-neutral-2">Amount</th></tr>
    </thead>
    <tbody>
      <tr class="transition state"><td class="py-2 ps-5 pe-4 font-mono border-b border-neutral-2 whitespace-nowrap">INV-1042</td><td class="py-2 ps-4 pe-4 border-b border-neutral-2">Paid</td><td class="py-2 ps-4 pe-5 text-end font-mono tabular-nums border-b border-neutral-2 whitespace-nowrap">$1,280.00</td></tr>
      <tr class="transition state"><td class="py-2 ps-5 pe-4 font-mono whitespace-nowrap">INV-1043</td><td class="py-2 ps-4 pe-4">Pending</td><td class="py-2 ps-4 pe-5 text-end font-mono tabular-nums whitespace-nowrap">$640.50</td></tr>
    </tbody>
  </table>
</div>
<div class="mt-8">${drawn("table", "queue")}</div>`,
        "use": ["<code>font-mono tabular-nums</code> for figures so columns line up.", "<code>stack</code> when a phone needs every column (a queue, a list of people): below 768px each row stacks, the <code>primary</code> cell first and the others as one supporting line. Narrow the window to see it."],
        "avoid": ["A table for layout."],
    },
    {
        "slug": "empty-state", "since": "0.6.0", "name": "Empty state", "icon": "ph-folder-open", "group": "Feedback",
        "summary": "What a view shows before it has content, with the action that fills it.",
        "html": `<div class="flex flex-col items-center justify-center text-center gap-3 p-16 rounded-md border-2 border-dashed">
  <span class="inline-flex items-center justify-center p-4 shrink-0 rounded-full bg-neutral-3 fg-neutral-11"><i class="icon ph ph-folder-open size-6"></i></span>
  <h3 class="text-lg font-semibold">No projects yet</h3>
  <p class="text-base fg-neutral-11 max-w-text">Create a project to collect designs, notes and feedback in one place.</p>
  <button class="inline-flex items-center justify-center h-8 ps-0 pe-4 rounded-sm state border border-transparent bg-neutral-12 fg-neutral-1 text-base font-medium cursor-pointer"><i class="icon ph ph-plus size-8 p-1.5 -ms-px"></i><span>New project</span></button>
</div>`,
        "use": ["Say what will appear here and how to start."],
        "avoid": ["Jokes or illustrations that hide the action."],
    },
    {
        "slug": "loading", "since": "0.6.0", "name": "Spinner and skeleton", "icon": "ph-circle-notch", "group": "Feedback",
        "summary": "<code>animate-spin</code> for a short wait, <code>animate-pulse</code> placeholders for content that's on its way.",
        "html": `<div class="flex flex-col gap-4 max-w-form">
  <div class="flex items-center gap-4"><i class="icon ph-bold ph-circle-notch animate-spin fg-accent-1-11 p-0.5" aria-hidden="true"></i><span class="text-sm fg-neutral-11">Saving changes…</span></div>
  <div class="flex items-center gap-4 animate-pulse" aria-hidden="true">
    <span class="p-3 rounded-full bg-neutral-4"></span>
    <span class="flex flex-col gap-2 grow"><span class="w-1/2 py-2 rounded-full bg-neutral-4"></span><span class="w-3/4 py-2 rounded-full bg-neutral-4"></span></span>
  </div>
</div>`,
        "use": ["Shape skeletons like the content that replaces them."],
        "avoid": ["A spinner for a wait longer than a few seconds; show progress."],
    },
    {
        "slug": "tooltip", "since": "0.8.0", "name": "Tooltip", "icon": "ph-chat-centered-text", "group": "Overlays",
        "summary": "A hint that shows when its trigger is hovered or focused. The wrapper is a <code>group</code>; the hint uses <code>group-hover:</code> and <code>group-focus-within:</code>. No script.",
        "html": `<span class="group relative inline-block">
  <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-neutral-a2 fg-neutral-12 cursor-pointer" aria-label="Copy link" aria-describedby="doc-tip"><i class="icon ph ph-link size-8 p-1.5 -m-px"></i></button>
  <span id="doc-tip" role="tooltip" class="absolute top-full start-0 z-20 mt-1 px-3 py-1 rounded-xs bg-neutral-12 fg-neutral-1 text-sm whitespace-nowrap opacity-0 invisible group-hover:opacity-100 group-hover:visible group-focus-within:opacity-100 group-focus-within:visible transition-opacity">Copy link</span>
</span>`,
        "examples": [
            {"id": "placement", "label": "Placement",
             "summary": "Above, below, start and end. The wrapper is a flex box that centres its children, and the tip is absolute on one axis only (<code>bottom-full</code>, <code>top-full</code>, <code>end-full</code>, <code>start-full</code>), so on the other axis it keeps its centred static position: centred on its trigger without a script.",
             "html": `<div class="flex flex-wrap items-center justify-center gap-24 py-12">
  <span class="group relative inline-flex items-center justify-center">
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-neutral-a2 fg-neutral-12 cursor-pointer" aria-label="Above" aria-describedby="doc-tip-top"><i class="icon ph ph-arrow-up size-8 p-1.5 -m-px"></i></button>
    <span id="doc-tip-top" role="tooltip" class="absolute bottom-full mb-1 z-20 px-3 py-1 rounded-xs bg-neutral-12 fg-neutral-1 text-sm whitespace-nowrap opacity-0 invisible group-hover:opacity-100 group-hover:visible group-focus-within:opacity-100 group-focus-within:visible transition-opacity">Above</span>
  </span>
  <span class="group relative inline-flex items-center justify-center">
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-neutral-a2 fg-neutral-12 cursor-pointer" aria-label="Below" aria-describedby="doc-tip-bottom"><i class="icon ph ph-arrow-down size-8 p-1.5 -m-px"></i></button>
    <span id="doc-tip-bottom" role="tooltip" class="absolute top-full mt-1 z-20 px-3 py-1 rounded-xs bg-neutral-12 fg-neutral-1 text-sm whitespace-nowrap opacity-0 invisible group-hover:opacity-100 group-hover:visible group-focus-within:opacity-100 group-focus-within:visible transition-opacity">Below</span>
  </span>
  <span class="group relative inline-flex items-center justify-center">
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-neutral-a2 fg-neutral-12 cursor-pointer" aria-label="Start" aria-describedby="doc-tip-start"><i class="icon ph ph-arrow-left size-8 p-1.5 -m-px"></i></button>
    <span id="doc-tip-start" role="tooltip" class="absolute end-full me-1 z-20 px-3 py-1 rounded-xs bg-neutral-12 fg-neutral-1 text-sm whitespace-nowrap opacity-0 invisible group-hover:opacity-100 group-hover:visible group-focus-within:opacity-100 group-focus-within:visible transition-opacity">Start</span>
  </span>
  <span class="group relative inline-flex items-center justify-center">
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-neutral-a2 fg-neutral-12 cursor-pointer" aria-label="End" aria-describedby="doc-tip-end"><i class="icon ph ph-arrow-right size-8 p-1.5 -m-px"></i></button>
    <span id="doc-tip-end" role="tooltip" class="absolute start-full ms-1 z-20 px-3 py-1 rounded-xs bg-neutral-12 fg-neutral-1 text-sm whitespace-nowrap opacity-0 invisible group-hover:opacity-100 group-hover:visible group-focus-within:opacity-100 group-focus-within:visible transition-opacity">End</span>
  </span>
</div>`},
        ],
        "use": ["A short label for an icon-only button, also given as its <code>aria-label</code>.", "<code>group-focus-within:</code> as well as <code>group-hover:</code>, so keyboard users see it."],
        "avoid": ["Anything people need to read to finish a task; put it on the page."],
    },
    {
        "slug": "combobox", "since": "0.8.0", "name": "Combobox", "icon": "ph-magnifying-glass", "group": "Forms",
        "summary": "A text field with suggestions, using the native <code>list</code> attribute and a <code>&lt;datalist&gt;</code>.",
        "html": `<div class="flex flex-col gap-2 max-w-form">
  <label for="doc-country" class="text-sm font-semibold">Country</label>
  <input id="doc-country" list="doc-countries" class="h-8 px-4 rounded-sm border border-transparent hover:border-neutral-7 invalid:border-danger-7 bg-neutral-a2 text-base w-full" placeholder="Start typing">
  <datalist id="doc-countries">
    <option value="Finland"></option><option value="France"></option><option value="Germany"></option><option value="Japan"></option>
  </datalist>
</div>`,
        "use": ["Long lists where typing is faster than scrolling, and free text is allowed."],
        "avoid": ["A fixed set of five or fewer; use radios or a segmented control."],
    },
    {
        "slug": "sortable-table", "since": "0.8.0", "name": "Sortable table", "icon": "ph-sort-ascending", "group": "Data display",
        "summary": "Column headers hold buttons; <code>aria-sort</code> on the header says which column sorts the rows and in which order.",
        "html": `<div class="rounded-md bg-neutral-0 border border-transparent overflow-x-auto">
  <table class="w-full">
    <thead>
      <tr>
        <th aria-sort="ascending" class="text-start py-2 ps-5 pe-4 border-b border-neutral-2"><button class="inline-flex items-center align-middle gap-0.5 min-h-0 p-0 border-0 bg-transparent fg-neutral-8 hover:fg-neutral-12 text-sm font-medium cursor-pointer"><span>Name</span><i class="icon ph-bold ph-caret-up p-0.5"></i></button></th>
        <th aria-sort="none" class="text-end py-2 ps-4 pe-5 border-b border-neutral-2"><button class="inline-flex items-center align-middle gap-0.5 min-h-0 p-0 border-0 bg-transparent fg-neutral-8 hover:fg-neutral-12 text-sm font-medium cursor-pointer"><i class="icon ph-bold ph-caret-up-down p-0.5"></i><span>Seats</span></button></th>
      </tr>
    </thead>
    <tbody>
      <tr class="transition state"><td class="py-2 ps-5 pe-4 border-b border-neutral-2">Contoso</td><td class="py-2 ps-4 pe-5 text-end font-mono tabular-nums border-b border-neutral-2 whitespace-nowrap">48</td></tr>
      <tr class="transition state"><td class="py-2 ps-5 pe-4 border-b border-neutral-2">Fabrikam</td><td class="py-2 ps-4 pe-5 text-end font-mono tabular-nums border-b border-neutral-2 whitespace-nowrap">12</td></tr>
      <tr class="transition state"><td class="py-2 ps-5 pe-4">Northwind</td><td class="py-2 ps-4 pe-5 text-end font-mono tabular-nums whitespace-nowrap">7</td></tr>
    </tbody>
  </table>
</div>`,
        "use": ["Show the sort direction with an icon and in <code>aria-sort</code>.", "Sorting itself is a script's job; the classes only show the state."],
        "avoid": ["Sorting columns nobody compares."],
    },
    {
        "slug": "date-range", "since": "0.8.0", "name": "Date range", "icon": "ph-calendar-blank", "group": "Forms",
        "summary": "Two native date fields grouped as one, with their own labels.",
        "html": `<fieldset class="flex flex-col gap-2 border-0 p-0">
  <legend class="text-sm font-semibold pb-4">Stay</legend>
  <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
    <div class="flex flex-col gap-2"><label for="doc-from" class="text-sm font-normal fg-neutral-11">Check in</label><input id="doc-from" type="date" class="h-8 px-4 rounded-sm border border-transparent hover:border-neutral-7 invalid:border-danger-7 bg-neutral-a2 text-base w-full" value="2027-03-01"></div>
    <div class="flex flex-col gap-2"><label for="doc-to" class="text-sm font-normal fg-neutral-11">Check out</label><input id="doc-to" type="date" class="h-8 px-4 rounded-sm border border-transparent hover:border-neutral-7 invalid:border-danger-7 bg-neutral-a2 text-base w-full" value="2027-03-05"></div>
  </div>
</fieldset>`,
        "use": ["Native date inputs: they bring the platform's picker and keyboard support."],
        "avoid": ["A single text field for both dates."],
    },
    {
        "slug": "media-card", "since": "0.8.0", "name": "Media card", "icon": "ph-image", "group": "Layout",
        "summary": "A card led by a 16:9 media area, then a title, a line of detail and its author.",
        "html": `<div class="@container">
<article class="flex flex-col @md:flex-row rounded-md bg-neutral-0 border border-transparent overflow-hidden">
  <div class="aspect-video @md:basis-1/3 shrink-0 flex items-center justify-center bg-accent-2-a4 fg-accent-2-11"><i class="icon ph-light ph-mountains size-6"></i></div>
  <div class="flex flex-col gap-2 p-6">
    <span class="text-xs font-mono uppercase tracking-widest fg-accent-2-11">Case study</span>
    <h3 class="text-lg font-semibold">Rebuilding a design system in a week</h3>
    <div class="flex items-center gap-3 pt-2">
      <span class="inline-flex items-center justify-center size-6 p-0 shrink-0 rounded-full bg-accent-3-9 fg-accent-3-contrast text-xs font-medium leading-none">GH</span>
      <span class="text-sm fg-neutral-11">Grace Hopper · 6 min read</span>
    </div>
  </div>
</article>
</div>`,
        "use": ["<code>aspect-video</code> keeps the media area's shape before the image loads.", "<code>@container</code> on the wrapper lets the card lay itself out by its own width: <code>@md:flex-row</code> puts the media beside the text once the card is 448px wide, wherever it sits."],
        "avoid": ["Text over the image without a scrim."],
    },
    {
        "slug": "textarea", "since": "0.20.0", "name": "Textarea", "icon": "ph-text-align-left", "group": "Forms",
        "summary": "A field for more than one line. It pads like a text field and grows with <code>rows</code>.",
        "html": `<div class="flex flex-col gap-2 max-w-form">
  <label for="doc-bio" class="text-sm font-semibold">Bio</label>
  <textarea id="doc-bio" rows="4" class="px-4 py-3 rounded-sm border border-transparent hover:border-neutral-7 bg-neutral-a2 text-base w-full" aria-describedby="doc-bio-help" placeholder="A few words about you"></textarea>
  <span id="doc-bio-help" class="text-sm fg-neutral-11">Up to 280 characters.</span>
</div>`,
        "use": ["Set <code>rows</code> to the length you expect; the reset lets people resize it vertically.", "Tie the help line to the field with <code>aria-describedby</code>."],
        "avoid": ["A textarea for one line of text; use a text field."],
    },
    {
        "slug": "slider", "since": "0.20.0", "name": "Slider", "icon": "ph-sliders-horizontal", "group": "Forms",
        "summary": "A native range input, themed by the reset: a grey track, with the fill and thumb in charcoal (off-white in dark). Its value prints beside the label in tabular figures.",
        "html": `<div class="flex flex-col gap-4 max-w-form">
  <div class="flex flex-col gap-2">
    <div class="flex justify-between text-sm font-medium"><label for="doc-volume">Volume</label><span class="fg-neutral-11 tabular-nums">60%</span></div>
    <input id="doc-volume" type="range" min="0" max="100" value="60" class="w-full">
  </div>
  <div class="flex flex-col gap-2">
    <label for="doc-radius" class="text-sm font-semibold">Corner radius</label>
    <div class="flex items-center gap-4">
      <span class="text-sm fg-neutral-11 tabular-nums">0</span>
      <input id="doc-radius" type="range" min="0" max="24" value="8" class="grow">
      <span class="text-sm fg-neutral-11 tabular-nums">24</span>
    </div>
  </div>
</div>`,
        "examples": [
            {"id": "upright", "label": "Upright",
             "summary": `Set <code class="whitespace-normal wrap-anywhere">aria-orientation="vertical"</code> and give the slider a height. The lowest value goes at the bottom.`,
             "html": `<div class="flex gap-6">
  <div class="flex flex-col items-center gap-2"><input id="doc-bass" type="range" aria-orientation="vertical" min="0" max="10" value="7" class="h-40"><label for="doc-bass" class="text-sm font-medium">Bass</label></div>
  <div class="flex flex-col items-center gap-2"><input id="doc-treble" type="range" aria-orientation="vertical" min="0" max="10" value="4" class="h-40"><label for="doc-treble" class="text-sm font-medium">Treble</label></div>
</div>`},
        ],
        "use": ["Print the value next to the label so the slider isn't the only way to read it.", "Show the ends of the range when they mean something."],
        "avoid": ["A slider for an exact number; pair it with a number field or use one."],
    },
    {
        "slug": "range-slider", "since": "1.7.0", "name": "Range slider", "icon": "ph-arrows-horizontal", "group": "Forms",
        "summary": `Two native range inputs over one track (<code>range-pair</code>), for the lowest and the highest of a range. The A2UI runtime's <code>controls()</code> stops the handles from crossing and moves the fill.`,
        "html": drawn("range-slider", "price") + "\n" + CONTROLS_SCRIPT,
        "use": ["Print both values, so the handles aren't the only way to read them.", "Name what the range is of; each handle says whether it is the lowest or the highest."],
        "avoid": ["Exact numbers; use two number fields.", "Dates; use a date range."],
    },
    {
        "slug": "number-field", "since": "0.20.0", "name": "Number field", "icon": "ph-plus-minus", "group": "Forms",
        "summary": "A field box with a step button at each end and a bare number input between, so people can type or step.",
        "html": `<div class="flex flex-col gap-2">
  <label for="doc-seats" class="text-sm font-semibold">Seats</label>
  <div class="flex items-center gap-1 h-8 ps-1 pe-1 rounded-sm border border-transparent hover:border-neutral-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-a2 text-base cursor-text transition w-fit">
    <button class="inline-flex items-center justify-center size-6 p-0 shrink-0 rounded-xs state border border-transparent bg-transparent fg-neutral-11 hover:fg-neutral-12 cursor-pointer" aria-label="Fewer seats"><i class="icon ph ph-minus size-6 p-1.5 -m-px"></i></button>
    <input id="doc-seats" type="number" min="1" max="50" value="5" inputmode="numeric" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12 appearance-none text-center tabular-nums">
    <button class="inline-flex items-center justify-center size-6 p-0 shrink-0 rounded-xs state border border-transparent bg-transparent fg-neutral-11 hover:fg-neutral-12 cursor-pointer" aria-label="More seats"><i class="icon ph ph-plus size-6 p-1.5 -m-px"></i></button>
  </div>
</div>`,
        "use": ["Label each step button with what it does (Fewer seats, More seats), not with minus and plus."],
        "avoid": ["Step buttons for a value people mostly type, such as a year."],
    },
    {
        "slug": "file-upload", "since": "0.20.0", "name": "File upload", "icon": "ph-upload-simple", "group": "Forms",
        "summary": "A drop zone that is a label for a hidden file input, so a click opens the picker and the whole area is the target.",
        "html": `<label class="flex flex-col items-center justify-center text-center gap-3 p-8 rounded-md border-2 border-dashed border-neutral-6 hover:border-neutral-8 bg-neutral-1 cursor-pointer max-w-form transition">
  <span class="inline-flex items-center justify-center p-4 shrink-0 rounded-full bg-neutral-3 fg-neutral-11"><i class="icon ph ph-upload-simple size-6"></i></span>
  <span class="text-lg font-semibold">Drop files to upload</span>
  <span class="text-sm fg-neutral-11">or click to choose · PNG or JPG, up to 10 MB</span>
  <input type="file" accept="image/png, image/jpeg" multiple class="sr-only">
</label>`,
        "use": ["Say which files it takes and how large, before anyone tries.", "Keep the input in the label (<code>sr-only</code>), so keyboard and screen reader users get the native picker."],
        "avoid": ["A drop zone with no click fallback."],
    },
    {
        "slug": "tag-input", "since": "0.20.0", "name": "Tag input", "icon": "ph-tag-simple", "group": "Forms",
        "summary": "Chips inside a field box, each with its own remove button, then a bare input for the next one.",
        "html": `<div class="flex flex-col gap-2 max-w-form">
  <label for="doc-topic" class="text-sm font-semibold">Topics</label>
  <div class="flex items-center gap-1 h-8 ps-1 pe-4 rounded-sm border border-transparent hover:border-neutral-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-a2 text-base cursor-text transition">
    <span class="inline-flex items-center h-6 ps-2.5 pe-0 rounded-xs bg-neutral-3 text-sm font-mono font-medium"><span>design</span><button class="inline-flex items-center justify-center size-6 p-0 shrink-0 rounded-xs state border-0 bg-transparent fg-neutral-11 cursor-pointer hover:fg-neutral-12" aria-label="Remove design"><i class="icon ph-bold ph-x p-0.5"></i></button></span>
    <span class="inline-flex items-center h-6 ps-2.5 pe-0 rounded-xs bg-neutral-3 text-sm font-mono font-medium"><span>tokens</span><button class="inline-flex items-center justify-center size-6 p-0 shrink-0 rounded-xs state border-0 bg-transparent fg-neutral-11 cursor-pointer hover:fg-neutral-12" aria-label="Remove tokens"><i class="icon ph-bold ph-x p-0.5"></i></button></span>
    <input id="doc-topic" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12" placeholder="Add a topic">
  </div>
</div>`,
        "use": ["Name each remove button after its chip (Remove design).", "Inside a field box the chips take <code>rounded-xs</code>, the nested corner, as a nested select does."],
        "avoid": ["Chips for a single value; use a select."],
    },
    {
        "slug": "sidebar-nav", "since": "0.20.0", "name": "Sidebar navigation", "icon": "ph-sidebar-simple", "group": "Navigation",
        "summary": `A column of links at the control height, each an icon and a label. <code>aria-current="page"</code> marks where you are, and <code>current:</code> paints it.`,
        "html": `<nav aria-label="Workspace" class="flex flex-col gap-1 w-fit p-inset rounded-md bg-neutral-1 border border-transparent">
  <span class="ps-1.5 pe-4 pt-3 pb-1 text-xs font-mono uppercase tracking-widest fg-neutral-11">Workspace</span>
  <a href="#" aria-current="page" class="flex items-center min-h-8 py-1 ps-0 pe-4 rounded-sm border border-transparent no-underline text-base fg-neutral-12 hover:bg-neutral-4 active:bg-neutral-5 current:bg-neutral-12 current:fg-neutral-1"><i class="icon ph ph-house size-8 p-1.5 -ms-px -my-1.5"></i><span class="grow">Home</span></a>
  <a href="#" aria-current="false" class="flex items-center gap-1 h-8 ps-0 pe-1 rounded-sm border border-transparent no-underline text-base fg-neutral-12 hover:bg-neutral-4 active:bg-neutral-5 current:bg-neutral-12 current:fg-neutral-1"><i class="icon ph ph-tray size-8 p-1.5 -ms-px -me-1"></i><span class="grow">Inbox</span><span class="inline-flex items-center justify-center size-6 p-0 shrink-0 rounded-full bg-accent-1-9 fg-accent-1-contrast text-xs font-medium tabular-nums leading-none">3</span></a>
  <a href="#" aria-current="false" class="flex items-center min-h-8 py-1 ps-0 pe-4 rounded-sm border border-transparent no-underline text-base fg-neutral-12 hover:bg-neutral-4 active:bg-neutral-5 current:bg-neutral-12 current:fg-neutral-1"><i class="icon ph ph-folder-simple size-8 p-1.5 -ms-px -my-1.5"></i><span class="grow">Projects</span></a>
  <a href="#" aria-current="false" class="flex items-center min-h-8 py-1 ps-0 pe-4 rounded-sm border border-transparent no-underline text-base fg-neutral-12 hover:bg-neutral-4 active:bg-neutral-5 current:bg-neutral-12 current:fg-neutral-1"><i class="icon ph ph-gear-six size-8 p-1.5 -ms-px -my-1.5"></i><span class="grow">Settings</span></a>
</nav>`,
        "use": ["In an app shell, <code>w-sidebar</code> gives it the shell's sidebar width.", "A count sits at the end of its row, in a small round marker."],
        "avoid": ["More than about eight links without a heading between groups."],
        "examples": [
            {"id": "groups", "label": "Groups and dividers",
             "summary": "A heading names each group, and an <code>&lt;hr&gt;</code> (<code>border-t border-neutral-2</code>, spaced by the list's own gap) sets a last group apart without one.",
             "html": `<nav aria-label="Workspace, grouped" class="flex flex-col gap-1 w-fit p-inset rounded-md bg-neutral-1 border border-transparent">
  <span class="ps-1.5 pe-4 pt-3 pb-1 text-xs font-mono uppercase tracking-widest fg-neutral-11">Workspace</span>
  <a href="#" aria-current="page" class="flex items-center min-h-8 py-1 ps-0 pe-4 rounded-sm border border-transparent no-underline text-base fg-neutral-12 hover:bg-neutral-4 active:bg-neutral-5 current:bg-neutral-12 current:fg-neutral-1"><i class="icon ph ph-house size-8 p-1.5 -ms-px -my-1.5"></i><span class="grow">Home</span></a>
  <a href="#" aria-current="false" class="flex items-center min-h-8 py-1 ps-0 pe-4 rounded-sm border border-transparent no-underline text-base fg-neutral-12 hover:bg-neutral-4 active:bg-neutral-5 current:bg-neutral-12 current:fg-neutral-1"><i class="icon ph ph-tray size-8 p-1.5 -ms-px -my-1.5"></i><span class="grow">Inbox</span></a>
  <hr class="border-t border-neutral-2">
  <span class="ps-1.5 pe-4 pt-3 pb-1 text-xs font-mono uppercase tracking-widest fg-neutral-11">Library</span>
  <a href="#" aria-current="false" class="flex items-center min-h-8 py-1 ps-0 pe-4 rounded-sm border border-transparent no-underline text-base fg-neutral-12 hover:bg-neutral-4 active:bg-neutral-5 current:bg-neutral-12 current:fg-neutral-1"><i class="icon ph ph-folder-simple size-8 p-1.5 -ms-px -my-1.5"></i><span class="grow">Projects</span></a>
  <a href="#" aria-current="false" class="flex items-center min-h-8 py-1 ps-0 pe-4 rounded-sm border border-transparent no-underline text-base fg-neutral-12 hover:bg-neutral-4 active:bg-neutral-5 current:bg-neutral-12 current:fg-neutral-1"><i class="icon ph ph-file-text size-8 p-1.5 -ms-px -my-1.5"></i><span class="grow">Documents</span></a>
  <hr class="border-t border-neutral-2">
  <a href="#" aria-current="false" class="flex items-center min-h-8 py-1 ps-0 pe-4 rounded-sm border border-transparent no-underline text-base fg-neutral-12 hover:bg-neutral-4 active:bg-neutral-5 current:bg-neutral-12 current:fg-neutral-1"><i class="icon ph ph-gear-six size-8 p-1.5 -ms-px -my-1.5"></i><span class="grow">Settings</span></a>
</nav>`},
            {"id": "nested", "label": "Expanding groups",
             "summary": "A <code>&lt;details&gt;</code> per group: its summary is a row at the control height with a caret that turns when it opens, and its links sit under a start rule, one step in. Open the group that holds the current page.",
             "html": `<nav aria-label="Workspace, nested" class="flex flex-col gap-1 w-fit p-inset rounded-md bg-neutral-1 border border-transparent">
  <a href="#" aria-current="false" class="flex items-center min-h-8 py-1 ps-0 pe-4 rounded-sm border border-transparent no-underline text-base fg-neutral-12 hover:bg-neutral-4 active:bg-neutral-5 current:bg-neutral-12 current:fg-neutral-1"><i class="icon ph ph-house size-8 p-1.5 -ms-px -my-1.5"></i><span class="grow">Home</span></a>
  <details class="group" open>
    <summary class="flex items-center h-8 ps-0 pe-0 rounded-sm state border border-transparent list-none cursor-pointer text-base fg-neutral-12 gap-1"><i class="icon ph ph-folder-simple size-8 p-1.5 -ms-px -me-1"></i><span class="grow">Projects</span><i class="icon ph-bold ph-caret-down fg-neutral-11 transition group-open:rotate-180 size-8 p-2 -me-px -ms-1" aria-hidden="true"></i></summary>
    <div class="flex flex-col gap-1 mt-1 ms-6 ps-1 border-s border-neutral-2">
      <a href="#" aria-current="page" class="flex items-center h-8 px-4 rounded-sm border border-transparent no-underline text-base fg-neutral-12 hover:bg-neutral-4 active:bg-neutral-5 current:bg-neutral-12 current:fg-neutral-1"><span class="grow">Nowind</span></a>
      <a href="#" aria-current="false" class="flex items-center h-8 px-4 rounded-sm border border-transparent no-underline text-base fg-neutral-12 hover:bg-neutral-4 active:bg-neutral-5 current:bg-neutral-12 current:fg-neutral-1"><span class="grow">Massimo</span></a>
      <a href="#" aria-current="false" class="flex items-center h-8 px-4 rounded-sm border border-transparent no-underline text-base fg-neutral-12 hover:bg-neutral-4 active:bg-neutral-5 current:bg-neutral-12 current:fg-neutral-1"><span class="grow">Archive</span></a>
    </div>
  </details>
  <details class="group">
    <summary class="flex items-center h-8 ps-0 pe-0 rounded-sm state border border-transparent list-none cursor-pointer text-base fg-neutral-12 gap-1"><i class="icon ph ph-users size-8 p-1.5 -ms-px -me-1"></i><span class="grow">Team</span><i class="icon ph-bold ph-caret-down fg-neutral-11 transition group-open:rotate-180 size-8 p-2 -me-px -ms-1" aria-hidden="true"></i></summary>
    <div class="flex flex-col gap-1 mt-1 ms-6 ps-1 border-s border-neutral-2">
      <a href="#" aria-current="false" class="flex items-center h-8 px-4 rounded-sm border border-transparent no-underline text-base fg-neutral-12 hover:bg-neutral-4 active:bg-neutral-5 current:bg-neutral-12 current:fg-neutral-1"><span class="grow">Members</span></a>
      <a href="#" aria-current="false" class="flex items-center h-8 px-4 rounded-sm border border-transparent no-underline text-base fg-neutral-12 hover:bg-neutral-4 active:bg-neutral-5 current:bg-neutral-12 current:fg-neutral-1"><span class="grow">Roles</span></a>
    </div>
  </details>
  <a href="#" aria-current="false" class="flex items-center min-h-8 py-1 ps-0 pe-4 rounded-sm border border-transparent no-underline text-base fg-neutral-12 hover:bg-neutral-4 active:bg-neutral-5 current:bg-neutral-12 current:fg-neutral-1"><i class="icon ph ph-gear-six size-8 p-1.5 -ms-px -my-1.5"></i><span class="grow">Settings</span></a>
</nav>`},
            {"id": "rail", "label": "Rail",
             "summary": "Icons only, as <code>size-8</code> squares, for a collapsed sidebar. Each link keeps its name in <code>aria-label</code> and <code>title</code>.",
             "html": `<nav aria-label="Workspace, rail" class="flex flex-col w-fit gap-1 p-inset rounded-md bg-neutral-1 border border-transparent">
  <a href="#" aria-current="page" aria-label="Home" title="Home" class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm border border-transparent no-underline fg-neutral-12 hover:bg-neutral-4 active:bg-neutral-5 current:bg-neutral-12 current:fg-neutral-1"><i class="icon ph ph-house size-8 p-1.5 -m-px"></i></a>
  <a href="#" aria-current="false" aria-label="Inbox" title="Inbox" class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm border border-transparent no-underline fg-neutral-12 hover:bg-neutral-4 active:bg-neutral-5 current:bg-neutral-12 current:fg-neutral-1"><i class="icon ph ph-tray size-8 p-1.5 -m-px"></i></a>
  <a href="#" aria-current="false" aria-label="Projects" title="Projects" class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm border border-transparent no-underline fg-neutral-12 hover:bg-neutral-4 active:bg-neutral-5 current:bg-neutral-12 current:fg-neutral-1"><i class="icon ph ph-folder-simple size-8 p-1.5 -m-px"></i></a>
  <hr class="border-t border-neutral-2">
  <a href="#" aria-current="false" aria-label="Settings" title="Settings" class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm border border-transparent no-underline fg-neutral-12 hover:bg-neutral-4 active:bg-neutral-5 current:bg-neutral-12 current:fg-neutral-1"><i class="icon ph ph-gear-six size-8 p-1.5 -m-px"></i></a>
</nav>`},
        ],
    },
    {
        "slug": "navbar", "since": "0.20.0", "name": "Navbar", "icon": "ph-browser", "group": "Navigation",
        "summary": "The app's top bar: a wordmark, the main links, then actions at the end. When the bar is narrower than <code>@lg</code> (its own width) the links move into a menu behind a button at the start.",
        "html": `<div class="@container">
<header class="flex items-center gap-3 px-3 py-3 bg-neutral-1 border-b border-neutral-2">
  <div class="@lg:hidden">
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent fg-neutral-12 cursor-pointer" popovertarget="doc-nav-menu" aria-label="Menu"><i class="icon ph ph-list size-8 p-1.5 -m-px"></i></button>
    <div id="doc-nav-menu" popover class="anchor-bottom w-fit p-inset rounded-md bg-neutral-1 border border-neutral-3 shadow-lg">
      <nav aria-label="Main" class="flex flex-col">
        <a href="#" aria-current="page" class="flex items-center h-8 px-4 rounded-sm border border-transparent no-underline text-base fg-neutral-12 hover:bg-neutral-4 active:bg-neutral-5 current:bg-neutral-12 current:fg-neutral-1"><span>Projects</span></a>
        <a href="#" aria-current="false" class="flex items-center h-8 px-4 rounded-sm border border-transparent no-underline text-base fg-neutral-12 hover:bg-neutral-4 active:bg-neutral-5 current:bg-neutral-12 current:fg-neutral-1"><span>Reports</span></a>
        <a href="#" aria-current="false" class="flex items-center h-8 px-4 rounded-sm border border-transparent no-underline text-base fg-neutral-12 hover:bg-neutral-4 active:bg-neutral-5 current:bg-neutral-12 current:fg-neutral-1"><span>Team</span></a>
      </nav>
    </div>
  </div>
  <a href="#" class="inline-flex items-center gap-1 px-3 no-underline fg-neutral-12 hover:fg-accent-1-11 text-lg font-semibold"><i class="icon ph-bold ph-wind fg-accent-1-9"></i><span>Acme</span></a>
  <nav aria-label="Main" class="hidden @lg:flex items-center gap-1">
    <a href="#" aria-current="page" class="inline-flex items-center h-8 px-4 rounded-sm border border-transparent no-underline text-base fg-neutral-11 hover:bg-neutral-4 active:bg-neutral-5 hover:fg-neutral-12 current:bg-neutral-12 current:fg-neutral-1"><span>Projects</span></a>
    <a href="#" aria-current="false" class="inline-flex items-center h-8 px-4 rounded-sm border border-transparent no-underline text-base fg-neutral-11 hover:bg-neutral-4 active:bg-neutral-5 hover:fg-neutral-12 current:bg-neutral-12 current:fg-neutral-1"><span>Reports</span></a>
    <a href="#" aria-current="false" class="inline-flex items-center h-8 px-4 rounded-sm border border-transparent no-underline text-base fg-neutral-11 hover:bg-neutral-4 active:bg-neutral-5 hover:fg-neutral-12 current:bg-neutral-12 current:fg-neutral-1"><span>Team</span></a>
  </nav>
  <span class="grow"></span>
  <div class="flex items-center gap-3">
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent fg-neutral-11 cursor-pointer hover:fg-neutral-12" aria-label="Notifications"><i class="icon ph ph-bell size-8 p-1.5 -m-px"></i></button>
    <span class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-full bg-accent-2-9 fg-accent-2-contrast text-sm font-medium leading-none">AL</span>
  </div>
</header>
</div>`,
        "use": ["In an app shell give it <code>h-header</code>, and keep its content on one line: that is the height the rest of the shell assumes.", "The same links twice: <code>hidden @lg:flex</code> in the bar, and in a popover behind an <code>@lg:hidden</code> menu button. The bar is its own <code>@container</code>, so it switches by its own width, in a sidebar layout or a narrow pane as well as on a phone."],
        "avoid": ["More than one primary action in the bar."],
    },
    {
        "slug": "steps", "since": "0.20.0", "name": "Steps", "icon": "ph-list-numbers", "group": "Navigation",
        "summary": `A numbered row of the steps in a task: done steps show a check, the current one carries <code>aria-current="step"</code>, and a rule joins each to the next.`,
        "html": `<ol class="flex flex-col sm:flex-row sm:items-center gap-3 list-none p-0 max-w-form">
  <li class="flex items-center gap-3 grow"><span class="inline-flex items-center justify-center size-6 p-0 shrink-0 rounded-full bg-neutral-12 fg-neutral-1"><i class="icon ph-bold ph-check p-0.5"></i></span><span class="text-base fg-neutral-12">Account</span><span class="hidden sm:block grow border-t border-accent-1-7" aria-hidden="true"></span></li>
  <li class="flex items-center gap-3 grow" aria-current="step"><span class="inline-flex items-center justify-center size-6 p-0 shrink-0 rounded-full border border-accent-1-8 fg-accent-1-11 text-xs font-medium tabular-nums leading-none">2</span><span class="text-base fg-neutral-12">Team</span><span class="hidden sm:block grow border-t border-neutral-2" aria-hidden="true"></span></li>
  <li class="flex items-center gap-3"><span class="inline-flex items-center justify-center size-6 p-0 shrink-0 rounded-full border border-neutral-6 fg-neutral-11 text-xs font-medium tabular-nums leading-none">3</span><span class="text-base fg-neutral-12">Billing</span></li>
</ol>`,
        "use": ["Three to five steps; name each by what it collects."],
        "avoid": ["Steps for a single form people fill in one go."],
    },
    {
        "slug": "drawer", "since": "0.20.0", "name": "Drawer", "icon": "ph-sidebar", "group": "Overlays",
        "summary": "A modal <code>&lt;dialog&gt;</code> that sits against the end edge, opened with <code>command</code>. For filters and settings that work on the page behind it.",
        "html": `<button class="inline-flex items-center justify-center h-8 ps-0 pe-4 rounded-sm state border border-transparent bg-neutral-a2 fg-neutral-12 text-base font-medium cursor-pointer" commandfor="doc-drawer" command="show-modal"><i class="icon ph ph-funnel size-8 p-1.5 -ms-px"></i><span>Filters</span></button>
<dialog id="doc-drawer" class="ms-auto me-3 my-3 p-8 rounded-lg bg-neutral-1 border-0 shadow-xl max-w-form w-auto" aria-labelledby="doc-drawer-title">
  <div class="flex flex-col gap-6">
    <div class="flex items-center justify-between gap-4">
      <h3 id="doc-drawer-title" class="text-lg font-semibold">Filters</h3>
      <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent fg-neutral-11 cursor-pointer hover:fg-neutral-12" commandfor="doc-drawer" command="close" aria-label="Close filters"><i class="icon ph ph-x size-8 p-1.5 -m-px"></i></button>
    </div>
    <div class="flex flex-col gap-4">
      <label class="flex items-center gap-3 text-base"><input type="checkbox" checked><span>Assigned to me</span></label>
      <label class="flex items-center gap-3 text-base"><input type="checkbox"><span>Has attachments</span></label>
      <div class="flex justify-end gap-3">
        <button class="inline-flex items-center justify-center h-8 px-4 rounded-sm state border border-transparent bg-neutral-a2 fg-neutral-12 text-base font-medium cursor-pointer" commandfor="doc-drawer" command="close"><span>Reset</span></button>
        <button class="inline-flex items-center justify-center h-8 px-4 rounded-sm state border border-transparent bg-neutral-12 fg-neutral-1 text-base font-medium cursor-pointer" commandfor="doc-drawer" command="close"><span>Apply</span></button>
      </div>
    </div>
  </div>
</dialog>`,
        "examples": [
            {"id": "start", "label": "From the start edge",
             "summary": "<code>me-auto ms-3</code> instead of <code>ms-auto me-3</code>: navigation and outlines open from the side they belong to.",
             "html": `<button class="inline-flex items-center justify-center h-8 ps-0 pe-4 rounded-sm state border border-transparent bg-neutral-a2 fg-neutral-12 text-base font-medium cursor-pointer" commandfor="doc-drawer-start" command="show-modal"><i class="icon ph ph-list size-8 p-1.5 -ms-px"></i><span>Navigation</span></button>
<dialog id="doc-drawer-start" class="me-auto ms-3 my-3 p-8 rounded-lg bg-neutral-1 border-0 shadow-xl max-w-form w-auto" aria-labelledby="doc-drawer-start-title">
  <div class="flex flex-col gap-6">
    <div class="flex items-center justify-between gap-4">
      <h3 id="doc-drawer-start-title" class="text-lg font-semibold">Navigation</h3>
      <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent fg-neutral-11 cursor-pointer hover:fg-neutral-12" commandfor="doc-drawer-start" command="close" aria-label="Close"><i class="icon ph ph-x size-8 p-1.5 -m-px"></i></button>
    </div>
    <p class="text-base fg-neutral-11">The same drawer, placed by its margins.</p>
    <div class="flex justify-end gap-3">
      <button class="inline-flex items-center justify-center h-8 px-4 rounded-sm state border border-transparent bg-neutral-12 fg-neutral-1 text-base font-medium cursor-pointer" commandfor="doc-drawer-start" command="close"><span>Done</span></button>
    </div>
  </div>
</dialog>`},
            {"id": "sheet", "label": "Bottom sheet",
             "summary": "<code>mt-auto mb-3 mx-auto</code> sets it on the bottom edge, centred: the phone's sheet, for a few choices close to the thumb.",
             "html": `<button class="inline-flex items-center justify-center h-8 ps-0 pe-4 rounded-sm state border border-transparent bg-neutral-a2 fg-neutral-12 text-base font-medium cursor-pointer" commandfor="doc-drawer-sheet" command="show-modal"><i class="icon ph ph-share-network size-8 p-1.5 -ms-px"></i><span>Share</span></button>
<dialog id="doc-drawer-sheet" class="mt-auto mb-3 mx-auto p-8 rounded-lg bg-neutral-1 border-0 shadow-xl max-w-form w-full" aria-labelledby="doc-drawer-sheet-title">
  <div class="flex flex-col gap-6">
    <div class="flex items-center justify-between gap-4">
      <h3 id="doc-drawer-sheet-title" class="text-lg font-semibold">Share</h3>
      <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent fg-neutral-11 cursor-pointer hover:fg-neutral-12" commandfor="doc-drawer-sheet" command="close" aria-label="Close"><i class="icon ph ph-x size-8 p-1.5 -m-px"></i></button>
    </div>
    <p class="text-base fg-neutral-11">The same drawer, placed by its margins.</p>
    <div class="flex justify-end gap-3">
      <button class="inline-flex items-center justify-center h-8 px-4 rounded-sm state border border-transparent bg-neutral-12 fg-neutral-1 text-base font-medium cursor-pointer" commandfor="doc-drawer-sheet" command="close"><span>Done</span></button>
    </div>
  </div>
</dialog>`},
            {"id": "full", "label": "Full height",
             "summary": "<code>h-dvh max-h-dvh my-0 me-0</code> runs it the height of the window against the end edge, and <code>justify-between</code> keeps its actions at the foot: for long settings.",
             "html": `<button class="inline-flex items-center justify-center h-8 ps-0 pe-4 rounded-sm state border border-transparent bg-neutral-a2 fg-neutral-12 text-base font-medium cursor-pointer" commandfor="doc-drawer-full" command="show-modal"><i class="icon ph ph-gear-six size-8 p-1.5 -ms-px"></i><span>Settings</span></button>
<dialog id="doc-drawer-full" class="ms-auto me-0 my-0 h-dvh max-h-dvh p-8 rounded-lg bg-neutral-1 border-0 shadow-xl max-w-form w-full" aria-labelledby="doc-drawer-full-title">
  <div class="flex flex-col gap-6 h-full justify-between">
    <div class="flex items-center justify-between gap-4">
      <h3 id="doc-drawer-full-title" class="text-lg font-semibold">Settings</h3>
      <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent fg-neutral-11 cursor-pointer hover:fg-neutral-12" commandfor="doc-drawer-full" command="close" aria-label="Close"><i class="icon ph ph-x size-8 p-1.5 -m-px"></i></button>
    </div>
    <p class="text-base fg-neutral-11">The same drawer, placed by its margins.</p>
    <div class="flex justify-end gap-3">
      <button class="inline-flex items-center justify-center h-8 px-4 rounded-sm state border border-transparent bg-neutral-12 fg-neutral-1 text-base font-medium cursor-pointer" commandfor="doc-drawer-full" command="close"><span>Done</span></button>
    </div>
  </div>
</dialog>`},
        ],
        "use": ["<code>ms-auto</code> pushes it to the end edge; <code>my-3 me-3</code> keep it off the window's edges."],
        "avoid": ["A drawer for a short confirmation; use a dialog."],
    },
    {
        "slug": "carousel", "since": "0.21.0", "name": "Carousel", "icon": "ph-slideshow", "group": "Data display",
        "summary": "Slides in a row that snap into place as you swipe or scroll, the neighbours peeking in at each side, with previous and next keys over the peeking edges and a dot per slide, all in CSS: <code>snap-x snap-mandatory</code> on the scroller, <code>snap-center basis-3/4</code> on each slide, <code>scroll-buttons</code> and <code>scroll-markers</code> for the keys and dots.",
        "html": `<div class="relative">
  <ul class="scroll-buttons scroll-markers flex gap-4 overflow-x-auto snap-x snap-mandatory scroll-smooth scrollbar-none list-none p-0" aria-label="What's in Nowind">
    <li class="snap-center shrink-0 basis-3/4 flex flex-col justify-end gap-2 min-h-0 p-12 rounded-md bg-accent-1-3">
      <i class="icon ph ph-palette fg-accent-1-11 size-6"></i>
      <span class="text-lg font-semibold">Colour in light-dark()</span>
      <p class="text-base fg-neutral-11">Every role switches with the mode, with no dark: variant to keep in step.</p>
    </li>
    <li class="snap-center shrink-0 basis-3/4 flex flex-col justify-end gap-2 min-h-0 p-12 rounded-md bg-accent-2-3">
      <i class="icon ph ph-ruler fg-accent-2-11 size-6"></i>
      <span class="text-lg font-semibold">Geometry from one size</span>
      <p class="text-base fg-neutral-11">Controls, radii and gaps grow with the type, from a phone to a wide screen.</p>
    </li>
    <li class="snap-center shrink-0 basis-3/4 flex flex-col justify-end gap-2 min-h-0 p-12 rounded-md bg-accent-3-3">
      <i class="icon ph ph-squares-four fg-accent-3-11 size-6"></i>
      <span class="text-lg font-semibold">Components as contracts</span>
      <p class="text-base fg-neutral-11">Each component is data an agent can draw, checked against its recipe.</p>
    </li>
  </ul>
</div>`,
        "use": ["A few things of the same kind that take turns in one place: highlights, a product's photos, onboarding steps.", "Give the list an <code>aria-label</code>; the keys are named Previous and Next, and each dot takes you to its slide.", "The keys and dots are CSS pseudo-elements (<code>::scroll-button</code>, <code>::scroll-marker</code>), in Chromium for now; elsewhere the slides still swipe and snap."],
        "avoid": ["Anything people must not miss: most never see past the first slide.", "Turning slides on a timer."],
    },
    {
        "slug": "list", "since": "0.21.0", "name": "List", "icon": "ph-list-bullets", "group": "Data display",
        "summary": "A column (or row) of items, each in its own <code>&lt;li&gt;</code>, with an optional rule between them.",
        "html": `<ul role="list" class="flex flex-col list-none p-0 max-w-form">
  <li class="py-3 border-b border-neutral-2"><span class="text-base">Contoso</span></li>
  <li class="py-3 border-b border-neutral-2"><span class="text-base">Fabrikam</span></li>
  <li class="py-3"><span class="text-base">Northwind</span></li>
</ul>`,
        "use": ["Items of one kind, read in order: people, files, results."],
        "avoid": ["A list for data people compare across columns; use a table."],
    },
    {
        "slug": "divider", "since": "0.21.0", "name": "Divider", "icon": "ph-minus", "group": "Data display",
        "summary": "A one-border rule between groups: across, or upright between items in a row.",
        "html": `<div class="flex flex-col gap-4 max-w-form">
  <p class="text-base">Account</p>
  <hr class="border-t border-neutral-5">
  <div class="flex items-center gap-4"><span class="text-base">Edit</span><span class="self-stretch border-s border-neutral-5" role="separator" aria-orientation="vertical"></span><span class="text-base">Share</span></div>
</div>`,
        "use": ["Between groups whose spacing alone doesn't separate them."],
        "avoid": ["A divider under every row of a list that already has room between items."],
    },
    {
        "slug": "image", "since": "0.21.0", "name": "Image", "icon": "ph-image", "group": "Media",
        "summary": "A picture with alt text, fitted to its box (<code>object-cover</code> fills and crops, <code>object-contain</code> fits whole), at a feature size or as an avatar.",
        "html": `<div class="flex flex-wrap items-end gap-6">
  <img src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 160 90'%3E%3Crect width='160' height='90' fill='%233b82f6'/%3E%3Cpath d='M0 70 50 35l30 25 25-15 55 45H0z' fill='%231e3a8a'/%3E%3Ccircle cx='120' cy='22' r='9' fill='%23fde68a'/%3E%3C/svg%3E" alt="A blue landscape with hills and a sun" class="block w-full max-w-form aspect-video object-cover rounded-md">
  <img src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 160 90'%3E%3Crect width='160' height='90' fill='%233b82f6'/%3E%3Cpath d='M0 70 50 35l30 25 25-15 55 45H0z' fill='%231e3a8a'/%3E%3Ccircle cx='120' cy='22' r='9' fill='%23fde68a'/%3E%3C/svg%3E" alt="Ada Lovelace" class="block size-8 p-0 shrink-0 object-cover rounded-full">
</div>`,
        "use": [`Write alt text that says what the picture shows, or alt="" when it only decorates.`],
        "avoid": ["Text set in an image; it can't be read, searched or translated."],
    },
    {
        "slug": "icon", "since": "0.21.0", "name": "Icon", "icon": "ph-shapes", "group": "Data display",
        "summary": "A Phosphor glyph in Nowind's icon box, at the small, base or large size, taking the colour of its text.",
        "html": `<div class="flex items-center gap-6 fg-neutral-12">
  <i class="icon ph ph-house p-0.5" aria-hidden="true"></i>
  <i class="icon ph ph-house" aria-hidden="true"></i>
  <i class="icon ph ph-house size-6" aria-hidden="true"></i>
  <span class="inline-flex items-center gap-1 text-base"><i class="icon ph ph-envelope-simple" aria-hidden="true"></i><span>Inbox</span></span>
</div>`,
        "use": ["A step above the text beside it: <code>icon p-0.5</code> with text-sm, <code>icon</code> with text-base, <code>icon size-6</code> with a title. In a control the cell is the control&#39;s height (<code>size-8</code>) and a padding step picks the glyph: <code>p-1.5</code>, or <code>p-1</code> large and <code>p-2</code> small.", "Hide it from screen readers (aria-hidden) when a word says the same."],
        "avoid": ["An icon alone for an action nobody would guess; add a label."],
    },
    {
        "slug": "video", "since": "0.21.0", "name": "Video", "icon": "ph-film-strip", "group": "Media",
        "summary": "A video with the browser's controls, a poster frame and a 16:9 box, so the layout doesn't jump when it loads.",
        "html": `<video controls preload="none" poster="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 160 90'%3E%3Crect width='160' height='90' fill='%233b82f6'/%3E%3Cpath d='M0 70 50 35l30 25 25-15 55 45H0z' fill='%231e3a8a'/%3E%3Ccircle cx='120' cy='22' r='9' fill='%23fde68a'/%3E%3C/svg%3E" class="block w-full max-w-form aspect-video rounded-md bg-neutral-12" aria-label="Product tour"></video>`,
        "use": ["Give it captions (a track) and a poster.", "Let people start it: no autoplay with sound."],
        "avoid": ["A video for something a few lines of text say faster."],
    },
    {
        "slug": "audio-player", "since": "0.21.0", "name": "Audio player", "icon": "ph-speaker-high", "group": "Media",
        "summary": "Audio with the browser's controls, as wide as its column, with a name for assistive technology.",
        "html": `<figure class="flex flex-col gap-2 max-w-form">
  <figcaption><span class="text-sm fg-neutral-11">Episode 12 · Fluid type</span></figcaption>
  <audio controls preload="none" class="block w-full" aria-label="Episode 12, Fluid type"></audio>
</figure>`,
        "use": ["Name what it is in a caption, and link a transcript."],
        "avoid": ["Playing sound on load."],
    },
    {
        "slug": "choice-group", "since": "0.21.0", "name": "Choice group", "icon": "ph-list-checks", "group": "Forms",
        "summary": "A labelled set of options: radios when one is chosen, checkboxes when several are, chips for a compact row, or rows joined in one frame when each option needs a line and a figure (a plan and its price). One <code>&lt;fieldset&gt;</code> and its <code>&lt;legend&gt;</code> name them all.",
        "html": `<div class="flex flex-col gap-4 max-w-form">
  <fieldset class="flex flex-col gap-2 border-0 p-0">
    <legend class="text-sm font-semibold pb-2">Plan</legend>
    <label class="inline-flex items-center gap-3 text-base cursor-pointer"><input type="radio" name="doc-plan2" value="Team" checked><span>Team</span></label>
    <label class="inline-flex items-center gap-3 text-base cursor-pointer"><input type="radio" name="doc-plan2" value="Business"><span>Business</span></label>
  </fieldset>
  <fieldset class="flex flex-col gap-2 border-0 p-0">
    <legend class="text-sm font-semibold pb-2">Billing</legend>
    <div class="flex flex-col gap-px rounded-sm border border-neutral-5 bg-neutral-5 overflow-hidden">
      <label class="flex items-center gap-4 p-4 bg-neutral-1 hover:bg-neutral-a3 active:bg-neutral-a4 has-checked:bg-neutral-5 cursor-pointer"><input type="radio" name="doc-plan3" value="Monthly" checked><span class="flex flex-col grow min-w-0"><span class="flex items-baseline gap-4"><span class="grow min-w-0 text-lg font-medium">Monthly</span><span class="text-lg font-mono tabular-nums fg-neutral-11 text-end">€12/mo</span></span><span class="text-sm fg-neutral-11">Cancel any time</span></span></label>
      <label class="flex items-center gap-4 p-4 bg-neutral-1 hover:bg-neutral-a3 active:bg-neutral-a4 has-checked:bg-neutral-5 cursor-pointer"><input type="radio" name="doc-plan3" value="Yearly"><span class="flex flex-col grow min-w-0"><span class="flex items-baseline gap-4"><span class="grow min-w-0 text-lg font-medium">Yearly</span><span class="text-lg font-mono tabular-nums fg-neutral-11 text-end">€120/yr</span></span><span class="text-sm fg-neutral-11">Saves €24</span></span></label>
    </div>
  </fieldset>
  <fieldset class="flex flex-col gap-2 border-0 p-0">
    <legend class="text-sm font-semibold pb-2">Topics</legend>
    <div class="flex flex-wrap gap-2">
      <label class="inline-flex items-center w-fit h-6 px-2.5 rounded-full border border-neutral-6 has-checked:border-neutral-8 bg-transparent has-checked:bg-neutral-12 fg-neutral-12 has-checked:fg-neutral-1 text-sm font-mono font-medium cursor-pointer transition hover:bg-neutral-4 active:bg-neutral-5"><input type="checkbox" class="sr-only" value="Design" checked><span>Design</span></label>
      <label class="inline-flex items-center w-fit h-6 px-2.5 rounded-full border border-neutral-6 has-checked:border-neutral-8 bg-transparent has-checked:bg-neutral-12 fg-neutral-12 has-checked:fg-neutral-1 text-sm font-mono font-medium cursor-pointer transition hover:bg-neutral-4 active:bg-neutral-5"><input type="checkbox" class="sr-only" value="Tokens"><span>Tokens</span></label>
      <label class="inline-flex items-center w-fit h-6 px-2.5 rounded-full border border-neutral-6 has-checked:border-neutral-8 bg-transparent has-checked:bg-neutral-12 fg-neutral-12 has-checked:fg-neutral-1 text-sm font-mono font-medium cursor-pointer transition hover:bg-neutral-4 active:bg-neutral-5"><input type="checkbox" class="sr-only" value="Motion"><span>Motion</span></label>
    </div>
  </fieldset>
</div>`,
        "use": ["Radios for up to about five choices of one; a select for more."],
        "avoid": ["Chips for choices people need to read in full."],
    },
    {
        "slug": "date-time-field", "since": "0.21.0", "name": "Date and time field", "icon": "ph-calendar-blank", "group": "Forms",
        "summary": "A labelled date, time or date-and-time input at the control height, using the browser's own picker.",
        "html": `<div class="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-form">
  <div class="flex flex-col gap-2"><label for="doc-when" class="text-sm font-semibold">Date</label><input id="doc-when" type="date" value="2027-03-01" class="h-8 px-4 rounded-sm border border-transparent hover:border-neutral-7 invalid:border-danger-7 bg-neutral-a2 text-base w-full"></div>
  <div class="flex flex-col gap-2"><label for="doc-at" class="text-sm font-semibold">Time</label><input id="doc-at" type="time" value="09:30" class="h-8 px-4 rounded-sm border border-transparent hover:border-neutral-7 invalid:border-danger-7 bg-neutral-a2 text-base w-full"></div>
</div>`,
        "use": ["Set min and max when only some dates make sense."],
        "avoid": ["Three selects for day, month and year."],
    },
    {
        "slug": "description-list", "since": "0.20.0", "name": "Description list", "icon": "ph-list-dashes", "group": "Data display",
        "summary": "Terms and their values in a <code>&lt;dl&gt;</code>: one column on a phone, the term beside its value from <code>sm</code> up.",
        "html": `<dl class="grid grid-cols-1 sm:grid-cols-3 gap-x-6 gap-y-3 max-w-form">
  <dt class="text-sm font-medium fg-neutral-11">Plan</dt>
  <dd class="sm:col-span-2">Team, billed yearly</dd>
  <dt class="text-sm font-medium fg-neutral-11">Seats</dt>
  <dd class="sm:col-span-2 tabular-nums">7 of 10</dd>
  <dt class="text-sm font-medium fg-neutral-11">Renews</dt>
  <dd class="sm:col-span-2">2 March 2027</dd>
</dl>`,
        "use": ["Read-only facts about one thing: an account, an order, a file."],
        "avoid": ["A description list for data people compare across rows; use a table."],
    },
    {
        "slug": "stat", "since": "0.20.0", "name": "Stat", "icon": "ph-chart-line-up", "group": "Data display",
        "summary": "One figure in a card: what it counts, the value in tabular figures, and how it moved.",
        "html": `<div class="p-6 rounded-md bg-neutral-0 border border-transparent max-w-form space-y-1">
  <span class="block text-sm fg-neutral-11">Monthly revenue</span>
  <span class="block text-3xl font-display font-extrabold tracking-tight tabular-nums">$48,210</span>
  <div class="flex flex-wrap items-baseline gap-x-1.5">
    <span class="inline-flex items-baseline text-sm fg-success-11"><i class="icon -ms-1 ph-bold ph-trend-up p-0.5"></i><span>12%</span></span>
    <span class="text-sm fg-neutral-11 text-pretty">vs. last month</span>
  </div>
</div>`,
        "use": ["Say what the change compares against.", "Put the direction in an icon as well as the colour."],
        "avoid": ["More than four stats in a row; people stop reading them."],
    },
    {
        "slug": "chart", "since": "0.24.0", "name": "Chart", "icon": "ph-chart-bar", "group": "Data display",
        "summary": "One series in HTML and CSS: columns, a line, an area or low-to-high ranges, each mark placed by a custom property so the chart fills its container.",
        "html": `<div class="grid grid-cols-1 gap-8">
  ${drawn("chart", "revenue")}
  ${drawn("chart", "histogram")}
  ${drawn("chart", "stacked")}
  ${drawn("chart", "members")}
  ${drawn("chart", "price")}
  ${drawn("chart", "forecast")}
  <div class="grid grid-cols-1 lg:grid-cols-3 gap-8">
    ${drawn("chart", "snapshot-revenue")}
    ${drawn("chart", "snapshot-histogram")}
    ${drawn("chart", "snapshot-stacked")}
    ${drawn("chart", "snapshot-members")}
    ${drawn("chart", "snapshot")}
  </div>
</div>`,
        "use": ["Title it in a word or two; put the period and the unit in the description, which narrow cards drop.", "Fit the scale to the data for a price or a temperature; start columns at zero.", `Give it fit="fill" and size="snapshot" in a widget: the marks alone, at the height the widget gives them.`, "Write a summary: what the chart says, in a sentence.", "Name the series on a large chart; its legend sits beside the title. A small chart leaves it out."],
        "avoid": ["A chart for one or two values; a stat says it better.", "Colour as the only difference between a rise and a fall: say it in the caption or the value too."],
    },
    {
        "slug": "timeline", "since": "0.20.0", "name": "Timeline", "icon": "ph-git-commit", "group": "Data display",
        "summary": "Events in order down a rule: a small round marker for each, its title and when it happened.",
        "html": `<ol class="flex flex-col list-none p-0 max-w-form">
  <li class="flex gap-4">
    <div class="flex flex-col items-center"><span class="inline-flex items-center justify-center size-6 p-0 shrink-0 rounded-full bg-success-3 fg-success-11"><i class="icon ph-bold ph-check p-0.5"></i></span><span class="grow border-s border-neutral-2" aria-hidden="true"></span></div>
    <div class="flex flex-col gap-1 pb-6"><span class="text-base fg-neutral-12">Deployed to production</span><span class="text-sm fg-neutral-11">Today, 14:02</span></div>
  </li>
  <li class="flex gap-4">
    <div class="flex flex-col items-center"><span class="inline-flex items-center justify-center size-6 p-0 shrink-0 rounded-full bg-neutral-3 fg-neutral-11"><i class="icon ph-bold ph-git-pull-request p-0.5"></i></span><span class="grow border-s border-neutral-2" aria-hidden="true"></span></div>
    <div class="flex flex-col gap-1 pb-6"><span class="text-base fg-neutral-12">Pull request merged</span><span class="text-sm fg-neutral-11">Today, 13:48</span></div>
  </li>
  <li class="flex gap-4">
    <div class="flex flex-col items-center"><span class="inline-flex items-center justify-center size-6 p-0 shrink-0 rounded-full bg-neutral-3 fg-neutral-11"><i class="icon ph-bold ph-chat-circle p-0.5"></i></span></div>
    <div class="flex flex-col gap-1"><span class="text-base fg-neutral-12">Review requested</span><span class="text-sm fg-neutral-11">Yesterday, 17:20</span></div>
  </li>
</ol>`,
        "use": ["Newest first, unless the order of steps matters more than recency."],
        "avoid": ["A timeline for events people need to filter or sort; use a table."],
    },
    {
        "slug": "code-block", "since": "0.20.0", "name": "Code block", "icon": "ph-code", "group": "Data display",
        "summary": "A <code>&lt;figure&gt;</code> with a caption naming the file and a copy button, over a <code>&lt;pre&gt;</code> that scrolls sideways rather than wrap.",
        "html": `<figure class="flex flex-col rounded-md bg-neutral-0 border border-transparent overflow-hidden max-w-form">
  <figcaption class="flex items-center justify-between gap-4 ps-5 pe-3 py-1 border-b border-neutral-2">
    <span class="text-sm font-mono fg-neutral-11">index.html</span>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent fg-neutral-11 cursor-pointer hover:fg-neutral-12" aria-label="Copy code"><i class="icon ph ph-copy size-8 p-1.5 -m-px"></i></button>
  </figcaption>
  <pre class="px-5 py-3 overflow-x-auto"><code class="font-mono">&lt;link rel="stylesheet" href="nowind.min.css"&gt;</code></pre>
</figure>`,
        "use": ["Name the file or language in the caption.", "Let long lines scroll (<code>overflow-x-auto</code>) so the code keeps its shape."],
        "avoid": ["Wrapping code lines; it changes what the code looks like."],
    },
    {
        "slug": "kbd", "since": "0.20.0", "name": "Keyboard key", "icon": "ph-keyboard", "group": "Data display",
        "summary": "A key in running text, at the nested height with the keycap's padding and corner, set in the mono face.",
        "html": `<p class="text-base max-w-text">Press <kbd class="inline-flex items-center justify-center h-6 min-w-6 px-1 rounded-2xs border border-neutral-6 bg-neutral-2 fg-neutral-11 text-sm font-mono">⌘+K</kbd> to search, or <kbd class="inline-flex items-center justify-center h-6 min-w-6 px-1 rounded-2xs border border-neutral-6 bg-neutral-2 fg-neutral-11 text-sm font-mono">/</kbd> from anywhere on the page.</p>`,
        "use": ["One <code>&lt;kbd&gt;</code> per key, a space between the keys of a shortcut."],
        "avoid": ["Keycaps for words that aren't keys."],
    },
    {
        "slug": "banner", "since": "0.20.0", "name": "Banner", "icon": "ph-megaphone", "group": "Feedback",
        "summary": "A message across the top of a page or region, on the inverse surface (charcoal, off-white in dark), and one link.",
        "html": `<div role="status" class="flex flex-wrap items-center gap-1 py-3 ps-3 pe-4 rounded-md bg-neutral-12 fg-neutral-1">
  <i class="icon ph ph-megaphone"></i>
  <span class="grow text-base">Element defaults and a new command palette are out.</span>
  <a href="#" class="hover:opacity-70 text-base font-medium fg-neutral-1">Read the release notes</a>
</div>`,
        "use": ["One banner at a time, for news that concerns everyone on the page."],
        "avoid": ["A banner for an error in a form; put that next to the field."],
    },
    {
        "slug": "callout", "since": "0.20.0", "name": "Callout", "icon": "ph-lightbulb", "group": "Feedback",
        "summary": "A note set apart from the text around it by a start rule and a soft fill, with a title and its detail.",
        "html": `<aside class="flex items-first-line gap-1 p-6 rounded-md border-s-4 text-lg border-info-7 bg-info-2 max-w-form">
  <i class="icon ph ph-lightbulb fg-info-11"></i>
  <div class="flex flex-col gap-1">
    <span class="text-lg font-semibold">Tip</span>
    <p class="text-base fg-neutral-11">Wrap a control's label in a span, so the reset can trim it to its cap height.</p>
  </div>
</aside>`,
        "use": ["Asides in long text: a tip, a caveat, a note on an older version."],
        "avoid": ["A callout for a status the reader must act on; use an alert."],
    },
    {
        "slug": "context-menu", "since": "0.21.0", "name": "Context menu", "icon": "ph-cursor-click", "group": "Actions",
        "summary": "The menu a right-click opens, at the pointer: the same items as an action menu, each with its shortcut. The area is focusable, so Shift+F10 or the menu key opens it too, at the area's centre.",
        "html": contextMenuExample("canvas") + "\n" + CONTROLS_SCRIPT,
        "examples": [
            {"id": "layer", "label": "Checks and a submenu",
             "summary": "The items an action menu takes: settings with a check, and a submenu that opens beside its item.",
             "html": contextMenuExample("layer")},
        ],
        "use": ["Every item a context menu holds must also be reachable another way (a toolbar, an action menu, a shortcut): people don't know to right-click.", "Shortcuts at the end of each row, in the mono face."],
        "avoid": ["Replacing the browser's own menu on text people may want to copy or look up."],
    },
    {
        "slug": "navigation-menu", "since": "1.7.0", "name": "Navigation menu", "icon": "ph-compass", "group": "Navigation",
        "summary": "A site's main links in a row, where some open a panel of further links with a line about each. It needs no script: a panel is a popover, so opening one closes the other, and Escape or a press outside closes it.",
        "html": drawn("navigation-menu", "site"),
        "use": ["Panels for sections with several pages people choose between; plain links for the rest.", "One line about each page in a panel, when its name alone doesn't say what is there.", "Under a narrow header, or in a page's own bar: the row wraps."],
        "avoid": ["Commands; use a menubar or an action menu.", "A panel for one or two pages; link them directly."],
    },
    {
        "slug": "menubar", "since": "1.7.0", "name": "Menubar", "icon": "ph-list-dashes", "group": "Navigation",
        "summary": "An app's commands in a row of menus, as a desktop app has them. Tab reaches the bar once; Left and Right move along it, and with a menu open they, or the pointer, open the next one.",
        "html": drawn("menubar", "editor") + "\n" + CONTROLS_SCRIPT,
        "use": ["Menus people know from desktop apps, in their order: File, Edit, View.", "The shortcut at the end of a command that has one.", "Commands people also reach another way; a bar of menus is where they look when they don't know it."],
        "avoid": ["Links to pages; use a navbar.", "A bar for one or two menus; use action menus."],
    },
    {
        "slug": "action-menu", "since": "0.20.0", "name": "Action menu", "icon": "ph-dots-three-vertical", "group": "Overlays",
        "summary": `The actions for one item, behind an icon button: a <code>role="menu"</code> popover with a rule between groups and the destructive action last, in the danger colour. The keys (arrows, Home, End, a letter) come from the A2UI runtime's <code>controls()</code>; without it, Tab moves through the actions.`,
        "html": drawn("action-menu", "report") + "\n" + CONTROLS_SCRIPT,
        "examples": [
            {"id": "view", "label": "Checks and a submenu",
             "summary": `An action can turn a setting on and off (<code>role="menuitemcheckbox"</code>) or be one of the choices between two rules (<code>role="menuitemradio"</code>), with <code>aria-checked</code> for its state. One with a caret opens a submenu beside it. Space checks an item and leaves the menu open; Enter or a press closes it. Listen for <code>change</code> on the menu and read <code>aria-checked</code>.`,
             "html": drawn("action-menu", "view")},
        ],
        "use": ["Name the trigger for the item it affects, such as Actions for Q3 report.", "Separate Delete from the other commands and put it last.", "Keep submenus one level deep. Group PNG, SVG and PDF under Export."],
        "avoid": ["Hiding a frequent action behind an extra click. Give it a visible button."],
    },
    {
        "slug": "popover-card", "since": "0.20.0", "name": "Popover card", "icon": "ph-identification-card", "group": "Overlays",
        "summary": "A preview of a person or a thing, opened from its name with <code>popovertarget</code> and placed with <code>anchor-bottom</code>. It can open on hover too.",
        "html": `<p class="text-base max-w-text">Reviewed by <button class="inline p-0 border-0 bg-transparent fg-accent-1-11 hover:fg-neutral-12 font-medium underline cursor-pointer" popovertarget="doc-person">Ada Lovelace</button> on Monday.</p>
<div id="doc-person" popover class="anchor-bottom w-fit max-w-form p-inset rounded-md bg-neutral-1 border border-neutral-3 shadow-lg text-sm">
  <div class="flex gap-4 p-3">
    <span class="inline-flex items-center justify-center size-8 p-0 shrink-0 self-start rounded-full bg-accent-2-9 fg-accent-2-contrast text-sm font-medium leading-none">AL</span>
    <div class="flex flex-col gap-1">
      <span class="text-lg font-semibold">Ada Lovelace</span>
      <span class="text-sm fg-neutral-11">Analyst · London</span>
      <p class="text-base">Reviews the quarterly reports and owns the forecasting model.</p>
    </div>
  </div>
</div>`,
        "examples": [
            {"id": "hover", "label": "Hover card",
             "summary": `The same card with <code>interestfor</code> beside <code>popovertarget</code>: a moment's hover or keyboard focus opens it, and moving away closes it. Where a browser lacks <code>interestfor</code>, a press still opens it. No script.`,
             "html": `<div class="text-base max-w-text">Reviewed by ${drawn("popover-card", "hover")} on Monday.</div>`},
        ],
        "use": ["Facts that help people decide whether to open the full page."],
        "avoid": ["Anything people need to finish a task; a card that only shows on hover is easy to miss."],
    },
    {
        "slug": "tree", "since": "0.20.0", "name": "Tree", "icon": "ph-tree-structure", "group": "Navigation",
        "summary": `Folders as <code>&lt;details&gt;</code>, each a row at the control height whose caret turns when it opens, and its files indented one step. <code>aria-current="page"</code> marks the open file.`,
        "html": `<nav aria-label="Files" class="flex flex-col w-fit p-inset rounded-md bg-neutral-1 border border-transparent">
  <details open class="group">
    <summary class="flex items-center gap-1 h-8 ps-0 pe-4 rounded-sm state border border-transparent list-none text-base fg-neutral-12 cursor-pointer"><i class="icon ph-bold ph-caret-right transition group-open:rotate-90 size-8 p-2 -ms-px -me-1" aria-hidden="true"></i><i class="icon ph ph-folder-simple"></i><span class="grow">theme</span></summary>
    <div class="flex flex-col ps-6">
      <a href="#" aria-current="page" class="flex items-center min-h-8 py-1 ps-0 pe-4 rounded-sm border border-transparent no-underline text-base fg-neutral-12 hover:bg-neutral-4 active:bg-neutral-5 current:bg-neutral-12 current:fg-neutral-1"><i class="icon ph ph-file-css size-8 p-1.5 -ms-px -my-1.5"></i><span class="grow">colors.css</span></a>
      <a href="#" aria-current="false" class="flex items-center min-h-8 py-1 ps-0 pe-4 rounded-sm border border-transparent no-underline text-base fg-neutral-12 hover:bg-neutral-4 active:bg-neutral-5 current:bg-neutral-12 current:fg-neutral-1"><i class="icon ph ph-file-css size-8 p-1.5 -ms-px -my-1.5"></i><span class="grow">geometry.css</span></a>
    </div>
  </details>
  <details class="group">
    <summary class="flex items-center gap-1 h-8 ps-0 pe-4 rounded-sm state border border-transparent list-none text-base fg-neutral-12 cursor-pointer"><i class="icon ph-bold ph-caret-right transition group-open:rotate-90 size-8 p-2 -ms-px -me-1" aria-hidden="true"></i><i class="icon ph ph-folder-simple"></i><span class="grow">scripts</span></summary>
    <div class="flex flex-col ps-6">
      <a href="#" aria-current="false" class="flex items-center min-h-8 py-1 ps-0 pe-4 rounded-sm border border-transparent no-underline text-base fg-neutral-12 hover:bg-neutral-4 active:bg-neutral-5 current:bg-neutral-12 current:fg-neutral-1"><i class="icon ph ph-file-js size-8 p-1.5 -ms-px -my-1.5"></i><span class="grow">bundle.mjs</span></a>
    </div>
  </details>
</nav>`,
        "use": ["One level of folders; deeper trees need a script for the arrow keys a tree role promises."],
        "avoid": ["A tree for fewer than a dozen items; a list is quicker to scan."],
    },
    {
        "slug": "calendar", "since": "0.20.0", "name": "Calendar", "icon": "ph-calendar", "group": "Forms",
        "summary": `A month as a seven-column grid of day buttons. The chosen day is <code>aria-pressed</code>, today carries <code>aria-current="date"</code>, and days from the next month are quieter.`,
        "exampleNote": "This example is static. March 3 marks today and March 5 is selected. The buttons do not change the date.",
        "html": `<div class="w-fit p-6 rounded-md bg-neutral-0 border border-transparent space-y-4">
  <div class="flex items-center justify-between gap-4">
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent fg-neutral-11 cursor-pointer hover:fg-neutral-12" aria-label="Previous month"><i class="icon ph-bold ph-caret-left size-8 p-2 -m-px"></i></button>
    <span class="text-lg font-semibold">March 2027</span>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent fg-neutral-11 cursor-pointer hover:fg-neutral-12" aria-label="Next month"><i class="icon ph-bold ph-caret-right size-8 p-2 -m-px"></i></button>
  </div>
  <div class="grid grid-cols-7 gap-1 text-center text-sm fg-neutral-11" aria-hidden="true"><span>Mo</span><span>Tu</span><span>We</span><span>Th</span><span>Fr</span><span>Sa</span><span>Su</span></div>
  <div class="grid grid-cols-7 gap-1" role="group" aria-label="March 2027">
${CALENDAR_DAYS}
  </div>
</div>`,
        "use": ["Label each day with the full date, so a screen reader doesn't read a bare number.", "Prefer the native date field (see Date range) unless people need to see the month."],
        "avoid": ["A calendar for a date years away, such as a birthday; let people type it."],
    },
    {
        "slug": "command-palette", "since": "0.20.0", "name": "Command palette", "icon": "ph-command", "group": "Overlays",
        "summary": "A search field with a close button and filters over grouped results, one line each, with the active result <code>aria-selected</code> and marked with the Enter key, and the keys in a footer. Shown here in place; on a page it is a modal <code>&lt;dialog&gt;</code> opened with ⌘K.",
        "html": `<div class="flex flex-col rounded-lg bg-neutral-1 fg-neutral-12 border border-neutral-6 shadow-xl" role="dialog" aria-label="Command menu">
  <div class="flex items-center gap-1 ps-6 pe-3 py-3">
    <i class="icon ph ph-magnifying-glass fg-neutral-11"></i><input class="grow min-w-0 p-0 border-0 bg-transparent fg-neutral-12 text-base outline-0" role="combobox" aria-expanded="true" aria-controls="doc-cmd-results" aria-activedescendant="doc-cmd-option-1" aria-label="Search commands" placeholder="Search commands" value="new">
    <button type="button" aria-label="Close" class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm border border-transparent bg-transparent state fg-neutral-11 hover:fg-neutral-12 cursor-pointer"><i class="icon ph ph-x size-8 p-1.5 -m-px"></i></button>
  </div>
  <div class="px-6 pb-3 border-b border-neutral-6 overflow-x-auto"><div role="group" aria-label="Filter" class="inline-flex items-center w-fit h-8 rounded-sm border-2 border-transparent bg-neutral-a2">
    <button type="button" aria-pressed="true" class="inline-flex items-center h-full px-3.5 rounded-inner border-0 state bg-transparent pressed:bg-neutral-12 fg-neutral-11 hover:fg-neutral-12 pressed:fg-neutral-1 text-base font-medium whitespace-nowrap cursor-pointer"><span>All</span></button><button type="button" aria-pressed="false" class="inline-flex items-center h-full px-3.5 rounded-inner border-0 state bg-transparent pressed:bg-neutral-12 fg-neutral-11 hover:fg-neutral-12 pressed:fg-neutral-1 text-base font-medium whitespace-nowrap cursor-pointer"><span>Files</span></button><button type="button" aria-pressed="false" class="inline-flex items-center h-full px-3.5 rounded-inner border-0 state bg-transparent pressed:bg-neutral-12 fg-neutral-11 hover:fg-neutral-12 pressed:fg-neutral-1 text-base font-medium whitespace-nowrap cursor-pointer"><span>People</span></button>
  </div></div>
  <ul id="doc-cmd-results" role="listbox" class="flex flex-col px-3 py-inset list-none">
    <li role="presentation" class="px-4 pt-3 pb-1 text-xs font-mono font-medium uppercase tracking-widest fg-neutral-11">Create</li>
    <li id="doc-cmd-option-1" role="option" aria-selected="true" class="flex items-center h-8 ps-0 pe-0 gap-1 rounded-sm border border-transparent text-base fg-neutral-12 hover:bg-neutral-4 active:bg-neutral-5 selected:bg-neutral-12 selected:fg-neutral-1 cursor-pointer transition"><i class="icon ph ph-file-plus size-8 p-1.5 -ms-px -me-1"></i><span class="grow">New document</span><i class="icon ph ph-arrow-elbow-down-left size-8 p-1.5 -me-px -ms-1" aria-hidden="true"></i></li>
    <li id="doc-cmd-option-2" role="option" aria-selected="false" class="flex items-center h-8 ps-0 pe-0 gap-1 rounded-sm border border-transparent text-base fg-neutral-12 hover:bg-neutral-4 active:bg-neutral-5 selected:bg-neutral-12 selected:fg-neutral-1 cursor-pointer transition"><i class="icon ph ph-folder-plus size-8 p-1.5 -ms-px -me-1"></i><span class="grow">New folder</span><i class="icon ph ph-arrow-elbow-down-left invisible size-8 p-1.5 -me-px -ms-1" aria-hidden="true"></i></li>
    <li role="presentation" class="px-4 pt-3 pb-1 text-xs font-mono font-medium uppercase tracking-widest fg-neutral-11">Team</li>
    <li id="doc-cmd-option-3" role="option" aria-selected="false" class="flex items-center h-8 ps-0 pe-0 gap-1 rounded-sm border border-transparent text-base fg-neutral-12 hover:bg-neutral-4 active:bg-neutral-5 selected:bg-neutral-12 selected:fg-neutral-1 cursor-pointer transition"><i class="icon ph ph-user-plus size-8 p-1.5 -ms-px -me-1"></i><span class="grow">Invite a new member</span><i class="icon ph ph-arrow-elbow-down-left invisible size-8 p-1.5 -me-px -ms-1" aria-hidden="true"></i></li>
  </ul>
  <div class="flex flex-wrap items-center gap-6 px-6 py-3 border-t border-neutral-6 text-sm fg-neutral-11">
    <span class="inline-flex items-center gap-1"><kbd class="inline-flex items-center justify-center h-6 min-w-6 px-1 rounded-2xs border border-neutral-6 text-sm font-mono tabular-nums">↑</kbd><kbd class="inline-flex items-center justify-center h-6 min-w-6 px-1 rounded-2xs border border-neutral-6 text-sm font-mono tabular-nums">↓</kbd><span>Navigate</span></span><span class="inline-flex items-center gap-1"><kbd class="inline-flex items-center justify-center h-6 min-w-6 px-1 rounded-2xs border border-neutral-6 text-sm font-mono tabular-nums">↵</kbd><span>Open</span></span><span class="inline-flex items-center gap-1"><kbd class="inline-flex items-center justify-center h-6 min-w-6 px-1 rounded-2xs border border-neutral-6 text-sm font-mono tabular-nums">Tab</kbd><span>Filter</span></span><span class="inline-flex items-center gap-1"><kbd class="inline-flex items-center justify-center h-6 min-w-6 px-1 rounded-2xs border border-neutral-6 text-sm font-mono tabular-nums">Esc</kbd><span>Close</span></span>
  </div>
</div>`,
        "use": ["Group results by kind, and keep each to one line.", "Keep focus in the field and move the selection with <code>aria-activedescendant</code>."],
        "avoid": ["A palette as the only way to reach a command; it is a shortcut, not the menu."],
    },
    {
        "slug": "link", "since": "0.21.0", "name": "Link", "icon": "ph-link", "group": "Actions",
        "summary": "Goes somewhere: another page, a place on this one, a file. Inline in running text it is underlined; standing alone it is a medium-weight line in the accent with an arrow, and one that leaves the site says so.",
        "html": `<div class="flex flex-col gap-4 max-w-text">
  <p class="text-base">Read the <a href="#" class="underline fg-accent-1-11 hover:fg-neutral-12">migration guide</a> before you upgrade.</p>
  <a href="#" class="inline-flex items-center gap-0.5 w-fit no-underline text-base font-medium fg-accent-1-11 hover:fg-neutral-12"><span>All components</span><i class="icon ph-bold ph-arrow-right"></i></a>
  <a href="https://github.com/kimgranlund/nowind" target="_blank" rel="noopener" class="inline-flex items-center gap-0.5 w-fit no-underline text-base font-medium fg-accent-1-11 hover:fg-neutral-12"><span>Nowind on GitHub</span><i class="icon ph-bold ph-arrow-up-right"></i></a>
</div>`,
        "use": ["Name where it goes (the migration guide), never what to do with it (click here).", "Underline a link inside text, so it doesn't rely on colour alone.", "Mark a link that leaves the site with the up-right arrow, and open it in a new tab only when the user would lose work otherwise."],
        "avoid": ["A link that does something on this page instead of going somewhere; use a button."],
    },
    {
        "slug": "button-group", "since": "0.20.0", "name": "Button group", "icon": "ph-rows-plus-bottom", "group": "Actions",
        "summary": "A hairline (<code>gap-px</code>) separates Undo from Redo. A wider gap (<code>gap-3</code>) separates those actions from the zoom controls.",
        "html": `<div class="flex flex-wrap items-center gap-3">
${groupedButtons("button-group", "history", 1)}
${groupedButtons("button-group", "zoom", 1)}
</div>`,
        "use": ["Keep two to four related actions visible, such as Undo and Redo.", "Name the group for the task, such as History. Give each button its own name."],
        "avoid": ["Using a button group to show a lasting choice. Use a segmented control for Day, Week and Month."],
    },
    {
        "slug": "split-button", "since": "0.20.0", "name": "Split button", "icon": "ph-caret-circle-down", "group": "Actions",
        "summary": "Save takes the width of its icon and label. A square button opens the other save options. Keep the two buttons one pixel apart with <code>gap-px</code>.",
        "html": groupedButtons("split-button", "save"),
        "use": ["When one action is the common one and the others are its variations.", "Name the key after what it opens (More save options)."],
        "avoid": ["A split button whose menu holds unrelated actions; use an action menu."],
    },
    {
        "slug": "tag", "since": "0.20.0", "name": "Tag", "icon": "ph-tag", "group": "Status",
        "summary": "A label someone added, at the nested height on a full round, in a neutral, tinted, solid or draft (dashed) face. A removable tag ends in its own small round key.",
        "html": `<div class="flex flex-wrap items-center gap-2">
  <span class="inline-flex items-center w-fit h-6 px-2.5 rounded-full border border-neutral-6 bg-neutral-2 fg-neutral-12 text-sm font-mono font-medium shrink-0 whitespace-nowrap"><span>Design</span></span>
  <span class="inline-flex items-center w-fit h-6 px-2.5 rounded-full border border-accent-2-6 bg-accent-2-3 fg-accent-2-11 text-sm font-mono font-medium shrink-0 whitespace-nowrap"><span>Research</span></span>
  <span class="inline-flex items-center w-fit h-6 px-2.5 rounded-full border border-transparent bg-accent-3-9 fg-accent-3-contrast text-sm font-mono font-medium shrink-0 whitespace-nowrap"><span>Launch</span></span>
  <span class="inline-flex items-center w-fit h-6 px-2.5 rounded-full border border-dashed border-neutral-7 bg-transparent fg-neutral-11 text-sm font-mono font-medium shrink-0 whitespace-nowrap"><span>Draft</span></span>
  <span class="inline-flex items-center w-fit h-6 ps-2.5 pe-0 rounded-full border border-neutral-6 bg-neutral-2 fg-neutral-12 text-sm font-mono font-medium shrink-0 whitespace-nowrap"><span>Tokens</span><button type="button" class="inline-flex items-center justify-center size-6 p-0 -me-px shrink-0 rounded-full state border-0 bg-transparent fg-neutral-11 cursor-pointer hover:fg-neutral-12" aria-label="Remove Tokens"><i class="icon ph-bold ph-x p-0.5"></i></button></span>
</div>`,
        "use": ["Tags for what people file things under; badges for a status the system sets.", "Name each remove key after its tag (Remove Tokens)."],
        "avoid": ["Colour as the only meaning of a tag; the label says it."],
    },
    {
        "slug": "rich-text", "since": "0.20.0", "name": "Rich text", "icon": "ph-article", "group": "Data display",
        "summary": "Formatted prose, such as rendered Markdown or an agent's answer: a heading, paragraphs, a list, a quote and code, each block a step apart in one column at a readable measure.",
        "html": `<article class="flex flex-col gap-4 max-w-text">
  <h3 class="text-lg font-semibold">Release summary</h3>
  <p class="text-base">This release is a <strong>draft</strong>. It adds element defaults and a command palette, and changes one class name.</p>
  <ul class="flex flex-col gap-1 ps-6 list-disc text-base">
    <li>Buttons and fields are styled without classes.</li>
    <li>Press <kbd class="inline-flex items-center justify-center h-6 min-w-6 px-1 rounded-2xs border border-neutral-6 bg-neutral-2 fg-neutral-11 text-sm font-mono">⌘+K</kbd> to search every page.</li>
    <li><code class="font-mono">text-sm-label</code> is now <code class="font-mono">text-label</code>.</li>
  </ul>
  <blockquote class="relative ps-6 fg-neutral-11"><span class="absolute top-0 bottom-0 start-0 w-1 bg-neutral-5" aria-hidden="true"></span>Link one stylesheet and every class already exists.</blockquote>
  <pre class="p-4 rounded-sm bg-neutral-2 overflow-x-auto"><code class="font-mono">&lt;link rel="stylesheet" href="nowind.min.css"&gt;</code></pre>
</article>`,
        "use": ["One column, <code>gap-4</code> between blocks, at <code>max-w-text</code>.", "Let code scroll sideways rather than wrap."],
        "avoid": ["Headings larger than the page's own; rich text sits inside a page."],
    },
    {
        "slug": "color-picker", "since": "0.20.0", "name": "Colour picker", "icon": "ph-palette", "group": "Forms",
        "summary": "The platform colour input as the swatch, a row of presets that are pressed when chosen, and the hue and lightness as labelled sliders with their values printed.",
        "html": `<div class="flex flex-col gap-6 max-w-form p-6 rounded-md bg-neutral-0 border border-transparent" role="group" aria-labelledby="doc-colour-label">
  <div class="flex items-center gap-4">
    <input id="doc-colour" type="color" value="#3e63dd" class="size-8 p-0 shrink-0 rounded-sm border border-neutral-6 bg-neutral-1 cursor-pointer">
    <div class="flex flex-col gap-1"><label id="doc-colour-label" for="doc-colour" class="text-sm font-semibold">Accent colour</label><span class="text-sm fg-neutral-11 font-mono">#3e63dd</span></div>
  </div>
  <div class="flex flex-wrap items-center gap-3" role="group" aria-label="Presets">
    <button class="size-8 p-0 shrink-0 rounded-full border-2 border-transparent hover:border-neutral-6 pressed:border-neutral-8 bg-info-9 cursor-pointer" aria-pressed="true" aria-label="Blue"></button>
    <button class="size-8 p-0 shrink-0 rounded-full border-2 border-transparent hover:border-neutral-6 pressed:border-neutral-8 bg-accent-2-9 cursor-pointer" aria-pressed="false" aria-label="Violet"></button>
    <button class="size-8 p-0 shrink-0 rounded-full border-2 border-transparent hover:border-neutral-6 pressed:border-neutral-8 bg-accent-3-9 cursor-pointer" aria-pressed="false" aria-label="Plum"></button>
    <button class="size-8 p-0 shrink-0 rounded-full border-2 border-transparent hover:border-neutral-6 pressed:border-neutral-8 bg-success-9 cursor-pointer" aria-pressed="false" aria-label="Green"></button>
    <button class="size-8 p-0 shrink-0 rounded-full border-2 border-transparent hover:border-neutral-6 pressed:border-neutral-8 bg-warning-9 cursor-pointer" aria-pressed="false" aria-label="Amber"></button>
  </div>
  <div class="flex flex-col gap-2">
    <div class="flex justify-between text-sm font-medium"><label for="doc-hue">Hue</label><span class="fg-neutral-11 tabular-nums">245°</span></div>
    <input id="doc-hue" type="range" min="0" max="360" value="245" class="w-full">
  </div>
  <div class="flex flex-col gap-2">
    <div class="flex justify-between text-sm font-medium"><label for="doc-light">Lightness</label><span class="fg-neutral-11 tabular-nums">65%</span></div>
    <input id="doc-light" type="range" min="0" max="100" value="65" class="w-full">
  </div>
  <div class="flex justify-end gap-3">
    <button class="inline-flex items-center justify-center h-8 px-4 rounded-sm state border border-transparent bg-neutral-a2 fg-neutral-12 text-base font-medium cursor-pointer"><span>Cancel</span></button>
    <button class="inline-flex items-center justify-center h-8 px-4 rounded-sm state border border-transparent bg-neutral-12 fg-neutral-1 text-base font-medium cursor-pointer"><span>Apply</span></button>
  </div>
</div>`,
        "use": ["The native colour input for the swatch: it brings the platform's picker.", "Name each preset by its colour, not its value."],
        "avoid": ["Colour without a name or value beside it; not everyone can tell the swatches apart."],
    },
    {
        "slug": "response-actions", "since": "0.20.0", "name": "Response actions", "icon": "ph-thumbs-up", "group": "Agent",
        "summary": "The row under a generated answer: copy, helpful and not helpful as pressed toggles, retry, the version switcher, then a quiet line of when and how long.",
        "html": response_actions(),
        "examples": [
            {"id": "history", "label": "An older answer",
             "summary": "Only the line of when and what, with no actions, for an answer that can't be changed any more.",
             "html": `<span class="text-sm fg-neutral-11">Yesterday · Archived response</span>`},
        ],
        "use": ["Helpful and Not helpful as <code>aria-pressed</code> toggles; pressing again clears it.", "Disable Previous and Next at the ends; hide the switcher with one version."],
        "avoid": ["Labels on every action; the icons are common enough, and each has an <code>aria-label</code>."],
    },
    {
        "slug": "trace", "since": "0.20.0", "name": "Trace", "icon": "ph-path", "group": "Agent",
        "summary": "What an agent did, one step to a row: a round mark for its state (done, running, waiting, failed), its name, its time or status, and the detail behind a <code>&lt;details&gt;</code>. A rule joins each mark to the next: solid after a finished step, dashed after one still to come.",
        "html": TRACE,
        "examples": [
            {"id": "rolled", "label": "Rolled up",
             "summary": "With a summary, the steps fold under one line: its mark is the trace's state, its text what the turn did, its time the whole turn's. It opens by itself when a step failed.",
             "html": TRACE_ROLLED},
        ],
        "use": ["Each row's <code>aria-label</code> joins the name and the state, so it reads as one.", "Open the running step, closed the rest.", "Roll a finished turn up to one line, and put one fact on each line of a step's detail."],
        "avoid": ["The trace instead of the answer; it explains how, the answer says what."],
    },
    {
        "slug": "composer", "since": "0.20.0", "name": "Composer", "icon": "ph-chat-text", "group": "Agent",
        "summary": "A message box: a text area that grows with what is typed (<code>field-sizing-content</code>), then one row with Attach and the context button at the start and, at the end, the model as a quiet text trigger and one round key at the full control size: Dictate while the box is empty, Send once something is typed (a few lines of script swap their <code>hidden</code>).",
        "html": composer(),
        "examples": [
            {"id": "running", "label": "While answering",
             "summary": "The end key turns into Stop, and the text area and the model are disabled until the answer is done.",
             "html": composer({ running: true, context: false, ident: "doc-composer-running", value: "Summarize the changes in this release." })},
        ],
        "use": ["A <code>&lt;form&gt;</code>, so Send submits it; the script adds Enter to send and keeps Shift+Enter for a new line.", "Name Send and Stop in <code>aria-label</code>; they are icons.", "Put standing context (the sources sent with every message) behind one button with a count: its list has a switch and a line for each source. Name the count in the button's <code>aria-label</code>.", "Keep chips for what is attached to this one message. The component contract, and so A2UI, draws those (<code>chips</code>); the context button is markup on this page.", "Stop Enter on a switch, as the script does: inside a form it would send the draft."],
        "avoid": ["A placeholder as the only label.", "A chip for every standing source: the row wraps in a narrow panel and pushes the message down."],
    },
    {
        "slug": "otp", "since": "0.20.0", "name": "One-time code", "icon": "ph-password", "group": "Forms",
        "summary": `Six square cells in two groups of three, one digit each. A few lines of script move to the next cell as you type, back on Backspace, and spread a pasted or autofilled code across the cells. The first cell takes <code>autocomplete="one-time-code"</code>, so a phone offers the code from the message.`,
        "html": otp("doc-otp", "Verification code", { value: "482" }),
        "examples": [
            {"id": "invalid", "label": "Wrong code",
             "summary": "<code>aria-invalid</code> on every cell paints the border in the danger colour; the reason goes under the cells.",
             "html": otp("doc-otp-bad", "Verification code", { value: "482913", invalid: true }).replace('id="doc-otp-bad"', 'id="doc-otp-bad" aria-describedby="doc-otp-bad-error"').replaceAll("</div>\n</div>", `</div>
  <span id="doc-otp-bad-error" class="text-sm fg-danger-11">That code doesn’t match. Check the latest email, or send a new one.</span>
</div>`)},
        ],
        "use": [`<code>inputmode="numeric"</code> on every cell, so phones show the number pad.`, "Without the script the cells still work one by one; the script only moves focus and spreads a paste."],
        "avoid": ["Clearing every cell on a wrong code; let people fix the digit they got wrong."],
    },
];

// Sizes: a component's size comes from the base size it is drawn at. Wrapping it in `scope text-sm` or `scope text-lg`
// makes that region's base the small or large text step, so height, padding, gaps, icons and corners all recompute; the
// component's own text inherits the scope's size instead of pinning text-base.
function _scaled(html) {
  return html.replaceAll(" text-base", "");
}

const _LADDER = [["sm", "Small"], ["md", "Default"], ["lg", "Large"]];
// sm and lg are md scaled by their height: the height, then the text cap and corner, each half of it.
const _NUMS = {"sm": ["7", "3.5"], "lg": ["9", "4.5"]};
const _GLYPH_STEPS = ["p-0.5", "p-1", "p-1.5", "p-2", "p-2.5"];
const _SHIFT = {"sm": -1, "lg": 1}; // the cell follows the control, so its padding moves a step to keep the glyph one size

// The md example at another size, in plain numeric classes: h-8 becomes h-7 or h-9, a text cap px-4 becomes px-3.5 or
// px-4.5, rounded-sm becomes rounded-3.5 or rounded-4.5, and an icon cell size-8 becomes size-7 or size-9 with its
// padding a step less or more, so its glyph keeps its size.
function _resize(html, key) {
  if (key === "md") {
    return html;
  }
  const [h, p] = _NUMS[key];
  function one(mt) {
    const toks = split(mt[2]);
    if (!toks.some((t) => t === "h-8" || t === "size-8")) {
      return mt[0];
    }
    if (toks.includes("icon")) {
      return mt[1] + toks.map((t) => (t === "size-8" ? `size-${h}` : (_GLYPH_STEPS.includes(t) ? _GLYPH_STEPS[_GLYPH_STEPS.indexOf(t) + _SHIFT[key]] : t))).join(" ") + mt[3];
    }
    const sub = {"h-8": `h-${h}`, "size-8": `size-${h}`, "px-4": `px-${p}`, "ps-4": `ps-${p}`, "pe-4": `pe-${p}`, "rounded-sm": `rounded-${p}`};
    return mt[1] + toks.map((t) => (sub[t] ?? t)).join(" ") + mt[3];
  }
  return html.replace(/(class=")([^"]*)(")/g, (...mt) => one(mt));
}

// One row per size on the control ladder; each element carries its size's classes, no scope wrapper.
function _sizes(html, sizes = ["sm", "md", "lg"], wrap = "flex flex-wrap items-center gap-3") {
  let body, h, p, shown, inner;
  const out = [];
  for (const [key, label] of _LADDER) {
    if (!sizes.includes(key)) {
      continue;
    }
    body = _resize(html, key);
    if (key !== "md") {
      body = splitlines(body).filter((l) => !l.includes("<kbd")).join("\n"); // a nested key nests its corner only in a default box, one margin in
    }
    [h, p] = (_NUMS[key] ?? ["8", "4"]);
    shown = ((html.includes("size-8") && !html.includes("h-8")) ? `size-${h} p-0 rounded-${(key === "md" ? "sm" : p)}` : `h-${h} px-${p} rounded-${(key === "md" ? "sm" : p)}`);
    inner = splitlines(body).map((l) => "      " + l).join("\n");
    out.push(`  <div class="flex flex-col gap-2">
    <span class="text-sm font-mono fg-accent-2-11">${label} · <code>${shown}</code></span>
    <div class="${wrap}">
${inner}
    </div>
  </div>`);
  }
  return `<div class="flex flex-col gap-4">
` + out.join("\n") + "\n</div>";
}

const _SIZE_FIELD = `<div class="flex items-center gap-1 h-8 ps-0 pe-1 rounded-sm border border-transparent hover:border-neutral-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-a2 text-base cursor-text transition w-full max-w-form">
  <i class="icon ph ph-magnifying-glass fg-neutral-11 size-8 p-1.5 -ms-px -me-1" aria-hidden="true"></i>
  <input type="search" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12" placeholder="Search projects" aria-label="Search projects">
  <kbd class="inline-flex items-center justify-center h-6 min-w-6 px-1 rounded-3 border border-neutral-6 bg-neutral-1 fg-neutral-11 text-sm font-mono">/</kbd>
</div>`;

const _SIZE_DEMOS = {
    "button": [(c) => [...splitlines(c["html"]).slice(1, -1)].join("\n"), ["sm", "md", "lg"]],
    "icon-button": [(c) => [...splitlines(c["html"]).slice(1, -1)].join("\n"), ["sm", "md", "lg"]],
    "text-field": [(c) => _SIZE_FIELD, ["sm", "md", "lg"]],
};
for (const _c of COMPONENTS) {
  if (_c["slug"] in _SIZE_DEMOS) {
    const [_demo, _keys] = _SIZE_DEMOS[_c["slug"]];
    (_c["examples"] ??= []).push({
            "id": "sizes", "label": "Sizes",
            "summary": "The control ladder, one spacing unit a step: 28, 32 and 36px at a 16px base, every size in plain numeric classes. The default is <code>h-8 px-4 rounded-sm</code> (<code>size-8 p-0</code> for a square); small is <code>h-7 px-3.5 rounded-3.5</code> and large <code>h-9 px-4.5 rounded-4.5</code>: the height, a text cap half of it and a corner in proportion. An icon side takes <code>ps-0</code> or <code>pe-0</code> and its icon is a cell as tall as the control (<code>size-7</code>, <code>size-8</code>, <code>size-9</code>, with <code>-ms-px</code> to cover the border), its padding a step less at small and a step more at large (<code>p-1</code>, <code>p-1.5</code>, <code>p-2</code> for the default glyph), so an icon is the same size in every row.",
            "html": _sizes(_demo(_c), _keys),
        });
  }
}

const _STEP_NAMES = [["large", "Large"], ["medium", "Medium, the default"], ["small", "Small"]];
const _STEP_PAD = {"sm": "p-0.5 · p-1 · p-1.5", "md": "p-1 · p-1.5 · p-2", "lg": "p-1.5 · p-2 · p-2.5"};
const _ROW_CLS = {"sm": "h-7 · size-7 cells", "md": "h-8 · size-8 cells", "lg": "h-9 · size-9 cells"};

// One row per control size, each drawn from the contract's examples, labelled with its classes.
function _ladder_rows(cid, ids, wrap, { pads = true, cls = null } = {}) {
  let items, note;
  const rows = [];
  for (const [key, label] of _LADDER) {
    items = ids(key).flatMap((i) => splitlines(drawn(cid, i)).map((l) => "      " + l)).join("\n");
    note = (pads ? ` · <code>${_STEP_PAD[key]}</code>` : "");
    rows.push(`  <div class="flex flex-col gap-2">
    <span class="text-sm font-mono fg-accent-2-11">${label} · <code>${((cls || _ROW_CLS))[key]}</code>${note}</span>
    <div class="${wrap}">
${items}
    </div>
  </div>`);
  }
  return `<div class="flex flex-col gap-4">
` + rows.join("\n") + "\n</div>";
}

const _ICON_SIZES = "An icon is a square cell as tall as the control, and its padding picks the glyph, so one icon size reads the same in a small, default or large control: the cell follows the control and the padding takes up the difference, a step less in a small control (<code>h-7</code>) and a step more in a large one (<code>h-9</code>). Large, medium and small glyphs are 21, 17.5 and 14px at a 14px base (24, 20 and 16 at 16px) in every row. The label stays <code>text-base</code>.";
const _EXTRA = {
    "button": {"id": "icon-sizes", "label": "Icon sizes",
               "summary": _ICON_SIZES + " With a leading icon, the button's icon side takes <code>ps-0</code> and the cell covers the border (<code>-ms-px</code>).",
               "html": _ladder_rows("button", (k) => _STEP_NAMES.map(([s, _]) => `icon-${k}-${s}`), "flex flex-wrap items-center gap-3")},
    "text-field": {"id": "icon-sizes", "label": "Icon sizes",
                   "summary": _ICON_SIZES + " The box's icon side takes <code>ps-0</code>, and the cell gives the box's inner gap back (<code>-me-1</code>).",
                   "html": _ladder_rows("text-field", (k) => _STEP_NAMES.map(([s, _]) => `icon-${k}-${s}`), "grid gap-4 md:grid-cols-3")},
    "select": {"id": "sizes", "label": "Sizes",
               "summary": "The control ladder: <code>h-7 ps-3.5 rounded-3.5</code>, <code>h-8 ps-4 rounded-sm</code> and <code>h-9 ps-4.5 rounded-4.5</code>, 28, 32 and 36px at a 16px base. The caret is an icon cell as tall as the select inside its border, so the select ends in <code>pe-0</code>; its glyph is the small icon step, the text's size, in every size.",
               "html": _ladder_rows("select", (k) => [`size-${k}`], "flex flex-col gap-2 max-w-form", { pads: false, cls: {"sm": "h-7", "md": "h-8", "lg": "h-9"} })},
};
for (const _c of COMPONENTS) {
  if (_c["slug"] in _EXTRA) {
    (_c["examples"] ??= []).push(_EXTRA[_c["slug"]]);
  }
}

function _max(html, width = "max-w-form") {
  return `<div class="${width}">
${html}
</div>`;
}

COMPONENTS.push(...[
    {
        "slug": "approval", "since": "0.34.0", "name": "Approval", "icon": "ph-shield-check", "group": "Agent",
        "summary": "An agent asks before it acts: what it wants to do, why, the exact command or change as code, and Allow and Deny. The tone says how much is at stake; once answered, the buttons give way to the answer, so the turn keeps a record.",
        "html": _max(drawn("approval", "command")),
        "examples": [
            {"id": "answered", "label": "Answered",
             "summary": "After an answer the buttons go, and a status line says what was chosen, by whom and when. A request that can't be undone takes the danger tone, and its allow button says what it does.",
             "html": _max(drawn("approval", "answered"))},
        ],
        "use": ["Show the exact command or change, not a paraphrase of it.", "Name the allow button for what it does (Delete, Push) when the request can't be undone.", "Keep the answered card in the conversation, so the turn shows what was allowed."],
        "avoid": ["Asking for a step that changes nothing; a read needs no approval.", "A dialog for a request inside a conversation; it blocks the whole app."],
    },
]);
COMPONENTS.push(...[
    {
        "slug": "tool-call", "since": "0.34.0", "name": "Tool call", "icon": "ph-wrench", "group": "Agent",
        "summary": "One call an agent made to a tool: its icon and name, what it acted on, and where it stands, with the input it was given and the output it returned behind a <code>&lt;details&gt;</code>.",
        "html": _max(drawn("tool-call", "read")),
        "examples": [
            {"id": "states", "label": "Failed and running",
             "summary": "A failed call says so in its row and shows its error as the output; a running one spins until it returns. Waiting marks a call held for an approval.",
             "html": _max(drawn("tool-call", "states") + "\n" + drawn("tool-call", "running"), "max-w-form flex flex-col gap-3")},
        ],
        "use": ["Name the tool as the agent calls it, and what it acted on in a few words.", "Open a failed call, so its error shows; keep finished ones closed.", "A run of several calls reads better as a trace."],
        "avoid": ["Raw output pages long; trim it and link to the whole."],
    },
    {
        "slug": "chat-list", "since": "0.44.0", "name": "Chat list", "icon": "ph-chats", "group": "Agent",
        "summary": `A column of conversations, newest first: each row its title and when it last moved, the last message cut to one line, and a count of answers not yet read. <code>aria-current="page"</code> marks the open one, and <code>current:</code> gives it a neutral fill.`,
        "html": drawn("chat-list", "recent"),
        "use": ["Put a working conversation's state where its time goes (Working), so the list says which are still answering.", "Cut the title and the preview to one line each (<code>truncate</code>); the row keeps one height.", "In an app shell's sidebar, <code>frame</code> flush fills the column."],
        "avoid": ["Timestamps to the second; the hour, or the day once it is past.", "A preview of the agent's tool calls; show what was said."],
    },
]);

// An answer's paragraph with its citation marks, and the Sources list under it.
function _cited() {
  return `<div class="max-w-text space-y-4">
<p class="text-base">Container queries size a component by its container, not the viewport${drawn("citation", "one")}, and every current engine supports them${drawn("citation", "two")}.</p>
${drawn("sources", "two")}
</div>`;
}

COMPONENTS.push(...[
    {
        "slug": "citation", "since": "0.34.0", "name": "Citation", "icon": "ph-quotes", "group": "Agent",
        "summary": "A numbered mark in an answer's text that links to the source behind a claim. Its number is the source's place in the Sources list under the answer, and its name reads the source's title.",
        "html": _cited(),
        "use": ["Put the mark straight after the claim it backs, before the full stop.", "Number sources in the order they're first cited, and list them in that order."],
        "avoid": ["A mark with no source listed under the answer.", "Citing the same source twice with two numbers."],
    },
    {
        "slug": "sources", "since": "0.34.0", "name": "Sources", "icon": "ph-books", "group": "Agent",
        "summary": "The sources under an answer, one to a row: the number its citations carry, its title and its site, each row a link.",
        "html": _cited(),
        "use": ["Keep each row to its title and site; the page itself has the rest."],
        "avoid": ["Listing pages the answer didn't use."],
    },
    {
        "slug": "suggestions", "since": "0.34.0", "name": "Suggestions", "icon": "ph-lightning", "group": "Agent",
        "summary": "A row of follow-up prompts under an answer, or over an empty composer. Pressing one sends it as the action's value.",
        "html": _max(drawn("suggestions", "follow-up")),
        "use": ["Two to four prompts, each a question the reader might ask next, in their words.", "Clear them once a new message is sent."],
        "avoid": ["Prompts that act on the answer (copy, retry); those are response actions."],
    },
    {
        "slug": "attachment", "since": "0.34.0", "name": "Attachment", "icon": "ph-paperclip", "group": "Agent",
        "summary": "A file in a message or the composer: a thumbnail or its type's icon, its name and size, and a button that removes it. While it uploads it spins; if it fails, it says so.",
        "html": `<div class="flex flex-wrap gap-3">
${drawn("attachment", "files")}
${drawn("attachment", "uploading")}
${drawn("attachment", "failed")}
</div>`,
        "use": ["The file type's icon when there's no thumbnail (file-pdf, file-csv).", "Remove only before the message is sent."],
        "avoid": ["An attachment card for a form's files; use file upload, with its drop zone and list."],
    },
]);

export const RATING_SCRIPT = `<script>
document.querySelectorAll("[data-rating]:not([data-rating-ready])").forEach((r) => {
  r.dataset.ratingReady = "";
  const stars = [...r.querySelectorAll("button")], text = r.parentElement.querySelector("span");
  stars.forEach((b, i) => b.addEventListener("click", () => {
    stars.forEach((s, j) => {
      s.setAttribute("aria-pressed", String(j === i));
      s.firstElementChild.classList.toggle("fg-warning-9", j <= i);
      s.firstElementChild.classList.toggle("fg-neutral-7", j > i);
    });
    if (text) text.textContent = \`\${i + 1} of \${stars.length}\`;
  }));
});
</script>`;

const _SPLIT_FILES = [["file-css", "theme.css"], ["file-css", "reset.css"], ["file-js", "site.js"], ["file-text", "README.md"]].map(([i, n]) => `<li><a href="#" class="flex items-center h-8 ps-0 pe-4 rounded-sm state border border-transparent no-underline text-base fg-neutral-12"><i class="icon ph ph-${i} size-8 p-1.5 -ms-px"></i><span class="truncate">${n}</span></a></li>`).join("\n");

function _split() {
  let html = drawn("split", "panes");
  html = html.replace(`style="--w: 40%"></div>`, () => `style="--w: 40%"><nav class="p-2" aria-label="Files"><ul class="flex flex-col list-none p-0">
${_SPLIT_FILES}
</ul></nav></div>`);
  html = html.replace(`<div class="grow min-w-0 overflow-auto"></div>`, `<div class="grow min-w-0 overflow-auto"><div class="p-6 space-y-2"><h3 class="text-lg font-semibold">theme.css</h3><p class="text-base fg-neutral-11">Imports the four theme groups: colours, geometry, type roles and motion. Drag the handle, or focus it and press Left or Right.</p></div></div>`);
  return html + "\n" + CONTROLS_SCRIPT;
}

COMPONENTS.push(...[
    {
        "slug": "toolbar", "since": "0.34.0", "name": "Toolbar", "icon": "ph-toolbox", "group": "Actions",
        "summary": "A row of tools in one box, built like the segmented control (<code>h-8 rounded-sm border-2 border-transparent</code>, <code>h-full rounded-inner</code> items that touch): buttons that act, toggles that stay pressed, and dividers between groups. Left and Right move between the tools, Home and End to the first and last.",
        "html": drawn("toolbar", "format") + "\n" + CONTROLS_SCRIPT,
        "use": ["Name it for what its tools work on (Text formatting).", "Give an icon-only tool its name as <code>aria-label</code>, and a toggle <code>aria-pressed</code>.", "Group related tools between dividers."],
        "avoid": ["A toolbar for one choice among a few; use a segmented control.", "Hiding a tool someone needs often behind an icon nobody recognises; give it its label."],
    },
    {
        "slug": "rating", "since": "0.34.0", "name": "Rating", "icon": "ph-star", "group": "Forms",
        "summary": "A score out of a few stars. Each star is a button named for what it means (Poor … Excellent); pressing one sets the score, the stars up to it fill, and the score is written out after them.",
        "html": drawn("rating", "four").replace(`role="group"`, `data-rating role="group"`) + "\n" + RATING_SCRIPT,
        "use": ["Name each star for what it means, so a screen reader says Very good, not 4.", "Write the score after the stars."],
        "avoid": ["A rating for a choice between words; use a choice group.", "More than five or so stars; use a slider."],
    },
    {
        "slug": "meter", "since": "0.34.0", "name": "Meter", "icon": "ph-gauge", "group": "Status",
        "summary": "A measure within a known range, drawn with the native <code>&lt;meter&gt;</code>. Its fill turns from green to amber to red as the value crosses the range's <code>low</code> and <code>high</code> marks, by which side <code>optimum</code> says is good.",
        "html": `<div class="flex flex-col gap-4 max-w-form">
${drawn("meter", "storage")}
${drawn("meter", "full")}
${drawn("meter", "good")}
</div>`,
        "use": ["Set low, high and optimum, so the colour says whether the value is good.", "Write the value out beside the label (38 of 50 GB)."],
        "avoid": ["A meter for a task moving toward done; use a progress bar."],
    },
    {
        "slug": "split", "since": "0.34.0", "name": "Resizable split", "icon": "ph-columns", "group": "Layout",
        "summary": "Two panes side by side with a handle between them that resizes them: drag it, or focus it and press Left and Right (Home and End go to the limits). The start pane's width is a share of the whole (<code>--w</code>), kept between a minimum and a maximum.",
        "html": _split(),
        "use": ["Keep a minimum share, so neither pane can vanish.", "Name the handle for the pane it resizes (Resize the file list)."],
        "avoid": ["A split on a phone; stack the panes, or open the second in a drawer."],
    },
]);
