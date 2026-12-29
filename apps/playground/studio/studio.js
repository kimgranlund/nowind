// Design studio: an infinite canvas of frames, after Figma. Each frame is a canvas page of its own (canvas.html, in an
// iframe), so its surface meets a real viewport at the frame's width, colour mode and tier, and its md: and lg: classes
// answer to it. Every frame has its own chat thread (chat.js's root.chat), and threads run in parallel: selecting a
// frame shows its thread, and with nothing selected the chat is the board's, whose drawings each become a new frame.
// Shift-click selects several frames: they move, copy, delete and take a look together, and the board's chat can change them.
// A frame's name shows its thread's state (working, an error, or what its checks found). Inside a frame, Inspect picks
// components, and the next message changes only those. Each frame keeps its last versions and can be duplicated: its
// history is a surface kernel Session (packages/a2ui/src/kernel.js), each version a transaction with its why (what was
// asked), so undo, redo and the kept history are the kernel's, in the form nowind-surface prints.
// The board pans (wheel, Space or the Hand tool) and zooms (Ctrl or ⌘ with the wheel, a pinch, or the view bar), and it
// is kept in localStorage, threads included, so a reload keeps your frames and their conversations.
import { loadCatalog } from "../../../packages/a2ui/src/a2ui.js";
import { render } from "../../../packages/components/lib/render.mjs";
import { Session, run, transition, fromMessages, toMessages, print, parse, escapeKey } from "../../../packages/a2ui/src/kernel.js";

const board = document.querySelector("[data-board]");
const world = board.querySelector("[data-world]");
const grid = board.querySelector("[data-grid]");
// One-pixel dots, finer than bg-dots-xs: centred on a pixel, so they stay sharp at any pixel ratio.
grid.style.backgroundImage = "radial-gradient(circle at 0.5px 0.5px, currentColor 0.5px, transparent 0.5px)";
const empty = board.querySelector("[data-board-empty]");
const panel = board.querySelector("[data-checks-panel]");
const list = panel.querySelector("[data-checks]");
const summary = panel.querySelector("[data-check-summary]");
const checksButton = board.querySelector("[data-checks-button]");  // opens the panel; says what the selected frame's checks found
const side = board.querySelector("[data-side]");  // the selection's settings
const bars = board.querySelector("[data-bars]");  // the view and the tools, along the board's foot
const chatEl = board.querySelector("[data-agent-chat]");
const $ = (s) => document.querySelector(s);
const chatsBox = $("[data-chats]");
// A short message above the tools, until the next one (an empty one clears it).
const say = (text) => { $("[data-export-note]").innerHTML = text && `<span class="px-4 py-2 rounded-md border border-neutral-3 bg-neutral-1 shadow-lg text-base">${esc(text)}</span>`; };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const KEY = "nowind-studio-board", GAP = 80, ROUNDS = 2, VERSIONS = 10, BOARD = "board";
const lib = await loadCatalog();
await chatEl.chatReady;
const chat = chatEl.chat;

const view = { x: 120, y: 120, z: 0.5 };
// selected is the one selected frame; with several, it is null and group holds them. sent holds the drawn frames
// the board's last message was sent with, by the surfaceId it gave the agent: its answer may redraw those.
let frames = [], selected = null, group = [], sent = new Map(), tool = "move", seq = 0, space = false;
const uid = () => Math.random().toString(36).slice(2, 10);
const current = (f) => f.messages || null;
const selection = () => (selected ? [selected] : group);

