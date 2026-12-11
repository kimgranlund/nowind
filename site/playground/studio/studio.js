// Design studio: an infinite canvas of frames, after Figma. Each frame is a canvas page of its own (canvas.html, in an
// iframe), so its surface meets a real viewport at the frame's width, colour mode and tier, and its md: and lg: classes
// answer to it. A surface the agent sends (chat.js routes it here as a nowind:surface event) fills the frame that has
// its surface id, else the selected empty frame, else a new frame beside the others. The Frame tool (F) places an empty
// frame where you click; Insert drops a catalog block, pattern or component in as a frame. Selecting a frame shows its
// checks (site.js's type, geometry and layout audits, run inside the frame) and tells the agent, with your next message,
// which frame you mean (canvasContext). The board pans (wheel, Space or the Hand tool) and zooms (Ctrl or ⌘ with the
// wheel, a pinch, or the toolbar); it is kept in localStorage, so a reload keeps your frames.
import { loadCatalog } from "../../shared/a2ui.js";

const board = document.querySelector("[data-board]");
const world = board.querySelector("[data-world]");
const grid = board.querySelector("[data-grid]");
const empty = board.querySelector("[data-board-empty]");
const panel = board.querySelector("[data-checks-panel]");
const list = panel.querySelector("[data-checks]");
const summary = panel.querySelector("[data-check-summary]");
const note = panel.querySelector("[data-export-note]");
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const KEY = "nowind-studio-board", GAP = 80, ROUNDS = 2;
const lib = await loadCatalog();

const view = { x: 120, y: 120, z: 0.5 };
let frames = [], selected = null, tool = "move", seq = 0, space = false;

