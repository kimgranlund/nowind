// The surface kernel: every edit to an A2UI surface is a step, a value {op, args, why} with a one-line text spelling,
// applied through one function, so a person at a CLI, an agent and the studio's gateway change a surface the same way.
// A surface is A2UI's flat form as one value: {surfaceId, components: [{id, component, …props}], data}.
//
//   add Button #send in #root at 0 label="Send" -- why     a component, placed in a parent's children (at an index)
//   set #send label="Send now" variant=null                 props; null takes one away; @/path binds to the data
//   move #send in #footer at 1                              to another parent's children; "move #send out" detaches it
//   remove #send                                            the component, and its id from every parent's children
//   put {"id":"send","component":"Button","label":"Hi"}     a whole component, replaced or added (for doors that hold whole ones)
//   data /contact/name="Ada"                                the data model at a path; "data /contact/name" unsets it
//
// run() applies a transaction of steps: each step's component is checked against the catalog as it applies, the whole
// surface is checked at the end (ids, root, every child id a component), and any error leaves the surface as it was.
// plan runs it and keeps nothing; a caller "agent" whose change touches more than proposeAbove components gets a
// proposal, the surface unchanged, which a person accepts by running its steps. Every applied transaction keeps its
// inverse, so a Session undoes and redoes whole transactions, labelled with their why.
import { validate } from "../../components/lib/schema.mjs";
import { childIds } from "../../components/lib/render.mjs";

export const OPS = {
  add: { effect: "edit", inverse: "remove", spelling: "add <Component> #<id> [in #<parent> [at <n>]] [key=value …]" },
  set: { effect: "edit", inverse: "set", spelling: "set #<id> key=value …  (null takes a prop away, @/path binds it)" },
  move: { effect: "edit", inverse: "move", spelling: "move #<id> in #<parent> [at <n>]  |  move #<id> out" },
  remove: { effect: "destructive", inverse: "put", spelling: "remove #<id>" },
  put: { effect: "edit", inverse: "put", spelling: "put <component JSON>" },
  data: { effect: "edit", inverse: "data", spelling: "data /<path>=value  |  data /<path>" },
};
export const DEFAULTS = { proposeAbove: 12 };

const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
const fail = (msg) => { throw new KernelError(msg); };
export class KernelError extends Error {}

// ---- Text: one line per step ----------------------------------------------------------------------------------------

