// Site search: ⌘K or Ctrl+K (or "/") opens a command palette over every page, section, component, pattern, block, widget and class.
// The index, search.json beside this script, is written by apps/docs/build/templates.mjs and loaded on first open. Results come
// in groups by kind, one line each; Tab cycles the wide filter or moves focus on compact screens, ↑↓ move, Enter opens.
(() => {
  const here = new URL(".", document.currentScript.src);
  const base = new URL("..", here);  // result urls are relative to site/
  const groupsByKind = new Map([
    ["Page", { name: "Pages", boost: 8 }],
    ["Component", { name: "Components", boost: 6 }],
    ["Pattern", { name: "Patterns", boost: 6 }],
    ["Block", { name: "Blocks", boost: 6 }],
    ["Widget", { name: "Widgets", boost: 6 }],
    ["Section", { name: "Sections", boost: 4 }],
    ["Class", { name: "Classes", boost: 0 }],
  ]);
  const FILTERS = [["", "All"], ...Array.from(groupsByKind, ([kind, group]) => [kind, group.name])];
  const KEY = "inline-flex items-center justify-center h-6 min-w-6 px-1.5 rounded-2xs border border-neutral-5 bg-neutral-2 text-xs font-mono tracking-normal tabular-nums";
  let rows = null, hits = [], active = 0, filter = "", request = 0;

  const dialog = document.createElement("dialog");
  dialog.setAttribute("aria-label", "Search Nowind");
  dialog.className = "w-full max-w-text h-96 max-h-dvh text-chrome m-auto rounded-lg p-inset border border-transparent bg-transparent fg-neutral-12";
  dialog.innerHTML = `
    <div class="scope flex flex-col h-full overflow-hidden rounded-md border border-neutral-5 bg-neutral-1 shadow-lg">
      <div class="flex flex-col gap-2 shrink-0 p-2 border-b border-neutral-3">
        <div class="flex items-center gap-2">
          <label class="flex items-center flex-1 min-w-0 h-8 ps-0 pe-cap rounded-sm border border-transparent text-base bg-neutral-a2 hover:border-neutral-7 focus-within:border-accent-1-8 cursor-text">
            <i class="icon ph ph-magnifying-glass size-8 p-1.5 -ms-px shrink-0 fg-neutral-11" aria-hidden="true"></i>
            <input type="text" role="combobox" aria-expanded="true" aria-controls="search-results" aria-autocomplete="list"
              placeholder="Search Nowind" aria-label="Search"
              class="flex-1 min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12 text-base outline-0">
          </label>
          <button type="button" aria-label="Close" class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-full border border-transparent bg-transparent state fg-neutral-11 hover:fg-neutral-12 cursor-pointer"><i class="icon ph ph-x size-8 p-1.5 -m-px" aria-hidden="true"></i></button>
        </div>
        <div role="group" aria-label="Filter" class="hidden sm:flex items-center h-8 rounded-full border-2 border-transparent bg-neutral-3">
          ${FILTERS.map(([k, n]) => `<button type="button" data-filter="${k}" aria-pressed="${k === ""}" class="inline-flex grow items-center justify-center h-full px-1 rounded-full border-0 state bg-transparent pressed:bg-neutral-12 fg-neutral-11 hover:fg-neutral-12 pressed:fg-neutral-1 text-chrome font-medium cursor-pointer">${n}</button>`).join("")}
        </div>
      </div>
      <ul id="search-results" role="listbox" aria-label="Results" class="list-none p-2 flex flex-col gap-1 grow min-h-0 overflow-y-auto"></ul>
      <div class="flex flex-wrap items-center gap-3 shrink-0 px-4 py-2 border-t border-neutral-3 fg-neutral-11">
        <select aria-label="Filter" class="select-base sm:hidden w-auto shrink-0 h-8 ps-cap pe-0 rounded-sm border border-transparent hover:border-neutral-7 focus-within:border-accent-1-8 bg-neutral-a2 text-base fg-neutral-12 cursor-pointer">
          ${FILTERS.map(([k, n]) => `<option value="${k}">${n}</option>`).join("")}
        </select>
        <div class="hidden sm:flex items-center gap-4">
          <span class="inline-flex items-center gap-1"><kbd class="${KEY}">↑</kbd><kbd class="${KEY}">↓</kbd><span>Navigate</span></span>
          <span class="inline-flex items-center gap-1"><kbd class="${KEY}">↵</kbd><span>Open</span></span>
          <span class="inline-flex items-center gap-1"><kbd class="${KEY}">Tab</kbd><span>Filter</span></span>
          <span class="inline-flex items-center gap-1"><kbd class="${KEY}">Esc</kbd><span>Close</span></span>
        </div>
        <span class="ms-auto text-end text-sm tabular-nums" aria-live="polite"></span>
      </div>
    </div>`;
  document.body.append(dialog);
  const input = dialog.querySelector("input"), list = dialog.querySelector("ul"), status = dialog.querySelector("[aria-live]");
  const compact = dialog.querySelector("select");
  const filters = [...dialog.querySelectorAll("[data-filter]")];

  const esc = (t) => t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

  function score(r, q, words) {
    const t = r[0].toLowerCase(), d = (r[3] || "").toLowerCase();
    if (!words.every((w) => t.includes(w) || d.includes(w))) return 0;
    let s = 1;
    if (t === q || t === "." + q) s += 100;
    else if (t.startsWith(q) || t.startsWith("." + q)) s += 50;
    else if (t.includes(q)) s += 20;
    s += groupsByKind.get(r[2])?.boost ?? 0;
    return s - t.length / 100;
  }

  const row = (r, i, sub) => `<li role="option" id="search-${i}" aria-selected="${i === active}">
      <a href="${new URL(r[1], base)}" tabindex="-1" aria-selected="${i === active}" class="flex items-center gap-1 h-8 ps-cap pe-0 rounded-full border border-transparent no-underline fg-neutral-12 hover:bg-neutral-4 selected:bg-neutral-12 selected:fg-neutral-1">
        <span class="grow min-w-0 truncate font-medium ${r[2] === "Class" ? "font-mono text-sm" : "text-chrome"}">${esc(r[0])}</span>
        ${sub ? `<span class="min-w-0 truncate text-sm opacity-70">${esc(sub)}</span>` : ""}
        <i class="icon ph ph-arrow-elbow-down-left ${i === active ? "" : "invisible"} shrink-0 size-8 p-1.5 -me-px -ms-1" aria-hidden="true"></i>
      </a></li>`;

  function render() {
    const q = input.value.trim().toLowerCase();
    if (!rows) return;
    const pool = filter ? rows.filter((r) => r[2] === filter) : rows;
    // No query: the site map, pages grouped by section. A query: hits grouped by kind, in the order each kind's best hit
    // ranks, keeping the ranking inside a group.
    let groups;
    if (!q && !filter) {
      const pages = rows.filter((r) => r[2] === "Page");
      groups = [...new Set(pages.map((r) => r[3]))].map((g) => [g, pages.filter((r) => r[3] === g), () => ""]);
    } else {
      const words = q.split(/\s+/);
      const found = !q ? pool.slice(0, 60) : pool.map((r) => [score(r, q, words), r]).filter(([sc]) => sc > 0).sort((a, b) => b[0] - a[0]).slice(0, 60).map(([, r]) => r);
      groups = [...new Set(found.map((r) => r[2]))].map((k) => [groupsByKind.get(k)?.name ?? k, found.filter((r) => r[2] === k), (r) => ["Component", "Pattern", "Block", "Widget"].includes(k) ? "" : r[3]]);
    }
    hits = groups.flatMap(([, rs]) => rs);
    active = 0;
    list.scrollTop = 0;
    let i = 0;
    list.innerHTML = groups.map(([name, rs, sub]) => (filter ? "" : `<li role="presentation" class="px-cap pt-1 pb-1 text-xs font-mono font-medium uppercase tracking-widest fg-neutral-11">${esc(name)}</li>`) + rs.map((r) => row(r, i++, sub(r))).join("")).join("")
      || `<li role="presentation" class="px-4 py-6 wrap-anywhere text-chrome fg-neutral-11">No results for “${esc(input.value.trim())}”</li>`;
    input.setAttribute("aria-activedescendant", hits.length ? "search-0" : "");
    status.textContent = q || filter
      ? (hits.length === 60 ? "First 60 results" : `${hits.length} ${hits.length === 1 ? "result" : "results"}`)
      : `${rows.length} entries`;
  }

  function move(d) {
    if (!hits.length) return;
    const set = (n, on) => { const li = list.querySelector(`#search-${n}`); li.setAttribute("aria-selected", on); li.firstElementChild.setAttribute("aria-selected", on); li.querySelector(".ph-arrow-elbow-down-left").classList.toggle("invisible", !on); return li; };
    set(active, false);
    active = (active + d + hits.length) % hits.length;
    set(active, true).scrollIntoView({ block: "nearest" });
    input.setAttribute("aria-activedescendant", `search-${active}`);
  }

  function setFilter(k) {
    filter = k;
    compact.value = k;
    filters.forEach((b) => b.setAttribute("aria-pressed", b.dataset.filter === k));
    render();
  }

  async function open() {
    if (dialog.open) return;
    dialog.showModal();
    input.select();
    if (!rows) {
      // Reopening can start a second load before the first has settled.
      const current = ++request;
      status.textContent = "Loading…";
      list.innerHTML = "";
      let index;
      try {
        const response = await fetch(new URL("search.json", here));
        if (response.ok !== false) index = await response.json();
      } catch {
        // Network errors and invalid JSON use the same retry path as an HTTP error.
      }
      if (current !== request) return;
      if (!Array.isArray(index)) {
        status.textContent = "Search unavailable";
        list.innerHTML = '<li role="presentation" class="px-4 py-6 text-chrome fg-neutral-11">The search index didn’t load. Close and reopen Search to try again.</li>';
        return;
      }
      rows = index;
    }
    render();
  }

  input.addEventListener("input", render);
  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); move(1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); move(-1); }
    else if (e.key === "Tab" && !compact.getClientRects().length) {
      e.preventDefault();
      const n = FILTERS.findIndex(([k]) => k === filter);
      setFilter(FILTERS[(n + (e.shiftKey ? -1 : 1) + FILTERS.length) % FILTERS.length][0]);
    }
    else if (e.key === "Enter" && hits[active]) { e.preventDefault(); location.href = new URL(hits[active][1], base); dialog.close(); }
  });
  // Widening the dialog hides the select and can leave keyboard focus on the body.
  if (typeof ResizeObserver !== "undefined") {
    new ResizeObserver(() => {
      if (dialog.open && !compact.getClientRects().length &&
          (document.activeElement === compact || document.activeElement === document.body)) input.focus();
    }).observe(compact);
  }
  compact.addEventListener("change", () => setFilter(compact.value));
  filters.forEach((b) => b.addEventListener("click", () => { setFilter(b.dataset.filter); input.focus(); }));
  dialog.querySelector('[aria-label="Close"]').addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (e) => { if (e.target === dialog) dialog.close(); });
  document.addEventListener("keydown", (e) => {
    const active = document.activeElement;
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(active?.tagName) || active?.isContentEditable;
    // WebKit can leave focus inside the closed dialog briefly after Escape.
    const slash = e.key === "/" && (!typing || (!dialog.open && dialog.contains(active)));
    if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || slash) { e.preventDefault(); open(); }
  });
  document.querySelectorAll("[data-search-open]").forEach((b) => b.addEventListener("click", open));
})();

