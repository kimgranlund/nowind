// Renders a component contract (packages/components/components/*.json) with props into Nowind markup: an HTML string, no DOM, so
// it runs the same in node (tooling/checks/contracts.mjs) and in a browser (the playground). The contract's parts say what to
// render; its variants pick classes by prop value. Small template forms, used in class, attrs and text:
//   {prop}             the prop's value (escaped)
//   {prop|cond}        the prop's value only when cond holds (see when)
//   {prop?text}        text when the prop is set, where text may hold {other}
//   {?cond:yes:no}     yes when cond holds, else no (aria-selected="{?index=0:true:false}"); yes and no may hold {name}
//   {item}, {index}    the option and its position, in a part that repeats (each) or a slot's wrap
//   {ordinal}          the position counted from 1, for a step's number
// A part's html names a value holding markup the renderer drew (item.html: a component in a table cell), written as is; only
// a Markup is one, so an html that came with the data draws nothing.
//   {item.field}       a field of the item (and prev.field, the item before; row.last, column.align in a nested repeat), when the prop is a list of items (type items: an icon and a label)
// A part's when (and cond above) is one or more tests joined by &: prop (set), !prop (unset), prop=value, prop!=value,
// and prop<value, prop>value for numbers. A name may be item.field, index or last (true on a repeat's last item), and
// a value @prop compares with another prop (item.value=@value: this item is the chosen one). prop~value holds when the
// prop is that value or a list with it in it (value~@item: this option is chosen, or one of those chosen).
// An attribute whose template is exactly {prop} for a boolean prop is present only when the prop is true, and any
// empty attribute is left out except an explicit alt="" for a decorative image.
// A variants key may carry a condition, prop|cond: the class set applies
// only when cond holds (inheritSize|size!=icon). A part with a slot holds the children prop it names: an array of
// already-rendered HTML strings (the A2UI runtime renders each child component first); with wrap, each child sits in
// that element (a carousel's slides in <li>). A contract's derive ({"plot": "chart"}) computes a value from the props
// before rendering, with a pure function from chart-geometry.mjs (DERIVE), read in templates like a prop ({plot.area}).

import { DERIVE, Markup } from "./chart-geometry.mjs";

export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

export function withDefaults(contract, props) {
  const out = { ...props };
  // Only choice groups and tags accept lists. Drop objects before a field derives its display from the value.
  for (const [k, dom] of Object.entries(contract.a2ui?.bind || {})) {
    if (typeof out[k] !== "object") continue;
    if (dom === "tags" && Array.isArray(out[k])) out[k] = out[k].filter(plain);
    else if (dom !== "group" || !Array.isArray(out[k])) out[k] = undefined;
  }
  for (const [k, p] of Object.entries(contract.props)) if (out[k] === undefined && p.default !== undefined) out[k] = p.default;
  return out;
}

const set = (v) => v !== undefined && v !== null && v !== "" && v !== false;

// A name's value: a prop, or a field of the repeating item (item.icon).
// A dotted name reads a field of an object in scope: item (this repeat's item), prev (the one before it), row (the
// outer repeat, inside a nested one: row.last) or column (the matching entry of the list a nested repeat runs along).
export const get = (props, name) => { const i = name.indexOf("."); return i < 0 ? props[name] : props[name.slice(0, i)]?.[name.slice(i + 1)]; };
const plain = (v) => v !== null && typeof v !== "object";  // an object from the data is no word, and may not turn into one
const word = (v) => { try { return String(v); } catch { return "[object Object]"; } };  // one whose toString is data can't turn into one
const operand = (props, v) => (v.startsWith("@") ? word(get(props, v.slice(1))) : v);

