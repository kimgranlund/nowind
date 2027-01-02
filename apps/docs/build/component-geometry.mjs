// The table reads utility steps at build time. The diagram measures a rendered example independently.
import { readFileSync } from "node:fs";
import { esc, render } from "../../../packages/components/lib/render.mjs";

const step = (classes, name) => {
  const value = classes.split(" ").find(c => c.startsWith(name + "-"))?.slice(name.length + 1);
  if (!Number.isFinite(Number(value))) throw Error(`Missing ${name} length in ${classes}`);
  return Number(value);
};

// A track's border stays fixed in pixels as the spacing unit changes.
function cap(classes, edge, track) {
  if (!classes.split(" ").includes(edge + "-cap")) return step(classes, edge);
  const height = step(track || classes, "h");
  const rim = track ? step(track, "border") : 0;
  const corner = classes.match(/\brounded-e-(\w+)/)?.[1] || classes.match(/\brounded-([\w.]+)/)?.[1];
  const scale = ["sm", "xs", "inner"].includes(corner) ? 1 : step(classes, "rounded") / 4;
  return { height, rim, scale, joined: corner === "xs" };
}

function capUnits({ height, rim, scale, joined }, unit, radius, factor, margin = 1) {
  const h = height - 2 * rim / unit;
  const r = radius * scale - factor * (joined ? margin : rim / unit);
  return (h + Math.max(0, Math.min(r, h / 2)) / factor) / 3;
}

