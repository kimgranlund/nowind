// Run after npm run build. The CI gates job supplies Chrome.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { browser } from "./chrome.mjs";
import { render, renderTree } from "../../packages/components/lib/render.mjs";

const read = (path) => readFileSync(path, "utf8");
const json = (path) => JSON.parse(read(path));
const fixture = json("tooling/checks/linked-spacing-cases.json");
const core = "packages/core/dist";
const catalog = json("packages/catalogs/dist/nowind.catalog.runtime.json");
const contracts = Object.fromEntries(Object.values(catalog.contracts).map(c => [c.id, c]));
const component = (id, props) => render(contracts[id], props || json(`packages/components/components/${id}.json`).examples[0].props);

function page() {
  const pattern = json("packages/patterns/patterns/invite-form.json");
  const text = (props, i) => component("text-field", { id: "field" + i, label: "Amount", ...props });
  const rows = [
    { icon: "plus", prefix: "USD", suffix: "kg", endIcon: "minus" },
    { prefix: "USD", endIcon: "minus" },
    { icon: "plus", suffix: "kg" },
    { icon: "plus", children: ['<button type="button" popovertarget="tags">Tag</button>'], suffix: "kg" },
  ];
  const svg = '<svg width="20" height="20" aria-hidden="true"></svg>';
  const action = (cls) => `<button type="button" class="${cls}">${svg}<span>Add</span></button>`;
  const controls = [
    action(""), action("btn"), component("button", { label: "Add", icon: "plus" }),
    component("button", { label: "Add", endIcon: "plus" }),
    component("button", { label: "Add", icon: "plus", endIcon: "plus" }),
    component("button", { label: "Add" }),
  ];
  const layouts = [undefined, "auto", "none", "3xs", "2xs", "xs", "sm", "md", "lg"].map((gap, i) =>
    component("row", { gap, children: [controls[2], controls[5]] }) +
    component("column", { gap, children: [text({}, "a" + i), text({}, "b" + i)] })).join("");
  return `<!doctype html><style>${read(core + "/nowind.all.min.css")}</style>
  <main><div id="legacy" class="scope" style="font-size:16px">${action("")}</div>
  <div id="profile" class="scope" data-spacing="linked">
    <div id="buttons">${controls.join("")}</div>
    <div id="mixed" style="--control-thirds:1">
      <button aria-label="Add teammate">${svg}Add teammate</button>
      <button><svg hidden></svg><span>Add</span><svg class="hidden"></svg></button>
      <button style="--button-radius:16px"><span>Add</span></button>
      <input aria-label="Amount" style="--field-radius:9999px">
    </div>
    <div id="squares"><button aria-label="Add">${svg}</button><button class="icon-btn" aria-label="Add">${svg}</button>${component("icon-button", { label: "Add", icon: "plus" })}</div>
    <div id="fields"><input aria-label="Amount"><div class="field"><input class="p-0 border-0" aria-label="Amount"></div>${text({}, 4)}</div>
    <div id="native"><select aria-label="Unit"><option>kg</option></select><textarea aria-label="Note"></textarea></div>
    <div id="multiline"><textarea aria-label="Note" rows="4"></textarea><textarea aria-label="Note" rows="4" class="textarea"></textarea>${component("textarea", { id: "note-box", label: "Note", rows: 4 })}</div>
    <div id="links">${["btn btn-sm", "btn", "btn btn-lg"].map(c => `<a href="#links" class="${c}"><span>More</span></a><button class="${c}"><span>More</span></button>`).join("")}</div>
    <div id="parts">${rows.map(text).join("")}</div>
    <div id="tags" popover>Tags</div>
    <div id="more">${["number-field", "password-field", "combobox", "select", "tag-input", "button-group", "split-button"].map(id => component(id)).join("")}</div>
    <div id="invite">${renderTree(pattern.tree, contracts, { data: pattern.data })}</div>
    <div id="runtime"></div>
    <template id="extra">
      <div id="layouts">${layouts}</div>
      <div id="narrow" style="width:130px">${text({ prefix: "Verrechnungskonto", suffix: "Einzeltransaktionsbetrag", value: "123456789" }, 5)}</div>
      <div id="conditional" style="--control-thirds:1">${text({ endIcon: "minus" }, 6)}</div>
      <form id="plain">
        <input type="hidden" name="session">
        <label for="amount">Amount</label><input type="hidden"><input hidden><input id="amount">
        <label for="option">Option</label><select id="option"><option>One</option></select>
        <div><label for="wrapped">Wrapped</label><input id="wrapped"></div>
        <label for="note">Note</label><input class="hidden"><textarea id="note"></textarea><input type="hidden">
      </form>
      <form id="groups">
        <div><label for="first">First</label><input id="first"></div>
        <div><label for="second">Second</label><input id="second"></div>
      </form>
    </template>
    <div role="toolbar" aria-label="Edit" style="--control-height-steps:10;--control-part-gap-units:3">${action("")}${action("")}</div>
    <button class="h-8 px-4 gap-2">Literal</button>
  </div></main>`;
}

