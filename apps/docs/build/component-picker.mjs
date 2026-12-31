// The initial page, live picker and Markdown all use the same props and renderer.
// Controls without an interactive picker keep their authored example.
import { esc, render, renderTree } from "../../../packages/components/lib/render.mjs";
import { contextFrame, detailsFrame } from "./component_docs.mjs";

function fields(contract) {
  const choices = (name) => contract.props[name].values;
  const examples = contract.examples.map(e => e.id);
  const visibility = [["show", "Show"], ["hide", "Hide"]];
  if (contract.id === "link") return [["kind", "Placement", examples], ["tone", "Tone", choices("tone")]];
  if (contract.id === "text-trigger") return [
    ["icon", "File icon", visibility, "hide"], ["detail", "File size", visibility, "hide"], ["state", "State", ["default", "disabled"]],
  ];
  if (contract.id === "toolbar") return [
    ["group", "Tools", [["format", "Formatting"], ["compact", "Toggles only"]]],
    ["dividers", "Dividers", visibility], ["bold", "Bold", ["on", "off"]],
  ];
  if (contract.id === "context-menu") return [["menu", "Target", examples], ["icons", "Command icons", visibility]];
  if (contract.id === "button-group") return [
    ["group", "Actions", examples],
    ["labels", "Buttons", [["default", "With icons"], ["text", "Text only"]]],
  ];
  if (contract.id === "icon-button") return [
    ["action", "Action", [...examples, "delete"]],
    ...["tone", "shape", "size"].map(key => [key, key[0].toUpperCase() + key.slice(1), choices(key), contract.props[key].default]),
  ];
  if (contract.id === "segmented") {
    const range = contract.examples.find(e => e.id === "range").props;
    return [["value", range.label, range.options, range.value]];
  }
  if (contract.id === "action-menu") return [["menu", "Menu", examples]];
  const tone = ["tone", "Tone", choices("tone"), "primary"];
  if (contract.id === "split-button") return [
    ["action", "Action", ["save", "export"]],
    tone,
    ["icon", "Main icon", ["leading", "none"]],
    ["options", "Menu items", [["icons", "With icons"], ["text", "Text only"]]],
  ];
  return [
    tone,
    ["size", "Size", choices("size"), contract.props.size.default],
    ["icon", "Icon", ["none", ...choices("iconSize")]],
    ["state", "State", [["default", "Default"], ["pressed", "Toggle"], ["disabled", "Disabled"]]],
  ];
}

function propsFor(contract, { tone, size, icon, state, action, options, group, labels, shape, value, menu, icons, kind, detail, dividers, bold }) {
  const example = id => contract.examples.find(e => e.id === id).props;
  if (contract.id === "link") return { ...example(kind), tone };
  if (contract.id === "text-trigger") return {
    label: "File details", controls: "doc-file-details",
    ...(icon === "show" && { icon: "file-text" }), ...(detail === "show" && { detail: "12 KB" }),
    ...(state === "disabled" && { disabled: true }),
  };
  if (contract.id === "toolbar") {
    const sample = example("format");
    const items = sample.items.filter(item => group === "compact" ? item.kind === "toggle" : dividers === "show" || item.kind !== "divider");
    return { label: sample.label, items: items.map(item => ({ ...item, ...(item.label === "Bold" && { pressed: bold === "on" }) })) };
  }
  if (contract.id === "button-group") {
    const sample = example(group);
    if (labels === "default") return sample;
    const buttons = sample.buttons.map(({ label, figures }) => {
      if (figures) return { label, figures };
      return { label: group === "zoom" ? (label === "Zoom out" ? "Out" : "In") : label };
    });
    return { label: sample.label, buttons };
  }
  if (contract.id === "icon-button") {
    const sample = action === "delete" ? { label: "Delete", icon: "trash" } : example(action);
    return { ...sample, tone, shape, size };
  }
  if (contract.id === "segmented") return { ...example("range"), value };
  if (contract.id === "action-menu" || contract.id === "context-menu") {
    const sample = example(menu);
    // Picker changes update the current options. Keep the original order and an untouched sample.
    const options = icons === "hide" ? sample.options.map(({ icon, ...item }) => item) : sample.options.map(item => ({ ...item }));
    return { ...sample, id: "doc-" + menu + "-menu", options };
  }
  if (contract.id === "split-button") {
    const sample = action === "export" ? {
      label: "Export", icon: "download-simple", menuLabel: "More export options",
      options: [{ label: "Export as PDF", icon: "file-pdf" }, { label: "Export as PNG", icon: "image" }],
    } : example("save");
    return {
      id: "doc-" + action + "-menu", label: sample.label, tone,
      ...(icon === "leading" && { icon: sample.icon }),
      menuLabel: sample.menuLabel,
      options: options === "icons" ? sample.options : sample.options.map(({ label }) => ({ label })),
    };
  }
  const [label, symbol] = state === "pressed" ? (tone === "danger" ? ["Block", "prohibit"] : ["Like", "thumbs-up"])
    : tone === "danger" ? ["Delete", "trash"] : ["Save changes", "floppy-disk"];
  return {
    label, tone, size,
    ...(icon !== "none" && { icon: symbol, iconSize: icon }),
    ...(state === "disabled" && { disabled: true }),
    ...(state === "pressed" && { pressed: "true" }),
  };
}

