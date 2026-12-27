// The A2UI surface demo: applies the messages in the editor to a Surface (packages/a2ui/src/a2ui.js), with a menu that loads the
// sample form, a pattern or any catalog component (and, with ?gallery, every one of them at once), shows the data model as it
// changes and logs the actions the surface sends. Clear resets the data model, as a host would on that action.
import { loadCatalog, Surface } from "../../../packages/a2ui/src/a2ui.js";

const $ = (s) => document.querySelector(s);
const editor = $("[data-messages]"), errorsBox = $("[data-errors]"), dataBox = $("[data-data]"), log = $("[data-log]");
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
const sample = await (await fetch(new URL("surface.json", import.meta.url))).text();
const lib = await loadCatalog();
let problems = [];
const surface = new Surface($("[data-surface]"), lib, {
  onError: (e) => problems.push(...e),
  onData: (d) => { dataBox.textContent = JSON.stringify(d, null, 2); },
  onAction: (a) => {
    if (log.querySelector(".fg-neutral-11")) log.innerHTML = "";
    log.insertAdjacentHTML("afterbegin", `<li class="p-3 rounded-sm bg-neutral-3 whitespace-pre-wrap">${esc(JSON.stringify(a, null, 2))}</li>`);
    if (a.name === "reset") apply();
  },
});

function apply() {
  problems = [];
  let messages;
  try { messages = JSON.parse(editor.value); if (!Array.isArray(messages)) throw new Error("the messages must be a JSON array"); }
  catch (e) { problems.push(`JSON: ${e.message}`); messages = []; }
  for (const m of messages) surface.apply(m);
  dataBox.textContent = JSON.stringify(surface.data, null, 2);
  errorsBox.hidden = !problems.length;
  errorsBox.innerHTML = problems.map((p) => `<p class="text-sm fg-danger-12">${esc(p)}</p>`).join("");
}

// The menu: the sample form, the patterns, then every component in the catalog, and each further example a contract
// has (Trace · Rolled up). A component loads as a surface built from its contract's first example, or the one named:
// bound props read and write /sample, a component that takes children gets a few, and one with an action sends press.
const SLIDES = ["Colour", "Geometry", "Contracts"];
const PICTURE = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 160 90'%3E%3Crect width='160' height='90' fill='%233b82f6'/%3E%3Cpath d='M0 70 50 35l30 25 25-15 55 45H0z' fill='%231e3a8a'/%3E%3C/svg%3E";
function surfaceFor(name, surfaceId = "sample", example) {
  const contract = lib.contracts[name], schema = lib.catalog.components[name];
  const ex = structuredClone((contract.examples.find((e) => e.id === example) || contract.examples[0])?.props || {});
  const nodes = [], data = {};
  const root = { id: "root", component: name };
  for (const [k, p] of Object.entries(contract.props)) {
    if (k === "id" || !(k in schema.properties) || p.type === "children") continue;
    if (contract.a2ui.bind?.[k]) { root[k] = { path: `/sample/${k}` }; data[k] = ex[k] ?? (p.type === "boolean" ? false : ""); }
    else if (ex[k] !== undefined) root[k] = ex[k];
  }
  if (schema.properties.children) {
    const texts = (words) => words.map((t, i) => ({ id: `text-${i + 1}`, component: "Text", text: t }));
    const kids = name === "Carousel"
      ? SLIDES.map((t, i) => ({ id: `slide-${i + 1}`, component: "Card", title: t, body: `Slide ${i + 1} of ${SLIDES.length}.`, elevation: "flat" }))
      : name === "Card" ? [{ id: "act", component: "Button", label: "Open", tone: "primary", action: { name: "press" } }]
      : name === "Tabs" ? texts(["Profile settings.", "Billing settings.", "Members."])
      : name === "Modal" ? texts(["This removes the project for everyone."])
      : name === "List" ? texts(["Contoso", "Fabrikam", "Northwind"])
      : name === "Navbar" ? [{ id: "bell", component: "IconButton", label: "Notifications", icon: "bell", tone: "ghost" }, { id: "me", component: "Avatar", initials: "AL", name: "Ada Lovelace" }]
      : ["One", "Two", "Three"].map((t, i) => ({ id: `item-${i + 1}`, component: "Button", label: t, action: { name: "press", context: { item: t } } }));
    root.children = kids.map((k) => k.id);
    nodes.push(...kids);
  }
  for (const [k, p] of Object.entries(contract.props)) {  // a named slot (a split's start and end) gets a line of text
    if (p.type !== "children" || k === "children" || !(k in schema.properties)) continue;
    const t = { id: `${k}-text`, component: "Text", text: `The ${k} pane.` };
    root[k] = [t.id];
    nodes.push(t);
  }
  if (schema.properties.action) root.action = { name: "press" };
  if (["Image", "Video"].includes(name)) { root.url = PICTURE; if (name === "Video") root.poster = PICTURE; }
  for (const k of schema.required) if (root[k] === undefined && contract.props[k]?.type === "string") root[k] = name;
  return [
    { createSurface: { surfaceId, catalogId: "nowind" } },
    ...(Object.keys(data).length ? [{ updateDataModel: { surfaceId, path: "/sample", value: data } }] : []),
    { updateComponents: { surfaceId, components: [root, ...nodes] } },
  ];
}
// A pattern or a block loads as the surface the catalog holds for it: its components and its starting data.
function patternSurface(id, surfaceId = "sample", kind = "patterns") {
  const p = lib.catalog[kind][id];
  return [
    { createSurface: { surfaceId, catalogId: "nowind" } },
    ...Object.entries(p.data).map(([k, value]) => ({ updateDataModel: { surfaceId, path: `/${k}`, value } })),
    { updateComponents: { surfaceId, components: p.components } },
  ];
}
// A contract's examples after its first, each a surface of its own; its id names it (rolled → Rolled).
const more = (n) => (lib.contracts[n].examples || []).slice(1);
const label = (id) => id[0].toUpperCase() + id.slice(1).replace(/-/g, " ");
const load = $("[data-load]");
load.innerHTML = `<option value="">Load…</option><optgroup label="Samples"><option value="sample">Contact form</option></optgroup><optgroup label="Patterns">${Object.entries(lib.catalog.patterns || {}).map(([id, p]) => `<option value="pattern:${id}">${p.name}</option>`).join("")}</optgroup><optgroup label="Blocks">${Object.entries(lib.catalog.blocks || {}).map(([id, b]) => `<option value="block:${id}">${b.name}</option>`).join("")}</optgroup><optgroup label="Catalog">${Object.keys(lib.catalog.components).sort().flatMap((n) => [`<option value="${n}">${n}</option>`, ...more(n).map((e) => `<option value="${n}#${e.id}">${n} · ${label(e.id)}</option>`)]).join("")}</optgroup>`;
load.addEventListener("change", () => {
  if (!load.value) return;
  editor.value = load.value === "sample" ? sample : JSON.stringify(load.value.startsWith("pattern:") ? patternSurface(load.value.slice(8)) : load.value.startsWith("block:") ? patternSurface(load.value.slice(6), "sample", "blocks") : surfaceFor(...load.value.split("#").flatMap((x, i) => (i ? ["sample", x] : [x]))), null, 2);
  apply();
  load.value = "";
});