// This function runs in the browser against the packaged CSS and rendered HTML.
function measure(cases) {
  const one = s => document.querySelector(s), all = s => [...document.querySelectorAll(s)];
  const root = one("#profile"), style = el => getComputedStyle(el), r = el => el.getBoundingClientRect();
  const probe = document.createElement("div");
  root.append(probe);
  const length = token => {
    probe.style.width = token.endsWith("line") ? `calc(var(--${token}) * 1em)` : `var(--${token})`;
    return r(probe).width;
  };
  const errors = [];
  let name = "", count = 0;
  const check = (label, value, want, tolerance = 0.02) => {
    count++;
    if (!Number.isFinite(value) || Math.abs(value - want) > tolerance) errors.push(`${name} ${label}: ${value}, expected ${want}`);
  };
  const gap = (a, b) => style(a).direction === "rtl" ? r(a).left - r(b).right : r(b).left - r(a).right;
  const tokens = {
    textStep: "step", controlHeight: "control-height", controlUnit: "control-unit", layoutUnit: "layout-unit",
    labelLine: "label-line", bodyLine: "body-line", iconSmall: "icon-small", iconMedium: "icon-medium", iconLarge: "icon-large",
    mediumIconOuterInset: "medium-icon-outer-inset", mediumIconClearance: "medium-icon-clearance", controlRadius: "control-radius",
    textEnd: "control-side-padding", iconEnd: "control-icon-padding", partGap: "control-part-gap", controlGap: "control-gap",
    fieldLabelGap: "field-label-gap", fieldGroupGap: "field-group-gap", cardInset: "card-content-inset", pageInset: "page-content-inset",
  };
  for (const { id, inputs: i, expectedPx: expected } of cases) {
    name = id;
    root.style.cssText = `font-size:${i.bodyPx}px;--control-height-steps:${i.heightSteps};--layout-factor:${i.layoutFactor};--border-width:${i.borderPx}px;--control-radius-units:${{ linked: 1.5, square: 0, pill: 4 }[i.corner]};--control-thirds:${+(i.textPadding === "thirds")};--control-part-gap-units:${i.partGapUnits}`;
    for (const [key, token] of Object.entries(tokens)) check(key, length(token), expected[key]);
    for (const dir of ["ltr", "rtl"]) {
      root.dir = dir;
      name = id + " " + dir;
      for (const [index, el] of all("#buttons > *, #fields > input, #fields > .field, #fields [data-nw-control]").entries()) {
        const s = style(el), parts = [...el.children];
        check(index + " height", r(el).height, expected.controlHeight);
        check(index + " radius", parseFloat(s.borderTopLeftRadius), expected.controlRadius);
        check(index + " line", parseFloat(s.lineHeight), expected.labelLine);
        check(index + " start", parseFloat(s.paddingInlineStart), parts[0]?.matches("svg,.icon") ? expected.iconEnd : expected.textEnd);
        check(index + " end", parseFloat(s.paddingInlineEnd), parts.at(-1)?.matches("svg,.icon") ? expected.iconEnd : expected.textEnd);
        for (const [j, el] of parts.entries()) if (j) check(index + " gap", gap(parts[j - 1], el), expected.partGap);
      }
      for (const el of all("#native > *")) {
        for (const side of ["paddingInlineStart", "paddingInlineEnd"]) check(el.localName + " " + side, parseFloat(style(el)[side]), expected.textEnd);
      }
      for (const el of all("#squares > *")) {
        const glyph = el.firstElementChild;
        check("name", +!!el.getAttribute("aria-label"), 1);
        check("square", r(el).width, r(el).height);
        check("target", r(el).height, expected.controlHeight);
        check("glyph", r(glyph).width, expected.iconMedium);
        check("center", r(glyph).left - r(el).left, expected.mediumIconOuterInset);
      }
      for (const [j, box] of all("#parts [data-nw-control]").entries()) {
        const kids = [...box.children].map(el => el.matches(".contents") ? el.firstElementChild : el);
        check("part height " + j, r(box).height, expected.controlHeight);
        check("parts " + j, kids.length, [5, 3, 3, 4][j]);
        for (let k = 1; k < kids.length; k++) check("pair " + j + "/" + k, gap(kids[k-1], kids[k]), expected.partGap);
      }
      for (const el of all("[data-nw-field]")) check("label gap", parseFloat(style(el).gap), expected.fieldLabelGap);
      for (const el of all("[data-nw-joined]")) check("joined", gap(el.children[0], el.children[1]), 0);
      check("invite row keeps xs", parseFloat(style(one("#invite [data-nw-layout=row]")).gap), 3 * i.bodyPx / 4);
    }
  }
  name = "inheritance";
  root.style.cssText = "font-size:16px;--border-width:0px";
  const linked = one("#buttons button"), classic = one("#legacy button"), toolbar = one("[role=toolbar]");
  check("scoped", parseFloat(style(toolbar.firstElementChild).gap), 15);
  check("outside", parseFloat(style(linked).gap), 8);
  toolbar.removeAttribute("style");
  root.style.setProperty("--control-height-steps", "12");
  check("inherit", parseFloat(style(toolbar.firstElementChild).gap), 12);
  check("borderless", r(linked).height, 48);
  const literal = style(one(".h-8.px-4.gap-2"));
  check("h-8", parseFloat(literal.height), 32);
  check("px-4", parseFloat(literal.paddingInlineStart), 16);
  check("gap-2", parseFloat(literal.columnGap), 8);
  // Classic padding follows the theme even next to a linked region.
  one("#legacy").append(probe);
  const classicPadding = length("control-padding");
  root.append(probe);
  check("classic padding start", parseFloat(style(classic).paddingInlineStart), classicPadding);
  check("classic padding end", parseFloat(style(classic).paddingInlineEnd), classicPadding);
  check("classic part gap", parseFloat(style(classic).gap), 4);
  for (const el of all("#buttons > :first-child, #native > *, #fields > input")) {
    const token = el.matches("button") ? "--button-padding" : "--field-padding";
    el.style.setProperty(token, "11px");
    check(el.localName + " padding override", parseFloat(style(el).paddingInlineEnd), 11);
    el.style.removeProperty(token);
  }
  for (const el of all("#more [data-nw-control]:not([data-nw-control=nested], [popover] *)")) check(el.localName, r(el).height, 48);
  for (const el of all("#more [data-nw-control=nested]")) check("nested", r(el).height, 24);
  linked.style.setProperty("--control-height", "40px");
  check("local height", parseFloat(style(linked).gap), 10);
  linked.style.removeProperty("--control-height");
  root.style.removeProperty("--control-height-steps");
  for (const el of all("#buttons > *, #fields > input, #fields > .field, #fields [data-nw-control]")) {
    const token = el.matches("button") ? "--button-height" : "--field-height";
    el.style.setProperty(token, "40px");
    check(token, r(el).height, 40);
    check(token + " inset", parseFloat(style(el).paddingInlineStart), 10);
    check(token + " radius", parseFloat(style(el).borderTopLeftRadius), 7.5);
    if (!el.matches("input")) check(token + " parts", parseFloat(style(el).gap), 10);
    const peer = el === linked ? linked.nextElementSibling : linked;
    check("sibling height", r(peer).height, 32);
    check("sibling gap", parseFloat(style(peer).gap), 8);
    el.style.removeProperty(token);
  }
  root.style.cssText = "font-size:16px";
  const [named, hidden, pill, rounded] = all("#mixed > *");
  check("named button with anonymous text", +(r(named).width > 32 && named.scrollWidth <= named.clientWidth + 1), 1);
  check("hidden start", parseFloat(style(hidden).paddingInlineStart), 38 / 3);
  check("hidden end", parseFloat(style(hidden).paddingInlineEnd), 38 / 3);
  check("hidden glyph", r(hidden.firstElementChild).width, 0);
  check("local button radius", parseFloat(style(pill).paddingInlineEnd), 16);
  check("capped field radius", parseFloat(style(rounded).paddingInlineStart), 16);
  // CSS accepts both 0 and 0px as a radius. Both must keep the text inset.
  for (const dir of ["ltr", "rtl"]) {
    root.dir = dir;
    for (const el of all("#buttons > *, #fields > input, #fields > .field, #fields [data-nw-control], #native select")) {
      const radius = el.matches("button") ? "--button-radius" : "--field-radius";
      for (const thirds of [0, 1]) {
        el.style.setProperty("--control-thirds", thirds);
        for (const zero of ["0", "0px"]) {
          el.style.setProperty(radius, zero);
          const info = [dir, el.localName, radius, zero, thirds].join(" ");
          const textInset = thirds ? 32 / 3 : 8;
          check(info + " corner", parseFloat(style(el).borderTopLeftRadius), 0);
          check(info + " start", parseFloat(style(el).paddingInlineStart), el.firstElementChild?.matches(".icon,svg") ? 8 : textInset);
          check(info + " end", parseFloat(style(el).paddingInlineEnd), el.lastElementChild?.matches(".icon,svg") ? 8 : textInset);
        }
      }
      el.style.removeProperty(radius);
      el.style.removeProperty("--control-thirds");
    }
  }
  for (const dir of ["ltr", "rtl"]) {
    root.dir = dir;
    const areas = all("#multiline textarea");
    check(dir + " native, recipe and rendered textarea", areas.length, 3);
    for (const steps of [8, 10]) {
      root.style.setProperty("--control-height-steps", steps);
      for (const el of areas) {
        el.style.setProperty("field-sizing", "fixed");
        const height = r(el).height;
        check(dir + " multiline height", +(height > 40), 1);
        check(dir + " multiline start", parseFloat(style(el).paddingInlineStart), steps);
        check(dir + " multiline end", parseFloat(style(el).paddingInlineEnd), steps);
        check(dir + " multiline radius", parseFloat(style(el).borderTopLeftRadius), 0.75 * steps);
        el.style.setProperty("--field-height", "48px");
        check(dir + " local field height", parseFloat(style(el).paddingInlineStart), 12);
        el.style.setProperty("--field-padding", "13px");
        check(dir + " field override", parseFloat(style(el).paddingInlineEnd), 13);
        check(dir + " preserve rows", r(el).height, height);
        el.style.removeProperty("--field-padding");
        el.style.setProperty("--field-height", "160px");
        check(dir + " tall field minimum", r(el).height, 160);
        check(dir + " tall field inset", parseFloat(style(el).paddingInlineStart), 40);
        el.style.removeProperty("--field-height");
        check(dir + " restore multiline rows", r(el).height, height);
        el.rows = 9;
        const nineRows = r(el).height;
        el.style.setProperty("--field-height", "160px");
        check(dir + " taller rows win", r(el).height, nineRows);
        el.style.removeProperty("--field-height");
        el.style.removeProperty("field-sizing");
        el.removeAttribute("rows");
        el.style.lineHeight = "24px";
        check(dir + " no rows", r(el).height, 144);
        el.style.setProperty("--field-height", "44px");
        check(dir + " no rows small minimum", r(el).height, 144);
        el.style.setProperty("--field-height", "160px");
        check(dir + " no rows tall minimum", r(el).height, 160);
        el.style.lineHeight = "30px";
        check(dir + " no rows larger line height", r(el).height, 180);
        el.style.lineHeight = "24px";
        el.style.removeProperty("--field-height");
        check(dir + " no rows reset", r(el).height, 144);
        el.style.removeProperty("line-height");
        el.rows = 4;
      }
      for (const [i, link] of all("#links a").entries()) {
        const expected = [7, steps, 9][i];
        for (const el of [link, link.nextElementSibling]) {
          check(dir + " recipe height " + i, r(el).height, expected * 4);
          check(dir + " recipe inset " + i, parseFloat(style(el).paddingInlineEnd), expected);
          check(dir + " recipe gap " + i, parseFloat(style(el).columnGap), expected);
        }
      }
    }
    root.style.removeProperty("--control-height-steps");
  }
  const sample = one("#buttons [data-nw-control]");
  sample.style.width = "100px";
  sample.lastElementChild.textContent = "Nachrichtenbenachrichtigungen aktivieren";
  check("label wraps", +(r(sample).height > 32 && sample.scrollWidth <= sample.clientWidth + 1), 1);
  sample.style.width = "";
  sample.lastElementChild.textContent = "Add";
  for (const tier of ["product", "content", "brand"]) {
    root.className = "tier-" + tier;
    root.style.cssText = "";
    const base = parseFloat(style(root).fontSize);
    check(tier + " height", r(linked).height, base * 2);
    check(tier + " padding", parseFloat(style(linked).paddingInlineStart), base / 2);
    check(tier + " layout", length("page-content-inset"), base * 2);
  }
  root.className = "scope";
  root.style.cssText = "font-size:16px";
  root.append(one("#extra").content);
  root.style.setProperty("--layout-factor", "1.25");
  for (const layout of ["row", "column"]) {
    const auto = layout === "row" ? 10 : 20;
    const expected = [auto, auto, 0, 4, 8, 12, 16, 24, 32];
    for (const [i, el] of all(`#layouts [data-nw-layout=${layout}]`).entries()) {
      check(layout + " gap " + i, parseFloat(style(el).gap), expected[i]);
      const [a, b] = el.children;
      check(layout + " edges " + i, layout === "row" ? gap(a, b) : r(b).top - r(a).bottom, expected[i]);
    }
  }
  // A native gap adds space between grid rows. Semantic margins separate
  // groups only when a label and its field occupy different rows.
  for (const [css, pairGap, mixedGap, wrapperGap] of [
    ["", 4, 20, 20],
    ["--form-gap:12px", 4, 12, 12],
    ["--form-gap:0px", 4, 0, 0],
    ["row-gap:0", 4, 20, 0],
    ["row-gap:12px", 16, 32, 12],
    ["row-gap:32px", 36, 52, 32],
    ["--form-gap:0px;gap:12px", 16, 12, 12],
  ]) {
    const plain = one("#plain"), groups = one("#groups");
    plain.style.cssText = groups.style.cssText = css;
    check(css + " first label", r(one("#plain label")).top - r(plain).top, 0);
    let last;
    for (const label of all("#plain label, #groups label")) {
      const form = label.closest("form");
      check(css + " " + label.htmlFor, r(label.control).top - r(label).bottom, label.parentElement === plain ? pairGap : 4);
      if (last?.form === form) check(css + " before " + label.htmlFor, r(label).top - r(last).bottom, form === plain ? mixedGap : wrapperGap);
      last = label.control;
    }
  }
  const narrow = one("#narrow"), editor = one("#field5");
  for (const dir of ["ltr", "rtl"]) {
    narrow.dir = dir;
    for (const w of [130, 200, 360]) {
      narrow.style.width = w + "px";
      check("affixes fit " + w, +(narrow.scrollWidth <= w + 1), 1);
      check("editable value " + w, +(r(editor).width >= 40), 1);
    }
    editor.focus();
    editor.select();
    check("editable selection", editor.selectionEnd - editor.selectionStart, editor.value.length);
  }
  const trail = one("#conditional .icon"), input = one("#field6"), before = r(input).width;
  trail.classList.add("hidden");
  check("hidden icon", r(trail).width, 0);
  check("trailing thirds", parseFloat(style(input.parentElement).paddingInlineEnd), 38 / 3);
  check("space returned", r(input).width - before, 20 + 8 + 8 - 38 / 3);
  trail.classList.remove("hidden");
  check("visible again", r(input).width, before);
  const iconButton = one("#squares button"), glyph = iconButton.firstElementChild;
  iconButton.insertAdjacentHTML("beforeend", "<span hidden>Add</span>");
  for (const [size, width] of [["medium", 20], ["large", 24], ["small", 16]]) {
    glyph.dataset.nwGlyph = size;
    check(size + " actual glyph", r(glyph).width, width);
    check(size + " named square", r(iconButton).width, 32);
    check(size + " centered", r(glyph).left - r(iconButton).left, (32 - width) / 2);
  }
  iconButton.lastElementChild.hidden = false;
  iconButton.lastElementChild.className = "hidden";
  iconButton.prepend(iconButton.lastElementChild);
  check("hidden first sibling", r(iconButton).width, 32);
  root.style.removeProperty("--layout-factor");
  root.removeAttribute("data-spacing");
  for (const el of all("#multiline textarea")) {
    el.removeAttribute("rows");
    el.style.setProperty("--field-height", "160px");
    el.style.lineHeight = "24px";
    check("classic six-line minimum", r(el).height, 144);
    el.style.removeProperty("line-height");
    el.style.removeProperty("--field-height");
    el.rows = 4;
  }
  for (const key of ["gap", "paddingInlineStart", "paddingInlineEnd", "height"]) check("undo " + key, parseFloat(style(linked)[key]), parseFloat(style(classic)[key]));
  for (const dir of ["ltr", "rtl"]) {
    root.dir = dir;
    const trailing = all("#buttons [data-nw-control] > .icon:last-child, #parts [data-nw-control] > .icon:last-child");
    check(dir + " trailing cells", trailing.length, 4);
    for (const icon of trailing) {
      const box = icon.parentElement;
      check(dir + " end cell padding", parseFloat(style(box).paddingInlineEnd), 0);
      check(dir + " end cell edge", dir === "rtl" ? r(icon).left - r(box).left : r(box).right - r(icon).right, 0);
    }
  }
  linked.dataset.spacing = "linked";
  linked.style.setProperty("--control-height-steps", "10");
  check("opt in a single control", parseFloat(style(linked).gap), 10);
  check("scoped radius", parseFloat(style(linked).borderTopLeftRadius), 7.5);
  return { count, errors };
}


