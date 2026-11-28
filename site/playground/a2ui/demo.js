// The A2UI surface demo: applies the messages in the editor to a Surface (site/shared/a2ui.js), shows the data model as it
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

editor.value = sample;
$("[data-apply]").addEventListener("click", apply);
$("[data-reset]").addEventListener("click", () => { editor.value = sample; apply(); });
apply();