export function holds(cond, props) {
  if (!cond) return true;
  return cond.split("&").every((t) => {
    t = t.trim();
    let m;
    if ((m = t.match(/^([\w.-]+)~(.*)$/))) {
      const want = m[2].startsWith("@") ? get(props, m[2].slice(1)) : m[2];
      return [].concat(get(props, m[1]) ?? []).some((v) => plain(v) && plain(want) && String(v) === String(want));
    }
    if ((m = t.match(/^([\w.-]+)!=(.*)$/))) return word(get(props, m[1])) !== operand(props, m[2]);
    if ((m = t.match(/^([\w.-]+)([=<>])(.*)$/))) {
      const a = get(props, m[1]), b = operand(props, m[3]), n = Number(a !== null && typeof a === "object" ? word(a) : a);
      return m[2] === "=" ? word(a) === b : m[2] === "<" ? n < Number(b) : n > Number(b);
    }
    if (t.startsWith("!")) return !set(get(props, t.slice(1)));
    return set(get(props, t));
  });
}

function fill(template, props, item) {
  template = template.replace(/\{\?([^:{}]+):((?:[^:{}]|\{[\w.-]+\})*):((?:[^:{}]|\{[\w.-]+\})*)\}/g, (_, cond, yes, no) => (holds(cond, props) ? yes : no));
  return template.replace(/\{([\w.-]+)(?:\|([^}]*)|\?((?:[^{}]|\{[\w.-]+\})*))?\}/g, (_, name, cond, text) => {
    const v = name === "item" ? item : get(props, name);
    if (v && typeof v === "object") return "";  // a cell holding a component prints through html, never as text
    if (text !== undefined) return set(v) ? fill(text, props, item) : "";
    if (cond !== undefined && !holds(cond, props)) return "";
    return set(v) ? String(v === true ? "" : v) : "";
  });
}

// The classes a part takes for these props: its base, then each variant's class set.
export function partClasses(part, props) {
  const out = (part.class ? fill(part.class, props) : "").split(/\s+/).filter(Boolean);
  for (const [key, values] of Object.entries(part.variants || {})) {
    const [prop, cond] = key.split("|");
    if (!holds(cond, props)) continue;
    const value = String(get(props, prop)), v = Object.hasOwn(values, value) ? values[value] : "";  // a value from the data may be constructor
    if (v) out.push(...v.split(/\s+/).filter(Boolean));
  }
  return [...new Set(out)];
}

// A part's tag. One that reads a prop (h{level}) takes only a value its enum lists, else the default, so nothing the data
// brings is written as a tag.
const tag = (contract, part, props) => part.element.replace(/\{([\w-]+)\}/g, (_, name) => {
  const p = contract.props[name];
  return p?.values?.includes(props[name]) ? props[name] : p?.default;
});

function renderPart(contract, part, props, item) {
  if (!part.each && !holds(part.when, props)) return "";
  if (part.each) {
    // A repeat over item (cells of a row) keeps the outer repeat as row, and along names a list read beside it (columns).
    const nested = part.each === "item", row = nested ? { item: props.item, index: props.index, first: props.first, last: props.last } : props.row;
    return [].concat(get(props, part.each) || []).map((it, i, all) => renderPart(contract, { ...part, each: undefined },
      { ...props, row, index: i, ordinal: i + 1, first: i === 0, last: i === all.length - 1, prev: all[i - 1], item: it, column: part.along ? props[part.along]?.[i] : props.column }, it)).join("");
  }
  const cls = partClasses(part, props).join(" ");
  const attrs = [];
  if (cls) attrs.push(`class="${esc(cls)}"`);
  for (const [k, t] of Object.entries(part.attrs || {})) {
    if (t === true) { attrs.push(k); continue; }  // a bare attribute: controls, open
    const whole = t.match(/^\{([\w-]+)\}$/);
    if (whole && contract.props[whole[1]]?.type === "boolean") { if (props[whole[1]] === true) attrs.push(k); continue; }
    if (k !== "alt" && whole && props[whole[1]] === "none") continue;
    const v = fill(t, props, item);
    const decorative = k === "alt" && (t === "" || (whole && props[whole[1]] === ""));
    if (v !== "" || decorative) attrs.push(`${k}="${esc(v)}"`);
  }
  const element = tag(contract, part, props), open = `<${element}${attrs.length ? " " + attrs.join(" ") : ""}>`;
  if (["input", "img", "br", "hr"].includes(element)) return open;
  const text = part.text ? esc(fill(part.text, props, item)) : "";
  const drawn = part.html ? get(props, part.html) : undefined;
  const raw = drawn instanceof Markup ? drawn.html : "";  // a component in a table cell; an html from the data is no Markup
  const wrap = (html, i) => {
    if (!part.wrap) return html;
    const at = { ...props, index: i };
    const extra = Object.entries(part.wrap.attrs || {}).map(([k, t]) => [k, t === true ? true : fill(t, at, item)]).filter(([, v]) => v !== "");
    const cls = part.wrap.class ? fill(part.wrap.class, at, item) : "";
    return `<${part.wrap.element}${cls ? ` class="${esc(cls)}"` : ""}${extra.map(([k, v]) => (v === true ? ` ${k}` : ` ${k}="${esc(v)}"`)).join("")}>${html}</${part.wrap.element}>`;
  };
  const kids = part.slot ? (props[part.slot] || []).map(wrap).join("") : (part.children || []).map((c) => renderPart(contract, c, props, item)).join("");
  return `${open}${text}${raw}${kids}</${element}>`;
}