// Exercise event binding through the shipped runtime, including the transparent
// wrappers it inserts between a row and its controls.
async function interactions(catalog, runtime) {
  const { Surface } = await import(runtime);
  const root = document.querySelector("#runtime"), errors = [];
  const one = selector => root.querySelector(selector);
  const check = (ok, what) => { if (!ok) errors.push(what); };
  root.dataset.spacing = "linked";
  root.style.cssText = "--control-height-steps:10;--layout-factor:1.25";
  const surface = new Surface(root, { catalog, contracts: catalog.contracts }, { onError: list => errors.push(...list) });
  surface.apply({ createSurface: { surfaceId: "form", catalogId: "nowind" } });
  surface.apply({ updateComponents: { surfaceId: "form", components: [
    { id: "root", component: "Column", children: ["details", "password", "count", "tags", "selection", "country", "actions"] },
    { id: "details", component: "TextField", label: "Amount", icon: "plus", prefix: "USD", suffix: "kg", endIcon: "minus" },
    { id: "password", component: "PasswordField", label: "Password" },
    { id: "count", component: "NumberField", label: "Seats", unit: "seats", min: 1, max: 12, value: 4 },
    { id: "tags", component: "TagInput", label: "Topics", tags: ["design"] },
    { id: "selection", component: "Select", label: "Role", options: ["Editor", "Viewer"], value: { path: "/role" } },
    { id: "country", component: "Combobox", label: "Country", options: ["Finland", "Germany"] },
    { id: "actions", component: "Row", children: ["ok", "cancel"] },
    { id: "ok", component: "Button", label: "OK" },
    { id: "cancel", component: "Button", label: "Cancel" },
  ] } });
  if (errors.length) return errors;
  const gap = el => parseFloat(getComputedStyle(el).gap);
  check(gap(one("[data-nw-layout=column]")) === 20, "group layout");
  check(gap(one("[data-nw-layout=row]")) === 10, "row layout");
  check(gap(one("[data-nw-field]")) === 4, "fixed label gap");
  check(gap(one("[data-nw-control=field]")) === 10, "part gap");
  one("[data-reveal]").click();
  check(one("#form-password").type === "text", "show password");
  one("[data-step=up]").click();
  check(one("#form-count").value === "5", "number field");
  one("select").selectedIndex = 1;
  one("select").dispatchEvent(new Event("change", { bubbles: true }));
  check(surface.data.role === "Viewer", "selection");
  one("[data-remove]").click();
  check(!one("[data-remove]"), "remove tag");
  const input = one("#form-country");
  input.focus();
  check(input === document.activeElement && input.list.id === "form-country-list", "combobox focus and list");
  check(one("label").control === one("#form-details"), "external label");
  return errors;
}

