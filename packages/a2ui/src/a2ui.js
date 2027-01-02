// The A2UI runtime: draws a surface from A2UI messages with Nowind's component contracts. Each component a message
// names is rendered by packages/components/lib/render.mjs from its contract (listed in packages/catalogs/dist/a2ui.catalog.json), so a surface is
// made only of recipes the contracts check. Messages (A2UI's flat form):
//   {createSurface: {surfaceId, catalogId: "nowind"}}
//   {updateComponents: {surfaceId, components: [{id, component: "Button", label: "Send", action: {...}}, …]}}
//   {updateDataModel: {surfaceId, path: "/contact/name", value: "Ada"}}
//   {deleteSurface: {surfaceId}}
// A string or boolean prop may be {path} into the surface's data model; a bound field writes edits back to its path. A
// component with an action calls onAction({surfaceId, componentId, name, context}) when pressed (a field, at
// Enter), with the context's values resolved from the data model. Every message and component is checked against the catalog first; problems go
// to onError and the rest still draws.
import { render, withChildren, esc, pathKeys, safePath, getAt, rootValue, dataUpdateErrors } from "../../components/lib/render.mjs";
import { validate, entryOf } from "../../components/lib/schema.mjs";
import { compareCells, Markup } from "../../components/lib/chart-geometry.mjs";
import { inlineIcons } from "../../components/lib/icons.mjs";

export { cellValue, compareCells } from "../../components/lib/chart-geometry.mjs";
export { inlineIcons } from "../../components/lib/icons.mjs";
export { safePath, getAt, rootValue } from "../../components/lib/render.mjs";

export async function loadCatalog(url = new URL("../../catalogs/dist/a2ui.catalog.json", import.meta.url)) {
  const catalog = await (await fetch(url)).json();
  const contracts = {};
  // A contract is a file beside the catalog, or the contract itself (dist/nowind.catalog.json embeds them, one request).
  await Promise.all(Object.entries(catalog.contracts).map(async ([name, file]) => {
    contracts[name] = typeof file === "string" ? await (await fetch(new URL(file, url))).json() : file;
  }));
  return { catalog, contracts };
}