// The glass lens lives in packages/core/src/lens.js (shipped as dist/js/nowind.lens.js); every page gets it from here.
{
  const lens = document.createElement("script");
  lens.src = new URL("../../packages/core/src/lens.js", document.currentScript.src).href;
  document.head.append(lens);
}

// Glass slider demo: a range input drives a glass thumb over a track.
document.querySelectorAll("[data-glass-slider]").forEach((box) => {
  const input = box.querySelector("input[type=range]"), thumb = box.querySelector("[data-thumb]"), fill = box.querySelector("[data-fill]");
  const place = () => {
    const t = (input.value - input.min) / (input.max - input.min), track = box.querySelector("[data-track]");
    const x = t * track.offsetWidth;
    fill.style.width = `${x}px`;
    thumb.style.marginLeft = `${track.offsetLeft + x - thumb.offsetWidth / 2}px`;
  };
  input.addEventListener("input", place);
  new ResizeObserver(place).observe(box);
  place();
});

// Display settings: the header panel sets the theme (light, dark or the system's), the root font size (12 to 18px), whether the type scale
// follows the viewport (--fluid; off pins it to the root size) and the tier (until one is chosen each region keeps its own and the panel shows the main region's; product, content or
// brand applies one to the main region and every example frame, the tiers demo excepted). A page may start from its own size
// (style on the root, as the design studio does: a fixed 14px). Each is remembered; the head script applies the theme, size and fluid switch before paint.
(() => {
  const root = document.documentElement, media = matchMedia("(prefers-color-scheme: dark)");
  const store = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} };
  const read = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
  const targets = [...document.querySelectorAll("main#content, main[data-reading], .tier-product, .tier-content, .tier-brand")].filter((e) => !e.closest("[data-role-demo], .text-chrome"));
  targets.forEach((e) => { e.dataset.tierDefault = (e.className.match(/\btier-(product|content|brand)\b/) || [, ""])[1]; });
  const state = {
    theme: read("nowind-color-mode") || "system",
    size: String(Math.round(parseFloat(getComputedStyle(root).fontSize))),
    fluid: getComputedStyle(root).getPropertyValue("--fluid").trim() === "0" ? "off" : "on",
    tier: read("nowind-tier") || (document.querySelector("main#content, main[data-reading]")?.dataset.tierDefault) || "product",
  };
  const apply = {
    theme(v) { if (v === "system") delete root.dataset.colorMode; else root.dataset.colorMode = v; store("nowind-color-mode", v === "system" ? null : v); },
    size(v) { root.style.fontSize = `${v}px`; store("nowind-root-size", v); },
    fluid(v) { if (v === "off") root.style.setProperty("--fluid", "0"); else root.style.removeProperty("--fluid"); store("nowind-fluid", v); },
    tier(v) {
      targets.forEach((e) => {
        e.classList.remove("tier-product", "tier-content", "tier-brand");
        e.classList.add(`tier-${v}`);
      });
      store("nowind-tier", v);
    },
  };
  const show = () => document.querySelectorAll("[data-setting]").forEach((b) => b.setAttribute("aria-pressed", String(state[b.dataset.setting] === b.dataset.value)));
  document.querySelectorAll("[data-setting]").forEach((b) => b.addEventListener("click", () => {
    state[b.dataset.setting] = b.dataset.value;
    apply[b.dataset.setting](b.dataset.value);
    show();
  }));
  if (read("nowind-tier")) apply.tier(state.tier);
  media.addEventListener("change", show);
  show();
})();

// Audits: ?audit= takes one name or a comma list (type, geometry, layout); "form" runs all three.
// A page may also ask for them itself (data-audit on the root, as the design studio does, to check what an agent draws).
window.nowindAudits = () => (new URLSearchParams(location.search).get("audit") || document.documentElement.dataset.audit || "").split(",").flatMap((a) => a === "form" ? ["type", "geometry", "layout"] : [a]);
// What an audit looks at: the whole page, or only one element of it (the overlay review.mjs has just opened).
window.nowindWithin = null;
window.nowindQuery = (selector) => [...document.querySelectorAll(selector)].filter((e) => !window.nowindWithin || window.nowindWithin.contains(e));
// A page whose own stylesheet carries data-page-css (the specimen) is outside Nowind's class rules: the audits check only its page overflow.
window.nowindOwnCSS = () => !!document.querySelector("style[data-page-css]");

