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

import { fields } from "./examples-fields.mjs";
import { choices } from "./examples-choices.mjs";
import { dates } from "./examples-dates.mjs";
import { numbers } from "./examples-numbers.mjs";
import { media } from "./examples-media.mjs";
import { inputs } from "./examples-inputs.mjs";
import { overlays } from "./examples-overlays.mjs";
import { popups } from "./examples-popups.mjs";
import { wayfinding } from "./examples-wayfinding.mjs";
import { navigation } from "./examples-navigation.mjs";
import { composites } from "./examples-composites.mjs";
import { agentToolbar, conversation, modelPicker } from "./examples-conversation.mjs";
import { evidence } from "./examples-evidence.mjs";
import { activity } from "./examples-activity.mjs";
import { status } from "./examples-status.mjs";
import { feedback } from "./examples-feedback.mjs";
import { layout } from "./examples-layout.mjs";
import { data } from "./examples-data.mjs";
import { content } from "./examples-content.mjs";
import { graphics } from "./examples-graphics.mjs";
import { gallery } from "./examples-gallery.mjs";
import { playback } from "./examples-playback.mjs";

const groups = [
  fields, choices, dates, numbers, media, inputs, overlays, popups,
  wayfinding, navigation, composites, conversation, evidence, activity,
  status, feedback, layout, data, content, graphics, gallery, playback,
];
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");

export const BTN = "inline-flex items-center justify-center h-8 px-cap rounded-sm";
export const BTN_PRIMARY = `${BTN} state border border-transparent bg-neutral-12 fg-neutral-1 text-base font-medium cursor-pointer`;
export const TEXT_TRIGGER = "inline-flex items-center gap-0.5 h-8 px-0 rounded-xs border-0 bg-transparent fg-neutral-11 hover:fg-neutral-12 disabled:fg-neutral-11 text-base cursor-pointer";
export const BTN_SECONDARY = `${BTN} state border border-transparent bg-neutral-a2 fg-neutral-12 text-base font-medium cursor-pointer`;
export const FIELD = "h-8 px-cap rounded-sm border border-transparent hover:border-neutral-7 invalid:border-danger-7 bg-neutral-a2 text-base w-full";
export const BOX = "flex items-center gap-1 h-8 px-cap rounded-sm border border-transparent hover:border-neutral-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-a2 text-base cursor-text transition";
export const BARE = "grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12";
export const KBD = "inline-flex items-center justify-center h-6 min-w-6 px-1 rounded-2xs border border-neutral-6 bg-neutral-2 fg-neutral-11 text-sm font-mono";
export const NESTED_SELECT = "select-base w-fit shrink-0 h-6 ps-cap pe-0 rounded-xs border border-transparent bg-transparent hover:bg-neutral-4 active:bg-neutral-5 fg-neutral-12 text-base cursor-pointer";
export const NESTED_ICON = "inline-flex items-center justify-center size-6 p-0 rounded-xs state border border-transparent bg-transparent fg-neutral-11 hover:fg-neutral-12 cursor-pointer";
export const CARD = "p-6 rounded-md bg-neutral-1 border border-neutral-6";
export const MENU_ITEM = "flex items-center h-8 px-cap border border-transparent rounded-sm no-underline text-base fg-neutral-12 hover:bg-neutral-4 active:bg-neutral-5 selected:bg-neutral-12 selected:fg-neutral-1";

export const GHOST_ICON = "inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent fg-neutral-11 cursor-pointer hover:fg-neutral-12";

// Components drawn from their contracts: the snippet is the contract's example rendered by packages/components/lib/render.mjs, so the
// markup lives once, in the contract, and the docs, the A2UI catalog and the runtime draw the same thing.
let _DRAWN = null;
const byPage = new Map();

function loadDrawings() {
  if (_DRAWN == null) {
    const read = (d) => readdirSync(join(ROOT, d)).filter((n) => n.endsWith(".json")).map((n) => JSON.parse(readFileSync(join(ROOT, d, n), "utf8")));
    const byId = {};
    _DRAWN = {};
    for (const c of read("packages/components/components")) {
      byId[c.id] = c;
      if (c.docs !== "none") byPage.set(c.docs ?? c.id, c);
      _DRAWN[c.id] = Object.fromEntries((c.examples || []).map((x) => [x.id, render(c, x.props)]));
    }
    _DRAWN._patterns = Object.fromEntries(read("packages/patterns/patterns").map((p) => [p.id, renderTree(p.tree, byId, { prefix: "doc-" + p.id + "-", data: p.data || {} })]));
  }
}