// Splits a line on spaces outside quotes and brackets; the why is everything after " -- ".
function tokens(line) {
  const out = [];
  let cur = "", depth = 0, quote = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quote) { cur += ch; if (ch === "\\") cur += line[++i] ?? ""; else if (ch === '"') quote = false; continue; }
    if (ch === '"') { quote = true; cur += ch; continue; }
    if (ch === "{" || ch === "[") depth++;
    if (ch === "}" || ch === "]") depth--;
    if (/\s/.test(ch) && depth === 0) { if (cur) out.push(cur); cur = ""; continue; }
    cur += ch;
  }
  if (quote || depth) fail(`unclosed ${quote ? "quote" : "bracket"} in: ${line}`);
  if (cur) out.push(cur);
  return out;
}
// Where the why starts: the first " -- " outside quotes and brackets, so a value may hold one ("a -- b").
function whyAt(line) {
  let depth = 0, quote = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quote) { if (ch === "\\") i++; else if (ch === '"') quote = false; continue; }
    if (ch === '"') quote = true;
    else if (ch === "{" || ch === "[") depth++;
    else if (ch === "}" || ch === "]") depth--;
    else if (depth === 0 && line.startsWith(" -- ", i)) return i;
  }
  return -1;
}
const splitWhy = (line) => {
  const at = whyAt(line + " ");  // a line may end in " --", an empty why
  return at < 0 ? { toks: tokens(line), why: undefined } : { toks: tokens(line.slice(0, at)), why: line.slice(at + 4).trim() || undefined };
};
const value = (text) => {
  if (text.startsWith("@/")) return { path: text.slice(1) };
  try { return JSON.parse(text); } catch { return text; }  // a bare word is a string: variant=primary
};
const show = (v) => (v && typeof v === "object" && !Array.isArray(v) && Object.keys(v).length === 1 && typeof v.path === "string" ? `@${v.path}` : JSON.stringify(v));
const id = (t, what) => (/^#[A-Za-z0-9_-]+$/.test(t || "") ? t.slice(1) : fail(`${what} must be #id (letters, digits, _ and -), not ${t ?? "nothing"}`));
const pairs = (toks, op) => Object.fromEntries(toks.map((t) => {
  const eq = t.indexOf("=");
  if (eq < 1) fail(`${op}: ${t} isn't key=value. For example: set #send label="Send" variant=primary`);
  return [t.slice(0, eq), value(t.slice(eq + 1))];
}));
const place = (toks, op) => {
  const out = {};
  if (toks[0] === "in") { out.parent = id(toks[1], `${op} … in`); toks.splice(0, 2); if (toks[0] === "at") { out.at = Number(toks[1]); if (!Number.isInteger(out.at) || out.at < 0) fail(`${op}: at takes a whole number, not ${toks[1]}`); toks.splice(0, 2); } }
  return out;
};

export function parse(line) {
  const { toks, why } = splitWhy(line.trim());
  const [op, ...rest] = toks;
  if (!OPS[op]) fail(`unknown command ${op ?? "(empty)"}: use one of ${Object.keys(OPS).join(", ")}. For example: add Button #send in #root label="Send"`);
  const step = { op, args: {} };
  if (op === "add") {
    const [type, at, ...more] = rest;
    if (!/^[A-Z][A-Za-z]*$/.test(type || "")) fail(`add: name a component type first, such as Button, not ${type ?? "nothing"}`);
    const pos = place(more, op);
    step.args = { component: { id: id(at, "add"), component: type, ...pairs(more, op) }, ...pos };
  } else if (op === "set") {
    const [at, ...more] = rest;
    if (!more.length) fail("set: name at least one key=value");
    step.args = { id: id(at, "set"), props: pairs(more, op) };
  } else if (op === "move") {
    const [at, ...more] = rest;
    if (more[0] === "out" && more.length === 1) step.args = { id: id(at, "move"), parent: null };
    else { const pos = place(more, op); if (!pos.parent || more.length) fail("move: write move #id in #parent [at n], or move #id out"); step.args = { id: id(at, "move"), ...pos }; }
  } else if (op === "remove") {
    if (rest.length !== 1) fail("remove: write remove #id");
    step.args = { id: id(rest[0], "remove") };
  } else if (op === "put") {
    let c;
    try { c = JSON.parse(rest.join(" ")); } catch { fail('put: give the whole component as JSON: put {"id":"send","component":"Button","label":"Send"}'); }
    step.args = { component: c };
  } else if (op === "data") {
    const t = rest.join(" ");
    const eq = t.indexOf("=");
    const path = eq < 0 ? t : t.slice(0, eq);
    if (!path.startsWith("/")) fail(`data: the path starts with /, as in data /contact/name="Ada", not ${path || "nothing"}`);
    step.args = eq < 0 ? { path } : { path, value: value(t.slice(eq + 1)) };
  }
  if (why) step.why = why;
  return step;
}

export function print(step) {
  const a = step.args;
  const kv = (o) => Object.entries(o).map(([k, v]) => `${k}=${show(v)}`).join(" ");
  const pos = (p) => (p.parent ? ` in #${p.parent}${p.at !== undefined ? ` at ${p.at}` : ""}` : "");
  let line;
  if (step.op === "add") { const { id: i, component, ...props } = a.component; line = `add ${component} #${i}${pos(a)}${Object.keys(props).length ? " " + kv(props) : ""}`; }
  else if (step.op === "set") line = `set #${a.id} ${kv(a.props)}`;
  else if (step.op === "move") line = a.parent ? `move #${a.id}${pos(a)}` : `move #${a.id} out`;
  else if (step.op === "remove") line = `remove #${a.id}`;
  else if (step.op === "put") line = `put ${JSON.stringify(a.component)}`;
  else if (step.op === "data") line = "value" in a ? `data ${a.path}=${show(a.value)}` : `data ${a.path}`;
  else fail(`unknown op ${step.op}`);
  return step.why ? `${line} -- ${step.why}` : line;
}

// ---- Applying ------------------------------------------------------------------------------------------------------

const index = (doc) => new Map(doc.components.map((c, i) => [c.id, i]));
const parentsOf = (doc, cid) => doc.components.filter((c) => (c.children || []).includes(cid)).map((c) => ({ parent: c.id, at: c.children.indexOf(cid) }));
// A data path's keys. None may name an object's prototype (__proto__, constructor, prototype): set through, one would
// change every object in the process, not the surface's data.
const UNSAFE = new Set(["__proto__", "constructor", "prototype"]);
// Each key is a JSON pointer segment, read as the runtime reads it (keys in a2ui.js): ~1 is a slash, ~0 a tilde.
const segments = (path) => path.split("/").filter(Boolean);
const keysOf = (path) => segments(path).map((s) => s.replace(/~1/g, "/").replace(/~0/g, "~")).map((k) => (UNSAFE.has(k) ? fail(`data: ${k} can't be a key in a path (${path}); name the data's own keys`) : k));

function detach(doc, cid) {
  for (const c of doc.components) if (c.children?.includes(cid)) c.children = c.children.filter((x) => x !== cid);
}
function attach(doc, cid, parent, at, catalog) {
  const p = doc.components.find((c) => c.id === parent) || fail(`no component #${parent} to put #${cid} in`);
  if (p.children === undefined && catalog && !catalog.components[p.component]?.properties?.children) fail(`#${parent} (${p.component}) holds no children; give it a slot with set or put`);
  p.children = [...(p.children || [])];
  const n = at === undefined ? p.children.length : Math.min(at, p.children.length);
  p.children.splice(n, 0, cid);
}
function descends(doc, from, target) {
  const byId = new Map(doc.components.map((c) => [c.id, c]));
  const seen = new Set();
  const walk = (x) => { if (x === target) return true; if (seen.has(x)) return false; seen.add(x); return childIds(byId.get(x) || {}).some(walk); };
  return walk(from);
}

// Applies one step to a copy and returns {doc, inverse: [steps], touched: [ids]}; throws KernelError on a bad step.
// With a catalog, a parent must take children; the schemas are checked by run.
export function applyStep(input, step, catalog = null) {
  const doc = clone(input);
  doc.components ||= [];
  const at = index(doc);
  const a = step.args || {};
  const need = (cid) => (at.has(cid) ? doc.components[at.get(cid)] : fail(`${step.op}: no component #${cid} on the surface`));
  if (step.op === "add") {
    const c = a.component;
    if (at.has(c.id)) fail(`add: #${c.id} is already on the surface; use set or put`);
    doc.components.push(clone(c));
    if (a.parent) attach(doc, c.id, a.parent, a.at, catalog);
    return { doc, inverse: [{ op: "remove", args: { id: c.id } }], touched: [c.id, a.parent].filter(Boolean) };
  }
  if (step.op === "set") {
    const c = need(a.id);
    if ("id" in a.props || "component" in a.props) fail("set: id and component can't change; remove and add instead");
    const old = {};
    for (const [k, v] of Object.entries(a.props)) { old[k] = k in c ? clone(c[k]) : null; if (v === null) delete c[k]; else c[k] = clone(v); }
    return { doc, inverse: [{ op: "set", args: { id: a.id, props: old } }], touched: [a.id] };
  }
  if (step.op === "move") {
    need(a.id);
    const was = parentsOf(doc, a.id);
    if (a.parent && descends(doc, a.id, a.parent)) fail(`move: #${a.parent} is inside #${a.id}, so #${a.id} can't go in it`);
    detach(doc, a.id);
    if (a.parent) attach(doc, a.id, a.parent, a.at, catalog);
    const back = was.slice(0, 1).map((p) => ({ op: "move", args: { id: a.id, parent: p.parent, at: p.at } }));
    return { doc, inverse: back.length ? back : [{ op: "move", args: { id: a.id, parent: null } }], touched: [a.id, a.parent, ...was.map((p) => p.parent)].filter(Boolean) };
  }
  if (step.op === "remove") {
    const c = need(a.id);
    const was = parentsOf(doc, a.id);
    const n = at.get(a.id);
    detach(doc, a.id);
    doc.components.splice(n, 1);
    return { doc, inverse: [{ op: "put", args: { component: clone(c), index: n } }, ...was.map((p) => ({ op: "move", args: { id: a.id, parent: p.parent, at: p.at } }))], touched: [a.id, ...was.map((p) => p.parent)] };
  }
  if (step.op === "put") {
    const c = a.component;
    if (!c || typeof c.id !== "string" || typeof c.component !== "string") fail("put: the component needs an id and a component type");
    if (at.has(c.id)) { const old = doc.components[at.get(c.id)]; doc.components[at.get(c.id)] = clone(c); return { doc, inverse: [{ op: "put", args: { component: old } }], touched: [c.id] }; }
    doc.components.splice(a.index ?? doc.components.length, 0, clone(c));
    return { doc, inverse: [{ op: "remove", args: { id: c.id } }], touched: [c.id] };
  }
  if (step.op === "data") {
    const ks = keysOf(a.path);
    if (!ks.length) fail("data: name a path below the root, such as /contact/name");
    doc.data = clone(doc.data) || {};
    // The first key the step makes or replaces: the last one, or a parent that is missing or holds no object. The
    // inverse puts back what was there, or unsets it, so undo returns the data to what it was, parents included.
    let o = doc.data, n = 0;
    while (n < ks.length - 1 && Object.hasOwn(o, ks[n]) && o[ks[n]] && typeof o[ks[n]] === "object") o = o[ks[n++]];
    const at = "/" + segments(a.path).slice(0, n + 1).join("/");
    const had = Object.hasOwn(o, ks[n]), old = had ? clone(o[ks[n]]) : undefined;
    if (!("value" in a) && n < ks.length - 1) return { doc, inverse: [], touched: [] };  // nothing at the path to unset
    for (; n < ks.length - 1; n++) o = o[ks[n]] = {};
    if ("value" in a) o[ks[n]] = clone(a.value); else delete o[ks[n]];
    return { doc, inverse: [had ? { op: "data", args: { path: at, value: old } } : { op: "data", args: { path: at } }], touched: [] };
  }
  fail(`unknown op ${step.op}: use one of ${Object.keys(OPS).join(", ")}`);
}

// The whole surface: ids unique, a root and every child id a component; with a catalog, every component as its schema says.
export function checkDoc(doc, catalog = null) {
  const errors = [];
  const ids = new Set();
  for (const c of doc.components) { if (ids.has(c.id)) errors.push(`#${c.id} is on the surface twice`); ids.add(c.id); }
  if (doc.components.length && !ids.has("root")) errors.push("no component has id root");
  for (const c of doc.components) for (const child of childIds(c)) if (!ids.has(child)) errors.push(`#${c.id}: child #${child} isn't a component`);
  if (catalog) errors.push(...schemaErrors(doc, catalog));
  return errors;
}
// The components named (every one by default) against their schemas in the catalog.
export function schemaErrors(doc, catalog, ids = doc.components.map((c) => c.id)) {
  const errors = [];
  for (const cid of new Set(ids)) {
    const c = doc.components.find((x) => x.id === cid);
    if (!c) continue;
    const schema = catalog.components[c.component];
    if (!schema) errors.push(`#${c.id}: ${c.component} isn't in the catalog`);
    else validate(c, schema, `#${c.id}`, errors, "", catalog);
  }
  return errors;
}

// The one diff format: components added, removed, changed (each prop before and after) and moved, and data paths.
export function diff(before, after) {
  const b = new Map(before.components.map((c) => [c.id, c])), a = new Map(after.components.map((c) => [c.id, c]));
  const parent = (doc, cid) => parentsOf(doc, cid)[0] || null;
  const out = { added: [...a.keys()].filter((k) => !b.has(k)), removed: [...b.keys()].filter((k) => !a.has(k)), changed: [], moved: [], data: [] };
  for (const [k, c] of a) {
    const o = b.get(k);
    if (!o) continue;
    const props = {};
    for (const p of new Set([...Object.keys(o), ...Object.keys(c)])) if (p !== "children" && JSON.stringify(o[p]) !== JSON.stringify(c[p])) props[p] = [o[p] ?? null, c[p] ?? null];
    if (Object.keys(props).length) out.changed.push({ id: k, props });
    const [p0, p1] = [parent(before, k), parent(after, k)];
    if (JSON.stringify(p0) !== JSON.stringify(p1)) out.moved.push({ id: k, from: p0, to: p1 });
  }
  const flat = (v, p = "", o = {}) => { if (v && typeof v === "object" && !Array.isArray(v)) { for (const [k, x] of Object.entries(v)) flat(x, `${p}/${k}`, o); } else if (p) o[p] = v; return o; };
  const [d0, d1] = [flat(before.data || {}), flat(after.data || {})];
  for (const p of new Set([...Object.keys(d0), ...Object.keys(d1)])) if (JSON.stringify(d0[p]) !== JSON.stringify(d1[p])) out.data.push({ path: p, before: d0[p] ?? null, after: d1[p] ?? null });
  return out;
}
export const size = (d) => new Set([...d.added, ...d.removed, ...d.changed.map((c) => c.id), ...d.moved.map((m) => m.id)]).size;

// Who may apply what, in one place: a person applies; an agent applies up to proposeAbove components and proposes above.
export function decide(caller, d, settings = DEFAULTS) {
  if (caller === "person") return { verdict: "direct", reason: "a person's edit applies" };
  const n = size(d), limit = settings.proposeAbove ?? DEFAULTS.proposeAbove;
  return n > limit ? { verdict: "propose", reason: `touches ${n} components, over ${limit}: a person accepts it` } : { verdict: "direct", reason: `touches ${n} of at most ${limit} components` };
}

// A transaction: lines or steps, all or nothing. Returns {status: applied | planned | proposed | refused, doc, steps,
// inverse, diff, errors, reason}. doc is the surface after (unchanged unless applied).
export function run(doc, input, { catalog = null, caller = "person", plan = false, settings = DEFAULTS, why } = {}) {
  const errors = [];
  let steps = [];
  for (const [n, item] of (Array.isArray(input) ? input : [input]).entries()) {
    try { steps.push(typeof item === "string" ? parse(item) : item); } catch (e) { if (!(e instanceof KernelError)) throw e; errors.push(`line ${n + 1}: ${e.message}`); }
  }
  if (why) steps = steps.map((s) => ({ ...s, why: s.why ?? why }));
  const start = { surfaceId: doc.surfaceId, components: doc.components || [], data: doc.data || {} };
  let cur = start, inverse = [];
  if (!errors.length) for (const [n, step] of steps.entries()) {
    try {
      const r = applyStep(cur, step, catalog);
      cur = r.doc;
      inverse = [...r.inverse, ...inverse];
      if (catalog) for (const e of schemaErrors(cur, catalog, r.touched)) errors.push(`step ${n + 1} (${print(step)}): ${e}`);
    } catch (e) { if (!(e instanceof KernelError)) throw e; errors.push(`step ${n + 1} (${print(step)}): ${e.message}`); }
    if (errors.length) break;
  }
  if (!errors.length) errors.push(...checkDoc(cur));
  const d = diff(start, cur);
  if (errors.length) return { status: "refused", doc: start, steps, inverse: [], diff: d, errors };
  const gate = decide(caller, d, settings);
  if (plan) return { status: "planned", doc: start, steps, inverse, diff: d, errors, reason: gate.reason, would: gate.verdict === "propose" ? "propose" : "apply" };
  if (gate.verdict === "propose") return { status: "proposed", doc: start, steps, inverse: [], diff: d, errors, reason: gate.reason };
  return { status: "applied", doc: cur, steps, inverse, diff: d, errors, reason: gate.reason };
}

// A session: one surface, its history of applied transactions (each with its why and inverse), undo and redo, and the
// proposals agents left. script() is every applied step as text, which replays on a fresh session to the same surface.
export class Session {
  constructor(doc, { catalog = null, settings = DEFAULTS } = {}) {
    Object.assign(this, { doc: clone(doc), catalog, settings, history: [], undone: [], proposals: [] });
  }
  run(input, { caller = "person", plan = false, why } = {}) {
    const r = run(this.doc, input, { catalog: this.catalog, caller, plan, settings: this.settings, why });
    if (r.status === "applied") { this.doc = r.doc; this.history.push({ why: r.steps[0]?.why ?? why, steps: r.steps, inverse: r.inverse }); this.undone = []; }
    if (r.status === "proposed") r.proposal = this.proposals.push({ steps: r.steps, diff: r.diff, reason: r.reason }) - 1;
    return r;
  }
  accept(n) {
    const p = this.proposals[n] || fail(`no proposal ${n}`);
    const r = this.run(p.steps, { caller: "person" });
    if (r.status === "applied") this.proposals[n] = null;  // a refused one stays, to accept again once the surface takes it
    return r;
  }
  undo() {
    const t = this.history.pop();
    if (!t) return null;
    const r = run(this.doc, t.inverse, { catalog: null, caller: "person" });
    if (r.status !== "applied") fail(`undo couldn't apply: ${r.errors.join("; ")}`);
    this.doc = r.doc;
    this.undone.push(t);
    return t;
  }
  redo() {
    const t = this.undone.pop();
    if (!t) return null;
    const r = run(this.doc, t.steps, { catalog: this.catalog, caller: "person" });
    if (r.status !== "applied") fail(`redo couldn't apply: ${r.errors.join("; ")}`);
    this.doc = r.doc;
    this.history.push({ ...t, inverse: r.inverse });
    return t;
  }
  script() { return this.history.flatMap((t) => t.steps.map(print)).join("\n"); }
}

// A2UI messages to a surface and back.
export function fromMessages(messages) {
  const doc = { surfaceId: null, components: [], data: {} };
  for (const m of messages) {
    if (m.createSurface) doc.surfaceId = m.createSurface.surfaceId;
    if (m.updateComponents) { doc.surfaceId ??= m.updateComponents.surfaceId; for (const c of m.updateComponents.components) doc.components = applyStep(doc, { op: "put", args: { component: c } }).doc.components; }
    if (m.updateDataModel) doc.data = applyStep(doc, { op: "data", args: { path: m.updateDataModel.path, value: m.updateDataModel.value } }).doc.data;
  }
  return doc;
}
export function toMessages(doc) {
  const surfaceId = doc.surfaceId;
  return [{ createSurface: { surfaceId, catalogId: "nowind" } }, ...Object.entries(doc.data || {}).map(([k, value]) => ({ updateDataModel: { surfaceId, path: `/${k}`, value } })), { updateComponents: { surfaceId, components: doc.components } }];
}