// Break only between whole block elements. Keep the text and its icon together.
function format(markup) {
  let depth = 0;
  return markup.replace(/>\s*\n\s*</g, "><").split(/(?=<div |<button |<\/div>)/).map(line => {
    if (line.startsWith("</div>")) depth--;
    const indent = "  ".repeat(depth);
    if (line.startsWith("<div ")) depth++;
    return indent + line;
  }).join("\n");
}

// Keep the surrounding sentence, panel and alternate menu button in both HTML and Props.
function frames(contract) {
  const marker = "<!--example-->";
  if (contract.id === "text-trigger") return { default: detailsFrame(marker).split(marker) };
  if (contract.id === "link") return { inline: ['<p class="text-base">Read the ', ' to build your first grid.</p>'] };
  if (contract.id === "context-menu") return Object.fromEntries(contract.examples.map(({ id, props }) => {
    const target = "doc-" + id + "-menu";
    return [target, contextFrame(target, props.menuLabel, marker).split(marker)];
  }));
}

function frame(contract, props) {
  const key = contract.id === "link" ? props.kind ?? "inline" : props.id ?? "default";
  return contract.frames?.[key] ?? ["", ""];
}

// The published 1.11.1 helper handles arrow keys, but leaves all tools in the Tab order.
function rove(bar) {
  if (bar.querySelector('button[tabindex="0"]')) return;
  const tools = [...bar.querySelectorAll("button:not([disabled])")];
  function select(tool) {
    for (const button of tools) button.tabIndex = button === tool ? 0 : -1;
  }
  select(tools[0]);
  bar.addEventListener("focusin", e => {
    if (tools.includes(e.target)) select(e.target);
  });
}

// A bound choice is marked by the tree renderer. A bare render would leave every segment unpressed.
function drawExample(contract, props) {
  if (contract.id !== "segmented") {
    const [before, after] = frame(contract, props);
    let html = render(contract, props);
    if (contract.id === "context-menu") html = html.replace('class="w-fit p-inset', 'class="anchor-bottom w-fit p-inset');
    return before + html + after;
  }
  const component = contract.a2ui.name;
  return renderTree([{ id: "action", component, ...props }], { [component]: contract });
}