// The view: the world moves and scales under the board; the dot grid follows it.
function paintView() {
  world.style.transformOrigin = "0 0";
  world.style.setProperty("--zoom", view.z);
  for (const f of frames) f.el.querySelector("iframe").contentWindow?.setZoom?.(view.z);
  world.style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.z})`;
  // The dots keep the zoom's multiples of 24 and stay 24 to 48px apart on screen.
  const step = 24 * 2 ** (((Math.log2(view.z) % 1) + 1) % 1);
  grid.style.backgroundSize = `${step}px ${step}px`;
  grid.style.backgroundPosition = `${view.x}px ${view.y}px`;
  $("[data-zoom-level]").textContent = `${Math.round(view.z * 100)}%`;
  for (const f of frames) place(f);
}
const toWorld = (cx, cy) => { const r = board.getBoundingClientRect(); return { x: (cx - r.left - view.x) / view.z, y: (cy - r.top - view.y) / view.z }; };
function zoomAt(z, cx, cy) {
  const r = board.getBoundingClientRect(), px = cx ?? r.left + r.width / 2, py = cy ?? r.top + r.height / 2;
  const w = toWorld(px, py);
  view.z = Math.min(4, Math.max(0.05, z));
  view.x = px - r.left - w.x * view.z;
  view.y = py - r.top - w.y * view.z;
  paintView();
  save();
}
function fitAll() {
  if (!frames.length) return;
  const r = board.getBoundingClientRect(), pad = 96;
  const x0 = Math.min(...frames.map((f) => f.x)), y0 = Math.min(...frames.map((f) => f.y));
  const x1 = Math.max(...frames.map((f) => f.x + f.width)), y1 = Math.max(...frames.map((f) => f.y + f.el.offsetHeight));
  view.z = Math.min(1, Math.max(0.05, Math.min((r.width - pad * 2) / (x1 - x0), (r.height - pad * 2) / (y1 - y0))));
  view.x = (r.width - (x1 - x0) * view.z) / 2 - x0 * view.z;
  view.y = (r.height - (y1 - y0) * view.z) / 2 - y0 * view.z;
  paintView();
  save();
}
// Bring a frame into view at the current zoom, its top a little below the board's.
function reveal(f) {
  const r = board.getBoundingClientRect();
  view.x = r.width / 2 - (f.x + f.width / 2) * view.z;
  view.y = 64 - f.y * view.z;
  paintView();
  save();
}

// What marks a frame keeps its size on screen: it is laid out at the board's zoom and scaled back by it, so a 2px line is 2px.
const UNZOOMED = "top: 0; left: 0; width: calc(100% * var(--zoom)); height: calc(100% * var(--zoom)); transform: scale(calc(1 / var(--zoom))); transform-origin: 0 0";
// The name over a frame is h-7 and keeps that on screen: the same, with the room it takes above the frame made to match. Not CSS
// zoom, which Safari applies twice to an icon's size.
const HEAD = "width: calc(100% * var(--zoom)); margin-bottom: calc(7 * var(--spacing) * (1 / var(--zoom) - 1)); transform: scale(calc(1 / var(--zoom))); transform-origin: 0 0";
// The line around a frame: working, selected, under the pointer, or none.
function edge(f) {
  const line = f.el.querySelector("[data-frame-edge] > div"), busy = chat.status(f.thread) === "busy";
  const on = f.el.querySelector("[data-frame-box]").getAttribute("aria-current") === "true";
  line.className = `absolute border-2 ${busy ? "border-dashed border-accent-1-9" : on ? "border-accent-1-8" : f.over ? "border-accent-1-7" : "border-transparent"}`;
}
// A frame: its name and state above it, a box that shows selection, the canvas page inside, and a shield over an
// unselected frame so a click selects it rather than pressing what it shows.
function makeFrame({ x, y, width = 1280, scheme = "", tier = "product", name, kept = null, origin = "empty", from = "frame", surfaceId = null, boardId = null, key = uid() }) {
  const id = ++seq;
  const el = document.createElement("article");
  el.className = "absolute flex flex-col";
  el.dataset.frame = id;
  el.innerHTML = `<div data-frame-head class="flex items-center gap-2 min-w-0 h-7 pb-2 cursor-move" style="${HEAD}">
      <i class="icon ph ph-frame-corners p-0.5 fg-neutral-11" aria-hidden="true"></i>
      <span data-frame-name class="truncate text-sm font-medium fg-neutral-11"></span>
      <span data-frame-badge class="inline-flex items-center gap-1 ms-auto shrink-0 text-sm fg-neutral-11 tabular-nums"></span>
    </div>
    <div data-frame-box aria-current="false" class="relative bg-neutral-1">
      <div data-frame-edge aria-hidden="true" class="absolute" style="${UNZOOMED}"><div class="absolute border-2" style="inset: -2px"></div></div>
      <iframe src="canvas.html" title="Frame" class="relative block w-full border-0"></iframe>
      <div data-frame-empty class="absolute inset-0 flex items-center justify-center p-6 text-center text-base fg-neutral-11 pointer-events-none">Empty frame. Select it and say in the chat what goes here.</div>
      <div data-shield class="absolute inset-0"></div>
    </div>`;
  world.append(el);
  const frame = { id, key, thread: `frame-${key}`, el, x, y, width, scheme, tier, name: name || `Frame ${id}`, start: null, session: null, messages: null, origin, from, surfaceId, boardId,
    errors: [], found: [], fresh: false, rounds: 0, awaiting: false, picked: [], inspecting: false };
  if (kept) restoreVersions(frame, kept);
  const iframe = el.querySelector("iframe");
  frame.ready = new Promise((resolve) => {
    const done = () => iframe.contentWindow?.canvasReady && resolve(iframe.contentWindow);
    addEventListener("message", (e) => { if (e.source === iframe.contentWindow && e.data?.type === "nowind:canvas-ready") done(); });
    iframe.addEventListener("load", () => setTimeout(done, 0));
  });
  const box = el.querySelector("[data-frame-box]");
  for (const [type, over] of [["pointerenter", true], ["pointerleave", false]]) box.addEventListener(type, () => { frame.over = over; edge(frame); });
  frames.push(frame);
  place(frame);
  badge(frame);
  draw(frame);
  return frame;
}
function place(f) {
  f.el.style.left = `${f.x}px`;
  f.el.style.top = `${f.y}px`;
  f.el.style.width = `${f.width}px`;
  f.el.querySelector("[data-frame-name]").textContent = `${f.name} · ${f.width}`;
}
const frameOf = (win) => frames.find((x) => x.el.querySelector("iframe").contentWindow === win);

// The thread's state on the frame: working (and a dashed accent edge), an error, or what the checks found.
function badge(f) {
  paintChats();
  const status = chat.status(f.thread), b = f.el.querySelector("[data-frame-badge]");
  const busy = status === "busy";
  edge(f);
  b.innerHTML = busy ? '<i class="icon ph ph-circle-notch animate-spin p-0.5 fg-accent-1-11" aria-hidden="true"></i><span class="fg-accent-1-11">Working</span>'
    : status === "error" ? '<i class="icon ph ph-warning-circle p-0.5 fg-danger-11" aria-hidden="true"></i><span class="fg-danger-11">Error, see its chat</span>'
    : !current(f) ? "" : f.found.length ? `<i class="icon ph ph-warning p-0.5 fg-warning-11" aria-hidden="true"></i><span>${f.found.length} finding${f.found.length === 1 ? "" : "s"}</span>`
    : '<i class="icon ph ph-check-circle p-0.5 fg-success-11" aria-hidden="true"></i><span>No findings</span>';
}

async function draw(f) {
  const win = await f.ready;
  const iframe = f.el.querySelector("iframe"), messages = current(f);
  f.el.querySelector("[data-frame-empty]").hidden = !!messages;
  win.setZoom(view.z);
  win.setLook({ scheme: f.scheme, tier: f.tier });
  f.errors = [];
  win.draw(messages || [], { onAction: (a) => chat.act(f.thread, a, f.surfaceId), onError: (errs) => f.errors.push(...errs) });
  win.inspect(f.inspecting, f.picked);
  // A page is never shorter than its window, so it is measured from the least height, or it could only grow.
  win.fit = () => {
    iframe.style.height = `${current(f) ? 240 : 480}px`;
    iframe.style.height = `${win.document.documentElement.scrollHeight}px`;
  };
  if (!win.fitObserver) (win.fitObserver = new win.ResizeObserver(() => win.fit())).observe(win.document.body);
  win.fit();
  await win.document.fonts.ready;
  requestAnimationFrame(() => requestAnimationFrame(() => { win.fit(); check(f, win); }));
}

function check(f, win) {
  const found = [...(f.scopeFound || []), ...f.errors.map((e) => ({ kind: "Catalog", rule: "catalog", detail: e }))];
  if (current(f)) for (const r of win.audit()) for (const x of r.findings) found.push({ kind: r.kind, rule: x.rule || r.id, detail: [x.detail, x.where].filter(Boolean).join(" · "), node: x.node });
  f.found = found;
  badge(f);
  // The repair loop: the first check of a new drawing sends what it found back to the frame's thread, at most ROUNDS
  // times in a row, so a drawing that keeps failing stops and shows its findings instead of spending more turns.
  if (f.fresh && found.length && f.rounds < ROUNDS) {
    const text = `The canvas checks found ${found.length} problem${found.length === 1 ? "" : "s"} in surface ${f.surfaceId} at ${f.width}px, tier ${f.tier}. Fix them in the same surface (update_ui for the parts that change) so they pass:\n${found.map((x) => `- ${x.kind} ${x.rule}: ${x.detail}`).join("\n")}`;
    if (chat.repair(f.thread, text, `Fix ${found.length} canvas finding${found.length === 1 ? "" : "s"}`)) { f.rounds++; f.awaiting = true; }
  }
  f.fresh = false;
  if (f === selected) showChecks();
  save();
}

function showChecks() {
  const f = selected;
  const n = f && current(f) ? f.found?.length || 0 : 0, none = !f || !current(f);
  const label = none ? "Checks: select a drawn frame" : n ? `Checks: ${n} finding${n === 1 ? "" : "s"}` : "Checks: no findings";
  checksButton.setAttribute("aria-label", label);
  checksButton.title = label;
  checksButton.className = `inline-flex items-center justify-center shrink-0 ${n ? "h-8 ps-0 pe-4" : "size-8 p-0"} rounded-sm border border-transparent bg-transparent hover:bg-neutral-4 active:bg-neutral-5 fg-neutral-11 hover:fg-neutral-12 text-base font-medium tabular-nums cursor-pointer`;
  checksButton.innerHTML = n ? `<i class="icon ph ph-warning fg-warning-11 size-8 p-1.5 -ms-px" aria-hidden="true"></i><span>${n}</span>` : `<i class="icon ph ph-check-circle ${none ? "" : "fg-success-11 "}size-8 p-1.5 -m-px" aria-hidden="true"></i>`;
  if (none) {
    summary.textContent = "";
    panel.querySelector("[data-check-hint]").hidden = true;
    list.innerHTML = '<li class="px-4 py-3 text-base fg-neutral-11">Select a frame with a drawing in it to see what the checks found.</li>';
    return;
  }
  summary.textContent = f.found.length ? `${f.found.length} finding${f.found.length === 1 ? "" : "s"}` : "No findings";
  panel.querySelector("[data-check-hint]").hidden = !f.found.some((x) => x.node);
  const rows = f.found.length ? f.found : [{ kind: "All clear", rule: "", detail: `${f.name} passes the catalog check and the type, geometry and layout audits at ${f.width}px.` }];
  const body = (x) => `<i class="icon ph ${f.found.length ? "ph-warning fg-warning-11" : "ph-check-circle fg-success-11"} shrink-0" aria-hidden="true"></i><span class="min-w-0 break-words"><span class="font-medium">${esc(x.kind)}${x.rule ? ` · ${esc(x.rule)}` : ""}</span> <span class="fg-neutral-11">${esc(x.detail)}</span></span>`;
  list.innerHTML = rows.map((x, i) => `<li class="${i ? "border-t border-neutral-3" : ""}">${x.node
    ? `<button type="button" data-finding="${esc(x.node)}" class="flex items-first-line justify-start gap-2 w-full px-4 py-3 text-start text-base border-0 bg-transparent state hover:fg-neutral-12 cursor-pointer">${body(x)}</button>`
    : `<div class="flex items-first-line gap-2 px-4 py-3 text-base">${body(x)}</div>`}</li>`).join("");
}

// What the chat changes, above its composer: the board, or the selected frame and the components picked in it.
function paintTarget() {
  const f = selected, box = $("[data-target]");
  const chip = (icon, text, tone = "bg-neutral-3 fg-neutral-12") => `<span class="inline-flex items-center h-6 ps-0 pe-2.5 max-w-full rounded-full ${tone} text-sm font-mono font-medium"><i class="icon size-6 p-1.5 ph ph-${icon}" aria-hidden="true"></i><span class="truncate">${esc(text)}</span></span>`;
  if (group.length) {
    box.innerHTML = chip("frame-corners", `${group.length} frames selected`, "bg-accent-1-3 fg-accent-1-11") + `<span class="text-sm fg-neutral-11">Your message can change ${group.every(current) ? "any of them" : "those that aren't empty"}.</span>`;
    return;
  }
  if (!f) { box.innerHTML = chip("squares-four", "Board: each drawing becomes a new frame"); return; }
  const kinds = f.pickedKinds || [];
  box.innerHTML = chip("frame-corners", `${f.name} · ${f.width}${current(f) ? "" : " · empty"}`, "bg-accent-1-3 fg-accent-1-11")
    + f.picked.map((id, i) => `<span class="inline-flex items-center h-6 ps-0 pe-0 max-w-full rounded-full bg-neutral-12 fg-neutral-1 text-sm font-mono font-medium"><i class="icon size-6 p-1.5 ph ph-cursor-click" aria-hidden="true"></i><span class="truncate">${esc(kinds[i] ? `${kinds[i]} · ${id}` : id)}</span><button type="button" data-unpick="${esc(id)}" aria-label="Stop changing only ${esc(id)}" class="inline-flex items-center justify-center size-6 p-0 shrink-0 rounded-full state border-0 bg-transparent fg-neutral-1 cursor-pointer"><i class="icon size-6 p-1.5 ph ph-x" aria-hidden="true"></i></button></span>`).join("")
    + (f.picked.length ? "" : `<span class="text-sm fg-neutral-11">${current(f) ? "Double-click the frame to pick parts of it." : "Your message draws into this frame."}</span>`);
}
function paintChatHead() {
  const status = chat.status(selected ? selected.thread : BOARD), boardStatus = chat.status(BOARD);
  $("[data-chat-title]").textContent = selected ? selected.name : "Board";
  $("[data-chat-status]").textContent = status === "busy" ? "· working" : status === "error" ? "· error" : "";
  const back = $("[data-chat-board]");
  back.hidden = !selected;
  back.querySelector("[data-board-icon]").className = `icon ph ${boardStatus === "busy" ? "ph-circle-notch animate-spin" : "ph-squares-four"}`;
  back.title = boardStatus === "busy" ? "The board's chat is working: back to it (Escape)" : "Back to the board's chat (Escape)";
}

// Chats: every thread on the board, drawn by the Chat list contract: the board's own, then each frame's, newest first,
// with what it is doing where the time goes and the last thing you asked under it. Choosing one selects its frame.
function paintChats() {
  if (!chatsBox.matches(":popover-open")) return;
  const asked = (id) => {
    const last = chat.asked(id).replace(/\s+/g, " ");
    return last ? { preview: last.length > 90 ? last.slice(0, 89) + "…" : last } : { preview: "No messages yet" };
  };
  const state = (id, f) => {
    const s = chat.status(id);
    if (s === "busy") return { time: "Working" };
    if (s === "error") return { time: "Error" };
    if (f && current(f) && f.found?.length) return { time: `${f.found.length} finding${f.found.length === 1 ? "" : "s"}` };
    return {};
  };
  const items = [{ label: "Board", href: `#chat-${BOARD}`, ...asked(BOARD), ...state(BOARD) },
    ...[...frames].reverse().map((f) => ({ label: f.name, href: `#chat-${f.thread}`, ...asked(f.thread), ...state(f.thread, f) }))];
  chatsBox.innerHTML = render(lib.contracts.ChatList, { label: "Chats", frame: "flush", items });
  // The open thread by its id, not its name: two frames may share one.
  const open = `#chat-${selected ? selected.thread : BOARD}`;
  for (const a of chatsBox.querySelectorAll('a[href^="#chat-"]')) a.setAttribute("aria-current", a.getAttribute("href") === open ? "page" : "false");
}
chatsBox.addEventListener("toggle", paintChats);
chatsBox.addEventListener("click", (e) => {
  const a = e.target.closest('a[href^="#chat-"]');
  if (!a) return;
  e.preventDefault();
  const id = a.getAttribute("href").slice(6), f = frames.find((x) => x.thread === id);
  chatsBox.hidePopover();
  select(f || null);
  if (f) reveal(f);
});

