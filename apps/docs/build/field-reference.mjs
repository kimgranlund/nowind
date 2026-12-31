// Each case supplies the starting markup for the picker, the clipboard and Markdown.
// Never serialize the visitor's edits, especially passwords, filenames and verification codes.
import { esc } from "../../../packages/components/lib/render.mjs";
import { pickerFrame } from "./component-picker.mjs";
import { fieldGeometry, measureField } from "./field-geometry.mjs";
const json = value => JSON.stringify(value).replaceAll("<", "\\u003c");
const fence = (lang, text) => ["```" + lang, text, "```"].join("\n");
const formats = { utilities: ["Utility", "html"], props: ["Props", "js"], a2ui: ["A2UI", "json"] };

function example(c, spec, item) {
  const { title, note, props, markup } = item;
  if (!!props === !!item.html) throw Error(title + " needs one source");
  const enhance = item.enhance ?? spec.enhance;
  const utilities = enhance ? `<div>
${markup}
</div>
<script>
(${enhance})(document.currentScript.previousElementSibling);
</script>` : markup;
  const sources = { utilities };
  if (props) {
    sources.props = `import { render } from "@nowind-ui/components/lib/render.mjs";
import contract from "@nowind-ui/components/components/${c.id}.json" with { type: "json" };

const html = render(contract, ${JSON.stringify(props, null, 2)});`;
    // Child slots in A2UI take component IDs. A literal HTML fragment cannot stand in for a child.
    const hasSlots = Object.keys(props).some(name => c.props[name]?.type === "children");
    if (item.a2ui !== false && !hasSlots) {
      const data = { id: "example", component: c.a2ui.name };
      for (const [name, value] of Object.entries(props)) {
        if (!c.props[name]) throw Error("Unknown property " + c.id + "." + name);
        if (name !== "id" && c.props[name].a2ui !== "omit") data[name] = value;
      }
      sources.a2ui = JSON.stringify(data, null, 2);
    }
  }
  // Preview the local media build. Copied examples also work outside the Docs site.
  for (const key of Object.keys(sources)) {
    sources[key] = sources[key].replaceAll("/site/shared/media/", "https://nowind.nonoun.io/site/shared/media/");
  }
  return { title, note, markup, sources, measure: item.measure ?? spec.measure, enhance };
}

function activateField(cases, handlers) {
  const root = document.getElementById("example");
  const live = root.querySelector("#live");
  const picker = root.querySelector("#pick-example");
  const format = root.querySelector("#pick-format");
  const tabs = [...root.querySelectorAll("[data-way]")];
  const code = root.querySelector("#code code");
  function showCode(key) {
    const { sources } = cases[picker.value];
    const way = sources[key] ? key : "utilities";
    for (const tab of tabs) {
      tab.hidden = !sources[tab.dataset.way];
      tab.disabled = tab.hidden;
      tab.setAttribute("aria-pressed", String(tab.dataset.way === way));
    }
    for (const option of format.options) option.disabled = option.hidden = !sources[option.value];
    format.value = way;
    code.textContent = sources[way];
    root.querySelector("#needs").textContent = way === "props"
      ? "Render the starting HTML with the component package. Copy Utility for any example script."
      : way === "a2ui" ? "Use this entry in updateComponents. Your app handles actions and data binding."
      : "Copy the starting example. Use distinct IDs and matching references for each copy.";
  }
  function draw() {
    const index = picker.value;
    const item = cases[index];
    live.innerHTML = item.markup;
    root.querySelector("[data-case-note]").textContent = item.note;
    handlers[index]?.(live);
    measureField(live, item.measure);
    showCode(format.value);
  }
  picker.addEventListener("change", draw);
  format.addEventListener("change", () => showCode(format.value));
  for (const tab of tabs) tab.addEventListener("click", () => showCode(tab.dataset.way));
  for (const link of document.querySelectorAll("[data-try]")) {
    link.addEventListener("click", event => {
      event.preventDefault();
      picker.value = link.dataset.try;
      draw();
      picker.focus({ preventScroll: true });
      root.scrollIntoView();
    });
  }
  for (const el of document.querySelectorAll("[data-picker-only]")) el.hidden = false;
  draw();
}