function sizesFor(contract, tokens) {
  const { root, props } = contract;
  const glyph = part => step(part.class, "size") - 2 * step(part.class, "p");
  const token = name => tokens.get(name);
  const iconBox = parseFloat(token("--icon-box")) / parseFloat(token("--spacing"));
  if (contract.id === "link") {
    const standalone = root.variants.kind.standalone;
    const size = standalone.split(" ").find(name => name.startsWith("text-") && tokens.has("--" + name));
    if (!size) throw Error("Missing standalone link type size in " + standalone);
    return {
      intro: `An inline link inherits the surrounding text size. A standalone link uses ${size} and leaves a gap before its optional arrow. Neither style sets a fixed height.`,
      rows: [
        ["Standalone text", parseFloat(token("--" + size)) / parseFloat(token("--spacing"))],
        ["Arrow gap", step(standalone, "gap")],
        ["Arrow cell", iconBox],
      ],
    };
  }
  if (contract.id === "text-trigger") {
    const caret = root.children.find(p => p.part === "caret");
    return {
      intro: "The button starts at the text or icon so it lines up with the surrounding content. The caret has extra padding inside its cell.",
      rows: [
        ["Button height", step(root.class, "h")],
        ["Side padding", step(root.class, "px")],
        ["Gap", step(root.class, "gap")],
        ["Icon cell", iconBox],
        ["Caret", iconBox - 2 * step(caret.class, "p")],
      ],
    };
  }
  if (contract.id === "toolbar") {
    const tools = root.children.find(p => p.part === "slot").children;
    const tool = tools.find(p => p.part === "tool");
    const inset = step(root.class, "border");
    return {
      intro: `The buttons fill the toolbar inside a ${inset} px rim. Each icon-only button is square. A divider adds space on both sides.`,
      rows: [
        ["Toolbar height", step(root.class, "h")],
        ["Icon cell", iconBox],
        ["Icon", iconBox - 2 * step(tool.children[0].class, "p")],
        ["Icon to label", step(tool.class, "gap")],
        ["Label end padding", cap(tool.class, "pe", root.class)],
        ["Divider margin per side", step(tools.find(p => p.part === "divider").class, "mx")],
      ],
    };
  }
  if (contract.id === "context-menu") {
    const list = root.children.find(p => p.part === "popover").children.find(p => p.part === "list");
    const action = list.children.find(p => p.part === "entry").children.find(p => p.part === "action");
    const icon = action.children.find(p => p.part === "icon");
    const shortcut = action.children.find(p => p.part === "shortcut");
    return {
      intro: "The diagram measures the first command on its own. In the menu, rows stretch to match the widest command. Icons and check marks occupy the same space.",
      rows: [
        ["Row height", step(action.class, "h")],
        ["Icon cell", step(icon.class, "size")],
        ["Icon", glyph(icon)],
        ["Shortcut start padding", step(shortcut.class, "ps")],
      ],
    };
  }
  if (contract.id === "button-group") {
    const button = root.children[0];
    const [first, last] = [...render(contract, { label: "Files", buttons: [{ label: "Open" }, { label: "Save" }] })
      .matchAll(/<button class="([^"]+)"/g)].map(match => match[1]);
    const icon = button.children.find(p => p.part === "icon");
    if (!root.class.split(" ").includes("gap-px")) throw Error("Update the button group gap in the geometry guide");
    return {
      intro: "A 1 px gap separates neighboring buttons. The tighter corners at each join give the label less padding there. An icon occupies a square at the edge.",
      rows: [
        ["Height", step(button.variants["item.iconOnly"].false, "h")],
        ["Icon button", step(button.variants["item.iconOnly"].true, "size")],
        ["Icon cell", step(icon.class, "size")],
        ["Icon", glyph(icon)],
        ["Outer padding", cap(last, "px")],
        ["Joined padding", cap(first, "px")],
      ],
    };
  }
  if (contract.id === "segmented") {
    const segment = root.children[0];
    const inset = step(root.class, "border");
    return {
      intro: `The outer track reserves ${inset} px on each side. The selected segment fills the space inside that rim. Its width follows the label.`,
      rows: [
        ["Track height", step(root.class, "h")],
        ["Side padding", cap(segment.class, "px", root.class)],
        ["Label text", 4],
      ],
    };
  }
  if (contract.id === "action-menu") {
    const trigger = root.children.find(p => p.part === "trigger");
    const icon = trigger.children[0];
    return {
      intro: "The diagram shows the menu trigger. Its whole square opens the menu. The icon sits in the center with equal padding on all sides.",
      rows: [
        ["Trigger", step(trigger.class, "size")],
        ["Icon cell", step(icon.class, "size")],
        ["Icon", glyph(icon)],
        ["Icon padding", step(icon.class, "p")],
      ],
    };
  }
  if (contract.id === "icon-button") {
    const sizes = props.size.values;
    const cells = root.children[0].variants.size;
    return {
      sizes,
      intro: "Compare the small and large buttons. The icon keeps its size and the extra space goes into the padding. A round button fits the same square.",
      rows: [
        ["Button", ...sizes.map(s => step(root.variants["size|shape=square"][s], "size"))],
        ["Icon cell", ...sizes.map(s => step(cells[s], "size"))],
        ["Icon", ...sizes.map(s => glyph({ class: cells[s] }))],
        ["Icon padding", ...sizes.map(s => step(cells[s], "p"))],
      ],
    };
  }
  if (contract.id === "split-button") {
    const main = root.children.find(p => p.part === "main");
    const key = root.children.find(p => p.part === "key");
    const icon = main.children.find(p => p.part === "icon");
    const caret = key.children.find(p => p.part === "caret");
    if (!root.class.split(" ").includes("gap-px")) throw Error("Update the split button gap in the geometry guide");
    return {
      sizes: ["md"],
      rows: [
        ["Height", step(main.class, "h")],
        ["Menu button", step(key.class, "size")],
        ["Main icon", glyph(icon)],
        ["Caret", glyph(caret)],
        ["End padding", cap(main.class, "pe")],
        ["Label text", 4],
      ],
    };
  }
  const sizes = props.size.values;
  const icon = root.children.find(p => p.part === "icon");
  const cell = size => step(icon.variants.size[size], "size");
  const radius = token("--radius-units");
  const corner = size => {
    const cls = root.variants.size[size];
    return cls.includes("rounded-sm") ? radius : radius * step(cls, "rounded") / 4;
  };
  return {
    sizes,
    rows: [
      ["Height", ...sizes.map(s => step(root.variants.size[s], "h"))],
      ["Corner", ...sizes.map(corner)],
      ["Side padding", ...sizes.map(s => cap(root.variants.size[s] + " " + root.variants["size|!icon"][s], "px"))],
      ["Icon cell", ...sizes.map(cell)],
      ...props.iconSize.values.map(k => [`Icon, ${k}`, ...sizes.map(s => cell(s) - 2 * step(icon.variants[`iconSize|size=${s}`][k], "p"))]),
      ["Label text", ...sizes.map(() => 4)],
    ],
  };
}