function paintProps() {
  const f = selected;
  side.hidden = !f && !group.length;
  $("[data-side-title]").textContent = f ? f.name : `${group.length} frames`;
  for (const e of side.querySelectorAll("[data-one-frame]")) e.hidden = !f;
  placePanels();
  for (const c of document.querySelectorAll("[data-frame-props] select, [data-frame-props] button")) c.disabled = f ? c.matches("[data-export], [data-inspect]") && !current(f) : !group.length || c.matches("[data-export], [data-inspect], [data-version]");
  const label = $("[data-version-label]");
  const [n, of] = f ? position(f) : [0, 0];
  if (f) {
    $("[data-frame-width]").value = String(f.width);
    $("[data-frame-scheme]").value = f.scheme;
    $("[data-frame-tier]").value = f.tier;
    $("[data-inspect]").setAttribute("aria-pressed", String(f.inspecting));
    $('[data-version="prev"]').disabled = n <= 1;
    $('[data-version="next"]').disabled = n >= of;
    label.textContent = of ? `${n} of ${of}` : "None yet";
    label.title = f.session?.history.at(-1)?.why || "";
  } else if (group.length) {  // a value they share, or none
    $("[data-inspect]").setAttribute("aria-pressed", "false");
    for (const key of ["width", "scheme", "tier"]) {
      const c = $(`[data-frame-${key}]`);
      if (group.every((x) => x[key] === group[0][key])) c.value = String(group[0][key]); else c.selectedIndex = -1;
    }
  }
}

