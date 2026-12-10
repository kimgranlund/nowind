// Design studio: draws each surface the agent sends (chat.js routes them here as nowind:surface events) in the canvas,
// an iframe page of its own (canvas.html), so the surface meets a real viewport at the width chosen and its md: and lg:
// classes answer to it. Then it runs the canvas's type, geometry and layout audits (site.js, inside the frame) and lists
// what they find. The drawing can be copied as HTML or as the A2UI messages that made it.
const host = document.querySelector("[data-canvas]");
const frame = document.querySelector("[data-canvas-frame]");
const list = document.querySelector("[data-checks]");
const summary = document.querySelector("[data-check-summary]");
const note = document.querySelector("[data-export-note]");
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
let last = null, errors = [], look = { scheme: "", tier: "product" };
// The repair loop: the first check of a new drawing sends what it found back to the agent (chat.js's repair), at most
// ROUNDS times in a row, so a drawing that keeps failing stops and shows its findings instead of spending more turns.
const ROUNDS = 2;
let fresh = false, rounds = 0, awaiting = false;

const ready = new Promise((resolve) => {
  const done = () => frame.contentWindow?.canvasReady && resolve(frame.contentWindow);
  addEventListener("message", (e) => { if (e.source === frame.contentWindow && e.data?.type === "nowind:canvas-ready") done(); });
  frame.addEventListener("load", () => setTimeout(done, 0));
  done();
});

// The frame is as tall as what it holds, so the page scrolls, not the frame.
const fit = (win) => { frame.style.blockSize = `${Math.max(240, win.document.documentElement.scrollHeight)}px`; };

async function draw() {
  if (!last) return;
  const win = await ready;
  errors = [];
  host.querySelector("[data-canvas-empty]")?.remove();
  frame.hidden = false;
  win.setLook(look);
  win.draw(last.messages, { onAction: last.onAction, onError: (errs) => errors.push(...errs) });
  for (const b of document.querySelectorAll("[data-export]")) b.disabled = false;
  if (!win.fitObserver) (win.fitObserver = new win.ResizeObserver(() => fit(win))).observe(win.document.body);  // one per frame, not one per redraw
  await win.document.fonts.ready;
  requestAnimationFrame(() => requestAnimationFrame(() => { fit(win); check(win); }));
}

function check(win) {
  const found = errors.map((e) => ({ kind: "Catalog", rule: "catalog", detail: e }));
  const runs = win.audit();
  for (const r of runs) for (const f of r.findings) found.push({ kind: r.kind, rule: f.rule || r.id, detail: [f.detail, f.where].filter(Boolean).join(" · ") });
  const ran = runs.map((r) => r.id);
  summary.textContent = found.length ? `${found.length} finding${found.length === 1 ? "" : "s"}` : `No findings: catalog, ${ran.join(", ")}`;
  list.hidden = false;
  if (fresh && found.length && rounds < ROUNDS && last.repair) {
    const width = frame.style.inlineSize || "the full width";
    const text = `The canvas checks found ${found.length} problem${found.length === 1 ? "" : "s"} in surface ${last.surfaceId} at ${width}, tier ${look.tier}. Redraw the same surface with render_ui so none remain; keep everything else as it is.\n${found.map((f) => `- ${f.kind} ${f.rule}: ${f.detail}`).join("\n")}`;
    if (last.repair(text, `Fix ${found.length} canvas finding${found.length === 1 ? "" : "s"}`)) { rounds++; awaiting = true; }
  }
  fresh = false;
  list.innerHTML = (found.length ? found : [{ kind: "All clear", rule: "", detail: `The drawing passes the catalog check and the ${ran.join(", ")} audits at this width.` }]).map((f, i) =>
    `<li class="flex items-first-line gap-2 px-5 py-3 text-base${i ? " border-t border-neutral-4" : ""}"><i class="icon ph ${found.length ? "ph-warning fg-warning-11" : "ph-check-circle fg-success-11"}"></i><div class="flex flex-col gap-0.5 grow min-w-0"><span class="font-medium">${esc(f.kind)}${f.rule ? ` <code class="text-sm font-mono fg-neutral-11">${esc(f.rule)}</code>` : ""}</span><span class="text-sm fg-neutral-11 break-words">${esc(f.detail)}</span></div></li>`).join("");
}

host.addEventListener("nowind:surface", (e) => { last = e.detail; fresh = true; if (awaiting) awaiting = false; else rounds = 0; draw(); });

const press = (attr, value) => { for (const b of document.querySelectorAll(`[${attr}]`)) b.setAttribute("aria-pressed", String(b.getAttribute(attr) === value)); };
document.addEventListener("click", async (e) => {
  const w = e.target.closest("[data-width]"), s = e.target.closest("[data-scheme]"), x = e.target.closest("[data-export]");
  if (w) { press("data-width", w.dataset.width); frame.style.inlineSize = w.dataset.width === "full" ? "" : `${w.dataset.width}px`; draw(); }
  if (s) { press("data-scheme", s.dataset.scheme); look.scheme = s.dataset.scheme === "page" ? "" : s.dataset.scheme; draw(); }
  if (x && last) {
    const win = await ready;
    const text = x.dataset.export === "html" ? win.document.querySelector("[data-root]").innerHTML.trim() : JSON.stringify(last.messages, null, 2);
    try { await navigator.clipboard.writeText(text); note.textContent = x.dataset.export === "html" ? "Copied the canvas's HTML." : "Copied the A2UI messages."; }
    catch { note.textContent = "The browser refused the clipboard."; }
    setTimeout(() => { note.textContent = ""; }, 2000);
  }
});
document.querySelector("[data-tier]").addEventListener("change", (e) => { look.tier = e.target.value; draw(); });