// Resolve percentages against the control's content box and query units
// against its ancestor. Each wrong value previously fooled the audit.
function contextualGaps() {
  const errors = [];
  // Only exercise this fixture during repeated measurements. The full
  // profile was checked above and is restored before interaction checks.
  const profile = document.querySelector("#profile");
  profile.removeAttribute("data-spacing");
  const region = document.createElement("section");

  region.id = "gap-context";
  region.dataset.spacing = "linked";
  region.style.cssText = "container-type:size;width:400px;height:300px";
  region.innerHTML = `<div><a class="btn" href="#gap-context"><span>A</span><span>B</span></a></div>
    <div data-nw-layout="column" data-nw-gap="auto"><div data-nw-field>A</div><div data-nw-field>B</div></div>`;
  document.querySelector("main").append(region);
  const link = region.querySelector("a"), stack = region.lastElementChild;
  link.style.cssText = "font-size:20px;width:224px;padding-inline:10px;border:2px solid;box-sizing:border-box;justify-content:start";
  stack.style.cssText = "display:flex;flex-direction:column;box-sizing:content-box;height:120px;padding-block:8px";
  const findings = () => window.nowindRunGeometryAudit().filter(x => x.rule === "linked-spacing" && x.where.startsWith("#gap-context "));
  for (const dir of ["ltr", "rtl"]) {
    region.dir = dir;
    for (const [el, token, expected, forced] of [
      [link, "10%", 20, 10],
      [link, "calc(10% + .5em)", 30, 0],
      [link, "5cqi", 20, 40],
      [link, "clamp(4px, 5% + 2.5cqi, 24px)", 20, 4],
      [stack, "calc(10% + 2cqb)", 18, 0],
    ]) {
      const column = el === stack;
      const key = column ? "row-gap" : "column-gap";
      el.style.setProperty(column ? "--field-group-gap" : "--button-gap", token);
      const [a, b] = [...el.children].map(child => child.getBoundingClientRect());
      const actual = column ? b.top - a.bottom : dir === "rtl" ? a.left - b.right : b.left - a.right;
      if (Math.abs(actual - expected) > 0.1 || findings().length) errors.push([dir, token, actual, findings()]);
      el.style.setProperty(key, forced + "px");
      if (!findings().some(x => x.detail.includes("want " + expected.toFixed(2) + "px"))) errors.push([dir, token, "missed drift", findings()]);
      el.style.removeProperty(key);
      if (findings().length) errors.push([dir, token, "reset"]);
    }
    link.style.writingMode = "vertical-rl";
    link.style.inlineSize = "224px";
    link.style.setProperty("--button-gap", "10%");
    if (findings().length) errors.push([dir, "vertical inline gap", findings()]);
    link.style.removeProperty("writing-mode");
    link.style.removeProperty("inline-size");
  }
  // A cyclic percentage contributes zero to an auto-sized flex column.
  // A forced 10px gap makes the column 100px high, masking its own error
  // if the audit uses that resulting height as the percentage basis.
  for (const field of stack.children) field.style.cssText = "block-size:45px;flex:none";
  stack.style.cssText = "display:flex;flex-direction:column;block-size:auto";
  const container = link.parentElement;
  container.style.cssText = "container-type:inline-size;inline-size:400px;box-sizing:border-box";
  const css = document.createElement("style");
  css.textContent = "#gap-context > div:first-child:has(> :nth-child(2)) {padding-inline:30px}";
  document.head.append(css);
  const observer = new MutationObserver(() => {});
  observer.observe(document.body, { childList: true, attributes: true, subtree: true });
  const audit = () => {
    observer.takeRecords();
    const result = findings();
    if (observer.takeRecords().length) errors.push("audit mutated the measured region");
    return result;
  };
  for (const dir of ["ltr", "rtl"]) {
    region.dir = dir;
    link.style.setProperty("--button-gap", "5cqi");
    for (const [size, value, expected, wrong] of [
      ["auto", "10%", 0, 10],
      ["auto", "calc(10% + 9px)", 9, 20],
      ["100px", "10%", 10, 0],
    ]) {
      stack.style.blockSize = size;
      stack.style.setProperty("--field-group-gap", value);
      const read = () => stack.lastElementChild.getBoundingClientRect().top - stack.firstElementChild.getBoundingClientRect().bottom;
      if (Math.abs(read() - expected) > 0.1 || audit().length) errors.push([dir, size, value, read(), findings()]);
      stack.style.setProperty("row-gap", wrong + "px", "important");
      if (!audit().some(x => x.detail.includes("want " + expected.toFixed(2) + "px"))) errors.push([dir, size, value, "missed drift", findings()]);
      stack.style.removeProperty("row-gap");
      if (audit().length || Math.abs(read() - expected) > 0.1) errors.push([dir, size, value, "reset"]);
    }
    if (getComputedStyle(link).columnGap !== "20px") errors.push([dir, "query container size"]);
    link.style.columnGap = "17px";
    if (!audit().some(x => x.detail.includes("want 20.00px"))) errors.push([dir, "missed container drift"]);
    link.style.removeProperty("column-gap");
    link.style.flexDirection = "column";
    link.style.setProperty("--button-gap", "10%");
    if (audit().length) errors.push([dir, "auto column button", findings()]);
    link.style.removeProperty("flex-direction");
    link.style.setProperty("--button-gap", "5cqi");
    if (audit().length) errors.push([dir, "container reset"]);
  }
  // Exercise reserved gutters even on a machine with overlay scrollbars.
  // Measure the actual gap first because platforms reserve different widths.
  css.textContent = "#gap-context a::-webkit-scrollbar {width:15px;height:12px}";
  link.style.cssText = "inline-size:204px;box-sizing:border-box;border:2px solid;padding:0;overflow:scroll;scrollbar-gutter:stable both-edges;--button-gap:10%;justify-content:start";
  for (const dir of ["ltr", "rtl"]) {
    region.dir = dir;
    const [a, b] = [...link.children].map(child => child.getBoundingClientRect());
    const rendered = Math.max(a.left - b.right, b.left - a.right);
    if (rendered <= 0 || rendered > 20 || audit().length) errors.push([dir, "reserved gutter", rendered, findings()]);
    link.style.columnGap = rendered < 19.9 ? "20px" : "17px";
    if (!audit().some(x => x.where.includes("a.btn"))) errors.push([dir, "missed gutter drift"]);
    link.style.removeProperty("column-gap");
    if (audit().length) errors.push([dir, "gutter reset"]);
  }
  // A positioned child takes no flex space. A fixed flex basis must not
  // make a definite column appear auto-sized, even with a forced gap.
  const floating = stack.firstElementChild.cloneNode(true);
  const nested = document.createElement("div");
  nested.className = "flex flex-col gap-4";
  nested.dataset.nwLayout = "column";
  nested.dataset.nwGap = "auto";
  nested.style.setProperty("--layout-factor", "1.25");
  nested.style.setProperty("--spacing", "4px");
  nested.innerHTML = '<button data-nw-control="button">Action</button><div data-nw-layout="column" data-nw-gap="auto"><div data-nw-field>Field</div></div>';
  region.append(nested);
  for (const dir of ["ltr", "rtl"]) {
    region.dir = dir;
    stack.style.setProperty("--field-group-gap", "10%");
    for (const position of ["absolute", "fixed", "static", "locked", "orthogonal", "rigid", "clamped"]) {
      if (position === "absolute" || position === "fixed") {
        floating.style.position = position;
        stack.prepend(floating);
      }
      for (const field of stack.children) {
        field.style.removeProperty("margin");
        field.style.writingMode = position === "orthogonal" ? "vertical-rl" : "";
        field.style.height = "45px";
        if (position === "rigid" || position === "clamped") {
          field.style.cssText = "height:45px!important;flex:0 0 45px!important;margin:0!important";
          if (position === "clamped") field.style.cssText += ";min-height:45px!important;max-height:45px!important";
          continue;
        }
        field.style.setProperty("flex", "none", position === "static" ? "important" : "");
        for (const prop of ["min-height", "max-height"]) field.style.setProperty(prop, position === "locked" ? "45px" : "", "important");
      }
      for (const [size, expected, wrong] of [["100px", 10, 0], ["auto", 0, 10], ["minimum", 0, 10]]) {
        stack.style.blockSize = size === "minimum" ? "auto" : size;
        stack.style.setProperty("min-height", size === "minimum" ? "100px" : "", "important");
        const [a, b] = [...stack.children].slice(-2).map(child => child.getBoundingClientRect());
        if (Math.abs(b.top - a.bottom - expected) > 0.1 || audit().length) errors.push([dir, position, size, "column", findings()]);
        stack.style.setProperty("row-gap", wrong + "px", "important");
        if (!audit().some(x => x.detail.includes("want " + expected.toFixed(2) + "px"))) errors.push([dir, position, size, "missed column drift"]);
        stack.style.removeProperty("row-gap");
      }
      stack.style.removeProperty("min-height");
      floating.remove();
    }
    // CSS gaps cannot be negative, including after percentage resolution.
    link.style.setProperty("--button-gap", "calc(25% - 100px)");
    if (audit().length) errors.push([dir, "clamped calculation", findings()]);
    link.style.columnGap = "7px";
    if (!audit().some(x => x.detail.includes("want 0.00px"))) errors.push([dir, "missed clamped drift"]);
    link.style.removeProperty("column-gap");
    // A field inside a nested layout affects that layout only. A direct
    // A2UI wrapper around the field still selects field-group spacing.
    const wrapper = nested.lastElementChild;
    if (getComputedStyle(nested).rowGap !== "16px" || audit().length) errors.push([dir, "nested field", findings()]);
    nested.style.rowGap = "20px";
    if (!audit().some(x => x.detail.startsWith("gap-4:"))) errors.push([dir, "missed ordinary column drift"]);
    nested.style.removeProperty("row-gap");
    wrapper.dataset.a2uiNode = "field";
    if (audit().length) errors.push([dir, "wrapped field", findings()]);
    nested.style.rowGap = "0px";
    if (!audit().some(x => x.detail.startsWith("--field-group-gap:"))) errors.push([dir, "missed wrapped field drift"]);
    nested.style.removeProperty("row-gap");
    delete wrapper.dataset.a2uiNode;
  }
  // Ordinary wrappers do not opt a column into field-group spacing.
  nested.innerHTML = '<div><div data-nw-field>A</div></div><div><div data-nw-field>B</div></div>';
  for (const dir of ["ltr", "rtl"]) {
    region.dir = dir;
    if (getComputedStyle(nested).rowGap !== "16px" || audit().length) errors.push([dir, "ordinary wrappers", findings()]);
    nested.style.rowGap = "0px";
    if (!audit().some(x => x.detail.startsWith("gap-4:"))) errors.push([dir, "missed wrapped numeric gap"]);
    nested.style.removeProperty("row-gap");
  }
  nested.remove();
  stack.remove();
  // The audit must sample the linked layout, even when declarations on a
  // part or the control win over animations and when a forced gap resizes it.
  const parts = [...link.children];
  const drift = (expected, wrong, name) => {
    const read = () => {
      const [a, b] = parts.map(part => part.getBoundingClientRect());
      return Math.max(a.left - b.right, b.left - a.right);
    };
    if (Math.abs(read() - expected) > 0.1 || audit().length) errors.push([region.dir, name, read(), findings()]);
    link.style.setProperty("column-gap", wrong + "px", "important");
    if (Math.abs(read() - wrong) > 0.1 || !audit().some(x => x.detail.includes("want " + expected.toFixed(2) + "px"))) {
      errors.push([region.dir, name, "missed drift", read(), findings()]);
    }
    link.style.removeProperty("column-gap");
    if (audit().length || Math.abs(read() - expected) > 0.1) errors.push([region.dir, name, "reset", findings()]);
  };
  for (const part of parts) part.style.cssText = "inline-size:45px;flex:none";
  for (const dir of ["ltr", "rtl"]) {
    region.dir = dir;
    link.style.cssText = "display:inline-flex;inline-size:auto;padding:0;justify-content:start;--button-gap:25%";
    drift(22.5, 30, "intrinsic button");
    for (const part of parts) part.style.setProperty("margin", "0", "important");
    drift(22.5, 30, "locked margins");
    for (const part of parts) part.style.cssText = "width:45px!important;flex:0 0 45px!important;margin:0!important";
    drift(22.5, 30, "locked item dimensions");
    for (const part of parts) part.style.cssText += ";min-width:45px!important;max-width:45px!important";
    drift(22.5, 30, "clamped item dimensions");
    link.style.boxSizing = "content-box";
    link.style.inlineSize = "120px";
    drift(30, 22.5, "fixed width with locked items");
    link.style.setProperty("column-gap", "30px", "important");
    if (audit().length) errors.push([region.dir, "equivalent fixed gap", findings()]);
    link.style.removeProperty("column-gap");
    for (const part of parts) part.style.cssText = "inline-size:45px;flex:none";
    link.style.cssText = "inline-size:220px;justify-content:start;font-size:20px;--button-gap:1em;offset-distance:0px !important";
    drift(20, 0, "locked offset");
    link.style.removeProperty("offset-distance");
  }
  const between = document.createElement("span");
  between.textContent = "Hidden";
  link.insertBefore(between, parts[1]);
  link.style.cssText = "inline-size:220px;justify-content:start;--button-gap:10px";
  for (const dir of ["ltr", "rtl"]) {
    region.dir = dir;
    for (const hidden of ["display:none", "position:absolute", "position:fixed"]) {
      between.style.cssText = hidden;
      if (audit().length) errors.push([dir, hidden, "clean", findings()]);
      parts[1].style.marginInlineStart = "4px";
      if (!audit().some(x => x.detail.includes("14.00px (want 10.00px)"))) errors.push([dir, hidden, "missed margin drift", findings()]);
      parts[1].style.removeProperty("margin-inline-start");
    }
    between.style.cssText = "width:0;overflow:hidden;flex:none";
    if (audit().length) errors.push([dir, "zero-width flex item", findings()]);
    between.style.cssText = "order:1";
    if (audit().length) errors.push([dir, "reordered flex item", findings()]);
  }
  observer.disconnect();
  css.remove();
  region.remove();
  profile.dataset.spacing = "linked";
  return errors;
}