const select = (f) => selectAll(f ? [f] : []);
function selectAll(fs) {
  const f = fs.length === 1 ? fs[0] : null;
  if (selected && selected !== f) setInspect(selected, false);
  selected = f;
  group = f ? [] : fs;
  for (const x of frames) {
    x.el.querySelector("[data-frame-box]").setAttribute("aria-current", String(fs.includes(x)));
    edge(x);
    x.el.querySelector("[data-shield]").hidden = x === f;
  }
  chat.use(f ? f.thread : BOARD);
  paintProps();
  paintTarget();
  paintChatHead();
  showChecks();
}
async function setInspect(f, on, ids = f.picked) {
  f.inspecting = on && !!current(f);
  f.picked = f.inspecting ? ids : [];
  if (!f.inspecting) f.pickedKinds = [];
  (await f.ready).inspect(f.inspecting, f.picked);
  if (f === selected) { paintProps(); paintTarget(); }
}
function remove(fs) {
  for (const f of fs) { f.el.remove(); chat.drop(f.thread); }
  frames = frames.filter((x) => !fs.includes(x));
  select(null);
  empty.hidden = frames.length > 0;
  save();
}
// Where a new frame goes: right of the rightmost frame, level with the top one; the first one in view.
function nextSpot() {
  if (!frames.length) { const r = board.getBoundingClientRect(); return toWorld(r.left + Math.min(480, r.width / 3), r.top + 120); }
  const right = Math.max(...frames.map((f) => f.x + f.width));
  return { x: right + GAP, y: Math.min(...frames.map((f) => f.y)) };
}
function addFrame(opts, { focus = true } = {}) {
  empty.hidden = true;
  const f = makeFrame(opts);
  if (focus) select(f);
  save();
  return f;
}
// A frame's versions are its kernel Session: the first drawing is the start, each later one a transaction from the
// version before (transition: the components removed and put, the data keys set) whose why is what was asked. Past
// VERSIONS, the oldest transaction folds into the start. A surface the kernel can't read starts the history over.
const sync = (f) => { f.messages = f.session ? toMessages({ ...f.session.doc, surfaceId: f.surfaceId }) : null; };
const position = (f) => (f.session ? [f.session.history.length + 1, f.session.history.length + f.session.undone.length + 1] : [0, 0]);
function pushVersion(f, messages, why = "") {
  let doc = null;
  try { doc = fromMessages(messages); } catch (e) { console.warn("studio: the kernel can't read this surface, so its history starts over", e); }
  if (doc && f.session) {
    let r;
    try { r = f.session.run(transition(f.session.doc, { ...doc, surfaceId: f.session.doc.surfaceId }), { why: why || "a new drawing" }); } catch (e) { r = { status: "refused", errors: [e.message] }; }
    if (r.status !== "applied") doc = null, console.warn("studio: the kernel refused the new version, so its history starts over", r.errors);
    while (doc && f.session.history.length >= VERSIONS) f.start = run(f.start, f.session.history.shift().steps).doc;
  }
  if (doc && !f.session) { f.start = doc; f.session = new Session(doc); }
  if (doc) try { sync(f); return; } catch {}  // a surface the kernel can't spell back (an empty data key) is kept as it came
  f.start = null; f.session = null; f.messages = messages;
}
// The kept form of a frame's versions, as the kernel spells them: the start surface, then each transaction applied
// (history) and each undone one (undone, the next redo last) as {why, steps}, every step a nowind-surface command line.
const keepVersions = (f, all) => (!f.session ? (f.messages ? { messages: f.messages } : null)
  : all ? { start: f.start, history: f.session.history.map(({ why, steps }) => ({ why, steps: steps.map(print) })), undone: f.session.undone.map(({ why, steps }) => ({ why, steps: steps.map(print) })) }
    : { start: f.session.doc, history: [], undone: [] });
function restoreVersions(f, kept) {
  try {
    if (kept.start) {
      f.start = kept.start;
      f.session = new Session(kept.start);
      const replay = (list) => { const from = f.session.history.length; for (const t of list) { const r = f.session.run(t.steps.map(parse), { why: t.why }); if (r.status !== "applied") throw new Error(r.errors.join("; ")); } return f.session.history.length - from; };
      replay(kept.history);
      for (let n = replay([...kept.undone].reverse()); n > 0; n--) f.session.undo();  // a transaction that changes nothing makes no version, so none is undone for it
      sync(f);
    } else if (kept.messages) pushVersion(f, kept.messages);
  } catch (e) {  // the start survives a history that doesn't replay, so the frame isn't left empty
    console.warn("studio: a frame's kept history didn't replay, so it opens at its first version", e);
    try { f.start = kept.start; f.session = new Session(kept.start); sync(f); } catch { f.session = null; f.messages = null; }
  }
}
function stepVersion(f, d) {
  if (!f.session || !(d < 0 ? f.session.undo() : f.session.redo())) return;
  sync(f);
  f.picked = [];
  f.scopeFound = [];
  paintProps();
  paintTarget();
  draw(f);
}
// Copies go right of what is copied, in the same arrangement, and take the selection.
function duplicate(fs) {
  const dx = Math.max(...fs.map((f) => f.x + f.width)) - Math.min(...fs.map((f) => f.x)) + GAP;
  selectAll(fs.map((f) => copyOf(f, f.x + dx)));
}
function copyOf(f, x) {
  const messages = current(f);
  const surfaceId = messages ? `${f.surfaceId}-copy-${uid().slice(0, 4)}` : null;
  const copy = messages && JSON.parse(JSON.stringify(messages).replaceAll(`"surfaceId":${JSON.stringify(f.surfaceId)}`, `"surfaceId":${JSON.stringify(surfaceId)}`));
  return addFrame({ x, y: f.y, width: f.width, scheme: f.scheme, tier: f.tier, name: `${f.name} copy`, kept: copy ? { messages: copy } : null, origin: "copy", surfaceId }, { focus: false });
}

// The agent's surfaces: a frame's thread draws into its frame; the board's thread draws a new frame for each surface,
// or redraws the frame it made for that surface before, or one of those selected when it was asked. A new frame doesn't take the selection, so the board's chat
// stays in view while it works.
// The frame the board drew a surface in: the last one it did, whoever made the frame (boardId, kept with it).
const boardFrame = (surfaceId) => frames.find((x) => x.boardId === surfaceId) || frames.find((x) => x.from === BOARD && x.surfaceId === surfaceId);
board.addEventListener("nowind:surface", (e) => {  // chat.js sends it to the page's [data-canvas], the board
  const d = e.detail;
  let f = d.thread === BOARD
    ? [sent.get(d.surfaceId)].find((x) => frames.includes(x)) || boardFrame(d.surfaceId) || addFrame({ ...nextSpot(), name: d.surfaceId, from: BOARD, origin: "agent" }, { focus: false })
    : frames.find((x) => x.thread === d.thread);
  if (!f) return;
  if (d.thread === BOARD) for (const x of frames) x.boardId = x === f ? d.surfaceId : x.boardId === d.surfaceId ? null : x.boardId;
  // A pick limits the frame's own chat, so what the board draws isn't held to one left from an earlier message.
  f.scopeFound = f.scope && d.thread !== BOARD ? scopeFindings(f.scope, d.messages) : [];
  f.scope = null;
  if (!f.scopeFound.length) f.scopeBase = null;
  Object.assign(f, { surfaceId: d.surfaceId, fresh: true });
  pushVersion(f, d.messages, chat.asked(d.thread).replace(/\s+/g, " ").slice(0, 160));  // the thread that drew it: the frame's, or the board's
  // A pick stays while its components are still there, so a follow-up message changes the same part.
  const left = new Set(partsOf(d.messages).components.map((c) => c.id));
  f.picked = f.picked.filter((id) => left.has(id));
  f.pickedKinds = f.picked.map((id) => kindOf(f, id));
  if (f.origin === "empty") f.origin = "agent";
  if (/^Frame \d+$/.test(f.name)) f.name = d.surfaceId;
  if (f.awaiting) f.awaiting = false; else f.rounds = 0;
  place(f);
  if (selection().includes(f)) { paintProps(); paintTarget(); paintChatHead(); }
  draw(f);
});
chatEl.addEventListener("nowind:thread", (e) => {
  const f = frames.find((x) => x.thread === e.detail.id);
  if (f) badge(f);
  paintChatHead();
  paintChats();
  save();
});
chatEl.addEventListener("nowind:reveal", (e) => {
  const { thread, surfaceId } = e.detail;
  const f = thread === BOARD ? boardFrame(surfaceId) : frames.find((x) => x.thread === thread);
  if (f) reveal(f);
});

