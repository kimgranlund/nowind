// The design studio's canvas: a page of its own inside an iframe, so a surface meets a real viewport (its md: and lg:
// classes answer to the canvas width) and its own colour scheme. The studio calls draw(), audit(), setLook(),
// setZoom() and inspect() on this window, and hears what happens in it as messages (a wheel, a key, a pick, a double-click).
import { loadCatalog, Surface } from "../../../packages/a2ui/src/a2ui.js";

const root = document.querySelector("[data-root]");
const lib = await loadCatalog();
const post = (data) => { if (parent !== window) parent.postMessage(data, location.origin); };
let kinds = new Map();

window.draw = (messages, { onAction = () => {}, onError = () => {} } = {}) => {
  root.innerHTML = "";
  kinds = new Map(messages.flatMap((m) => m.updateComponents?.components || []).map((c) => [c.id, c.component]));
  const target = document.createElement("div");
  root.append(target);
  const surface = new Surface(target, lib, { onAction, onError });
  for (const m of messages) surface.apply(m);
  paintPicked();
};

// Each finding names its element in words (site.js's where); the element, found again from them, gives the component
// that holds it, so the studio can pick it.
const locate = (where = "") => {
  const m = /(\w+)\.(\S*) “([^”]*)”$/.exec(where);
  if (!m) return null;
  const sel = m[1] + m[2].split(".").filter(Boolean).map((c) => `.${CSS.escape(c)}`).join("");
  let els = [];
  try { els = [...root.querySelectorAll(sel)]; } catch { return null; }
  const el = els.find((e) => e.textContent.trim().replace(/\s+/g, " ").startsWith(m[3].replace(/…$/, "").trim())) || els[0];
  return el?.closest("[data-a2ui-node]")?.dataset.a2uiNode || null;
};
// The audits measure the whole page, so the layer of outlines and names leaves it while they run.
window.audit = () => {
  layer.remove();
  try { return audits(); } finally { document.body.append(layer); }
};
const audits = () => [["type", "nowindRunTypeAudit", "Type"], ["geometry", "nowindRunGeometryAudit", "Geometry"], ["layout", "nowindRunLayoutAudit", "Layout"]]
  .filter(([, fn]) => typeof window[fn] === "function")
  .map(([id, fn, kind]) => {
    try { return { id, kind, findings: (window[fn]() || []).map((f) => ({ ...f, node: locate(f.where) })) }; }
    catch (e) { return { id, kind, findings: [{ rule: "error", detail: `stopped: ${e.message}` }] }; }
  });

window.setLook = ({ scheme, tier }) => {
  document.documentElement.style.colorScheme = scheme || "";
  root.classList.remove("tier-product", "tier-content", "tier-brand");
  root.classList.add(`tier-${tier || "product"}`);
};