function sources(contract, props, markup) {
  const { id, ...values } = props;
  const component = contract.a2ui.name;
  const src = { utilities: markup };
  if (contract.id === "button") {
    const { label, size, tone, pressed, icon, disabled } = props;
    const color = ["accent", "danger"].includes(tone) ? ' data-tone="' + tone + '"' : "";
    src.html = size === "md" && !icon && !pressed && (color || tone === "secondary")
      ? '<button type="button"' + color + (disabled ? " disabled" : "") + '>' + label + '</button>'
      : null;
  }
  const bound = contract.id === "segmented";
  const [before, after] = frame(contract, props);
  const anchor = contract.id === "context-menu" ? `.replace('class="w-fit p-inset', 'class="anchor-bottom w-fit p-inset')` : "";
  src.props = 'import { ' + (bound ? 'renderTree' : 'render') + ' } from "@nowind-ui/components/lib/render.mjs";\n'
    + 'import contract from "@nowind-ui/components/components/' + contract.id + '.json" with { type: "json" };\n\n'
    + (bound ? "const props = " + JSON.stringify(props, null, 2) + ";\n"
      + 'const component = contract.a2ui.name;\nconst html = renderTree([{ id: "action", component, ...props }], { [component]: contract });'
      : "const html = " + (before ? JSON.stringify(before) + " + " : "")
        + "render(contract, " + JSON.stringify(props, null, 2) + ")" + anchor + (after ? " + " + JSON.stringify(after) : "") + ";");
  for (const key of Object.keys(values)) if (contract.props[key]?.a2ui === "omit") delete values[key];
  src.a2ui = JSON.stringify({ id: "action", component, ...values }, null, 2);
  return src;
}

function activate(contract, notes, refreshToolbar) {
  const root = document.getElementById("example");
  const live = root.querySelector("#live");
  const code = root.querySelector("#code code");
  const tabs = [...root.querySelectorAll("[data-way]")];
  const compact = root.querySelector("#pick-format");
  const controls = [...root.querySelectorAll("[data-prop]")];
  const report = root.querySelector("#preview-result");
  let way = "utilities";
  let src, current;
  function show() {
    compact.value = way;
    for (const tab of tabs) tab.setAttribute("aria-pressed", String(tab.dataset.way === way));
    code.textContent = src[way] ?? "No plain HTML equivalent. Choose Utility for this combination.";
    const copy = code.closest("figure").querySelector("figcaption button[aria-label]");
    if (copy) copy.disabled = src[way] === null;
    root.querySelector("#needs").textContent = way === "html" && src.html === null
      ? "Plain HTML supports a medium secondary, accent or danger button without an icon or toggle. For a primary action, use Utility to avoid submitting a form."
      : current.pressed && way === "utilities" ? "Try the toggle. The example updates aria-pressed on each click. Add a click handler to do the same in your app." : notes[way];
  }
  function draw(event) {
    if (contract.id === "icon-button") {
      const action = root.querySelector("#pick-action");
      const tone = root.querySelector("#pick-tone");
      if (event?.target === tone && tone.value === "danger") action.value = "delete";
      if (event?.target === action) {
        if (action.value === "delete") tone.value = "danger";
        else if (tone.value === "danger") tone.value = contract.props.tone.default;
      }
    }
    const state = Object.fromEntries(controls.map(el => [el.dataset.prop, el.value]));
    const props = propsFor(contract, state);
    current = props;
    const markup = format(drawExample(contract, props));
    live.innerHTML = markup;
    if (contract.id === "toolbar") {
      refreshToolbar(document);
      rove(live.querySelector("[role=toolbar]"));
      root.querySelector("#pick-dividers").disabled = state.group === "compact";
    }
    if (contract.id === "context-menu") root.querySelector("#pick-icons").disabled = state.menu === "layer";
    src = sources(contract, props, markup);
    report.hidden = true;
    report.textContent = "";
    show();
  }
  for (const control of controls) control.addEventListener("change", draw);
  compact.addEventListener("change", () => {
    way = compact.value;
    show();
  });
  for (const tab of tabs) tab.addEventListener("click", () => {
    way = tab.dataset.way;
    show();
  });
  function sync() {
    src = sources(contract, current, format(drawExample(contract, current)));
    show();
  }
  // The menu runtime fires change after updating both the pressed item and its radio siblings.
  live.addEventListener("change", e => {
    if (!e.target.matches("[data-option][aria-checked]")) return;
    for (const item of live.querySelectorAll("[data-option][aria-checked]")) {
      current.options[item.dataset.option].checked = item.getAttribute("aria-checked") === "true";
    }
    sync();
    report.hidden = false;
    report.textContent = e.target.dataset.action + (e.target.getAttribute("aria-checked") === "true" ? " on." : " off.");
  });
  live.addEventListener("click", e => {
    const action = e.target.closest("button");
    if (!action || action.matches("[popovertarget], [aria-checked]")) return;
    if (contract.id === "toolbar" && action.hasAttribute("aria-pressed")) return;
    if (contract.id === "segmented") {
      current.value = action.dataset.value;
      root.querySelector("#pick-value").value = current.value;
      for (const button of live.querySelectorAll("[data-value]")) {
        button.setAttribute("aria-pressed", String(button === action));
      }
      sync();
      return;
    }
    if (current.pressed) {
      current.pressed = current.pressed === "true" ? "false" : "true";
      action.setAttribute("aria-pressed", current.pressed);
      sync();
      return;
    }
    report.hidden = false;
    report.textContent = "Preview only. You chose “" + (action.getAttribute("aria-label") || action.textContent.trim()) + "”.";
  });
  // Listen at the same level as controls(document), after it has flipped the toggle.
  if (contract.id === "toolbar") document.addEventListener("click", e => {
    const action = e.target.closest("#live button[aria-pressed]");
    if (!action) return;
    const item = current.items.find(item => item.label === action.dataset.value);
    item.pressed = action.getAttribute("aria-pressed") === "true";
    if (item.label === "Bold") root.querySelector("#pick-bold").value = item.pressed ? "on" : "off";
    sync();
  });
  draw();
  for (const el of root.querySelectorAll("[data-picker-only]")) el.hidden = false;
}