// A surface's parts: its components, the data its messages set, and each component's children by id (any prop that
// names other components, children or a named slot).
const partsOf = (messages) => {
  const components = messages?.find((m) => m.updateComponents)?.updateComponents.components || [];
  // A top-level key's path is one JSON pointer segment: ~1 a slash, ~0 a tilde, as the kernel writes them.
  const data = Object.fromEntries((messages || []).filter((m) => m.updateDataModel && /^\/[^/]+$/.test(m.updateDataModel.path)).map((m) => [m.updateDataModel.path.slice(1).replace(/~1/g, "/").replace(/~0/g, "~"), m.updateDataModel.value]));
  return { components, data };
};
const kidsOf = (components) => {
  const ids = new Set(components.map((c) => c.id));
  return new Map(components.map((c) => [c.id, Object.entries(c).filter(([k]) => k !== "id").flatMap(([, v]) => (Array.isArray(v) ? v : [v])).filter((v) => typeof v === "string" && ids.has(v) && v !== c.id)]));
};
const subtree = (components, roots) => {
  const kids = kidsOf(components), out = new Set();
  const go = (id) => { if (out.has(id)) return; out.add(id); (kids.get(id) || []).forEach(go); };
  roots.forEach(go);
  return out;
};
// The scope check: after a message sent with components picked, every component that changed, appeared or went away
// outside the picked ones and what they hold is a finding, so the repair loop asks the agent to put it back.
function scopeFindings(scope, messages) {
  const before = new Map(scope.before.map((c) => [c.id, JSON.stringify(c)]));
  const now = partsOf(messages).components, after = new Map(now.map((c) => [c.id, JSON.stringify(c)]));
  const inside = new Set([...subtree(scope.before, scope.picked), ...subtree(now, scope.picked)]);
  const out = [];
  for (const [id, json] of after) if (!inside.has(id) && before.get(id) !== json) out.push({ kind: "Scope", rule: "scope", node: before.has(id) ? id : undefined, detail: before.has(id) ? `${id} changed outside the picked ${scope.picked.join(", ")}; put it back as it was: ${before.get(id)}` : `${id} was added outside the picked ${scope.picked.join(", ")}; remove it` });
  for (const id of before.keys()) if (!inside.has(id) && !after.has(id)) out.push({ kind: "Scope", rule: "scope", detail: `${id} was removed outside the picked ${scope.picked.join(", ")}; put it back as it was: ${before.get(id)}` });
  return out;
}

// What the page sends with a message, so update_ui can change a surface as it stands: the frame's, or for the board's
// chat those of the selected frames.
board.canvasSurfaces = (threadId) => {
  if (threadId === BOARD) return sent.size ? Object.fromEntries([...sent].map(([id, f]) => [id, partsOf(current(f))])) : undefined;
  const f = frames.find((x) => x.thread === threadId);
  if (!f || !current(f)) return undefined;
  return { [f.surfaceId]: partsOf(current(f)) };
};

// What the agent is told with each message of a thread: the board's rules, or the frame it belongs to and what is picked.
board.canvasContext = (threadId) => {
  if (threadId === BOARD) {
    sent = new Map();  // two frames may show the same surfaceId: the second goes out under one of its own
    for (const f of group) if (current(f)) sent.set(sent.has(f.surfaceId) ? `${f.surfaceId}-${uid().slice(0, 4)}` : f.surfaceId, f);
    const picked = sent.size ? ` The user selected these frames, and "these" means them: ${[...sent].map(([id, f]) => `surface ${id} ("${f.name}", ${f.width}px wide, tier ${f.tier}${f.scheme ? `, ${f.scheme} mode` : ""}), its components now: ${JSON.stringify(partsOf(current(f)).components)}`).join("; ")}. To change one, use update_ui with its surfaceId, or render_ui with that surfaceId for a new design; change only those the message asks for.` : "";
    return `[Canvas: this is the board's chat. Each surface you draw with render_ui becomes a new frame on the board; give each its own surfaceId. Drawing an earlier surfaceId again redraws that frame.${picked}]`;
  }
  const f = frames.find((x) => x.thread === threadId);
  if (!f) return "";
  const look = `${f.width}px wide, tier ${f.tier}${f.scheme ? `, ${f.scheme} mode` : ""}`;
  if (!current(f)) return `[Canvas: this chat belongs to an empty frame, "${f.name}" (${look}). Draw what the message asks for into it with render_ui and a new surfaceId.]`;
  const kinds = f.pickedKinds || [];
  const picked = f.picked.length ? ` The user picked these components in it: ${f.picked.map((id, i) => `${id}${kinds[i] ? ` (${kinds[i]})` : ""}`).join(", ")}. Change only those and what they hold, with update_ui; every other component stays exactly as it is.` : "";
  // Remember the pick and the surface it was made on, for the scope check of the drawing that answers it. A repair
  // round for the same pick keeps the surface from before the first edit, so putting a component back counts as fixed.
  const same = f.scopeBase && f.awaiting && f.scopeBase.picked.join() === f.picked.join();
  f.scope = f.picked.length ? (same ? f.scopeBase : { picked: [...f.picked], before: partsOf(current(f)).components }) : null;
  f.scopeBase = f.scope;
  return `[Canvas: this chat belongs to the frame showing surface ${f.surfaceId} (${look}). Change that surface: update_ui with surfaceId ${f.surfaceId} for an edit to part of it, render_ui for a new design.${picked} Its components now: ${JSON.stringify(partsOf(current(f)).components)}]`;
};

// Insert: the catalog's blocks and patterns as the trees it holds, and each component from its contract's first example.
const insert = $("[data-insert]");
const options = (label, items) => items.length ? `<optgroup label="${label}">${items.map(([v, t]) => `<option value="${v}">${esc(t)}</option>`).join("")}</optgroup>` : "";
insert.insertAdjacentHTML("beforeend", options("Blocks", Object.entries(lib.catalog.blocks || {}).map(([id, b]) => [`blocks:${id}`, b.name]))
  + options("Patterns", Object.entries(lib.catalog.patterns || {}).map(([id, p]) => [`patterns:${id}`, p.name]))
  + options("Components", Object.keys(lib.catalog.components).filter((n) => lib.contracts[n]?.examples?.length).sort().map((n) => [`component:${n}`, n])));