test("linked-spacing-examples-v1, native controls, recipes, contracts and rollback", async () => {
  assert.equal(fixture.cases.length, 13);
  await browser(page(), async send => {
    const { result, exceptionDetails } = await send("Runtime.evaluate", { expression: `(${measure})(${JSON.stringify(fixture.cases)})`, returnByValue: true });
    assert.ifError(exceptionDetails?.exception?.description);
    assert.ok(result.value.count > 260);
    assert.deepEqual(result.value.errors.slice(0, 15), []);
    // Load the same geometry audit as the Docs page. Explicit counts and linked
    // defaults must both pass, and drift on either must be reported.
    const audits = read("apps/docs/shared/site.js").split("// Audits:")[1].split("// Layout audit")[0];
    const findings = await send("Runtime.evaluate", { expression: `
      document.documentElement.dataset.audit = "geometry";
      document.querySelector("#profile").dataset.spacing = "linked";
      // Audits:${audits}
      (() => {
        const drift = () => window.nowindRunGeometryAudit().filter(x => x.rule === "linked-spacing");
        const link = document.querySelector("#links a.btn-sm");
        const button = link.nextElementSibling;
        for (const el of [link, button]) {
          el.insertAdjacentHTML("afterbegin", '<svg aria-hidden="true"></svg>');
          el.style.setProperty("--button-gap", "14px");
        }
        const gaps = [link, button].map(el => getComputedStyle(el).columnGap);
        const before = drift();
        link.style.columnGap = "7px";
        const linkDrift = drift().some(x => x.where.includes("a.btn"));
        link.style.removeProperty("column-gap");
        // The previous audit resolved 1em against the 16px body. It rejected
        // the correct 20px link gap and accepted a forced 16px gap.
        const relative = [];
        document.body.style.fontSize = "16px";
        link.style.fontSize = "20px";
        button.style.fontSize = "24px";
        button.style.lineHeight = "28px";
        button.style.fontFamily = "monospace";
        for (const dir of ["ltr", "rtl"]) {
          link.parentElement.dir = dir;
          link.style.setProperty("--button-gap", "1em");
          button.style.setProperty("--button-gap", "calc(0.5lh + 1px)");
          const sizes = [link, button].map(el => getComputedStyle(el).columnGap);
          const clean = drift();
          link.style.columnGap = button.style.columnGap = "16px";
          const forced = drift();
          link.style.removeProperty("column-gap");
          button.style.removeProperty("column-gap");
          button.style.setProperty("--button-gap", "2ch");
          relative.push({ sizes, clean, link: forced.some(x => x.where.includes("a.btn")),
            button: forced.some(x => x.where.includes("button.btn")), restored: drift() });
        }
        const rows = document.querySelectorAll("#layouts [data-nw-layout=row]");
        rows[0].style.gap = rows[2].style.gap = "30px";
        return { gaps, before, linkDrift, relative, rowDrift: drift().length };
      })()`, returnByValue: true });
    assert.ifError(findings.exceptionDetails?.exception?.description);
    const relative = { sizes: ["20px", "15px"], clean: [], link: true, button: true, restored: [] };
    assert.deepEqual(findings.result.value, { gaps: ["14px", "14px"], before: [], linkDrift: true, relative: [relative, relative], rowDrift: 2 });
    const context = await send("Runtime.evaluate", { expression: `(${contextualGaps})()`, returnByValue: true });
    assert.ifError(context.exceptionDetails?.exception?.description);
    assert.deepEqual(context.result.value, []);
    await send("Runtime.evaluate", { expression: 'document.querySelector("#parts button").focus()' });
    for (const type of ["rawKeyDown", "keyUp"]) await send("Input.dispatchKeyEvent", { type, key: "Tab", code: "Tab", windowsVirtualKeyCode: 9 });
    const focus = await send("Runtime.evaluate", { expression: 'document.activeElement.matches("#field3:focus-visible")' });
    assert.equal(focus.result.value, true);
    const runtime = "data:text/javascript;base64," + Buffer.from(read("packages/a2ui/dist/js/a2ui.bundle.js")).toString("base64");
    const active = await send("Runtime.evaluate", { expression: `(${interactions})(${JSON.stringify(catalog)}, "${runtime}")`, awaitPromise: true, returnByValue: true });
    assert.ifError(active.exceptionDetails?.exception?.description);
    assert.deepEqual(active.result.value, []);
  });
});

