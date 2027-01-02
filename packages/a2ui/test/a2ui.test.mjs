// The A2UI runtime's unit tests: the Surface's data paths and palette (a2ui.js), the WebMCP bridge, the surface kernel,
// nowind-surface and its MCP server. packages/a2ui/test/check.mjs runs it, and each of its breaks names the test that
// fails; alone: node packages/a2ui/test/a2ui.test.mjs. The palette, the menus and the bridge run on stand-ins for the DOM.
import { test, after, mock } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { Readable, Writable } from "node:stream";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { tmpdir } from "node:os";
import * as K from "../src/kernel.js";
import * as R from "../src/a2ui.js";
import { render, renderTree, withChildren, holds } from "../../components/lib/render.mjs";
import { cellValue, chosenDay, dots, menu, parts, span, tableBars } from "../../components/lib/chart-geometry.mjs";
import { bridge } from "../src/bridge.js";
import { serve } from "../src/mcp.mjs";

const same = assert.deepEqual;
const read = (path) => JSON.parse(readFileSync(new URL(`../../${path}`, import.meta.url), "utf8"));
const catalog = read("catalogs/dist/a2ui.catalog.json");

// A surface of a root column and the components given; each takes its id from its key.
const surface = (parts = {}, data = {}, children = Object.keys(parts)) => ({ surfaceId: "s", components: [{ id: "root", component: "Column", children }, ...Object.entries(parts).map(([id, c]) => ({ id, ...c }))], data });
const text = (t) => ({ component: "Text", text: t });
const button = (label) => ({ component: "Button", label });
const navbar = (...ids) => surface({ nav: { component: "Navbar", brand: "Acme", children: ids }, ...Object.fromEntries(ids.map((id) => [id, button(id)])) }, {}, ["nav"]);
const childrenOf = (doc, id = "root") => doc.components.find((c) => c.id === id).children;
const refuses = (f) => assert.throws(f, K.KernelError);

const tmp = mkdtempSync(join(tmpdir(), "nowind-a2ui-"));
after(() => rmSync(tmp, { recursive: true, force: true }));
let files = 0;
const save = (value) => { const file = join(tmp, `${++files}.json`); writeFileSync(file, JSON.stringify(value)); return file; };
const cli = (args, input) => spawnSync(process.execPath, [fileURLToPath(new URL("../src/cli.mjs", import.meta.url)), ...args], { encoding: "utf8", input });
const exit = (...args) => cli(args).status;

// ---- The Surface --------------------------------------------------------------------------------------------------

test("table cells sort by what they say: durations by length, figures by size", () => {
  same(["48 min", "2 h 40 min", "31 min", "1 h 05 min"].sort(R.compareCells), ["31 min", "48 min", "1 h 05 min", "2 h 40 min"]);
  same(["€1.2M", "€950k", "9", "1,284"].sort(R.compareCells), ["9", "1,284", "€950k", "€1.2M"]);
  same(["99.98%", "100%", "−3.5%"].sort(R.compareCells), ["−3.5%", "99.98%", "100%"]);
});
test("a component drawn without the runtime shows its value", () => {
  const { contracts } = read("catalogs/dist/nowind.catalog.runtime.json"), draw = (component, props) => renderTree([{ id: "root", component, label: "L", ...props }], contracts);
  const LISTS = { options: ["a", "b"], items: [{ label: "a" }, { label: "b" }] }, SAID = { string: "b", number: 2, boolean: true, options: ["b"] };
  const VALUES = { Calendar: { month: "2027-03", value: "2027-03-02" }, OneTimeCode: { value: "123" }, ResponseActions: { rating: "up" } };
  let drawn = 0;
  for (const [name, { props, a2ui }] of Object.entries(contracts)) for (const prop of Object.keys(a2ui?.bind || {})) {
    const { [prop]: value = SAID[props[prop].type], ...rest } = { ...Object.fromEntries(Object.entries(props).filter(([k, p]) => LISTS[p.type] && p.a2ui !== "omit" && k !== prop).map(([k, p]) => [k, LISTS[p.type]])), ...VALUES[name] };
    assert.notEqual(draw(name, { ...rest, [prop]: value }), draw(name, rest), `${name} ${prop}`);
    drawn++;
  }
  assert.ok(drawn > 30, `${drawn} bound props`);
  const marks = (html, mark) => [...html.matchAll(/<(?:option|input)[^>]*>/g)].map(([t]) => t.includes(mark));
  same(marks(draw("Select", { options: ["Oslo", "Rome", "constructor"], value: "Rome" }), "selected"), [false, true, false]);
  same(marks(draw("Select", { options: ["undefined", "null"] }), "selected"), [false, false]);
  same(marks(draw("ChoicePicker", { options: ["a", "b", "c"], multiple: true, value: ["a", "c"] }), "checked"), [true, false, true]);
  same(marks(draw("ChoicePicker", { display: "cards", choices: [{ label: "a" }, { label: "b" }], value: "b" }), "checked"), [false, true]);
  same([...draw("OneTimeCode", { value: "123" }).matchAll(/<input[^>]*>/g)].map(([t]) => (t.match(/ value="(\d)"/) || [])[1]), ["1", "2", "3", undefined, undefined, undefined]);
  const month = draw("Calendar", { month: "2027-02", value: "2027-02-09" });
  same([month.match(/data-day="\d+"/g).length, month.match(/data-day="(\d+)" aria-pressed="true"/)[1], month.includes("February 2027"), draw("Calendar", { month: "2027-03", value: "2027-02-09" }).includes('aria-pressed="true"')], [28, "9", true, false]);
  const box = (value) => { const h = draw("Composer", { value }); return [h.match(/>([^<]*)<\/textarea>/)[1], /data-action="dictate" hidden/.test(h), /data-action="send" hidden/.test(h)]; };
  same([box("Hi"), box()], [["Hi", true, false], ["", false, true]]);
  same(box(" "), [" ", false, true]);
  same(marks(draw("Select", { options: ["a", "a"], value: "a" }), "selected"), [true, false]);
  // A pick writes the option's text as the browser reads it: outer spaces off, inner ones single, a no-break space kept.
  const spaced = ["Oslo", " Rome ", "New  York", "Los\u00a0Angeles"];
  same(["Rome", "New York", "Los\u00a0Angeles", " Rome "].map((value) => marks(draw("Select", { options: spaced, value }), "selected").indexOf(true)), [1, 2, 3, -1]);
  same(marks(draw("ChoicePicker", { options: ["1", "2"], value: 2 }), "checked"), [false, true]);
});
test("a value that is an object draws as none, live and still", () => {
  const { contracts } = read("catalogs/dist/nowind.catalog.runtime.json"), bad = { toString: 1 };
  for (const value of [bad, [bad]]) for (const [component, props] of Object.entries({ ChoicePicker: { options: ["a"] }, Calendar: { month: "2027-02" }, Select: { options: ["a"] }, OneTimeCode: {} })) {
    const still = renderTree([{ id: "root", component, label: "L", ...props, value }], contracts);
    assert.doesNotMatch(still, / (selected|checked)(?=[ >])|aria-pressed="true"| value="\d"/, component);
  }
  for (const [component, props] of Object.entries({ ChoicePicker: { label: "L", options: ["a"] }, Calendar: { month: "2027-02" } })) {
    const el = { innerHTML: "", addEventListener() {}, querySelector: () => null, querySelectorAll: () => [] };
    globalThis.CSS = { escape: String };
    const s = new R.Surface(/** @type {any} */ (el), { catalog, contracts }, { onError: (e) => assert.fail(e.join()) });
    s.apply({ createSurface: { surfaceId: "s", catalogId: "nowind" } });
    s.apply({ updateDataModel: { surfaceId: "s", path: "/v", value: bad } });
    s.apply({ updateComponents: { surfaceId: "s", components: [{ id: "root", component, ...props, value: { path: "/v" } }] } });
    assert.match(el.innerHTML, /data-a2ui-node="root"/, component);
  }
  same(chosenDay({ month: "2027-02", value: bad }), "");
  const days = render(contracts.Calendar, { month: "2027-02", days: [bad, "1"], value: "2027-02-01" });
  same(days.match(/aria-pressed="\w+"/g), ['aria-pressed="false"', 'aria-pressed="true"']);
  same(["x=1", "x!=1", "x<1", "x>1"].map((c) => holds(c, { x: bad })), [false, true, false, false]);
  same(renderTree([{ id: "root", component: "OneTimeCode", label: "L", cells: 5, value: "1" }], contracts).includes("L"), true);
});
test("every bound field clears an object and takes the next value, live and still", () => {
  const { contracts } = read("catalogs/dist/nowind.catalog.runtime.json"), bad = { toString: 1 };
  globalThis.CSS = { escape: String };
  const date = "2027-03-02", examples = { Calendar: date, DateTimeInput: date, DateRange: date, ColorPicker: "#224466", OneTimeCode: "12", ResponseActions: "up" };
  let tested = 0;
  for (const [component, contract] of Object.entries(contracts)) for (const [prop, dom] of Object.entries(contract.a2ui?.bind || {})) {
    const name = `${component}.${prop}`, { type, default: start } = contract.props[prop];
    const good = examples[component] ?? { number: 2, boolean: true, string: "b", options: ["b"] }[type];
    const node = { component, [prop]: { path: "/v" } }, labels = ["a", "b", "[object Object]"];
    for (const [k, p] of Object.entries(contract.props)) {
      if (k === prop || p.a2ui === "omit" || k === "choices") continue;
      if (p.type === "items") node[k] = labels.map((label) => p.fields.href ? { label, href: "#" } : { label });
      else if (p.type === "options") node[k] = labels;
      else if (p.required) node[k] = { label: "Field", brand: "Brand", month: "2027-03", low: 0, high: 8, max: 10 }[k];
    }
    const { components } = surface({ field: node, next: button("Next") });
    const still = (v) => renderTree(components, contracts, { data: { v } });
    const empty = still(), valid = still(good);
    assert.notEqual(empty, valid, name);
    assert.match(empty, />Next</, name);
    if (component === "Rating") {
      assert.doesNotMatch(empty, /ph-star fg-warning-9/);
      same(valid.match(/ph-star fg-warning-9/g)?.length, good);
    }

    // Keep the same stand-ins across draws so an ignored update would leave the old value or mark.
    const input = { value: "" }, wrap = { dataset: { a2uiNode: "field" }, querySelectorAll: () => [],
      querySelector: (q) => q.startsWith("[role") ? null : q.startsWith("[data-bind") && q !== `[data-bind="${prop}"]` ? {} : input };
    const options = [String(good), "[object Object]"].map((value) => ({ value, dataset: { value, for: prop }, closest: () => wrap, setAttribute(k, v) { this.on = v !== "false"; } }));
    const el = { addEventListener() {}, querySelector: (q) => q.includes('"field"') ? wrap : null,
      querySelectorAll: (q) => q.includes("[data-value]") ? options : q.endsWith("] input") ? options : [] };
    const s = new R.Surface(el, { catalog, contracts }, { onError: (e) => assert.fail(e.join()) });
    const update = (value) => s.apply({ updateDataModel: { surfaceId: "s", path: "/v", value } });
    s.apply({ createSurface: { surfaceId: "s", catalogId: "nowind" } });
    update(good);
    s.apply({ updateComponents: { surfaceId: "s", components } });
    const live = (value) => {
      const html = render(contract, { ...node, id: "s-field", [prop]: value });
      assert.ok(el.innerHTML.includes(html) && el.innerHTML.includes(">Next<"), name);
      if (["pressed", "selected", "current"].includes(dom)) same(options.map((o) => o.on), [value === good, false], name);
      else if (dom === "group") same(options.map((o) => o.checked), [value === good, false], name);
      else if (!["day", "code", "tags"].includes(dom)) same(input[dom], value ?? start ?? "", name);
    };
    live(good);
    for (const value of [bad, {}, [bad]]) {
      update(value);
      same(s.data.v, value, name);
      live(undefined);
      same(still(value), empty, name);
      update(good);
      live(good);
      same(still(good), valid, name);
    }
    if (type === "number" || type === "boolean") {
      const zero = type === "number" ? 0 : false;
      update(zero);
      live(zero);
      same(still(zero), renderTree(components.map((c) => c.id === "field" ? { ...c, [prop]: zero } : c), contracts), name);
    }
    tested++;
  }
  assert.ok(tested >= 36, `${tested} bound props`);
});
test("a live choice list checks the options its data holds, a number as its word and an object as none", () => {
  const { contracts } = read("catalogs/dist/nowind.catalog.runtime.json"), inputs = ["1", "2", "[object Object]"].map((value) => ({ value, checked: value === "1" }));
  const el = { innerHTML: "", addEventListener() {}, querySelector: () => null, querySelectorAll: (q) => (/\] input$/.test(q) ? inputs : []) };
  globalThis.CSS = { escape: String };
  const s = new R.Surface(/** @type {any} */ (el), { catalog, contracts }, { onError: (e) => assert.fail(e.join()) });
  s.apply({ createSurface: { surfaceId: "s", catalogId: "nowind" } });
  s.apply({ updateDataModel: { surfaceId: "s", path: "/v", value: 2 } });
  s.apply({ updateComponents: { surfaceId: "s", components: [{ id: "root", component: "ChoicePicker", label: "L", options: inputs.map((i) => i.value), value: { path: "/v" } }] } });
  for (const [value, want] of [[2, [false, true, false]], [["1", 2], [true, true, false]], [{ toString: 1 }, [false, false, false]], [[{}], [false, false, false]], ["1", [true, false, false]]]) {
    s.apply({ updateDataModel: { surfaceId: "s", path: "/v", value } });
    same(inputs.map((i) => i.checked), want, JSON.stringify(value));
  }
});
test("a cell whose word every object has, or a tone or dot state with that name, reads as any unknown word", () => {
  same(["2 constructor", "2 widgets", "2 h"].map(cellValue), [null, null, 7200]);
  same(["9", "2 constructor", "5"].sort(R.compareCells), ["5", "9", "2 constructor"]);
  const bars = tableBars({ columns: [{ label: "A", bar: true }], rows: [["10"], ["2 constructor"], ["5"]] });
  same(bars.map(([c]) => /--w: ([\d.]+)%/.exec(c.html.html)?.[1]), ["100", "0", "50"]);
  same([parts("constructor"), dots({ items: [{ state: "constructor" }] })], [parts("nope"), dots({ items: [{ state: "nope" }] })].map((x, i) => (i ? JSON.parse(JSON.stringify(x).replace("nope", "constructor")) : x)));
});
// Markup only the renderer may write. The catalog refuses an html in a cell and a bound rows or columns, so the Surface runs
// on one that lets a Table take anything, as an app's own might.
const EVIL = "<img src=x onerror=alert(1)>", COLUMNS = [{ label: "A" }];
const contractOf = (name) => read(`components/components/${name}.json`);
const LOOSE = { catalog: { ...catalog, components: { ...catalog.components, Table: {} } }, contracts: { Table: contractOf("table"), Badge: contractOf("badge") } };
function tableOn(library, props, data, badge = "badge", more = []) {
  const el = { innerHTML: "", addEventListener() {}, querySelector: () => null, querySelectorAll: () => [] }, errors = [];
  globalThis.CSS = { escape: String };
  const s = new R.Surface(/** @type {any} */ (el), library, { onError: (e) => errors.push(...e) });
  s.apply({ createSurface: { surfaceId: "s", catalogId: "nowind" } });
  s.apply({ updateDataModel: { surfaceId: "s", path: "/d", value: data ?? {} } });
  errors.length = 0;
  s.apply({ updateComponents: { surfaceId: "s", components: [{ id: badge, component: "Badge", label: "Paid" }, { id: "root", component: "Table", label: "T", columns: COLUMNS, rows: [["x"]], ...props }, ...more] } });
  return { html: el.innerHTML, errors };
}
const HOSTILE = [["rows", [[{ html: EVIL }]]], ["rows", [[{ html: [EVIL] }]]], ["rows", { html: EVIL }], ["rows", [{ html: EVIL }]], ["columns", [{ label: "A", html: EVIL }]]];
test("an html in a table's rows or columns is never drawn as markup, literal or bound", () => {
  const contract = contractOf("table");
  for (const [prop, value] of HOSTILE) {
    const rest = { label: "T", columns: COLUMNS, rows: [["x"]] }, tree = (v) => renderTree([{ id: "root", component: "table", ...rest, [prop]: v }], { table: contract }, { data: { d: value } });
    const outs = [render(contract, { ...rest, [prop]: value }), render(contract, { ...rest, [prop]: withChildren(value, () => "") }), tree(value), tree({ path: "/d" }), tableOn(LOOSE, { [prop]: value }).html, tableOn(LOOSE, { [prop]: { path: "/d" } }, value).html];
    same(outs.map((h) => [h.includes("<table"), h.includes("<img")]), outs.map(() => [true, false]), `${prop} ${JSON.stringify(value)}`);
  }
});
test("an html beside a child gives way to the component, literal or bound", () => {
  const cell = { child: "badge", html: EVIL };
  for (const [prop, value] of [["rows", [[cell]]], ["columns", [{ label: "", ...cell }]]]) for (const [v, data] of [[value], [{ path: "/d" }, value]]) {
    const { html } = tableOn(LOOSE, { [prop]: v }, data);
    same([html.includes("<span>Paid</span>"), html.includes("<img")], [true, false]);
  }
});
test("a child naming no component, or one with markup for an id, writes its id as text", () => {
  const missing = tableOn(LOOSE, { rows: { path: "/d" } }, [[{ child: EVIL }]]).html;
  same([missing.includes("Missing &lt;img"), missing.includes("<img")], [true, false]);
  const id = `">${EVIL}`, loose = { ...LOOSE, catalog: { ...LOOSE.catalog, components: { Table: {}, Badge: {} } } };
  same(tableOn(loose, { rows: [[{ child: id }]] }, {}, id).html.includes("<img"), false);
});
test("the catalog refuses an html in a cell and bound rows, and a component in a cell and a bar still draw", () => {
  const library = { ...LOOSE, catalog };
  for (const [props, data] of [[{ rows: [[{ html: EVIL }]] }], [{ rows: { path: "/d" } }, [["x"]]]]) { const t = tableOn(library, props, data); same([t.html, t.errors.length > 0], ["", true]); }
  const cell = tableOn(library, { rows: [[{ child: "badge" }]] });
  same([cell.html.includes("<span>Paid</span>"), cell.errors], [true, []]);
  const bar = tableOn(library, { columns: [{ label: "A", bar: true }], rows: [["38%"]] }).html;
  same([bar.includes("--w: 100%"), bar.includes(">38%</span>")], [true, true]);
});
// Names every object has from its prototype: none is a component, or a prop.
const INHERITED = ["constructor", "__proto__", "toString"];
test("a component named after an object's own workings is refused, and the rest still draws", () => {
  for (const name of [...INHERITED, "Nope"]) {
    const { html, errors } = tableOn({ ...LOOSE, catalog }, {}, {}, "badge", [{ id: "odd", component: name }]);
    same([html.includes(">x</td>"), errors], [true, [`component odd: ${name} isn't in the catalog`]]);
    assert.throws(() => renderTree([{ id: "root", component: name }], { table: contractOf("table") }), { message: `no contract ${name}` });
    same(K.schemaErrors({ surfaceId: "s", components: [{ id: "odd", component: name }], data: {} }, catalog), [`#odd: ${name} isn't in the catalog`]);
  }
});
test("a bound value or path named after an object's own workings draws as any other text does", () => {
  const at = (props, data) => tableOn({ ...LOOSE, catalog }, props, data);
  for (const name of INHERITED) same([at({ stack: { path: "/d" } }, name), at({ label: { path: "/d" } }, name).html.includes(`aria-label="${name}"`)], [at({ stack: { path: "/d" } }, "nope"), true]);
  for (const name of ["toString", "valueOf", "nope"]) same([R.getAt({}, `/${name}`), R.getAt({ [name]: 1 }, `/${name}`), at({ label: { path: `/${name}` } }).html.includes("<table class=\"w-full\"><")], [undefined, 1, true]);
});
test("a prop named after an object's own workings is refused as any unknown prop is", () => {
  for (const name of [...INHERITED, "nope"]) {
    const node = JSON.parse(`{"id":"odd","component":"Badge","label":"x","${name}":1}`);
    same(K.schemaErrors({ surfaceId: "s", components: [node], data: {} }, catalog), [`#odd: ${name} isn't in the schema.`]);
  }
});
test("a sorted table orders its component cells by their text", () => {
  const html = tableOn({ ...LOOSE, catalog }, { sortable: true, sort: "A", rows: [["Zed"], [{ child: "badge" }], ["Ada"]] }).html;
  const at = ["Ada", "Paid", "Zed"].map((t) => html.lastIndexOf(t));
  same(at, [...at].sort((a, b) => a - b));
});
test("a data path never reaches an object's prototype", () => {
  const data = {};
  for (const p of ["/__proto__/polluted", "/a/__proto__/polluted", "/constructor/prototype/polluted"]) R.setAt(data, p, 1);
  same([{}.polluted, data, R.getAt(data, "/__proto__")], [undefined, {}, undefined]);
  same([R.safePath("/a/b"), R.safePath("/a/prototype")], [true, false]);
});
test("a data path sets and reads the data's own keys", () => {
  const data = {};
  R.setAt(data, "/contact/name", "Ada");
  same([data, R.getAt(data, "/contact/name")], [{ contact: { name: "Ada" } }, "Ada"]);
});
test("the root path replaces and reads the whole data", () => {
  const data = { a: 1 }, self = { a: 1 };
  R.setAt(data, "/", { x: 1 });
  same([data, R.getAt(data, "/")], [{ x: 1 }, { x: 1 }]);
  R.setAt(self, "/", self);
  same(self, { a: 1 }, "by itself");
});
test("the root path refuses a value that isn't an object of safe keys", () => {
  const keep = { a: 1 };
  for (const v of [JSON.parse('{"__proto__":{"p":1},"ok":2}'), { "": 1 }, 3]) R.setAt(keep, "/", v);
  same([JSON.stringify(keep), Object.getPrototypeOf(keep) === Object.prototype], ['{"a":1}', true]);
});
test("a path with no slash isn't the root", () => {
  const keep = { a: 1 };
  R.setAt(keep, "a", { z: 1 });
  same(keep, { a: 1 });
});
test("a Surface reports a root value that isn't an object and keeps its data", () => {
  const errors = [], stand = { catalog, data: { a: 1 }, nodes: new Map(), id: "s", onData() {}, onError(e) { errors.push(...e); }, draw() {} };
  R.Surface.prototype.apply.call(stand, { updateDataModel: { surfaceId: "s", path: "/", value: 3 } });
  same([stand.data, errors.length], [{ a: 1 }, 1]);
});