function treeSurface(kind, id, surfaceId) {
  const p = lib.catalog[kind][id];
  return [{ createSurface: { surfaceId, catalogId: "nowind" } }, ...Object.entries(p.data || {}).map(([k, value]) => ({ updateDataModel: { surfaceId, path: `/${escapeKey(k)}`, value } })), { updateComponents: { surfaceId, components: p.components } }];
}
function componentSurface(name, surfaceId) {
  const contract = lib.contracts[name], schema = lib.catalog.components[name], ex = contract.examples[0].props || {};
  const root = { id: "root", component: name }, nodes = [], data = {};
  for (const [k, p] of Object.entries(contract.props)) {
    if (k === "id" || !(k in schema.properties) || p.type === "children") continue;
    if (contract.a2ui?.bind?.[k]) { root[k] = { path: `/sample/${k}` }; data[k] = ex[k] ?? (p.type === "boolean" ? false : ""); }
    else if (ex[k] !== undefined) root[k] = ex[k];
  }
  if (schema.properties.children) { const kids = ["One", "Two", "Three"].map((t, i) => ({ id: `text-${i + 1}`, component: "Text", text: t })); root.children = kids.map((k) => k.id); nodes.push(...kids); }
  for (const k of schema.required || []) if (root[k] === undefined && contract.props[k]?.type === "string") root[k] = name;
  return [{ createSurface: { surfaceId, catalogId: "nowind" } }, ...(Object.keys(data).length ? [{ updateDataModel: { surfaceId, path: "/sample", value: data } }] : []), { updateComponents: { surfaceId, components: [root, ...nodes] } }];
}
insert.addEventListener("change", () => {
  const [kind, id] = insert.value.split(":");
  insert.value = "";
  if (!id) return;
  const surfaceId = `${id.toLowerCase()}-${uid().slice(0, 4)}`;
  const messages = kind === "component" ? componentSurface(id, surfaceId) : treeSurface(kind, id, surfaceId);
  const name = kind === "component" ? id : lib.catalog[kind][id].name;
  const target = selected && !current(selected) ? selected : null;
  if (target) {  // an empty frame takes the insert, and keeps its thread
    Object.assign(target, { name, surfaceId, origin: "insert" });
    pushVersion(target, messages, `insert ${kind} ${id}`);
    place(target);
    select(target);
    draw(target);
    return;
  }
  addFrame({ ...nextSpot(), width: kind === "component" ? 768 : 1280, name, kept: { messages }, origin: "insert", surfaceId });
});

// The selected frames' look, and one frame's versions, copy and export.
const look = (key, value) => { for (const f of selection()) { f[key] = key === "width" ? Number(value) : value; place(f); draw(f); } paintTarget(); };
$("[data-frame-width]").addEventListener("change", (e) => look("width", e.target.value));
$("[data-frame-scheme]").addEventListener("change", (e) => look("scheme", e.target.value));
$("[data-frame-tier]").addEventListener("change", (e) => look("tier", e.target.value));
async function exportFrame(kind) {
  if (!selected || !current(selected)) return;
  const win = await selected.ready;
  const text = kind === "html" ? win.document.querySelector("[data-root]").innerHTML.trim() : JSON.stringify(current(selected), null, 2);
  try { await navigator.clipboard.writeText(text); say(kind === "html" ? "Copied the frame's HTML." : "Copied the A2UI messages."); }
  catch { say("The browser refused the clipboard."); }
  setTimeout(() => say(""), 2000);
}

// The tools, the view and the side panel.
function setTool(t) {
  tool = t;
  for (const b of document.querySelectorAll("[data-tool]")) b.setAttribute("aria-pressed", String(b.dataset.tool === t));
  board.style.cursor = t === "hand" || space ? "grab" : t === "frame" ? "crosshair" : "";
}
document.addEventListener("click", (e) => {
  const t = e.target.closest("[data-tool]"), z = e.target.closest("[data-zoom]"), x = e.target.closest("[data-export]"), v = e.target.closest("[data-version]");
  const pick = e.target.closest("[data-finding]"), unpick = e.target.closest("[data-unpick]");
  if (t) setTool(t.dataset.tool);
  if (z) ({ in: () => zoomAt(view.z * 1.25), out: () => zoomAt(view.z / 1.25), reset: () => zoomAt(1), fit: fitAll })[z.dataset.zoom]();
  if (x) exportFrame(x.dataset.export);
  if (e.target.closest("[data-duplicate]") && selection().length) return duplicate(selection());
  if (e.target.closest("[data-delete]") && selection().length) return remove(selection());
  if (!selected) return;
  if (v) stepVersion(selected, v.dataset.version === "prev" ? -1 : 1);
  if (e.target.closest("[data-inspect]")) setInspect(selected, !selected.inspecting);
  if (e.target.closest("[data-chat-board]")) select(null);
  if (pick) setInspect(selected, true, [pick.dataset.finding]).then(() => { selected.pickedKinds = [kindOf(selected, pick.dataset.finding)]; paintTarget(); });
  if (unpick) { const f = selected, i = f.picked.indexOf(unpick.dataset.unpick); f.picked = f.picked.filter((_, j) => j !== i); f.pickedKinds = (f.pickedKinds || []).filter((_, j) => j !== i); setInspect(f, f.inspecting, f.picked); }
});
const kindOf = (f, id) => current(f)?.find((m) => m.updateComponents)?.updateComponents.components.find((c) => c.id === id)?.component || "";

// Pointer: pan with the Hand tool, Space or the middle button; drag a frame by its name or (with Move) its body, and
// the others selected with it; Shift-click adds a frame to the selection or takes it out; click empty canvas to deselect, or with the Frame tool to place an empty frame there.
let drag = null;
const shields = (on) => { for (const f of frames) f.el.querySelector("iframe").style.pointerEvents = on ? "none" : ""; };
board.addEventListener("pointerdown", (e) => {
  if (e.target.closest("[data-agent-chat], [data-side], [role=toolbar]")) return;
  // preventDefault below keeps focus where it was, so a field or list would go on taking the canvas's keys.
  if (typing(document.activeElement)) document.activeElement.blur();
  const frameEl = e.target.closest("[data-frame]"), f = frameEl && frames.find((x) => x.id === Number(frameEl.dataset.frame));
  const pan = tool === "hand" || space || e.button === 1;
  if (pan) drag = { kind: "pan", sx: e.clientX, sy: e.clientY, vx: view.x, vy: view.y };
  else if (f && tool !== "frame") {
    const onHead = e.target.closest("[data-frame-head], [data-frame-edge]"), onShield = e.target.closest("[data-shield]");
    const among = group.includes(f);
    if (e.shiftKey) selectAll(selection().includes(f) ? selection().filter((x) => x !== f) : [...selection(), f]);
    else if (!among && selected !== f) select(f);
    // A press on one of several may start a drag of them all, so it selects that one only when let go without moving.
    if ((onHead || onShield) && selection().includes(f)) drag = { kind: "frame", only: among && !e.shiftKey ? f : null, sx: e.clientX, sy: e.clientY, from: selection().map((x) => ({ f: x, x: x.x, y: x.y })), moved: false };
  } else if (!f && tool === "frame") {
    const w = toWorld(e.clientX, e.clientY);
    addFrame({ x: Math.round(w.x), y: Math.round(w.y), width: 1280 });
    setTool("move");
    return;
  } else if (!f) { if (!e.shiftKey) select(null); drag = { kind: "pan", sx: e.clientX, sy: e.clientY, vx: view.x, vy: view.y }; }
  if (!drag) return;
  e.preventDefault();
  board.setPointerCapture(e.pointerId);
  shields(true);
  if (drag.kind === "pan") board.style.cursor = "grabbing";
});
board.addEventListener("pointermove", (e) => {
  if (!drag) return;
  const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
  if (drag.kind === "pan") { view.x = drag.vx + dx; view.y = drag.vy + dy; paintView(); }
  if (drag.kind === "frame" && (drag.moved ||= Math.hypot(dx, dy) > 3)) for (const s of drag.from) { s.f.x = Math.round(s.x + dx / view.z); s.f.y = Math.round(s.y + dy / view.z); place(s.f); }
});
const end = () => { if (!drag) return; if (drag.only && !drag.moved) select(drag.only); drag = null; shields(false); setTool(tool); save(); };
board.addEventListener("pointerup", end);
board.addEventListener("pointercancel", end);
// A double-click on a frame (its shield, or the selected frame's page) picks inside it.
board.addEventListener("dblclick", (e) => { const f = selected; if (f && e.target.closest("[data-frame]") === f.el && current(f)) setInspect(f, true); });