function control(key, label, choices, initial) {
  return `<div class="flex flex-col gap-2 min-w-0">
    <label for="geo-${key}" class="text-sm font-semibold">${label}</label>
    <select id="geo-${key}" class="select-base h-8 ps-cap pe-0 rounded-sm border border-transparent hover:border-neutral-7 bg-neutral-a2 text-base w-full">${choices.map(value => `<option value="${esc(value)}"${value === initial ? " selected" : ""}>${esc(value.length === 2 ? value : value[0].toUpperCase() + value.slice(1))}</option>`).join("")}</select>
  </div>`;
}

export function geometry(contract) {
  if (!["button", "split-button", "button-group", "icon-button", "segmented", "action-menu",
    "link", "toolbar", "text-trigger", "context-menu"].includes(contract?.id)) return null;
  const split = contract.id === "split-button";
  const registry = JSON.parse(readFileSync(new URL("../../../packages/core/generated/tokens.registry.json", import.meta.url)));
  const tokens = new Map(registry.tokens.map(t => [t.token, t.value]));
  const { sizes = ["md"], rows, intro: detail } = sizesFor(contract, tokens);
  const radius = tokens.get("--radius-units");
  const factor = tokens.get("--corner-factor");
  const unitsAt = (value, unit) => typeof value === "number" ? value : capUnits(value, unit, radius, factor);
  const round = value => Number(value.toFixed(2));
  const single = sizes.length === 1;
  const icons = detail ? [] : split ? ["leading", "none"] : ["none", ...contract.props.iconSize.values];
  const samples = {};
  for (const size of sizes) {
    for (const icon of icons) {
      const props = split
        ? { ...contract.examples.find(e => e.id === "save").props, id: "geo-alternatives", options: [] }
        : { label: "Save", icon: "floppy-disk", tone: "ghost", size, iconSize: icon, inheritSize: true };
      if (icon === "none") { delete props.icon; delete props.iconSize; }
      samples[size + "-" + icon] = render(contract, props);
    }
  }
  const intro = detail || (split
    ? "The menu button is as wide as it is tall. Its caret has more padding than the main icon, so it looks smaller. The gap between buttons stays at 1 px as the text grows."
    : "As the button grows, the icon cell grows with it. Choose a larger icon to fill more of the same cell. With no icon, the label gets equal padding at both ends.");
  const explanation = "One spacing unit is a quarter of the text size. At 16 px, that’s 4 px per unit." +
    (rows.some(row => row.some(value => typeof value === "object"))
      ? " Text padding is one third of the height plus one third of the effective radius. To get that radius, cap the corner radius at half the height and divide by the corner factor (" + factor + " for the default curve, 1 for round corners)."
      : "");
  const columns = single ? ["Units", "Pixels"] : sizes;
  const td = "py-2 border-t border-neutral-5 tabular-nums";
  const cell = (value, corner) => {
    const units = unitsAt(value, 4);
    const data = typeof value === "object" ? ` data-cap="${esc(JSON.stringify(value))}"` : corner ? ` data-corner="${radius}"` : "";
    return `<td class="${td}">${single ? "" : `<span class="block md:inline">${round(units)}</span> `}<span data-u="${units}"${data} class="fg-neutral-11 whitespace-nowrap">${round(units * 4)}px</span></td>`;
  };
  const row = ([title, ...values]) => `<tr>
    <th scope="row" class="ps-0 pe-2 text-sm text-start font-medium ${td}">${esc(title)}</th>
    ${single ? `<td class="${td}">${round(unitsAt(values[0], 4))}</td>` : ""}${values.map(u => cell(u, title === "Corner")).join("")}</tr>`;
  const html = `<p class="text-base max-w-text">${intro}</p>
  <div hidden data-diagram="${contract.id}" data-geometry="${esc(JSON.stringify(samples))}" class="flex flex-col gap-4">
    <div class="grid grid-cols-2 md:grid-cols-3 gap-3 items-start">
      ${detail ? `<div class="min-w-0 col-span-2 text-sm fg-neutral-11"><a href="#example" class="fg-accent-1-11">Change the example</a> to update this drawing.</div>` : `${split ? control("action", "Action", ["save", "export"], "save") : control("size", "Size", sizes, contract.props.size.default)}
      ${control("icon", split ? "Main icon" : "Icon", icons, icons[0])}`}
      <div class="col-span-2 md:col-span-1 min-w-0 flex flex-col gap-2">
        <div class="flex justify-between"><label for="geo-text" class="text-sm font-semibold">Diagram text size</label><output id="geo-out" for="geo-text" class="text-sm fg-neutral-11 tabular-nums">16 px</output></div>
        <input id="geo-text" type="range" min="12" max="24" value="16" class="w-full">
      </div>
    </div>
    <div id="schematic" role="img" aria-label="Dimensions in pixels" class="relative rounded-md border border-neutral-3 bg-neutral-1 overflow-hidden"></div>
    ${contract.id === "button-group" || contract.id === "segmented" ? '<p class="text-sm fg-neutral-11">Top numbers show text or icon size in pixels. Shaded areas show padding. Label widths appear below.</p><dl data-labels class="flex flex-wrap gap-4 text-sm tabular-nums"></dl>' : ""}
  </div>
  <p class="text-sm fg-neutral-11 max-w-text">${explanation}</p>
  <table class="w-full text-sm">
    <thead><tr><th scope="col" class="ps-0 pe-2 py-2 font-medium text-start fg-neutral-11">${single ? "At" : "Units at"} <span data-f>16</span> px</th>${columns.map(s => `<th scope="col" class="py-2 font-medium text-start fg-neutral-11">${esc(s)}</th>`).join("")}</tr></thead>
    <tbody>${rows.map(row).join("\n")}</tbody>
  </table>`;
  const mdColumns = single ? ["Units at 16 px", "16 px text", "18 px text"] : sizes.map(s => s + " at 16 px text");
  const mdRows = rows.map(([title, ...values]) => {
    const units = values.map(value => unitsAt(value, 4));
    const entries = single
      ? [round(units[0]), round(units[0] * 4) + " px", round(unitsAt(values[0], 4.5) * 4.5) + " px"]
      : units.map(u => `${round(u)} ${u === 1 ? "unit" : "units"} (${round(u * 4)} px)`);
    return `| ${title} | ${entries.join(" | ")} |`;
  });
  const markdown = [intro, "", explanation, "", `| Part | ${mdColumns.join(" | ")} |`, `|${" --- |".repeat(mdColumns.length + 1)}`, ...mdRows].join("\n");
  return { html, markdown };
}