export function derived(contract, props) {
  const out = { ...props };
  for (const [name, fn] of Object.entries(contract.derive || {})) out[name] = DERIVE[fn](out);
  return out;
}

export function render(contract, props = {}) {
  return renderPart(contract, contract.root, derived(contract, withDefaults(contract, props)));
}

// Every part, depth first, for checks that walk the anatomy.
export function parts(part, out = []) {
  out.push(part);
  for (const c of part.children || []) parts(c, out);
  return out;
}

// The ids a node points at: its children, and any component held in a table cell or header ({child: id}).
export function childIds(node) {
  const out = [...(node.children || [])];
  const walk = (v) => { if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === "object") { if (typeof v.child === "string") out.push(v.child); Object.values(v).forEach(walk); } };
  for (const [k, v] of Object.entries(node)) if (k !== "children" && k !== "action") walk(v);
  return out;
}

// Puts rendered markup where a list or a row holds {child: id}: a cell or an item gains html,
// a Markup, in place of any html the data gave it.
export function withChildren(value, draw) {
  if (Array.isArray(value)) return value.map((v) => withChildren(v, draw));
  if (value && typeof value === "object" && typeof value.child === "string") return { ...value, html: new Markup(draw(value.child)) };
  return value;
}

// A data path's keys, read as the A2UI runtime and the kernel read them: each segment a JSON pointer key (~1 a slash, ~0 a
// tilde, an empty segment an empty key), and "/" alone the root (A2UI's whole-model update), which has none.
export const pathKeys = (path) => (path === "/" ? [] : path.split("/").slice(1)).map((k) => k.replace(/~1/g, "/").replace(/~0/g, "~"));
// A path whose keys are the data's own: none names an object's prototype (__proto__, constructor, prototype), which set
// through would change every object on the page, not the surface's data. getAt reads nothing at one, nor at any key the
// data doesn't hold itself (toString).
const UNSAFE = new Set(["__proto__", "constructor", "prototype"]);
export const safePath = (path) => typeof path === "string" && !pathKeys(path).some((k) => UNSAFE.has(k));
export const getAt = (data, path) => (safePath(path) ? pathKeys(path).reduce((o, k) => (o == null || !Object.hasOwn(o, k) ? undefined : o[k]), data) : undefined);
// A value the root can take: an object whose keys are the data's own (none empty, none a prototype's name).
export const rootValue = (value) => Boolean(value) && typeof value === "object" && !Array.isArray(value) && !Object.keys(value).some((k) => k === "" || UNSAFE.has(k));
// Why an updateDataModel ({path, value}) can't apply, or nothing: the runtime's Surface and the WebMCP bridge both ask,
// so the bridge never reports applied what the surface refuses. The catalog's Message schema already requires a path
// that starts with /.
/** @param {{ path?: string, value?: unknown }} [update] */
export function dataUpdateErrors({ path, value } = {}) {
  if (!safePath(path)) return [`updateDataModel: the path ${path} names a prototype (__proto__, constructor or prototype), so nothing is set`];
  if (path === "/" && !rootValue(value)) return ["updateDataModel: the value at / is the whole data model, so it must be an object whose keys are neither empty nor __proto__, constructor or prototype; nothing is set"];
  return [];
}