// Wheel and pinch: Ctrl or ⌘ (a trackpad pinch sends Ctrl, except in Safari) zooms at the pointer; otherwise the canvas pans.
let saveSoon = 0;
function wheel(dx, dy, ctrl, cx, cy) {
  if (ctrl) { zoomAt(view.z * Math.exp(-dy * 0.01), cx, cy); return; }
  view.x -= dx; view.y -= dy; paintView();
  clearTimeout(saveSoon); saveSoon = setTimeout(save, 300);
}
board.addEventListener("wheel", (e) => {
  if (e.target.closest("[data-agent-chat], [data-side], [popover]")) return;
  e.preventDefault();
  wheel(e.deltaX, e.deltaY, e.ctrlKey || e.metaKey, e.clientX, e.clientY);
}, { passive: false });
// Safari sends a pinch as gesture events with the scale since it began, not as a wheel with Ctrl. On a touch screen the
// fingers' drag ends, since it would pan against the zoom.
let pinch = null;
function gesture(type, scale, cx, cy) {
  if (type === "gesturestart") { end(); pinch = { z: view.z, cx, cy }; }
  else if (pinch) zoomAt(pinch.z * scale, pinch.cx, pinch.cy);
}
for (const type of ["gesturestart", "gesturechange"]) board.addEventListener(type, (e) => {
  if (e.target.closest("[data-agent-chat], [data-side], [popover]")) return;
  e.preventDefault();
  gesture(type, e.scale, e.clientX, e.clientY);
}, { passive: false });

// Keys, after Figma: V, H, F for the tools, Space held to pan, I or Enter to pick inside the selected frame, Escape up
// a level (the pick's parent, then out of picking, then the board), ⌘D duplicate, ⌘Z and ⇧⌘Z versions, Delete, + and −
// zoom, Shift+0 is 100% and Shift+1 fits every frame. None while typing or in an open list, and Enter and Space press a
// button or link reached with the keyboard; one that was clicked leaves them to the canvas. None under a modal dialog
// (the search, the site map), which the keys would act behind. Keys pressed inside a frame arrive as messages.
const typing = (el) => el && (el.isContentEditable || el.closest("input, textarea, select"));
// Whether focus got where it is by Tab, from inside a frame too, not a press. :focus-visible can't say: a key pressed
// after a click turns it on.
let tabbed = false;
addEventListener("pointerdown", () => { tabbed = false; }, true);
addEventListener("keydown", (e) => { if (e.key === "Tab") tabbed = true; }, true);
addEventListener("blur", () => { if (document.activeElement?.tagName === "IFRAME") tabbed = true; });
const pressing = (e) => tabbed && (e.key === "Enter" || e.key === " ") && e.target.matches?.("button, a, summary");
async function escape() {
  const f = selected;
  if (f?.inspecting) {
    if (f.picked.length) { f.picked = (await f.ready).pickParent(); f.pickedKinds = f.picked.map((id) => kindOf(f, id)); paintTarget(); }
    else setInspect(f, false);
  } else if (selection().length) select(null);
  setTool("move");
}
function key(e, prevent = () => {}) {
  const k = e.key.toLowerCase(), mod = e.meta || e.ctrl;
  if (e.up) { if (e.key === " " && space) { space = false; setTool(tool); } return; }
  if (mod) {
    if (k === "d" && selection().length) { prevent(); duplicate(selection()); }
    else if (k === "z" && selected) { prevent(); stepVersion(selected, e.shift ? 1 : -1); }
    return;
  }
  if (e.alt) return;
  if (k === " ") { prevent(); if (!space) { space = true; setTool(tool); } return; }
  if (e.shift && e.code === "Digit0") return zoomAt(1);
  if (e.shift && e.code === "Digit1") return fitAll();
  if (k === "v") setTool("move");
  else if (k === "h") setTool("hand");
  else if (k === "f") setTool("frame");
  else if ((k === "i" || k === "enter") && selected && current(selected)) { prevent(); setInspect(selected, !selected.inspecting || k === "enter"); }
  else if ((k === "delete" || k === "backspace") && selection().length) remove(selection());
  else if (k === "escape") escape();
  else if (k === "=" || k === "+") zoomAt(view.z * 1.25);
  else if (k === "-") zoomAt(view.z / 1.25);
}
const fromEvent = (e) => ({ key: e.key, code: e.code, shift: e.shiftKey, meta: e.metaKey, ctrl: e.ctrlKey, alt: e.altKey });
// Escape closes an open popup first.
const closing = (e) => e.key === "Escape" && document.querySelector("[popover]:popover-open");
addEventListener("keydown", (e) => { if (!document.querySelector(":modal") && !typing(document.activeElement) && !closing(e) && !pressing(e) && !e.target.closest?.("[data-agent-chat]")) key(fromEvent(e), () => e.preventDefault()); });
addEventListener("keyup", (e) => { if (e.key === " ") key({ ...fromEvent(e), up: true }); });
addEventListener("message", (e) => {
  const f = frameOf(e.source);
  if (!f) return;
  const d = e.data;
  if (d?.type === "nowind:canvas-key") key(d);
  else if (d?.type === "nowind:canvas-wheel") { const r = f.el.querySelector("iframe").getBoundingClientRect(); wheel(d.dx, d.dy, d.ctrl, r.left + d.x * view.z, r.top + d.y * view.z); }
  else if (d?.type === "nowind:canvas-gesture") { const r = f.el.querySelector("iframe").getBoundingClientRect(); gesture(d.gesture, d.scale, r.left + d.x * view.z, r.top + d.y * view.z); }
  else if (d?.type === "nowind:canvas-dblclick" && f === selected && current(f)) setInspect(f, true);
  else if (d?.type === "nowind:canvas-pick" && f === selected) { f.picked = d.ids; f.pickedKinds = d.kinds; paintTarget(); }
});