// Run only on pages that supply a diagram. The example and the diagram share size and icon choices.
// Text size belongs to the drawing alone so readers can compare it with the page at its current size.
function mountGeometry(capUnits) {
  const panel = document.querySelector("[data-geometry]");
  if (!panel) return;
  const samples = JSON.parse(panel.dataset.geometry);
  const box = document.getElementById("schematic");
  const text = document.getElementById("geo-text");
  const size = document.getElementById("geo-size");
  const icon = document.getElementById("geo-icon");
  const action = document.getElementById("geo-action");
  const split = !!action;
  const live = document.getElementById("live");
  const kind = panel.dataset.diagram;
  const segmented = kind === "segmented";
  const grouped = kind === "button-group";
  const squared = kind === "icon-button" || kind === "action-menu";
  const toolbar = kind === "toolbar";
  const link = kind === "link";
  const trigger = kind === "text-trigger";
  const menu = kind === "context-menu";
  const track = segmented || toolbar;
  const sourceSelector = link ? "a" : toolbar ? "[role=toolbar]" : menu ? "[role=menu] button"
    : squared || trigger ? "button" : "[role=group]";
  const n = x => Number(x.toFixed(2));
  const bounds = el => el.getBoundingClientRect();
  const length = (el, name) => parseFloat(getComputedStyle(el)[name]);
  const scope = document.createElement("div");
  scope.className = "scope absolute";
  scope.inert = true;
  scope.style.cssText = "inset-inline-start:0;top:0;transform-origin:0 0;width:max-content";
  box.append(scope);

  function draw() {
    const width = box.clientWidth;
    if (!width) return;
    const base = Number(text.value);
    scope.style.transform = "none";
    scope.style.fontSize = base + "px";
    scope.style.setProperty("--text-base", base + "px");
    if (menu) scope.style.setProperty("--text-sm", base * 0.875 + "px");
    if (icon) {
      scope.innerHTML = samples[(size?.value || "md") + "-" + icon.value];
    } else {
      const source = live?.querySelector(sourceSelector);
      if (!source) return;
      const copy = source.cloneNode(true);
      for (const part of [copy, ...copy.querySelectorAll("*")]) {
        part.removeAttribute("id");
        part.removeAttribute("popovertarget");
        part.removeAttribute("data-action");
        part.removeAttribute("tabindex");
      }
      scope.replaceChildren(copy);
    }
    const group = scope.firstElementChild;
    const [main, key] = scope.querySelectorAll("button, a");
    const label = main.querySelector("span") || (link ? main : null);
    const mark = main.querySelector("i");
    const caret = key?.querySelector("i");
    if (kind === "button") {
      const preview = document.querySelector("#live button");
      if (preview) {
        label.textContent = preview.textContent.trim();
        const glyph = preview.querySelector("i");
        if (mark && glyph) {
          const symbol = [...glyph.classList].find(name => name.startsWith("ph-"));
          if (symbol) mark.classList.replace("ph-floppy-disk", symbol);
        }
      }
    }
    if (split) {
      group.querySelector("[popover]").remove();
      key.removeAttribute("popovertarget");
      if (action.value === "export") {
        label.textContent = "Export";
        mark?.classList.replace("ph-floppy-disk", "ph-download-simple");
      }
    }
    for (const button of scope.querySelectorAll("button")) {
      if (track) continue;
      button.classList.replace("border-transparent", "border-neutral-8");
      button.classList.remove("bg-neutral-12", "fg-neutral-1");
      button.classList.add("bg-transparent", "whitespace-nowrap");
    }

    const h = bounds(group).height;
    const w = bounds(group).width;
    const radius = Math.min(length(main, "borderStartStartRadius"), h / 2);
    const end = length(main, "paddingInlineEnd");
    const rtl = getComputedStyle(main).direction === "rtl";
    const gap = split || grouped ? length(group, "columnGap") : 0;
    const glyph = el => bounds(el).width - 2 * length(el, "paddingInlineStart");
    const shade = "var(--accent-2-5)";
    for (const face of scope.querySelectorAll("button")) {
      if (!face.querySelector("span") || segmented) continue;
      const head = length(face, "paddingInlineStart");
      const tail = length(face, "paddingInlineEnd");
      face.style.backgroundImage = "linear-gradient(to " + (rtl ? "left" : "right") + ", " +
        shade + " " + head + "px, transparent " + head + "px, transparent calc(100% - " + tail + "px), " + shade + " 0)";
      face.style.backgroundClip = "padding-box";
    }
    const description = [`width ${n(w)}`, `height ${n(h)}`];
    if (!link && !toolbar) description.push(`corner ${n(radius)}`, `end padding ${n(end)}`);
    const symbolName = el => el.matches(".ph-caret-down") ? "caret" : el.hasAttribute("data-check") ? "check" : "icon";
    for (const symbol of main.querySelectorAll("i")) {
      const title = symbolName(symbol);
      description.push(`${title} cell ${n(bounds(symbol).width)}`, `${title} ${n(glyph(symbol))}`);
    }
    if (split) description.push(`caret ${n(glyph(caret))}`, `menu button ${n(bounds(key).width)}`, `gap ${gap}`);
    if (track) description.push(`inset ${length(group, "borderInlineStartWidth")}`, `inner button height ${n(bounds(main).height)}`);
    if (grouped) {
      description.push(`gap ${gap}`);
      const textButton = group.querySelector("span")?.closest("button");
      if (textButton) description.push(`text padding ${n(length(textButton, "paddingInlineEnd"))}`);
    }
    if (squared) description.push(`icon padding ${length(mark, "paddingInlineStart")}`);
    if ((trigger || link) && main.children.length > 1) description.push(`gap ${length(main, "columnGap")}`);
    const name = split ? label.textContent + " options" : trigger ? [...main.querySelectorAll("span")].map(el => el.textContent).join(" ")
      : group.getAttribute("aria-label") || label?.textContent || "Button";
    box.setAttribute("aria-label", `${name} at ${base} px. Measurements in pixels, ${description.join(", ")}.`);

    const labels = panel.querySelector("[data-labels]");
    if (labels) {
      labels.replaceChildren(...[...group.querySelectorAll("button span")].map(span => {
        const pair = document.createElement("div");
        pair.className = "flex gap-1";
        const title = document.createElement("dt");
        title.textContent = span.textContent;
        const width = document.createElement("dd");
        width.textContent = n(bounds(span).width) + " px";
        pair.append(title, width);
        return pair;
      }));
    }
    const table = panel.parentElement.querySelector("table");
    document.getElementById("geo-out").textContent = base + " px";
    table.querySelector("[data-f]").textContent = base;
    const token = name => parseFloat(getComputedStyle(main).getPropertyValue(name));
    const radiusUnits = token("--radius-units");
    for (const value of table.querySelectorAll("[data-u]")) {
      let units = Number(value.dataset.u);
      if (value.hasAttribute("data-cap")) {
        units = capUnits(JSON.parse(value.dataset.cap), base / 4, radiusUnits, token("--corner-factor"), token("--margin-units"));
        (value.previousElementSibling || value.parentElement.previousElementSibling).textContent = n(units);
      } else if (value.hasAttribute("data-corner")) {
        // Browsers without corner-shape use the smaller radius fallback.
        units *= radiusUnits / Number(value.dataset.corner);
        value.previousElementSibling.textContent = n(units);
      }
      value.textContent = n(units * base / 4) + "px";
    }

    // Draw in CSS pixels. Only the inert specimen is enlarged. Labels stay legible at phone widths.
    const compact = width < 520;
    const heightSpace = compact ? Math.max(26, String(n(h)).length * 7 + 4) : 74;
    const margin = heightSpace + (compact ? 16 : 12);
    const zoom = Math.min(Math.max(1, width - margin - 12) / w, (compact ? 110 : 188) / h);
    const top = 56;
    const bottom = top + zoom * h;
    const start = (width - zoom * w - margin + 12) / 2;
    box.style.height = Math.ceil(bottom + (split || grouped || track ? 112 : 96)) + "px";
    const origin = bounds(box).left + box.clientLeft;
    const shift = start - (bounds(group).left - origin);
    const rise = top - (bounds(group).top - bounds(scope).top) * zoom;
    scope.style.transform = `translate(${shift}px, ${rise}px) scale(${zoom})`;
    const rect = el => {
      const r = bounds(el);
      return { x: r.left - origin, end: r.right - origin, width: r.width, mid: r.left - origin + r.width / 2 };
    };
    const B = rect(group), M = rect(main), L = label && rect(label);
    const bw = length(main, "borderInlineEndWidth") * zoom;
    const fs = compact ? 11 : 12;
    const lines = [], words = [], dashed = [], fill = [];
    const line = (x, y, x2, y2) => lines.push(`<path d="M${x} ${y}L${x2} ${y2}"/>`);
    function say(x, y, word, fallback, space) {
      const fits = s => s.length * fs * 0.62 + 4 <= space;
      const str = fits(word) ? word : fits(fallback) ? fallback : "";
      if (str) words.push(`<text x="${x}" y="${y}">${str}</text>`);
    }
    function measure(x1, x2, y, name, value, above = false, space = x2 - x1) {
      line(x1, y, x2, y);
      for (const x of [x1, x2]) line(x, y - 4, x, y + 4);
      say((x1 + x2) / 2, y + (above ? -12 : 19), name + " " + n(value), String(n(value)), space);
    }
    const band = (x, y, width, height) => `<rect x="${x}" y="${y}" width="${width}" height="${height}"/>`;
    const part = (el, title, withCell = true) => {
      const cell = rect(el);
      const pad = length(el, "paddingInlineStart") * zoom;
      const px = cell.width - 2 * pad;
      const y = bounds(el).top - bounds(box).top - box.clientTop;
      dashed.push(band(cell.x, y, cell.width, cell.width), band(cell.x + pad, y + pad, px, px));
      measure(cell.x + pad, cell.end - pad, 36, title, px / zoom, true, cell.width);
      if (withCell) measure(cell.x, cell.end, bottom + 17, split && el === caret ? "menu" : "cell", cell.width / zoom);
    };
    const padding = (x, x2) => measure(x, x2, bottom + 17, "pad", (x2 - x) / zoom);
    function labelMarks(el, title = "label") {
      const span = rect(el);
      const r = bounds(el);
      const pad = length(el, "paddingInlineStart") * zoom;
      const x = span.x + (rtl ? 0 : pad);
      const end = span.end - (rtl ? pad : 0);
      dashed.push(band(x, r.top - bounds(box).top - box.clientTop, end - x, r.height));
      measure(x, end, bottom + 17, title, (end - x) / zoom);
      measure(x, end, 36, "text", length(el, "fontSize"), true);
    }
    if (squared) {
      part(mark, "icon", false);
      const pad = length(mark, "paddingInlineStart") * zoom;
      padding(B.x, B.x + pad);
      padding(B.end - pad, B.end);
      measure(B.x + pad, B.end - pad, bottom + 17, "icon", (B.width - 2 * pad) / zoom);
    } else if (grouped || track) {
      const inset = length(group, "borderInlineStartWidth") * zoom;
      if (track) {
        dashed.push(band(B.x + inset, top + inset, B.width - 2 * inset, h * zoom - 2 * inset));
        say(B.mid, bottom + 54, "inset " + n(inset / zoom), "", B.width);
      }
      for (const button of group.querySelectorAll("button")) {
        const face = rect(button);
        const span = button.querySelector("span");
        const symbol = button.querySelector("i");
        if (symbol) part(symbol, "icon");
        if (span) {
          const label = rect(span);
          const border = length(button, "borderInlineStartWidth") * zoom;
          if (!symbol || rtl) padding(face.x + border, label.x);
          if (!symbol || !rtl) padding(label.end, face.end - border);
          labelMarks(span);
        }
      }
    } else if (link || trigger || menu) {
      if (label === main) labelMarks(main);
      for (const el of main.children) {
        if (el.matches("i")) part(el, symbolName(el));
        else if (el.matches("span")) labelMarks(el, el === label ? "label" : menu ? "shortcut" : "detail");
      }
      if (menu) {
        const head = length(main, "paddingInlineStart");
        const left = (rtl ? end : head) * zoom;
        const right = (rtl ? head : end) * zoom;
        if (left) padding(M.x + bw, M.x + bw + left);
        if (right) padding(M.end - bw - right, M.end - bw);
      }
    } else {
      if (mark) part(mark, "icon");
      if (split) part(caret, "caret");
      if (!mark || rtl) padding(M.x + bw, L.x);
      if (!mark || !rtl) padding(L.end, M.end - bw);
      labelMarks(label);
    }
    if (split || grouped) {
      const seam = rtl ? M.x - gap * zoom : M.end;
      fill.push(band(seam, top, gap * zoom, h * zoom));
      const center = seam + gap * zoom / 2;
      line(center, top, center, bottom + 49);
      line(center, bottom + 49, center + (rtl ? 7 : -7), bottom + 49);
      say(center + (rtl ? 30 : -30), bottom + 53, "gap " + n(gap), String(n(gap)), 46);
    }
    const y = bottom + (split || grouped || track ? 76 : 62);
    measure(B.x, B.end, y, "width", w);
    const x = B.end + (compact ? 11 : 13);
    line(x, top, x, bottom);
    for (const pos of [top, bottom]) line(x - 4, pos, x + 4, pos);
    say(x + heightSpace / 2 + (compact ? 4 : 2), (top + bottom) / 2 + 4, "height " + n(h), String(n(h)), heightSpace);
    const svg = (classes, content) => `<svg aria-hidden="true" dir="ltr" class="absolute inset-0 w-full h-full ${classes}" font-size="${fs}">${content}</svg>`;
    box.querySelectorAll(":scope > svg").forEach(el => el.remove());
    scope.insertAdjacentHTML("beforebegin", svg("fg-accent-2-5", `<g fill="currentColor">${fill.join("")}</g>`));
    scope.insertAdjacentHTML("afterend", svg("fg-accent-2-11", `<g stroke="currentColor" fill="none">${lines.join("")}<g stroke-dasharray="3 3">${dashed.join("")}</g></g>`)
      + svg("font-mono fg-neutral-11", `<g text-anchor="middle" fill="currentColor">${words.join("")}</g>`));
  }

  panel.hidden = false;
  for (const control of [size, icon, action].filter(Boolean)) {
    const picker = document.getElementById(control.id.replace("geo-", "pick-"));
    control.addEventListener("change", () => {
      if (picker && picker.value !== control.value) {
        picker.value = control.value;
        picker.dispatchEvent(new Event("change", { bubbles: true }));
      } else draw();
    });
    picker?.addEventListener("change", () => { control.value = picker.value; draw(); });
  }
  if (live) new MutationObserver(draw).observe(live, { childList: true, subtree: true, attributeFilter: ["aria-pressed", "aria-checked", "class"] });
  text.addEventListener("input", draw);
  let lastWidth;
  new ResizeObserver(() => {
    if (lastWidth !== box.clientWidth) { lastWidth = box.clientWidth; requestAnimationFrame(draw); }
  }).observe(box);
  document.fonts.ready.then(draw);
  draw();
}

export const geometryScript = `(${mountGeometry.toString()})(${capUnits.toString()});`;