// Type audit (open any page with ?audit=type): checks the rendered examples against the size contract's three rules
// (sizeContract.rules in packages/core/src/theme/theme.type-roles.manifest.json) and logs what breaks them; window.nowindTypeAudit holds
// the list. Rows: text side by side shares a size, unless one side is a control, figure, badge, keycap or kicker.
// Order: within a surface, title >= body >= supporting, and a dialog title is larger than its buttons. Icons: an icon
// sits a step above the text beside it (icon p-0.5 with text-sm, icon with text-base, icon size-6 with a title); a cell
// as tall as its control (size-6 to size-9 inside one) follows the control, not the text.
(() => {
  if (!window.nowindAudits().includes("type")) return;
  const run = () => {
    const out = [];
    if (window.nowindOwnCSS()) { window.nowindTypeAudit = out; return out; }
    const px = (el) => parseFloat(getComputedStyle(el).fontSize);
    const F = (el) => parseFloat(getComputedStyle(el).getPropertyValue("--F")) || px(el);
    const where = (el) => { const s = el.closest("section[id]"); return `#${s ? s.id : "?"} ${el.tagName.toLowerCase()}.${[...el.classList].slice(0, 4).join(".")} “${el.textContent.trim().slice(0, 28)}”`; };
    const isControl = (el) => el.matches("a, button, select, input, textarea, summary, [role=tab], [role=option], [role=menuitem], .h-8, .min-h-8, .h-6, .min-h-6, .size-8, .size-6, .h-7, .min-h-7, .h-9, .min-h-9, .h-10, .min-h-10, .h-11, .min-h-11, .size-7, .size-9, .size-10, .size-11");
    const isMark = (el) => el.matches("kbd, .rounded-full, .font-display, .uppercase") || !!el.closest("kbd, .rounded-full");
    const ownText = (el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    const texty = (el) => !el.matches(".icon") && el.textContent.trim() && (ownText(el) || el.children.length === 1 && ownText(el.children[0]));
    const scope = [...document.querySelectorAll("main section[id]")].filter((s) => !s.matches("[data-role-demo]"));
    const frames = [...document.querySelectorAll("[data-example]")];
    const inScope0 = frames.length ? (el) => !!el.closest("[data-example]") : (el) => scope.some((s) => s.contains(el)) && !el.closest("[data-role-demo]");
    const inScope = (el) => inScope0(el) && !el.closest(".scope");
    // 1. Rows
    for (const row of window.nowindQuery("main *")) {
      if (!inScope(row)) continue;
      const cs = getComputedStyle(row);
      if (!cs.display.includes("flex") || cs.flexDirection !== "row" || cs.alignItems === "baseline" || isControl(row) || row.closest("button, a, summary, [role=option], [role=menuitem]") || row.matches(".table-stack tr")) continue;  // a stacked table's row puts its cells on lines of their own
      const kids = [...row.children].filter((k) => texty(k) && !isControl(k) && !isMark(k) && getComputedStyle(k).display !== "none");
      const sizes = [...new Set(kids.map((k) => px(k).toFixed(1)))];
      if (kids.length > 1 && sizes.length > 1) out.push({ rule: "row", where: where(row), detail: kids.map((k) => `${px(k).toFixed(1)}px “${k.textContent.trim().slice(0, 16)}”`).join(" | ") });
    }
    // 2. Order within a surface
    const surfaces = [...window.nowindQuery("main dialog, main [role=dialog], main [role=status], main [role=alert], main article, main .rounded-md.border, main .rounded-lg")].filter((e) => inScope(e) && !e.matches("[data-example]"));
    for (const s of surfaces) {
      const title = s.querySelector("h1, h2, h3, h4, .font-semibold");
      const body = [...s.querySelectorAll("p")].find((p) => !p.closest("button"));
      const btn = s.querySelector("button .text-base, button:not(:has(.icon:only-child))");
      if (title && body && px(title) < px(body)) out.push({ rule: "order", where: where(s), detail: `title ${px(title).toFixed(1)}px < body ${px(body).toFixed(1)}px` });
      if (s.matches("dialog, [role=dialog]") && title && btn && px(title) <= px(btn)) out.push({ rule: "order", where: where(s), detail: `dialog title ${px(title).toFixed(1)}px <= button ${px(btn).toFixed(1)}px` });
      const muted = [...s.querySelectorAll("p, span")].filter((e) => [...e.classList].some((c) => /^fg-[a-z]+(-\d)?-(8|11)$/.test(c)) && ownText(e) && !e.closest("button, kbd, .rounded-full"));
      for (const m of muted) if (body && m !== body && px(m) > px(body)) out.push({ rule: "order", where: where(m), detail: `supporting ${px(m).toFixed(1)}px > body ${px(body).toFixed(1)}px` });
    }
    // 3. Icons pair with the text beside them
    for (const i of window.nowindQuery("main .icon")) {
      if (!inScope(i) || i.matches(".caret, [class*=ph-caret-]")) continue;
      const host = i.closest("button, a, summary, [role=option], [role=menuitem]");
      if (i.matches(".size-7, .size-8, .size-9") || (host && i.matches(".size-6, .p-0\\.5") && host.matches(".h-6, .min-h-6, .size-6, .h-full, .segment, .rounded-full"))) continue;  // a control's cell follows the control; a stretched item in an inset container keeps the small glyph
      if (i.parentElement.matches(".h-6.rounded-full")) continue;  // a badge's cell follows the badge
      if (i.matches(".size-6:first-child") && i.parentElement.closest("[role=status], [role=alert]")) continue;  // a status surface's lead icon is large at any text size
      const near = [i.nextElementSibling, i.previousElementSibling].find((n) => n && texty(n));
      if (!near) continue;
      const r = px(near) / F(near);
      const bold = parseInt(getComputedStyle(near).fontWeight) >= 600;
      const step = (el) => el.matches(".p-0\\.5") ? "icon p-0.5" : el.matches(".size-6") ? "icon size-6" : "icon";
      const has = step(i);
      const want = r < 0.92 ? "icon p-0.5" : bold && near.matches("h1, h2, h3, h4, .font-semibold") && has === "icon size-6" ? "icon size-6" : "icon";
      if (has !== want) out.push({ rule: "icon", where: where(i.parentElement), detail: `${has} beside ${px(near).toFixed(1)}px text (want ${want})` });
    }
    window.nowindTypeAudit = out;
    console.log(`Type audit: ${out.length} finding(s)`);
    if (out.length) console.table(out);
    return out;
  };
  window.addEventListener("load", run);
  window.nowindRunTypeAudit = run;
})();

// Geometry audit (open any page with ?audit=geometry): measures the rendered examples against the geometry contract's
// rules (geometryContract.rules in packages/core/src/theme/theme.geometry.manifest.json) and logs what breaks them; window.nowindGeometryAudit
// holds the list. Nesting: a part tucked into a rounded container's corner has that radius less its offset times --corner-factor. Insets: a
// part at a container's end sits the same distance from each edge it faces. Edges: no text within 2px of a painted box's
// edge. Heights: controls side by side share a height. Shape: squares and circles are square. Clipping: no clipping box
// hides its content. Picker: a select's options are as tall as the select and nest in its picker.
(() => {
  if (!window.nowindAudits().includes("geometry")) return;
  const measure = "--_nw-audit-length";
  if (CSS.registerProperty && !window.nowindRunGeometryAudit) CSS.registerProperty({
    name: measure, syntax: "<length-percentage>", inherits: false, initialValue: "0px",
  });
  const run = () => {
    const out = [];
    if (window.nowindOwnCSS()) { window.nowindGeometryAudit = out; return out; }
    const R = (e) => e.getBoundingClientRect();
    const cs = (e) => getComputedStyle(e);
    const px = (v) => parseFloat(v) || 0;
    const frames = [...document.querySelectorAll("[data-example]")];
    const sections = [...document.querySelectorAll("main section[id]")].filter((s) => !s.matches("[data-role-demo]"));
    const inScope = (el) => (frames.length ? !!el.closest("[data-example]") : sections.some((s) => s.contains(el)) && !el.closest("[data-role-demo]")) && !el.closest(".scope");
    const where = (el) => { const s = el.closest("section[id]"); return `#${s ? s.id : "?"} ${el.tagName.toLowerCase()}.${[...el.classList].slice(0, 5).join(".")} “${el.textContent.trim().slice(0, 24)}”`; };
    // Compare the resulting gap with the semantic length, including local overrides.
    // Resolve calc() and relative lengths without inserting measurement nodes.
    const linked = window.nowindQuery('main :is([data-nw-control], [data-nw-field], [data-nw-layout], [data-nw-joined], button:not(select > button), .btn, .field, [role="toolbar"])')
      .filter((el) => el.closest('[data-spacing="linked"]') && R(el).width);
    if (linked.length) {
      for (const el of linked) {
        const c = cs(el), row = el.dataset.nwLayout;
        // Use the same direct-child and A2UI wrapper rules as linked.mjs.
        // Ordinary wrappers retain the numeric gap specified on the layout.
        const selector = row === "column" ? "[data-nw-field]" : ":is([data-nw-field], [data-nw-control], [data-nw-joined])";
        const automatic = row && el.dataset.nwGap === "auto" &&
          el.querySelector(`:scope > ${selector}, :scope > [data-a2ui-node] > ${selector}`);
        const explicit = row && !automatic && [...el.classList].find(cls => /^gap-\d+$/.test(cls));
        const column = el.hasAttribute("data-nw-field") || row === "column";
        if (!column && !c.display.includes("flex")) continue;
        const blockAxis = column || c.flexDirection.startsWith("column");
        const responsive = c.getPropertyValue(blockAxis ? "--_responsive-y" : "--_responsive-x").trim();
        // Literal gaps opt out on their axis only while no responsive utility wins.
        if (!responsive) {
          if (row && !automatic && !explicit) continue;
          const other = blockAxis ? "gap-x-" : "gap-y-";
          if (!row && !el.matches("[data-nw-control], [data-nw-field], [data-nw-joined]") &&
            [...el.classList].some(cls => cls.startsWith("gap-") && !cls.startsWith(other))) continue;
        }
        const token = el.hasAttribute("data-nw-joined") ? null : column ? (row ? "--field-group-gap" : "--field-label-gap") :
          row || el.matches('[role="toolbar"]') ? "--control-gap" : "--control-part-gap";
        const visibleParts = (parent) => [...parent.children].flatMap(child => {
          const style = cs(child);
          if (style.display === "contents") return visibleParts(child);
          if (style.position === "absolute" || style.position === "fixed" || child.matches("[popover]")) return [];
          // A zero-width flex item still creates a gap on each side.
          return child.getClientRects().length ? [child] : [];
        });
        const parts = visibleParts(el).sort((a, b) => px(cs(a).order) - px(cs(b).order));
        if (parts.length < 2) continue;
        const local = token === "--control-part-gap" && el.matches("button, .btn") ? "--button-gap" :
          token === "--control-gap" && !row ? "--button-row-gap" : "";
        const value = responsive || (explicit ? `calc(${explicit.slice(4)} * ${c.getPropertyValue("--spacing")})` :
          token ? (local && c.getPropertyValue(local)) || c.getPropertyValue(token) : "0px");
        const actualGap = blockAxis ? c.rowGap : c.columnGap;
        // Resolve in the control's own font and container context. A typed
        // custom property computes lengths without touching layout or being
        // affected by important declarations on the author's properties.
        const sample = (target, style, read) => {
          const effect = target.animate([style, style], { duration: 1, fill: "both" });
          try { return read(); } finally { effect.cancel(); }
        };
        const compute = length => CSS.registerProperty ?
          sample(el, { [measure]: length }, () => c.getPropertyValue(measure)) :
          sample(el, { offsetDistance: length }, () => c.offsetDistance);
        const expected = CSS.supports("column-gap", value) && value.trim() !== "normal" ? compute(value) : "0px";
        const resolve = (gap, basis) => gap.includes("%") ?
          compute(gap.replace(/[-+]?(?:\d*\.)?\d+(?:e[-+]?\d+)?%/gi, term =>
            parseFloat(term) * Math.max(0, basis) / 100 + "px")) : gap;
        const contentSize = () => {
          const axis = blockAxis ? "Block" : "Inline";
          let basis = px(blockAxis ? c.blockSize : c.inlineSize);
          if (c.boxSizing === "border-box") {
            const borders = px(c["border" + axis + "StartWidth"]) + px(c["border" + axis + "EndWidth"]);
            basis -= borders + px(c["padding" + axis + "Start"]) + px(c["padding" + axis + "End"]);
            // A border box includes classic scrollbar gutters. Only use the
            // rounded client dimensions to detect them. Read the same box
            // as a content box to exclude both gutters at subpixel precision.
            const vertical = blockAxis === (c.writingMode === "horizontal-tb");
            const inset = vertical ? el.offsetHeight - el.clientHeight : el.offsetWidth - el.clientWidth;
            if (inset > Math.round(borders)) {
              const size = blockAxis ? "blockSize" : "inlineSize";
              const length = Math.max(0, basis) + "px";
              basis = sample(el, {
                boxSizing: "content-box", [size]: length, ["min" + axis + "Size"]: length, ["max" + axis + "Size"]: length,
              }, () => px(c[size]));
            }
          }
          return basis;
        };
        // Even a fixed border box cannot be smaller than its padding. If
        // margins, flex and both size limits are locked, measure how much
        // of an item's growth reaches the container before inferring a size.
        const growsWithItem = () => {
          const vertical = blockAxis === (c.writingMode === "horizontal-tb");
          const dimension = vertical ? "height" : "width";
          const before = contentSize();
          for (const item of parts) {
            const size = R(item)[dimension];
            const growth = sample(item, { [vertical ? "paddingBottom" : "paddingRight"]: size + before + 1 + "px" },
              () => [R(item)[dimension] - size, contentSize() - before]);
            if (growth[0] < 0.1) continue;
            if (Math.abs(growth[1] - growth[0]) < 0.1) return true;
            if (Math.abs(growth[1]) < 0.1) return false;
          }
          return null;
        };
        let basis = 0, uncertain = false;
        if (expected.includes("%") || actualGap.includes("%")) {
          basis = contentSize();
          // Cyclic percentages contribute zero. Test whether a change in
          // an in-flow item's contribution changes the column size. Probe
          // beyond any locked minimum and constrain the item on both ends
          // in case important styles lock its margin, flex basis and height.
          if (blockAxis && c.display.includes("flex") && c.flexDirection.startsWith("column")) {
            const vertical = c.writingMode === "horizontal-tb";
            const dimension = vertical ? "height" : "width";
            const side = vertical ? "marginBottom" : "marginRight";
            const auto = sample(el, { minBlockSize: "0", maxBlockSize: "none" }, () => {
              const high = Math.max(1, px(c.blockSize) + 1);
              for (const item of parts) {
                const extent = length => sample(item, {
                  [side]: length, flexBasis: length, [dimension]: length,
                  [vertical ? "minHeight" : "minWidth"]: length, [vertical ? "maxHeight" : "maxWidth"]: length,
                }, () => [c.blockSize, cs(item)[dimension], cs(item)[side]]);
                const a = extent("0px"), b = extent(high + "px");
                if (a[0] !== b[0]) return true;
                if (a[1] !== b[1] || a[2] !== b[2]) return false;
              }
              return growsWithItem();
            });
            if (auto) basis = 0;
            if (auto === null && expected !== actualGap) uncertain = true;
          }
        }
        const gap = Math.max(0, px(resolve(actualGap, basis)));
        if (!blockAxis && expected.includes("%") && expected !== actualGap) {
          // A row sized to its contents counts only the fixed part of a
          // percentage gap during intrinsic sizing. Undo the difference on
          // the items, so even an important forced gap cannot size its own
          // reference box. A fixed width stays the same.
          const delta = Math.max(0, px(resolve(expected, 0))) - Math.max(0, px(resolve(actualGap, 0)));
          if (delta) {
            const horizontal = c.writingMode === "horizontal-tb";
            const margin = horizontal ? "marginLeft" : "marginTop";
            const effects = [];
            try {
              const dimension = horizontal ? "width" : "height";
              let remaining = delta * (parts.length - 1);
              for (const part of [...parts].reverse()) {
                const style = cs(part), before = px(style[margin]);
                const adjust = props => effects.push(part.animate([props, props], { duration: 1, fill: "both" }));
                adjust({ [margin]: before + remaining + "px" });
                remaining -= px(style[margin]) - before;
                if (Math.abs(remaining) < 0.1) break;
                // A reset may lock margins, width and flex simultaneously.
                // Verify how much the item changed and carry any remainder
                // to another item instead of trusting the requested size.
                const original = px(style[dimension]);
                const size = Math.max(0, original + remaining) + "px";
                adjust({ flexBasis: size, [dimension]: size,
                  [horizontal ? "minWidth" : "minHeight"]: size, [horizontal ? "maxWidth" : "maxHeight"]: size });
                remaining -= px(style[dimension]) - original;
                if (Math.abs(remaining) < 0.1) break;
              }
              basis = contentSize();
              if (Math.abs(remaining) >= 0.1) {
                const intrinsic = growsWithItem();
                if (intrinsic) basis += remaining;
                if (intrinsic === null) uncertain = true;
              }
            } finally {
              for (const effect of effects) effect.cancel();
            }
          }
        }
        const want = Math.max(0, px(resolve(expected, basis)));
        const check = (actual) => {
          if (Math.abs(actual - want) > 0.1) out.push({ rule: "linked-spacing", where: where(el), detail: `${responsive || explicit || token || "joined"}: ${actual.toFixed(2)}px (want ${want.toFixed(2)}px)` });
        };
        if (uncertain && Math.abs(gap - want) <= 0.1) {
          out.push({ rule: "linked-spacing", where: where(el), detail: `${responsive || explicit || token}: cannot verify percentage gap with locked item sizes` });
        }
        check(px(gap));
        // An extra margin can double the visible gap even when CSS gap is correct.
        if (token === "--control-part-gap") {
          const vertical = blockAxis === (c.writingMode === "horizontal-tb");
          for (let i = 1; i < parts.length; i++) {
            const a = R(parts[i - 1]), b = R(parts[i]);
            // Wrapping is allowed on fields with affixes. Compare neighbors
            // within each flex line, never the last and first of two lines.
            if (c.flexWrap !== "nowrap") {
              // A tall line can contain disjoint top and bottom aligned parts.
              // Compare cross-axis centers under the same temporary alignment.
              const first = parts[i - 1], next = parts[i];
              const center = el => {
                const r = R(el);
                return vertical ? r.left + r.width / 2 : r.top + r.height / 2;
              };
              const align = { alignSelf: "center" };
              const same = sample(first, align, () => sample(next, align, () => {
                if (cs(first).alignSelf === "center" && cs(next).alignSelf === "center") {
                  const mid = el => {
                    const s = cs(el);
                    const offset = vertical ? px(s.marginLeft) - px(s.marginRight) : px(s.marginTop) - px(s.marginBottom);
                    return center(el) - offset / 2;
                  };
                  return Math.abs(mid(first) - mid(next)) <= 0.1;
                }
                // An important alignment can prevent the probe. In a wrapped
                // row the next line normally restarts at the main-axis origin.
                const reverse = c.flexDirection.endsWith("reverse") !== (blockAxis ? c.writingMode.endsWith("-rl") : c.direction === "rtl");
                return vertical ? (reverse ? b.bottom <= a.top : b.top >= a.bottom) :
                  (reverse ? b.right <= a.left : b.left >= a.right);
              }));
              if (!same) continue;
            }
            check(vertical ? Math.max(a.top - b.bottom, b.top - a.bottom) :
              Math.max(a.left - b.right, b.left - a.right));
          }
        }
      }
    }
    const radius = (e) => { const r = R(e); return Math.min(px(cs(e).borderTopLeftRadius), r.width / 2, r.height / 2); };
    const painted = (e) => { const c = cs(e); return (c.backgroundColor !== "rgba(0, 0, 0, 0)" && c.backgroundColor !== "transparent") || (["Top", "Right", "Bottom", "Left"].every((sd) => px(c[`border${sd}Width`]) > 0) && c.borderTopColor !== "rgba(0, 0, 0, 0)"); };
    const all = window.nowindQuery("main *").filter((e) => inScope(e) && cs(e).display !== "none" && R(e).width > 0);
    for (const e of all) {
      const c = cs(e), r = R(e);
      // Nesting: e tucked into the corner of its nearest painted, rounded ancestor.
      if (radius(e) > 0 && painted(e) && !(radius(e) >= Math.min(r.width, r.height) / 2 - 0.5) && !e.matches("[popover]")) {  // a circle or pill is its own shape, and a popover draws in the top layer: neither nests concentrically
        let a = e.parentElement;
        while (a && !(radius(a) > 0 && painted(a))) a = a.parentElement;
        if (a && inScope(a)) {
          const ar = R(a), ra = radius(a), bw = px(cs(a).borderTopWidth);
          const corners = [[r.top - ar.top, r.left - ar.left], [r.top - ar.top, ar.right - r.right], [ar.bottom - r.bottom, r.left - ar.left], [ar.bottom - r.bottom, ar.right - r.right]];
          for (const [dy, dx] of corners) {
            const clipped = dy < 1.5 && /hidden|clip/.test(cs(a).overflow);  // flush in a clipping container: its corner is the container's
            if (Math.abs(dy - dx) < 1 && dy < ra && dy >= 0 && !clipped) {
              const want = Math.max(0, ra - (px(getComputedStyle(document.documentElement).getPropertyValue("--corner-factor")) || 1) * dy), have = radius(e);
              if (Math.abs(have - want) > 1.5) out.push({ rule: "nesting", where: where(e), detail: `radius ${have.toFixed(1)}px in a ${ra.toFixed(1)}px corner ${dy.toFixed(1)}px in (want ${want.toFixed(1)}px)` });
              break;
            }
          }
        }
      }
      // Insets: a sized part at the end of a rounded flex row container faces three edges evenly (an icon cell is the control's own edge, not a part inside it).
      const p = e.parentElement;
      if (p && !(p.hasAttribute("data-nw-control") && p.closest('[data-spacing="linked"]')) && e === p.lastElementChild && e.matches(".size-6, .size-8, .size-7, .size-9, .size-10, .size-11, .h-full, kbd") && !e.matches("input, select, textarea, .icon") && !(p.firstElementChild && Math.abs(R(p.firstElementChild).top - r.top) > r.height / 2) && radius(p) > 0 && cs(p).display.includes("flex") && cs(p).flexDirection === "row" && painted(p)) {
        const pr = R(p), bw = px(cs(p).borderTopWidth);
        const centred = cs(p).alignItems === "center" || cs(p).alignItems === "normal";
        const gaps = centred ? [r.top - pr.top - bw, pr.bottom - r.bottom - bw, pr.right - r.right - bw] : [r.top - pr.top - bw, pr.right - r.right - bw];
        if (Math.max(...gaps) - Math.min(...gaps) > 1.5) out.push({ rule: "insets", where: where(e), detail: gaps.map((g) => g.toFixed(1) + "px").join(", ") });
      }
      // Edges: text whose nearest painted box is e sits clear of e's sides.
      if (painted(e) && !/auto|scroll/.test(c.overflowX) && !e.matches("input, textarea, select, option, code, kbd, progress, meter, .rounded-full.size-6, .rounded-full.size-8, .rounded-full:is(.size-7, .size-9), .rounded-full.size-10, .rounded-full.size-11")) {
        const walker = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
        for (let n = walker.nextNode(); n; n = walker.nextNode()) {
          if (!n.textContent.trim()) continue;
          let host = n.parentElement;
          while (host && host !== e && !painted(host)) host = host.parentElement;
          if (host !== e || n.parentElement.closest("code, kbd, input, select, textarea, .truncate, .sr-only") || (() => { for (let a = n.parentElement; a && a !== e; a = a.parentElement) if (/auto|scroll/.test(cs(a).overflowX)) return true; return false; })()) continue;
          const rg = document.createRange(); rg.selectNodeContents(n); const t = rg.getBoundingClientRect();
          if (!t.width) continue;
          const s0 = t.left - r.left - px(c.borderLeftWidth), en = r.right - t.right - px(c.borderRightWidth);
          const floor = (pad) => pad < 0.5 ? 2 : Math.min(2, pad) - 0.75;  // no padding: keep 2px; tiny padding by geometry: the padding itself
          const padOf = (side) => { let m = 0; for (let a = n.parentElement; a; a = a.parentElement) { m = Math.max(m, px(cs(a)[side])); if (a === e) break; } return m; };
          if (s0 < floor(padOf("paddingInlineStart")) || en < floor(padOf("paddingInlineEnd"))) { out.push({ rule: "edges", where: where(e), detail: `text ${s0.toFixed(1)}px from the start, ${en.toFixed(1)}px from the end` }); break; }
        }
      }
      // Shape: squares and circles.
      if (e.matches(".aspect-square, .size-6, .size-8, .size-7, .size-9, .size-10, .size-11") && !e.matches("[class*='clip-rounded-'], .overflow-clip, .items-first-line > .icon") && Math.abs(r.width - r.height) > 1) out.push({ rule: "shape", where: where(e), detail: `${r.width.toFixed(1)}×${r.height.toFixed(1)}px` });
      // Clipping.
      if ((c.overflow === "hidden" || c.overflowY === "hidden") && !e.matches(".sr-only, .table-stack > thead")) {  // visually hidden on purpose (a stacked table keeps its header row for screen readers)
        // A truncated label in a control is trimmed to its cap height and bleeds by --truncate-bleed (the reset), so its clip
        // keeps descenders and accents while the line box stays taller: only its width counts.
        const bled = c.textOverflow === "ellipsis" && e.parentElement?.matches(".h-8, .min-h-8, .h-6, .min-h-6, .size-8, .size-6, .h-7, .min-h-7, .h-9, .min-h-9, .h-10, .min-h-10, .h-11, .min-h-11, .size-7, .size-9, .size-10, .size-11") && px(c.paddingTop) > 0 && px(c.marginTop) < 0;
        if ((!bled && e.scrollHeight > e.clientHeight + 1) || (e.scrollWidth > e.clientWidth + 1 && c.textOverflow !== "ellipsis")) out.push({ rule: "clipping", where: where(e), detail: `content ${e.scrollWidth}×${e.scrollHeight} in ${e.clientWidth}×${e.clientHeight}` });
      }
      // Heights: full-size controls side by side.
      if (c.display.includes("flex") && c.flexDirection === "row" && !e.matches(".flex-wrap")) {
        const ctrls = [...e.children].filter((k) => k.matches(".h-8, .min-h-8, .size-8, .h-7, .min-h-7, .h-9, .min-h-9, .h-10, .min-h-10, .h-11, .min-h-11, .size-7, .size-9, .size-10, .size-11") && !k.matches(".rounded-full.size-8:not(button, a, input)") && !(k.matches(".icon") && e.hasAttribute("data-nw-control") && e.closest('[data-spacing="linked"]')));  // an avatar holding initials grows to fit them, so a group may differ
        const hs = [...new Set(ctrls.map((k) => Math.round(R(k).height)))];
        if (hs.length > 1) out.push({ rule: "heights", where: where(e), detail: `controls at ${hs.join(", ")}px` });
      }
    }
    // picker: a customizable select on the control ladder (h-7, h-8, h-9) opens options as tall as itself, nested
    // concentrically in the picker (its corner is an option's plus --corner-factor times the picker's padding and border). A small select
    // inside a field (h-6) opens full-size options, as any menu does. A closed picker is checked by its options'
    // declared size (min-block-size); an open one by the options as drawn, so padding or line-height the browser adds
    // counts. The review opens each picker in turn (nowindPickers, nowindPickerAudit) and checks it open.
    const picker = (sel) => {
      const o = sel.querySelector("option");
      if (!o) return [];
      const open = sel.matches(":open"), p = getComputedStyle(sel, "::picker(select)"), h = R(sel).height, orad = px(cs(o).borderTopLeftRadius);
      const oh = open ? Math.max(...[...sel.querySelectorAll("option")].map((x) => R(x).height)) : px(cs(o).minBlockSize);
      const want = orad + (px(cs(sel).getPropertyValue("--corner-factor")) || 1) * (px(p.paddingTop) + px(p.borderTopWidth));
      if (Math.abs(oh - h) > 1) return [{ rule: "picker", where: where(sel), detail: `options ${oh.toFixed(1)}px tall${open ? " as drawn" : ""} under a ${h.toFixed(1)}px select` }];
      if (Math.abs(px(p.borderTopLeftRadius) - want) > 1) return [{ rule: "picker", where: where(sel), detail: `picker corner ${px(p.borderTopLeftRadius).toFixed(1)}px around ${orad.toFixed(1)}px options (want ${want.toFixed(1)}px)` }];
      return [];
    };
    const pickers = [...document.querySelectorAll(".select-base:is(.h-7, .h-8, .h-9)")].filter((sel) => sel.querySelector("option") && inScope(sel) && R(sel).width);
    for (const sel of pickers) out.push(...picker(sel));
    window.nowindPickers = () => pickers.length;
    window.nowindPickerAudit = (i) => { const sel = pickers[i]; return sel && sel.matches(":open") ? picker(sel) : null; };
    window.nowindPickerOpen = (i) => { const sel = pickers[i]; sel.scrollIntoView({ block: "center", behavior: "instant" }); try { sel.showPicker(); } catch (e) { return String(e); } return sel.matches(":open"); };
    window.nowindGeometryAudit = out;
    console.log(`Geometry audit: ${out.length} finding(s)`);
    if (out.length) console.table(out);
    return out;
  };
  window.addEventListener("load", run);
  window.nowindRunGeometryAudit = run;
})();

// Layout audit (open any page with ?audit=layout): measures the page against the layout contract (layoutContract in
// packages/core/src/theme/theme.geometry.manifest.json) and the alignment contract (alignmentContract in packages/core/src/theme/theme.type-roles.manifest.json);
// window.nowindLayoutAudit holds the list. It covers the whole page, chrome included. Baselines and centring come from
// the font's own metrics (canvas measureText), so they hold for any face.
(() => {
  if (!window.nowindAudits().includes("layout")) return;
  const run = () => {
    const out = [];
    const R = (e) => e.getBoundingClientRect();
    const cs = (e) => getComputedStyle(e);
    const px = (v) => parseFloat(v) || 0;
    const where = (el) => { const s = el.closest("section[id], header, footer, [data-example]"); const tag = s ? (s.id ? `#${s.id}` : s.tagName.toLowerCase()) : "?"; return `${tag} ${el.tagName.toLowerCase()}.${[...el.classList].slice(0, 5).join(".")} “${el.textContent.trim().replace(/\s+/g, " ").slice(0, 24)}”`; };
    const visible = (e) => { const c = cs(e); return c.display !== "none" && c.visibility !== "hidden" && R(e).width > 0; };
    const skip = (e) => !!e.closest(".scope, [data-role-demo], dialog:not([open]), [popover]:not(:popover-open), script, style, template, svg, pre");
    const ctx = document.createElement("canvas").getContext("2d");
    const unit = (() => { const p = document.createElement("div"); p.style.cssText = "position:absolute;visibility:hidden;inline-size:var(--spacing)"; document.body.append(p); const w = p.getBoundingClientRect().width || 4; p.remove(); return w; })();
    const metrics = (el) => { const c = cs(el); ctx.font = `${c.fontStyle} ${c.fontWeight} ${c.fontSize} ${c.fontFamily}`; const m = ctx.measureText("H"); return { asc: m.fontBoundingBoxAscent, desc: m.fontBoundingBoxDescent, cap: m.actualBoundingBoxAscent }; };
    const firstText = (el) => { const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); for (let n = w.nextNode(); n; n = w.nextNode()) if (n.textContent.trim() && !n.parentElement.closest(".icon, [aria-hidden=true], .sr-only, select, option, datalist, template")) return n; return null; };
    const lineRect = (n) => { const rg = document.createRange(); rg.selectNodeContents(n); return rg.getClientRects()[0]; };
    const baseline = (n) => { const r = lineRect(n); return r ? r.top + metrics(n.parentElement).asc : null; };
    const isControl = (e) => e.matches("button, a:is(.h-8, .min-h-8, .size-8), select, input, textarea, summary, .h-8, .min-h-8, .h-6, .min-h-6, .size-8, .size-6, .h-7, .min-h-7, .h-9, .min-h-9, .h-10, .min-h-10, .h-11, .min-h-11, .size-7, .size-9, .size-10, .size-11, [role=tab], [role=option], [role=menuitem]");
    // page-overflow
    const sw = document.scrollingElement.scrollWidth, vw = document.documentElement.clientWidth;
    if (sw > vw + 1) {
      const wide = [...document.querySelectorAll("body *")].filter((e) => visible(e) && R(e).right > vw + 1 && !e.closest("[class*=overflow-x-auto], [class*=overflow-auto], [class*=overflow-hidden], dialog:not([open]), [popover]:not(:popover-open)")).sort((a, b) => R(b).right - R(a).right);
      out.push({ rule: "page-overflow", where: wide[0] ? where(wide[0]) : "document", detail: `page ${sw}px wide in a ${vw}px viewport` });
    }
    // overlay-overflow: an open dialog or popover stays inside the viewport and doesn't scroll sideways.
    if (window.nowindWithin) {
      const o = window.nowindWithin, b = R(o);
      if (b.left < -1 || b.right > vw + 1) out.push({ rule: "overlay-overflow", where: where(o), detail: `${b.left.toFixed(0)} to ${b.right.toFixed(0)}px in a ${vw}px viewport` });
      else if (o.scrollWidth > o.clientWidth + 1) out.push({ rule: "overlay-overflow", where: where(o), detail: `content ${o.scrollWidth}px wide in a ${o.clientWidth}px overlay` });
    }
    const all = window.nowindOwnCSS() ? [] : window.nowindQuery("body *").filter((e) => !skip(e) && visible(e));
    let gutterHit = false;
    for (const e of all) {
      const c = cs(e), r = R(e);
      // text-overflow: own text spilling past its box, where the box neither scrolls nor truncates.
      if ([...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && c.overflowX === "visible" && c.textOverflow !== "ellipsis" && !e.matches("input, textarea, select, option, code, kbd, .size-8, .size-6") && !e.closest(".sr-only") && !e.closest("[class*=overflow-x-auto], [class*=overflow-auto], .truncate")) {
        for (const n of e.childNodes) {
          if (n.nodeType !== 3 || !n.textContent.trim()) continue;
          const rg = document.createRange(); rg.selectNodeContents(n);
          const t = rg.getBoundingClientRect();
          const edge = r.right - px(c.paddingRight) - px(c.borderRightWidth) + 1.5;
          if (!t.width || t.right <= edge || c.display === "inline") continue;
          // The reset lets closing punctuation hang outside the measure in WebKit.
          // Still report the overflow if the text before the punctuation spills.
          if (!n.nextSibling && c.hangingPunctuation?.includes("last") && /\)$/.test(n.data)) {
            rg.setEnd(n, n.length - 1);
            if (rg.getBoundingClientRect().right <= edge) continue;
          }
          out.push({ rule: "text-overflow", where: where(e), detail: `text ends ${(t.right - r.right).toFixed(1)}px past the box` }); break;
        }
      }
      // carousel-keys: a scroller's ::scroll-button keys float over the neighbouring slides' peeking edges, so where the row
      // is wide enough to show them (from 480px) the peek must hold a key and its margin, or the keys cover the current slide.
      if (e.classList.contains("scroll-buttons") && CSS.supports("selector(::scroll-button(*))") && r.width >= 480 && e.firstElementChild) {
        const k = px(getComputedStyle(e, "::scroll-button(inline-start)").width);
        const peek = (r.width - R(e.firstElementChild).width) / 2 - px(c.columnGap);
        if (k && peek + 0.5 < k) out.push({ rule: "carousel-keys", where: where(e), detail: `keys ${k.toFixed(1)}px wide, the slides peek ${peek.toFixed(1)}px: the keys cover the current slide` });
      }
      // padding-symmetry: a painted box with uneven inline padding and nothing at the short edge to explain it.
      const bg = c.backgroundColor !== "rgba(0, 0, 0, 0)" && c.backgroundColor !== "transparent";
      const ps = px(c.paddingInlineStart), pe = px(c.paddingInlineEnd);
      if (bg && Math.abs(ps - pe) > 1.5 && !e.matches("input, textarea, select, option, td, th, html, body, main, header, footer")) {
        const kids = [...e.children].filter(visible);
        const shortStart = ps < pe, edge = shortStart ? kids[0] : kids[kids.length - 1];
        const explained = edge && (edge.matches(".icon, .h-6, .min-h-6, .size-6, .size-8, .size-7, .size-9, .size-10, .size-11, .h-6, .size-6, .size-7, .size-8, .size-10, .size-11, .h-full:not(input, textarea, select), .rounded-full, input, kbd, img, svg") || !!edge.querySelector(":scope > .icon:only-child"));
        // Joined controls can have a different radius at each text edge.
        const capped = e.matches(".px-cap, .ps-cap.pe-cap");
        const inset = radius => (r.height + Math.min(px(radius), r.height / 2) / (px(c.getPropertyValue("--corner-factor")) || 1)) / 3;
        const joined = capped && Math.abs(ps - inset(c.borderStartStartRadius)) < 0.1 && Math.abs(pe - inset(c.borderStartEndRadius)) < 0.1;
        if (!explained && !joined) out.push({ rule: "padding-symmetry", where: where(e), detail: `start ${ps.toFixed(1)}px, end ${pe.toFixed(1)}px` });
      }
      // baseline: text children side by side in a row, centred rather than baseline-aligned.
      if (c.display.includes("flex") && c.flexDirection === "row" && !isControl(e) && !e.closest("button, a, summary, [role=option], [role=menuitem]")) {
        const oneLine = (k) => { const n = firstText(k); return R(k).height < 1.6 * (px(cs(n.parentElement).lineHeight) || px(cs(n.parentElement).fontSize) * 1.5); };
        const kids = [...e.children].filter((k) => visible(k) && !k.matches(".icon, img, svg, input, select, textarea, progress, meter") && !isControl(k) && firstText(k) && !firstText(k).parentElement.closest("button, a, select, summary, [role=option], [role=menuitem], .h-8, .min-h-8, .h-6, .min-h-6, .size-8, .size-6, .h-7, .min-h-7, .h-9, .min-h-9, .h-10, .min-h-10, .h-11, .min-h-11, .size-7, .size-9, .size-10, .size-11") && oneLine(k));
        const lines = kids.map((k) => { const n = firstText(k); return { k, b: baseline(n), size: cs(n.parentElement).fontSize, fam: cs(n.parentElement).fontFamily, top: R(k).top }; }).filter((x) => x.b !== null);
        const same = (a, b) => Math.abs(R(a.k).top - R(b.k).top) < R(a.k).height && Math.abs(R(a.k).top - R(b.k).top) < R(b.k).height;
        for (let i = 1; i < lines.length; i++) {
          const a = lines[i - 1], b = lines[i];
          if (!same(a, b) || (a.size === b.size && a.fam === b.fam)) continue;
          const d = Math.abs(a.b - b.b);
          if (d > 1) { out.push({ rule: "baseline", where: where(e), detail: `“${a.k.textContent.trim().slice(0, 12)}” ${a.size} and “${b.k.textContent.trim().slice(0, 12)}” ${b.size}: baselines ${d.toFixed(1)}px apart (align-items ${c.alignItems})` }); break; }
        }
      }
      // centering: a single-line label's cap height centred in its control.
      if (e.matches(".h-8, .min-h-8, .h-6, .min-h-6, .h-7, .min-h-7, .h-9, .min-h-9, .h-10, .min-h-10, .h-11, .min-h-11, button:is(.size-8, .size-7, .size-9, .size-10, .size-11), a:is(.size-8, .size-7, .size-9, .size-10, .size-11)") && !e.matches("input, select, textarea")) {
        const n = firstText(e);
        if (n && n.parentElement.closest(".h-8, .min-h-8, .h-6, .min-h-6, .size-8, .size-6, .h-7, .min-h-7, .h-9, .min-h-9, .h-10, .min-h-10, .h-11, .min-h-11, .size-7, .size-9, .size-10, .size-11") === e && lineRect(n) && document.createRange && (() => { const rg = document.createRange(); rg.selectNodeContents(n); return rg.getClientRects().length === 1; })()) {
          const m = metrics(n.parentElement), b = baseline(n);
          const top = r.top + px(c.borderTopWidth), bottom = r.bottom - px(c.borderBottomWidth);
          const mid = b - m.cap / 2, box = (top + bottom) / 2;
          if (Math.abs(mid - box) > 1.25) out.push({ rule: "centering", where: where(e), detail: `cap middle ${(mid - box).toFixed(1)}px ${mid > box ? "below" : "above"} the box middle` });
        }
      }
      // double-edge: a visible border flush against the same edge of a bordered ancestor draws two lines.
      const edge = (el, side) => { const k = cs(el); return px(k[`border${side}Width`]) > 0 && k[`border${side}Style`] !== "none" && !/rgba\(0, 0, 0, 0\)|transparent/.test(k[`border${side}Color`]); };
      for (const side of ["Top", "Bottom"]) {
        if (!edge(e, side) || e.matches("input, select, textarea, hr, [role=tab], nav a.border-b-4, .h-6, .min-h-6, .size-6, kbd, :popover-open, :modal")) continue;  // a nested part's inset is the insets rule's job; an open popover or modal sits in the top layer, apart from its DOM ancestors
        let a = e.parentElement;
        while (a && a !== document.body && !edge(a, side) && !/auto|scroll|hidden/.test(cs(a).overflowY) && !a.matches(":popover-open, :modal")) a = a.parentElement;
        if (!a || a === document.body || !edge(a, side)) continue;
        const ar = R(a), inner = side === "Top" ? ar.top + px(cs(a).borderTopWidth) : ar.bottom - px(cs(a).borderBottomWidth);
        const mine = side === "Top" ? r.top : r.bottom;
        if (Math.abs(mine - inner) <= 1.5) { out.push({ rule: "double-edge", where: where(e), detail: `its ${side.toLowerCase()} border lies on ${where(a).split(" ")[1] || "its container"}'s ${side.toLowerCase()} border` }); break; }
      }
      // margin-gap: a margin on a child of a container that already spaces its children with gap.
      const pa = e.parentElement;
      if (pa && e !== pa.lastElementChild && !e.matches("legend")) {  // a fieldset's legend sits outside its flex layout, so gap never spaces it
        const pc = cs(pa), flex = pc.display.includes("flex"), grid = pc.display.includes("grid");
        if (flex || grid) {
          const column = flex ? pc.flexDirection.startsWith("column") : false;
          const gapV = px(pc.rowGap), gapH = px(pc.columnGap);
          const vertical = column || grid;
          const isAuto0 = (el, prop) => { try { return String(el.computedStyleMap().get(prop)) === "auto"; } catch { return false; } };
          const mEnd = isAuto0(e, vertical ? "margin-bottom" : "margin-right") ? 0 : vertical ? px(c.marginBlockEnd) : px(c.marginInlineEnd);
          const next = e.nextElementSibling, nc = next && cs(next);
          const isAuto = (el, prop) => { try { return String(el.computedStyleMap().get(prop)) === "auto"; } catch { return false; } };  // ms-auto pushes, it doesn't space
          const mStart = next && nc.display !== "none" && !isAuto(next, vertical ? "margin-top" : "margin-left") ? (vertical ? px(nc.marginBlockStart) : px(nc.marginInlineStart)) : 0;
          const m = Math.max(mEnd, mStart), gap = vertical ? gapV : gapH;
          if (gap > 0 && m > 0.5 && !(next && next.matches("legend"))) out.push({ rule: "margin-gap", where: where(mEnd >= mStart ? e : next), detail: `${m.toFixed(1)}px margin on top of the parent's ${gap.toFixed(1)}px gap` });
        }
      }
      // measure: running text wider than max-w-text (68ch of its own font).
      if (e.matches("p, li") && !/grid|flex/.test(c.display) && !e.closest("table, nav, [role=menu], [role=listbox]") && e.textContent.trim().length > 160) {
        ctx.font = `${c.fontWeight} ${c.fontSize} ${c.fontFamily}`;
        const ch = ctx.measureText("0").width, w = r.width - px(c.paddingLeft) - px(c.paddingRight);
        if (w > 68 * ch + 2) out.push({ rule: "measure", where: where(e), detail: `${(w / ch).toFixed(0)}ch wide (max-w-text is 68ch)` });
      }
      // start-edge: block children in one column whose text starts off the column's shared edge.
      if ((c.display === "block" || (c.display.includes("flex") && c.flexDirection === "column")) && e.children.length >= 3 && !e.matches("ul, ol, table, tbody, thead, tr, nav")) {
        const textBlock = (k) => k.matches("p, h1, h2, h3, h4, h5, h6, span, label, legend, dt, dd, small, strong, em, a, li") && !k.querySelector("div, p, ul, ol, table, figure");
        const rows = [...e.children].filter((k) => visible(k) && !isControl(k) && textBlock(k) && cs(k).display !== "inline" && cs(k).position !== "absolute").map((k) => {
          const lead = k.firstElementChild;
          if (lead && lead.matches(".icon, img, svg, input, .rounded-full, .size-8, .size-6, .size-7, .size-9, .size-10, .size-11, kbd")) return null;
          const n = firstText(k); if (!n) return null;
          const lr = lineRect(n); return lr ? { k, x: Math.round(lr.left) } : null;
        }).filter(Boolean);
        if (rows.length >= 3) {
          const counts = {}; rows.forEach((x) => counts[x.x] = (counts[x.x] || 0) + 1);
          const [mode, n] = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
          if (n >= 2) for (const x of rows) if (Math.abs(x.x - mode) > 1.5 && Math.abs(x.x - mode) < 40) { out.push({ rule: "start-edge", where: where(x.k), detail: `text starts ${(x.x - mode).toFixed(0)}px off the column's edge` }); }
        }
      }
      // word-break: a short word (a time, a name, a label) split across two lines because its box was squeezed narrower
      // than the word. A long token (a URL, a hash) may break, and any word at its hyphen or dash; a box narrower than twelve of its ems is the only place it can.
      if (r.width && r.width < 12 * px(c.fontSize) && c.hyphens !== "auto" && !e.matches("code, kbd, pre") && !e.closest(".sr-only")) {
        hit: for (const n of e.childNodes) {
          if (n.nodeType !== 3) continue;
          for (const w of n.textContent.matchAll(/\S+/g)) if (w[0].length <= 14) for (const m of w[0].matchAll(/[^-‐–—/]{2,}/g)) {
            const rg = document.createRange(); rg.setStart(n, w.index + m.index); rg.setEnd(n, w.index + m.index + m[0].length);
            const tops = new Set([...rg.getClientRects()].filter((q) => q.width).map((q) => Math.round(q.top)));
            if (tops.size > 1) { out.push({ rule: "word-break", where: where(e), detail: `“${m[0]}” breaks across ${tops.size} lines in a ${r.width.toFixed(0)}px box: keep it on one line (whitespace-nowrap, shrink-0 on its column) or give the box room` }); break hit; }
          }
        }
      }
      // gutter: text, or a bordered box, against the viewport's side, where a page's content has no gutter (a Section's
      // content outside a Container). A band's own fill may bleed; what is on it sits at least two units in. Overlays (a
      // dialog, a popover, an anchored menu) and text that clips or truncates place themselves and are exempt.
      if (!gutterHit && c.overflowX === "visible" && !e.closest("[class*=overflow-x-auto], [class*=overflow-auto], [class*=overflow-hidden], [class*=overflow-clip], .truncate, .sr-only, dialog, [popover], [class*=anchor-]")) {
        const own = [...e.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim());
        const box = own ? (() => { const rg = document.createRange(); rg.selectNodeContents(own); return rg.getBoundingClientRect(); })() : (px(c.borderLeftWidth) && px(c.borderTopLeftRadius) ? r : null);
        if (box && box.width && (box.left < 2 * unit - 0.5 || box.right > vw - 2 * unit + 0.5)) { gutterHit = true; out.push({ rule: "gutter", where: where(e), detail: `${own ? "text" : "a bordered box"} ${box.left < 2 * unit - 0.5 ? `starts ${box.left.toFixed(0)}px from the viewport's start` : `ends ${(vw - box.right).toFixed(0)}px from the viewport's end`}: put a page's content in a Container (container, container-text, …), which pads it at the page gutter` }); }
      }
      // stretch: a painted pill holding text (a badge, a tag) pulled wider than its content by a column's stretch.
      if (e.matches(".rounded-full") && !e.matches("button, a, input, select, textarea, progress, meter, [role=progressbar], [role=slider]") && r.height < 48 && firstText(e) && (bg || px(c.borderTopWidth) > 0)) {
        const rg = document.createRange(); rg.selectNodeContents(e);
        const natural = rg.getBoundingClientRect().width + px(c.paddingInlineStart) + px(c.paddingInlineEnd) + px(c.borderLeftWidth) + px(c.borderRightWidth);
        if (r.width > natural + 12 && Math.abs(r.width - r.height) > 2) out.push({ rule: "stretch", where: where(e), detail: `${r.width.toFixed(0)}px wide around ${natural.toFixed(0)}px of content: give it w-fit, or put it in a row` });
      }
      // proximity: a value and the smaller line that qualifies it (a price and its unit, a figure and its label) spaced as
      // far apart as two groups; a heading and its lead are a group of their own and keep their spacing. Lines of one group sit space-y-1 apart in their own block; groups sit space-y-4 apart.
      if ((c.display === "block" || (c.display.includes("flex") && c.flexDirection.startsWith("column"))) && e.children.length >= 2 && !e.matches("ul, ol, table, tbody, nav, dl")) {
        const leaf = (k) => visible(k) && !isControl(k) && !k.matches("pre, code, kbd") && !px(cs(k).paddingTop) && !px(cs(k).borderTopWidth) && !k.querySelector(":not(span, strong, em, b, i, code, abbr, time, small, br)") && firstText(k) && cs(k).position !== "absolute";
        const flat = (el) => [...el.children].flatMap((k) => cs(k).display === "contents" ? flat(k) : [k]);  // a runtime wraps each child in a display: contents box
        const kids = flat(e).filter(visible);
        for (let i = 1; i < kids.length; i++) {
          const a = kids[i - 1], b = kids[i];
          if (!leaf(a) || !leaf(b)) continue;
          const fa = px(cs(firstText(a).parentElement).fontSize), fb = px(cs(firstText(b).parentElement).fontSize);
          const space = R(b).top - R(a).bottom;
          if (!a.matches("h1, h2, h3, h4, h5, h6, legend") && fb < 0.9 * fa && fb <= 0.9 * px(cs(document.body).fontSize) && space >= 4 * unit - 0.5) { out.push({ rule: "proximity", where: where(b), detail: `“${a.textContent.trim().slice(0, 16)}” and the smaller line under it sit ${space.toFixed(0)}px apart, a group's spacing: put them in one block spaced space-y-1, or in a baseline row` }); break; }
        }
      }
    }
    window.nowindLayoutAudit = out;
    console.log(`Layout audit: ${out.length} finding(s)`);
    if (out.length) console.table(out);
    return out;
  };
  window.addEventListener("load", () => document.fonts.ready.then(run));
  window.nowindRunLayoutAudit = run;
})();