// What the bars take from the board's foot, with the gap around them. Where the chat and the side panel don't fit side by
// side (a phone, or a narrow window with large text), the side panel sits right above the bars, and starts collapsed, so
// the chat keeps the room over it; there, opening the one collapses the other.
const narrow = matchMedia("(max-width: 639px)");
const gutter = () => parseFloat(getComputedStyle(bars).insetBlockEnd);
// The two panels and the gaps around them are 188 units wide (w-96, w-80 and three of 4), and the gutter is 4.
const tight = () => narrow.matches || board.offsetWidth < 47 * gutter();
const foot = () => bars.offsetHeight + 2 * gutter() + (tight() && !side.hidden ? Math.min(side.offsetHeight, board.offsetHeight / 2) + gutter() : 0);
let wasTight = null;
function placePanels() {
  if (tight() !== wasTight) { wasTight = tight(); openSide(!wasTight); }
  const gap = gutter(), clear = bars.offsetHeight + 2 * gap;
  Object.assign(side.style, tight()
    ? { insetBlockStart: "auto", insetBlockEnd: `${clear}px`, maxBlockSize: "50%" }
    : { insetBlockStart: `${gap}px`, insetBlockEnd: "auto", maxBlockSize: `calc(100% - ${clear + gap}px)` });
  // Above the bars it opens upward, so its bar goes to its foot: the caret stays where it was pressed, and a second press
  // closes it instead of landing on Delete.
  side.classList.toggle("flex-col", !tight());
  side.classList.toggle("flex-col-reverse", tight());
  sideToggle.parentElement.classList.toggle("border-b", !tight());
  sideToggle.parentElement.classList.toggle("border-t", tight());
  $("[data-export-note]").style.insetBlockEnd = `${clear}px`;
  capChat();
}
const sideToggle = $("[data-side-collapse]");
function openSide(open) {
  if (open && tight()) openChat(false);
  sideToggle.setAttribute("aria-expanded", String(open));
  sideToggle.setAttribute("aria-label", open ? "Collapse settings" : "Expand settings");
  sideToggle.title = open ? "Collapse settings" : "Expand settings";
  sideToggle.querySelector("i").classList.toggle("ph-caret-down", open);
  sideToggle.querySelector("i").classList.toggle("ph-caret-up", !open);
  $("[data-side-body]").hidden = !open;
}
sideToggle.addEventListener("click", () => openSide(sideToggle.getAttribute("aria-expanded") !== "true"));

// The chat panel floats: drag it by its title bar; collapse it to the bar. It is as tall as what it holds, up to the
// tools at the board's foot, where the feed scrolls; never under 240px.
// chatPlace is where it was last dropped, in px. The panel stays inside the board whatever its size now: the whole width
// and, unless it is collapsed, at least that 240px, so a place from a larger window opens in view and comes back with it.
let chatPlace = null;
const capChat = () => {
  if (chatPlace) {
    const { x, y, w } = chatPlace, open = collapse.getAttribute("aria-expanded") === "true";
    Object.assign(chatEl.style, { insetInlineStart: `clamp(0px, ${x}px, max(0px, 100% - ${w}px))`, insetInlineEnd: "auto", insetBlockStart: `clamp(0px, ${y}px, max(0px, 100% - ${(open ? 240 : 48) + foot()}px))`, inlineSize: `${w}px`, maxInlineSize: "100%" });
  }
  chatEl.style.maxBlockSize = `max(240px, 100% - ${chatEl.style.insetBlockStart || "4 * var(--spacing)"} - ${foot()}px)`;
};
const handle = $("[data-chat-handle]"), collapse = $("[data-chat-collapse]");
placePanels();
let chatDrag = null;
handle.addEventListener("pointerdown", (e) => {
  if (e.target.closest("button")) return;
  const r = chatEl.getBoundingClientRect(), b = board.getBoundingClientRect();
  chatDrag = { w: r.width, moved: false, sx: e.clientX, sy: e.clientY, x: r.left - b.left, y: r.top - b.top };
  handle.setPointerCapture(e.pointerId);
  shields(true);
});
handle.addEventListener("pointermove", (e) => {
  if (!chatDrag) return;
  chatDrag.moved = true;
  chatPlace = { x: chatDrag.x + e.clientX - chatDrag.sx, y: chatDrag.y + e.clientY - chatDrag.sy, w: chatDrag.w };
  capChat();
});
const chatEnd = () => {
  if (!chatDrag) return;
  const { moved, w } = chatDrag;
  chatDrag = null;
  shields(false);
  if (!moved) return;
  // Kept where it shows, not where the pointer went past the edge.
  const r = chatEl.getBoundingClientRect(), b = board.getBoundingClientRect();
  chatPlace = { x: r.left - b.left, y: r.top - b.top, w };
  capChat();
  localStorage.setItem(`${KEY}-chat`, JSON.stringify({ x: `${chatPlace.x}px`, y: `${chatPlace.y}px`, w: `${w}px` }));
};
handle.addEventListener("pointerup", chatEnd);
handle.addEventListener("pointercancel", chatEnd);
function openChat(open) {
  if (open && tight()) openSide(false);
  collapse.setAttribute("aria-expanded", String(open));
  collapse.setAttribute("aria-label", open ? "Collapse chat" : "Expand chat");
  collapse.title = open ? "Collapse chat" : "Expand chat";
  collapse.querySelector("i").classList.toggle("ph-caret-down", open);
  collapse.querySelector("i").classList.toggle("ph-caret-up", !open);
  $("[data-chat-body]").hidden = !open;
  capChat();
}
collapse.addEventListener("click", () => openChat(collapse.getAttribute("aria-expanded") !== "true"));

let saveFailed = false;
const saved = () => { if (saveFailed) { saveFailed = false; say(""); } };
// The board is kept between visits: each frame's place, look, versions and thread, the board's thread, and the view. A
// thread that was working when the page closed comes back idle. When storage is full, older versions go first.
function save() {
  // A thread is kept without the context the page added to each message (the frame's components, sent fresh each time).
  const lean = (id) => chat.history(id).map((m) => (m.role === "user" ? { ...m, content: m.content.replace(/\n\n\[Canvas:[\s\S]*$/, "") } : m));
  const keep = (versions) => frames.map((f) => ({ key: f.key, x: f.x, y: f.y, width: f.width, scheme: f.scheme, tier: f.tier, name: f.name, origin: f.origin, from: f.from, surfaceId: f.surfaceId, boardId: f.boardId,
    kept: keepVersions(f, versions), history: lean(f.thread) }));
  const state = (versions) => JSON.stringify({ view, board: lean(BOARD), frames: keep(versions) });
  try { localStorage.setItem(KEY, state(true)); saved(); return; } catch {}
  try { localStorage.setItem(KEY, state(false)); saved(); return; } catch {}
  if (!saveFailed) { saveFailed = true; say("The browser's storage is full, so the board isn't being kept; delete frames you no longer need."); }
}
try {
  const kept = JSON.parse(localStorage.getItem(KEY) || "null");
  if (kept) {
    Object.assign(view, kept.view);
    if (kept.board?.length) chat.restore(BOARD, kept.board);
    for (const f of kept.frames || []) {
      // A board kept before the kernel held the versions (versions and v, or messages) comes back as its current one.
      const frame = makeFrame({ ...f, kept: f.kept || (f.versions?.length ? { messages: f.versions[f.v ?? f.versions.length - 1] } : f.messages ? { messages: f.messages } : null) });
      if (f.history?.length) chat.restore(frame.thread, f.history);
    }
  }
  const c = JSON.parse(localStorage.getItem(`${KEY}-chat`) || "null");
  if (c?.x) { chatPlace = { x: parseFloat(c.x) || 0, y: parseFloat(c.y) || 0, w: parseFloat(c.w) || chatEl.offsetWidth }; capChat(); }
} catch (e) { console.warn("studio: the kept board didn't load", e); }
empty.hidden = frames.length > 0;
select(null);
for (const e of [bars, side, board]) new ResizeObserver(placePanels).observe(e);
paintView();