test("Linked reading line applies to the document or a region and rolls back", async () => {
  const html = `<!doctype html><html style="--fluid:0;--body-line:2"><style>${read(core + "/nowind.min.css")}</style>
    <body><p>Outside</p><main><p>Inside</p><button>Action</button></main></body></html>`;
  await browser(html, async send => {
    const { result, exceptionDetails } = await send("Runtime.evaluate", { returnByValue: true, expression: `(() => {
      const lines = () => [...document.querySelectorAll("body, p, button")].map(el => {
        const css = getComputedStyle(el);
        return parseFloat(css.lineHeight) / parseFloat(css.fontSize);
      });
      const root = document.documentElement, main = document.querySelector("main");
      const classic = lines();
      root.dataset.spacing = "linked";
      const linked = lines();
      main.dataset.spacing = "linked";
      main.style.setProperty("--body-line", "1.75");
      const nested = lines();
      delete root.dataset.spacing;
      const regional = lines();
      delete main.dataset.spacing;
      return { classic, linked, nested, regional, restored: lines() };
    })()` });
    assert.ifError(exceptionDetails?.exception?.description);
    const { classic, linked, nested, regional, restored } = result.value;
    assert.deepEqual(linked, [2, 2, 2, 1.25]);
    assert.deepEqual(nested, [2, 2, 1.75, 1.25]);
    assert.deepEqual(regional, [1.5, 1.5, 1.75, 1.25]);
    assert.deepEqual(restored, classic);
  });
});