// Renders a component tree: nodes in the flat form A2UI uses ({id, component, …props, children: [ids]}), where component
// is a contract id. The node with id root is drawn (else the first); children are rendered first and handed to the slot
// that takes them. As the A2UI runtime does, an id prop the node leaves out is derived (prefix + the node's id), and a
// prop bound to the data model ({path: "/a/b"}) reads its value from data at that path, as the runtime's getAt does.
export function renderTree(nodes, contracts, { prefix = "", data = {} } = {}) {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const at = (path) => getAt(data, path);
  const draw = (id, trail = new Set()) => {
    const node = byId.get(id);
    if (!node || trail.has(id)) return "";
    const contract = Object.hasOwn(contracts, node.component) ? contracts[node.component] : undefined;
    if (!contract) throw new Error(`no contract ${node.component}`);
    const { id: _id, component: _c, action: _a, ...props } = node;
    for (const [k, v] of Object.entries(props)) if (v && typeof v === "object" && !Array.isArray(v) && typeof v.path === "string") props[k] = at(v.path);
    for (const [k, p] of Object.entries(contract.props)) {
      if (p.type === "id" && props[k] === undefined) props[k] = `${prefix}${node.id}`;
      if (p.type === "children" && props[k]) props[k] = props[k].map((c) => draw(c, new Set(trail).add(id)));
      if ((p.type === "rows" || p.type === "items") && props[k]) props[k] = withChildren(props[k], (c) => draw(c, new Set(trail).add(id)));
    }
    return markChosen(contract, props, render(contract, props));
  };
  return draw(byId.has("root") ? "root" : nodes[0].id);
}

// As the runtime marks the chosen option of a bound component (a2ui.bind: pressed, selected or current), so does a drawn
// tree: the option whose data-value is the prop's value takes the mark, so a widget drawn for the docs shows its choice.
const MARKS = { pressed: ["aria-pressed", "true"], selected: ["aria-selected", "true"], current: ["aria-current", "page"] };
function markChosen(contract, props, html) {
  // Children rendered into a slot are already-drawn markup; their options are theirs, so a match inside one is skipped.
  const kids = Object.entries(contract.props || {}).filter(([, p]) => p.type === "children").flatMap(([k]) => [].concat(props[k] || []))
    .filter((c) => typeof c === "string" && c).map((c) => { const at = html.indexOf(c); return at < 0 ? null : [at, at + c.length]; }).filter(Boolean);
  // A component with two marked props names the second's options with data-for; options with none belong to the first.
  const first = Object.entries(contract.a2ui?.bind || {}).find(([, d]) => MARKS[d])?.[0];
  for (const [prop, dom] of Object.entries(contract.a2ui?.bind || {})) {
    const value = props[prop];
    if (!MARKS[dom] || value === undefined || !plain(value) || value === "") continue;
    const [attr, on] = MARKS[dom];
    const pattern = esc(value).replace(/[.*+?^$(){}|[\]\\]/g, (c) => "\\" + c);
    const re = new RegExp(`<[^>]*\\sdata-value="${pattern}"[^>]*>`, "g");
    let m;
    while ((m = re.exec(html))) {
      if (kids.some(([a, b]) => m.index >= a && m.index < b)) continue;
      if (((m[0].match(/\sdata-for="([^"]*)"/) || [])[1] || first) !== prop) continue;
      const tag = m[0], marked = new RegExp(`\\s${attr}="[^"]*"`).test(tag) ? tag.replace(new RegExp(`(\\s${attr}=")[^"]*"`), `$1${on}"`) : tag.replace(/>$/, ` ${attr}="${on}">`);
      html = html.slice(0, m.index) + marked + html.slice(m.index + tag.length);
      break;
    }
  }
  return html;
}