// Inspect: the pointer picks components instead of pressing them. A first click picks a top-level component, a click
// inside the pick goes one level deeper, Shift adds to the pick. Boxes are drawn in a layer beside the surface, outside
// [data-root], so the audits and the copied HTML never see them. The board scales this page by its zoom, so each box is
// laid out at that zoom and scaled back by it: its line and its label keep their size on screen.
const layer = document.createElement("div");
layer.className = "absolute inset-0 overflow-clip pointer-events-none z-50";
layer.setAttribute("aria-hidden", "true");
document.body.append(layer);
let inspecting = false, picked = [], zoom = 1;
window.setZoom = (z) => { if (z === zoom) return; zoom = z; if (layer.firstChild) paintPicked(); };
const node = (id) => root.querySelector(`[data-a2ui-node="${CSS.escape(id)}"]`);
const box = (el) => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect(); };
const label = (id) => `${kinds.get(id) || "Component"} · ${id}`;
const frame = (el, id, kind) => {
  const r = box(el), d = document.createElement("div");
  d.className = `absolute border-2 ${kind === "hover" ? "border-accent-1-7" : "border-accent-1-9"}`;
  Object.assign(d.style, { left: `${r.left + scrollX}px`, top: `${r.top + scrollY}px`, width: `${r.width * zoom}px`, height: `${r.height * zoom}px`, transform: `scale(${1 / zoom})`, transformOrigin: "0 0" });
  if (kind === "pick") d.innerHTML = `<span class="absolute bottom-full start-0 px-1 bg-accent-1-9 fg-accent-1-contrast text-xs font-medium whitespace-nowrap">${label(id).replace(/[&<>]/g, "")}</span>`;
  layer.append(d);
  // The label sits above the box from its left edge; inside it with no room there, and slid back where it would
  // pass the page's edge. One the page can't hold at this zoom is left out.
  const name = d.firstElementChild;
  if (!name) return;
  if ((r.top + scrollY) * zoom < name.offsetHeight) name.classList.replace("bottom-full", "top-0");
  const past = name.getBoundingClientRect().right - innerWidth;
  if (past > 0) name.style.left = `${-past * zoom}px`;
  const at = name.getBoundingClientRect();
  if (at.left < 0 || at.bottom > innerHeight + 1) name.remove();
};
let hover = null;
function paintPicked() {
  layer.replaceChildren();
  if (!inspecting) return;
  for (const id of picked) { const el = node(id); if (el) frame(el, id, "pick"); }
  if (hover && !picked.includes(hover)) { const el = node(hover); if (el) frame(el, hover, "hover"); }
}
const chain = (target) => { const out = []; for (let n = target.closest?.("[data-a2ui-node]"); n; n = n.parentElement?.closest("[data-a2ui-node]")) out.unshift(n.dataset.a2uiNode); return out; };
const candidate = (target) => {
  const c = chain(target);
  if (!c.length) return null;
  const at = c.lastIndexOf(picked.at(-1));
  return at >= 0 ? c[Math.min(at + 1, c.length - 1)] : c[Math.min(1, c.length - 1)];
};
window.inspect = (on, ids = []) => {
  inspecting = on;
  picked = on ? ids.filter((id) => node(id)) : [];
  hover = null;
  document.documentElement.style.cursor = on ? "default" : "";
  paintPicked();
};
const swallow = (e) => { if (inspecting) { e.preventDefault(); e.stopPropagation(); } };
for (const type of ["pointerdown", "mousedown", "pointerup", "mouseup", "submit", "change", "input"]) addEventListener(type, swallow, true);
addEventListener("click", (e) => {
  if (!inspecting) return;
  swallow(e);
  const id = candidate(e.target);
  if (!id) { picked = []; }
  else if (e.shiftKey) picked = picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id];
  else picked = [id];
  paintPicked();
  post({ type: "nowind:canvas-pick", ids: picked, kinds: picked.map((x) => kinds.get(x) || "") });
}, true);
addEventListener("pointermove", (e) => { if (!inspecting) return; const id = candidate(e.target); if (id !== hover) { hover = id; paintPicked(); } });
addEventListener("pointerleave", () => { hover = null; paintPicked(); });
addEventListener("dblclick", (e) => { if (!inspecting) { e.preventDefault(); post({ type: "nowind:canvas-dblclick" }); } });
// Escape walks the pick up a level; the studio hears it as a key once there is nothing left to walk up from.
window.pickParent = () => {
  const id = picked.at(-1);
  const up = id && node(id)?.parentElement?.closest("[data-a2ui-node]")?.dataset.a2uiNode;
  picked = up && chain(node(up)).length > 1 ? [up] : [];
  paintPicked();
  return picked;
};
addEventListener("resize", paintPicked);

// On the studio's board a wheel over this page pans or zooms the board, as it does over the rest of the canvas, and the
// board's keys work while the pointer or focus is here, unless a field has it.
addEventListener("wheel", (e) => {
  if (parent === window) return;
  e.preventDefault();
  post({ type: "nowind:canvas-wheel", dx: e.deltaX, dy: e.deltaY, ctrl: e.ctrlKey || e.metaKey, x: e.clientX, y: e.clientY });
}, { passive: false });
// Safari's pinch.
for (const type of ["gesturestart", "gesturechange"]) addEventListener(type, (e) => {
  if (parent === window) return;
  e.preventDefault();
  post({ type: "nowind:canvas-gesture", gesture: type, scale: e.scale, x: e.clientX, y: e.clientY });
}, { passive: false });
addEventListener("keydown", (e) => {
  const a = document.activeElement;
  // While the surface is in use, a focused control keeps its keys (Space presses a button, Backspace edits a field);
  // only Escape and the board's shortcuts with ⌘ or Ctrl go to the board. While picking, every key is the board's.
  const using = !inspecting && a && a !== document.body && a.closest?.("[data-root]");
  const typing = a && (a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName));
  if (using && (typing ? e.key !== "Escape" : !(e.key === "Escape" || e.metaKey || e.ctrlKey))) return;
  if (e.key === " " || e.key === "Escape" || e.key === "Delete" || e.key === "Backspace") e.preventDefault();
  post({ type: "nowind:canvas-key", key: e.key, code: e.code, shift: e.shiftKey, meta: e.metaKey, ctrl: e.ctrlKey, alt: e.altKey, up: false });
});
addEventListener("keyup", (e) => post({ type: "nowind:canvas-key", key: e.key, code: e.code, up: true }));

window.canvasReady = true;
post({ type: "nowind:canvas-ready" });