function pickerTools(send) {
  const evaluate = async expression => {
    const { result, exceptionDetails } = await send("Runtime.evaluate", { expression, userGesture: true, returnByValue: true, awaitPromise: true });
    assert.ifError(exceptionDetails?.exception?.description);
    return result.value;
  };
  const open = async index => {
    const drawn = await evaluate(`(async () => {
      const el = document.querySelectorAll("select")[${index}];
      el.showPicker();
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      return el.matches(":open") && [el, ...el.options].map(o => {
        const css = getComputedStyle(o);
        return [o.getBoundingClientRect().height, css.borderTopLeftRadius, css.fontSize, css.lineHeight];
      });
    })()`);
    for (const type of ["rawKeyDown", "keyUp"]) await send("Input.dispatchKeyEvent", { type, key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
    assert.ok(drawn, "select " + index + " opens");
    return drawn;
  };
  return { evaluate, open };
}

test("Linked Select options match the local field height and corner at every size", async () => {
  const sizes = ["sm", "md", "lg"];
  const fields = sizes.map(size => component("select", { id: size, label: "Format", size, options: ["Email", "Text"] }) +
    `<select class="select${size === "md" ? "" : " select-" + size}"><option>Email</option><option>Text</option></select>`);
  const html = `<!doctype html><style>${read(core + "/nowind.all.min.css")}</style>
    <main class="scope" style="font-size:16px;--field-height:48px;--field-radius:11px">${fields.join("")}</main>`;
  await browser(html, async send => {
    const { evaluate, open } = pickerTools(send);
    const closed = () => evaluate(`[...document.querySelectorAll("select")].map(el => [
      el.getBoundingClientRect().height, getComputedStyle(el).borderTopLeftRadius,
      getComputedStyle(el.options[0]).minBlockSize, getComputedStyle(el.options[0]).borderTopLeftRadius
    ])`);
    // Move the second option under a heading, leaving the first ungrouped.
    await evaluate(`for (const el of document.querySelectorAll("select")) {
      const group = document.createElement("optgroup");
      group.label = "Other";
      group.append(el.options[1]);
      el.append(group);
    }`);
    const classic = await closed();
    assert.deepEqual(classic.map(row => row[0]), [28, 28, 32, 32, 36, 36]);
    for (const dir of ["ltr", "rtl"]) {
      await evaluate(`document.documentElement.dir = "${dir}"; document.querySelector("main").dataset.spacing = "linked"`);
      assert.deepEqual(await closed(), classic.map(() => [48, "11px", "48px", "11px"]));
      const openAll = async (height, radius, font, line) => {
        for (let i = 0; i < classic.length; i++) {
          assert.deepEqual(await open(i), Array(3).fill([height, radius, font, line]), dir + " picker " + i);
        }
      };
      await openAll(48, "11px", "16px", "20px");
      for (const thirds of [0, 1]) {
        const padding = await evaluate(`(() => {
          document.querySelector("main").style.setProperty("--control-thirds", "${thirds}");
          return [...document.querySelectorAll("select")].map(el => [
            getComputedStyle(el).paddingInlineStart, ...[...el.options].map(o => getComputedStyle(o).paddingInlineEnd)
          ]);
        })()`);
        for (const [start, ...ends] of padding) assert.deepEqual(ends, [start, start]);
      }
      await evaluate('document.querySelector("main").style.removeProperty("--control-thirds")');
      await evaluate('document.querySelector("main").style.removeProperty("--field-radius")');
      assert.deepEqual(await closed(), classic.map(() => [48, "9px", "48px", "9px"]));
      await evaluate('document.querySelector("main").style.cssText = "font-size:20px;--field-height:3em;--field-radius:.55em;--label-line:1.125"');
      await openAll(60, "11px", "20px", "22.5px");
      await evaluate('document.querySelector("main").style.cssText = "font-size:16px;--field-height:48px;--field-radius:11px"; delete document.querySelector("main").dataset.spacing');
      assert.deepEqual(await closed(), classic);
    }
  });
});

test("Linked multiline text follows the reading line in native, recipe and rendered fields", async () => {
  const html = `<!doctype html><html style="--fluid:0;--label-line:1.125"><style>${read(core + "/nowind.all.min.css")}</style>
    <main><textarea></textarea><textarea class="textarea"></textarea>${component("textarea", { id: "notes", label: "Notes" })}</main></html>`;
  await browser(html, async send => {
    const { result, exceptionDetails } = await send("Runtime.evaluate", { returnByValue: true, expression: `(() => {
      const root = document.documentElement, main = document.querySelector("main");
      const fields = [...main.querySelectorAll("textarea")];
      for (const el of fields) el.removeAttribute("rows");
      const read = () => fields.map(el => [getComputedStyle(el).lineHeight, el.getBoundingClientRect().height]);
      const classic = read();
      root.dataset.spacing = "linked";
      const linked = read();
      root.style.setProperty("--body-line", "2");
      const double = read();
      delete root.dataset.spacing;
      const restored = read();
      main.className = "scope";
      main.style.fontSize = "20px";
      main.dataset.spacing = "linked";
      const regional = read();
      main.className = "";
      main.style.cssText = "--control-height-steps:12";
      const heights = () => fields.map(el => el.offsetHeight);
      const explicit = ["h-8", "size-8"].map(cls => {
        for (const field of fields) field.classList.add(cls);
        const rowless = heights();
        for (const field of fields) field.rows = 4;
        const sized = heights();
        for (const field of fields) {
          field.removeAttribute("rows");
          field.classList.remove(cls);
        }
        return { rowless, sized };
      });
      return { classic, linked, double, restored, regional, explicit };
    })()` });
    assert.ifError(exceptionDetails?.exception?.description);
    const { classic, linked, double, restored, regional } = result.value;
    assert.deepEqual(linked, Array(3).fill(["24px", 144]));
    assert.deepEqual(double, Array(3).fill(["32px", 192]));
    assert.deepEqual(restored, classic);
    assert.deepEqual(regional, Array(3).fill(["40px", 240]));
    for (const { rowless, sized } of result.value.explicit) {
      assert.deepEqual(rowless, [192, 192, 192]);
      assert.deepEqual(sized, [32, 32, 32]);
    }
  });
});

test("Linked spacing preserves explicit icon utilities and the utility Select ladder", async () => {
  const icons = ['<svg class="size-6 p-1"></svg>', '<i class="icon size-6 p-1"></i>'];
  const actions = icons.map(icon => `<button>${icon}<span>Save</span></button>
    <button class="btn">${icon}<span>Save</span></button><button aria-label="Save">${icon}</button>
    <button class="icon-btn" aria-label="Save">${icon}</button>`).join("");
  const selects = [7, 8, 9].map(n => `<select class="select-base h-${n} ps-${n / 2} pe-0 rounded-${n === 8 ? "sm" : n / 2} border border-transparent hover:border-neutral-7 invalid:border-danger-7 bg-neutral-a2 text-base w-full">
    <option>First</option><optgroup label="Options"><option>Second</option></optgroup></select>`).join("");
  const html = `<!doctype html><html style="--fluid:0"><style>${read(core + "/nowind.all.min.css")}</style>
    <main class="scope" style="font-size:16px;--control-height-steps:10">${actions}${selects}</main>`;
  await browser(html, async send => {
    const { evaluate, open } = pickerTools(send);
    const readIcons = () => evaluate(`[...document.querySelectorAll("button > :is(svg, .icon)")].map(el => {
      const css = getComputedStyle(el);
      return [css.width, css.height, css.paddingInlineStart, css.paddingInlineEnd];
    })`);
    const classic = await readIcons();
    assert.deepEqual(classic, Array(8).fill(["24px", "24px", "4px", "4px"]));
    for (const dir of ["ltr", "rtl"]) {
      await evaluate(`document.documentElement.dir = "${dir}"; document.querySelector("main").dataset.spacing = "linked"`);
      assert.deepEqual(await readIcons(), classic);
      for (const [i, height] of [28, 32, 36].entries()) {
        const boxes = (await open(i)).map(row => row.slice(0, 2));
        assert.deepEqual(boxes, Array(3).fill([height, height / 2 + "px"]), dir + " select " + i);
      }
      await evaluate('delete document.querySelector("main").dataset.spacing');
      assert.deepEqual(await readIcons(), classic);
    }
  });
});

test("Explicit control sizes, hidden link icons and unrelated artwork in linked regions", async () => {
  const html = `<main style="--control-height-steps:10">
    <button class="size-6 p-1" aria-label="Add"><svg class="size-4"></svg></button>
    <button class="icon-btn size-6 p-1" aria-label="Add"><i class="icon size-4"></i></button>
    <button class="btn w-24 h-8">Save</button>
    <a class="btn w-24 h-8" href="#"><i class="icon"></i><span>Edit</span></a>
    <div class="field h-8 w-32"><input class="p-0 border-0"></div>
    <select class="select h-8 w-32"><option>First</option></select>
    <form><svg width="64" height="48"></svg><input type="hidden" name="token"></form>
  </main>`;
  for (const css of ["nowind.all.min.css", "nowind.min.css nowind.recipes.min.css"]) {
    const sheets = css.split(" ").map(name => read(core + "/" + name)).join("\n");
    await browser(`<!doctype html><html style="--fluid:0"><style>${sheets}</style>${html}`, async send => {
      const { evaluate } = pickerTools(send);
      for (const dir of ["ltr", "rtl"]) {
        const actual = await evaluate(`(() => {
          const main = document.querySelector("main"), icon = main.querySelector("a .icon");
          main.dir = "${dir}";
          main.dataset.spacing = "linked";
          const boxes = [...main.querySelectorAll(":scope > :not(form), form svg")].map(el => {
            const r = el.getBoundingClientRect();
            return [r.width, r.height];
          });
          icon.classList.add("hidden");
          const hidden = icon.offsetWidth;
          icon.classList.remove("hidden");
          return { boxes, hidden, restored: icon.offsetWidth, option: getComputedStyle(main.querySelector("option")).minBlockSize };
        })()`);
        assert.deepEqual(actual, {
          boxes: [[24, 24], [24, 24], [96, 32], [96, 32], [128, 32], [128, 32], [64, 48]],
          hidden: 0, restored: 20, option: "32px",
        }, css + " " + dir);
      }
    });
  }
});

test("Local reading lines and wrapping affix gaps follow the linked region", async () => {
  const scopes = ["scope", "tier-product", "tier-content", "tier-brand"];
  const html = `<!doctype html><html style="--fluid:0"><style>${read(core + "/nowind.min.css")}</style><main>
    ${scopes.map(cls => `<div class="${cls}" style="font-size:20px;--body-line:2"><p>Read</p><textarea aria-label="Edit"></textarea></div>`).join("")}
    <section id="affix" class="scope" style="font-size:16px;--control-height-steps:10">
      ${component("text-field", { id: "amount", label: "Invoice", prefix: "USD", suffix: "net" })}
      ${component("tag-input")}
    </section></main>`;
  await browser(html, async send => {
    const { evaluate } = pickerTools(send);
    const audit = read("apps/docs/shared/site.js").split("// Audits:")[1].split("// Layout audit")[0];
    await evaluate('document.documentElement.dataset.audit="geometry";\n// Audits:' + audit);
    for (const dir of ["ltr", "rtl"]) {
      const measured = await evaluate(`(() => {
        const root = document.documentElement;
        root.dir = "${dir}";
        const lines = () => [...document.querySelectorAll("p, textarea")].map(e => getComputedStyle(e).lineHeight);
        const classic = lines();
        root.dataset.spacing = "linked";
        const linked = lines();
        const box = document.querySelector('[data-nw-control="field"]'), input = box.querySelector("input");
        const drift = () => window.nowindRunGeometryAudit().filter(x => x.rule === "linked-spacing" && x.where.includes("USD")).map(x => x.detail);
        const tags = document.querySelector('[data-nw-control="tags"] > input');
        const inset = [getComputedStyle(tags).marginInlineStart, getComputedStyle(tags).textIndent];
        const normal = drift();
        box.style.minBlockSize = "140px";
        box.firstElementChild.style.alignSelf = "flex-start";
        input.style.alignSelf = "flex-end";
        const separated = input.getBoundingClientRect().top >= box.firstElementChild.getBoundingClientRect().bottom;
        const clean = drift();
        input.style.marginInlineStart = "4px";
        const forced = drift();
        input.style.marginInlineStart = "";
        box.style.minBlockSize = box.firstElementChild.style.alignSelf = input.style.alignSelf = "";
        box.style.inlineSize = "96px";
        const wrapped = input.getBoundingClientRect().top >= box.firstElementChild.getBoundingClientRect().bottom;
        const narrow = drift();
        box.style.inlineSize = "";
        delete root.dataset.spacing;
        return { classic, linked, restored: lines(), inset, normal, separated, clean, forced, wrapped, narrow };
      })()`);
      assert.deepEqual(measured.linked, Array(2 * scopes.length).fill("40px"));
      assert.deepEqual(measured.restored, measured.classic);
      assert.deepEqual(measured.inset, ["0px", "0px"]);
      assert.deepEqual(measured.normal, []);
      assert.ok(measured.separated);
      assert.deepEqual(measured.clean, []);
      assert.deepEqual(measured.forced, ["--control-part-gap: 14.00px (want 10.00px)"]);
      assert.equal(measured.wrapped, true);
      assert.deepEqual(measured.narrow, []);
    }
  });
});

test("Linked padding tracks responsive edge icons across breakpoints in both directions", async () => {
  const parts = '<svg class="md:hidden lg:block"></svg><span>Save</span><i class="icon hidden md:flex lg:hidden"></i>';
  const examples = [`<button>${parts}</button>`, `<a class="btn">${parts}</a>`, `<button data-nw-control="button">${parts}</button>`];
  for (const css of ["nowind.all.min.css", "nowind.min.css nowind.recipes.min.css"]) {
    const sheets = css.split(" ").map(name => read(core + "/" + name)).join("\n");
    const html = `<!doctype html><html data-spacing="linked" style="--fluid:0"><style>${sheets}</style>
      <main class="scope" style="font-size:16px;--control-height-steps:10;--control-thirds:1">
        ${examples.join("")}<button id="text"><span>Save</span></button>
        <button id="named" class="btn" aria-label="Save"><svg></svg><span class="md:hidden lg:flex">Save</span></button>
        <button class="px-1">${parts}</button>
        <div style="container-type:inline-size"><button><svg class="@md:hidden"></svg><span>Save</span></button></div>
      </main>`;
    await browser(html, async send => {
      const { evaluate } = pickerTools(send);
      for (const dir of ["ltr", "rtl"]) {
        for (const width of [760, 820, 1100, 760]) {
          await send("Emulation.setDeviceMetricsOverride", { width, height: 700, deviceScaleFactor: 1, mobile: false });
          const { sides, text, container, size } = await evaluate(`(() => {
            document.documentElement.dir = "${dir}";
            const sides = [...document.querySelectorAll("main > *")].map(e => {
              const c = getComputedStyle(e);
              return [c.paddingInlineStart, c.paddingInlineEnd];
            });
            const wrapper = document.querySelector("main > div");
            const container = [400, 480, 400].map(w => {
              wrapper.style.width = w + "px";
              return getComputedStyle(wrapper.firstElementChild).paddingInlineStart;
            });
            const size = document.querySelector("#named").offsetWidth;
            return { sides, text: getComputedStyle(document.querySelector("#text")).paddingInlineStart, container, size };
          })()`);
          const expected = width === 820 ? [text, "10px"] : ["10px", text];
          assert.notEqual(text, "10px");
          if (width === 820) assert.equal(size, 40);
          else assert.ok(size > 40);
          assert.deepEqual(sides.slice(0, 3), examples.map(() => expected), css + " " + dir + " " + width);
          assert.deepEqual(sides[4], width === 820 ? ["0px", "0px"] : ["10px", text]);
          assert.deepEqual(sides[5], ["4px", "4px"]);
          assert.deepEqual(container, ["10px", text, "10px"]);
        }
      }
    });
  }
});

test("A viewport and a query container can independently hide opposite icons", async () => {
  const parts = '<svg class="md:hidden"></svg><span>Save</span><svg class="@md:hidden"></svg>';
  const html = `<!doctype html><html data-spacing="linked" style="--fluid:0"><style>${read(core + "/nowind.all.min.css")}</style>
    <main class="scope" style="font-size:16px;--control-height-steps:10;--control-thirds:1">
      <button id="text">Save</button>
      <div class="@container">
        <button>${parts}</button><a class="btn">${parts}</a>
        <button id="badge"><svg class="md:hidden"></svg><span class="@md:hidden">New</span><span>Save</span></button>
        <button class="btn" aria-label="Save" id="swap"><svg class="hidden @md:block"></svg><span class="md:hidden">Save</span><span class="hidden md:block @md:hidden">Save</span></button>
      </div>
      <button class="@container justify-start"><svg class="@md:hidden"></svg><span>Save</span></button>
    </main>`;
  await browser(html, async send => {
    const { evaluate } = pickerTools(send);
    for (const dir of ["ltr", "rtl"]) {
      for (const width of [360, 760, 820]) {
        await send("Emulation.setDeviceMetricsOverride", { width, height: 700, deviceScaleFactor: 1, mobile: false });
        for (const size of [340, 400, 520, 400]) {
          const { text, controls, measured, badge, widthOnly } = await evaluate(`(() => {
            document.documentElement.dir = "${dir}";
            const [wrapper, self] = document.querySelectorAll('[class~="@container"]');
            wrapper.style.width = self.style.width = "${size}px";
            const controls = [...wrapper.children].slice(0, 2).map(el => {
              const s = getComputedStyle(el);
              return [s.paddingInlineStart, s.paddingInlineEnd];
            });
            const badge = getComputedStyle(document.querySelector("#badge")).paddingInlineStart;
            const widthOnly = document.querySelector("#swap").offsetWidth;
            const measured = ["", "px-4", "ps-4", "md:px-4", "\\npx-4", "\\tmd:px-4", "\\fps-4", "\\rpx-4"].map(cls => {
              self.className = "@container justify-start" + (cls.trim() === cls ? " " : "") + cls;
              const part = [...self.children].find(el => el.getClientRects().length).getBoundingClientRect();
              const box = self.getBoundingClientRect();
              return ("${dir}" === "ltr" ? part.left - box.left : box.right - part.right) - parseFloat(getComputedStyle(self).borderInlineStartWidth);
            });
            self.className = "@container justify-start";
            const original = self.innerHTML;
            for (const before of ['<span hidden>New</span><svg class="hidden @md:block"></svg>', '<svg class="@md:hidden"></svg><svg></svg>']) {
              self.innerHTML = before + "<span>Save</span>";
              const part = [...self.children].find(el => el.getClientRects().length).getBoundingClientRect();
              const box = self.getBoundingClientRect();
              measured.push(("${dir}" === "ltr" ? part.left - box.left : box.right - part.right) - parseFloat(getComputedStyle(self).borderInlineStartWidth));
            }
            // Changing display without hiding a part must preserve both icon edges.
            self.innerHTML = '<svg></svg><span class="flex @md:block">Save</span><svg></svg>';
            const s = getComputedStyle(self);
            for (const [child, side] of [[self.firstElementChild, "Start"], [self.lastElementChild, "End"]]) {
              measured.push(parseFloat(s["paddingInline" + side]) + parseFloat(getComputedStyle(child)["marginInline" + side]));
            }
            self.innerHTML = original;
            return { controls, text: getComputedStyle(document.querySelector("#text")).paddingInlineStart, measured, badge, widthOnly };
          })()`);
          for (const sides of controls) assert.deepEqual(sides, [width === 820 ? text : "10px", size === 520 ? text : "10px"]);
          assert.equal(badge, width === 820 ? text : "10px");
          if (size === 520 && width === 820) assert.equal(widthOnly, 40);
          else assert.ok(widthOnly > 40);
          const automatic = size === 520 ? parseFloat(text) : 10;
          const responsive = width === 820 ? 16 : automatic;
          const expected = [automatic, 16, 16, responsive, 16, responsive, 16, 16, size === 520 ? 10 : parseFloat(text), 10, 10, 10];
          measured.forEach((value, i) => assert.ok(Math.abs(value - expected[i]) < 0.1, "container's own inset " + value + " expected " + expected[i]));
        }
      }
    }
  });
});

test("The linked audit follows the winning responsive gap on the measured axis", async () => {
  const html = `<!doctype html><html data-spacing="linked" style="--fluid:0"><style>${read(core + "/nowind.all.min.css")}</style>
    <main><section id="responsive" class="@container">
      <button class="md:gap-4 @md:gap-x-5"><svg></svg><span>Save</span></button>
      <button class="md:gap-y-4 @md:gap-y-5"><svg></svg><span>Other axis</span></button>
      <button class="flex-col md:gap-y-4 @md:gap-y-5"><svg></svg><span>Column</span></button>
      <div class="flex flex-col md:gap-4 @md:gap-5">
        <button><svg></svg><span>Inherited</span></button>
        <label class="field"><svg></svg><input aria-label="Recipe field"></label>
        <span role="button" tabindex="0" class="btn flex-col"><svg></svg><span>Recipe action</span></span>
      </div>
      <button class="gap-3 md:gap-4 @md:gap-x-5"><svg></svg><span>Base and responsive</span></button>
      <button class="btn flex-col gap-y-3 md:gap-y-4 @md:gap-5"><svg></svg><span>Column with base</span></button>
      <button class="gap-y-3"><svg></svg><span>Base on other axis</span></button>
    </section></main>`;
  await browser(html, async send => {
    const { evaluate } = pickerTools(send);
    const audit = read("apps/docs/shared/site.js").split("// Audits:")[1].split("// Layout audit")[0];
    await evaluate('document.documentElement.dataset.audit="geometry";\n// Audits:' + audit);
    for (const width of [760, 820]) {
      await send("Emulation.setDeviceMetricsOverride", { width, height: 700, deviceScaleFactor: 1, mobile: false });
      for (const size of [400, 520, 400]) {
        const result = await evaluate(`(() => {
          const section = document.querySelector("#responsive");
          section.style.width = "${size}px";
          const controls = [...section.querySelectorAll("button, .btn, .field")];
          const drift = () => window.nowindRunGeometryAudit().filter(x => x.rule === "linked-spacing");
          const axis = el => getComputedStyle(el).flexDirection.startsWith("column") ? "rowGap" : "columnGap";
          const gaps = controls.map(el => getComputedStyle(el)[axis(el)]);
          const clean = drift();
          const forced = controls.map(el => {
            const property = axis(el);
            el.style[property] = "3px";
            const errors = drift().map(x => x.detail);
            el.style[property] = "";
            return errors;
          });
          return { gaps, clean, forced };
        })()`);
        const expected = size === 520 ? 20 : width === 820 ? 16 : 8;
        const mixed = size === 400 && width === 760 ? 12 : expected;
        const wanted = [expected, 8, expected, 8, 8, 8, mixed, mixed, 8];
        assert.deepEqual(result.gaps, wanted.map(gap => gap + "px"));
        assert.deepEqual(result.clean, []);
        result.forced.forEach((errors, i) => {
          // A literal base gap on this axis opts out only while it wins.
          if ((i === 6 || i === 7) && mixed === 12) assert.deepEqual(errors, []);
          else assert.ok(errors.some(x => x.includes("3.00px (want " + wanted[i].toFixed(2) + "px)")), "missed control " + i + " at " + width + "/" + size);
        });
      }
    }
  });
});