function select({ key, title, options, initial }) {
  const items = options.map(([value, label]) =>
    `<option value="${esc(value)}"${value === initial ? " selected" : ""}>${esc(label)}</option>`).join("");
  return `<div class="flex flex-col gap-2 min-w-0"><label for="pick-${key}" class="text-sm font-semibold">${title}</label>
    <select id="pick-${key}" data-prop="${key}" class="select-base w-full min-w-0 h-8 ps-4 pe-0 rounded-sm border border-transparent hover:border-neutral-7 bg-neutral-a2 text-base">${items}</select></div>`;
}

function setup(version, menu, weights, segmented, toolbar) {
  const cdn = "https://cdn.jsdelivr.net/npm/";
  const links = [`nowind-ui@${version}/dist/nowind.min.css`, `nowind-ui@${version}/dist/nowind.fonts.css`, ...weights.map(w => `@phosphor-icons/web@2.1.2/src/${w}/style.css`)];
  const css = links.map(path => `<link rel="stylesheet" href="${cdn}${path}">`).join("\n");
  if (segmented) return css + `
<script type="module">
  for (const range of document.querySelectorAll('[role="group"][aria-label="Range"]')) {
    const choices = range.querySelectorAll("button[data-value]");
    for (const choice of choices) {
      choice.addEventListener("click", () => {
        for (const button of choices) {
          button.setAttribute("aria-pressed", String(button === choice));
        }
      });
    }
  }
</script>`;
  const focus = toolbar ? `\n  ${rove.toString().replaceAll("\n", "\n  ")}\n  for (const bar of document.querySelectorAll("[role=toolbar]")) rove(bar);` : "";
  return menu || toolbar ? css + `\n<script type="module">
  import { controls } from "${cdn}@nowind-ui/a2ui@${version}/dist/js/a2ui.bundle.js";
  controls(document);${focus}
</script>` : css;
}

const js = value => JSON.stringify(value).replaceAll("<", "\\u003c");
const fence = (language, code) => ["```" + language, code, "```"].join("\n");

const labels = { utilities: "Utility", html: "HTML", props: "Props", a2ui: "A2UI" };