function snippets(item) {
  return Object.entries(item.sources).flatMap(([way, value]) => {
    const [title, lang] = formats[way];
    return ["### " + title, fence(lang, value)];
  }).join("\n\n");
}

export function fieldReference(c, entry, env) {
  const spec = entry.field;
  if (!spec) return null;
  const cases = spec.cases.map(item => example(c, spec, item));
  const first = cases[0];
  const controls = spec.controls || spec.cases[0].controls;
  const helper = env.controls.replace("../../packages/a2ui/src/a2ui.js", "https://cdn.jsdelivr.net/npm/@nowind-ui/a2ui@" + env.version + "/dist/js/a2ui.bundle.js");
  // A dependency used only by a secondary case travels with its copied markup.
  if (!controls) {
    for (const [i, item] of spec.cases.entries()) {
      if (item.controls) cases[i].sources.utilities += "\n" + helper;
    }
  }
  const samples = cases.map(item => item.sources.utilities);
  const src = Object.fromEntries(Object.keys(formats).filter(way => cases.some(item => item.sources[way])).map(key => [key, true]));
  const menus = [{ key: "example", title: "Example", initial: "0", options: cases.map((item, i) => [String(i), item.title]) }];
  const head = env.setup(samples.join("\n")).replaceAll("__VERSION__", env.version) + (controls ? "\n" + helper : "");
  const help = "Setup";
  const setupNote = "Add these dependencies once in the document head. Keep any script in the Utility example with its markup.";
  const note = "Copy the starting example. Use distinct IDs and matching references for each copy.";
  const markup = first.markup;
  const html = pickerFrame({ name: entry.name, menus, src, help, setupNote, head, note, markup, source: first.sources.utilities, caseNote: first.note,
    ground: "tier-product min-w-0 p-4 rounded-sm border " +
      (spec.panel ? "border-neutral-5" : "border-neutral-3 bg-neutral-1") });
  const markdown = ["### Setup", setupNote, fence("html", head), "### " + first.title, first.note, note, snippets(first)].join("\n\n");
  const variants = {
    kind: "interactive",
    html: `<ul class="flex flex-col gap-3">${cases.map(({ title, note }, i) =>
      `<li class="grid grid-cols-1 md:grid-cols-12 gap-x-4 gap-y-1 border-b border-neutral-5 pb-3">
        <span class="md:col-span-4 font-semibold">${esc(title)}</span>
        <p class="md:col-span-6 fg-neutral-11 max-w-text">${esc(note)}</p>
        <a data-try="${i}" data-picker-only hidden href="#example" class="md:col-span-2 text-sm underline fg-accent-1-11 hover:fg-neutral-12 w-fit">Try it<span class="sr-only"> · ${esc(title)}</span></a>
      </li>`).join("")}</ul>`,
    markdown: cases.map((item, i) => ["### " + item.title, item.note, i ? snippets(item) : "[See the starting example](#example)."].join("\n\n")).join("\n\n"),
  };
  const functions = [...new Set(cases.map(item => item.enhance).filter(Boolean))];
  const script = [
    ...(spec.controls || spec.cases.some(item => item.controls) ? ['import { controls } from "../../packages/a2ui/src/a2ui.js";', 'controls(document);'] : []),
    measureField, activateField,
    `const handlers = [${functions.join(",\n")}];`,
    `activateField(${json(cases)}, ${json(cases.map(item => functions.indexOf(item.enhance)))}.map(i => handlers[i]));`,
  ].join("\n");
  const extraScript = entry.slug === "otp" ? `\n<script>\n(${spec.enhance})(document.currentScript.previousElementSibling);\n</script>` : "";
  return { html, markdown, variants, extraScript, geometry: fieldGeometry(spec), script, samples, tokens: spec.tokens, controls };
}