// Paint audit (open any page with ?audit=paint): checks the paint contract's rendered rules (paintContract in
// packages/core/src/theme/theme.colors.manifest.json); window.nowindPaintAudit holds the list. Parity: a part that stands apart from its
// surface by at least half a step in one mode does in the other. Each fill is composited over its surface and mapped to
// the nearest neutral step in that mode (by OKLab lightness), so the check counts steps, not contrast; a fill past step 1 (the raised
// surface, neutral 0, in light) counts on from it by step 1's distance to step 2. Relief: a
// relief-* part sits inside a material-* region.
(() => {
  if (!window.nowindAudits().includes("paint")) return;
  const run = () => {
    const out = [];
    if (window.nowindOwnCSS()) { window.nowindPaintAudit = out; return out; }
    const root = document.documentElement, was = root.dataset.colorMode;
    const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    const rgba = (str) => { ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = "rgba(0,0,0,0)"; ctx.fillStyle = str; ctx.fillRect(0, 0, 1, 1); const d = ctx.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
    const over = (top, under) => top[3] >= 1 ? top : [0, 1, 2].map((i) => top[i] * top[3] + under[i] * (1 - top[3])).concat(1);
    const L = ([r, g, b]) => { const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; const [R, G, B] = [lin(r), lin(g), lin(b)]; return Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B) * 0.2104542553 + Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B) * 0.7936177850 + Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B) * -0.0040720468; };
    const frames = [...document.querySelectorAll("[data-example]")];
    const sections = [...document.querySelectorAll("main section[id]")].filter((s) => !s.matches("[data-role-demo]"));
    const inScope = (el) => frames.length ? !!el.closest("[data-example]") : sections.some((s) => s.contains(el)) && !el.closest("[data-role-demo]");
    const where = (el) => { const s = el.closest("section[id]"); return `#${s ? s.id : "?"} ${el.tagName.toLowerCase()}.${[...el.classList].slice(0, 5).join(".")} “${el.textContent.trim().replace(/\s+/g, " ").slice(0, 24)}”`; };
    const chroma = ([r, g, b]) => { const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; const [R, G, B] = [lin(r), lin(g), lin(b)]; const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B), m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B), s2 = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B); const A = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s2, Bb = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s2; return Math.hypot(A, Bb); };
    const parts = window.nowindQuery("main *").filter((e) => inScope(e) && getComputedStyle(e).display !== "none" && e.getBoundingClientRect().width > 0);
    const measure = (mode) => {
      root.dataset.colorMode = mode;
      const probe = document.createElement("div"); document.body.append(probe);
      const steps = Array.from({ length: 12 }, (_, i) => { probe.style.background = `var(--neutral-${i + 1})`; return L(rgba(getComputedStyle(probe).backgroundColor)); });
      probe.remove();
      const toStep = (l) => { let best = 0, bd = Infinity; steps.forEach((s, i) => { const d = Math.abs(s - l); if (d < bd) { bd = d; best = i; } }); const n = best + (best < 11 && Math.sign(steps[best + 1] - steps[best]) === Math.sign(l - steps[best]) ? Math.abs(l - steps[best]) / Math.abs(steps[best + 1] - steps[best] || 1) : best > 0 && Math.sign(steps[best - 1] - steps[best]) === Math.sign(l - steps[best]) ? -Math.abs(l - steps[best]) / Math.abs(steps[best - 1] - steps[best] || 1) : best === 0 && l !== steps[0] ? -Math.abs(l - steps[0]) / Math.abs(steps[1] - steps[0] || 1) : 0); return n + 1; };
      const eff = new Map();
      const colourOf = (e) => { if (!e || e === root) return rgba(getComputedStyle(document.body).backgroundColor); if (eff.has(e)) return eff.get(e); const c = over(rgba(getComputedStyle(e).backgroundColor), colourOf(e.parentElement)); eff.set(e, c); return c; };
      const res = new Map();
      for (const e of parts) {
        const own = rgba(getComputedStyle(e).backgroundColor);
        if (own[3] === 0 || getComputedStyle(e).backgroundImage !== "none" || [...e.classList].some((c) => c.startsWith("relief-"))) continue;  // a relief part stands apart by light (its material's shadows), which steps can't read
        if (e.closest("[data-swatches]")) continue;  // a colour sample shows its step, however close to the panel
        const surf = colourOf(e.parentElement), mine = colourOf(e);
        if (chroma(mine) > 0.03 || chroma(surf) > 0.03) continue;  // a coloured fill: the neutral step map can't place it
        res.set(e, Math.abs(toStep(L(mine)) - toStep(L(surf))));
      }
      return res;
    };
    const still = document.createElement("style"); still.textContent = "*, *::before, *::after { transition: none !important; animation: none !important; }"; document.head.append(still);
    const light = measure("light"), dark = measure("dark");
    if (was) root.dataset.colorMode = was; else delete root.dataset.colorMode;
    still.remove();
    for (const [e, dl] of light) {
      const dd = dark.get(e);
      if (dd === undefined) continue;
      if ((dl >= 0.5) !== (dd >= 0.5)) out.push({ rule: "parity", where: where(e), detail: `${dl.toFixed(1)} steps from its surface in light, ${dd.toFixed(1)} in dark` });
    }
    for (const e of parts) if ([...e.classList].some((c) => c.startsWith("relief-")) && !e.closest("[class*=material-]")) out.push({ rule: "relief", where: where(e), detail: "relief-* outside a material-* region" });
    window.nowindPaintAudit = out;
    console.log(`Paint audit: ${out.length} finding(s)`);
    if (out.length) console.table(out);
    return out;
  };
  window.addEventListener("load", run);
  window.nowindRunPaintAudit = run;
})();