export function pickerFrame({ name, menus, src, button, help, head, setupNote, markup, note, caseNote, source = markup,
  ground = "tier-product flex flex-col items-center justify-center min-h-36 p-4 rounded-sm border border-neutral-3 bg-neutral-1" }) {
  const compact = Object.keys(src).map(way => `<option value="${way}">${labels[way]}</option>`).join("");
  const tabs = Object.keys(src).map(way =>
    `<button type="button" data-way="${way}" aria-pressed="${way === "utilities"}" class="inline-flex items-center h-full px-2.5 rounded-inner border-0 state bg-transparent pressed:bg-neutral-12 fg-neutral-11 hover:fg-neutral-12 pressed:fg-neutral-1 text-base font-medium cursor-pointer"><span>${labels[way]}</span></button>`).join("");
  return `<details class="group">
    <summary class="flex items-center gap-1 w-fit text-sm font-mono fg-neutral-11 hover:fg-accent-1-11 cursor-pointer"><i aria-hidden="true" class="icon ph ph-caret-down p-0.5 transition group-open:rotate-180"></i>${help}</summary>
    <div class="pt-2 flex flex-col gap-2"><p class="text-base max-w-text">${setupNote} <a href="docs-home.html#start">Get started</a></p>
    <figure data-doc-code class="flex flex-col min-w-0 rounded-sm border border-neutral-3 bg-neutral-2 overflow-hidden">
      <figcaption class="flex items-center justify-between gap-2 ps-4 pe-1 py-1 border-b border-neutral-3"><span class="text-sm font-mono tabular-nums fg-neutral-11 truncate">head.html</span><span class="inline-flex items-center h-8 pe-3 text-sm font-mono tabular-nums uppercase tracking-widest fg-neutral-8">HTML</span></figcaption>
      <pre class="px-4 py-3 whitespace-pre-wrap wrap-anywhere text-sm font-mono"><code>${esc(head)}</code></pre>
    </figure></div>
  </details>
  <div data-picker-only hidden class="grid ${caseNote ? "grid-cols-1 max-w-form w-full" : "grid-cols-4"} gap-3">${menus.map(select).join("")}</div>${caseNote ? `
  <noscript><p class="fg-neutral-11 max-w-text">This preview shows the starting state. Enable JavaScript to switch examples and try the scripted behavior.</p></noscript>
  <p data-picker-only hidden data-case-note class="fg-neutral-11 max-w-text">${esc(caseNote)}</p>` : ""}
  <div data-example id="live" class="${ground}">${markup}</div>
  <p id="needs" class="text-sm fg-neutral-11 max-w-text wrap-anywhere">${note}</p>
  <p role="status" id="preview-result" hidden class="text-sm fg-neutral-11"></p>
  <figure data-doc-code class="flex flex-col min-w-0 rounded-sm border border-neutral-3 bg-neutral-2 overflow-hidden">
    <figcaption class="flex items-center justify-between gap-2 ps-4 pe-1 py-1 border-b border-neutral-3">
      <span class="sr-only">${esc(name)} example</span>
      <select id="pick-format" data-picker-only hidden aria-label="Code format" class="select-base sm:hidden grow w-0 min-w-0 h-8 ps-4 pe-0 rounded-sm border border-transparent hover:border-neutral-7 bg-neutral-a2 text-base">${compact}</select>
      <div data-picker-only hidden role="group" aria-label="Code format" class="hidden sm:flex min-w-0 w-fit max-w-full h-8 rounded-sm border-2 border-transparent bg-neutral-a2 overflow-x-auto scrollbar-none">${tabs}</div>
      <span class="inline-flex items-center h-8 pe-3 text-sm font-mono tabular-nums uppercase tracking-widest fg-neutral-8">HTML</span>
    </figcaption>
    <pre id="code" class="px-4 py-3 whitespace-pre-wrap wrap-anywhere text-sm font-mono"><code>${esc(source)}</code></pre>
  </figure>
  ${!button ? "" : '\n  <a class="text-sm w-fit fg-accent-1-11 hover:fg-neutral-12" href="recipes.html">Button recipes</a>'}`;
}