// The markup of contract cid's example eid, drawn by packages/components/lib/render.mjs; with no eid, pattern cid's tree.
export function drawn(cid, eid = null) {
  loadDrawings();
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
      <div class="flex items-center min-h-8 ps-0 pe-cap py-1 border border-transparent"><span class="icon size-8 p-1.5 -ms-px -my-1.5" aria-hidden="true"></span><p class="text-base fg-neutral-11 whitespace-pre-line">${detail}</p></div>` : "");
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

// The 1.12.0 bundle handles arrows and toggles. Give its static examples one Tab stop
// until a release includes the runtime's roving focus. Local controls already set it.
function rove(bar) {
  if (bar.querySelector('button[tabindex="0"]')) return;
  const tools = [...bar.querySelectorAll("button:not([disabled])")];
  function select(tool) {
    for (const button of tools) button.tabIndex = button === tool ? 0 : -1;
  }
  select(tools[0]);
  bar.addEventListener("focusin", e => {
    if (tools.includes(e.target)) select(e.target);
  });
}

export const TOOLBAR_SCRIPT = CONTROLS_SCRIPT.replace("</script>", `${rove}
for (const bar of document.querySelectorAll("[role=toolbar]")) rove(bar);
</script>`);

export const AGENT_TOOLBARS = `<script>
document.currentScript.previousElementSibling.querySelectorAll("[role=toolbar]").forEach(${agentToolbar});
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
  (${modelPicker})(form);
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
    <button class="inline-flex items-center h-8 ps-0 pe-cap shrink-0 rounded-sm state border border-transparent bg-transparent fg-neutral-11 hover:fg-neutral-12 text-base cursor-pointer" type="button" popovertarget="${ident}-context" aria-haspopup="dialog" aria-label="Context: ${CONTEXT.filter((c) => c[3]).length} of ${CONTEXT.length} sources on" data-context><i class="icon ph ph-stack size-8 p-1.5 -ms-px" aria-hidden="true"></i><span class="font-medium tabular-nums" data-context-count>${CONTEXT.filter((c) => c[3]).length}</span></button>
    <div id="${ident}-context" popover role="dialog" aria-labelledby="${ident}-context-title" class="anchor-bottom w-80 max-w-screen p-inset rounded-md bg-neutral-1 border border-neutral-3 shadow-lg">
      <div class="px-cap rounded-sm pt-3 pb-1"><span class="text-lg font-semibold" id="${ident}-context-title">Context</span></div>${CONTEXT.map(([icon, label, what, on], k) => `
      <label class="flex flex-col gap-0.5 px-cap rounded-sm py-2 fg-neutral-12 hover:fg-accent-1-11 cursor-pointer transition-colors">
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
  <textarea id="${ident}" rows="2" class="px-cap py-4 border-0 bg-transparent resize-none field-sizing-content outline-0 text-base w-full" aria-label="Message" placeholder="How can I help you today?"${off}>${value}</textarea>
  <div class="flex flex-wrap items-center gap-3 px-2 pb-2 select-none" role="toolbar" aria-label="Message actions">
    <button class="${round_} bg-transparent fg-neutral-11 hover:fg-neutral-12" type="button" aria-label="Attach"><i class="icon ph ph-plus size-6"></i></button>${picker}
    <span class="grow"></span>
    <button class="inline-flex items-center gap-0.5 h-8 px-0 rounded-xs border-0 bg-transparent fg-neutral-11 hover:fg-neutral-12 disabled:fg-neutral-11 text-base cursor-pointer" type="button" popovertarget="${ident}-models" aria-haspopup="listbox"${off}><span class="font-medium" data-chosen>Balanced model</span></button>
    <div id="${ident}-models" popover class="anchor-bottom-end w-fit p-inset rounded-md bg-neutral-1 border border-neutral-3 shadow-lg">
      <span class="block px-cap rounded-sm pt-3 pb-1 text-sm fg-neutral-11" id="${ident}-models-head">Model</span>
      <div class="flex flex-col gap-inset" role="listbox" aria-labelledby="${ident}-models-head">
        <button class="flex items-center justify-between h-8 ps-cap pe-0 rounded-sm state border border-transparent bg-transparent fg-neutral-12 text-base text-start cursor-pointer selected:bg-neutral-12 selected:fg-neutral-1" type="button" role="option" data-value="Balanced model" aria-selected="true"><span>Balanced model</span><i class="icon ph ph-check size-8 p-1.5 -me-px" data-check aria-hidden="true"></i></button>
        <button class="flex items-center justify-between h-8 ps-cap pe-0 rounded-sm state border border-transparent bg-transparent fg-neutral-12 text-base text-start cursor-pointer selected:bg-neutral-12 selected:fg-neutral-1" type="button" role="option" data-value="Fast model" aria-selected="false"><span>Fast model</span><i class="icon ph ph-check invisible size-8 p-1.5 -me-px" data-check aria-hidden="true"></i></button>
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
  return contextFrame(target, id === "canvas" ? "Canvas actions" : "Layer actions", html);
}

export function contextFrame(target, label, html) {
  return `<div class="flex flex-col items-start gap-3">
  <button type="button" popovertarget="${target}" aria-haspopup="menu" class="${BTN_SECONDARY}"><span>${label}</span></button>
  <div class="w-full">${html}</div>
</div>`;
}

export function detailsFrame(html) {
  return `<div class="group inline-block">
  ${html}
  <div id="doc-file-details" popover class="anchor-bottom w-fit p-inset rounded-md bg-neutral-1 border border-neutral-3 shadow-lg">
    <p class="p-3 text-base">Report.pdf · 12 KB</p>
  </div>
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
        "summary": "Starts an action. One control height tall by default, with a small and a large size beside it. Start with <code>h-8 px-cap rounded-sm</code>. An icon is a square cell as tall as the button (<code>size-8</code>), so the side it sits on has no padding (<code>ps-0</code>) and there is no gap: its padding step picks the glyph (<code>p-1.5</code>, 20px at a 16px base).",
        "html": `<div class="flex flex-wrap items-center gap-3">
  <button type="button" class="inline-flex items-center justify-center h-8 px-cap rounded-sm state border border-transparent bg-neutral-12 fg-neutral-1 text-base font-medium cursor-pointer"><span>Save changes</span></button>
  <button type="button" class="inline-flex items-center justify-center h-8 ps-0 pe-cap rounded-sm state border border-transparent bg-neutral-a2 fg-neutral-12 text-base font-medium cursor-pointer"><i class="icon ph ph-download-simple size-8 p-1.5 -ms-px" aria-hidden="true"></i><span>Export</span></button>
  <button type="button" class="inline-flex items-center justify-center h-8 px-cap rounded-sm state border border-transparent bg-transparent fg-neutral-12 text-base font-medium cursor-pointer"><span>Cancel</span></button>
  <button type="button" class="inline-flex items-center justify-center h-8 ps-0 pe-cap rounded-sm state border border-transparent bg-danger-9 fg-danger-contrast text-base font-medium cursor-pointer"><i class="icon ph ph-trash size-8 p-1.5 -ms-px" aria-hidden="true"></i><span>Delete</span></button>
</div>`,
        "examples": [
            {"id": "showcase", "label": "Button showcase",
             "summary": 'Fit keeps the first six buttons at their natural widths. Fill adds <code>w-full</code> to each button in the grid. Compare Preview, Send and Save. Each exposed text edge gets one third of the height plus one third of the curve-adjusted radius. A 32px button with square corners gets 10.67px per side. A pill gets 16px. An icon fills a square at the edge with <code>ps-0</code> or <code>pe-0</code> on the button. The cell supplies the space beside the label. With <code>justify-between</code>, any extra width goes between the label and icon. Try File details to open a preview.',
             "html": `<div class="@container flex flex-col gap-4">
  <div class="flex flex-col gap-3">
    <div data-button-width class="inline-flex items-center w-fit h-8 rounded-sm border-2 border-transparent bg-neutral-a2" role="group" aria-label="Button width">
      <button type="button" value="fit" aria-pressed="true" class="inline-flex items-center h-full px-cap rounded-inner border-0 state bg-transparent pressed:bg-neutral-12 fg-neutral-11 hover:fg-neutral-12 pressed:fg-neutral-1 text-base font-medium cursor-pointer"><span>Fit</span></button>
      <button type="button" value="fill" aria-pressed="false" class="inline-flex items-center h-full px-cap rounded-inner border-0 state bg-transparent pressed:bg-neutral-12 fg-neutral-11 hover:fg-neutral-12 pressed:fg-neutral-1 text-base font-medium cursor-pointer"><span>Fill</span></button>
    </div>
    <div data-button-examples class="flex flex-wrap gap-3 grid-cols-1 @xl:grid-cols-3">
      <div>
        <button type="button" class="inline-flex items-center justify-between h-8 ps-0 pe-cap rounded-sm state border border-transparent bg-neutral-a2 fg-neutral-12 text-base font-medium cursor-pointer">
          <i class="icon ph ph-eye size-8 p-1.5 -ms-px" aria-hidden="true"></i>
          <span>Preview</span>
        </button>
      </div>
      <div>
        <button type="button" class="inline-flex items-center justify-between h-8 ps-cap pe-0 rounded-sm state border border-neutral-6 bg-transparent fg-neutral-12 text-base font-medium cursor-pointer">
          <span>Send</span>
          <i class="icon ph ph-paper-plane-tilt size-8 p-2 -me-px" aria-hidden="true"></i>
        </button>
      </div>
      <div>
        <button type="button" class="inline-flex items-center justify-center h-8 px-cap rounded-sm state border border-transparent bg-neutral-12 fg-neutral-1 text-base font-medium cursor-pointer"><span>Save</span></button>
      </div>
      <div>
        <button type="button" class="inline-flex items-center justify-between h-8 ps-0 pe-cap rounded-sm state border border-transparent bg-accent-1-9 fg-accent-1-contrast text-base font-medium cursor-pointer">
          <i class="icon ph ph-copy size-8 p-1.5 -ms-px" aria-hidden="true"></i>
          <span>Copy link</span>
        </button>
      </div>
      <div>
        <button type="button" class="inline-flex items-center justify-between h-8 ps-0 pe-cap rounded-sm state border border-transparent bg-accent-1-9 fg-accent-1-contrast text-base font-medium cursor-pointer">
          <i class="icon ph ph-user-plus size-8 p-1.5 -ms-px" aria-hidden="true"></i>
          <span>Send invite</span>
        </button>
      </div>
      <div>
        <button type="button" class="inline-flex items-center justify-between h-8 max-w-full ps-cap pe-0 rounded-sm state border border-transparent bg-neutral-a2 fg-neutral-12 text-base font-medium cursor-pointer">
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
    <div class="flex flex-col gap-3">
      <div role="group" aria-label="Text only" class="flex flex-wrap items-center gap-3">
        ${["sm", "md", "lg"].map(size => drawnWith("button", { label: "Add", size })).join("\n        ")}
      </div>
      <div role="group" aria-label="Leading icon" class="flex flex-wrap items-center gap-3">
        ${["sm", "md", "lg"].map(size => drawnWith("button", { label: "Add", icon: "plus", size })).join("\n        ")}
      </div>
    </div>
  </div>
  <div class="flex flex-col gap-2">
    <span class="text-sm font-medium fg-neutral-11">Pill, rounded and square corners</span>
    <div class="flex flex-wrap items-center gap-3">
      <button type="button" class="inline-flex items-center justify-between h-8 ps-0 pe-cap rounded-full state border border-transparent bg-neutral-12 fg-neutral-1 text-base font-medium cursor-pointer"><i class="icon ph ph-user-plus size-8 p-1.5 -ms-px" aria-hidden="true"></i><span>Invite</span></button>
      ${drawnWith("button", { label: "Copy link", icon: "link", tone: "soft" })}
      <button type="button" class="inline-flex items-center justify-between h-8 ps-cap pe-0 rounded-none state border border-neutral-6 bg-transparent fg-neutral-12 text-base font-medium cursor-pointer"><span>Send</span><i class="icon ph ph-paper-plane-tilt size-8 p-2 -me-px" aria-hidden="true"></i></button>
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
  <button type="button" class="inline-flex items-center justify-center h-8 px-cap rounded-sm state border border-transparent bg-accent-1-9 fg-accent-1-contrast text-base font-medium cursor-pointer"><span>Start free</span></button>
  <button type="button" class="inline-flex items-center justify-center h-8 px-cap rounded-sm state border border-transparent bg-transparent fg-neutral-12 text-base font-medium cursor-pointer"><span>See the plans</span></button>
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
             "summary": "Use <code>h-full aspect-square</code> to fit Close inside the toolbar’s 2 px inset. Only the toolbar needs <code>controls()</code> for arrow keys. Tab leaves the toolbar. Connect the commands to your app.",
             "html": `<div class="inline-flex h-8 rounded-sm border-2 border-transparent bg-neutral-a2" role="toolbar" aria-label="Table tools">
  <button type="button" class="inline-flex items-center h-full ps-1 pe-cap gap-0.5 rounded-inner state border-0 bg-transparent fg-neutral-12 text-base font-medium cursor-pointer"><i aria-hidden="true" class="icon ph-bold ph-funnel p-0.5"></i><span>Filter</span></button>
  <button type="button" class="inline-flex items-center h-full ps-1 pe-cap gap-0.5 rounded-inner state border-0 bg-transparent fg-neutral-12 text-base font-medium cursor-pointer"><i aria-hidden="true" class="icon ph-bold ph-sort-ascending p-0.5"></i><span>Sort</span></button>
  <span class="mx-1 my-2 border-s border-neutral-2" aria-hidden="true"></span>
  <button type="button" class="inline-flex items-center justify-center h-full aspect-square p-0 rounded-inner state border-0 bg-transparent fg-neutral-11 cursor-pointer hover:fg-neutral-12" aria-label="Close"><i aria-hidden="true" class="icon ph-bold ph-x p-0.5"></i></button>
</div>
${TOOLBAR_SCRIPT}`},
        ],
        "use": ["Name the action with <code>aria-label</code>, such as Settings or Add.", "Match the height of neighboring buttons. Inside a toolbar, fit the icon button to the inner height."],
        "avoid": ["An unfamiliar symbol that needs an explanation. Put the action in a visible label."],
    },
    {
        "slug": "text-trigger", "since": "0.27.0", "name": "Text trigger", "icon": "ph-caret-circle-down", "group": "Actions",
        "summary": "Show details in a popover when a reader needs a quick answer without leaving the page.",
        "html": detailsFrame(drawnWith("text-trigger", { label: "File details", controls: "doc-file-details" })),
        "examples": [
            {"id": "parts", "label": "Icon, detail and disabled",
             "summary": "Open each label to see which caret turns. Match each popovertarget to its panel ID and wrap each pair in a separate group. The disabled trigger skips keyboard focus.",
             "html": `<div class="flex flex-wrap items-center gap-8">
  <div class="group inline-block">
    ${drawnWith("text-trigger", { label: "Filters", icon: "funnel", controls: "doc-filters" })}
    <div id="doc-filters" popover class="anchor-bottom w-fit p-inset rounded-md bg-neutral-1 border border-neutral-3 shadow-lg">
      <p class="p-3 text-base">PDF files edited today</p>
    </div>
  </div>
  <div class="group inline-block">
    ${drawnWith("text-trigger", { label: "Balanced model", detail: "High", controls: "doc-model" })}
    <div id="doc-model" popover class="anchor-bottom w-fit p-inset rounded-md bg-neutral-1 border border-neutral-3 shadow-lg">
      <p class="p-3 text-base">High reasoning effort</p>
    </div>
  </div>
  ${drawn("text-trigger", "disabled")}
</div>`},
        ],
        "use": ["Use a text trigger for details that belong beside a label, such as a file’s size or a filter’s current value.", "Line up the label with nearby text. Keep the full button height so the label stays easy to press."],
        "avoid": ["Use Button for an immediate command such as Save. Use Link to take someone to a file or page.", "Leave space between adjacent triggers so each label reads as a separate control."],
    },
    {
        "slug": "segmented", "since": "0.6.0", "name": "Segmented control", "icon": "ph-squares-four", "group": "Actions",
        "summary": "A set of mutually exclusive options. The pressed segment is styled by <code>aria-pressed</code>, not by a class.",
        "html": `<div class="inline-flex items-center w-fit h-8 rounded-sm border-2 border-transparent bg-neutral-a2" role="group" aria-label="Range">
  <button aria-pressed="true" class="inline-flex items-center h-full px-cap rounded-inner border-0 bg-transparent hover:bg-neutral-4 active:bg-neutral-5 hover:fg-neutral-12 pressed:bg-neutral-12 fg-neutral-11 pressed:fg-neutral-1 text-base font-medium cursor-pointer"><span>Day</span></button>
  <button aria-pressed="false" class="inline-flex items-center h-full px-cap rounded-inner border-0 bg-transparent hover:bg-neutral-4 active:bg-neutral-5 hover:fg-neutral-12 pressed:bg-neutral-12 fg-neutral-11 pressed:fg-neutral-1 text-base font-medium cursor-pointer"><span>Week</span></button>
  <button aria-pressed="false" class="inline-flex items-center h-full px-cap rounded-inner border-0 bg-transparent hover:bg-neutral-4 active:bg-neutral-5 hover:fg-neutral-12 pressed:bg-neutral-12 fg-neutral-11 pressed:fg-neutral-1 text-base font-medium cursor-pointer"><span>Month</span></button>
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
        "summary": "Show an item’s status in a word or two.",
        "use": [
            "Keep the label short enough to fit on one line. Place it beside the item it describes.",
            "Use the same words and icons for the same states throughout a list. Save the solid fill for a state that needs attention.",
        ],
        "avoid": [
            "A badge has no action. Use a button to change a filter.",
            "Use a tag for a category someone assigns.",
        ],
    },
    {
        "slug": "alert", "since": "0.6.0", "name": "Alert", "icon": "ph-warning-circle", "group": "Status",
        "summary": "Explain a change or a problem near the task it affects.",
        "examples": [
            {"id": "single-line", "label": "One line",
             "summary": "One sentence, no title: the alert takes a field's height and padding (py-3, ps-3 at the icon edge) and the titled alert's corner (rounded-md) and the large icon size, so it lines up with the controls around it.",
             "html": `<div class="flex items-center gap-3 p-3 rounded-md border border-success-6 bg-success-3 max-w-form" role="status">
  <i class="icon ph ph-check-circle fg-success-11 size-6"></i>
  <span class="text-base fg-success-12">Payment received.</span>
</div>`},
            {"id": "titled", "label": "Title, detail and actions",
             "summary": "This static example lines up the detail with the title. The icon and gap take nine spacing units, so the detail starts at <code>ps-9</code>. Connect the buttons to your app.",
             "html": `<div class="flex flex-col gap-1 p-3 rounded-md border border-danger-6 bg-danger-3 max-w-form" role="alert">
  <div class="flex items-center gap-3">
    <i class="icon ph ph-warning-octagon fg-danger-11 size-6"></i>
    <span class="text-lg font-semibold fg-danger-12">Deployment failed</span>
  </div>
  <p class="ps-9 text-base fg-danger-11">The build stopped at step 4 of 6.</p>
  <div class="flex flex-wrap justify-end gap-3 pt-2">
    <button class="inline-flex items-center h-8 px-cap rounded-sm state border border-transparent bg-danger-9 fg-danger-contrast text-base font-medium cursor-pointer"><span>View logs</span></button>
    <button class="inline-flex items-center h-8 px-cap rounded-sm state border border-transparent bg-danger-a3 fg-danger-11 hover:fg-danger-12 text-base font-medium cursor-pointer"><span>Dismiss</span></button>
  </div>
</div>`},
        ],
        "use": [
            "Include the outcome in the text. Choose the icon and tone separately to match it.",
            "For live updates, put an empty <code>role=\"status\"</code> region on the page before you insert the message. Keep focus on the task.",
            "Reserve <code>role=\"alert\"</code> for urgent errors. Changing the tone to danger leaves the role set to status.",
        ],
        "avoid": [
            "Combine related updates so readers have one clear next step.",
            "For a brief confirmation after an action, use a toast.",
        ],
    },
    {
        "slug": "toast", "since": "0.6.0", "name": "Toast", "icon": "ph-bell-ringing", "group": "Status",
        "summary": "Confirm an action and offer a way to undo it.",
        "examples": [
            {"id": "timed", "label": "One that closes by itself",
             "summary": "Toasts gather in a corner, newest at the bottom, each with a close button. This script gives each its time (6 seconds) and stops the clock while the pointer or the focus is on any of them; Escape closes the newest. In a surface the A2UI runtime keeps the time of a toast with <code>seconds</code> the same way; the corner and Escape are the page's.",
             "html": `<button type="button" id="show-toast" class="inline-flex items-center h-8 px-cap rounded-sm state border border-transparent bg-neutral-a2 fg-neutral-12 text-base font-medium cursor-pointer"><span>Show toast</span></button>
<ol id="toasts" role="list" aria-label="Notifications" class="fixed bottom-4 end-4 z-50 flex flex-col items-end gap-2 m-0 p-0 list-none"></ol>
<template id="toast">
  <li class="flex items-center gap-3 p-3 w-fit rounded-md bg-neutral-12 fg-neutral-1 shadow-lg" role="status">
    <i class="icon ph ph-check-circle fg-success-9 size-6"></i>
    <span class="text-base fg-neutral-1">Changes saved</span>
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
document.getElementById("show-toast").onclick = () => toast("Changes saved");
</script>`},
            {"id": "stack", "label": "A stack",
             "summary": `This static example shows how several toasts sit in one list at the end edge, newest at the bottom, a small gap apart (<code>gap-2</code>), each its own width. An error takes <code>role="alert"</code>; the others stay <code>status</code>.`,
             "html": `<ol role="list" aria-label="Notifications" class="flex flex-col items-end gap-2">
    <li class="flex items-center gap-3 p-3 w-fit rounded-md bg-neutral-12 fg-neutral-1 shadow-lg" role="alert">
      <i class="icon ph ph-x-circle fg-danger-9 size-6"></i>
      <span class="text-base fg-neutral-1">Upload failed</span>
      <button class="inline-flex items-center h-8 px-cap rounded-sm state border border-transparent bg-neutral-1 fg-neutral-12 text-base font-medium cursor-pointer"><span>Retry</span></button>
    </li>
    <li class="flex items-center gap-3 p-3 w-fit rounded-md bg-neutral-12 fg-neutral-1 shadow-lg" role="status">
      <i class="icon ph ph-info fg-info-9 size-6"></i>
      <span class="text-base fg-neutral-1">Export started</span>
    </li>
    <li class="flex items-center gap-3 p-3 w-fit rounded-md bg-neutral-12 fg-neutral-1 shadow-lg" role="status">
      <i class="icon ph ph-check-circle fg-success-9 size-6"></i>
      <span class="text-base fg-neutral-1">Changes saved</span>
      <button class="inline-flex items-center h-8 px-cap rounded-sm state border border-transparent bg-neutral-1 fg-neutral-12 text-base font-medium cursor-pointer"><span>Undo</span></button>
    </li>
</ol>`},
            {"id": "detail", "label": "Title, detail and action",
             "summary": "This static example shows the icon, title, detail, actions and dismiss button. Connect the buttons to your app. <code>items-start</code> keeps the icon and dismiss on the title's line however the text wraps (the icon box and the title's line are both one slot tall). The toast pads <code>p-3</code> on every side and the dismiss nests its corner with <code>rounded-inner</code>.",
             "html": `<div class="flex flex-col gap-2 max-w-form">
  <div class="flex items-start gap-3 p-3 rounded-md bg-neutral-12 fg-neutral-1 shadow-lg" role="status">
    <i class="icon ph ph-check-circle fg-success-9 size-6"></i>
    <div class="grow min-w-0 flex flex-col gap-1">
      <span class="text-lg font-medium fg-neutral-1">Invite sent</span>
      <span class="text-sm fg-neutral-8">grace@example.com can now join the workspace.</span>
      <div class="flex gap-1 pt-1"><button class="inline-flex items-center h-8 px-cap rounded-sm state border border-transparent bg-neutral-1 fg-neutral-12 text-base font-medium cursor-pointer"><span>Undo</span></button></div>
    </div>
    <button class="inline-flex items-center justify-center size-6 p-0 shrink-0 rounded-inner state border-0 bg-transparent fg-neutral-8 cursor-pointer hover:fg-neutral-12" aria-label="Dismiss"><i class="icon ph-bold ph-x p-0.5"></i></button>
  </div>
  <div class="flex items-start gap-3 p-3 rounded-md bg-neutral-12 fg-neutral-1 shadow-lg" role="status">
    <i class="icon ph ph-x-circle fg-danger-9 size-6"></i>
    <div class="grow min-w-0 flex flex-col gap-1">
      <span class="text-lg font-medium fg-neutral-1">Upload failed</span>
      <span class="text-sm fg-neutral-8">report.pdf is over the 10 MB limit.</span>
      <div class="flex gap-1 pt-1"><button class="inline-flex items-center h-8 px-cap rounded-sm state border border-transparent bg-neutral-1 fg-neutral-12 text-base font-medium cursor-pointer"><span>Retry</span></button></div>
    </div>
    <button class="inline-flex items-center justify-center size-6 p-0 shrink-0 rounded-inner state border-0 bg-transparent fg-neutral-8 cursor-pointer hover:fg-neutral-12" aria-label="Dismiss"><i class="icon ph-bold ph-x p-0.5"></i></button>
  </div>
</div>`},
        ],
        "use": [
            "Show the message once the action succeeds. Leave focus on the control that started it.",
            "Keep any action short. Allow enough time to reach it and pause dismissal while the pointer or keyboard focus is inside.",
            "The A2UI runtime handles closing and timing. If you render HTML directly, wire the buttons and any timer in your own script.",
        ],
        "avoid": [
            "Keep instructions and errors that require a fix near the relevant field or task. An alert can stay there until the problem is resolved.",
            "Offer another way to reach any action that disappears with the message.",
        ],
    },
    {
        "slug": "text-field", "since": "0.6.0", "name": "Text field", "icon": "ph-textbox", "group": "Forms",
        "summary": "Collect one line of text with a visible label, an optional icon and a hint or error.",
        "examples": [
            {"id": "slots", "label": "Slots",
             "summary": "Five slots, always in this order: leading icon, prefix, input, suffix, trailing. Any of them can be left out. An icon or a nested control at either end sits one margin from the edge, the same as in a button.",
             "html": `<div class="flex flex-col gap-4 max-w-form">
  <div class="flex flex-col gap-2">
    <label for="doc-user" class="text-sm font-semibold">Username <span class="fg-neutral-11">· leading icon</span></label>
    <div class="flex items-center gap-1 h-8 ps-0 pe-cap rounded-sm border border-transparent hover:border-neutral-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-a2 text-base cursor-text transition">
      <i class="icon ph ph-at fg-neutral-11 size-8 p-1.5 -ms-px -me-1" aria-hidden="true"></i>
      <input id="doc-user" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12" autocomplete="username" spellcheck="false" placeholder="ada">
    </div>
  </div>
  <div class="flex flex-col gap-2">
    <label for="doc-site" class="text-sm font-semibold">Website <span class="fg-neutral-11">· prefix</span></label>
    <div class="flex items-center gap-1 h-8 px-cap rounded-sm border border-transparent hover:border-neutral-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-a2 text-base cursor-text transition">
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
    <div class="flex items-center gap-1 h-8 ps-cap pe-1 rounded-sm border border-transparent hover:border-neutral-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-a2 text-base cursor-text transition">
      <span class="fg-neutral-8" aria-hidden="true">$</span>
      <input id="doc-amount" type="text" inputmode="decimal" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12 tabular-nums" placeholder="0.00">
      <select class="select-base w-fit shrink-0 h-6 ps-cap pe-0 rounded-xs border border-transparent bg-transparent hover:bg-neutral-4 active:bg-neutral-5 fg-neutral-12 text-base cursor-pointer" aria-label="Currency"><option>USD</option><option>EUR</option><option>GBP</option></select>
    </div>
  </div>
  <div class="flex flex-col gap-2">
    <label for="doc-phone" class="text-sm font-semibold">Phone <span class="fg-neutral-11">· leading select</span></label>
    <div class="flex items-center gap-1 h-8 ps-1 pe-cap rounded-sm border border-transparent hover:border-neutral-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-a2 text-base cursor-text transition">
      <select class="select-base w-fit shrink-0 h-6 ps-cap pe-0 rounded-xs border border-transparent bg-transparent hover:bg-neutral-4 active:bg-neutral-5 fg-neutral-12 text-base cursor-pointer" aria-label="Country code"><option>US +1</option><option>FI +358</option><option>GB +44</option></select>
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
    <div class="flex items-center gap-1 h-8 ps-0 pe-cap rounded-sm border border-transparent hover:border-neutral-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-a2 text-base cursor-text transition">
      <i class="icon ph ph-credit-card fg-neutral-11 size-8 p-1.5 -ms-px -me-1" aria-hidden="true"></i>
      <input id="doc-card" type="text" inputmode="numeric" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12 tabular-nums" autocomplete="cc-number" placeholder="1234 5678 9012 3456">
    </div>
  </div>
  <div class="flex flex-col gap-2">
    <label for="doc-start" class="text-sm font-semibold">Start date</label>
    <div class="flex items-center gap-1 h-8 ps-cap pe-1 rounded-sm border border-transparent hover:border-neutral-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-a2 text-base cursor-text transition">
      <input id="doc-start" type="date" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12 tabular-nums" value="2027-03-01">
    </div>
  </div>
  <div class="flex flex-col gap-2">
    <label for="doc-time" class="text-sm font-semibold">Meeting time</label>
    <div class="flex items-center gap-1 h-8 ps-cap pe-1 rounded-sm border border-transparent hover:border-neutral-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-a2 text-base cursor-text transition">
      <input id="doc-time" type="time" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12 tabular-nums" value="09:30">
    </div>
  </div>
  <div class="flex flex-col gap-2">
    <label for="doc-weight" class="text-sm font-semibold">Weight</label>
    <div class="flex items-center gap-1 h-8 ps-0 pe-cap rounded-sm border border-transparent hover:border-neutral-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-a2 text-base cursor-text transition">
      <i class="icon ph ph-scales fg-neutral-11 size-8 p-1.5 -ms-px -me-1" aria-hidden="true"></i>
      <input id="doc-weight" type="text" inputmode="decimal" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12 tabular-nums" value="72.5">
      <span class="fg-neutral-8" aria-hidden="true">kg</span>
    </div>
  </div>
  <div class="flex flex-col gap-2">
    <label for="doc-discount" class="text-sm font-semibold">Discount</label>
    <div class="flex items-center gap-1 h-8 ps-0 pe-cap rounded-sm border border-transparent hover:border-neutral-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-a2 text-base cursor-text transition">
      <i class="icon ph ph-tag fg-neutral-11 size-8 p-1.5 -ms-px -me-1" aria-hidden="true"></i>
      <input id="doc-discount" type="number" min="0" max="100" step="5" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12 appearance-none tabular-nums" value="15">
      <span class="fg-neutral-8" aria-hidden="true">%</span>
    </div>
  </div>
  <div class="flex flex-col gap-2">
    <label for="doc-quantity" class="text-sm font-semibold">Quantity</label>
    <div class="flex items-center gap-1 h-8 ps-0 pe-cap rounded-sm border border-transparent hover:border-neutral-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-a2 text-base cursor-text transition">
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
    <div class="flex items-center gap-1 h-8 ps-0 pe-cap rounded-sm border border-transparent hover:border-neutral-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-a2 text-base cursor-text transition">
      <i class="icon ph ph-map-pin fg-neutral-11 size-8 p-1.5 -ms-px -me-1" aria-hidden="true"></i>
      <input id="doc-zip" type="text" inputmode="numeric" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12 tabular-nums" autocomplete="postal-code" placeholder="00100">
    </div>
  </div>
  <div class="flex flex-col gap-2">
    <label for="doc-duration" class="text-sm font-semibold">Duration</label>
    <div class="flex items-center gap-1 h-8 ps-0 pe-cap rounded-sm border border-transparent hover:border-neutral-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-a2 text-base cursor-text transition">
      <i class="icon ph ph-timer fg-neutral-11 size-8 p-1.5 -ms-px -me-1" aria-hidden="true"></i>
      <input id="doc-duration" type="number" min="0" step="15" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12 appearance-none tabular-nums" value="45">
      <span class="fg-neutral-8" aria-hidden="true">min</span>
    </div>
  </div>
  <div class="flex flex-col gap-2">
    <label for="doc-photo" class="text-sm font-semibold">Photo</label>
    <input id="doc-photo" type="file" accept="image/png,image/jpeg" aria-describedby="doc-photo-help">
    <span id="doc-photo-help" class="text-sm fg-neutral-11">Choose a PNG or JPEG. The file stays on this device.</span>
  </div>
</div>`},
            {"id": "states", "label": "States",
             "summary": "These examples show fixed states. The count and error text stay in place as you type. Try the email example above to see validation update.",
             "html": `<div class="grid grid-cols-1 md:grid-cols-2 gap-4">
  <div class="flex flex-col gap-2">
    <label for="doc-handle" class="text-sm font-semibold">Handle</label>
    <div class="flex items-center gap-1 h-8 ps-0 pe-cap rounded-sm border border-transparent hover:border-neutral-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-a2 text-base cursor-text transition">
      <i class="icon ph ph-at fg-neutral-11 size-8 p-1.5 -ms-px -me-1" aria-hidden="true"></i>
      <input id="doc-handle" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12" value="ada lovelace" pattern="[a-z0-9_]+" aria-invalid="true" aria-describedby="doc-handle-error">
    </div>
    <span id="doc-handle-error" class="text-sm fg-danger-11">Use lowercase letters, numbers and underscores.</span>
  </div>
  <div class="flex flex-col gap-2">
    <label for="doc-title" class="text-sm font-semibold">Title</label>
    <div class="flex items-center gap-1 h-8 ps-0 pe-cap rounded-sm border border-transparent hover:border-neutral-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-a2 text-base cursor-text transition">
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
    <div class="flex items-center h-8 ps-0 pe-cap rounded-sm border border-transparent hover:border-neutral-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-3 text-base cursor-not-allowed transition opacity-50">
      <i class="icon ph ph-armchair fg-neutral-11 size-8 p-1.5 -ms-px" aria-hidden="true"></i>
      <input id="doc-seat" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12" value="14C" disabled>
    </div>
  </div>
</div>`},
        ],
        "use": ["When someone needs to enter a single value, such as a name or email address.", "Match the input type and autocomplete value to the information you need. Give each input a unique ID so its label and hint point to it.", "Explain how to correct an error. The error replaces the hint and sets aria-invalid. Your app decides when to clear it."],
        "avoid": ["Using a placeholder as the only label. It disappears when someone starts typing.", "Squeezing a message into one line. Use a Textarea for longer answers.", "Passing disabled or readonly as component properties. Both examples use native HTML attributes on the input."],
    },
    {
        "slug": "password-field", "since": "1.7.0", "name": "Password field", "icon": "ph-password", "group": "Forms",
        "summary": "Mask a password and let people check it with a Show password button.",
        "use": ["When someone signs in, creates an account or changes a password and needs to check what they typed.", "Use current-password for a saved password and new-password for a replacement. Put any requirements in the hint.", "Keep the button’s name stable. The controls script updates aria-pressed when the password is visible and hides it again on form submission."],
        "avoid": ["Blocking paste or autofill. Both help people use password managers.", "Putting a real password in the example or the page source.", "Using a password field for a verification code. Use One-time code for a code made of digits."],
    },
    {
        "slug": "select", "since": "0.6.0", "name": "Select", "icon": "ph-list-dashes", "group": "Forms",
        "summary": "Choose one value from a fixed list in a native picker.",
        "examples": [
            {"id": "groups", "label": "Groups",
             "summary": `<code>&lt;optgroup&gt;</code> names a group, <code>&lt;hr&gt;</code> draws a rule between groups, and <code>disabled</code> dims an option.`,
             "html": `<div class="flex flex-col gap-2 max-w-form">
  <label for="doc-model" class="text-sm font-semibold">Paper size</label>
  <select id="doc-model" class="select-base h-8 ps-cap pe-0 rounded-sm border border-transparent hover:border-neutral-7 invalid:border-danger-7 bg-neutral-a2 text-base w-full">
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
        "use": ["Use Select when people need one answer from a fixed list and can recognize it by name.", "Keep the label visible after selection. Give each select a unique ID and match the label to it.", "Use native HTML for option groups, dividers or individual disabled options. The component accepts a list of strings and can disable the whole field."],
        "avoid": ["For a few choices people need to compare, show radio buttons in a Choice group.", "If an answer outside the list is valid, offer suggestions with a Combobox."],
    },
    {
        "slug": "form-controls", "since": "0.6.0", "name": "Checkbox, radio and switch", "icon": "ph-toggle-right", "group": "Forms",
        "summary": "Compare a checkbox for an independent choice, a switch for an immediate setting and radio buttons for a single answer.",
        "html": `<div class="flex flex-col gap-3">
  <label class="inline-flex items-center gap-3 text-base cursor-pointer"><input type="checkbox" checked> Product updates</label>
  <label class="inline-flex items-center gap-3 text-base cursor-pointer"><input type="radio" name="doc-plan" checked> Team plan</label>
  <label class="inline-flex items-center gap-3 text-base cursor-pointer"><input type="radio" name="doc-plan"> Business plan</label>
  <label class="flex items-center justify-between gap-4 max-w-form text-base cursor-pointer"><span>Email me about mentions</span><input type="checkbox" role="switch" checked></label>
  <input type="range" class="max-w-form" value="60" aria-label="Volume">
</div>`,
        "examples": [
            {"id": "mixed", "label": "Select all",
             "summary": "A dash means some notifications are on. Set the indeterminate property in JavaScript each time the selection changes.",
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
        "use": ["Use a checkbox when each choice stands on its own, a switch when a change applies immediately and radio buttons when only one answer is allowed.", "Wrap each input in a label to make the text clickable. Space toggles a checkbox or switch. For radios, give the group a legend and use the arrow keys to change the selection."],
        "avoid": ["Avoid a switch when people must press Save to apply the change.", "Reserve the mixed state for a checkbox that summarizes a partial selection. Keep switches strictly on or off."],
    },
    {
        "slug": "card", "since": "0.6.0", "name": "Card", "icon": "ph-cards", "group": "Layout",
        "summary": "Group a title, short description and optional actions for one item.",
        "use": [
            "Choose the heading level from the surrounding page. The title keeps the same size at every level.",
            "Set <code>p-6</code> on the card. Keep lines in a text group close with <code>space-y-1</code> and separate groups with <code>space-y-4</code>.",
            "Give each action its own button or link. The card itself stays out of the Tab order.",
        ],
        "avoid": [
            "Keep one card per item. Use a heading or divider to separate details within it.",
        ],
    },
    {
        "slug": "tabs", "since": "0.6.0", "name": "Tabs", "icon": "ph-tabs", "group": "Navigation",
        "summary": "Show one panel at a time and use arrow keys to switch between related views.",
        "html": `<div class="flex gap-3 border-b border-neutral-2 overflow-x-auto" role="tablist">
  <button role="tab" aria-selected="true" class="inline-flex items-center h-8 ps-0 pe-cap border-t-0 border-x-0 border-b-4 border-transparent selected:border-neutral-8 bg-transparent fg-neutral-11 hover:fg-neutral-12 selected:fg-neutral-12 text-base font-medium cursor-pointer rounded-none"><i class="icon ph ph-user size-8 p-1.5"></i><span>Profile</span></button>
  <button role="tab" aria-selected="false" class="inline-flex items-center h-8 ps-0 pe-cap border-t-0 border-x-0 border-b-4 border-transparent selected:border-neutral-8 bg-transparent fg-neutral-11 hover:fg-neutral-12 selected:fg-neutral-12 text-base font-medium cursor-pointer rounded-none"><i class="icon ph ph-credit-card size-8 p-1.5"></i><span>Billing</span></button>
  <button role="tab" aria-selected="false" class="inline-flex items-center h-8 ps-0 pe-cap border-t-0 border-x-0 border-b-4 border-transparent selected:border-neutral-8 bg-transparent fg-neutral-11 hover:fg-neutral-12 selected:fg-neutral-12 text-base font-medium cursor-pointer rounded-none"><i class="icon ph ph-users size-8 p-1.5"></i><span>Members</span></button>
</div>`,
        "examples": [
            {"id": "links", "label": "Tab links",
             "summary": `When each tab is a page of its own, use links in a <code>&lt;nav&gt;</code>: the look is the same, read from <code>aria-current</code>, and the back button works.`,
             "html": `<nav class="flex gap-3 border-b border-neutral-2 overflow-x-auto" aria-label="Navigation components">
  <a href="c-tabs.html" aria-current="page" class="inline-flex items-center h-8 px-cap border-t-0 border-x-0 border-b-4 border-transparent current:border-neutral-8 bg-transparent fg-neutral-11 hover:fg-neutral-12 current:fg-neutral-12 text-base font-medium no-underline rounded-none">Tabs</a>
  <a href="c-tree.html" class="inline-flex items-center h-8 px-cap border-t-0 border-x-0 border-b-4 border-transparent current:border-neutral-8 bg-transparent fg-neutral-11 hover:fg-neutral-12 current:fg-neutral-12 text-base font-medium no-underline rounded-none">Tree</a>
  <a href="c-menubar.html" class="inline-flex items-center h-8 px-cap border-t-0 border-x-0 border-b-4 border-transparent current:border-neutral-8 bg-transparent fg-neutral-11 hover:fg-neutral-12 current:fg-neutral-12 text-base font-medium no-underline rounded-none">Menubar</a>
</nav>`},
        ],
        "use": [
            "Give each tab its own panel. Match <code>aria-controls</code> to the panel ID and <code>aria-labelledby</code> to the tab ID.",
            "Keep only the selected tab in the Tab order. The example script moves focus and updates both the selection and the visible panel.",
        ],
        "avoid": [
            "Loading a new page when someone presses an arrow key. Use links for separate URLs.",
            "Using tabs for a task that must be completed in order. Use steps.",
        ],
    },
    {
        "slug": "breadcrumbs", "since": "0.6.0", "name": "Breadcrumbs", "icon": "ph-caret-right", "group": "Navigation",
        "summary": "Link to the sections above the current page.",
        "use": [
            "List parents from broadest to nearest. Use the same names as the pages they open.",
            "Mark the current page with <code>aria-current=\"page\"</code> and leave it as plain text. Tab visits only the parent links. Enter opens the focused link.",
            "Hide decorative separators from screen readers with <code>aria-hidden=\"true\"</code>.",
        ],
        "avoid": [
            "A trail of recently visited pages can misrepresent the site hierarchy. Use the browser’s Back action for history.",
            "For views at the same level, use tabs.",
        ],
    },
    {
        "slug": "pagination", "since": "0.6.0", "name": "Pagination", "icon": "ph-dots-three", "group": "Navigation",
        "summary": "Jump to a page of results or move one page at a time.",
        "html": `<nav aria-label="Pagination" class="inline-flex items-center gap-1">
  <a href="#" class="inline-flex items-center justify-center size-8 p-0 shrink-0 state border border-transparent rounded-sm fg-neutral-11 no-underline hover:fg-neutral-12" aria-label="Previous"><i class="icon ph ph-caret-left size-8 p-2 -m-px"></i></a>
  <a href="#" class="inline-flex items-center justify-center size-8 p-0 shrink-0 border border-transparent rounded-sm fg-neutral-11 hover:bg-neutral-4 active:bg-neutral-5 hover:fg-neutral-12 current:bg-neutral-12 current:fg-neutral-1 no-underline text-base font-medium tabular-nums leading-none">2</a>
  <a href="#" aria-current="page" class="inline-flex items-center justify-center size-8 p-0 shrink-0 border border-transparent rounded-sm fg-neutral-11 hover:bg-neutral-4 active:bg-neutral-5 hover:fg-neutral-12 current:bg-neutral-12 current:fg-neutral-1 no-underline text-base font-medium tabular-nums leading-none">3</a>
  <a href="#" class="inline-flex items-center justify-center size-8 p-0 shrink-0 border border-transparent rounded-sm fg-neutral-11 hover:bg-neutral-4 active:bg-neutral-5 hover:fg-neutral-12 current:bg-neutral-12 current:fg-neutral-1 no-underline text-base font-medium tabular-nums leading-none">4</a>
  <a href="#" class="inline-flex items-center justify-center size-8 p-0 shrink-0 state border border-transparent rounded-sm fg-neutral-11 no-underline hover:fg-neutral-12" aria-label="Next"><i class="icon ph ph-caret-right size-8 p-2 -m-px"></i></a>
</nav>`,
        "use": [
            "Show the result range and total near the links. Give each number a name such as Page 2 and each arrow a label.",
            "Tab moves between links. Press Enter to open a page. If you replace results in place, move focus to the new results.",
            "The examples use fragment links so the results stay reachable without JavaScript. The component’s <code>pages</code> prop holds labels only. Connect its navigation events to your own results or supply real URLs in the markup.",
        ],
        "avoid": [
            "Omit Previous on the first page and Next on the last. Avoid wrapping around to the other end of a list.",
            "For a feed with no known last page, offer a Load more button.",
        ],
    },
    {
        "slug": "menu", "since": "0.6.0", "name": "Popover menu", "icon": "ph-list", "group": "Overlays",
        "summary": "Choose one value from a short list that opens beside a button.",
        "html": `<div class="group inline-block">
<button class="inline-flex items-center justify-center h-8 ps-0 pe-0 rounded-sm state border border-transparent bg-neutral-a2 fg-neutral-12 text-base font-medium cursor-pointer gap-1" popovertarget="doc-sort"><i class="icon ph ph-sort-ascending size-8 p-1.5 -ms-px -me-1"></i><span>Sort</span><i class="icon ph ph-caret-down transition group-open:rotate-180 size-8 p-2 -me-px -ms-1" aria-hidden="true"></i></button>
<div id="doc-sort" popover class="anchor-bottom w-fit p-inset rounded-md bg-neutral-1 border border-neutral-3 shadow-lg">
  <div class="flex flex-col gap-inset" role="listbox" aria-label="Sort by">
    <a href="#" class="flex items-center h-8 ps-0 pe-cap border border-transparent rounded-sm no-underline text-base fg-neutral-12 hover:bg-neutral-4 active:bg-neutral-5 selected:bg-neutral-12 selected:fg-neutral-1" role="option" aria-selected="true"><i class="icon ph ph-clock size-8 p-1.5 -ms-px"></i><span class="grow">Last edited</span></a>
    <a href="#" class="flex items-center h-8 ps-0 pe-cap border border-transparent rounded-sm no-underline text-base fg-neutral-12 hover:bg-neutral-4 active:bg-neutral-5 selected:bg-neutral-12 selected:fg-neutral-1" role="option" aria-selected="false"><i class="icon ph ph-text-aa size-8 p-1.5 -ms-px"></i><span class="grow">Name</span></a>
  </div>
</div>
</div>`,
        "use": ["Use a popover menu for one setting that can change while the page stays available.", "Give each option a distinct label. Its label is also its value.", "In these examples, open with Enter or Space, move with Up and Down and choose with Enter or Space. Escape or a click outside dismisses the list without changing the value."],
        "avoid": ["Use an Action menu for commands such as Rename and Delete. Use a Select to submit a value with a form.", "If several settings need attention together, use a Drawer or keep them on the page."],
    },
    {
        "slug": "dialog", "since": "0.6.0", "name": "Dialog", "icon": "ph-app-window", "group": "Overlays",
        "summary": "Pause work for one decision or a short task in a centered modal.",
        "examples": [
            {"id": "alert", "label": "Alert dialog",
             "summary": "Cancel takes focus first. Both buttons and Escape dismiss this example. In your app, close the dialog only after deletion succeeds.",
             "html": drawnWith("dialog", {
    id: "cx-dialog-alert",
    label: "Delete project…",
    title: "Delete project?",
    alert: true,
    children: ['<p class="text-base fg-neutral-11">This removes the project for everyone.</p>'],
    actions: [`<button class="${BTN} state border border-transparent bg-danger-9 fg-danger-contrast text-base font-medium cursor-pointer" type="button" commandfor="cx-dialog-alert" command="close"><span>Delete</span></button>`]
})},
        ],
        "use": ["Use a dialog when someone needs to finish or dismiss a short task before continuing.", "Give each dialog its own ID. The title names it, and the browser moves focus inside. Escape closes it and returns focus to the button that opened it.", "Reserve alert dialogs for urgent decisions. Put Cancel first and give the other button a specific verb such as Discard."],
        "avoid": ["Use a Drawer for a group of filters or settings that can occupy the edge of the screen. Both controls block the page.", "Use a popover for a detail people can dismiss by clicking elsewhere."],
    },
    {
        "slug": "accordion", "since": "0.6.0", "name": "Accordion", "icon": "ph-rows", "group": "Disclosure",
        "summary": "Let readers expand and collapse sections independently or keep one open at a time.",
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
        "use": [
            "Put a short, specific title in each summary. Enter and Space both open and close the section.",
            "Leave sections independent when people may want to compare answers. Give each exclusive group a unique name on the page.",
        ],
        "avoid": [
            "Hiding required instructions or an error message inside a closed section.",
        ],
    },
    {
        "slug": "avatar", "since": "0.6.0", "name": "Avatar and group", "icon": "ph-user-circle", "group": "Data display",
        "summary": "Initials on a solid, charcoal or an accent, one control height square; a group overlaps them.",
        "examples": [
            {"id": "picture", "label": "Picture",
             "summary": `The picture sits over the initials, so they show while it loads. When it can't, the A2UI runtime's <code>controls()</code> takes the picture away (<code>data-fallback</code>), or some browsers would draw a broken image over them. Its <code>alt</code> is empty: the initials already say who it is.`,
             "html": `<div class="flex items-center gap-4">
  ${drawn("avatar", "picture")}
  ${drawn("avatar", "person")}
</div>` + "\n" + CONTROLS_SCRIPT},
        ],
        "use": [
            "Show the person’s full name beside the avatar when people need to identify them. The name property adds a title that appears on hover.",
            "Use a border in the surrounding color to separate overlapping circles.",
        ],
        "avoid": [
            "Relying on color or initials alone to tell two people apart.",
            "Showing more than five circles in a row. End with a count and give the group an accessible name.",
        ],
    },
    {
        "slug": "progress", "since": "0.6.0", "name": "Progress bar", "icon": "ph-chart-bar-horizontal", "group": "Data display",
        "summary": "A native progress bar with a task label and optional status text.",
        "examples": [
            {"id": "unknown", "label": "Unknown time",
             "summary": `Leave out <code>value</code> and the bar moves from end to end: work is under way, for a time nobody knows. With reduced motion it fills the track, still and faded.`,
             "html": `<div class="max-w-form">${drawn("progress", "unknown")}</div>`},
        ],
        "use": [
            "Name the task in a label and match its <code>for</code> attribute to the progress element’s ID.",
            "Use the same unit for the value and the maximum. Show the count or percentage beside the label.",
        ],
        "avoid": [
            "Setting the value to zero when the total is unknown. Zero means the task has a known starting point.",
            "Showing a level such as disk space used as task progress. Use a meter for a measurement within a range.",
        ],
    },
    {
        "slug": "table", "since": "0.6.0", "name": "Table", "icon": "ph-table", "group": "Data display",
        "summary": "Rows of records in a surface that scrolls sideways on narrow screens.",
        "use": [
            "Give the table a name and each column a clear heading. Align figures to the end with <code>align=\"end\"</code>.",
            "Use <code>stack</code> to keep every field on a phone. Set <code>primary</code> on the column that identifies the row.",
        ],
        "avoid": [
            "Using a table for page layout.",
            "Marking a column as sorted before its rows match that order. The Props example renders the rows in the order you supply.",
        ],
    },
    {
        "slug": "empty-state", "since": "0.6.0", "name": "Empty state", "icon": "ph-folder-open", "group": "Feedback",
        "summary": "Show why a list is empty and what people can do next.",
        "use": [
            "Choose the heading level that fits the surrounding page. Mention any filter that explains the empty result.",
            "Give the button a specific action and handle its click in your app. If the button disappears, move focus to the new content.",
        ],
        "avoid": [
            "Wait for the request to finish before showing an empty state. Use a spinner or skeleton while it runs.",
            "If the request fails, explain what went wrong and how to retry.",
        ],
    },
    {
        "slug": "loading", "since": "0.6.0", "name": "Spinner and skeleton", "icon": "ph-circle-notch", "group": "Feedback",
        "summary": "Show a brief wait with a spinner or reserve room for content with a skeleton.",
        "use": [
            "Set <code>label</code> to name the task next to the spinner. For a skeleton, supply a status message outside the hidden shapes.",
            "Keep focus on the control that started the task. Replace the placeholder with the result or explain how to retry.",
        ],
        "avoid": [
            "Use a progress bar when you know how much work remains.",
            "Avoid a separate announcement for every row in a list. One message for the whole list is enough.",
        ],
    },
    {
        "slug": "tooltip", "since": "0.8.0", "name": "Tooltip", "icon": "ph-chat-centered-text", "group": "Overlays",
        "summary": "Show an icon button’s name on hover and keyboard focus.",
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
        "use": ["Use a tooltip for a short, optional reminder on a familiar icon button.", "The button’s label supplies both its accessible name and the hint text. Keep the label brief because some screen readers may announce it twice.", "CSS shows the hint on hover or focus. The example script also lets you press Escape while the button has focus."],
        "avoid": ["Keep essential instructions visible, especially on touch screens where hover may be unavailable.", "Use a Popover card for a short profile. Keep links and other controls out of the hint."],
    },
    {
        "slug": "combobox", "since": "0.8.0", "name": "Combobox", "icon": "ph-magnifying-glass", "group": "Forms",
        "summary": "Suggest common answers as people type and accept free text.",
        "use": ["Use Combobox when people can enter their own answer and a few suggestions could save typing.", "Keep a visible label. Give each input a unique ID and point its list attribute to the matching datalist.", "Test the suggestions with the browsers and screen readers your audience uses. People must be able to finish by typing alone."],
        "avoid": ["Use Select for a fixed set of allowed answers. A datalist does not validate membership.", "Use Text field when there are no suggestions or when people need a persistent hint or error message."],
    },
    {
        "slug": "sortable-table", "since": "0.8.0", "name": "Sortable table", "icon": "ph-sort-ascending", "group": "Data display",
        "summary": "Reorder rows by activating a button in a column heading.",
        "use": [
            "Put a button inside each sortable header so people can use Enter or Space. Keep focus on the button when the rows move.",
            "Keep the script with the table. It enables the buttons, moves whole rows and announces the new order.",
        ],
        "avoid": [
            "Use plain headings for columns that have no meaningful order, such as row actions.",
            "If the table shows one page of a larger set, sort the whole set before displaying the page.",
        ],
    },
    {
        "slug": "date-range", "since": "0.8.0", "name": "Date range", "icon": "ph-calendar-blank", "group": "Forms",
        "summary": "Two labeled date inputs for the start and end of a period.",
        "use": ["When people need to enter two related dates, such as the first and last days of a report.", "Tab through the two native fields. Each label identifies its date even when the fields stack.", "Each date limits the other when the fields first render. The example script updates those limits as you edit, without replacing either input."],
        "avoid": ["The fields allow equal dates and empty values. Check any minimum stay or required dates in your app.", "For one day, use a date field or a calendar."],
    },
    {
        "slug": "media-card", "since": "0.8.0", "name": "Media card", "icon": "ph-image", "group": "Layout",
        "summary": "Place an image or icon above the title on narrow cards and beside it on wider cards.",
        "html": `<div class="@container">
<article class="flex flex-col @md:flex-row rounded-md bg-neutral-0 border border-transparent overflow-hidden">
  <div class="aspect-video @md:basis-1/3 shrink-0 flex items-center justify-center bg-accent-2-a4 fg-accent-2-11"><i aria-hidden="true" class="icon ph-light ph-mountains size-6"></i></div>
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
        "use": [
            "Put <code>@container</code> on the wrapper so the card responds to its own available width.",
            "Use a title that makes sense without the picture. Keep the author’s name visible alongside any initials.",
            "Use Utility to set <code>alt</code> on the image. Describe what an informative picture adds. Use <code>alt=\"\"</code> for decoration.",
        ],
        "avoid": [
            "Keep text off the image so a tighter crop cannot hide it.",
            "Choose Card for an item that needs only text.",
        ],
    },
    {
        "slug": "textarea", "since": "0.20.0", "name": "Textarea", "icon": "ph-text-align-left", "group": "Forms",
        "summary": "A labeled field for several lines of plain text.",
        "use": ["Use a textarea when an answer may span several lines, such as a profile bio or delivery instructions.", "Give the field a visible label. Use the linked help text for instructions that people need while they type.", "Use the field-sizing-fixed class to start at the height set by rows. People can still resize the field vertically."],
        "avoid": ["A short title only needs a single-line text field.", "A hint alone cannot enforce a character limit. Add maxlength to the HTML if the limit matters."],
    },
    {
        "slug": "slider", "since": "0.20.0", "name": "Slider", "icon": "ph-sliders-horizontal", "group": "Forms",
        "summary": "Adjust one setting along a track and read its value beside the label.",
        "examples": [
            {"id": "upright", "label": "Upright",
             "summary": `Set <code class="whitespace-normal wrap-anywhere">aria-orientation="vertical"</code> and give the slider a height. The lowest value goes at the bottom.`,
             "html": `<div class="flex gap-6">
  <div class="flex flex-col items-center gap-2"><input id="doc-bass" type="range" aria-orientation="vertical" min="0" max="10" value="7" class="h-40"><label for="doc-bass" class="text-sm font-medium">Bass</label></div>
  <div class="flex flex-col items-center gap-2"><input id="doc-treble" type="range" aria-orientation="vertical" min="0" max="10" value="4" class="h-40"><label for="doc-treble" class="text-sm font-medium">Treble</label></div>
</div>`},
        ],
        "use": ["Use a slider when people can judge a setting as they change it, such as volume or zoom.", "Give the input a visible label. Arrow keys move one step, Home goes to the minimum and End goes to the maximum.", "Start on a valid step so the printed number matches the handle position."],
        "avoid": ["For precise entry, use a number field. For two limits, use a range slider.", "Avoid relying on the handle alone to show the current value. Keep the printed number in sync when your app changes the setting."],
    },
    {
        "slug": "range-slider", "since": "1.7.0", "name": "Range slider", "icon": "ph-arrows-horizontal", "group": "Forms",
        "summary": "Choose a lower and upper limit with two handles on one track.",
        "use": ["Use a range slider when people want results between two adjustable limits, such as a nightly price range.", "Name the group for the quantity. The two inputs are named Lowest and Highest.", "Use Tab to reach each handle and the arrow keys to change its value. Start with both values in bounds and the lower value first."],
        "avoid": ["For one setting, use a slider. For exact limits, use two labeled number fields.", "For arrival and departure dates, use a date range."],
    },
    {
        "slug": "number-field", "since": "0.20.0", "name": "Number field", "icon": "ph-plus-minus", "group": "Forms",
        "summary": "Type a number or change it with a pair of step buttons.",
        "use": ["Use a number field when people need an exact quantity and often adjust it by a step or two.", "Name the quantity in the label and supply a plural unit so the buttons announce actions such as More seats and Fewer seats.", "Use Up and Down to step from the input, or Tab to a button and press Enter or Space. Explain limits in words so people can correct invalid entries."],
        "avoid": ["For an approximate setting, use a slider.", "For identifiers such as postal codes, use a text field so leading zeros stay intact."],
    },
    {
        "slug": "file-upload", "since": "0.20.0", "name": "File upload", "icon": "ph-upload-simple", "group": "Forms",
        "summary": "Choose one or more files from a device with a native file picker.",
        "use": ["When someone needs to attach a local file, such as a receipt or a set of photos.", "Put format and size limits in the hint. Check them again on the server before accepting files.", "Keep the input inside its label so the title and hint name it. Tab moves focus to the input and highlights the label."],
        "avoid": ["Promising drag and drop without a drop handler. The label opens the picker.", "Treating a selection as a successful upload. Read the input’s files on change and confirm success only after the server accepts them."],
    },
    {
        "slug": "tag-input", "since": "0.20.0", "name": "Tag input", "icon": "ph-tag-simple", "group": "Forms",
        "summary": "A field for entering and removing several short labels.",
        "use": ["Use a tag input when people can supply their own short labels, such as topics or places.", "Include the script with the HTML to add and remove tags. Text stays in the field until someone presses Enter."],
        "avoid": ["Free entry invites typos when only a few labels are allowed. Offer a choice group instead.", "Tags imply that people can add several items. For a single choice from a list, use a select."],
    },
    {
        "slug": "sidebar-nav", "since": "0.20.0", "name": "Sidebar navigation", "icon": "ph-sidebar-simple", "group": "Navigation",
        "summary": "Group links under a heading and highlight the current page in a vertical list.",
        "use": [
            "Give each group a short, distinct heading. Give each link a unique label so only one matches <code>value</code> and gets <code>aria-current=\"page\"</code>.",
            "Use the card frame for a short list, the rail for a column with an end border, or flush when the surrounding layout supplies the border.",
            "If the sidebar collapses, make its links available in the navbar at the same breakpoint.",
        ],
        "avoid": [
            "An uninterrupted list of unrelated pages is hard to scan. Split it into named groups.",
            "Icons alone can be ambiguous. Keep labels visible when space allows.",
        ],
        "examples": [
            {
                "id": "groups",
                "label": "Groups and dividers",
                "summary": "Headings group related links. A divider separates the Guide from the component links.",
                "html": "<nav aria-label=\"Component links\" class=\"flex flex-col gap-1 w-fit p-inset rounded-md bg-neutral-1 border border-transparent\">\n  <span class=\"ps-1.5 pe-cap rounded-sm pt-3 pb-1 text-xs font-mono uppercase tracking-widest fg-neutral-11\">Navigation</span>\n  <a href=\"c-sidebar-nav.html\" aria-current=\"page\" class=\"flex items-center min-h-8 py-1 ps-0 pe-cap rounded-sm border border-transparent no-underline text-base fg-neutral-12 hover:bg-neutral-4 active:bg-neutral-5 current:bg-neutral-12 current:fg-neutral-1\"><i aria-hidden=\"true\" class=\"icon ph ph-sidebar-simple size-8 p-1.5 -ms-px -my-1.5\"></i><span class=\"grow\">Sidebar</span></a>\n  <a href=\"c-navbar.html\" aria-current=\"false\" class=\"flex items-center min-h-8 py-1 ps-0 pe-cap rounded-sm border border-transparent no-underline text-base fg-neutral-12 hover:bg-neutral-4 active:bg-neutral-5 current:bg-neutral-12 current:fg-neutral-1\"><i aria-hidden=\"true\" class=\"icon ph ph-browser size-8 p-1.5 -ms-px -my-1.5\"></i><span class=\"grow\">Navbar</span></a>\n  <hr class=\"border-t border-neutral-2\">\n  <span class=\"ps-1.5 pe-cap rounded-sm pt-3 pb-1 text-xs font-mono uppercase tracking-widest fg-neutral-11\">Actions</span>\n  <a href=\"c-button.html\" aria-current=\"false\" class=\"flex items-center min-h-8 py-1 ps-0 pe-cap rounded-sm border border-transparent no-underline text-base fg-neutral-12 hover:bg-neutral-4 active:bg-neutral-5 current:bg-neutral-12 current:fg-neutral-1\"><i aria-hidden=\"true\" class=\"icon ph ph-cursor-click size-8 p-1.5 -ms-px -my-1.5\"></i><span class=\"grow\">Button</span></a>\n  <a href=\"c-link.html\" aria-current=\"false\" class=\"flex items-center min-h-8 py-1 ps-0 pe-cap rounded-sm border border-transparent no-underline text-base fg-neutral-12 hover:bg-neutral-4 active:bg-neutral-5 current:bg-neutral-12 current:fg-neutral-1\"><i aria-hidden=\"true\" class=\"icon ph ph-link size-8 p-1.5 -ms-px -my-1.5\"></i><span class=\"grow\">Link</span></a>\n  <hr class=\"border-t border-neutral-2\">\n  <a href=\"guide.html\" aria-current=\"false\" class=\"flex items-center min-h-8 py-1 ps-0 pe-cap rounded-sm border border-transparent no-underline text-base fg-neutral-12 hover:bg-neutral-4 active:bg-neutral-5 current:bg-neutral-12 current:fg-neutral-1\"><i aria-hidden=\"true\" class=\"icon ph ph-book-open size-8 p-1.5 -ms-px -my-1.5\"></i><span class=\"grow\">Guide</span></a>\n</nav>"
            },
            {
                "id": "nested",
                "label": "Expanding groups",
                "summary": "Open the group that contains the current page. Focus a group heading and press Space or Enter to show or hide its links.",
                "html": "<nav aria-label=\"Component sections\" class=\"flex flex-col gap-1 w-fit p-inset rounded-md bg-neutral-1 border border-transparent\">\n  <a href=\"docs-home.html\" aria-current=\"false\" class=\"flex items-center min-h-8 py-1 ps-0 pe-cap rounded-sm border border-transparent no-underline text-base fg-neutral-12 hover:bg-neutral-4 active:bg-neutral-5 current:bg-neutral-12 current:fg-neutral-1\"><i aria-hidden=\"true\" class=\"icon ph ph-house size-8 p-1.5 -ms-px -my-1.5\"></i><span class=\"grow\">Docs</span></a>\n  <details class=\"group\" open>\n    <summary class=\"flex items-center h-8 ps-0 pe-0 rounded-sm state border border-transparent list-none cursor-pointer text-base fg-neutral-12 gap-1\"><i aria-hidden=\"true\" class=\"icon ph ph-folder-simple size-8 p-1.5 -ms-px -me-1\"></i><span class=\"grow\">Navigation</span><i class=\"icon ph-bold ph-caret-down fg-neutral-11 transition group-open:rotate-180 size-8 p-2 -me-px -ms-1\" aria-hidden=\"true\"></i></summary>\n    <div class=\"flex flex-col gap-1 mt-1 ms-6 ps-1 border-s border-neutral-2\">\n      <a href=\"c-sidebar-nav.html\" aria-current=\"page\" class=\"flex items-center h-8 px-cap rounded-sm border border-transparent no-underline text-base fg-neutral-12 hover:bg-neutral-4 active:bg-neutral-5 current:bg-neutral-12 current:fg-neutral-1\"><span class=\"grow\">Sidebar</span></a>\n      <a href=\"c-navbar.html\" aria-current=\"false\" class=\"flex items-center h-8 px-cap rounded-sm border border-transparent no-underline text-base fg-neutral-12 hover:bg-neutral-4 active:bg-neutral-5 current:bg-neutral-12 current:fg-neutral-1\"><span class=\"grow\">Navbar</span></a>\n      <a href=\"c-navigation-menu.html\" aria-current=\"false\" class=\"flex items-center h-8 px-cap rounded-sm border border-transparent no-underline text-base fg-neutral-12 hover:bg-neutral-4 active:bg-neutral-5 current:bg-neutral-12 current:fg-neutral-1\"><span class=\"grow\">Site menu</span></a>\n    </div>\n  </details>\n  <details class=\"group\">\n    <summary class=\"flex items-center h-8 ps-0 pe-0 rounded-sm state border border-transparent list-none cursor-pointer text-base fg-neutral-12 gap-1\"><i aria-hidden=\"true\" class=\"icon ph ph-users size-8 p-1.5 -ms-px -me-1\"></i><span class=\"grow\">Actions</span><i class=\"icon ph-bold ph-caret-down fg-neutral-11 transition group-open:rotate-180 size-8 p-2 -me-px -ms-1\" aria-hidden=\"true\"></i></summary>\n    <div class=\"flex flex-col gap-1 mt-1 ms-6 ps-1 border-s border-neutral-2\">\n      <a href=\"c-button.html\" aria-current=\"false\" class=\"flex items-center h-8 px-cap rounded-sm border border-transparent no-underline text-base fg-neutral-12 hover:bg-neutral-4 active:bg-neutral-5 current:bg-neutral-12 current:fg-neutral-1\"><span class=\"grow\">Button</span></a>\n      <a href=\"c-link.html\" aria-current=\"false\" class=\"flex items-center h-8 px-cap rounded-sm border border-transparent no-underline text-base fg-neutral-12 hover:bg-neutral-4 active:bg-neutral-5 current:bg-neutral-12 current:fg-neutral-1\"><span class=\"grow\">Link</span></a>\n    </div>\n  </details>\n  <a href=\"guide.html\" aria-current=\"false\" class=\"flex items-center min-h-8 py-1 ps-0 pe-cap rounded-sm border border-transparent no-underline text-base fg-neutral-12 hover:bg-neutral-4 active:bg-neutral-5 current:bg-neutral-12 current:fg-neutral-1\"><i aria-hidden=\"true\" class=\"icon ph ph-book-open size-8 p-1.5 -ms-px -my-1.5\"></i><span class=\"grow\">Guide</span></a>\n</nav>"
            },
            {
                "id": "rail",
                "label": "Icon links",
                "summary": "Give every icon link a name with <code>aria-label</code>. The matching <code>title</code> gives mouse users a hint. This compact example uses custom HTML. The rail frame property keeps the text labels.",
                "html": "<nav aria-label=\"Component shortcuts\" class=\"flex flex-col w-fit gap-1 p-inset rounded-md bg-neutral-1 border border-transparent\">\n  <a href=\"c-sidebar-nav.html\" aria-current=\"page\" aria-label=\"Sidebar\" title=\"Sidebar\" class=\"inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm border border-transparent no-underline fg-neutral-12 hover:bg-neutral-4 active:bg-neutral-5 current:bg-neutral-12 current:fg-neutral-1\"><i aria-hidden=\"true\" class=\"icon ph ph-sidebar-simple size-8 p-1.5 -m-px\"></i></a>\n  <a href=\"c-navbar.html\" aria-current=\"false\" aria-label=\"Navbar\" title=\"Navbar\" class=\"inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm border border-transparent no-underline fg-neutral-12 hover:bg-neutral-4 active:bg-neutral-5 current:bg-neutral-12 current:fg-neutral-1\"><i aria-hidden=\"true\" class=\"icon ph ph-browser size-8 p-1.5 -m-px\"></i></a>\n  <a href=\"c-navigation-menu.html\" aria-current=\"false\" aria-label=\"Site menu\" title=\"Site menu\" class=\"inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm border border-transparent no-underline fg-neutral-12 hover:bg-neutral-4 active:bg-neutral-5 current:bg-neutral-12 current:fg-neutral-1\"><i aria-hidden=\"true\" class=\"icon ph ph-compass size-8 p-1.5 -m-px\"></i></a>\n  <hr class=\"border-t border-neutral-2\">\n  <a href=\"guide.html\" aria-current=\"false\" aria-label=\"Guide\" title=\"Guide\" class=\"inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm border border-transparent no-underline fg-neutral-12 hover:bg-neutral-4 active:bg-neutral-5 current:bg-neutral-12 current:fg-neutral-1\"><i aria-hidden=\"true\" class=\"icon ph ph-book-open size-8 p-1.5 -m-px\"></i></a>\n</nav>"
            }
        ],
    },
    {
        "slug": "navbar", "since": "0.20.0", "name": "Navbar", "icon": "ph-browser", "group": "Navigation",
        "summary": "Keep the site name in view and move the main links into a menu on a narrow bar.",
        "use": [
            "Use the same labels, destinations and current page in the bar and the compact menu. The container query switches between them at <code>@lg</code>.",
            "Use <code>links=\"menu\"</code> only with a sidebar that shows the same links on wider screens.",
            "Set the wordmark link to your home page in the HTML. The component has no property for this address, so the examples show Utility only.",
        ],
        "avoid": [
            "Several actions beside a long site name can push the menu off screen. Keep one frequent action visible and move the others into the list.",
        ],
    },
    {
        "slug": "steps", "since": "0.20.0", "name": "Steps", "icon": "ph-list-numbers", "group": "Navigation",
        "summary": "Show progress through a task with named stages.",
        "use": [
            "Name the task in a heading above the list. Keep stage names short so they fit beside their numbers.",
            "Set one step to <code>current</code>. Update the list when the task advances and move focus to the new stage’s heading.",
            "The list displays progress. Keep Back and Continue buttons with the form so keyboard users can move through the task.",
        ],
        "avoid": [
            "Use a progress bar for a continuous task such as uploading a file.",
            "Skip the list for a form people complete in one sitting on a single page.",
        ],
    },
    {
        "slug": "drawer", "since": "0.20.0", "name": "Drawer", "icon": "ph-sidebar", "group": "Overlays",
        "summary": "Group related settings or filters in a modal panel at the edge of the screen.",
        "examples": [
            {"id": "start", "label": "From the start edge",
             "summary": "<code>me-auto ms-3</code> instead of <code>ms-auto me-3</code>: navigation and outlines open from the side they belong to.",
             "html": `<button class="inline-flex items-center justify-center h-8 ps-0 pe-cap rounded-sm state border border-transparent bg-neutral-a2 fg-neutral-12 text-base font-medium cursor-pointer" commandfor="doc-drawer-start" command="show-modal"><i class="icon ph ph-list size-8 p-1.5 -ms-px" aria-hidden="true"></i><span>Navigation</span></button>
<dialog id="doc-drawer-start" class="me-auto ms-3 my-3 p-8 rounded-lg bg-neutral-1 border-0 shadow-xl max-w-form w-auto" aria-labelledby="doc-drawer-start-title">
  <div class="flex flex-col gap-6">
    <div class="flex items-center justify-between gap-4">
      <h3 id="doc-drawer-start-title" class="text-lg font-semibold">Navigation</h3>
      <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent fg-neutral-11 cursor-pointer hover:fg-neutral-12" commandfor="doc-drawer-start" command="close" aria-label="Close"><i class="icon ph ph-x size-8 p-1.5 -m-px" aria-hidden="true"></i></button>
    </div>
    <p class="text-base fg-neutral-11">The same drawer, placed by its margins.</p>
    <div class="flex justify-end gap-3">
      <button class="inline-flex items-center justify-center h-8 px-cap rounded-sm state border border-transparent bg-neutral-12 fg-neutral-1 text-base font-medium cursor-pointer" commandfor="doc-drawer-start" command="close"><span>Done</span></button>
    </div>
  </div>
</dialog>`},
            {"id": "sheet", "label": "Bottom sheet",
             "summary": "<code>mt-auto mb-3 mx-auto</code> sets it on the bottom edge, centred: the phone's sheet, for a few choices close to the thumb.",
             "html": `<button class="inline-flex items-center justify-center h-8 ps-0 pe-cap rounded-sm state border border-transparent bg-neutral-a2 fg-neutral-12 text-base font-medium cursor-pointer" commandfor="doc-drawer-sheet" command="show-modal"><i class="icon ph ph-share-network size-8 p-1.5 -ms-px" aria-hidden="true"></i><span>Share</span></button>
<dialog id="doc-drawer-sheet" class="mt-auto mb-3 mx-auto p-8 rounded-lg bg-neutral-1 border-0 shadow-xl max-w-form w-full" aria-labelledby="doc-drawer-sheet-title">
  <div class="flex flex-col gap-6">
    <div class="flex items-center justify-between gap-4">
      <h3 id="doc-drawer-sheet-title" class="text-lg font-semibold">Share</h3>
      <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent fg-neutral-11 cursor-pointer hover:fg-neutral-12" commandfor="doc-drawer-sheet" command="close" aria-label="Close"><i class="icon ph ph-x size-8 p-1.5 -m-px" aria-hidden="true"></i></button>
    </div>
    <p class="text-base fg-neutral-11">The same drawer, placed by its margins.</p>
    <div class="flex justify-end gap-3">
      <button class="inline-flex items-center justify-center h-8 px-cap rounded-sm state border border-transparent bg-neutral-12 fg-neutral-1 text-base font-medium cursor-pointer" commandfor="doc-drawer-sheet" command="close"><span>Done</span></button>
    </div>
  </div>
</dialog>`},
            {"id": "full", "label": "Full height",
             "summary": "<code>h-dvh max-h-dvh my-0 me-0</code> runs it the height of the window against the end edge, and <code>justify-between</code> keeps its actions at the foot: for long settings.",
             "html": `<button class="inline-flex items-center justify-center h-8 ps-0 pe-cap rounded-sm state border border-transparent bg-neutral-a2 fg-neutral-12 text-base font-medium cursor-pointer" commandfor="doc-drawer-full" command="show-modal"><i class="icon ph ph-gear-six size-8 p-1.5 -ms-px" aria-hidden="true"></i><span>Settings</span></button>
<dialog id="doc-drawer-full" class="ms-auto me-0 my-0 h-dvh max-h-dvh p-8 rounded-lg bg-neutral-1 border-0 shadow-xl max-w-form w-full" aria-labelledby="doc-drawer-full-title">
  <div class="flex flex-col gap-6 h-full justify-between">
    <div class="flex items-center justify-between gap-4">
      <h3 id="doc-drawer-full-title" class="text-lg font-semibold">Settings</h3>
      <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent fg-neutral-11 cursor-pointer hover:fg-neutral-12" commandfor="doc-drawer-full" command="close" aria-label="Close"><i class="icon ph ph-x size-8 p-1.5 -m-px" aria-hidden="true"></i></button>
    </div>
    <p class="text-base fg-neutral-11">The same drawer, placed by its margins.</p>
    <div class="flex justify-end gap-3">
      <button class="inline-flex items-center justify-center h-8 px-cap rounded-sm state border border-transparent bg-neutral-12 fg-neutral-1 text-base font-medium cursor-pointer" commandfor="doc-drawer-full" command="close"><span>Done</span></button>
    </div>
  </div>
</dialog>`},
        ],
        "use": ["Use a drawer for related filters or settings that people can adjust without interacting with the rest of the page.", "Give each drawer a unique ID and a short title. The title names the panel and its Close button. Escape dismisses the panel and returns focus to the trigger.", "Decide whether changes take effect immediately or only on Apply. Closing a native dialog leaves its fields as they are unless your app resets them."],
        "avoid": ["Use a centered Dialog for a single confirmation or a popover menu for one choice.", "Keep controls inline when people need to work with the results as they make changes. A drawer blocks interaction with those results.", "The component opens at the end edge. Other placements in these examples use utility classes."],
    },
    {
        "slug": "carousel", "since": "0.21.0", "name": "Carousel", "icon": "ph-slideshow", "group": "Data display",
        "summary": "Browse a few related cards one at a time in a row that snaps as you scroll.",
        "use": [
            "Give the list a name that describes the whole set. Give each slide a heading that makes sense on its own.",
            "Put the list in the Tab order so people can scroll with the arrow keys. In browsers that support CSS markers, each dot gets its name from the list item. Use <code>aria-labelledby</code> to point the item to its heading.",
        ],
        "avoid": [
            "Use a list when everyone needs to see every item. Use a table when people need to compare values across items.",
            "Let readers decide when to move on. A timer can take a slide away while someone is reading it.",
        ],
    },
    {
        "slug": "list", "since": "0.21.0", "name": "List", "icon": "ph-list-bullets", "group": "Data display",
        "summary": "A column or wrapping row of related items, each in its own <code>&lt;li&gt;</code>.",
        "use": [
            "Pass one child per item. The component wraps each child in an <code>&lt;li&gt;</code>.",
            "Use <code>spacing=\"lines\"</code> for short text. It reduces the padding above and below each item.",
        ],
        "avoid": [
            "Using a list for records people compare across columns. Use a table.",
            "Passing untrusted text as HTML in the renderer’s children. Escape it first.",
        ],
    },
    {
        "slug": "divider", "since": "0.21.0", "name": "Divider", "icon": "ph-minus", "group": "Data display",
        "summary": "A one-border rule between groups: across, or upright between items in a row.",
        "use": [
            "Put space around the rule in its parent so both groups have room.",
            "Give a vertical divider a row whose content sets its height.",
        ],
        "avoid": [
            "Adding a rule between every item when spacing already makes the groups clear.",
            "Combining a label with a vertical divider. A label always draws a horizontal rule.",
        ],
    },
    {
        "slug": "image", "since": "0.21.0", "name": "Image", "icon": "ph-image", "group": "Media",
        "summary": "Fit an image to a frame and describe what matters in the picture.",
        "use": [
            "Every Image needs <code>alt</code>. Describe the information the image adds in this context. Check that the description still matches the crop.",
            "Set <code>alt=\"\"</code> when the image is decorative or nearby text already describes it.",
        ],
        "avoid": [
            "Keep headings and instructions in text so readers can select, resize and translate them.",
            "Avoid cropping maps or diagrams when a label near the edge could disappear.",
        ],
    },
    {
        "slug": "icon", "since": "0.21.0", "name": "Icon", "icon": "ph-shapes", "group": "Data display",
        "summary": "A Phosphor glyph in Nowind's icon box, at the small, base or large size, taking the colour of its text.",
        "use": [
            "Hide the icon from screen readers when the words beside it already explain it. For an icon alone, set <code>label</code> to its meaning.",
            "Inside a button, make the icon cell as tall as the button and use padding to size the glyph.",
        ],
        "avoid": [
            "Using an icon alone as a clickable control. Use an <a href=\"c-icon-button.html\">icon button</a> and name the action.",
        ],
    },
    {
        "slug": "video", "since": "0.21.0", "name": "Video", "icon": "ph-film-strip", "group": "Media",
        "summary": "Show a video with native controls and an optional poster in a 16:9 frame.",
        "use": [
            "Choose a poster that represents the clip. Name the video even when it has a poster.",
            "For speech or meaningful sounds, add a captions track in HTML. Describe important visual information in words.",
        ],
        "avoid": [
            "Leave autoplay off so viewers can choose when to start.",
            "Keep essential instructions in the page text so people can follow them without playing the video.",
        ],
    },
    {
        "slug": "audio-player", "since": "0.21.0", "name": "Audio player", "icon": "ph-speaker-high", "group": "Media",
        "summary": "Play a recording with native controls and a name that identifies the clip.",
        "use": [
            "Put the title beside the player when several recordings share a page. Use the same words in the player’s accessible name.",
            "Provide a transcript for speech and describe sounds that carry meaning.",
        ],
        "avoid": [
            "Let listeners start playback. Unexpected sound can interrupt a screen reader.",
            "Skip generic names like “Audio” or “Play”. Identify the recording itself.",
        ],
    },
    {
        "slug": "choice-group", "since": "0.21.0", "name": "Choice group", "icon": "ph-list-checks", "group": "Forms",
        "summary": "Show the possible answers together with radio buttons or checkboxes, as a list, chips, cards or joined rows.",
        "use": ["Use Choice group when people need to compare a short set of answers or choose several at once.", "Give each group a unique ID. The inputs share that name, so reusing it can make a radio in one group clear a selection in another.", "Supply options for lists and chips. Supply choices for cards and joined rows, with distinct labels that also serve as values."],
        "avoid": ["Keep long descriptions out of chips. Use cards when each answer needs an explanation.", "Use Select for one answer from a long list. Use Segmented control when the choice switches a view."],
    },
    {
        "slug": "date-time-field", "since": "0.21.0", "name": "Date and time field", "icon": "ph-calendar-blank", "group": "Forms",
        "summary": "One native input for a date, a time or both.",
        "use": ["When people know a date or time and can enter it directly or use the browser’s picker.", "Give the field a visible label. Tab to the input and follow the browser’s controls to edit its parts.", "Set min and max in the same format as the value. They include the endpoints and still allow an empty field."],
        "avoid": ["A local date and time carries no time zone. State which zone applies when people schedule across regions.", "For two dates, use a date range. To compare weekdays at a glance, use a calendar."],
    },
    {
        "slug": "description-list", "since": "0.20.0", "name": "Description list", "icon": "ph-list-dashes", "group": "Data display",
        "summary": "Terms and their values in a <code>&lt;dl&gt;</code>: one column on a phone, the term beside its value from <code>sm</code> up.",
        "use": [
            "Write a short term in <code>&lt;dt&gt;</code> and its value in the following <code>&lt;dd&gt;</code>.",
            "Keep units with the value. For amounts and counts, set <code>figures</code> to use equal-width digits.",
        ],
        "avoid": [
            "Repeating the same terms for several records that readers need to compare. Use a table.",
        ],
    },
    {
        "slug": "stat", "since": "0.20.0", "name": "Stat", "icon": "ph-chart-line-up", "group": "Data display",
        "summary": "One figure in a card: what it counts, the value in tabular figures, and how it moved.",
        "use": [
            "Write the direction of change in words so it makes sense without the arrow or color.",
            "Name the comparison period. A monthly total might be up since last month but down since last year.",
        ],
        "avoid": [
            "Assuming an increase is always good. For wait times, a decrease is an improvement.",
            "Showing a change without a baseline. Use a note with the reporting period when there is no earlier value.",
        ],
    },
    {
        "slug": "chart", "since": "0.24.0", "name": "Chart", "icon": "ph-chart-bar", "group": "Data display",
        "summary": "One series in HTML and CSS: columns, a line, an area or low-to-high ranges, each mark placed by a custom property so the chart fills its container.",
        "use": [
            "Name the measure in the title. Include the unit there or with each value, since narrow cards hide the description.",
            "Summarize the main finding in a sentence and keep the table of values with the chart.",
            "Use Props to redraw a chart with new data. The Utility example contains the positions for the sample values.",
        ],
        "avoid": [
            "Putting essential information only in a hover tooltip. Use a visible table when people need exact values.",
            "Filling a missing observation with zero. Keep its label and leave out its value.",
        ],
    },
    {
        "slug": "timeline", "since": "0.20.0", "name": "Timeline", "icon": "ph-git-commit", "group": "Data display",
        "summary": "Events in order down a rule: a small round marker for each, its title and when it happened.",
        "use": [
            "Name the history in a heading above the list. Start each event with a short description of what happened.",
            "Include dates when events span multiple days. If readers work across time zones, state the time zone.",
        ],
        "avoid": [
            "Relying on the marker color to identify a failure. Say what failed in the title.",
            "Mixing future steps into the history. Use a step indicator to show what comes next.",
        ],
    },
    {
        "slug": "code-block", "since": "0.20.0", "name": "Code block", "icon": "ph-code", "group": "Data display",
        "summary": "A <code>&lt;figure&gt;</code> with a caption naming the file and a copy button, over a <code>&lt;pre&gt;</code> that scrolls sideways rather than wrap.",
        "use": [
            "Pass the code as plain text. The component escapes HTML and preserves indentation.",
            "Keep the Utility script with the example for keyboard scrolling, clipboard feedback and manual selection when copying fails.",
        ],
        "avoid": [
            "Including a shell prompt in a command people will copy.",
            "Reporting success before the browser confirms the copy.",
        ],
    },
    {
        "slug": "kbd", "since": "0.20.0", "name": "Keyboard key", "icon": "ph-keyboard", "group": "Data display",
        "summary": "A key in running text, at the nested height with the keycap's padding and corner, set in the mono face.",
        "use": [
            "Match each label to the key people see on their keyboard.",
            "Say which keys to hold and which to press in sequence.",
        ],
        "avoid": [
            "Using keycaps for clickable actions. Use a button for a command.",
        ],
    },
    {
        "slug": "banner", "since": "0.20.0", "name": "Banner", "icon": "ph-megaphone", "group": "Feedback",
        "summary": "Share news with everyone on a page and link to the details.",
        "use": [
            "Place one banner above the content it affects. Include dates and times in the notice itself.",
            "Set <code>linkLabel</code> and <code>href</code> together. Name the destination so the link makes sense on its own.",
            "When the news changes, update the text inside the existing status region and leave focus where it is.",
        ],
        "avoid": [
            "For a problem with one field, put the error beside that field.",
            "Use a toast for a brief confirmation after someone completes an action.",
        ],
    },
    {
        "slug": "callout", "since": "0.20.0", "name": "Callout", "icon": "ph-lightbulb", "group": "Feedback",
        "summary": "Set a tip, warning or other note beside the instruction it explains.",
        "use": [
            "Place the note beside the step it explains. For a warning, describe the risk before readers reach the action.",
            "Choose a tone and a matching icon. Make the meaning clear in words as well.",
        ],
        "avoid": [
            "Keep required steps in the main instructions so readers can follow them in order.",
            "Use an alert for a change in status that needs attention.",
        ],
    },
    {
        "slug": "context-menu", "since": "0.21.0", "name": "Context menu", "icon": "ph-cursor-click", "group": "Actions",
        "summary": "Offer different commands for each part of a workspace, such as a canvas and its layers.",
        "html": contextMenuExample("canvas") + "\n" + CONTROLS_SCRIPT,
        "examples": [
            {"id": "layer", "label": "Canvas and layer menus",
             "summary": "Focus an area and press Shift+F10 or the Menu key. Compare the layer’s Visible setting with Cut and Copy on the canvas. Give each menu a unique ID and match it in data-context-menu and popovertarget.",
             "html": `<div class="space-y-4">
${contextMenuExample("canvas")}
${contextMenuExample("layer")}
</div>`},
        ],
        "use": ["Use a context menu when the commands depend on the target. A canvas might offer Paste and a layer might offer Arrange.", "Offer a visible button for touch and for people who don’t know to right-click. Both the button and the area open the same menu.", "Connect commands and shortcuts to your app. The examples update checkmarks and open submenus, but they don’t edit a canvas or register shortcuts."],
        "avoid": ["Replacing the browser’s menu on text people may want to copy or look up.", "Hiding a frequent command such as Save. Keep it visible in a toolbar."],
    },
    {
        "slug": "navigation-menu", "since": "1.7.0", "name": "Navigation menu", "icon": "ph-compass", "group": "Navigation",
        "summary": "Mix direct links with buttons that open panels of related pages.",
        "use": [
            "Give each group a unique label. Set <code>under</code> on each child link to that label, and leave <code>href</code> off the group button.",
            "Add a short description when readers might need help choosing between similar pages.",
            "Tab moves through buttons and links. Enter or Space opens a panel, and Escape closes it.",
        ],
        "avoid": [
            "A panel adds a step for a single destination. Link directly to the page.",
            "Use a menubar or action menu for commands such as Save and Print.",
        ],
    },
    {
        "slug": "menubar", "since": "1.7.0", "name": "Menubar", "icon": "ph-list-dashes", "group": "Navigation",
        "summary": "Group app commands in a row of menus and move between them with the arrow keys.",
        "use": [
            "Name the bar for the tool it controls. Group commands under familiar labels such as File, Edit and View.",
            "Use checkboxes for independent settings and radio items for a single choice. Show a shortcut only when the app handles it.",
        ],
        "avoid": [
            "Using menus of commands for page links. Use a navbar for those.",
            "Burying frequent actions in submenus. Give them a place in the toolbar.",
        ],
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
        "summary": "Preview a person or team from a name in a sentence.",
        "examples": [
            {"id": "hover", "label": "Hover card",
             "summary": "In browsers that support interestfor, hovering or focusing opens the card. Press the name to open it in other browsers.",
             "html": `<div class="text-base max-w-text">Reviewed by ${drawn("popover-card", "hover")} on Monday.</div>`},
        ],
        "use": ["Use a popover card when a role, location or short introduction can help readers identify someone.", "Give the trigger a recognizable name and use up to two initials. The card can include a supporting line, a sentence or both.", "Tab to the name and press Enter or Space. Escape dismisses the card. With hover enabled, a press still works in browsers that support popovers but lack interestfor."],
        "avoid": ["Use a Tooltip for a few words that name an icon button. Use a Dialog for a task that requires an answer.", "Keep required information on the page. The card has no slot for links or actions."],
    },
    {
        "slug": "tree", "since": "0.20.0", "name": "Tree", "icon": "ph-tree-structure", "group": "Navigation",
        "summary": "Group related links in folders that readers can expand and collapse with the keyboard.",
        "use": [
            "Give the navigation a name that describes the collection. Keep each folder name short.",
            "Use Tab to move between visible links and folder names. Enter opens a folder or follows a link.",
        ],
        "avoid": [
            "Adding <code>role=\"tree\"</code> to this list. That role calls for arrow key navigation and focus management.",
            "Hiding a short list of unrelated links in folders. Use a sidebar instead.",
        ],
    },
    {
        "slug": "calendar", "since": "0.20.0", "name": "Calendar", "icon": "ph-calendar", "group": "Forms",
        "summary": "A month of day buttons for choosing a single date.",
        "use": ["When people need to compare nearby dates by weekday.", "In these examples, Tab reaches the month buttons and then the selected day or the first day. Use the arrow keys to move by a day or a week. Press Enter or Space to select.", "Each button names its full date. The selected day has aria-pressed set to true. Your app supplies the marker for today and the script for arrow keys."],
        "avoid": ["For a known date such as a birthday, use a date field. For a start and an end, use a date range.", "The calendar has no built-in limits for unavailable dates. Use a date field with a minimum and maximum for a fixed window."],
    },
    {
        "slug": "command-palette", "since": "0.20.0", "name": "Command palette", "icon": "ph-command", "group": "Overlays",
        "summary": "Search across groups of commands or destinations and open a result from the keyboard.",
        "use": ["Use a command palette when people know the name of a command or destination but might have to visit several menus to find it.", "With focus in the search field, use Up and Down to change the active result and Enter to open it. Tab reaches Close and then any filters. Escape returns focus to Open search.", "Give results unique labels. Keep the field’s active descendant and the selected row in sync, and clear both when nothing matches."],
        "avoid": ["Keep a visible route to each command. Use an Action menu for a few actions on one item or a Combobox to fill a field.", "Rendering the panel alone adds no shortcut or modal behavior. In A2UI, connect filter choices, result actions and dismissal to your app."],
    },
    {
        "slug": "link", "since": "0.21.0", "name": "Link", "icon": "ph-link", "group": "Actions",
        "summary": "Take readers to a page, a section or a file. Underline a link in a sentence or add an arrow to a link on its own line.",
        "html": `<div class="flex flex-col items-start gap-4 max-w-text">
  <p class="text-base">Read the ${drawn("link", "inline")} to build your first grid.</p>
  ${drawn("link", "standalone")}
  ${drawn("link", "external")}
</div>`,
        "use": ["Name the destination so the link makes sense outside its sentence. Keep the underline in running text.", "Use the quiet tone for supporting links, such as a list in a footer.", "For a new tab, set <code>external</code> to add <code>target=\"_blank\"</code> and <code>rel=\"noopener\"</code>. Choose <code>arrow-up-right</code> separately for a standalone link that leaves the site."],
        "avoid": ["Use Button for an immediate command such as Save. Use Text trigger for a label that opens a popover here."],
    },
    {
        "slug": "button-group", "since": "0.20.0", "name": "Button group", "icon": "ph-rows-plus-bottom", "group": "Actions",
        "summary": "Keep related actions visible in a single row of buttons. Use a narrow gap within each group and a wider gap between groups.",
        "html": `<div class="flex flex-wrap items-center gap-3">
${groupedButtons("button-group", "history", 1)}
${groupedButtons("button-group", "zoom", 1)}
</div>`,
        "use": ["Keep two to four related actions visible, such as Undo and Redo.", "Name the group for the task, such as History. Give each button its own name."],
        "avoid": ["Using a button group to show a lasting choice. Use a segmented control for Day, Week and Month."],
    },
    {
        "slug": "split-button", "since": "0.20.0", "name": "Split button", "icon": "ph-caret-circle-down", "group": "Actions",
        "summary": "Put the most common action on a button and offer variations in the adjacent menu. For example, keep Save visible and put “Save as copy” in the menu.",
        "html": groupedButtons("split-button", "save"),
        "use": ["When one action is the common one and the others are its variations.", "Name the key after what it opens (More save options)."],
        "avoid": ["A split button whose menu holds unrelated actions; use an action menu."],
    },
    {
        "slug": "tag", "since": "0.20.0", "name": "Tag", "icon": "ph-tag", "group": "Status",
        "summary": "Show a category someone assigned to an item.",
        "use": [
            "Pick short, distinct names. When a group runs out of room, let whole tags wrap onto another line.",
            "For removal, add a button named for its tag, such as Remove Design. Move focus to a remaining button or to a way to add tags again.",
        ],
        "avoid": [
            "Use a badge for a status that the system sets.",
            "Include a word such as Unsaved when the draft state matters. A dashed border alone can be easy to miss.",
        ],
    },
    {
        "slug": "rich-text", "since": "0.20.0", "name": "Rich text", "icon": "ph-article", "group": "Data display",
        "summary": "Set headings, paragraphs, lists, quotes and code in a single reading column.",
        "use": [
            "Choose heading levels that fit the surrounding page. Use an ordered list for steps people need to follow in sequence.",
            "Put a class on a block to customize it. The prose styles leave the contents of a classed block alone.",
        ],
        "avoid": [
            "Keep forms and toolbars outside the reading column when they need their own spacing.",
            "Sanitize untrusted HTML before displaying it. The prose styles only affect presentation.",
        ],
    },
    {
        "slug": "color-picker", "since": "0.20.0", "name": "Colour picker", "icon": "ph-palette", "group": "Forms",
        "summary": "Pick a custom color with a labeled swatch and read its hex value.",
        "use": ["When people can choose any color for an item, such as a calendar or a chart series.", "Give each swatch a distinct label so people can identify it as they Tab through the form.", "Start with a six-digit hex value and update the displayed text as the color changes."],
        "avoid": ["Relying on color alone to distinguish settings. Keep the name and value visible.", "Assuming every browser offers the same tools. The component has no separate opacity control or built-in presets."],
    },
    {
        "slug": "response-actions", "since": "0.20.0", "name": "Response actions", "icon": "ph-thumbs-up", "group": "Agent",
        "summary": "Let readers copy, rate and compare answers.",
        "examples": [
            {"id": "history", "label": "An older answer",
             "summary": "Only the line of when and what, with no actions, for an answer that can't be changed any more.",
             "html": `<span class="text-sm fg-neutral-11">Yesterday · Archived response</span>`},
        ],
        "use": [
            "Give each icon button a short accessible name. Use <code>aria-pressed</code> to report the current rating.",
            "Keep a separate rating for each version. Let readers change their choice or press it again to clear it.",
            "Disable Previous and Next at the ends of the list. Leave out both buttons when there is only one version.",
        ],
        "avoid": [
            "Showing a success message before the clipboard write finishes.",
            "Offering Retry on archived answers. Keep the date and archive status visible.",
        ],
    },
    {
        "slug": "trace", "since": "0.20.0", "name": "Trace", "icon": "ph-path", "group": "Agent",
        "summary": "What an agent did, one step to a row: a round mark for its state (done, running, waiting, failed), its name, its time or status, and the detail behind a <code>&lt;details&gt;</code>. A rule joins each mark to the next: solid after a finished step, dashed after one still to come.",
        "examples": [
            {"id": "rolled", "label": "Rolled up",
             "summary": "With a summary, the steps fold under one line: its mark is the trace's state, its text what the turn did, its time the whole turn's. It opens by itself when a step failed.",
             "html": TRACE_ROLLED},
        ],
        "use": ["Each row's <code>aria-label</code> joins the name and the state, so it reads as one.", "Open the running step and leave the others closed.", "Roll a finished turn up to one line, and put one fact on each line of a step's detail."],
        "avoid": ["The trace instead of the answer; it explains how, the answer says what."],
    },
    {
        "slug": "composer", "since": "0.20.0", "name": "Composer", "icon": "ph-chat-text", "group": "Agent",
        "summary": "Write a message, attach a file and choose which sources to use.",
        "examples": [
            {"id": "running", "label": "While answering",
             "summary": "This static example shows the controls during a reply. Connect Stop to the request that generates the reply.",
             "html": composer({ running: true, context: false, ident: "doc-composer-running", value: "Summarize the changes in this release." }) + "\n" + AGENT_TOOLBARS},
        ],
        "use": [
            "Give the text area an accessible name. Use the placeholder for a writing prompt.",
            "Handle Send on form submission so Enter and the button use the same code. Keep Shift+Enter for new lines and let the input method finish composing text.",
            "Use chips for files attached to one message. The Persistent sources example adds a separate menu for sources that apply to every message.",
        ],
        "avoid": [
            "Clearing a real draft before your service accepts it. Keep the text available if delivery fails.",
            "Using a composer for a multiline field in a larger form. Use Textarea so Enter can add a line.",
        ],
    },
    {
        "slug": "otp", "since": "0.20.0", "name": "One-time code", "icon": "ph-password", "group": "Forms",
        "summary": "Six labeled cells for a numeric verification code.",
        "examples": [
            {"id": "invalid", "label": "Wrong code",
             "summary": "Each cell has aria-invalid. The error clears when you change the code.",
             "html": otp("doc-otp-bad", "Verification code", { value: "482913", invalid: true, script: false }).replace('id="doc-otp-bad"', 'id="doc-otp-bad" aria-describedby="doc-otp-bad-error"').replaceAll("</div>\n</div>", `</div>
  <span id="doc-otp-bad-error" class="text-sm fg-danger-11">That code didn’t match. Check the digits in your latest email.</span>
</div>`)},
        ],
        "use": ["Use a one-time code when someone needs to copy six digits from a message or an authenticator app.", "The first cell requests one-time code autofill. The script distributes the digits and moves focus. Backspace in an empty cell moves to the previous one.", "Check that all six cells contain a digit before verifying the code. The pattern allows empty cells, and marking a code invalid for assistive technology does not change native validity."],
        "avoid": ["For a longer code or one with letters, switch to a text field.", "Clearing the whole code after a failed attempt makes people retype digits they got right."],
    },
];

// Sizes: a component's size comes from the base size it is drawn at. Wrapping it in `scope text-sm` or `scope text-lg`
// makes that region's base the small or large text step, so height, padding, gaps, icons and corners all recompute; the
// component's own text inherits the scope's size instead of pinning text-base.
function _scaled(html) {
  return html.replaceAll(" text-base", "");
}

const _LADDER = [["sm", "Small"], ["md", "Default"], ["lg", "Large"]];
// sm and lg are md scaled by their height: the corner scales with the height and the text inset follows both.
const _NUMS = {"sm": ["7", "3.5"], "lg": ["9", "4.5"]};
const _GLYPH_STEPS = ["p-0.5", "p-1", "p-1.5", "p-2", "p-2.5"];
const _SHIFT = {"sm": -1, "lg": 1}; // the cell follows the control, so its padding moves a step to keep the glyph one size

// The md example at another size, in plain numeric classes: h-8 becomes h-7 or h-9, the cap follows the height,
// rounded-sm becomes rounded-3.5 or rounded-4.5, and an icon cell size-8 becomes size-7 or size-9 with its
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
    const sub = {"h-8": `h-${h}`, "size-8": `size-${h}`, "rounded-sm": `rounded-${p}`};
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
            "summary": "The control ladder, one spacing unit a step: 28, 32 and 36px at a 16px base, each size with its own height and radius. The default is <code>h-8 px-cap rounded-sm</code> (<code>size-8 p-0</code> for a square); small is <code>h-7 px-cap rounded-3.5</code> and large <code>h-9 px-cap rounded-4.5</code>: the height, a proportional corner and a text cap that follows both. An icon side takes <code>ps-0</code> or <code>pe-0</code> and its icon is a cell as tall as the control (<code>size-7</code>, <code>size-8</code>, <code>size-9</code>, with <code>-ms-px</code> to cover the border), its padding a step less at small and a step more at large (<code>p-1</code>, <code>p-1.5</code>, <code>p-2</code> for the default glyph), so an icon is the same size in every row.",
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
               "summary": "The control ladder: <code>h-7 ps-cap rounded-3.5</code>, <code>h-8 ps-cap rounded-sm</code> and <code>h-9 ps-cap rounded-4.5</code>, 28, 32 and 36px at a 16px base. The caret is an icon cell as tall as the select inside its border, so the select ends in <code>pe-0</code>; its glyph is the small icon step, the text's size, in every size.",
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
        "examples": [
            {"id": "states", "label": "Failed and running",
             "summary": "A failed call says so in its row and shows its error as the output; a running one spins until it returns. Waiting marks a call held for an approval.",
             "html": _max(drawn("tool-call", "states") + "\n" + drawnWith("tool-call", { name: "web_search", target: "container queries support", icon: "globe", state: "running", input: "container queries support" }), "max-w-form flex flex-col gap-3")},
        ],
        "use": ["Name the tool as the agent calls it, and what it acted on in a few words.", "Open a failed call, so its error shows; keep finished ones closed.", "A run of several calls reads better as a trace."],
        "avoid": ["Raw output pages long; trim it and link to the whole."],
    },
    {
        "slug": "chat-list", "since": "0.44.0", "name": "Chat list", "icon": "ph-chats", "group": "Agent",
        "summary": "Find a conversation by title, preview or unread count.",
        "use": [
            "Give each chat a distinct title. Set the list’s value to the open chat’s title so one link has <code>aria-current=\"page\"</code>.",
            "Replace the example links with conversation URLs. In your app, clear the unread count once the replies are visible.",
            "Use the time slot for a short status such as Working while the agent is responding.",
        ],
        "avoid": [
            "Showing a tool log as the preview. Use the last message readers will recognize.",
            "Using chat titles for permanent destinations. Use Sidebar nav for fixed sections.",
        ],
    },
]);

COMPONENTS.push(...[
    {
        "slug": "citation", "since": "0.34.0", "name": "Citation", "icon": "ph-quotes", "group": "Agent",
        "summary": "Link a claim to its source with a numbered mark.",
        "use": [
            "Put the mark just after the claim and before the punctuation.",
            "Use the same number and title for every reference to a page. Keep the numbers in order of first mention.",
        ],
        "avoid": [
            "Linking to a page that only mentions the topic. Choose one that supports the claim.",
            "Adding a number when the sentence already names the source. Link the title directly.",
        ],
    },
    {
        "slug": "sources", "since": "0.34.0", "name": "Sources", "icon": "ph-books", "group": "Agent",
        "summary": "Give readers a numbered list of the pages an answer cites.",
        "use": [
            "Order the items to match the citation numbers. The list numbers each item by its position.",
            "Start each title with the words that distinguish it. Narrow rows shorten the end of the title.",
        ],
        "avoid": [
            "Listing pages the answer never cites.",
            "Changing the order of the list without updating the numbers in the answer.",
        ],
    },
    {
        "slug": "suggestions", "since": "0.34.0", "name": "Suggestions", "icon": "ph-lightning", "group": "Agent",
        "summary": "Offer a few prompts to start or continue a conversation.",
        "use": [
            "Write two to four prompts in the reader’s voice. Use a short group label to say what the prompts are about.",
            "Make it clear whether a choice sends a message or fills a draft. Remove old suggestions when the next message goes out.",
        ],
        "avoid": [
            "Replacing someone’s work without warning. Offer starters when the draft is empty.",
            "Mixing questions with commands such as Copy and Retry. Put those commands in Response actions.",
        ],
    },
    {
        "slug": "attachment", "since": "0.34.0", "name": "Attachment", "icon": "ph-paperclip", "group": "Agent",
        "summary": "Show an attached file and its upload status.",
        "use": [
            "Use a thumbnail when it helps identify the file. Otherwise, pair the filename with an icon for the file type.",
            "Include the filename in the Remove button’s accessible name. When the button disappears, move focus back to the draft or to the next file.",
        ],
        "avoid": [
            "Relying on a spinner or warning color alone. Include the status in text.",
            "Using an attachment as a file picker. Use File upload to choose files for a form.",
        ],
    },
]);

COMPONENTS.push(...[
    {
        "slug": "toolbar", "since": "0.34.0", "name": "Toolbar", "icon": "ph-toolbox", "group": "Actions",
        "summary": "Keep related commands and independent toggles together in one row. Use the arrow keys to move between tools.",
        "html": drawn("toolbar", "format") + "\n" + CONTROLS_SCRIPT,
        "examples": [
            {"id": "disabled", "label": "Skip a disabled tool",
             "summary": "In this utility example, move from Undo to Grid with the Right arrow. The native <code>disabled</code> attribute keeps Redo visible and skips it during keyboard navigation. Add it to the button in HTML. Toolbar has no disabled item prop.",
             "html": drawnWith("toolbar", { label: "Drawing tools", items: [
                 { label: "Undo" }, { label: "Redo" }, { label: "", kind: "divider" }, { label: "Grid", kind: "toggle" },
             ] }).replace('data-value="Redo"', 'data-value="Redo" disabled')},
        ],
        "use": ["Name the toolbar for its task, such as Text formatting. Give each icon button an accessible name and show text for unfamiliar commands.", "Separate groups with a divider. Keep each toggle’s name stable as <code>aria-pressed</code> changes. Bold and Italic can both be on.", "Keep the Setup script so the toolbar has one Tab stop. Tab leaves the toolbar and Shift+Tab returns to the last tool you focused. Connect the commands and formatting changes to your app."],
        "avoid": ["For a few commands with separate Tab stops, such as Undo and Redo, use a Button group.", "For one choice at a time, such as Day, Week or Month, use a Segmented control."],
    },
    {
        "slug": "rating", "since": "0.34.0", "name": "Rating", "icon": "ph-star", "group": "Forms",
        "summary": "Choose a score from a short row of named star buttons.",
        "use": ["Use a rating when people can judge an experience on a short scale from poor to excellent.", "Name what people are rating and give each score a distinct meaning. Tab reaches each star and Enter or Space selects it.", "Set a whole number from zero through the number of stars. If you include a count, update its text whenever the score changes."],
        "avoid": ["For choices without a ranking, use a choice group. For a longer scale, use a slider.", "For a score people can only read, show plain text such as 4 of 5."],
    },
    {
        "slug": "meter", "since": "0.34.0", "name": "Meter", "icon": "ph-gauge", "group": "Status",
        "summary": "Compare a measurement with the limits of its range.",
        "use": [
            "Set the minimum and maximum in the same units as the value. Keep the visible text up to date as the value changes.",
            "Set <code>optimum</code> below <code>low</code> when smaller values are better, above <code>high</code> when larger values are better, or between them for a preferred middle range.",
        ],
        "avoid": [
            "Use a progress bar to show how much of a task is complete.",
            "When readers need to adjust the value, use a slider or a number field.",
        ],
    },
    {
        "slug": "split", "since": "0.34.0", "name": "Resizable split", "icon": "ph-columns", "group": "Layout",
        "summary": "Resize two adjacent panes with a draggable, keyboard-accessible divider.",
        "use": [
            "Give each split a distinct ID. Name the divider for the pane it resizes, such as Resize notes.",
            "Choose a starting percentage between the minimum and maximum. Check both limits with the longest content you expect.",
            "Load the controls script once. It keeps the start pane’s width and the divider’s accessible value in sync.",
        ],
        "avoid": [
            "When the panes get too narrow to read together, stack them or open the second view in a drawer.",
        ],
    },
]);

loadDrawings();
// Keep the compact snippets used by the States and Materials guides.
// Other pages draw their starting markup from the first case.
for (const entry of COMPONENTS) {
  if (entry.group === "Actions" || entry.slug === "action-menu") continue;
  const c = byPage.get(entry.slug);
  let spec;
  for (const group of groups) {
    spec = group(c, entry, { BTN, BTN_PRIMARY, BTN_SECONDARY, FIELD, drawnWith, composer });
    if (spec) {
      spec.source = `apps/docs/build/examples-${group.name}.mjs`;
      break;
    }
  }
  if (!Array.isArray(spec?.cases) || spec.cases.length < 3) {
    throw new Error(`Missing component examples for ${entry.slug}. Supply at least three cases in apps/docs/build/examples-*.mjs.`);
  }
  entry.field = spec;
  for (const item of spec.cases) item.markup = item.html ?? render(c, item.props);
  entry.html ??= spec.cases[0].markup;
}

// Guides can keep a compact snippet alongside the picker. Audit both when they differ.
export function itemExamples(c) {
  const items = [{ id: "example", html: c.html }, ...(c.examples ?? [])];
  for (const { title, markup } of c.field?.cases ?? []) {
    if (markup === c.html) items[0].source = c.field.source;
    else items.push({ id: title, html: markup, source: c.field.source });
  }
  return items;
}