// The view: the world moves and scales under the board; the dot grid follows it.
function paintView() {
  world.style.transformOrigin = "0 0";
  world.style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.z})`;
  const step = 24 * view.z;
  grid.style.backgroundSize = `${step}px ${step}px`;
  grid.style.backgroundPosition = `${view.x}px ${view.y}px`;
  grid.style.opacity = view.z < 0.2 ? "0" : "";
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

// A frame: its name above it, a box that shows selection, the canvas page inside, and a shield over an unselected frame
// so a click selects it rather than pressing what it shows.
function makeFrame({ x, y, width = 1280, scheme = "", tier = "product", name, messages = null, origin = "empty", surfaceId = null }) {
  const id = ++seq;
  const el = document.createElement("article");
  el.className = "absolute flex flex-col";
  el.dataset.frame = id;
  el.innerHTML = `<div data-frame-head class="flex items-center gap-2 min-w-0 pb-2 cursor-move">
      <i class="icon ph ph-frame-corners p-0.5 fg-neutral-11" aria-hidden="true"></i>
      <span data-frame-name class="truncate text-sm font-medium fg-neutral-11"></span>
      <span data-frame-badge class="ms-auto shrink-0 text-sm fg-neutral-11 tabular-nums"></span>
    </div>
    <div data-frame-box aria-current="false" class="relative border-2 border-transparent hover:border-accent-1-7 current:border-accent-1-8 bg-neutral-1 overflow-hidden">
      <iframe src="canvas.html" title="Frame" class="block w-full border-0"></iframe>
      <div data-frame-empty class="absolute inset-0 flex items-center justify-center p-6 text-center text-base fg-neutral-11 pointer-events-none">Empty frame. Say in the chat what goes here.</div>
      <div data-shield class="absolute inset-0"></div>
    </div>`;
  world.append(el);
  const frame = { id, el, x, y, width, scheme, tier, name: name || `Frame ${id}`, messages, origin, surfaceId, errors: [], found: [], fresh: false, rounds: 0, awaiting: false };
  const iframe = el.querySelector("iframe");
  frame.ready = new Promise((resolve) => {
    const done = () => iframe.contentWindow?.canvasReady && resolve(iframe.contentWindow);
    addEventListener("message", (e) => { if (e.source === iframe.contentWindow && e.data?.type === "nowind:canvas-ready") done(); });
    iframe.addEventListener("load", () => setTimeout(done, 0));
  });
  frames.push(frame);
  place(frame);
  draw(frame);
  return frame;
}
// A frame's name stays one size on screen at any zoom, as in Figma.
function place(f) {
  f.el.style.left = `${f.x}px`;
  f.el.style.top = `${f.y}px`;
  f.el.style.width = `${f.width}px`;
  f.el.querySelector("[data-frame-name]").textContent = `${f.name} · ${f.width}`;
  const head = f.el.querySelector("[data-frame-head]");
  head.style.zoom = String(1 / view.z);
}

async function draw(f) {
  const win = await f.ready;
  const iframe = f.el.querySelector("iframe");
  f.el.querySelector("[data-frame-empty]").hidden = !!f.messages;
  win.setLook({ scheme: f.scheme, tier: f.tier });
  f.errors = [];
  if (f.messages) win.draw(f.messages, { onAction: f.onAction || (() => {}), onError: (errs) => f.errors.push(...errs) });
  else win.draw([]);
  const fit = () => { iframe.style.height = `${Math.max(f.messages ? 240 : 480, win.document.documentElement.scrollHeight)}px`; };
  if (!win.fitObserver) (win.fitObserver = new win.ResizeObserver(fit)).observe(win.document.body);
  fit();
  await win.document.fonts.ready;
  requestAnimationFrame(() => requestAnimationFrame(() => { fit(); check(f, win); }));
}

function check(f, win) {
  const found = f.errors.map((e) => ({ kind: "Catalog", rule: "catalog", detail: e }));
  if (f.messages) for (const r of win.audit()) for (const x of r.findings) found.push({ kind: r.kind, rule: x.rule || r.id, detail: [x.detail, x.where].filter(Boolean).join(" · ") });
  f.found = found;
  f.el.querySelector("[data-frame-badge]").textContent = !f.messages ? "" : found.length ? `${found.length} finding${found.length === 1 ? "" : "s"}` : "No findings";
  // The repair loop: the first check of a new drawing sends what it found back to the agent, at most ROUNDS times in a
  // row, so a drawing that keeps failing stops and shows its findings instead of spending more turns.
  if (f.fresh && found.length && f.rounds < ROUNDS && f.repair) {
    const text = `The canvas checks found ${found.length} problem${found.length === 1 ? "" : "s"} in surface ${f.surfaceId} at ${f.width}px, tier ${f.tier}. Redraw the same surface with render_ui so they pass:\n${found.map((x) => `- ${x.kind} ${x.rule}: ${x.detail}`).join("\n")}`;
    if (f.repair(text, `Fix ${found.length} canvas finding${found.length === 1 ? "" : "s"}`)) { f.rounds++; f.awaiting = true; }
  }
  f.fresh = false;
  if (f === selected) showChecks();
  save();
}

function showChecks() {
  const f = selected;
  panel.hidden = !f || !f.messages;
  if (panel.hidden) return;
  summary.textContent = f.found.length ? `${f.found.length} finding${f.found.length === 1 ? "" : "s"}` : "No findings";
  const rows = f.found.length ? f.found : [{ kind: "All clear", rule: "", detail: `${f.name} passes the catalog check and the type, geometry and layout audits at ${f.width}px.` }];
  list.innerHTML = rows.map((x, i) => `<li class="flex items-first-line gap-2 px-4 py-3 text-base${i ? " border-t border-neutral-4" : ""}"><i class="icon ph ${f.found.length ? "ph-warning fg-warning-11" : "ph-check-circle fg-success-11"} shrink-0" aria-hidden="true"></i><span class="min-w-0 break-words"><span class="font-medium">${esc(x.kind)}${x.rule ? ` · ${esc(x.rule)}` : ""}</span> <span class="fg-neutral-11">${esc(x.detail)}</span></span></li>`).join("");
}

function select(f) {
  selected = f;
  for (const x of frames) {
    x.el.querySelector("[data-frame-box]").setAttribute("aria-current", String(x === f));
    x.el.querySelector("[data-shield]").hidden = x === f;
  }
  for (const c of document.querySelectorAll("[data-frame-props] select, [data-frame-props] button")) c.disabled = !f || (c.matches("[data-export]") && !f.messages);
  if (f) {
    $("[data-frame-width]").value = String(f.width);
    $("[data-frame-scheme]").value = f.scheme;
    $("[data-frame-tier]").value = f.tier;
  }
  showChecks();
}
function remove(f) {
  f.el.remove();
  frames = frames.filter((x) => x !== f);
  if (selected === f) select(null);
  empty.hidden = frames.length > 0;
  save();
}
// Where a new frame goes: right of the rightmost frame, level with the top one; the first one in view.
function nextSpot() {
  if (!frames.length) { const r = board.getBoundingClientRect(); return toWorld(r.left + Math.min(480, r.width / 3), r.top + 120); }
  const right = Math.max(...frames.map((f) => f.x + f.width));
  return { x: right + GAP, y: Math.min(...frames.map((f) => f.y)) };
}
function addFrame(opts) {
  empty.hidden = true;
  const f = makeFrame(opts);
  select(f);
  save();
  return f;
}

// The agent's surfaces.
board.addEventListener("nowind:surface", (e) => {
  const d = e.detail;
  let f = frames.find((x) => x.surfaceId === d.surfaceId) || (selected && !selected.messages ? selected : null);
  if (!f) f = addFrame({ ...nextSpot(), name: d.surfaceId, origin: "agent" });
  Object.assign(f, { surfaceId: d.surfaceId, messages: d.messages, onAction: d.onAction, repair: d.repair, origin: f.origin === "insert" ? "insert" : "agent", fresh: true });
  if (/^Frame \d+$/.test(f.name)) f.name = d.surfaceId;
  if (f.awaiting) f.awaiting = false; else f.rounds = 0;
  place(f);
  select(f);
  draw(f);
});

// What the agent is told with each message: which frame is selected and how to change it.
board.canvasContext = () => {
  const f = selected;
  if (!f) return "[Canvas: no frame is selected, so a new drawing goes in a new frame.]";
  const look = `${f.width}px wide, tier ${f.tier}${f.scheme ? `, ${f.scheme} mode` : ""}`;
  if (!f.messages) return `[Canvas: the selected frame, "${f.name}", is empty (${look}). Draw what the message asks for into it with render_ui and a new surfaceId.]`;
  const comps = f.messages.find((m) => m.updateComponents)?.updateComponents.components;
  return `[Canvas: the selected frame shows surface ${f.surfaceId} (${look}). Unless the message asks for a new frame, change that one: call render_ui with surfaceId ${f.surfaceId}.${f.origin === "insert" ? ` Its components now: ${JSON.stringify(comps)}` : ""}]`;
};

// Insert: the catalog's blocks and patterns as the trees it holds, and each component from its contract's first example.
const insert = $("[data-insert]");
const group = (label, items) => items.length ? `<optgroup label="${label}">${items.map(([v, t]) => `<option value="${v}">${esc(t)}</option>`).join("")}</optgroup>` : "";
insert.insertAdjacentHTML("beforeend", group("Blocks", Object.entries(lib.catalog.blocks || {}).map(([id, b]) => [`blocks:${id}`, b.name]))
  + group("Patterns", Object.entries(lib.catalog.patterns || {}).map(([id, p]) => [`patterns:${id}`, p.name]))
  + group("Components", Object.keys(lib.catalog.components).filter((n) => lib.contracts[n]?.examples?.length).sort().map((n) => [`component:${n}`, n])));
function treeSurface(kind, id, surfaceId) {
  const p = lib.catalog[kind][id];
  return [{ createSurface: { surfaceId, catalogId: "nowind" } }, ...Object.entries(p.data || {}).map(([k, value]) => ({ updateDataModel: { surfaceId, path: `/${k}`, value } })), { updateComponents: { surfaceId, components: p.components } }];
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
  const surfaceId = `${id.toLowerCase()}-${seq + 1}`;
  const messages = kind === "component" ? componentSurface(id, surfaceId) : treeSurface(kind, id, surfaceId);
  const name = kind === "component" ? id : lib.catalog[kind][id].name;
  const target = selected && !selected.messages ? selected : null;
  const spot = target ? { x: target.x, y: target.y } : nextSpot();
  if (target) remove(target);
  addFrame({ ...spot, width: target ? target.width : kind === "component" ? 768 : 1280, name, messages, origin: "insert", surfaceId });
});

// The selected frame's look and export.
const look = (key, value) => { if (!selected) return; selected[key] = key === "width" ? Number(value) : value; place(selected); draw(selected); };
$("[data-frame-width]").addEventListener("change", (e) => look("width", e.target.value));
$("[data-frame-scheme]").addEventListener("change", (e) => look("scheme", e.target.value));
$("[data-frame-tier]").addEventListener("change", (e) => look("tier", e.target.value));
async function exportFrame(kind) {
  if (!selected?.messages) return;
  const win = await selected.ready;
  const text = kind === "html" ? win.document.querySelector("[data-root]").innerHTML.trim() : JSON.stringify(selected.messages, null, 2);
  try { await navigator.clipboard.writeText(text); note.textContent = kind === "html" ? "Copied the frame's HTML." : "Copied the A2UI messages."; }
  catch { note.textContent = "The browser refused the clipboard."; }
  setTimeout(() => { note.textContent = ""; }, 2000);
}

// Tools and the toolbar.
function setTool(t) {
  tool = t;
  for (const b of document.querySelectorAll("[data-tool]")) b.setAttribute("aria-pressed", String(b.dataset.tool === t));
  board.style.cursor = t === "hand" || space ? "grab" : t === "frame" ? "crosshair" : "";
}
document.addEventListener("click", (e) => {
  const t = e.target.closest("[data-tool]"), z = e.target.closest("[data-zoom]"), x = e.target.closest("[data-export]");
  if (t) setTool(t.dataset.tool);
  if (z) ({ in: () => zoomAt(view.z * 1.25), out: () => zoomAt(view.z / 1.25), reset: () => zoomAt(1), fit: fitAll })[z.dataset.zoom]();
  if (x) exportFrame(x.dataset.export);
  if (e.target.closest("[data-delete]") && selected) remove(selected);
});

// Pointer: pan with the Hand tool, Space or the middle button; drag a frame by its name or (with Move) its body; click
// empty canvas to deselect, or with the Frame tool to place an empty frame there.
let drag = null;
const shields = (on) => { for (const f of frames) f.el.querySelector("iframe").style.pointerEvents = on ? "none" : ""; };
board.addEventListener("pointerdown", (e) => {
  if (e.target.closest("[data-agent-chat], [data-checks-panel], [role=toolbar]")) return;
  const frameEl = e.target.closest("[data-frame]"), f = frameEl && frames.find((x) => x.id === Number(frameEl.dataset.frame));
  const pan = tool === "hand" || space || e.button === 1;
  if (pan) drag = { kind: "pan", sx: e.clientX, sy: e.clientY, vx: view.x, vy: view.y };
  else if (f && tool !== "frame") {
    const onHead = e.target.closest("[data-frame-head]"), onShield = e.target.closest("[data-shield]");
    if (selected !== f) select(f);
    if (onHead || onShield) drag = { kind: "frame", f, sx: e.clientX, sy: e.clientY, fx: f.x, fy: f.y, moved: false };
  } else if (!f && tool === "frame") {
    const w = toWorld(e.clientX, e.clientY);
    addFrame({ x: Math.round(w.x), y: Math.round(w.y), width: 1280 });
    setTool("move");
    return;
  } else if (!f) { select(null); drag = { kind: "pan", sx: e.clientX, sy: e.clientY, vx: view.x, vy: view.y }; }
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
  if (drag.kind === "frame") { drag.f.x = Math.round(drag.fx + dx / view.z); drag.f.y = Math.round(drag.fy + dy / view.z); drag.moved = true; place(drag.f); }
});
const end = () => { if (!drag) return; drag = null; shields(false); setTool(tool); save(); };
board.addEventListener("pointerup", end);
board.addEventListener("pointercancel", end);

// Wheel and pinch: Ctrl or ⌘ (a trackpad pinch sends Ctrl) zooms at the pointer; otherwise the canvas pans. A wheel over
// a frame's page arrives from canvas.js as a message, with the pointer in the frame's own coordinates.
let saveSoon = 0;
function wheel(dx, dy, ctrl, cx, cy) {
  if (ctrl) { zoomAt(view.z * Math.exp(-dy * 0.01), cx, cy); return; }
  view.x -= dx; view.y -= dy; paintView();
  clearTimeout(saveSoon); saveSoon = setTimeout(save, 300);
}
board.addEventListener("wheel", (e) => {
  if (e.target.closest("[data-agent-chat], [data-checks-panel]")) return;
  e.preventDefault();
  wheel(e.deltaX, e.deltaY, e.ctrlKey || e.metaKey, e.clientX, e.clientY);
}, { passive: false });
addEventListener("message", (e) => {
  if (e.data?.type !== "nowind:canvas-wheel") return;
  const f = frames.find((x) => x.el.querySelector("iframe").contentWindow === e.source);
  if (!f) return;
  const r = f.el.querySelector("iframe").getBoundingClientRect();
  wheel(e.data.dx, e.data.dy, e.data.ctrl, r.left + e.data.x * view.z, r.top + e.data.y * view.z);
});

// Keys, after Figma: V, H, F for the tools, Space held to pan, Delete removes the selected frame, Escape deselects,
// + and − zoom, Shift+0 is 100% and Shift+1 fits every frame. None while typing.
const typing = (el) => el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
addEventListener("keydown", (e) => {
  if (typing(document.activeElement) || e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k === " ") { if (!space) { space = true; setTool(tool); } e.preventDefault(); return; }
  if (e.shiftKey && e.code === "Digit0") return zoomAt(1);
  if (e.shiftKey && e.code === "Digit1") return fitAll();
  if (k === "v") setTool("move");
  else if (k === "h") setTool("hand");
  else if (k === "f") setTool("frame");
  else if ((k === "delete" || k === "backspace") && selected) remove(selected);
  else if (k === "escape") { select(null); setTool("move"); }
  else if (k === "=" || k === "+") zoomAt(view.z * 1.25);
  else if (k === "-") zoomAt(view.z / 1.25);
});
addEventListener("keyup", (e) => { if (e.key === " ") { space = false; setTool(tool); } });

// The chat panel floats: drag it by its title bar; collapse it to the bar.
const chat = $("[data-agent-chat]"), handle = $("[data-chat-handle]"), collapse = $("[data-chat-collapse]");
let chatDrag = null;
handle.addEventListener("pointerdown", (e) => {
  if (e.target.closest("button")) return;
  const r = chat.getBoundingClientRect(), b = board.getBoundingClientRect();
  Object.assign(chat.style, { insetInlineStart: `${r.left - b.left}px`, insetBlockStart: `${r.top - b.top}px`, insetBlockEnd: "auto", blockSize: chat.dataset.collapsed ? "auto" : `${r.height}px` });
  chatDrag = { sx: e.clientX, sy: e.clientY, x: r.left - b.left, y: r.top - b.top, h: r.height };
  handle.setPointerCapture(e.pointerId);
  shields(true);
});
handle.addEventListener("pointermove", (e) => {
  if (!chatDrag) return;
  const b = board.getBoundingClientRect();
  const x = Math.min(Math.max(0, chatDrag.x + e.clientX - chatDrag.sx), b.width - 120), y = Math.min(Math.max(0, chatDrag.y + e.clientY - chatDrag.sy), b.height - 48);
  chat.style.insetInlineStart = `${x}px`;
  chat.style.insetBlockStart = `${y}px`;
  if (!chat.dataset.collapsed) chat.style.blockSize = `${Math.max(240, Math.min(chatDrag.h, b.height - y - 16))}px`;
});
const chatEnd = () => { if (!chatDrag) return; chatDrag = null; shields(false); localStorage.setItem(`${KEY}-chat`, JSON.stringify({ x: chat.style.insetInlineStart, y: chat.style.insetBlockStart, h: chat.style.blockSize })); };
handle.addEventListener("pointerup", chatEnd);
handle.addEventListener("pointercancel", chatEnd);
collapse.addEventListener("click", () => {
  const open = collapse.getAttribute("aria-expanded") === "true";
  collapse.setAttribute("aria-expanded", String(!open));
  collapse.setAttribute("aria-label", open ? "Expand chat" : "Collapse chat");
  collapse.title = open ? "Expand chat" : "Collapse chat";
  collapse.querySelector("i").classList.replace(open ? "ph-caret-down" : "ph-caret-up", open ? "ph-caret-up" : "ph-caret-down");
  $("[data-chat-body]").hidden = open;
  if (open) { chat.dataset.collapsed = "1"; chat.dataset.height = chat.style.blockSize; chat.style.blockSize = "auto"; chat.style.insetBlockEnd = "auto"; }
  else { delete chat.dataset.collapsed; chat.style.blockSize = chat.dataset.height || ""; if (!chat.style.blockSize) chat.style.insetBlockEnd = ""; }
});

// The board is kept between visits: each frame's place, look and messages, and the view.
function save() {
  const keep = frames.map(({ x, y, width, scheme, tier, name, messages, origin, surfaceId }) => ({ x, y, width, scheme, tier, name, messages, origin, surfaceId }));
  try { localStorage.setItem(KEY, JSON.stringify({ view, frames: keep })); } catch {}
}
try {
  const kept = JSON.parse(localStorage.getItem(KEY) || "null");
  if (kept) { Object.assign(view, kept.view); for (const f of kept.frames || []) makeFrame(f); }
  const c = JSON.parse(localStorage.getItem(`${KEY}-chat`) || "null");
  if (c?.x) Object.assign(chat.style, { insetInlineStart: c.x, insetBlockStart: c.y, insetBlockEnd: "auto", blockSize: c.h });
} catch {}
empty.hidden = frames.length > 0;
select(null);
paintView();