export function picker(contract, version) {
  if (!["button", "split-button", "button-group", "icon-button", "segmented", "action-menu", "toolbar", "text-trigger", "link", "context-menu"].includes(contract?.id)) return null;
  contract = { ...contract, frames: frames(contract) };
  const toolbar = contract.id === "toolbar";
  const button = contract.id === "button";
  const menu = ["split-button", "action-menu", "context-menu"].includes(contract.id);
  const weights = contract.id === "link" || toolbar ? ["bold"] : menu ? ["regular", "bold"] : contract.id === "segmented" ? [] : ["regular"];
  const menus = fields(contract).map(([key, title, choices, start]) => {
    const options = choices.map(v => Array.isArray(v) ? v : [v, key === "size" ? v : v[0].toUpperCase() + v.slice(1)]);
    return { key, title, options, initial: start ?? options[0][0] };
  });
  const start = Object.fromEntries(menus.map(m => [m.key, m.initial]));
  const props = propsFor(contract, start);
  const markup = format(drawExample(contract, props));
  const src = sources(contract, props, markup);
  const notes = {
    utilities: {
      "text-trigger": "When enabled, File details opens a panel. Escape closes it. Keep the button and its panel in one group and give each panel a unique ID.",
      link: "These links go to real destinations. External opens the Nowind repository in a new tab.",
      toolbar: "Tab into the row. Use the arrow keys to move and Space to toggle a format. Insert and Link only report your choice.",
      "context-menu": "Right-click the area, focus it and press Shift+F10, or use the actions button. Choose Layer to try checks and a submenu.",
      button: "Change the classes to adjust the button.",
      "split-button": "The arrow opens the menu. Give each menu a unique id and match its button’s popovertarget. Connect data-action to your own handler.",
      "button-group": "Try each action. The group has one name and each button has its own command.",
      "icon-button": "Press the icon to check its accessible name. Choosing Danger switches the action to Delete.",
      segmented: "Choose a range to update the code. In your app, set aria-pressed to true only on the selected button.",
      "action-menu": "Choose View to try checks and the Export submenu. For each copy, give the menu and its submenu unique IDs and update each matching popovertarget.",
    }[contract.id],
    html: "Nowind styles this button without utility classes.",
    props: `Install @nowind-ui/components@${version} to render these props as HTML. For the exact markup in this preview, copy Utility.` + (menu ? " Use a unique id for each menu." : ""),
    a2ui: "Use a unique id for each entry in the components list of an A2UI updateComponents message." +
      (contract.id === "text-trigger" ? " Connect the popover in the host. The controls ID belongs to HTML." :
        contract.frames ? " This describes the component alone. Copy Utility for the surrounding example." : ""),
  };
  const segmented = contract.id === "segmented";
  const head = setup(version, menu, weights, segmented, toolbar);
  const help = toolbar ? "Setup · CSS, icons and toolbar keys" : menu ? "Setup · CSS, icons and menu keys" : segmented ? "Setup · CSS and selection" : "Setup · CSS and icons";
  const setupNote = "Add this once in the document head. The font stylesheet matches the preview and is optional. " +
    (toolbar ? "The script gives each toolbar one Tab stop and adds arrow keys and toggles." : menu ? "The script adds keyboard navigation to the menu." : segmented ? "The script keeps one option selected in the Range example. Update the selector if you change its name." : button || contract.id === "button-group" ? "Skip Phosphor for text-only buttons." : "");
  const html = pickerFrame({ name: contract.name, menus, src, button, help, head, setupNote, markup, note: notes.utilities });
  const markdown = [
    "### " + help, setupNote, fence("html", head),
    ...Object.keys(src).filter(way => src[way] !== null).flatMap(way => ["### " + labels[way], notes[way], fence(({ props: "js", a2ui: "json" })[way] || "html", src[way])]),
    ...(!button ? [] : ["[Button recipes](recipes.html)"]),
  ].join("\n\n");
  const { id, root, a2ui, examples, derive } = contract;
  const data = { id, root, frames: contract.frames, props: contract.props, a2ui, derive, examples: button ? [] : examples };
  const script = [
    'import { render, renderTree } from "../../packages/components/lib/render.mjs";',
    ...(menu || toolbar ? ['import { controls } from "../../packages/a2ui/src/a2ui.js";', "controls(document);"] : []),
    ...(toolbar ? [rove, 'for (const bar of document.querySelectorAll("#disabled [role=toolbar]")) rove(bar);'] : []),
    propsFor, format, frame, drawExample, sources, activate, `activate(${js(data)}, ${js(notes)}${toolbar ? ", controls" : ""});`,
  ].join("\n");
  const combinations = menus.reduce((prev, menu) => prev.flatMap(state =>
    menu.options.map(([value]) => ({ ...state, [menu.key]: value }))), [{}]);
  const samples = combinations.map(state => drawExample(contract, propsFor(contract, state)));
  const behavior = menu || toolbar ? head.slice(head.indexOf("<script")) : "";
  return { html, markdown, script, samples, behavior };
}