// Enhance only the reading pages. Without JS every snippet remains selectable.
for (const figure of document.querySelectorAll("main[data-reading] figure[data-doc-code]")) {
  const caption = figure.querySelector("figcaption");
  const code = figure.querySelector("pre > code");
  if (!caption || !code) continue;
  const filename = caption.firstElementChild.textContent;
  const pre = code.parentElement;
  if (code.textContent.length <= 300) {
    pre.classList.replace("whitespace-pre", "whitespace-pre-wrap");
    pre.classList.add("wrap-anywhere");
    code.classList.add("whitespace-pre-wrap", "wrap-anywhere");
  } else {
    pre.tabIndex = 0;
    pre.setAttribute("aria-label", filename);
  }
  const copy = document.createElement("button");
  copy.type = "button";
  copy.className = "inline-flex shrink-0 items-center h-8 ps-0 pe-cap rounded-sm state border border-transparent bg-transparent fg-neutral-12 text-base cursor-pointer";
  copy.innerHTML = '<i class="icon ph ph-copy size-8 p-1.5 -ms-px" aria-hidden="true"></i><span>Copy</span>';
  copy.setAttribute("aria-label", "Copy " + filename);
  const status = document.createElement("span");
  status.setAttribute("role", "status");
  status.className = "sr-only";
  const details = figure.closest("details");
  const language = caption.lastElementChild;
  if (details) {
    // Keep a collapsed example out of the set of copy targets.
    const sync = () => details.open ? language.replaceWith(copy) : copy.replaceWith(language);
    details.addEventListener("toggle", sync);
    sync();
  } else {
    language.replaceWith(copy);
  }
  figure.append(status);
  let timer;
  copy.addEventListener("click", async () => {
    if (copy.hasAttribute("aria-busy")) return;
    clearTimeout(timer);
    status.className = "sr-only";
    status.textContent = "";
    copy.setAttribute("aria-busy", "true");
    const label = copy.querySelector("span");
    const setLabel = (text) => {
      label.textContent = text;
      copy.setAttribute("aria-label", text + " " + filename);
    };
    setLabel("Copying");
    try {
      await navigator.clipboard.writeText(code.textContent);
      setLabel("Copied");
      status.textContent = "Copied " + filename + ".";
      timer = setTimeout(() => setLabel("Copy"), 1800);
    } catch {
      setLabel("Copy");
      const selection = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(code);
      selection?.removeAllRanges();
      selection?.addRange(range);
      status.className = "block px-3 pb-3 text-sm fg-neutral-11";
      status.textContent = selection?.toString() === code.textContent
        ? "Clipboard unavailable. Use Copy on the selected code."
        : "Clipboard unavailable. Select the code and copy it manually.";
    } finally {
      copy.removeAttribute("aria-busy");
    }
  });
}

// Keyboard focus can land on a partially visible tab at the edge of a narrow example.
for (const strip of document.querySelectorAll('[data-example] :is([role="tablist"], nav).overflow-x-auto')) {
  strip.addEventListener("focusin", (event) => {
    if (strip.scrollWidth > strip.clientWidth && event.target.matches(":focus-visible")) {
      event.target.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  });
}