// Controls that work without the catalog, wired once per element (a surface, or a docs page): a toolbar's single Tab stop, arrow keys
// and toggles, a password's show key, a picture that failed to load, menus (action menus, context menus and menubars), a
// range slider's two handles, and a resizable split's handle
// (drag it, or Left, Right, Home and End on it).
const WIRED = new WeakSet();
export function controls(el) {
  toolbars(el);  // a host may have new markup, even if its handlers are already wired
  if (WIRED.has(el)) return;
  WIRED.add(el);
  menus(el);
  el.addEventListener("focusin", (e) => {
    const bar = e.target.closest?.("[role=toolbar]");
    if (bar) toolbar(bar, e.target);
  });
  for (const t of ["input", "pointerover"]) el.addEventListener(t, (e) => { const pair = e.target.closest?.(".range-pair"); if (pair) between(pair, e.target); });
  el.addEventListener("click", (e) => {
    const b = e.target.closest?.("[role=toolbar] button[aria-pressed]");
    if (b && !b.matches(":disabled, [aria-disabled=true]")) b.setAttribute("aria-pressed", String(b.getAttribute("aria-pressed") !== "true"));
    const key = e.target.closest?.("[data-reveal]");
    if (key) reveal(key, key.getAttribute("aria-pressed") !== "true");
  });
  const failed = (img) => { if (img.matches?.("img[data-fallback]")) img.remove(); };  // a picture that can't load leaves what it covers (an avatar's initials)
  for (const img of el.querySelectorAll?.("img[data-fallback]") ?? []) if (img.complete && !img.naturalWidth) failed(img);  // it failed before this ran
  el.addEventListener("error", (e) => failed(e.target), true);  // an image's error doesn't bubble
  el.addEventListener("submit", (e) => { for (const key of e.target.querySelectorAll?.("[data-reveal]") ?? []) reveal(key, false); });
  el.addEventListener("keydown", (e) => {
    const bar = e.target.closest?.("[role=toolbar]");
    if (bar && !e.defaultPrevented && e.key === "Tab" && disabledTool(e.target)) {
      // Native Tab starts at the clicked tool. Suspend the enabled stop until
      // blur so Tab leaves once and an immediate reverse Tab can get back.
      // A page that cancels Tab never blurs the tool, so restore on timeout too.
      const button = e.target;
      const { buttons, stop } = toolbar(bar);
      if (stop) {
        stop.setAttribute("tabindex", "-1");
        const restore = () => {
          button.removeEventListener("blur", restore);
          clearTimeout(timer);
          if (!buttons.some(b => b.getAttribute("tabindex") === "0")) toolbar(bar, stop);
        };
        const timer = setTimeout(restore);
        button.addEventListener("blur", restore);
      }
      return;
    }
    if (bar && !e.defaultPrevented && ["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) {
      const { buttons, tools } = toolbar(bar, e.target);
      if (!tools.length || !buttons.includes(e.target)) return;
      const step = (e.key === "ArrowRight") !== (getComputedStyle(bar).direction === "rtl") ? 1 : -1;
      e.preventDefault();
      // An aria-disabled button can still receive focus from a click. Start there,
      // but only move to a usable neighbour, including when wrapping.
      const order = step > 0 ? buttons : buttons.reverse();
      const next = order.slice(order.indexOf(e.target) + 1).find(b => tools.includes(b));
      (e.key === "Home" ? tools[0] : e.key === "End" ? tools.at(-1) : next ?? (step > 0 ? tools[0] : tools.at(-1))).focus();
      return;
    }
    const h = e.target.closest?.("[role=separator][aria-valuenow][aria-controls]");
    if (!h || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
    e.preventDefault();
    const now = +h.getAttribute("aria-valuenow"), rtl = getComputedStyle(h).direction === "rtl";
    const dir = (e.key === "ArrowRight") !== rtl ? 1 : -1;
    resize(h, e.key === "Home" ? -Infinity : e.key === "End" ? Infinity : now + 5 * dir);
  });
  el.addEventListener("pointerdown", (e) => {
    const h = e.target.closest?.("[role=separator][aria-valuenow][aria-controls]");
    if (!h || e.button !== 0) return;
    e.preventDefault();
    h.setPointerCapture(e.pointerId);
    h.focus();
    const box = h.parentElement.getBoundingClientRect(), rtl = getComputedStyle(h).direction === "rtl";
    const move = (m) => resize(h, ((rtl ? box.right - m.clientX : m.clientX - box.left) / box.width) * 100);
    const up = () => { h.removeEventListener("pointermove", move); h.removeEventListener("pointerup", up); h.removeEventListener("pointercancel", up); };
    h.addEventListener("pointermove", move);
    h.addEventListener("pointerup", up);
    h.addEventListener("pointercancel", up);
  });
}
// Menus, by their roles alone. In a menu Up, Down, Home and End move, and a letter goes to the next item that starts with
// it; Right opens a submenu on its first item, and Left closes it. In a menubar Left and Right move between menus, and with
// one open they, or the pointer, open the next. A checkable item changes its aria-checked and fires change; choosing an
// item closes the menus, but Space on a checkable one leaves them open. A menu opened from the keyboard takes the focus.
// Tab closes the menus and goes on from what opened them. An area with data-context-menu opens the menu it names at the
// pointer, or at its centre from the keyboard.
const ITEM = "[role=menuitem], [role=menuitemcheckbox], [role=menuitemradio]", MENU = "[role=menu], [role=menubar]";
const menuItems = (menu) => [...menu.querySelectorAll(ITEM)].filter((i) => i.closest(MENU) === menu && !i.disabled);
const popupOf = (button) => { const p = button?.getAttribute("popovertarget"); return p ? button.ownerDocument.getElementById(p) : null; };
const isOpen = (popup) => Boolean(popup?.matches(":popover-open"));
// Opened through its button, so the popover is placed by it; a press of an open one would close it.
const openMenu = (button, focus) => { const p = popupOf(button); if (!p) return; if (!isOpen(p)) button.click(); if (focus) menuItems(p.querySelector("[role=menu]") ?? p)[0]?.focus(); };
const openerOf = (popup) => [...(popup?.ownerDocument.querySelectorAll("[aria-haspopup=menu]") ?? [])].find((b) => popupOf(b) === popup);
const PLACED = new WeakSet();  // context menus placed once, which already listen for their next opening
const AREAS = new WeakMap();  // an open context menu, and the area that opened it: a button may open the same menu
// Closes a menu and gives the focus back to what opened it, unless what was chosen has moved it elsewhere.
const closeMenu = (popup) => {
  if (!isOpen(popup)) return;
  const inside = popup.contains(popup.ownerDocument.activeElement), area = AREAS.get(popup);
  popup.hidePopover();
  if (!inside) return;  // WebKit focuses no button on a click: the area's own toggle listener, below, still gives it the focus
  AREAS.delete(popup);
  (area ?? openerOf(popup))?.focus();
};
const closeMenus = (item) => {
  let popup = item.closest(MENU)?.closest("[popover]"), up;
  while (popup && (up = popup.parentElement?.closest("[role=menu]")?.closest("[popover]"))) popup = up;
  closeMenu(popup);
};
function check(item) {
  const radio = item.getAttribute("role") === "menuitemradio", on = radio || item.getAttribute("aria-checked") !== "true";
  if (radio) {  // the choices between two separators are one set
    const run = [...item.closest(MENU).querySelectorAll(`${ITEM}, [role=separator]`)].filter((x) => x.closest(MENU) === item.closest(MENU)), at = run.indexOf(item);
    const wall = (x) => x.getAttribute("role") === "separator", from = run.findLastIndex((x, i) => i < at && wall(x)) + 1, to = run.findIndex((x, i) => i > at && wall(x));
    for (const x of run.slice(from, to < 0 ? undefined : to)) if (x.getAttribute("role") === "menuitemradio") show(x, x === item);
  } else show(item, on);
  item.dispatchEvent(new Event("change", { bubbles: true }));
}
const show = (item, on) => { item.setAttribute("aria-checked", String(on)); item.querySelector("[data-check]")?.classList.toggle("invisible", !on); };
function menus(el) {
  let keep = false, wait;
  const pressed = new Map();  // Enter and Space, while down: the element each went down on
  el.addEventListener("click", (e) => {
    const item = e.target.closest?.(ITEM), button = item ?? e.target.closest?.("[aria-haspopup=menu]");
    if (button && popupOf(button)) {  // opens a menu; from the keyboard (a trusted click with no pointer) focus goes into it
      if (e.isTrusted && item?.closest(MENU).getAttribute("role") === "menu" && isOpen(popupOf(item))) e.preventDefault();  // the pointer opened it already; a press keeps it
      if (e.detail === 0 && e.isTrusted) setTimeout(() => { if (isOpen(popupOf(button))) openMenu(button, true); });
      return;
    }
    if (!item) return;
    if (item.hasAttribute("aria-checked")) check(item);
    if (keep) return;
    pressed.clear();  // a key still held presses nothing more, should it open the menu again
    closeMenus(item);
  });
  el.addEventListener("keydown", (e) => {
    const item = e.target.closest?.(ITEM), menu = item?.closest(MENU);
    const presses = e.key === "Enter" || e.key === " ";
    if (presses && !e.repeat) pressed.set(e.key, e.target);
    else if (presses && item && item !== pressed.get(e.key)) return e.preventDefault();  // held since before the menu opened: no press of its item
    if (!menu) {
      const button = e.target.closest?.("[aria-haspopup=menu]");
      if (button && e.key === "ArrowDown") { e.preventDefault(); openMenu(button, true); }
      return;
    }
    const bar = menu.getAttribute("role") === "menubar", items = menuItems(menu), i = items.indexOf(item);
    const key = getComputedStyle(menu).direction === "rtl" ? ({ ArrowLeft: "ArrowRight", ArrowRight: "ArrowLeft" })[e.key] ?? e.key : e.key;
    const to = (n) => items[(n + items.length) % items.length];
    let next;
    if (key === "Tab") { if (bar) closeMenu(popupOf(item)); else closeMenus(item); return; }  // the browser's own Tab goes on from there
    if (key === "Escape" && !bar) { const popup = menu.closest("[popover]"); if (popup) { e.preventDefault(); closeMenu(popup); } return; }  // one level at a time
    if (key === "Home") next = items[0];
    else if (key === "End") next = items.at(-1);
    else if (bar && (key === "ArrowLeft" || key === "ArrowRight")) next = to(i + (key === "ArrowRight" ? 1 : -1));
    else if (!bar && (key === "ArrowDown" || key === "ArrowUp")) next = to(i + (key === "ArrowDown" ? 1 : -1));
    else if ((bar ? key === "ArrowDown" : key === "ArrowRight") && popupOf(item)) { e.preventDefault(); return openMenu(item, true); }
    else if (key === "ArrowLeft" || key === "ArrowRight") {
      const popup = menu.closest("[popover]"), from = openerOf(popup), inMenu = from?.closest(MENU)?.getAttribute("role") === "menu";
      if (key === "ArrowLeft" && inMenu) { e.preventDefault(); return closeMenu(popup); }
      const top = [...document.querySelectorAll("[role=menubar] [aria-haspopup=menu]")].find((b) => popupOf(b)?.contains(menu));  // the first in the page is the bar's own
      if (!top) return;
      const tops = menuItems(top.closest(MENU)), n = tops[(tops.indexOf(top) + (key === "ArrowRight" ? 1 : tops.length - 1)) % tops.length];
      e.preventDefault(); rove(tops, n);
      return popupOf(n) ? openMenu(n, true) : n.focus();
    } else if (key === " " && item.hasAttribute("aria-checked")) { e.preventDefault(); keep = true; item.click(); keep = false; return; }
    else if (key.length === 1 && key !== " " && !e.metaKey && !e.ctrlKey && !e.altKey) next = [...items.slice(i + 1), ...items.slice(0, i + 1)].find((x) => x.textContent.trim().toLowerCase().startsWith(key.toLowerCase()));
    if (!next) return;
    e.preventDefault();
    if (!bar) return next.focus();
    const was = isOpen(popupOf(item));
    rove(items, next); next.focus();
    if (was) { if (popupOf(next)) openMenu(next, true); else popupOf(item).hidePopover(); }
  });
  el.addEventListener("keyup", (e) => {  // Firefox presses a button as Space comes up
    const item = e.target.closest?.(ITEM);
    if (e.key === " " && item && (item !== pressed.get(e.key) || item.hasAttribute("aria-checked"))) e.preventDefault();
    pressed.delete(e.key);
  });
  el.addEventListener("pointerover", (e) => {  // a mouse over an item opens its submenu and closes another's; over a menubar with a menu open, the next menu
    const item = e.target.closest?.(ITEM), menu = item?.closest(MENU);
    if (!menu || e.pointerType === "touch") return;
    clearTimeout(wait);
    const other = menuItems(menu).find((x) => x !== item && isOpen(popupOf(x)));
    if (menu.getAttribute("role") === "menubar") { if (other && popupOf(item)) { rove(menuItems(menu), item); openMenu(item); item.focus(); } return; }
    if (!other && !popupOf(item)) return;
    wait = setTimeout(() => { if (popupOf(item)) openMenu(item); else if (isOpen(popupOf(other))) popupOf(other).hidePopover(); }, 120);
  });
  el.addEventListener("toggle", (e) => {  // the button says whether its menu is open
    if (!e.target.matches?.("[popover]")) return;
    openerOf(e.target)?.setAttribute("aria-expanded", String(e.newState === "open"));
  }, true);
  const contextMenu = (e) => {
    const inside = e.type === "keydown" && e.target.closest?.(ITEM)?.closest("[popover]");  // the Menu key in an open menu: it stays, and the browser's own doesn't come
    const area = inside || e.target.closest?.("[data-context-menu]"), popup = inside || area?.ownerDocument.getElementById(area.dataset.contextMenu);
    if (!popup) return;
    e.preventDefault();
    const doc = area.ownerDocument;
    const open = () => {
      const r = area.getBoundingClientRect(), keyboard = e.type === "keydown" || (e.button !== 2 && e.clientX === 0 && e.clientY === 0);
      const x = keyboard ? r.left + r.width / 2 : e.clientX, y = keyboard ? r.top + r.height / 2 : e.clientY;
      const { innerWidth, innerHeight } = doc.defaultView;
      if (!PLACED.has(popup)) {
        PLACED.add(popup);
        popup.addEventListener("beforetoggle", (t) => {  // opened by a button next, it goes where its own classes put it
          if (t.target !== popup || t.newState !== "open") return;
          AREAS.delete(popup);
          for (const side of ["margin", "inset", "left", "top"]) popup.style[side] = "";
        });
        popup.addEventListener("toggle", (t) => {  // closed by a press outside: the area takes the focus, unless something else has it
          const from = AREAS.get(popup), at = doc.activeElement;
          if (t.target !== popup || t.newState !== "closed" || !from) return;
          AREAS.delete(popup);
          if (!at || at === doc.body || popup.contains(at)) from.focus();
        });
      }
      if (isOpen(popup)) popup.hidePopover();  // a button's: shown again it leaves the button's side
      popup.showPopover();
      AREAS.set(popup, area);
      Object.assign(popup.style, { margin: "0", inset: "auto" });
      popup.style.left = `${Math.min(x, innerWidth - popup.offsetWidth - 8)}px`;
      popup.style.top = `${Math.min(y, innerHeight - popup.offsetHeight - 8)}px`;
      popup.querySelector(ITEM)?.focus();
    };
    // An event delivered after release can open immediately. WebKit dismisses an
    // automatic popover on release if we show it while the button is still down.
    if (e.type === "contextmenu" && !e.buttons) return open();
    const pending = new AbortController(), options = { capture: true, signal: pending.signal };
    const cancel = () => pending.abort();
    // A button pressed while another is held sends mousedown but no pointerdown.
    for (const type of ["pointercancel", "pointerdown", "mousedown"]) doc.addEventListener(type, cancel, options);
    // A repeat is no new press: the opening key's own does nothing, and a key held through a right-click cancels nothing.
    doc.addEventListener("keydown", (key) => {
      if (!key.repeat) cancel(); else if (key.key === e.key) key.preventDefault();
    }, options);
    doc.defaultView.addEventListener("blur", cancel, { signal: pending.signal });
    if (e.type === "keydown") {
      if (!inside) open();
      // The Menu key can also send contextmenu on key-up to the newly focused
      // item, outside the area. Consume it only until the next gesture or close.
      popup.addEventListener("contextmenu", (next) => { cancel(); next.preventDefault(); }, options);
      popup.addEventListener("beforetoggle", cancel, options);
      return;
    }
    doc.addEventListener("contextmenu", cancel, options);
    doc.addEventListener("pointerup", (up) => {
      // Some engines also send an intermediate pointerup during a chord.
      if (up.buttons) return;
      cancel();
      // The last button up may be any that was down at the press, and a
      // Control-click can report a secondary menu on a primary press.
      const held = e.buttons & [1, 4, 2, 8, 16][up.button], primary = up.button === 0 && e.ctrlKey;
      if ((up.button === e.button || held || primary) && area.isConnected && popup.isConnected) open();
    }, options);
  };
  el.addEventListener("contextmenu", contextMenu);
  el.addEventListener("keydown", (e) => {
    if (!e.repeat && (e.key === "ContextMenu" || (e.key === "F10" && e.shiftKey))) contextMenu(e);
  });
}
const rove = (items, on) => { for (const x of items) x.setAttribute("tabindex", x === on ? "0" : "-1"); };
const TOOL_OWNER = "[role=toolbar], [popover], [role=menu], [role=menubar], [role=listbox], [role=tablist], [role=radiogroup]";
function disabledTool(target) {
  return target.closest?.(TOOL_OWNER)?.matches("[role=toolbar]") && target.closest("button")?.matches("[aria-disabled=true]");
}
// One Tab stop per toolbar. A nested menu or listbox owns its own focus. Ignore hidden tools
// inside a bar, but still prepare a whole bar before its containing panel opens.
function toolbar(bar, current = bar.getRootNode?.().activeElement) {
  const buttons = [...bar.querySelectorAll("button")].filter(b => b.closest(TOOL_OWNER) === bar);
  const eligible = buttons.filter(b => !b.matches(":disabled, [disabled], [aria-disabled=true]") && !bar.contains(b.closest("[hidden], [inert]")));
  const visible = eligible.filter(b => !b.checkVisibility || b.checkVisibility({ visibilityProperty: true, checkVisibilityCSS: true }));
  // Prepare a stop even when the entire bar is inside a closed panel.
  const tools = visible.length || !bar.checkVisibility || bar.checkVisibility({ visibilityProperty: true, checkVisibilityCSS: true }) ? visible : eligible;
  const stop = tools.includes(current) ? current : tools.find(b => b.getAttribute("tabindex") === "0") ?? tools[0];
  rove(buttons, stop);
  return { buttons, tools, stop };
}
// Visibility can change through an ancestor or a media query without a mutation
// inside the bar or a resize. Refresh before native Tab chooses a destination,
// including when focus starts outside the host or the toolbar is in a shadow root.
// A Surface replaces its bars on redraw. The document must not retain them.
const TAB_BARS = new WeakMap();
function watchTab(bar) {
  const doc = bar.ownerDocument;
  if (!doc) return;
  if (!TAB_BARS.has(doc)) {
    const refs = new Set();
    const release = new FinalizationRegistry(ref => refs.delete(ref));
    const refresh = () => {
      for (const ref of refs) {
        const b = ref.deref();
        if (!b) refs.delete(ref);
        else if (b.isConnected !== false) toolbar(b);
      }
    };
    doc.addEventListener("keydown", event => { if (event.key === "Tab") refresh(); }, true);
    doc.defaultView?.addEventListener("resize", refresh);
    TAB_BARS.set(doc, { refs, release });
  }
  const { refs, release } = TAB_BARS.get(doc);
  const ref = new WeakRef(bar);
  refs.add(ref);
  release.register(bar, ref);
}
const WATCHED = new WeakSet();
function toolbars(el) {
  const init = bar => {
    const { buttons } = toolbar(bar);
    if (WATCHED.has(bar)) return;
    WATCHED.add(bar);
    watchTab(bar);
    if (typeof MutationObserver === "undefined") return;
    // A breakpoint can hide a button without changing any attributes. Watch the
    // boxes too, and refresh the observed set when the author replaces a tool.
    const sizes = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => toolbar(bar));
    for (const b of buttons) sizes?.observe(b);
    new MutationObserver(records => {
      const current = toolbar(bar);
      if (sizes && records.some(r => r.type === "childList")) {
        sizes.disconnect();
        for (const b of current.buttons) sizes.observe(b);
      }
    }).observe(bar, { subtree: true, childList: true, attributeFilter: ["disabled", "aria-disabled", "hidden", "inert", "class", "style"] });
  };
  if (el.matches?.("[role=toolbar]")) init(el);
  for (const bar of el.querySelectorAll?.("[role=toolbar]") ?? []) init(bar);
}
// A password's show key: pressed, its field (aria-controls) shows what was typed; a form being sent hides it again, so a
// browser never saves the password as plain text.
function reveal(key, on) {
  const field = key.ownerDocument.getElementById(key.getAttribute("aria-controls"));
  if (!field) return;
  field.type = on ? "text" : "password";
  key.setAttribute("aria-pressed", String(on));
}
// A range slider's handles never cross: the one that moved stops at the other, and the fill and the printed values follow.
// Past the middle the lower one lies on top, before it the higher one, or where both sit at an end neither could be moved.
function between(pair, moved) {
  const [low, high] = pair.querySelectorAll("input[type=range]");
  if (!low || !high) return;
  if (moved === low && +low.value > +high.value) low.value = high.value;
  if (moved === high && +high.value < +low.value) high.value = low.value;
  const min = +(low.min || 0), max = +(low.max || 100), at = (v) => (max > min ? ((v - min) / (max - min)) * 100 : 0), lo = at(+low.value);
  pair.style.setProperty("--lo", `${lo}%`);
  pair.style.setProperty("--span", `${at(+high.value) - lo}%`);
  (lo > 50 ? low : high).style.zIndex = "3";
  (lo > 50 ? high : low).style.zIndex = "";
  const group = pair.closest("[role=group]"), unit = pair.dataset.unit ?? "";
  for (const [key, input] of [["low", low], ["high", high]]) { const text = group?.querySelector(`[data-${key}]`); if (text) text.textContent = unit + input.value; }
}
function resize(h, to) {
  const min = +h.getAttribute("aria-valuemin") || 0, max = +(h.getAttribute("aria-valuemax") || 100);
  const v = Math.round(Math.min(max, Math.max(min, to)));
  h.setAttribute("aria-valuenow", v);
  h.ownerDocument.getElementById(h.getAttribute("aria-controls"))?.style.setProperty("--w", `${v}%`);
}

const SAFE_URL = /^(https?:|data:image\/|\/|\.{1,2}\/|#|[^:]*$)/i;
// The attribute each marking binding moves, and the value that marks the chosen option.
const MARKS = { pressed: "aria-pressed", selected: "aria-selected", current: "aria-current" };
const MARKS_ON = { pressed: "true", selected: "true", current: "page" };
const mark = (el, dom, on) => el.setAttribute(MARKS[dom], on ? MARKS_ON[dom] : "false");
const isPath = (v) => v && typeof v === "object" && !Array.isArray(v) && typeof v.path === "string";
// The data path's readers (pathKeys, safePath, getAt, rootValue, dataUpdateErrors) live in render.mjs, so renderTree and the WebMCP bridge
// read and refuse a path as the Surface does.
export function setAt(data, path, value) {
  if (!safePath(path)) return data;
  const ks = pathKeys(path);
  let o = data;
  ks.slice(0, -1).forEach((k) => { if (o[k] == null || typeof o[k] !== "object") o[k] = {}; o = o[k]; });
  if (ks.length) o[ks.at(-1)] = value;
  else if (path === "/" && rootValue(value)) {  // the root: the data model becomes value (read first, value may be data)
    const next = Object.entries(value);
    for (const k of Object.keys(data)) delete data[k];
    for (const [k, v] of next) data[k] = v;
  }
  return data;
}

// A key an input method uses for the word being composed. 229: Safari ends a composed word with isComposing already off.
const composing = (e) => e.isComposing || e.keyCode === 229;
const pad = (n) => String(n).padStart(2, "0");

export class Surface {
  /**
   * @param {HTMLElement} el
   * @param {import("./a2ui.js").Library} library
   * @param {import("./a2ui.js").SurfaceOptions} [options]
   */
  constructor(el, { catalog, contracts }, { onAction = () => {}, onError = () => {}, onData = () => {}, icons = null } = {}) {
    this.el = el;
    this.catalog = catalog;
    /** @type {Record<string, any>} */
    this.contracts = contracts;
    this.onAction = onAction;
    this.onError = onError;
    this.onData = onData;
    this.icons = icons;  // inline SVG for the font icons (inlineIcons)
    this.id = null;
    this.nodes = new Map();
    this._toasts = new Map();  // a toast's id: the seconds it has left, 0 once closed; beside the nodes, which the bridge hands out as they were sent
    this.data = {};
    this._shown = new WeakMap();  // a field: for each prop, the value it last had from its component or the data, or gave to it
    this._open = new Map();  // last open prop drawn, even if the app mutates and resends the same object
    this._given = new Set();  // the ids of the components given a value of their own since the last drawing
    controls(el);  // first, so a bound option's mark (#pick, below) has the last word over a toolbar toggle's flip
    el.addEventListener("click", (e) => { this.#tab(e); this.#step(e); this.#untag(e); this.#day(e); this.#pick(e); this.#sort(e); this.#copy(e); this.#activate(e); });
    el.addEventListener("submit", (e) => e.preventDefault());  // a composer's form sends through its action, never a page load
    el.addEventListener("keydown", (e) => { this.#tabKey(e); this.#tag(e); this.#otpKey(e); this.#enter(e); this.#paletteKey(e); this.#submit(e); });
    // Chromium ends the edit of a focused field that a redraw removes, and its change would write the old value over a new one.
    // A date or a time half typed sends input too, with the whole value its data lacks, so input passes.
    el.addEventListener("change", (e) => { if (this._drawing) e.stopImmediatePropagation(); }, true);
    // A slider being dragged stays in the page through a redraw (#kept): WebKit gives it no focus. So does a word being composed,
    // and a value the data changed meanwhile waits for its end, after the input event some browsers send last.
    el.addEventListener("pointerdown", (e) => { const field = /** @type {any} */ (e.target); if (field.type === "range") this.#drag(field); }, true);
    el.addEventListener("compositionstart", (e) => { this._composed = e.target; });
    el.addEventListener("compositionend", () => { this._composed = null; if (this._waits) setTimeout(() => { this._waits = false; this.draw(); }); });
    el.addEventListener("input", (e) => this.#filter(e.target.closest?.("[data-a2ui-node]")));
    el.addEventListener("input", (e) => this.#compose(e.target.closest?.("[data-a2ui-node]")));
    el.addEventListener("input", (e) => this.#otp(e));
    el.addEventListener("input", (e) => this.#edit(e));
    el.addEventListener("change", (e) => this.#edit(e));
    el.addEventListener("change", (e) => this.#checked(e));
  }

  apply(message) {
    const errors = [];
    validate(message, this.catalog.$defs.Message, "message", errors, "", this.catalog);
    if (errors.length) return this.onError(errors);
    if (message.createSurface) { this.id = message.createSurface.surfaceId; this.nodes.clear(); this._toasts.clear(); this.data = {}; }
    else if (message.deleteSurface) { this.nodes.clear(); this._toasts.clear(); this.data = {}; }
    else if (message.updateComponents) {
      for (const node of message.updateComponents.components) {
        const schema = entryOf(this.catalog.components, node.component);
        if (!schema) { errors.push(`component ${node.id}: ${node.component} isn't in the catalog`); continue; }
        const e = [];
        validate(node, schema, `component ${node.id}`, e, "", this.catalog);
        if (e.length) errors.push(...e);
        else { this.nodes.set(node.id, node); this._given.add(node.id); this._toasts.delete(node.id); }
      }
    } else if (message.updateDataModel) {
      const refused = dataUpdateErrors(message.updateDataModel);
      if (refused.length) errors.push(...refused);
      else { setAt(this.data, message.updateDataModel.path, message.updateDataModel.value); this.onData(this.data); }
    }
    if (errors.length) this.onError(errors);
    this.draw();
  }

  resolve(v) { return isPath(v) ? getAt(this.data, v.path) : v; }

  #html(id, trail = new Set()) {
    const node = this.nodes.get(id);
    if (!node) return trail.size ? `<span class="text-sm fg-danger-11">Missing ${esc(id)}</span>` : "";
    if (trail.has(id) || this._toasts.get(id) === 0) return "";  // a toast that closed stays closed until its node is sent again
    trail = new Set(trail).add(id);
    const contract = this.contracts[node.component];
    const props = {};
    for (const [k, p] of Object.entries(contract.props)) {
      if (p.type === "id") props[k] = `${this.id}-${node.id}`;
      else if (p.type === "children") props[k] = (node[k] || []).map((c) => this.#html(c, trail));
      else if (node[k] !== undefined) props[k] = this.resolve(node[k]);
      if (p.type === "url" && props[k] !== undefined && !SAFE_URL.test(String(props[k]))) props[k] = undefined;  // only https, http, data images and relative addresses
      if ((p.type === "rows" || p.type === "items") && Array.isArray(props[k])) props[k] = withChildren(props[k], (c) => this.#html(c, trail));  // a component in a cell or a header
      if (p.type === "items" && Array.isArray(props[k])) props[k] = props[k].map((it) => Object.fromEntries(Object.entries(it || {}).map(([f, v]) => [f, p.fields?.[f]?.type === "url" && !SAFE_URL.test(String(v)) ? "#" : v])));
    }
    if (contract.behaviour === "calendar") props.month = node._month || props.month;  // the month a person turned to
    if (contract.behaviour === "sort" && props.sort && Array.isArray(props.rows)) {  // sorted by the chosen column, figures as numbers
      const i = (props.columns || []).findIndex((c) => c.label === props.sort);
      const key = (c) => (c && typeof c === "object" ? (c.html instanceof Markup ? c.html.html : "").replace(/<[^>]*>/g, "") : String(c));  // a component cell sorts by its text
      if (i >= 0) props.rows = [...props.rows].sort((a, b) => compareCells(key(a[i]), key(b[i])) * (props.direction === "descending" ? -1 : 1));
    }
    return `<div class="contents" data-a2ui-node="${esc(node.id)}">${render(contract, props)}</div>`;
  }

  draw() {
    if (this._drawing) { this._again = true; return; }  // from a blur or a change that taking the old elements out sends: once that is done
    if (this.nodes.size && !this.nodes.has("root")) this.onError([`surface ${this.id}: no component has id root, so nothing is drawn`]);
    const focused = this.#focused();
    do {
      this._again = false;
      const plain = this.#html("root"), html = this.icons ? inlineIcons(plain, this.icons) : plain, kept = this.#kept();
      this._drawing = true;
      try {
        if (!kept || !this.#around(kept, html)) {
          this.#interrupt();
          this.el.innerHTML = html;
        }
      } finally { this._drawing = false; }
    } while (this._again);
    this._open.clear();
    for (const [id, node] of this.nodes) {
      if (node.open !== undefined) this._open.set(id, node.open);
      const bind = this.contracts[node.component]?.a2ui?.bind || {};
      for (const [prop, dom] of Object.entries(bind)) {
        if (dom === "code" || dom === "day") continue;  // drawn from the value itself
        if (MARKS[dom]) {  // options marked by their state: press, select or make current the one whose value is chosen
          const chosen = node[prop] === undefined ? undefined : this.resolve(node[prop]);
          for (const b of this.#options(id, prop)) mark(b, dom, chosen !== undefined && typeof chosen !== "object" && b.dataset.value === String(chosen));
          continue;
        }
        if (dom === "group") {  // a choice group: check the inputs whose value is chosen
          const chosen = [].concat(node[prop] === undefined ? [] : this.resolve(node[prop]) ?? []);
          for (const input of /** @type {NodeListOf<HTMLInputElement>} */ (this.el.querySelectorAll(`[data-a2ui-node="${CSS.escape(id)}"] input`))) input.checked = chosen.some((v) => typeof v !== "object" && String(v) === input.value);
          continue;
        }
        const field = this.#field(id, prop);
        if (dom === "tags") continue;  // tags draw from the bound list itself
        const value = node[prop] === undefined ? undefined : this.resolve(node[prop]);
        if (field && value !== undefined) this.#show(field, dom, node, prop, typeof value === "object" ? this.contracts[node.component].props[prop].default ?? "" : value);
        else if (field && isPath(node[prop])) {
          if (dom === "value" && this.#had(field, prop)) field.value = field.defaultValue;  // kept, and its value is gone from the data: as a new one
          this.#had(field, prop, { value: field[dom] });
          setAt(this.data, node[prop].path, field[dom]); this.onData(this.data);  // an unset binding takes the field's own start (a select's first option)
        }
      }
      this.#compose(this.el.querySelector(`[data-a2ui-node="${CSS.escape(id)}"]`));
      this.#filter(this.el.querySelector(`[data-a2ui-node="${CSS.escape(id)}"]`));
    }
    this.#toasts();
    toolbars(this.el);
    if (!this._waits) this._given.clear();
    focused?.();
  }

  // The surface's element takes the focus, for as long as it has it: a tabindex left on would let a click on plain text focus
  // it, and a key pressed there would draw the focus ring round the whole surface. An element with its own tabindex keeps both.
  #hold() {
    const { el } = this;
    if (!el.hasAttribute("tabindex")) {
      const outline = el.style.outline, end = () => {
        if (/** @type {any} */ (el.getRootNode()).activeElement === el) return;  // the window lost the focus, not the element
        el.removeEventListener("blur", end); el.removeAttribute("tabindex"); el.style.outline = outline;
      };
      el.setAttribute("tabindex", "-1"); el.style.outline = "none";
      el.addEventListener("blur", end);
    }
    el.focus({ preventScroll: true });
  }
  // The document is listened to only until the slider is let go, so it holds no surface.
  #drag(field) {
    const end = new AbortController();
    this._dragged = field;
    for (const type of ["pointerup", "pointercancel"]) this.el.ownerDocument.addEventListener(type, () => { this._dragged = null; end.abort(); }, { capture: true, signal: end.signal });
  }
  // What a field shows for a prop, as { value }, and now what it shows from here on.
  #had(field, prop, now) {
    const all = this._shown.get(field) ?? {}, was = all[prop];
    if (now) this._shown.set(field, { ...all, [prop]: now });
    return was;
  }
  // Writes a value into a field, unless the field has it already: a field kept through a redraw holds what is being typed,
  // and a number half typed (1e or -) isn't its value yet. A component sent again shows its own value again.
  #show(field, dom, node, prop, value) {
    const was = this.#had(field, prop);
    if (was && was.value === value && (isPath(node[prop]) || !this._given.has(node.id))) return;
    if (field === this._composed) { this._waits = true; return; }
    this.#had(field, prop, { value });
    field[dom] = value;
    if (dom === "level" && was && field.type === "range") field.value = Math.max(0, [].concat(this.resolve(node.levels) ?? []).indexOf(value));  // a new one is drawn at its level
  }
  // The field a person is using: it is never drawn again, so a word being composed, a drag, the caret and a number half typed
  // all go on. Only a field that shows its component's value; a date or a time isn't one (#focused).
  #kept() {
    const field = this._dragged ?? /** @type {any} */ (this.el.getRootNode?.())?.activeElement;
    if (!field || field === this.el || !this.el.contains(field) || !(field.localName === "textarea" || (field.localName === "input" && !/^(date|time|datetime-local|month|week|color)$/.test(field.type)))) return null;
    const id = field.closest("[data-a2ui-node]")?.dataset.a2uiNode, bind = this.contracts[this.nodes.get(id)?.component]?.a2ui?.bind || {};
    return Object.entries(bind).some(([prop, dom]) => (dom === "value" || dom === "level") && this.#field(id, prop) === field) ? field : null;
  }
  // A detached field cannot bubble compositionend to the surface. This draw applies any waiting value.
  #interrupt() {
    this._composed = null;
    this._waits = false;
  }
  // Draws the surface around a field that stays in the page: every element it is in takes its new attributes and its new
  // neighbours. When the field is now somewhere else, it moves there, which ends a drag or a word. False when it is gone.
  #around(field, html) {
    const box = this.el.ownerDocument.createElement("template"), pairs = [];
    box.innerHTML = html;
    const next = this.#twin(field, this.el, box.content);
    if (next?.type !== field.type) return false;
    let old = field, now = next;
    for (; old !== this.el && now !== box.content && old.localName === now.localName; old = old.parentNode, now = now.parentNode) pairs.push([old, now]);
    const stays = old === this.el && now === box.content;
    for (const [old, now] of stays ? pairs : pairs.slice(0, 1)) {
      // A repeated initial setting must not undo a manual opening. A changed setting or a binding can close it.
      const id = old.closest("[data-a2ui-node]")?.dataset.a2uiNode, open = this.nodes.get(id)?.open;
      const opened = /^(details|dialog)$/.test(old.localName) && !isPath(open) && this._open.get(id) === open;
      for (const { name } of [...old.attributes]) if (name !== "value" && !(opened && name === "open") && !now.hasAttribute(name)) old.removeAttribute(name);
      for (const { name, value } of [...now.attributes]) if (name !== "value" && old.getAttribute(name) !== value) old.setAttribute(name, value);
    }
    field.defaultValue = next.defaultValue;
    if (!stays) { this.#interrupt(); next.replaceWith(field); this.el.replaceChildren(box.content); return true; }
    for (const [old, now] of pairs) {
      const all = [...now.parentNode.childNodes], at = all.indexOf(now);
      for (const other of [...old.parentNode.childNodes]) if (other !== old) other.remove();
      old.before(...all.slice(0, at)); old.after(...all.slice(at + 1));
    }
    return true;
  }
  // An element's counterpart in another drawing of the surface: the one with its id, else the same one of its kind in its component.
  #twin(one, from, to) {
    const wrap = `[data-a2ui-node="${CSS.escape(one.closest("[data-a2ui-node]")?.dataset.a2uiNode ?? "")}"]`, all = (root) => [...root.querySelector(wrap)?.querySelectorAll(one.localName) ?? []];
    return (one.id && to.querySelector(`#${CSS.escape(one.id)}`)) || all(to)[all(from).indexOf(one)];
  }
  // What has the focus inside the surface, and a call that gives it back once the surface is drawn again: the same element when
  // it was kept (#kept), else its counterpart, with a text field's caret where it was. A composer's Send hides once its box is
  // empty, so the box takes the focus. When the field is gone, or can't take the focus (disabled), the surface itself takes it
  // (#hold), so it doesn't fall to the page; so for a date or a time, since which part was being typed is lost and the next
  // digit would change another.
  #focused() {
    const active = /** @type {any} */ (this.el.getRootNode?.())?.activeElement;
    if (!active || active === this.el || !this.el.contains(active)) return null;
    const id = active.closest("[data-a2ui-node]")?.dataset.a2uiNode;
    if (id === undefined) return null;
    const find = () => /** @type {HTMLElement} */ (this.el.querySelector(`[data-a2ui-node="${CSS.escape(id)}"]`)), tag = active.localName;
    const nth = [...find().querySelectorAll(tag)].indexOf(active), { selectionStart: start, selectionEnd: end, selectionDirection: direction, value: typed } = active, ring = active.matches(":focus-visible");
    const has = (one) => one && one.getRootNode().activeElement === one, composer = this.contracts[this.nodes.get(id)?.component]?.behaviour === "composer";
    return () => {
      const stayed = this.el.contains(active), kept = stayed && has(active);
      let next = /** @type {any} */ (stayed ? active : (active.id && this.el.querySelector(`#${CSS.escape(active.id)}`)) || find()?.querySelectorAll(tag)[nth]);
      if (!stayed && /^(date|time|datetime-local|month|week)$/.test(next?.type)) next = null;
      if (!kept) next?.focus({ preventScroll: true, focusVisible: ring });
      if (!has(next) && composer && tag === "button") (next = find()?.querySelector("textarea"))?.focus({ preventScroll: true });
      const shut = has(next) && next.closest("details:not([open])");  // closing, its fields show until the movement ends
      if (!has(next) || next.checkVisibility?.() === false || (shut && !shut.querySelector("summary")?.contains(next))) return this.#hold();  // hidden, it would lose the focus to the page a moment later
      if ((!kept || next.value !== typed) && next.localName === tag && typeof start === "number" && typeof next.selectionStart === "number") next.setSelectionRange(start, end, direction);
      else if (!kept && tag === "input" && /^(email|number)$/.test(next.type) && !next.validity?.badInput) {
        // These types expose no selection. On refocus start at the end, without disturbing a field still in use.
        const type = next.type;
        next.type = "text";
        next.setSelectionRange(next.value.length, next.value.length);
        next.type = type;
      }
    };
  }

  // Composer (behaviour: composer): Dictate shows while the box is empty, Send once something is typed.
  #compose(wrap) {
    if (this.contracts[this.nodes.get(wrap?.dataset.a2uiNode)?.component]?.behaviour !== "composer") return;
    const empty = !wrap.querySelector("textarea")?.value.trim();
    for (const b of wrap.querySelectorAll("[data-when]")) b.hidden = (b.dataset.when === "empty") !== empty;
  }
  // Enter sends a composer's text (Shift+Enter adds a line); after the send's action goes, the box empties.
  #enter(e) {
    if (e.key !== "Enter" || e.shiftKey || composing(e) || e.target.tagName !== "TEXTAREA") return;
    const send = e.target.closest("[data-a2ui-node]")?.querySelector('[data-when="text"]');
    if (!send || send.hidden) return;
    e.preventDefault(); send.click();
  }
  #activate(e) {
    // An action can redraw around the textarea and detach Send from its composer before the action returns.
    const send = e.target.closest('[data-when="text"]'), wrap = send?.closest("[data-a2ui-node]");
    this.#shut(e);
    const node = wrap && this.nodes.get(wrap.dataset.a2uiNode);
    if (this.contracts[node?.component]?.behaviour !== "composer") return;
    if (isPath(node.value)) { setAt(this.data, node.value.path, ""); this.onData(this.data); } else { node.value = ""; this._given.add(node.id); }
    this.draw();
  }

  // Sortable table (behaviour: sort): a header's button sorts by its column, again to reverse.
  #sort(e) {
    const b = e.target.closest("[data-sort]"), wrap = b?.closest("[data-a2ui-node]");
    const node = wrap && this.nodes.get(wrap.dataset.a2uiNode);
    if (!node) return;
    const same = this.resolve(node.sort) === b.dataset.sort;
    const direction = same && this.resolve(node.direction) !== "descending" ? "descending" : "ascending";
    for (const [k, v] of [["sort", b.dataset.sort], ["direction", direction]]) { if (isPath(node[k])) setAt(this.data, node[k].path, v); else node[k] = v; }
    if (isPath(node.sort) || isPath(node.direction)) this.onData(this.data);
    this.draw();
  }

  // A copy key (data-copy) puts its component's code on the clipboard.
  #copy(e) {
    const b = e.target.closest("[data-copy]");
    const code = b?.closest("[data-a2ui-node]")?.querySelector("code")?.textContent;
    if (code !== undefined) navigator.clipboard?.writeText(code).catch(() => {});
  }

  // A component's field for a prop: the one marked data-bind with that prop's name (a date range has two), else its first.
  /** @returns {any} */
  #field(id, prop) {
    const wrap = this.el.querySelector(`[data-a2ui-node="${CSS.escape(id)}"]`);
    return wrap?.querySelector(`[data-bind="${CSS.escape(prop)}"]`) || wrap?.querySelector("input, select, textarea");
  }

  // The change a browser sends as a field is left says what its input said already. Taken as news, an app's redraw would take
  // away the button being pressed or the field Tab goes to.
  #again(e, prop, value) {
    const was = this.#had(e.target, prop, { value });
    return e.type === "change" && was?.value === value;
  }
  #edit(e) {
    const wrap = e.target.closest("[data-a2ui-node]");
    const node = wrap && this.nodes.get(wrap.dataset.a2uiNode);
    if (!node) return;
    const bind = this.contracts[node.component]?.a2ui?.bind || {};
    let changed = false;
    const contract = this.contracts[node.component];
    for (const [prop, dom] of Object.entries(bind)) {
      if (dom === "level") {  // a stepped slider over named levels: the step names the level, bound or not
        if (e.target.dataset.bind !== prop) continue;  // only the slider moves the level, not typing in the text area
        const levels = [].concat(this.resolve(node.levels) ?? []);
        const value = levels[Number(e.target.value)] ?? "";
        for (const l of wrap.querySelectorAll("[data-chosen-level], [data-level-name]")) l.textContent = value;
        for (const l of wrap.querySelectorAll("[data-chosen-level]")) l.hidden = Number(e.target.value) === 0;  // the first level (Off) goes unnamed
        e.target.setAttribute("aria-valuetext", value);
        if (this.#again(e, prop, value)) continue;
        if (isPath(node[prop])) { setAt(this.data, node[prop].path, value); changed = true; }
        continue;
      }
      if (!isPath(node[prop]) || ["tags", "code", "day"].includes(dom) || MARKS[dom]) continue;
      if (e.target.dataset.bind && e.target.dataset.bind !== prop) continue;  // a date range: only the field that changed
      if (e.target.type === "number" && e.target.validity?.badInput) continue;  // half typed (1e or -): no number yet
      let value;
      if (dom === "group") {
        const checked = [...wrap.querySelectorAll("input:checked")].map((i) => i.value);
        value = contract.props.multiple && this.resolve(node.multiple) ? checked : checked[0] ?? "";
      } else value = contract.props[prop]?.type === "number" ? Number(e.target[dom]) : (e.target.dataset.bind ? e.target : this.#field(wrap.dataset.a2uiNode, prop))[dom];
      if (dom === "value" && this.#again(e, prop, value)) continue;
      setAt(this.data, node[prop].path, value);
      changed = true;
      const shown = wrap.querySelector('[data-value=""]');  // a bare data-value prints the value (a slider's); one with a value is an option
      if (shown && dom !== "group") shown.textContent = value;
    }
    if (changed) this.onData(this.data);
  }

  // Tabs (a contract with behaviour: tabs): a click or an arrow key chooses a tab and shows its panel.
  #choose(tab) {
    const list = tab.closest("[role=tablist]"), tabs = [...list.querySelectorAll("[role=tab]")];
    for (const t of tabs) {
      const on = t === tab;
      t.setAttribute("aria-selected", on); t.tabIndex = on ? 0 : -1;
      const panel = this.el.querySelector(`#${CSS.escape(t.getAttribute("aria-controls"))}`);
      if (panel) panel.hidden = !on;
    }
  }
  #tab(e) { const tab = e.target.closest("[role=tab]"); if (tab && this.el.contains(tab)) this.#choose(tab); }
  #tabKey(e) {
    const tab = e.target.closest?.("[role=tab]");
    if (!tab || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
    const tabs = [...tab.closest("[role=tablist]").querySelectorAll("[role=tab]")], i = tabs.indexOf(tab);
    const next = { ArrowLeft: tabs[(i + tabs.length - 1) % tabs.length], ArrowRight: tabs[(i + 1) % tabs.length], Home: tabs[0], End: tabs.at(-1) }[e.key];
    e.preventDefault(); this.#choose(next); next.focus();
  }

  // Stepper (behaviour: stepper): a step button steps its number and reports it like typing would.
  #step(e) {
    const b = e.target.closest("[data-step]");
    const input = b?.closest("[data-a2ui-node]")?.querySelector("input[type=number]");
    if (!input) return;
    b.dataset.step === "up" ? input.stepUp() : input.stepDown();
    input.dispatchEvent(new Event("input", { bubbles: true }));
  }
  // Tags (behaviour: tags): Enter adds the typed tag, a remove button takes one out, Backspace in an empty field the last.
  #tagList(wrap) {
    const node = this.nodes.get(wrap.dataset.a2uiNode);
    if (this.contracts[node?.component]?.behaviour !== "tags") return null;
    const list = [].concat(this.resolve(node.tags) ?? []).filter((v) => typeof v !== "object");
    const save = (next) => { if (isPath(node.tags)) { setAt(this.data, node.tags.path, next); this.onData(this.data); } else node.tags = next; this.draw(); };
    return { list, save, id: wrap.dataset.a2uiNode };
  }
  #tag(e) {
    const input = e.target.closest?.("input:not([type])");
    const t = input && this.#tagList(input.closest("[data-a2ui-node]"));
    if (!t) return;
    if (e.key === "Enter" && input.value.trim()) { e.preventDefault(); if (!t.list.includes(input.value.trim())) t.save([...t.list, input.value.trim()]); this.#field(t.id)?.focus(); }
    else if (e.key === "Backspace" && !input.value && t.list.length) { t.save(t.list.slice(0, -1)); this.#field(t.id)?.focus(); }
  }
  #untag(e) {
    const b = e.target.closest("[data-remove]");
    const t = b && this.#tagList(b.closest("[data-a2ui-node]"));
    if (t) t.save(t.list.filter((x) => x !== b.dataset.remove));
  }

  // Calendar (behaviour: calendar): a day button picks that date into the bound value; the keys change month.
  #day(e) {
    const b = e.target.closest("[data-day], [data-month]");
    const wrap = b?.closest("[data-a2ui-node]"), node = wrap && this.nodes.get(wrap.dataset.a2uiNode);
    if (!node || this.contracts[node.component]?.behaviour !== "calendar") return;
    const month = node._month || this.resolve(node.month);
    if (b.dataset.month) { const [y, m] = month.split("-").map(Number), d = new Date(y, m - 1 + Number(b.dataset.month), 1); node._month = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; }
    else if (isPath(node.value)) { setAt(this.data, node.value.path, `${month}-${pad(b.dataset.day)}`); this.onData(this.data); }
    else node.value = `${month}-${pad(b.dataset.day)}`;
    this.draw();
    this.el.querySelector(`[data-a2ui-node="${CSS.escape(node.id)}"] ${b.dataset.month ? `[data-month="${b.dataset.month}"]` : `[data-day="${b.dataset.day}"]`}`)?.focus();
  }
  // One-time code (behaviour: otp): a cell keeps one digit and moves on; a pasted or autofilled code spreads; the digits
  // join into the bound value.
  #otpCells(target) {
    const wrap = target.closest?.("[data-a2ui-node]"), node = wrap && this.nodes.get(wrap.dataset.a2uiNode);
    if (!node || this.contracts[node.component]?.behaviour !== "otp" || target.tagName !== "INPUT") return null;
    return { node, cells: [...wrap.querySelectorAll("input")] };
  }
  #otp(e) {
    const o = this.#otpCells(e.target);
    if (!o) return;
    const i = o.cells.indexOf(e.target), digits = e.target.value.replace(/\D/g, "");
    [...(digits || "")].slice(0, o.cells.length - i).forEach((d, j) => { o.cells[i + j].value = d; });
    if (!digits) e.target.value = "";
    o.cells[Math.min(i + Math.max(digits.length, 0), o.cells.length - 1)][digits ? "focus" : "blur"]?.();
    if (!digits) e.target.focus();
    const code = o.cells.map((c) => c.value).join("");
    if (isPath(o.node.value)) { setAt(this.data, o.node.value.path, code); this.onData(this.data); }
  }
  #otpKey(e) {
    const o = this.#otpCells(e.target);
    if (!o) return;
    const i = o.cells.indexOf(e.target);
    if (e.key === "Backspace" && !e.target.value && i > 0) { e.preventDefault(); o.cells[i - 1].focus(); }
    if (e.key === "ArrowLeft" && i > 0) o.cells[i - 1].focus();
    if (e.key === "ArrowRight" && i < o.cells.length - 1) o.cells[i + 1].focus();
  }

  // A component's options for a marked prop: the elements carrying a value (a bare data-value only prints one). A
  // component with two marked props (a palette's results and its filters) names the second's options with data-for;
  // options with no data-for belong to its first.
  #options(id, prop) {
    const node = this.nodes.get(id), first = Object.entries(this.contracts[node?.component]?.a2ui?.bind || {}).find(([, d]) => MARKS[d])?.[0];
    return [...this.el.querySelectorAll(`[data-a2ui-node="${CSS.escape(id)}"] [data-value]:not([data-value=""])`)]
      .filter((o) => o.closest("[data-a2ui-node]").dataset.a2uiNode === id && (o.dataset.for || first) === (prop || first));
  }

  // Marked options (bind: pressed, selected or current): a click on an option chooses it, writes it to the bound path,
  // moves the mark and closes the popover it sits in; previous and next keys (data-action) move the mark one option.
  #pick(e) {
    const hit = e.target.closest('[data-value]:not([data-value=""]), [data-action="previous"], [data-action="next"]'), wrap = hit?.closest("[data-a2ui-node]");
    const node = wrap && this.nodes.get(wrap.dataset.a2uiNode);
    const marked = Object.entries(this.contracts[node?.component]?.a2ui?.bind || {}).filter(([, d]) => MARKS[d]);
    const [prop, dom] = (hit?.dataset.for ? marked.find(([p]) => p === hit.dataset.for) : marked[0]) || [];
    if (!prop) return;
    // A link with somewhere to go and nothing listening (no bound value, no action) just goes there.
    if (hit.matches("a") && !hit.dataset.action && !isPath(node[prop]) && !node.action && hit.getAttribute("href") && hit.getAttribute("href") !== "#") return;
    const options = this.#options(node.id, prop);
    let b = hit;
    if (hit.dataset.action) {
      const i = options.findIndex((o) => o.getAttribute(MARKS[dom]) === MARKS_ON[dom]);
      b = options[Math.min(options.length - 1, Math.max(0, i + (hit.dataset.action === "next" ? 1 : -1)))];
      if (!b) return;
    }
    if (hit.matches("a")) e.preventDefault();  // a link option chooses in place; the action, if any, tells the agent
    if (isPath(node[prop])) { setAt(this.data, node[prop].path, b.dataset.value); this.onData(this.data); } else node[prop] = b.dataset.value;
    for (const o of options) { mark(o, dom, o === b); o.querySelector("[data-check]")?.classList.toggle("invisible", o !== b); }
    const at = options.indexOf(b);  // a scale (Rating) fills its marks up to the chosen one: data-fill names the on and off classes
    options.forEach((o, i) => { const f = o.querySelector("[data-fill]"); if (!f) return; const [on, off] = f.dataset.fill.split(" "); f.classList.toggle(on, i <= at); f.classList.toggle(off, i > at); });
    for (const l of wrap.querySelectorAll("[data-chosen]")) l.textContent = b.dataset.value;  // a trigger that names the choice
    if (this.contracts[node.component]?.behaviour === "palette") this.#active(wrap);
    hit.closest("[popover]")?.hidePopover();
  }

  // Command palette (behaviour: palette): what is typed filters the results, and a group with none left hides its
  // heading; Up and Down move the active result among those shown, and Enter opens it (as a click would).
  #filter(wrap) {
    if (this.contracts[this.nodes.get(wrap?.dataset.a2uiNode)?.component]?.behaviour !== "palette") return;
    const q = (wrap.querySelector("input")?.value || "").trim().toLowerCase();
    let heading = null, shown = 0;
    const close = () => { if (heading) heading.hidden = !shown; };
    for (const li of wrap.querySelectorAll("[role=listbox] > li")) {
      if (li.getAttribute("role") !== "option") { close(); heading = li; shown = 0; continue; }
      li.hidden = !!q && !li.textContent.toLowerCase().includes(q);
      if (!li.hidden) shown++;
    }
    close();
    this.#active(wrap);
  }
  // Focus stays in the palette's field, so the field names the active result; none while the filter hides it.
  #active(wrap) {
    const input = wrap.querySelector("[role=combobox]"), on = [...wrap.querySelectorAll("[role=option]")].find((o) => !o.hidden && o.getAttribute("aria-selected") === "true");
    if (on?.id) input?.setAttribute("aria-activedescendant", on.id);
    else input?.removeAttribute("aria-activedescendant");
  }
  #paletteKey(e) {
    const wrap = e.target.closest?.("[data-a2ui-node]"), node = wrap && this.nodes.get(wrap.dataset.a2uiNode);
    if (this.contracts[node?.component]?.behaviour !== "palette" || e.target.tagName !== "INPUT" || !["ArrowDown", "ArrowUp", "Enter"].includes(e.key)) return;
    e.preventDefault();
    const shown = [...wrap.querySelectorAll("[role=option]")].filter((o) => !o.hidden);
    const i = shown.findIndex((o) => o.getAttribute("aria-selected") === "true");
    if (e.key === "Enter") { (shown[i] || shown[0])?.click(); return; }
    const next = i < 0 ? shown[e.key === "ArrowDown" ? 0 : shown.length - 1] : shown[(i + (e.key === "ArrowDown" ? 1 : shown.length - 1)) % shown.length];
    if (!next) return;
    if (isPath(node.value)) { setAt(this.data, node.value.path, next.dataset.value); this.onData(this.data); } else node.value = next.dataset.value;
    for (const o of wrap.querySelectorAll("[role=option]")) o.setAttribute("aria-selected", o === next);
    this.#active(wrap);
    next.scrollIntoView({ block: "nearest" });
  }
  // Toasts: one with seconds (more than 0) closes by itself, its time standing still while the pointer or the focus is on any
  // of them or the page is hidden; its close button and its action close it at once. A redraw keeps the time; sending the
  // toast again starts it over. The clock runs only while a toast it would close is drawn.
  #toasts() {
    if (!this.#timed().length) { clearInterval(this._clock); this._clock = null; return; }
    this._clock ||= setInterval(() => this.#tick(), 250);
  }
  #toast(el) {
    const node = this.nodes.get(el?.closest("[data-a2ui-node]")?.dataset.a2uiNode);
    return this.contracts[node?.component]?.id === "toast" ? node : undefined;
  }
  #timed() {
    return [...this.el.querySelectorAll("[data-seconds]")].map((toast) => ({ toast, node: this.#toast(toast) }))
      .filter(({ node }) => node && this._toasts.get(node.id) !== 0 && Number(this.resolve(node.seconds)) > 0);
  }
  #tick() {
    const timed = this.#timed();
    if (this.el.ownerDocument.hidden || timed.some(({ toast: t }) => t.matches(":hover, :focus-within"))) return;
    for (const { toast, node } of timed) {
      const left = Math.max(0, (this._toasts.get(node.id) ?? Number(this.resolve(node.seconds))) - 0.25);
      this._toasts.set(node.id, left);
      if (left === 0) toast.remove();
    }
    this.#toasts();
  }
  // A press on a toast's button: the toast is closed before its action is sent, so an app that redraws or sends the toast
  // again while it handles the action finds it so; the element goes once the action is sent.
  #shut(e) {
    const toast = e.target.closest?.("button") && e.target.closest("[role=status], [role=alert]"), node = this.#toast(toast);
    if (node) this._toasts.set(node.id, 0);
    this.#press(e);
    if (node) { toast.remove(); this.#toasts(); }
  }
  // A menu's checkable items: what controls() just changed goes back to the options, so a redraw keeps it.
  #checked(e) {
    const item = e.target.closest?.("[role=menuitemcheckbox], [role=menuitemradio]"), wrap = item?.closest("[data-a2ui-node]");
    const node = wrap && this.nodes.get(wrap.dataset.a2uiNode), options = node && this.resolve(node.options);
    if (!Array.isArray(options)) return;
    for (const x of item.closest("[role=menu]").querySelectorAll("[data-option][aria-checked]")) if (options[x.dataset.option]) options[x.dataset.option].checked = x.getAttribute("aria-checked") === "true";
    if (isPath(node.options)) this.onData(this.data);
  }

  // Enter in a field with an action (its contract's a2ui.action is enter) sends it; the Enter that ends an input method's word doesn't.
  #submit(e) {
    const node = this.nodes.get(e.target.closest?.("[data-a2ui-node]")?.dataset.a2uiNode);
    if (e.key !== "Enter" || composing(e) || e.target.tagName !== "INPUT" || !node?.action || this.contracts[node.component]?.a2ui?.action !== "enter") return;
    e.preventDefault();
    this.#send(node, this.#context(node));
  }
  #press(e) {
    if (disabledTool(e.target)) return;
    const wrap = e.target.closest("[data-a2ui-node]");
    const node = wrap && this.nodes.get(wrap.dataset.a2uiNode);
    if (this.contracts[node?.component]?.a2ui?.action === "enter") return;  // a field's action is its Enter, not its Show password key
    if (!node?.action || !e.target.closest("button, a, [role=option]") || e.target.closest("[data-for], [data-close]") || popupOf(e.target.closest("[aria-haspopup=menu]"))) return;  // a filter chooses and a button with a menu opens it, neither acts, nor does a toast's close button  // a button's press, or a link that sends an action instead of going
    if (this.contracts[node.component]?.behaviour === "composer" && !e.target.closest('[data-when="text"]')) return;  // a composer's action is its Send
    e.preventDefault();
    const context = this.#context(node);
    const which = e.target.closest("[data-action], [data-value]:not([data-value=''])");  // which item of a menu or list was pressed
    if (which && wrap.contains(which) && context.value === undefined) context.value = which.dataset.action ?? which.dataset.value;
    if (which?.hasAttribute("aria-checked") && context.checked === undefined) context.checked = which.getAttribute("aria-checked") === "true";
    this.#send(node, context);
  }
  #context(node) { return Object.fromEntries(Object.entries(node.action.context || {}).map(([k, v]) => [k, this.resolve(v)])); }
  #send(node, context) { this.onAction({ surfaceId: this.id, componentId: node.id, name: node.action.name, context }); }
}