editor.value = sample;
$("[data-apply]").addEventListener("click", apply);
$("[data-reset]").addEventListener("click", () => { editor.value = sample; apply(); });
apply();

// ?gallery draws every block, every pattern and every catalog component through the runtime, each in its own example frame, so the
// rendered review (tooling/checks/review.mjs) checks what an agent's surfaces look like; the root's data-gallery says when it
// is done.
if (new URLSearchParams(location.search).has("gallery")) {
  document.documentElement.dataset.gallery = "drawing";
  const frames = [
    ...Object.entries(lib.catalog.blocks || {}).map(([id, b]) => [`block-${id}`, b.name, patternSurface(id, `gb-${id}`, "blocks")]),
    ...Object.entries(lib.catalog.patterns || {}).map(([id, p]) => [`pattern-${id}`, p.name, patternSurface(id, `g-${id}`)]),
    ...Object.keys(lib.catalog.components).sort().flatMap((n) => [[`component-${n.toLowerCase()}`, n, surfaceFor(n, `g-${n.toLowerCase()}`)],
      ...more(n).map((e) => [`component-${n.toLowerCase()}-${e.id}`, `${n} · ${label(e.id)}`, surfaceFor(n, `g-${n.toLowerCase()}-${e.id}`, e.id)])]),
  ];
  const section = document.createElement("section");
  section.setAttribute("aria-labelledby", "a2ui-gallery-title");
  section.className = "flex flex-col gap-6 max-w-container mx-auto pb-6";
  section.innerHTML = `<h2 id="a2ui-gallery-title" class="text-base font-medium">Gallery</h2><div class="flex flex-col gap-3" data-gallery-frames></div>`;
  $("main").append(section);
  const failed = [];
  for (const [id, name, messages] of frames) {
    const figure = document.createElement("figure");
    figure.className = "flex flex-col gap-3 min-w-0";
    figure.innerHTML = `<figcaption class="text-sm fg-neutral-11">${esc(name)}</figcaption><div data-example="${id}" class="tier-product p-6 rounded-md border border-neutral-6 bg-neutral-1"></div>`;
    section.querySelector("[data-gallery-frames]").append(figure);
    const s = new Surface(figure.querySelector("[data-example]"), lib, { onError: (e) => failed.push(`${name}: ${e.join("; ")}`) });
    for (const m of messages) {
      for (const c of m.updateComponents?.components ?? []) if (c.component === "Toast") delete c.seconds;  // a gallery's toast stays
      s.apply(m);
    }
  }
  if (failed.length) { errorsBox.hidden = false; errorsBox.innerHTML = failed.map((p) => `<p class="text-sm fg-danger-12">${esc(p)}</p>`).join(""); }
  document.documentElement.dataset.gallery = "ready";
}
