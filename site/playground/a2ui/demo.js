// The A2UI surface demo: applies the messages in the editor to a Surface (site/shared/a2ui.js), with a menu that loads the
// sample form or any catalog component, shows the data model as it
// changes and logs the actions the surface sends. Clear resets the data model, as a host would on that action.
import { loadCatalog, Surface } from "../../shared/a2ui.js";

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
    if (log.querySelector(".fg-weak")) log.innerHTML = "";
    log.insertAdjacentHTML("afterbegin", `<li class="p-xs rounded-sm bg-component-weak whitespace-pre-wrap">${esc(JSON.stringify(a, null, 2))}</li>`);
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
  errorsBox.innerHTML = problems.map((p) => `<p class="text-sm fg-danger">${esc(p)}</p>`).join("");
}

// The menu: the sample form, the patterns, then every component in the catalog. A component loads as a surface built from its
// contract's first example: bound props read and write /sample, a component that takes children gets a few, and one
// with an action sends press.
const SLIDES = ["Colour", "Geometry", "Contracts"];
const PICTURE = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 160 90'%3E%3Crect width='160' height='90' fill='%233b82f6'/%3E%3Cpath d='M0 70 50 35l30 25 25-15 55 45H0z' fill='%231e3a8a'/%3E%3C/svg%3E";
function surfaceFor(name) {
  const contract = lib.contracts[name], schema = lib.catalog.components[name];
  const ex = structuredClone(contract.examples[0]?.props || {});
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
      : ["One", "Two", "Three"].map((t, i) => ({ id: `item-${i + 1}`, component: "Button", label: t, action: { name: "press", context: { item: t } } }));
    root.children = kids.map((k) => k.id);
    nodes.push(...kids);
  }
  if (schema.properties.action) root.action = { name: "press" };
  if (["Image", "Video"].includes(name)) { root.url = PICTURE; if (name === "Video") root.poster = PICTURE; }
  for (const k of schema.required) if (root[k] === undefined && contract.props[k]?.type === "string") root[k] = name;
  return [
    { createSurface: { surfaceId: "sample", catalogId: "nowind" } },
    ...(Object.keys(data).length ? [{ updateDataModel: { surfaceId: "sample", path: "/sample", value: data } }] : []),
    { updateComponents: { surfaceId: "sample", components: [root, ...nodes] } },
  ];
}
// A pattern loads as the surface the catalog holds for it: its components and its starting data.
function patternSurface(id) {
  const p = lib.catalog.patterns[id];
  return [
    { createSurface: { surfaceId: "sample", catalogId: "nowind" } },
    ...Object.entries(p.data).map(([k, value]) => ({ updateDataModel: { surfaceId: "sample", path: `/${k}`, value } })),
    { updateComponents: { surfaceId: "sample", components: p.components } },
  ];
}
const load = $("[data-load]");
load.innerHTML = `<option value="">Load…</option><optgroup label="Samples"><option value="sample">Contact form</option></optgroup><optgroup label="Patterns">${Object.entries(lib.catalog.patterns || {}).map(([id, p]) => `<option value="pattern:${id}">${p.name}</option>`).join("")}</optgroup><optgroup label="Catalog">${Object.keys(lib.catalog.components).sort().map((n) => `<option value="${n}">${n}</option>`).join("")}</optgroup>`;
load.addEventListener("change", () => {
  if (!load.value) return;
  editor.value = load.value === "sample" ? sample : JSON.stringify(load.value.startsWith("pattern:") ? patternSurface(load.value.slice(8)) : surfaceFor(load.value), null, 2);
  apply();
  load.value = "";
});

editor.value = sample;
$("[data-apply]").addEventListener("click", apply);
$("[data-reset]").addEventListener("click", () => { editor.value = sample; apply(); });
apply();