// A command palette's field and two results, enough of the DOM for the Surface's handlers.
function palette() {
  globalThis.CSS = { escape: String };
  const el = (attrs, textContent = "") => ({ attrs, textContent, hidden: false, dataset: {}, get id() { return attrs.id || ""; }, tagName: attrs.tag || "LI", value: "",
    getAttribute: (k) => attrs[k] ?? null, setAttribute(k, v) { attrs[k] = String(v); }, removeAttribute(k) { delete attrs[k]; }, scrollIntoView() {}, querySelector: () => null, matches: () => false });
  const input = el({ tag: "INPUT" }), options = ["One", "Two"].map((t, i) => Object.assign(el({ role: "option", id: `o${i}`, "aria-selected": "false" }, t), { dataset: { value: t } }));
  const wrap = { dataset: { a2uiNode: "root" }, contains: () => true, querySelector: (s) => (/input|combobox/.test(s) ? input : null), querySelectorAll: (s) => (/option|listbox/.test(s) ? options : []) };
  for (const x of [input, ...options]) x.closest = (s) => (s.includes("data-a2ui-node") ? wrap : s.includes("data-value") && x !== input ? x : null);
  const on = {}, host = { addEventListener(t, f) { (on[t] ||= []).push(f); }, querySelectorAll: (s) => s.includes("[data-value]") ? options : [], querySelector: () => wrap };
  const s = new R.Surface(host, { catalog: {}, contracts: { CommandPalette: read("components/components/command-palette.json") } });
  s.nodes.set("root", { id: "root", component: "CommandPalette" });
  const fire = (t, target, more = {}) => { for (const f of on[t]) f({ target, preventDefault() {}, ...more }); return input.getAttribute("aria-activedescendant"); };
  return { down: () => fire("keydown", input, { key: "ArrowDown" }), type: (v) => { input.value = v; return fire("input", input); }, click: (i) => fire("click", options[i]) };
}
test("a palette's field names the result Down moves to", () => { const p = palette(); same([p.down(), p.down()], ["o0", "o1"]); });
test("a palette's field names no result its filter hides, and names it again when it shows", () => { const p = palette(); p.down(); p.down(); same([p.type("one"), p.type("")], [null, "o1"]); });
test("a palette's field names the result clicked", () => { const p = palette(); p.down(); p.down(); same(p.click(0), "o0"); });
// A password's show key, on stand-ins: what a press and a form being sent leave the field's type and the key's state as.
function password() {
  const field = { type: "password" }, on = {}, attrs = { "aria-pressed": "false", "aria-controls": "p" };
  const key = { ownerDocument: { getElementById: (id) => (id === "p" ? field : null) }, getAttribute: (k) => attrs[k] ?? null, setAttribute(k, v) { attrs[k] = v; }, closest: (s) => (s === "[data-reveal]" ? key : null) };
  R.controls({ addEventListener(t, f) { (on[t] ||= []).push(f); } });
  const fire = (t, target) => { for (const f of on[t]) f({ target }); return [field.type, attrs["aria-pressed"]]; };
  return { press: () => fire("click", key), send: () => fire("submit", { querySelectorAll: () => [key] }) };
}
test("a password's key shows it, and hides it again", () => { const p = password(); same([p.press(), p.press()], [["text", "true"], ["password", "false"]]); });
test("a form being sent hides a password that shows", () => { const p = password(); p.press(); same(p.send(), ["password", "false"]); });
// Menus, on stand-ins read from what the contracts draw: enough of an element for the roles, the popovers and the focus.
function drawn(id, props) { return parsed(render(read(`components/components/${id}.json`), props)); }
function parsed(html) {
  globalThis.CSS = { escape: String };
  const doc = { activeElement: null, on: {}, addEventListener(t, f) { (this.on[t] ||= []).push(f); } }, all = [];
  class El {
    constructor(tag, attrs, parent) { Object.assign(this, { tag, attrs, parentElement: parent, ownerDocument: doc, text: "", open: false }); all.push(this); }
    getAttribute(k) { return this.attrs[k] ?? null; }
    setAttribute(k, v) { this.attrs[k] = String(v); }
    hasAttribute(k) { return k in this.attrs; }
    get dataset() { return { seconds: this.attrs["data-seconds"], option: this.attrs["data-option"], action: this.attrs["data-action"], a2uiNode: this.attrs["data-a2ui-node"] }; }
    get textContent() { return this.text + all.filter((e) => e.parentElement === this).map((e) => e.textContent).join(""); }
    get classList() { return { toggle: (c, on) => { this.hides = on; } }; }
    matches(list) { return list.split(/,\s*/).some((s) => s === ":popover-open" ? this.open : s === ":hover" ? this.hovered : [...s.matchAll(/\[([\w-]+)(?:=([\w-]+))?\]/g)].every(([, k, v]) => k in this.attrs && (v === undefined || this.attrs[k] === v)) && (s.startsWith("[") || s === this.tag)); }
    closest(s) {
      if (s === "[role=toolbar] button[aria-pressed]" && this.tag === "button" && this.hasAttribute("aria-pressed") && this.closest("[role=toolbar]")) return this;
      return this.matches(s) ? this : this.parentElement?.closest(s) ?? null;
    }
    contains(e) { return e === this || Boolean(e?.parentElement && this.contains(e.parentElement)); }
    querySelectorAll(s) { const last = (one) => one.trim().split(/\s+(?![^[]*\])/).at(-1); return all.filter((e) => e !== this && this.contains(e) && e.matches(s.split(/,\s*/).map(last).join(", "))); }
    querySelector(s) { return this.querySelectorAll(s)[0] ?? null; }
    focus() { doc.activeElement = this; fire("focusin", this); }
    hidePopover() { for (const e of all) if (e.open && this.contains(e)) e.open = false; }
    click() { fire("click", this); }
    remove() { all.splice(0, all.length, ...all.filter((e) => !this.contains(e))); }
    dispatchEvent(e) { fire(e.type, this); }
  }
  doc.ownerDocument = doc;
  const fire = (type, target, more = {}) => { let stopped = false; for (const f of doc.on[type] ?? []) f({ target, type, detail: 1, isTrusted: false, preventDefault() { stopped = true; }, ...more }); if (type === "click" && !stopped && target.attrs.popovertarget) { const p = doc.getElementById(target.attrs.popovertarget); if (p.open) p.hidePopover(); else { for (const e of all) if (e.open && !e.contains(target)) e.open = false; p.open = true; } } return doc; };
  doc.getElementById = (i) => all.find((e) => e.attrs.id === i) ?? null;
  doc.querySelectorAll = (s) => all.filter((e) => e.matches(s.trim().split(/\s+(?![^[]*\])/).at(-1)));
  doc.querySelector = (s) => doc.querySelectorAll(s)[0] ?? null;
  let at = new El("div", { "data-a2ui-node": "root" }, null);
  for (const [, close, tag, attrs, text] of html.matchAll(/<(\/)?([a-z]+)((?:\s+[\w-]+(?:="[^"]*")?)*)>([^<]*)/g)) {
    if (close) { at = at.parentElement; continue; }
    at = new El(tag, Object.fromEntries([...attrs.matchAll(/([\w-]+)(?:="([^"]*)")?/g)].map(([, k, v]) => [k, v ?? ""])), at);
    at.text = text;
  }
  globalThis.getComputedStyle = () => ({ direction: "ltr" });
  globalThis.document = doc;
  const item = (name) => all.find((e) => e.tag === "button" && (e.attrs["data-action"] ?? e.textContent) === name);
  const now = () => [doc.activeElement?.attrs["data-action"] ?? doc.activeElement?.textContent, all.filter((e) => e.open).length];
  return { doc, item, fire, now, focus: (name) => item(name).focus(), press: (...keys) => { for (const key of keys) fire("keydown", doc.activeElement, { key }); return now(); }, stops: (type, more) => { let stopped = false; fire(type, doc.activeElement, { ...more, preventDefault() { stopped = true; } }); return stopped; }, checks: () => all.filter((e) => "aria-checked" in e.attrs).map((e) => e.attrs["aria-checked"]) };
}
test("a toolbar keeps the last focused tool as its one Tab stop and skips disabled or hidden tools", () => {
  const m = drawn("toolbar", { label: "Drawing", items: [{ label: "Undo" }, { label: "Redo" }, { label: "", kind: "divider" }, { label: "Grid", kind: "toggle" }, { label: "Save" }] });
  const stops = () => m.doc.querySelectorAll("button").map(b => b.getAttribute("tabindex"));
  m.item("Redo").setAttribute("disabled", "");
  m.item("Save").setAttribute("hidden", "");
  R.controls(m.doc);
  same(stops(), ["0", "-1", "-1", "-1"]);
  m.focus("Undo");
  same(m.press("ArrowRight"), ["Grid", 0]);
  same(stops(), ["-1", "-1", "0", "-1"]);
  same(m.stops("keydown", { key: "Tab" }), false);
  R.controls(m.doc);
  same(stops(), ["-1", "-1", "0", "-1"]);
  same(m.press("ArrowRight"), ["Undo", 0]);
  same(m.press("ArrowLeft"), ["Grid", 0]);
  same(m.press("Home"), ["Undo", 0]);
  same(m.press("End"), ["Grid", 0]);
  m.focus("Undo");
  same(stops(), ["0", "-1", "-1", "-1"]);
  m.item("Undo").setAttribute("disabled", "");
  R.controls(m.doc);
  same(stops(), ["-1", "-1", "0", "-1"]);
  m.item("Grid").setAttribute("disabled", "");
  R.controls(m.doc);
  same(stops(), ["-1", "-1", "-1", "-1"]);
});
test("a shown toolbar skips tools hidden by display or visibility", () => {
  const m = drawn("toolbar", { label: "Drawing", items: [{ label: "Undo" }, { label: "Redo" }, { label: "Grid" }, { label: "Save" }] });
  const bar = m.doc.querySelector("[role=toolbar]");
  bar.checkVisibility = () => true;
  m.item("Undo").checkVisibility = () => false;  // display: none
  m.item("Redo").checkVisibility = options => !(options?.visibilityProperty || options?.checkVisibilityCSS);
  R.controls(m.doc);
  same(m.doc.querySelectorAll("button").map(b => b.getAttribute("tabindex")), ["-1", "-1", "0", "-1"]);
  m.focus("Grid");
  same(m.press("ArrowLeft"), ["Save", 0]);
  same(m.press("ArrowRight"), ["Grid", 0]);
});
test("a hidden ancestor and a visibility change without a resize preserve toolbar access", () => {
  const m = drawn("toolbar", { label: "Drawing", items: [{ label: "Undo" }, { label: "Redo" }] });
  const bar = m.doc.querySelector("[role=toolbar]");
  const stops = () => bar.querySelectorAll("button").map(b => b.getAttribute("tabindex"));
  let hidden = true;
  const visible = options => !hidden || !options?.visibilityProperty;
  bar.checkVisibility = visible;
  m.item("Undo").checkVisibility = visible;
  m.item("Redo").checkVisibility = visible;
  R.controls(m.doc);
  same(stops(), ["0", "-1"]);
  hidden = false;
  m.item("Undo").checkVisibility = () => false;
  // The originating key is outside the bar. Native Tab must run after the repair.
  m.fire("keydown", m.doc, { key: "Tab", preventDefault() { throw Error("Tab was intercepted"); } });
  same(stops(), ["-1", "0"]);
  m.item("Undo").checkVisibility = visible;
  m.item("Redo").checkVisibility = () => false;
  m.fire("keydown", m.doc, { key: "Tab", shiftKey: true });
  same(stops(), ["0", "-1"]);
});
test("arrows leave a focused aria-disabled tool in either direction", () => {
  const m = drawn("toolbar", { label: "Drawing", items: [{ label: "Undo" }, { label: "Redo" }, { label: "Grid" }, { label: "Save" }] });
  m.item("Redo").setAttribute("aria-disabled", "true");
  m.item("Grid").setAttribute("aria-disabled", "true");
  R.controls(m.doc);
  m.focus("Redo");
  same(m.press("ArrowRight"), ["Save", 0]);
  m.focus("Grid");
  same(m.press("ArrowLeft"), ["Undo", 0]);
  same(m.press("ArrowRight"), ["Save", 0]);
});
test("Tab leaves a focused aria-disabled tool and restores the previous stop", async () => {
  const m = drawn("toolbar", { label: "Drawing", items: [{ label: "Undo" }, { label: "Grid" }, { label: "Save" }] });
  const stops = () => m.doc.querySelectorAll("button").filter(b => b.getAttribute("tabindex") === "0").map(b => b.textContent);
  const grid = m.item("Grid"), events = new EventTarget();
  grid.setAttribute("aria-disabled", "true");
  grid.addEventListener = events.addEventListener.bind(events);
  grid.removeEventListener = events.removeEventListener.bind(events);
  R.controls(m.doc);
  for (const shiftKey of [false, true]) {
    const stop = shiftKey ? "Undo" : "Save";
    m.focus(stop);
    m.focus("Grid");
    same(stops(), [stop]);
    same(m.stops("keydown", { key: "Tab", shiftKey }), false);
    same(stops(), []);  // no enabled tool in the path of native Tab
    events.dispatchEvent(new Event("blur"));
    same(stops(), [stop]);
  }
  m.press("Tab");  // the page cancels traversal, so no blur
  await new Promise(resolve => setTimeout(resolve, 0));
  same(stops(), ["Undo"]);
});
test("a disabled toolbar tool sends no Surface action", () => {
  const sent = [], m = drawn("toolbar", { label: "Drawing", items: [{ label: "Grid", kind: "toggle" }, { label: "Undo" }] });
  const surface = new R.Surface(m.doc, { catalog: {}, contracts: { Toolbar: read("components/components/toolbar.json") } }, { onAction: a => sent.push(a.name) });
  surface.nodes.set("root", { id: "root", component: "Toolbar", action: { name: "edit" } });
  m.item("Grid").setAttribute("aria-disabled", "true");
  m.item("Grid").click();
  same(sent, []);
  m.item("Undo").click();
  same(sent, ["edit"]);
});
test("a click leaves an aria-disabled toolbar toggle unchanged", () => {
  const m = drawn("toolbar", { label: "Drawing", items: [{ label: "Grid", kind: "toggle" }] });
  R.controls(m.doc);
  const grid = m.item("Grid");
  grid.click();
  same(grid.getAttribute("aria-pressed"), "true");
  grid.setAttribute("aria-disabled", "true");
  grid.click();
  same(grid.getAttribute("aria-pressed"), "true");
});
test("a Surface redraw gives a new toolbar one Tab stop without focusing it", () => {
  let root = parsed("").doc;
  const host = {
    addEventListener() {},
    set innerHTML(html) { root = parsed(html).doc; },
    querySelector: s => root.querySelector(s),
    querySelectorAll: s => root.querySelectorAll(s),
  };
  const surface = new R.Surface(host, { catalog: {}, contracts: { Toolbar: read("components/components/toolbar.json") } });
  surface.nodes.set("root", { id: "root", component: "Toolbar", label: "Drawing", items: [{ label: "Undo" }, { label: "Redo" }] });
  surface.draw();
  const first = root.querySelector("[role=toolbar]");
  surface.draw();
  assert.notEqual(root.querySelector("[role=toolbar]"), first);
  same(root.querySelectorAll("button").map(b => b.getAttribute("tabindex")), ["0", "-1"]);
  same(root.activeElement, null);
});
test("a heading level the enum doesn't list draws the default", () => {
  const level = (id, v) => /<(h[^ >]*)/.exec(render(read(`components/components/${id}.json`), { id: "x", label: "Open", title: "Sign in", children: [], level: v }))?.[1];
  same(["card", "dialog", "empty-state"].map((id) => [undefined, "2", "7", "3 onclick=alert(1)", ["2"]].map((v) => level(id, v))), Array(3).fill(["h3", "h2", "h3", "h3", "h3"]));
});
test("a wrong code is tied to its cells, which count from 1", () => {
  const cells = (props) => [...render(read("components/components/otp.json"), { id: "x", label: "Code", cells: ["1", "2"], ...props }).matchAll(/<input[^>]*>/g)].map(([t]) => ["aria-label", "aria-invalid", "aria-describedby"].map((k) => new RegExp(`${k}="([^"]*)"`).exec(t)?.[1]));
  same([cells({}), cells({ error: "No match" })], [[["Digit 1", undefined, undefined], ["Digit 2", undefined, undefined]], [["Digit 1", "true", "x-error"], ["Digit 2", "true", undefined]]]);
});
// The catalog the bundle loads, which drops what drawing doesn't read: what the runtime does must need nothing more.
const lean = read("catalogs/dist/nowind.catalog.runtime.json");
test("TagInput drops objects when adding and removing a bound tag", (t) => {
  const css = globalThis.CSS;
  globalThis.CSS = { escape: String };
  t.after(() => { if (css === undefined) delete globalThis.CSS; else globalThis.CSS = css; });
  const on = {}, saved = [];
  const wrap = { dataset: { a2uiNode: "field" }, querySelector: () => null };
  const host = { addEventListener(k, f) { (on[k] ||= []).push(f); }, querySelector: () => wrap };
  const s = new R.Surface(host, lean, { onData: data => saved.push([...data.tags]) });
  s.nodes.set("field", { id: "field", component: "TagInput", tags: { path: "/tags" } });
  s.draw = () => {};
  const input = { tagName: "INPUT", value: " b ", dataset: {}, matches: () => false,
    closest: sel => sel === "[data-a2ui-node]" ? wrap : sel === "input:not([type])" ? input : null };
  const remove = { tagName: "BUTTON", dataset: { remove: "a" }, matches: () => false,
    closest: sel => sel === "[data-a2ui-node]" ? wrap : sel === "[data-remove]" ? remove : null };
  s.data.tags = ["a", { toString: 1 }];
  for (const fn of on.keydown) fn({ target: input, key: "Enter", preventDefault() {} });
  same(s.data.tags, ["a", "b"]);
  s.data.tags = ["a", { toString: 1 }, "b"];
  for (const fn of on.click) fn({ target: remove, preventDefault() {} });
  same(s.data.tags, ["b"]);
  same(saved, [["a", "b"], ["b"]]);
});

// What a redraw around a kept field asks of a node: its parent, its neighbours and its attributes.
const inTree = (node, ...childNodes) => {
  for (const c of childNodes) c.parentNode = node;
  const put = (at) => (...more) => { const all = node.parentNode.childNodes; all.splice(all.indexOf(node) + at, 0, ...more); for (const m of more) m.parentNode = node.parentNode; };
  return Object.assign(node, { childNodes, before: put(0), after: put(1), remove() { const all = node.parentNode.childNodes; all.splice(all.indexOf(node), 1); } });
};
const named = (node, attrs = {}) => Object.defineProperties(node, { attributes: { get: () => Object.entries(attrs).map(([name, value]) => ({ name, value })) }, attrs: { get: () => ({ ...attrs }) },
  getAttribute: { value: (k) => attrs[k] ?? null }, hasAttribute: { value: (k) => k in attrs }, setAttribute: { value: (k, v) => { attrs[k] = v; } }, removeAttribute: { value: (k) => { delete attrs[k]; } } });
// A surface of one component, on a stand-in that makes its fields anew at every draw, as innerHTML does.
function fieldsOn(component, tags, props = {}, type = "text") {
  globalThis.CSS = { escape: String };
  const on = {}, sent = [], root = { activeElement: null };
  let fields = [], gone = false, hidden = "";
  const attrs = {}, fire = (type, target) => { let stopped = false; for (const f of on[type]) if (!stopped) f({ type, target, stopImmediatePropagation() { stopped = true; } }); };
  const box = { moved: false, level: 1, field: {}, wrap: {}, tag: "div" };
  const around = (held) => named({ dataset: { a2uiNode: "root" }, localName: box.tag, closest: () => wrap, querySelectorAll: (s) => held().filter((f) => f.localName === s), querySelector: (s) => (/^\[|^\./.test(s) ? null : held().find((f) => s.split(", ").some((t) => t.startsWith(f.localName))) ?? null) }, { ...box.wrap });
  const wrap = inTree(around(() => fields));
  // What a template makes of the html: the component again, one element deeper when box.level is 2.
  const template = () => {
    const made = gone ? [] : make(), node = around(() => made), content = { querySelector: (s) => (s.startsWith("[data-a2ui-node=") && !gone ? node : null) };
    inTree(content, inTree(node, ...(box.level === 2 ? [inTree(named({ localName: "p" }), ...made)] : made)));
    for (const f of made) f.replaceWith = (kept) => { made[made.indexOf(f)] = kept; box.moved = true; };
    return { content, set innerHTML(_) {} };
  };
  const make = () => tags.map((tag) => inTree(named({ localName: tag, tagName: tag.toUpperCase(), type, value: "Ada Love", disabled: hidden === tag, selectionStart: ["email", "number"].includes(type) ? null : 0, selectionEnd: 0, selectionDirection: "none", dataset: {}, defaultValue: "", matches: () => true,
    closest: (s) => (s === "[data-a2ui-node]" ? wrap : s.split(", ").includes(tag) ? wrap : null),
    getRootNode: () => root, focus() { if (!this.disabled) root.activeElement = this; }, setSelectionRange(a, b, d) { Object.assign(this, { selectionStart: a, selectionEnd: b, selectionDirection: d }); } }, { ...box.field })));
  const el = { addEventListener(t, f) { (on[t] ||= []).push(f); }, ownerDocument: { addEventListener(t, f, { signal }) { (on[t] ||= []).push(f); signal.addEventListener("abort", () => { on[t] = on[t].filter((g) => g !== f); }); }, createElement: template }, replaceChildren(content) { root.activeElement = null; fields = content.querySelector("[data-a2ui-node=").querySelectorAll(tags[0]); }, getRootNode: () => root, contains: (e) => e === el || fields.includes(e), querySelector: (s) => (s.startsWith("[data-a2ui-node=") ? wrap : null), querySelectorAll: () => [], get innerHTML() { return ""; }, set innerHTML(_) { const was = root.activeElement; if (was && was !== el) { if (was.commit) { was.value = was.commit; fire("input", was); } fire("change", was); fire("blur", was); } fields = gone ? [] : make(); wrap.childNodes = fields; for (const f of fields) f.parentNode = wrap; wrap.parentNode = el; el.childNodes = [wrap]; if (was !== el) root.activeElement = null; },
    style: { outline: "" }, removeEventListener(t, f) { on[t] = on[t].filter((g) => g !== f); }, removeAttribute(k) { delete attrs[k]; }, closest: () => ({ dataset: { a2uiNode: "outer" } }),
    hasAttribute: (k) => k in attrs, setAttribute(k, v) { attrs[k] = v; }, focus() { if ("tabindex" in attrs) root.activeElement = this; } };
  const s = new R.Surface(/** @type {any} */ (el), { catalog, contracts: lean.contracts }, { onAction: (a) => sent.push([a.name, a.context]), onError: (e) => assert.fail(e.join()) });
  s.apply({ createSurface: { surfaceId: "s", catalogId: "nowind" } });
  s.apply({ updateDataModel: { surfaceId: "s", path: "/v", value: "Ada" } });
  s.apply({ updateComponents: { surfaceId: "s", components: [JSON.parse(JSON.stringify({ id: "root", component, label: "Name", value: { path: "/v" }, ...props }))] } });
  on.blur ||= [];
  const key = (i, more) => { for (const f of on.keydown) f({ key: "Enter", target: fields[i], preventDefault() {}, ...more }); return sent.splice(0); };
  return { root, key, el, attrs, box, on, fire: (type, i, more) => { for (const f of on[type]) f({ type, target: fields[i], preventDefault() {}, ...more }); }, surface: s, blur: () => fire("blur", el),  data: s.data, type: (i, value) => { fields[i].value = value; fire("input", fields[i]); }, set: (value) => s.apply({ updateDataModel: { surfaceId: "s", path: "/v", value } }), lose() { gone = true; }, hide(tag) { hidden = tag; }, press: (i) => { for (const f of on.click) f({ target: fields[i], preventDefault() {} }); return sent.splice(0); }, at: (i) => fields[i], redraw: () => s.apply({ updateDataModel: { surfaceId: "s", path: "/other", value: 1 } }) };
}
test("a redraw keeps the focus on the same field, with its caret, and takes none it didn't have", () => {
  const f = fieldsOn("TextField", ["input", "input"]), old = f.at(1);
  f.redraw(); same(f.root.activeElement, null);
  f.at(1).focus(); f.at(1).setSelectionRange(1, 3, "backward"); f.redraw();
  const now = f.root.activeElement;
  same([now === f.at(1), now === old, now.selectionStart, now.selectionEnd, now.selectionDirection], [true, false, 1, 3, "backward"]);
});
test("a redraw that takes the focused field away gives the focus to the surface", () => {
  const f = fieldsOn("TextField", ["input"]);
  f.at(0).focus(); f.lose(); f.redraw();
  same([f.root.activeElement === f.el, f.attrs.tabindex, f.el.style.outline], [true, "-1", "none"]);
  f.redraw(); f.blur();  // another redraw, then the window loses the focus: the surface still has it
  same([f.root.activeElement === f.el, f.attrs.tabindex], [true, "-1"]);
  f.root.activeElement = null; f.blur();
  same([f.attrs, f.el.style.outline], [{}, ""]);
});
test("a date half typed when a redraw removes its field keeps the value the browser sends", () => {
  const f = fieldsOn("TextField", ["input"], {}, "date");
  f.at(0).focus(); f.type(0, ""); f.at(0).commit = "2027-01-15"; f.redraw();
  same(f.data.v, "2027-01-15");
});
test("a value set while its field has the focus stays, though removing the field ends its edit", () => {
  const f = fieldsOn("TextField", ["input"]);
  f.at(0).focus(); f.type(0, "Bo"); const typed = f.data.v; f.at(0).value = "Bob"; f.lose(); f.set("Cy");
  same([typed, f.data.v], ["Bo", "Cy"]);
});
test("the field in use is never drawn again: it keeps what is typed in it, and takes a value the data changed", () => {
  const f = fieldsOn("TextField", ["input"]), old = f.at(0);
  old.focus(); f.type(0, "Ada!"); old.value = "Ada!?"; old.setSelectionRange(2, 2, "none"); let set = 0; old.setSelectionRange = () => { set++; }; f.redraw();
  const kept = [f.at(0) === old, f.root.activeElement === old, old.value, set]; f.set("Bo");
  same([kept, f.at(0) === old, old.value, set], [[true, true, "Ada!?", 0], true, "Bo", 1]);
});
test("a field whose surroundings changed moves into them, and keeps its focus and its caret", () => {
  const f = fieldsOn("TextField", ["input"]), old = f.at(0);
  old.focus(); old.setSelectionRange(1, 3, "none"); f.box.level = 2; f.redraw();
  same([f.box.moved, f.at(0) === old, f.root.activeElement === old, old.selectionStart, old.selectionEnd], [true, true, true, 1, 3]);
});
test("a slider being dragged is never drawn again, also where it has no focus, and is once it is let go", () => {
  for (const end of ["pointerup", "pointercancel"]) {
    const f = fieldsOn("Slider", ["input"], { min: 0, max: 9 }, "range"), old = f.at(0), before = [f.on.pointerup, f.on.pointercancel];
    f.fire("pointerdown", 0); f.redraw(); const during = f.at(0) === old; f.fire(end, 0); f.redraw();
    same([before, during, f.at(0) === old, f.on.pointerup, f.on.pointercancel], [[undefined, undefined], true, false, [], []]);  // the document holds no surface
  }
});
test("the field in use and what it is in take their new attributes and neighbours", () => {
  const f = fieldsOn("TextField", ["input", "button"]), old = f.at(0), wrap = old.parentNode, button = f.at(1);
  old.focus(); old.setAttribute("class", "was"); old.setAttribute("required", ""); wrap.setAttribute("hidden", ""); Object.assign(f.box, { field: { class: "now", value: "x" }, wrap: { title: "new" } }); f.redraw();
  same([old.attrs, wrap.attrs, wrap.childNodes.length, wrap.childNodes[0] === old, wrap.childNodes[1] === button], [{ class: "now" }, { title: "new" }, 2, true, false]);
});
test("a field of another type, or one with no value to show, is drawn again", () => {
  const other = fieldsOn("TextField", ["input"]), was = other.at(0); was.focus(); was.type = "password"; other.redraw();
  const box = fieldsOn("CheckBox", ["input"], { value: undefined, checked: { path: "/c" } }, "checkbox"), check = box.at(0); check.focus(); box.redraw();
  const free = fieldsOn("TagInput", ["input"], { value: undefined, tags: { path: "/tags" } }), tag = free.at(0); tag.focus(); free.redraw();
  same([other.at(0) === was, box.at(0) === check, free.at(0) === tag], [false, false, false]);
});
test("a replacement email or number takes the caret at the end", () => {
  for (const type of ["email", "number"]) {
    const f = fieldsOn("TextField", ["input"], {}, type), was = f.at(0);
    was.type = "text"; was.focus();
    f.redraw();
    const field = f.root.activeElement;
    same([field === was, field.type, field.selectionStart, field.selectionEnd], [false, type, field.value.length, field.value.length]);
  }
});
test("an accordion closes when its literal changes, but a repeat preserves a manual opening", () => {
  const f = fieldsOn("TextField", ["input"]), field = f.at(0), wrap = field.parentNode;
  wrap.localName = f.box.tag = "details";
  const node = f.surface.nodes.get("root");
  node.open = true;
  f.box.wrap.open = "";
  field.focus(); f.redraw();
  node.open = false;
  delete f.box.wrap.open;
  f.redraw();
  same(wrap.hasAttribute("open"), false);
  wrap.setAttribute("open", "");
  f.redraw();
  same(wrap.hasAttribute("open"), true);
});
test("an accordion or a dialog a person opened stays open around the field in use, and the data closes one it opened", () => {
  const open = (props, tag = "details") => { const f = fieldsOn("TextField", ["input"]), wrap = f.at(0).parentNode; f.at(0).focus(); f.surface.nodes.set("root", { ...f.surface.nodes.get("root"), ...props }); wrap.localName = f.box.tag = tag; wrap.setAttribute("open", ""); f.redraw(); return "open" in wrap.attrs; };
  same([open({}), open({ open: { path: "/open" } }), open({}, "dialog")], [true, false, true]);
});
test("a value of its own sent again shows again over what was typed, and not in a redraw", () => {
  const f = fieldsOn("TextField", ["input"], { value: "Ada" }), old = f.at(0), node = { id: "root", component: "TextField", label: "Name", value: "Ada" };
  old.focus(); f.type(0, "Ada!"); f.redraw(); const typed = old.value; f.surface.apply({ updateComponents: { surfaceId: "s", components: [node] } });
  same([typed, old.value, f.at(0) === old], ["Ada!", "Ada", true]);
  f.type(0, "Ada?"); f.surface.apply({ updateComponents: { surfaceId: "s", components: [node] } });  // the same object, as an app that keeps its tree sends it
  same(old.value, "Ada");
});
test("a composer empties after its action redraws around the box", () => {
  const f = fieldsOn("Composer", ["textarea", "button"], { label: undefined, models: ["m"], model: "m", action: { name: "send", context: { text: { path: "/v" } } } });
  const box = f.at(0), send = f.at(1), up = send.closest, sent = [];
  box.focus(); f.type(0, "hi");
  send.closest = (s) => s === '[data-when="text"]' ? send : up(s);
  f.surface.onAction = (a) => { sent.push(a.context.text); f.redraw(); send.closest = () => null; };
  f.press(1);
  same([sent, box.value, f.data.v], [["hi"], "", ""]);
});
test("a composed word ends when its field moves or leaves during a redraw", () => {
  for (const move of [true, false]) {
    const f = fieldsOn("TextField", ["input"]), old = f.at(0);
    old.focus(); f.type(0, "か"); f.fire("compositionstart", 0); f.set("app");
    if (move) f.box.level = 2; else f.lose();
    f.redraw();
    if (move) same(old.value, "app");
    same([!!f.surface._composed, !!f.surface._waits], [false, false]);
  }
});
test("a composer whose value isn't bound empties at each message it sends", () => {
  const f = fieldsOn("Composer", ["textarea", "button"], { label: undefined, value: undefined, models: ["m"], model: "m", action: { name: "send" } }), box = f.at(0), left = [];
  box.focus();
  for (const word of ["hi", "yo"]) { f.type(0, word); const send = f.at(1), up = send.closest; send.closest = (s) => (s === '[data-when="text"]' ? send : up(s)); f.press(1); left.push(box.value); }
  same([left, f.at(0) === box], [["", ""], true]);
});
test("a field in use that is hidden, or is in an accordion that closes, gives the focus to the surface", () => {
  const closing = (f) => { const up = f.closest; f.closest = (s) => (s === "details:not([open])" ? { querySelector: () => null } : up(s)); };
  same([() => {}, (f) => { f.checkVisibility = () => false; }, closing].map((hide) => { const f = fieldsOn("TextField", ["input"]); f.at(0).focus(); hide(f.at(0)); f.redraw(); return f.root.activeElement === f.el; }), [false, true, true]);
});
test("a field in use bound elsewhere takes what is there, and what was typed isn't written to it", () => {
  const f = fieldsOn("TextField", ["input"]), old = f.at(0);
  old.focus(); f.type(0, "Ada!"); f.surface.apply({ updateComponents: { surfaceId: "s", components: [{ id: "root", component: "TextField", label: "Name", value: { path: "/b" } }] } });
  same([f.at(0) === old, old.value, f.data.b], [true, "", ""]);
});
test("a value that goes away leaves the field in use as a new one, and what was typed isn't written back", () => {
  const f = fieldsOn("TextField", ["input"]), old = f.at(0);
  old.focus(); f.type(0, "Ada!"); f.surface.apply({ updateDataModel: { surfaceId: "s", path: "/", value: {} } });
  same([f.at(0) === old, old.value, f.surface.data.v], [true, "", ""]);
});
test("a level the data changes moves its slider while it is in use, and one a person sets stays", () => {
  const f = fieldsOn("Composer", ["input"], { label: undefined, value: undefined, models: ["m"], levels: ["a", "b", "c"], level: { path: "/v" } }, "range"), old = f.at(0);
  f.set("a"); const now = f.at(0); now.dataset.bind = "level"; now.focus(); now.value = "1"; f.type(0, "1"); const set = [f.data.v, now.value]; f.redraw(); const kept = now.value; f.set("c");
  same([set, kept, f.at(0) === now, now.value, old === now], [["b", "1"], "1", true, 2, false]);
});
test("two props of one field are both drawn", () => {
  const f = fieldsOn("CheckBox", ["input"], { value: undefined, checked: true, indeterminate: true }, "checkbox"), first = [f.at(0).checked, f.at(0).indeterminate];
  f.redraw(); same([first, [f.at(0).checked, f.at(0).indeterminate]], [[true, true], [true, true]]);
});
test("the change sent as a field is left tells an app nothing its input didn't", () => {
  const f = fieldsOn("TextField", ["input"]); let told = 0; f.surface.onData = () => { told++; };
  f.at(0).focus(); f.type(0, "Bo"); f.fire("change", 0); const once = told; f.at(0).value = "Cy"; f.fire("change", 0);
  same([once, told, f.data.v], [1, 2, "Cy"]);
  const g = fieldsOn("TextField", ["input"]); told = 0; g.surface.onData = () => { told++; g.surface.apply({ updateComponents: { surfaceId: "s", components: [JSON.parse(JSON.stringify(g.surface.nodes.get("root")))] } }); };
  g.at(0).focus(); g.type(0, "Bo"); g.fire("change", 0); same(told, 1);  // an app that answers with its components sent again
});
test("a value the data changes while a word is composed waits for the word's end", async () => {
  const f = fieldsOn("TextField", ["input"]), old = f.at(0);
  old.focus(); f.type(0, "か"); f.fire("compositionstart", 0); f.set("app"); const during = old.value; f.fire("compositionend", 0); await new Promise((done) => setTimeout(done, 5));
  same([during, old.value, f.at(0) === old], ["か", "app", true]);
});
test("a change an app makes from the blur a redraw sends is drawn after it, and not inside it", () => {
  const f = fieldsOn("TextField", ["input", "button"]); let inside = 0, most = 0;
  const draws = Object.getOwnPropertyDescriptor(f.el, "innerHTML"), log = [];
  Object.defineProperty(f.el, "innerHTML", { get: draws.get, set(v) { most = Math.max(most, ++inside); draws.set.call(this, v); inside--; log.push("drawn"); } });
  f.at(1).focus(); f.on.blur.push(() => { f.on.blur.length = 0; f.set("Bo"); }); f.redraw();
  same([most, log.length, f.at(0).value], [1, 2, "Bo"]);
});
test("a surface deleted or started again under the focus takes it", () => {
  for (const message of [{ deleteSurface: { surfaceId: "s" } }, { createSurface: { surfaceId: "s", catalogId: "nowind" } }]) {
    const f = fieldsOn("TextField", ["input"]); f.at(0).focus(); f.lose(); f.surface.apply(message); same(f.root.activeElement === f.el, true);
  }
});
test("a composer's box takes the focus from a Send that is gone, and the Enter that ends a composed word doesn't send", () => {
  const f = fieldsOn("Composer", ["textarea", "button"], { label: undefined, models: ["a", "b"] }); f.at(1).focus(); f.hide("button"); f.redraw();
  let sent = 0; const box = f.at(0); box.closest = (s) => (s === "[data-a2ui-node]" ? { dataset: {}, querySelector: () => ({ hidden: false, click() { sent++; } }) } : null);
  const went = [{ isComposing: true }, { keyCode: 229 }, {}].map((more) => { f.on.keydown.at(-1)({ key: "Enter", target: box, preventDefault() {}, ...more }); return sent; });
  same([f.root.activeElement?.localName, went], ["textarea", [0, 0, 1]]);
});
test("a number half typed isn't a value, stays while its data does, and gives way when the data changes", () => {
  const f = fieldsOn("NumberField", ["input"], { min: 0, max: 99 }, "number"); f.set(5); const old = f.at(0), now = () => [f.at(0) === old, old.value, f.data.v];
  old.focus(); old.validity = { badInput: true }; f.type(0, ""); const typed = now(); f.redraw(); const kept = now(); f.set(42);
  same([typed, kept, now()], [[true, "", 5], [true, "", 5], [true, 42, 42]]);
});
test("a redraw gives the focus of a date to the surface", () => {
  const f = fieldsOn("TextField", ["input"], {}, "date"); f.at(0).focus(); f.type(0, ""); f.redraw(); same(f.root.activeElement === f.el, true);
});
test("Enter in a field sends its action with the value typed, and not while a word is composed, in a text area or without an action", () => {
  const action = { name: "go", context: { name: { path: "/v" } } }, went = [["go", { name: "Ada" }]];
  const f = fieldsOn("TextField", ["input"], { action });
  same([f.key(0), f.key(0, { isComposing: true }), f.key(0, { keyCode: 229 }), f.key(0, { key: "a" }), fieldsOn("TextField", ["input"]).key(0), fieldsOn("TextArea", ["textarea"]).key(0)], [went, [], [], [], [], []]);
});
test("the key that shows a password doesn't send its field's action", () => {
  const f = fieldsOn("PasswordField", ["input", "button"], { action: { name: "go" } });
  same([f.press(1), f.key(1), f.key(0)], [[], [], [["go", {}]]]);
});
const FILES = [["New", {}], ["Export", {}], ["PNG", { under: "Export" }], ["PDF", { under: "Export" }]].map(([label, o]) => ({ menu: "File", label, ...o }));
const VIEW = [["Grid", { check: "checkbox", checked: true }], ["Fit", { check: "radio", group: true }], ["Full", { check: "radio", checked: true }]].map(([label, o]) => ({ menu: "View", label, ...o }));
function menubar(more) {
  const m = drawn("menubar", { id: "m", label: "Editor", options: [...FILES, ...VIEW], ...more });
  R.controls(m.doc);
  m.focus("File");
  return m;
}
test("a menu's keys move through its items, and a letter finds one", () => { const m = menubar(); same([m.press("ArrowDown"), m.press("ArrowUp"), m.press("Home"), m.press("e")].map(([at]) => at), ["New", "Export", "New", "Export"]); });
test("Right opens a submenu and Left closes it, back on its item", () => { const m = menubar(); same([m.press("ArrowDown", "End", "ArrowRight"), m.press("ArrowLeft")], [["PNG", 2], ["Export", 1]]); });
test("Escape closes one menu at a time and gives the focus back", () => { const m = menubar(); same([m.press("ArrowDown", "End", "ArrowRight", "Escape"), m.press("Escape")], [["Export", 1], ["File", 0]]); });
test("in a menubar Left and Right move between menus, from a submenu too", () => { const m = menubar(); same([m.press("ArrowRight"), m.press("ArrowLeft"), m.press("ArrowDown", "End", "ArrowRight", "ArrowRight"), m.press("ArrowRight")], [["View", 0], ["File", 0], ["Grid", 1], ["New", 1]]); });
test("choosing an item closes its menus and gives the focus back", () => { const m = menubar(); m.press("ArrowDown", "End", "ArrowRight"); m.item("PNG").click(); same(m.now(), ["File", 0]); });
test("Space checks an item and leaves the menu open", () => { const m = menubar(); m.focus("View"); same([m.press("ArrowDown", " "), m.checks()], [["Grid", 1], ["false", "false", "true"]]); });
test("a choice clears the others between the same rules, and no other check", () => { const m = menubar(); m.focus("View"); m.press("ArrowDown", "ArrowDown", " "); same(m.checks(), ["true", "true", "false"]);
  const two = drawn("action-menu", { id: "m", label: "Sort", options: [{ label: "Name", check: "radio", checked: true }, { label: "Date", check: "radio" }, { label: "Up", check: "radio", checked: true, group: true }, { label: "Down", check: "radio" }] });
  R.controls(two.doc); two.item("Date").click(); same(two.checks(), ["false", "true", "true", "false"]); });
test("a press on an item whose submenu is open keeps it open", () => { const m = menubar(); m.press("ArrowDown", "End", "ArrowRight"); m.fire("click", m.item("Export"), { isTrusted: true }); same(m.now()[1], 2); });
test("Tab closes the menus and goes on from the button that opened them", () => {
  const m = menubar(); m.press("ArrowDown", "End", "ArrowRight");
  same([m.stops("keydown", { key: "Tab" }), m.now()], [false, ["File", 0]]);
  m.item("File").click(); same([m.now(), m.press("Tab")], [["File", 1], ["File", 0]]);
});
test("a key held since before its menu opened presses no item, and a new press does", () => {
  for (const key of ["Enter", " "]) {
    const m = menubar(), stops = (type, repeat) => m.stops(type, { key, repeat });
    m.press("ArrowDown"); m.fire("keyup", m.item("New"), { key: "ArrowDown" });
    same([stops("keydown", true), stops("keyup"), stops("keydown", false), stops("keydown", true), key === " " && stops("keyup")], [true, key === " ", false, false, false], key);
  }
});
test("Space presses an item whatever other key comes up first", () => {
  for (const other of ["ArrowDown", "n", "Enter", "Shift"]) {
    const m = menubar(); m.press("ArrowDown");
    same([m.stops("keydown", { key: " " }), m.stops("keyup", { key: other }), m.stops("keyup", { key: " " })], [false, false, false], other);
  }
});
test("Enter held on an item chooses it once", () => {
  const m = menubar(); m.press("ArrowDown", "Enter"); m.item("New").click();
  m.press("ArrowDown");  // open again, on the same item
  assert.equal(m.stops("keydown", { key: "Enter", repeat: true }), true);
});
test("an empty option draws a plain item", () => same(menu({ options: [null, undefined, { label: "A" }] }).map((o) => o.role), ["menuitem", "menuitem", "menuitem"]));

// Separate event targets let the pointer finish outside the area. Use real listener cancellation.
function contextArea() {
  const doc = new EventTarget(), area = new EventTarget(), popup = new EventTarget(), opened = [];
  doc.defaultView = Object.assign(new EventTarget(), { innerWidth: 800, innerHeight: 600 });
  doc.getElementById = (id) => id === "actions" ? popup : null;
  Object.assign(area, { ownerDocument: doc, isConnected: true, dataset: { contextMenu: "actions" },
    closest: (s) => s === "[data-context-menu]" ? area : null, getBoundingClientRect: () => ({ left: 10, top: 20, width: 100, height: 80 }), focus() { doc.activeElement = area; } });
  const item = { focus() { doc.activeElement = item; opened.push([popup.style.left, popup.style.top]); } }, toggled = (type, newState) => popup.dispatchEvent(Object.assign(new Event(type), { newState }));
  Object.assign(popup, { ownerDocument: doc, style: {}, isConnected: true, offsetWidth: 80, offsetHeight: 80, open: false, matches: () => popup.open, contains: (e) => e === item,
    showPopover() { toggled("beforetoggle", "open"); popup.open = true; opened.push("show"); }, hidePopover() { popup.open = false; },
    querySelector: () => item });
  R.controls(area);
  const send = (target, type, props) => target.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), props));
  const press = (button = 2, buttons = 2) => send(area, "contextmenu", { button, buttons, clientX: 34, clientY: 56 });
  const release = (button = 2, buttons = 0) => send(doc, "pointerup", { button, buttons });
  return { doc, area, popup, opened, send, press, release, toggled };
}
test("a context menu waits for release and opens just once at the press", () => {
  for (const [button, buttons] of [[2, 2], [0, 1]]) {
    const { opened, press, release } = contextArea();
    assert.equal(press(button, buttons), false);
    assert.deepEqual(opened, []);
    release(button); release(button);
    assert.deepEqual(opened, ["show", ["34px", "56px"]]);
  }
});
test("a context menu that closes gives its area the focus, unless something else has it", () => {
  const elsewhere = {};
  for (const [at, to] of [[undefined, "area"], [null, "area"], [elsewhere, "elsewhere"]]) {
    const { doc, area, press, toggled } = contextArea();
    press(2, 0);
    if (at !== undefined) doc.activeElement = at;  // else its item has it still
    toggled("toggle", "closed");
    assert.equal(doc.activeElement === area ? "area" : doc.activeElement === elsewhere ? "elsewhere" : "lost", to);
  }
});
test("a choice in a context menu gives its area the focus where a click focuses no button", () => {
  const { doc, area, popup, press, send, toggled } = contextArea();
  press(2, 0);
  doc.activeElement = null;
  area.closest = (s) => (s.startsWith("[role=menuitem]") ? { hasAttribute: () => false, getAttribute: () => null, closest: () => ({ closest: () => popup }) } : null);
  send(area, "click"); toggled("toggle", "closed");
  same([popup.open, doc.activeElement === area], [false, true]);
});
test("a context menu a button opens next is placed by its classes, and its area no longer waits for the focus", () => {
  const { doc, area, popup, press, toggled } = contextArea();
  press(2, 0);
  same([popup.style.left, popup.style.inset], ["34px", "auto"]);
  popup.showPopover(); toggled("toggle", "closed");
  same([popup.style, doc.activeElement === area], [{ margin: "", inset: "", left: "", top: "" }, false]);
});
test("a right-click while a button's menu is open takes the menu from the button first", () => {
  const { popup, press } = contextArea(); let hidden = 0;
  popup.open = true; popup.hidePopover = () => { hidden++; popup.open = false; };
  press(2, 0);
  assert.equal(hidden, 1);
});
test("the Menu key on an open menu's item keeps the menu, and the browser's own doesn't come", () => {
  const { area, popup, opened, send } = contextArea();
  popup.ownerDocument = area.ownerDocument;
  area.closest = (s) => (s.startsWith("[role=menuitem]") ? { closest: (q) => (q === "[popover]" ? popup : null) } : null);
  assert.equal(send(area, "keydown", { key: "ContextMenu" }), false);
  assert.equal(send(popup, "contextmenu"), false);
  assert.deepEqual(opened, []);
});
test("a cancelled press or a removed area leaves no context menu waiting", () => {
  for (const type of ["pointercancel", "pointerdown", "mousedown", "contextmenu", "keydown", "blur", "removed", "other button"]) {
    const { doc, area, opened, press, release, send } = contextArea();
    press();
    if (type === "removed") area.isConnected = false;
    else if (type === "other button") release(0);
    else send(type === "blur" ? doc.defaultView : doc, type);
    release();
    assert.deepEqual(opened, [], type);
  }
});
test("a released pointer opens immediately and context keys open at the centre", () => {
  const { opened, press, send } = contextArea();
  press(2, 0);
  assert.deepEqual(opened, ["show", ["34px", "56px"]]);
  for (const key of ["ContextMenu", "F10"]) {
    const m = contextArea();
    assert.equal(send(m.area, "keydown", { key, shiftKey: key === "F10" }), false);
    assert.deepEqual(m.opened, ["show", ["60px", "60px"]]);
  }
});

test("the Menu key consumes a follow-up contextmenu in its popup until the next gesture", () => {
  for (const end of ["contextmenu", "beforetoggle", "pointerdown", "keydown", "blur"]) {
    const { area, doc, popup, send, opened } = contextArea();
    send(area, "keydown", { key: "ContextMenu" });
    if (end === "beforetoggle") send(popup, end);
    else if (end !== "contextmenu") send(end === "blur" ? doc.defaultView : doc, end);
    assert.equal(send(popup, "contextmenu"), end !== "contextmenu", end);
    assert.equal(send(popup, "contextmenu"), true);
    assert.deepEqual(opened, ["show", ["60px", "60px"]]);
  }
});
test("a Control-click releases the primary button even when the menu reports a secondary click", () => {
  const { area, opened, send, release } = contextArea();
  send(area, "contextmenu", { button: 2, buttons: 1, ctrlKey: true, clientX: 11, clientY: 22 });
  release(0);
  assert.deepEqual(opened, ["show", ["11px", "22px"]]);
});

test("holding the Menu key keeps its follow-up event covered", () => {
  const { area, doc, popup, send } = contextArea();
  send(area, "keydown", { key: "ContextMenu" });
  send(doc, "keydown", { key: "ContextMenu", repeat: true });
  assert.equal(send(popup, "contextmenu"), false);
});
test("a held context key opens its menu once, and its repeats do nothing else", () => {
  for (const key of ["ContextMenu", "F10"]) {
    const { area, doc, popup, opened, send } = contextArea(), props = { key, shiftKey: key === "F10" };
    send(area, "keydown", props);
    for (let i = 0; i < 3; i++) { assert.equal(send(doc, "keydown", { ...props, repeat: true }), false); send(area, "keydown", { ...props, repeat: true }); }
    assert.deepEqual(opened, ["show", ["60px", "60px"]]);
    assert.equal(send(popup, "contextmenu"), false);
  }
});
test("a key held through a right-click doesn't cancel the menu, and a new key press does", () => {
  for (const repeat of [true, false]) {
    const { doc, opened, press, release, send } = contextArea();
    press();
    assert.equal(send(doc, "keydown", { key: "a", repeat }), true);
    release();
    assert.deepEqual(opened, repeat ? ["show", ["34px", "56px"]] : []);
  }
});
test("a right-click while holding another button opens after the last release, in any order", () => {
  for (const [other, bit] of [[0, 1], [1, 4], [3, 8], [4, 16]]) for (const [first, left, last] of [[2, bit, other], [other, 2, 2]]) for (const between of [true, false]) {
    const { opened, press, release } = contextArea(), name = `${other}: ${last} last, ${between ? "with" : "no"} pointerup between`;
    press(2, 2 | bit);
    if (between) release(first, left);
    assert.deepEqual(opened, [], name);
    release(last); release(last);
    assert.deepEqual(opened, ["show", ["34px", "56px"]], name);
  }
});
test("a button pressed after the right one cancels the menu, with Control held too", () => {
  for (const ctrlKey of [false, true]) {
    const { area, doc, opened, send, release } = contextArea();
    send(area, "contextmenu", { button: 2, buttons: 2, ctrlKey, clientX: 34, clientY: 56 });
    send(doc, "mousedown", { button: 0, buttons: 3 });
    release(2, 1); release(0);
    assert.deepEqual(opened, []);
  }
});

test("a Surface's menu keeps a check in its options and sends it with the action, and opening a submenu sends nothing", () => {
  const options = [{ label: "Grid", check: "checkbox" }, { label: "Export" }, { label: "PNG", under: "Export" }], sent = [];
  const m = drawn("action-menu", { id: "m", label: "More", options });
  const s = new R.Surface(m.doc, { catalog: {}, contracts: { ActionMenu: read("components/components/action-menu.json") } }, { onAction: (a) => sent.push(a.context) });
  s.nodes.set("root", { id: "root", component: "ActionMenu", options, action: { name: "did" } });
  m.item("Export").click(); m.item("Grid").click();
  same([options[0].checked, sent], [true, [{ value: "Grid", checked: true }]]);
});
test("a button that names a menu but opens none still sends its action", () => {
  const sent = [], m = drawn("text-trigger", { label: "More", popup: "menu" });
  const s = new R.Surface(m.doc, { catalog: {}, contracts: { TextTrigger: read("components/components/text-trigger.json") } }, { onAction: (a) => sent.push(a.name) });
  s.nodes.set("root", { id: "root", component: "TextTrigger", action: { name: "did" } });
  m.item("More").click();
  same([m.item("More").attrs["aria-haspopup"], sent], ["menu", ["did"]]);
});
test("a menu's option goes under the one it names, and one that names nothing or a check stays", () => same(menu({ options: [{ label: "A" }, { label: "B", under: "A" }, { label: "C", under: "Z" }, { label: "D", check: "checkbox" }, { label: "E", under: "D" }] }).map((o) => [o.label, o.items?.map((i) => i.label)]), [["A", ["B"]], ["C", undefined], ["D", undefined], ["E", undefined]]));
test("a check that is neither kind is no check, whatever its name", () => same(menu({ options: [{ label: "A", check: "constructor", checked: true }, { label: "B", check: "radio" }, { label: "C", check: "Radio" }] }).map((o) => [o.role, o.state]), [["menuitem", undefined], ["menuitemradio", "false"], ["menuitem", undefined]]));
// A toast in a Surface: what is left of it, and what was sent, as its clock runs.
function toast(props) {
  mock.timers.enable({ apis: ["setInterval"] });
  const node = { id: "root", component: "Toast", message: "Copied", ...props }, sent = [], m = drawn("toast", node);
  const s = new R.Surface(m.doc, { catalog: {}, contracts: { Toast: read("components/components/toast.json") } }, { onAction: (a) => sent.push(a.name) });
  s.nodes.set("root", node);
  s.draw();
  const box = m.doc.querySelector("[data-message], [role=status]");
  return { s, m, box, sent, there: () => m.doc.querySelector("[role=status]") !== null, after: (seconds) => mock.timers.tick(seconds * 1000), end: () => mock.timers.reset() };
}
test("a toast with seconds closes when they have passed, and stays closed in a redraw", () => {
  const t = toast({ seconds: 5 });
  try { t.after(4); const before = t.there(); t.after(1); t.s.draw(); same([before, t.there(), t.m.doc.innerHTML], [true, false, ""]); } finally { t.end(); }
});
test("a toast's time stands still under the pointer, and a redraw doesn't start it again", () => {
  const t = toast({ seconds: 5 });
  try { t.after(4); t.box.hovered = true; t.after(10); const held = t.there(); t.box.hovered = false; t.s.draw(); t.after(1); same([held, t.there()], [true, false]); } finally { t.end(); }
});
test("a toast that closed shows again when it is sent again, the same message as before", () => {
  const t = toast({ seconds: 5 }), node = t.s.nodes.get("root"), errors = [];
  try {
    Object.assign(t.s, { catalog, onError: (e) => errors.push(...e) });
    t.after(5); const closed = !t.there(); t.s.draw(); const empty = t.m.doc.innerHTML;
    t.s.apply({ updateComponents: { surfaceId: "s", components: [node] } });
    same([closed, empty, /Copied/.test(t.m.doc.innerHTML), errors, Object.keys(node).filter((k) => k.startsWith("_"))], [true, "", true, [], []]);
  } finally { t.end(); }
});
test("a toast's close button closes it and sends nothing; its action sends and closes it", () => {
  const press = (i) => { const t = toast({ closable: true, actionLabel: "Undo", action: { name: "undo" } }); try { t.m.doc.querySelectorAll("[type=button]")[i].click(); return [t.there(), t.sent]; } finally { t.end(); } };
  same([press(1), press(0)], [[false, []], [false, ["undo"]]]);
});
test("a toast is closed before its action is sent, so a redraw or the toast sent again finds it so", () => {
  const press = (handle) => { const t = toast({ actionLabel: "Undo", action: { name: "undo" } }); Object.assign(t.s, { catalog, onAction: () => handle(t.s) }); try { t.m.doc.querySelectorAll("[type=button]")[0].click(); return t.m.doc.innerHTML; } finally { t.end(); } };
  const again = press((s) => s.apply({ updateComponents: { surfaceId: "s", components: [{ id: "root", component: "Toast", message: "Restored" }] } }));
  same([press((s) => s.draw()), /Restored/.test(again)], ["", true]);
});
test("a toast with 0 seconds stays beside one that closes", () => {
  const t = toast({ seconds: 0 }), all = t.m.doc.querySelectorAll, gone = [];
  const other = { closest: () => ({ dataset: { a2uiNode: "b" } }), matches: () => false, remove() { gone.push("b"); } };
  t.m.doc.querySelectorAll = (s) => [...all(s), ...(s === "[data-seconds]" && !gone.length ? [other] : [])];
  t.s.nodes.set("b", { id: "b", component: "Toast", seconds: 5 });
  try { t.s.draw(); t.after(6); same([t.there(), gone, t.s._clock], [true, ["b"], null]); } finally { t.end(); }
});
test("a deleted surface stops its toasts' clock", () => {
  const t = toast({ seconds: 5 }), ran = Boolean(t.s._clock);
  t.m.doc.querySelectorAll = () => (t.m.doc.innerHTML ? [t.box] : []);
  try { t.s.catalog = catalog; t.s.apply({ deleteSurface: { surfaceId: "s" } }); same([ran, t.s._clock], [true, null]); } finally { t.end(); }
});
// A range slider's two inputs on stand-ins, and what each move leaves: the values, the fill and what is printed.
function range(low, high, out = []) {
  const style = {}, on = {}, print = { low: {}, high: {} }, inputs = [low, high].map((v) => ({ value: String(v), min: "0", max: "200", style: {} }));
  out.push(...inputs);
  const pair = { dataset: { unit: "€" }, querySelectorAll: () => inputs, style: { setProperty(k, v) { style[k] = v; } }, closest: () => ({ querySelector: (s) => print[s.slice(6, -1)] }) };
  R.controls({ addEventListener(t, f) { (on[t] ||= []).push(f); } });
  for (const i of inputs) i.closest = (s) => (s === ".range-pair" ? pair : null);
  return (i, v) => { inputs[i].value = String(v); for (const f of on.input) f({ target: inputs[i] }); return [inputs.map((x) => x.value), style["--lo"], style["--span"], print.low.textContent, print.high.textContent]; };
}
test("a range slider's handle stops at the other, and the fill and the values follow", () => { const move = range(40, 100); same([move(0, 150), move(1, 180), move(1, 20)], [[["100", "100"], "50%", "0%", "€100", "€100"], [["100", "180"], "50%", "40%", "€100", "€180"], [["100", "100"], "50%", "0%", "€100", "€100"]]); });
test("a range slider's handles at one end can be parted: the one with room lies on top", () => { const inputs = []; const move = range(0, 0, inputs); const top = () => inputs.map((x) => x.style.zIndex ?? ""); move(1, 0); const start = top(); move(1, 200); move(0, 200); same([start, top()], [["", "3"], ["3", ""]]); });
test("a range's fill starts at the low value and ends at the high one, inside the track", () => same([span({ low: 80, high: 240, max: 400 }), span({ low: -5, high: 500, min: 20, max: 220 }), span({ low: 60, high: 40 })].map((x) => x.style), ["--lo: 20%; --span: 40%", "--lo: 0%; --span: 100%", "--lo: 60%; --span: 0%"]));
test("a navigation menu's items go through menu as options do", () => same(menu({ items: [{ label: "A" }, { label: "B", under: "A" }] }).map((o) => [o.label, o.items?.map((i) => i.label)]), [["A", ["B"]]]));
// Pictures over what they cover, on stand-ins: which are left once controls runs, and after one more fails.
test("a picture that can't load is taken away, before controls ran or after", () => {
  const on = {}, pics = [[true, 0], [true, 64], [false, 0]].map(([complete, naturalWidth]) => ({ complete, naturalWidth, there: true, matches: (s) => s === "img[data-fallback]", remove() { this.there = false; } }));
  const left = () => pics.map((p) => p.there);
  R.controls({ querySelectorAll: (s) => s === "img[data-fallback]" ? pics : [], addEventListener(t, f, capture) { if (t === "error" && capture) on.error = f; } });
  const early = left(); on.error?.({ target: pics[2] });
  same([early, left()], [[false, true, true], [false, true, false]]);
});

// ---- The WebMCP bridge ---------------------------------------------------------------------------------------------

function bridged() {
  const s = { id: "s", catalog, nodes: new Map(), data: {}, onData() {}, onAction() {}, onError() {},
    resolve(v) { return v && typeof v === "object" && "path" in v ? v.path.split("/").filter(Boolean).reduce((o, k) => o?.[k], this.data) : v; },
    apply(m) { if (m.updateComponents) for (const n of m.updateComponents.components) this.nodes.set(n.id, n); if (m.updateDataModel) { this.data[m.updateDataModel.path.slice(1)] = m.updateDataModel.value; this.onData(this.data); } } };
  const tools = new Map(), b = bridge(s, { context: { registerTool(t) { tools.set(t.name, t); }, unregisterTool(n) { tools.delete(n); } } });
  return { s, b, tools, call: async (name, input) => (await tools.get(`nowind_${name}`).execute(input)).structuredContent };
}
const send = { updateComponents: { surfaceId: "s", components: [{ id: "send", component: "Button", label: "Send", action: { name: "send", context: { to: { path: "/to" } } } }] } };
test("the bridge registers its four tools, and dispose takes them back", () => {
  const { b, tools } = bridged();
  same([...tools.keys()], ["nowind_snapshot", "nowind_query", "nowind_act", "nowind_subscribe"]);
  b.dispose();
  same(tools.size, 0);
});
test("the bridge does nothing with no model context", () => same(bridge(bridged().s, { context: null }).tools.length, 0));
test("act refuses a component named after an object's own workings", async () => {
  for (const name of INHERITED) {
    const { s, call } = bridged();
    const r = await call("act", { messages: [{ updateComponents: { surfaceId: "s", components: [{ id: "odd", component: name }] } }] });
    same([JSON.stringify(r).includes(`${name} isn't in the catalog`), s.nodes.size], [true, 0]);
  }
});
test("act applies a message the catalog accepts, and query finds it", async () => {
  const { s, call } = bridged();
  same([(await call("act", { messages: [send] })).applied, s.nodes.size, (await call("query", { component: "Button" })).components.length], [true, 1, 1]);
});
test("act with dryRun applies nothing", async () => {
  const { s, call } = bridged();
  same([(await call("act", { messages: [send], dryRun: true })).applied, s.nodes.size], [false, 0]);
});
test("act refuses a message the catalog rejects", async () => {
  const { s, call } = bridged(), r = await call("act", { messages: [{ updateComponents: { surfaceId: "s", components: [{ id: "x", component: "Button", label: 3 }] } }] });
  same([r.applied, r.results[0].errors.length > 0, s.nodes.has("x")], [false, true, false]);
});
test("act refuses a data update the Surface refuses, dryRun or not", async () => {
  for (const update of [{ path: "/", value: "x" }, { path: "/__proto__/x", value: 1 }]) for (const dryRun of [true, false]) {
    const { s, call } = bridged(), r = await call("act", { messages: [{ updateDataModel: { surfaceId: "s", ...update } }], dryRun });
    same([r.applied, r.results[0].errors.length > 0, s.data], [false, true, {}], JSON.stringify({ update, dryRun }));
  }
});
test("subscribe hears a data edit and a press, its context resolved", async () => {
  const { call } = bridged();
  await call("act", { messages: [send] });
  await call("act", { messages: [{ updateDataModel: { surfaceId: "s", path: "/to", value: "Ada" } }], press: "send" });
  const { events } = await call("subscribe", { since: 0 });
  same([events.map((e) => e.kind), events[1].action.context.to], [["data", "action"], "Ada"]);
});
test("a bridge that can't register every tool leaves the surface as it was", () => {
  const onData = () => {}, s = { id: "s", catalog: {}, nodes: new Map(), data: {}, onData, onAction() {}, onError() {}, resolve() {}, apply() {} }, tools = new Set();
  assert.throws(() => bridge(s, { context: { registerTool(t) { if (tools.size === 2) throw new Error("taken"); tools.add(t.name); }, unregisterTool(n) { tools.delete(n); } } }), /taken/);
  same([tools.size, s.onData === onData], [0, true]);
});

// ---- The kernel ----------------------------------------------------------------------------------------------------

test("a command prints back as it was written", () => {
  for (const l of ['add Button #b in #root at 0 label="Send" -- a send button', "set #b label=null", "move #b out", "move #b in #root at 0", "remove #b", 'put {"id":"t","component":"Text","text":"a b"}', 'data /to="Ada"', "data /to", 'set #b label="a -- b" -- a why after a value that holds one'])
    same(K.print(K.parse(l)), l);
});
test("a why starts after a quoted value that holds its mark", () => same(K.parse('set #b label="a -- b" -- why').why, "why"));
test("a command short of its parts is refused", () => refuses(() => K.parse("set #b")));
test("a transaction applies its steps in order", () => {
  const s = new K.Session(surface(), { catalog });
  same([s.run(['add Text #t in #root text="Hi"', 'add Button #b in #root label="Send"', 'data /to="Ada"']).status, childrenOf(s.doc), s.doc.data], ["applied", ["t", "b"], { to: "Ada" }]);
});
test("a transaction with a refused step changes nothing", () => {
  const start = surface({ t: text("Hi"), b: button("Send") }), r = K.run(start, ['set #t text="Bye"', "set #b label=3"], { catalog });
  same([r.status, r.doc], ["refused", start]);
});
test("a plan keeps nothing", () => {
  const s = new K.Session(surface({ t: text("Hi"), b: button("Send") }));
  same([s.run("move #b in #root at 0", { plan: true }).status, childrenOf(s.doc)], ["planned", ["t", "b"]]);
});
test("an agent's change over the limit is a proposal, applied on accept", () => {
  const s = new K.Session(surface(), { settings: { proposeAbove: 2 } }), p = s.run(["x", "y", "z"].map((id) => `add Text #${id} in #root text="1"`), { caller: "agent" });
  same([p.status, s.doc.components.length], ["proposed", 1]);
  same([s.accept(p.proposal).status, s.doc.components.length], ["applied", 4]);
});
// A ticket's session where every agent edit is a proposal, one open: rename #wait to A.
function asked() {
  const s = new K.Session(surface({ wait: button("Wait"), reserve: button("Reserve") }), { catalog, settings: { proposeAbove: 0 } });
  const state = () => JSON.parse(JSON.stringify([s.doc, s.history, s.undone, s.revision])), label = (id) => s.doc.components.find((c) => c.id === id).label;
  return { s, state, label, n: s.run('set #wait label="A"', { caller: "agent" }).proposal };
}
for (const [what, edit] of Object.entries({
  "a newer edit of its component": (s) => s.run('set #wait label="B"'),
  "a newer edit of another component": (s) => s.run('set #reserve label="B"'),
  "an edit and its undo": (s) => { s.run('set #wait label="B"'); s.undo(); },
  "an edit back to the same value": (s) => { s.run('set #wait label="B"'); s.run('set #wait label="Wait"'); },
  "its component removed and made again": (s) => { s.run("remove #wait"); s.run('add Button #wait in #root at 0 label="Wait"'); },
  "another surface in its place": (s) => { s.doc = { ...s.doc, surfaceId: "other" }; },
  "a change made straight in the surface": (s) => { s.doc.components.find((c) => c.id === "wait").label = "B"; },
  "another proposal accepted": (s) => { s.accept(s.run('set #reserve label="B"', { caller: "agent" }).proposal); },
})) test(`a proposal is stale after ${what}, and changes nothing`, () => {
  const { s, n, state, label } = asked();
  edit(s);
  const was = state(), r = s.accept(n);
  same([r.status, r.stale, r.errors.length, state()], ["refused", true, 1, was]);
  const again = s.run(s.proposals[n].steps, { caller: "agent" });
  same([again.status, s.accept(again.proposal).status, label("wait")], ["proposed", "applied", "A"]);
});
test("a proposal is stale after two redos that restore its base", () => {
  const { s, state } = asked();
  s.run('set #wait label="B"');
  s.run('set #wait label="Wait"');
  s.undo(); s.undo();
  const base = structuredClone(s.doc);
  const { proposal } = s.run('set #wait label="C"', { caller: "agent" });
  s.redo(); s.redo();
  same(s.doc, base);
  const before = state(), result = s.accept(proposal);
  same([result.status, result.stale, state()], ["refused", true, before]);
});
test("a proposal applies once, as it was read", () => {
  const { s, n, label } = asked(), shown = s.run('set #reserve label="Book"', { caller: "agent" });
  shown.steps[0].args.props.label = "Changed after it was made";
  same([s.accept(shown.proposal).status, label("reserve"), s.history.length], ["applied", "Book", 1]);
  refuses(() => s.accept(shown.proposal));
  same([s.accept(n).stale, s.history.length], [true, 1]);
});
test("a plan, a refused edit or one that changes nothing leaves a proposal good", () => {
  const { s, n } = asked();
  s.run('set #wait label="B"', { plan: true }); s.run("set #wait label=3"); s.run('set #wait label="Wait"');
  same([s.accept(n).status, s.revision], ["applied", 1]);
});
test("an edit that changes nothing leaves the history, the redo and the revision", () => {
  for (const lines of ['set #reserve label="Reserve"', ['set #reserve label="Book"', 'set #reserve label="Reserve"'], ["move #reserve in #root at 0", "move #reserve in #root at 1"], ["data /a=1", "data /a"]]) {
    const { s, state, label } = asked();
    s.run('set #wait label="Join"'); s.undo();
    const was = state(), r = s.run(lines);
    same([r.status, r.unchanged, r.inverse, state()], ["applied", true, [], was], String(lines));
    s.redo();
    same(label("wait"), "Join");
  }
});
test("a change the diff has no line for is still a change", () => {
  for (const line of ["data /empty={}", "move #reserve in #root at 0"]) {
    const { s } = asked();
    s.run('set #wait label="Join"'); s.undo();
    same([s.run(line).unchanged, s.history.length, s.undone.length, s.revision], [undefined, 1, 0, 3], line);
  }
});
test("a redo that can't apply stays, to redo again", () => {
  const { s } = asked();
  s.run('set #wait label="Join"'); s.undo();
  const kept = s.doc; s.doc = surface();
  refuses(() => s.redo());
  s.doc = kept;
  same([s.redo().steps.length, s.undone.length], [1, 0]);
});
test("undo returns to the start", () => {
  const start = surface(), s = new K.Session(start);
  s.run(['add Text #t in #root text="Hi"', 'data /to="Ada"']);
  s.run("remove #t");
  while (s.undo());
  same(s.doc, start);
});
test("undo of a data step takes away the parents it made or puts back what it replaced", () => {
  for (const [data, line] of [[{}, 'data /contact/name="Ada"'], [{ contact: "none" }, 'data /contact/name="Ada"'], [{ a: { b: 1 } }, "data /a/b"], [{}, "data /x/y"]]) {
    const s = new K.Session(surface({}, data));
    s.run(line);
    s.undo();
    same(s.doc.data, data, line);
  }
});
test("an undo that can't apply stays in the history", () => {
  const s = new K.Session(surface());
  s.run("data /a=1");
  s.history[0].inverse = [{ op: "data", args: { path: "/" } }];
  refuses(() => s.undo());
  same(s.history.length, 1);
});
test("a data step never reaches an object's prototype", () => {
  refuses(() => K.applyStep(surface(), { op: "data", args: { path: "/__proto__/polluted", value: 1 } }));
  same({}.polluted, undefined);
});
test("a data path's keys are JSON pointer segments, as the runtime reads them", () => {
  const path = `/${["a/b", "", "c~d"].map(K.escapeKey).join("/")}`, line = `data ${path}=1`, s = new K.Session(surface());
  same(K.print(K.parse(line)), line);
  s.run(line);
  same([Object.keys(s.doc.data), R.getAt(s.doc.data, path)], [["a/b"], 1]);
  s.undo();
  same(s.doc.data, {});
});
for (const key of ["a=b", "a  b", "x -- y", "{k", 'q"', "a/b", "c~d"]) test(`the data key ${key} prints and parses to itself`, () => {
  const s = new K.Session(surface());
  s.run(K.parse(K.print({ op: "data", args: { path: `/${K.escapeKey(key)}`, value: 1 } })));
  same(s.doc.data, { [key]: 1 });
});
test("a quoted path that isn't a string is refused", () => refuses(() => K.parse('data "/a\\x"=1')));
test("a bare path with a bracket is refused", () => same(K.run(surface(), "data /a[=1 -- w").status, "refused"));
test("a binding to a path with a space prints so it runs again", () => {
  const s = new K.Session(surface());
  s.run('add Text #t in #root text={"path":"/a b"}');
  same(new K.Session(surface()).run(s.script()).status, "applied");
});
test("a data step refuses an empty top-level key", () => same(K.run(surface(), "data //=1").status, "refused"));
test("a transition refuses an empty top-level key", () => refuses(() => K.transition(surface(), surface({}, { "": 1 }))));
test("messages refuse an empty top-level key", () => refuses(() => K.toMessages(surface({}, { "": 1 }))));
test("a value whose bracket never opened is refused", () => same(K.run(surface(), "data /a=x] -- why").status, "refused"));
test("a bracket that closes nothing doesn't swallow the why", () => same(K.run(surface(), "data /a=] -- why [").status, "refused"));
test("a why is one line of the script", () => {
  const s = new K.Session(surface());
  s.run('add Text #t in #root text="x"', { why: "one\ntwo" });
  same([s.script().split("\n").length, s.history[0].why], [1, "one two"]);
});
test("set, add and put refuse a prop named after an object's own workings, and the diff names it", () => {
  const start = surface({ b: button("Send") });
  for (const name of [...INHERITED, "nope"]) for (const step of [`set #b ${name}=1`, `add Button #c in #root label="x" ${name}=1`, `put {"id":"b","component":"Button","label":"Send","${name}":1}`]) {
    const r = K.run(start, step, { catalog }), id = step.startsWith("add") ? "c" : "b";
    same([r.status, r.errors, r.doc], ["refused", [`step 1 (${K.print(K.parse(step))}): #${id}: ${name} isn't in the schema.`], start], step);
  }
  for (const name of [...INHERITED, "nope"]) {  // with no catalog nothing refuses it, and the undo takes it away
    const r = K.run(start, `set #b ${name}=1`);
    same([r.status, Object.entries(r.diff.changed[0].props), K.run(r.doc, r.inverse).doc], ["applied", [[name, [null, 1]]], start], name);
  }
});
test("a command named after an object's own workings is refused as unknown", () => {
  for (const name of [...INHERITED, "nope"]) { const r = K.run(surface(), `${name} #b`); same([r.status, String(r.errors[0]).includes(`unknown command ${name}`)], ["refused", true]); }
});
test("an icon named after an object's own workings keeps its font classes", () => {
  const tag = (n) => `<i class="icon ph ph-${n}"></i>`, icons = { check: "<svg></svg>" };
  same([R.inlineIcons(tag("constructor"), icons), R.inlineIcons(tag("check"), icons).includes("<svg")], [tag("constructor"), true]);
});
test("a children that isn't a list is refused, not thrown", () => same(K.run(surface(), 'put {"id":"root","component":"Column","children":5}').status, "refused"));

// ---- The kernel's lint and transition ------------------------------------------------------------------------------

test("lint refuses a change that adds a composition problem and changes nothing", () => {
  const start = navbar("a"), r = K.run(start, 'add Button #b in #nav label="Sign in"', { lint: true });
  same([r.status, r.errors.some((e) => e.startsWith("lint: nav:")), r.doc], ["refused", true, start]);
});
test("without lint the same change applies, one problem in it", () => {
  const r = K.run(navbar("a"), 'add Button #b in #nav label="Sign in"');
  same([r.status, K.composition(r.doc).length], ["applied", 1]);
});
test("lint lets through a change beside a problem that was there", () => same(K.run(navbar("a", "b"), 'add Text #t in #root text="Hi"', { lint: true }).status, "applied"));
test("lint refuses a problem made worse", () => same(K.run(navbar("a", "b", "c"), 'add Button #d in #nav label="More"', { lint: true }).status, "refused"));
test("lint lets a problem be made smaller or reordered", () => {
  for (const step of ["remove #c", "move #c in #nav at 0"]) same(K.run(navbar("a", "b", "c"), step, { lint: true }).status, "applied", step);
});
test("lint knows a problem by its rule and subject, not its words", () => {
  const titled = surface({ t1: { ...text("Old name"), variant: "title" }, t2: { ...text("Part"), variant: "title" } });
  same(K.composition(titled).length, 1);
  for (const name of ['"New name"', '"New \\"quoted\\" name: 2"']) same(K.run(titled, `set #t1 text=${name}`, { lint: true }).status, "applied", name);
});
test("lint sees a new problem that differs by a digit from one that was there", () => same(K.run(surface({ f1: text({ path: "/form/field1" }) }), "add Text #f2 in #root text=@/form/field2", { lint: true }).status, "refused"));
test("composition reads a bound path's escaped key", () => same(K.composition(surface({ t: text({ path: "/a~1b" }) }, { "a/b": "x" })), []));
test("a transition takes one surface to the other, and undo takes it back", () => {
  const a = surface({ x: text("A"), y: text("Y") }, { keep: 1, gone: 2, "a/b": 3 }), b = surface({ x: text("B"), z: text("Z") }, { keep: 1, "a/b": 4, n: { m: 5 } });
  const norm = (d) => [[...d.components].sort((p, q) => p.id.localeCompare(q.id)), d.data], s = new K.Session(a);
  same(s.run(K.transition(a, b, "asked").map(K.print).map(K.parse)).status, "applied");
  same([norm(s.doc), s.history[0].why], [norm(b), "asked"]);
  s.undo();
  same(norm(s.doc), norm(a));
});
test("a transition to the same surface has no steps", () => same(K.transition(surface({ x: text("A") }), surface({ x: text("A") })), []));

// ---- Messages ------------------------------------------------------------------------------------------------------

const data = (update) => ({ updateDataModel: { surfaceId: "s", ...update } });
test("messages read a lone slash as the whole data", () => same(K.fromMessages([{ createSurface: { surfaceId: "s", catalogId: "nowind" } }, data({ path: "/b", value: 2 }), data({ path: "/", value: { a: 1 } })]).data, { a: 1 }));
test("messages read a missing path as the whole data", () => same(K.fromMessages([data({ value: { n: 1 } })]).data, { n: 1 }));
test("messages refuse a path that isn't a string and a root that isn't an object of safe keys", () => {
  for (const u of [{ path: 7 }, { path: "/", value: 3 }, { path: "/", value: { "": 1 } }]) refuses(() => K.fromMessages([data(u)]));
});

// ---- nowind-surface ------------------------------------------------------------------------------------------------

const ADD = 'add Button #b in #root label="Send"';
// save() uses compact JSON, so even a rewrite of the same data would change the bytes.
test("nowind-surface reports an unchanged edit and skips the write", () => {
  const f = save(surface({ wait: button("Wait") })), bytes = readFileSync(f);
  const command = 'set #wait label="Wait"';
  const out = cli([f, command, "--write", "--json"]), body = JSON.parse(out.stdout);
  same([out.status, body.status, body.unchanged, readFileSync(f)], [0, "applied", true, bytes]);
  assert.match(cli([f, command]).stdout, /no change/);
});
test("nowind-surface --write saves what applied and exits 0", () => { const f = save(surface()); same([exit(f, ADD, "--write"), childrenOf(JSON.parse(readFileSync(f, "utf8")))], [0, ["b"]]); });
test("nowind-surface exits 1 on a refused step and leaves the file", () => { const f = save(surface()); same([exit(f, "add Button #b in #root label=3", "--write"), JSON.parse(readFileSync(f, "utf8"))], [1, surface()]); });
test("nowind-surface --plan writes nothing", () => { const f = save(surface()); same([exit(f, ADD, "--plan", "--write"), JSON.parse(readFileSync(f, "utf8"))], [0, surface()]); });
test("nowind-surface exits 3 on a proposal", () => same(exit(save(surface()), ADD, "--as", "agent", "--propose-above", "0"), 3));
test("nowind-surface exits 2 on a missing file", () => same(exit(join(tmp, "missing.json"), ADD), 2));
test("nowind-surface --write keeps a file's other keys", () => { const f = save({ title: "Mine", ...surface() }); same([exit(f, ADD, "--write"), JSON.parse(readFileSync(f, "utf8")).title], [0, "Mine"]); });
test("nowind-surface exits 2 on a file of two surfaces and leaves it", () => {
  const two = ["a", "b"].map((surfaceId) => ({ updateComponents: { surfaceId, components: surface().components } })), f = save(two);
  same([exit(f, ADD, "--write"), JSON.parse(readFileSync(f, "utf8"))], [2, two]);
});
test("nowind-surface exits 2 on messages with a wrong data path or root", () => {
  for (const u of [{ path: "/", value: 1 }, { path: 1, value: 1 }]) same(exit(save([{ updateComponents: { surfaceId: "s", components: surface().components } }, data(u)]), ADD), 2, JSON.stringify(u));
});
test("nowind-surface --lint exits 1 on a composition problem", () => same([["--lint"], []].map((o) => exit(save(navbar("a")), 'add Button #b in #nav label="Sign in"', ...o)), [1, 0]));

// ---- Its MCP server ------------------------------------------------------------------------------------------------

const rpc = (id, method, params) => JSON.stringify({ jsonrpc: "2.0", id, method, params });
const call = (id, name, args) => rpc(id, "tools/call", { name, arguments: args });
// The replies of nowind-surface --mcp to the lines given: all of them, one by its id, and the body a tool call returns.
function mcp(file, options, lines) {
  const out = cli([file, "--mcp", ...options], `${lines.join("\n")}\n`), all = out.stdout.trim().split("\n").filter(Boolean).map((l) => JSON.parse(l)), by = (id) => all.find((m) => m.id === id);
  const words = (id) => by(id)?.result?.content?.[0]?.text ?? "";
  return { status: out.status, all, by, words, body: (id) => JSON.parse(words(id)) };
}
test("the MCP server answers initialize with the client's version and lists six tools", () => {
  const { all, by, status } = mcp(save(surface()), [], [rpc(1, "initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "check", version: "1" } }), rpc(2, "tools/list")]);
  same([all.length, by(1).result.protocolVersion, by(2).result.tools.length, status], [2, "2025-06-18", 6, 0]);
});
test("the MCP server gives a notification no reply", () => same(mcp(save(surface()), [], [rpc(undefined, "notifications/initialized"), rpc(1, "ping")]).all.map((m) => m.id), [1]));
test("the MCP server runs, plans, prints, undoes and redoes on one session", () => {
  const { all, by, body, words } = mcp(save(surface()), [], [call(1, "surface_run", { commands: ['add Text #t in #root text="Hi" -- greet'] }), call(2, "surface_run", { commands: ["add Button #b in #root label=3"] }), call(3, "surface_plan", { commands: ['add Text #u in #root text="Plan"'] }),
    call(4, "surface_script", {}), call(5, "surface_undo", {}), call(6, "surface_redo", {}), call(7, "surface_snapshot", {})]);
  same([body(1).status, by(2).result.isError, body(2).status, body(3).status], ["applied", true, "refused", "planned"]);
  assert.equal(all.length, 7);
  same([words(4), body(5).undone.why, body(6).redone.why], ['add Text #t in #root text="Hi" -- greet', "greet", "greet"]);
  same(body(7).components.map((c) => c.id), ["root", "t"], "the plan kept nothing");
});
test("the MCP server reports an unchanged edit and skips the write", () => {
  const f = save(surface({ wait: button("Wait") })), bytes = readFileSync(f);
  const { status, body } = mcp(f, ["--write"], [call(1, "surface_run", { commands: ['set #wait label="Wait"'] })]);
  same([status, body(1).status, body(1).unchanged, readFileSync(f)], [0, "applied", true, bytes]);
});
test("the MCP server saves each applied change with --write", () => {
  const f = save(surface());
  mcp(f, ["--write"], [call(1, "surface_run", { commands: [ADD] })]);
  same(childrenOf(JSON.parse(readFileSync(f, "utf8"))), ["b"]);
});
test("the MCP server answers bad requests with errors and goes on", () => {
  const { all, by, body } = mcp(save(navbar("a")), [], [call(1, "surface_run", null), call(3, "surface_run", { commands: ['put {"id":"root","component":"Column","children":5}'] }), "[]", "7", rpc(5, "notifications/initialized"), call(7, "surface_snapshot")]);
  assert.equal(all.length, 6);
  same([by(1).result.isError, by(3).result.isError, by(5).error.code, body(7).components.length], [true, true, -32601, 3]);
  same(all.filter((m) => m.id === null).map((m) => m.error.code), [-32600, -32600]);
});
test("the MCP server knows no tool by a prototype's name", () => same(mcp(save(surface()), [], [call(1, "constructor")]).by(1).error?.code, -32602));
test("the MCP server refuses a composition problem with --lint", () => {
  const { by, words } = mcp(save(navbar("a")), ["--lint", "--as", "person"], [call(1, "surface_run", { commands: ['add Button #b in #nav label="Sign in"'] })]);
  same([by(1).result.isError, words(1).includes("lint: nav:")], [true, true]);
});
test("the MCP server outlives a fault in a request", async () => {
  const said = [];
  await serve({ doc: { surfaceId: "s" }, run() { throw new TypeError("boom"); } }, {}, Readable.from([`${call(1, "surface_run", { commands: ["x"] })}\n`, `${rpc(2, "ping")}\n`]), new Writable({ write(c, e, done) { said.push(JSON.parse(String(c))); done(); } }));
  same(said.map((m) => m.error?.code ?? "ok"), [-32603, "ok"]);
});
