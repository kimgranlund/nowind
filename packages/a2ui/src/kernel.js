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
// inverse, so a Session undoes and redoes whole transactions, labelled with their why. lint adds the studio's
// composition rules (composition): a transaction that adds a problem is refused.
import { validate, entryOf } from "../../components/lib/schema.mjs";
import { childIds } from "../../components/lib/render.mjs";
// A component's child ids, read as the runtime does, with a children that isn't a list read as none (checkDoc names it).
const childrenOf = (c) => childIds(c.children === undefined || Array.isArray(c.children) ? c : { ...c, children: undefined });

export const OPS = {
  add: { effect: "edit", inverse: "remove", spelling: "add <Component> #<id> [in #<parent> [at <n>]] [key=value …]" },
  set: { effect: "edit", inverse: "set", spelling: "set #<id> key=value …  (null takes a prop away, @/path binds it)" },
  move: { effect: "edit", inverse: "move", spelling: "move #<id> in #<parent> [at <n>]  |  move #<id> out" },
  remove: { effect: "destructive", inverse: "put", spelling: "remove #<id>" },
  put: { effect: "edit", inverse: "put", spelling: "put <component JSON>" },
  data: { effect: "edit", inverse: "data", spelling: "data /<path>=value  |  data /<path>  (quote a path with anything but ASCII letters, digits and _~.-/:@$ in it: data \"/a b\"=1)" },
};
export const DEFAULTS = { proposeAbove: 12 };

const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
// Sets a key that came with the data as the object's own, __proto__ too, which a plain assignment gives to the prototype.
const setOwn = (o, k, value) => Object.defineProperty(o, k, { value, writable: true, enumerable: true, configurable: true });
const fail = (msg) => { throw new KernelError(msg); };
export class KernelError extends Error {}

// A why on one line: a script holds a step a line, so a newline in a why would end it.
const oneLine = (why) => (why == null ? why : String(why).replace(/\s+/g, " ").trim() || undefined);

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
    if ((ch === "}" || ch === "]") && --depth < 0) fail(`a ${ch} closes nothing in: ${line}`);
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
// A value as text: a binding to a plain path as @/path, any other (a path with a space, say) as its JSON object.
const show = (v) => (v && typeof v === "object" && !Array.isArray(v) && Object.keys(v).length === 1 && typeof v.path === "string" && PLAIN_PATH.test(v.path) ? `@${v.path}` : JSON.stringify(v));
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

// A data step's path as text: bare when it holds only plain characters, else a JSON string, so a key with a space, an
// =, a quote, a bracket or " -- " in it reads back as itself.
const PLAIN_PATH = /^\/[A-Za-z0-9_~.\-/:@$]*$/;
const showPath = (path) => (PLAIN_PATH.test(path) ? path : JSON.stringify(path));
// A data line, read from its text rather than its tokens, so the path keeps every character it holds.
function parseData(line) {
  const at = whyAt(line + " ");
  const body = (at < 0 ? line : line.slice(0, at)).slice(4).trim(), why = at < 0 ? undefined : line.slice(at + 4).trim() || undefined;
  let path, rest;
  if (body.startsWith('"')) {
    const m = body.match(/^"(?:[^"\\]|\\.)*"/) || fail(`data: the quoted path is never closed in: ${line}`);
    try { path = JSON.parse(m[0]); } catch { fail(`data: the quoted path isn't a JSON string in: ${line}`); }
    rest = body.slice(m[0].length).trim();
  } else {
    const eq = body.indexOf("=");
    [path, rest] = eq < 0 ? [body, ""] : [body.slice(0, eq).trim(), body.slice(eq)];
    if (path.startsWith("/") && !PLAIN_PATH.test(path)) fail(`data: quote a path that holds anything but ASCII letters, digits and _~.-/:@$, as in data "/a b"=1, not ${path}`);
  }
  if (!path.startsWith("/")) fail(`data: the path starts with /, as in data /contact/name="Ada", not ${path || "nothing"}`);
  if (rest && !rest.startsWith("=")) fail(`data: write data /path=value or data /path, not ${line}`);
  if (rest) tokens(rest.slice(1));  // a value's quotes and brackets close, as in every other command, so the why isn't swallowed
  const step = { op: "data", args: rest ? { path, value: value(rest.slice(1).trim()) } : { path } };
  if (why) step.why = why;
  return step;
}

export function parse(line) {
  if (/^data(\s|$)/.test(line.trim())) return parseData(line.trim());
  const { toks, why } = splitWhy(line.trim());
  const [op, ...rest] = toks;
  if (!entryOf(OPS, op)) fail(`unknown command ${op ?? "(empty)"}: use one of ${Object.keys(OPS).join(", ")}. For example: add Button #send in #root label="Send"`);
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
  else if (step.op === "data") line = "value" in a ? `data ${showPath(a.path)}=${show(a.value)}` : `data ${showPath(a.path)}`;
  else fail(`unknown op ${step.op}`);
  const why = oneLine(step.why);
  return why ? `${line} -- ${why}` : line;
}

// ---- Composition --------------------------------------------------------------------------------------------------

// The composition rules the studio holds a surface to, past the catalog's schemas: what reads well on a phone and keeps
// the page model. Each problem is a sentence saying what to change. run() applies them with lint: true, refusing a
// transaction that adds one; the playground agent's checkSurface applies them to every surface the studio draws.
export function composition(input) {
  return findings(input).map((f) => f.text);
}
// Each problem with its key, the rule and the subject (an id, ids or a path) it is about, so lint knows a problem
// that was there before by its key, whatever values its sentence quotes.
function findings(input) {
  // parts, where a rule counts them (a navbar's labelled buttons, a grid's headline Stats): the problem is new when
  // they aren't among the ones it had, so a worse version is refused and a lesser or reordered one isn't.
  const problems = [], add = (rule, subject, ...rest) => { const text = rest.pop(), parts = rest[0] || []; problems.push({ key: `${rule} ${subject}`, parts, text }); };
  if (!input || !Array.isArray(input.components)) return problems;
  // A shell is read on a phone too: beside the region that grows, a column region that always shows squeezes it, so
  // each says when it shows (wide: a sidebar, wider: a side panel) and below @lg one column fills the screen.
  for (const c of input.components) {
    const cols = childrenOf(c).map((id) => input.components.find((x) => x.id === id)).filter((x) => x && /^region$/i.test(x.component) && x.direction === "column");
    if (cols.length < 2) continue;
    for (const r of cols) if (r.width !== "grow" && (r.show ?? "always") === "always") add("shell-column", r.id, `${r.id}: a column region beside another always shows and squeezes the shell on a phone; give it show: "wide" (a sidebar) or "wider" (a side panel), or make it the one with width: "grow"`);
  }
  const byId = new Map(input.components.map((c) => [c.id, c]));
  // The page model: a page is Sections (bands) stacked with no gap, each holding Containers (width, gutter and the space
  // above and below), which hold the content. A gap between bands, or content straight in a band, loses the gutter.
  for (const c of input.components) {
    const kids = childrenOf(c).map((id) => byId.get(id)).filter(Boolean);
    if (/^section$/i.test(c.component)) { for (const k of kids) if (!/^container$/i.test(k.component)) add("section-holds", `${c.id} ${k.id}`, `${c.id}: a Section is a band and holds Containers, but ${k.id} is a ${k.component}; put it in a Container (width default, or text for a heading or an article)`); }
    else if (kids.length > 1 && kids.every((k) => /^section$/i.test(k.component)) && (c.gap ?? "sm") !== "none") add("sections-gap", c.id, `${c.id}: Sections stack with no gap (their Containers' padding is the rhythm), but ${c.id} has gap ${c.gap ?? "sm"}; give it gap none`);
    else if (/^container$/i.test(c.component)) { for (const k of kids) if (/^(section|container)$/i.test(k.component)) add("container-holds", `${c.id} ${k.id}`, `${c.id}: a Container holds content, but ${k.id} is a ${k.component}; put Sections side by side under the page's root and Containers side by side in their Section`); }
  }
  // A table read on a phone: a primary column only means something with stack. Without stack, more than three text
  // columns squeeze a phone (a checkbox column and end-aligned figures are narrow), so does a column of long text (a
  // subject) beside two others, and two or more wide columns hide
  // that much of each row there: stack the rows instead, so every column shows.
  const longText = (t) => { const i = t.columns.findIndex((k) => k && !k.wide && !k.child && k.align !== "end" && (t.rows || []).some((row) => Array.isArray(row) && typeof row[t.columns.indexOf(k)] === "string" && row[t.columns.indexOf(k)].length > 24)); return i >= 0 ? t.columns[i].label || `column ${i + 1}` : ""; };
  for (const c of input.components.filter((x) => /^table$/i.test(x.component) && Array.isArray(x.columns))) {
    if (c.stack) continue;
    const cols = c.columns.filter(Boolean), text = cols.filter((k) => !k.wide && !k.child && k.align !== "end"), hidden = cols.filter((k) => k.wide);
    if (cols.some((k) => k.primary)) add("table-primary", c.id, `${c.id}: a primary column only takes effect with stack: true; give the table stack: true, so a phone shows that cell first and the others as a line under it`);
    else if (text.length > 3) add("table-columns", c.id, `${c.id}: ${text.length} text columns squeeze a phone; give the table stack: true and mark the column a phone shows first primary (a subject, a name), or mark the ones a phone can do without wide`);
    else if (cols.filter((k) => !k.wide).length > 2 && longText(c)) add("table-long-text", c.id, `${c.id}: ${longText(c)} holds text that wraps to several lines in a phone's column beside ${cols.filter((k) => !k.wide).length - 1} others; give the table stack: true and mark that column primary, so it gets a line of its own there`);
    else if (hidden.length > 1) add("table-wide", c.id, `${c.id}: ${hidden.map((k) => k.label).join(" and ")} are wide, so a phone loses them; give the table stack: true and mark the column a phone shows first primary, so every column shows there, or keep one wide`);
  }
  // A navbar on a phone holds its menu, its wordmark and one labelled button; a second labelled action overflows it.
  for (const c of input.components.filter((x) => /^navbar$/i.test(x.component))) {
    const labelled = childrenOf(c).map((id) => byId.get(id)).filter((k) => k && /^button$/i.test(k.component) && k.label);
    if (labelled.length > 1) add("navbar-buttons", c.id, labelled.map((x) => x.id), `${c.id}: a navbar has room on a phone for one labelled button, but holds ${labelled.map((k) => k.id).join(", ")}; keep the primary and move the others (Sign in) into its items`);
  }
  // A title and the supporting line under it read as one group, so they sit at the line gap, not the parent's group gap.
  for (const c of input.components) {
    if (!/^(column|section|card)$/i.test(c.component) || ["none", "3xs", "2xs"].includes(c.gap)) continue;
    const kids = childrenOf(c).map((id) => byId.get(id));
    for (let i = 0; i + 1 < kids.length; i++) if (/^text$/i.test(kids[i]?.component) && kids[i].variant === "title" && /^text$/i.test(kids[i + 1]?.component) && kids[i + 1].variant === "supporting")
      add("title-group", `${kids[i].id} ${kids[i + 1].id}`, [], `${kids[i].id}, ${kids[i + 1].id}: a title and its supporting line are one group, but ${c.id} spaces them at its gap ${c.gap ?? "sm"}; put the two in their own Column with gap 3xs`);
  }
  // A chart that is a widget's body runs to the widget's edges under the widget's own header: it takes no caption of
  // its own (the widget's title names it), the flush frame (its ticks and labels step in to the card's padding), and in a
  // large widget the full size, so its axis labels show. A range chart is rows, and sits in the inset like a list.
  // The chart may sit anywhere under the widget (in a Column with its figure): walk the widget's whole subtree.
  const under = (w) => { const out = [], seen = new Set(); const go = (id) => { const c = byId.get(id); if (!c || seen.has(id)) return; seen.add(id); out.push(c); childrenOf(c).forEach(go); }; childrenOf(w).forEach(go); return out; };
  for (const w of input.components.filter((c) => /^widget$/i.test(c.component))) {
    for (const c of under(w)) {
      if (!c || !/^chart$/i.test(c.component)) continue;
      if (c.caption !== false) add("widget-chart-caption", c.id, `${c.id}: a chart in a widget takes caption: false; the widget's title names it`);
      if (c.kind === "range") continue;  // a range chart is rows of text, laid in the widget's inset like any list
      if (c.frame !== "flush") add("widget-chart-frame", c.id, `${c.id}: a chart in a widget takes frame: "flush", so its labels step in to the widget's padding`);
      if (w.body !== "bleed") add("widget-body", w.id, `${w.id}: a widget whose body is a chart takes body: "bleed", so the chart runs to its edges`);
      if (w.size === "large" && (c.size ?? "full") !== "full") add("widget-chart-size", c.id, `${c.id}: a chart in a large widget takes size: "full", so its axis labels show`);
    }
  }
  // Stats are compact: three or more in a responsive Grid stacked one per row leave a phone a column of mostly empty
  // cards before the content, so they sit two to a row there.
  for (const g of input.components.filter((c) => /^grid$/i.test(c.component) && c.responsive !== false && (c.phone ?? "1") === "1")) {
    const kids = childrenOf(g).map((id) => byId.get(id)).filter(Boolean);
    if (kids.length > 2 && kids.every((k) => /^stat$/i.test(k.component) && k.size !== "headline")) add("stats-per-row", g.id, `${g.id}: ${kids.length} Stats one per row fill a phone with mostly empty cards; give the Grid phone: "2", so they sit two to a row there`);
  }
  // A headline Stat is large with no card: a phone gives it a full row, and its value stays short.
  // Stats two to a row on a phone have about 15 characters of line: a longer label or note wraps, leaving a word alone
  // and the cards in a row uneven. A note most Stats in the Grid repeat says nothing a heading can't say once.
  for (const g of input.components.filter((c) => /^grid$/i.test(c.component))) {
    const stats = childrenOf(g).map((id) => byId.get(id)).filter((k) => k && /^stat$/i.test(k.component));
    if (stats.length < 2) continue;
    const notes = stats.map((k) => k.note).filter((n) => typeof n === "string");
    const counts = new Map(); for (const n of notes) counts.set(n, (counts.get(n) ?? 0) + 1);
    const [common, times] = [...counts].sort((x, y) => y[1] - x[1])[0] ?? [];
    if (times >= 3 && times * 2 > stats.length) add("stats-note", g.id, `${g.id}: ${times} of its ${stats.length} Stats repeat the note "${common}"; drop it from the Stats and say it once, in the supporting line under the heading, or give each Stat its own comparison (vs. 2.03M)`);
    const loud = stats.filter((k) => k.size === "headline");
    if (loud.length && g.phone && g.phone !== "1") add("headline-phone", g.id, loud.map((k) => k.id), `${g.id}: headline Stats (${loud.map((k) => k.id).join(", ")}) are set large, which a phone's half row can't hold; give the Grid phone: "1"`);
    for (const k of loud) if (typeof k.value === "string" && k.value.length > 7) add("headline-value", k.id, `${k.id}: a headline value "${k.value}" is ${k.value.length} characters, wider than a row of four holds at its size; round it to about 7 (2.4M, $1.3M)`);
    if (g.phone === "2") for (const k of stats) for (const f of ["label", "note"]) if (typeof k[f] === "string" && k[f].length > 15) add("stat-length", `${k.id} ${f}`, `${k.id}: its ${f} "${k[f]}" is ${k[f].length} characters, and wraps on a phone, where two Stats share a row; keep it to 15 (${f === "note" ? "vs. 2.03M, not vs. 2.03M in 2025" : "First response, not Median first response"})`);
  }
  // A page's own title outranks its sections: when the first title on the surface (in reading order, outside a Card or
  // Widget) is followed by other titles, it is the page's, and takes variant page (text-2xl, a level 1 heading).
  {
    const order = [], seen = new Set(), boxed = new Set();
    const go = (id, inBox) => { const c = byId.get(id); if (!c || seen.has(id)) return; seen.add(id); order.push(c); if (inBox) boxed.add(id); childrenOf(c).forEach((k) => go(k, inBox || /^(card|widget|stat|modal|popover|drawer)$/i.test(c.component))); };
    go("root", false);
    const titles = order.filter((c) => /^text$/i.test(c.component) && (c.variant === "title" || c.variant === "page"));
    const pageVariant = titles.some((c) => c.variant === "page") || order.some((c) => /^heading$/i.test(c.component));
    // Titles side by side in one Row or Grid (a board's columns) are peers, not a page over its sections.
    const parent = new Map(); for (const c of order) for (const k of childrenOf(c)) if (!parent.has(k)) parent.set(k, c.id);
    const lanes = (id) => { const out = []; for (let p = parent.get(id); p; p = parent.get(p)) if (/^(row|grid)$/i.test(byId.get(p)?.component)) out.push(p); return out; };
    const peers = titles.length > 1 && lanes(titles[0].id).some((g) => titles.slice(1).some((t) => lanes(t.id).includes(g)));
    if (!pageVariant && titles.length > 1 && !boxed.has(titles[0].id) && !peers) add("page-title", titles[0].id, `${titles[0].id}: "${String(titles[0].text).slice(0, 40)}" names the page, over ${titles.length - 1} section title(s) at the same size; give it variant: "page", so the page's title outranks its sections`);
  }
  // A chart inside a Card sits in the card's padding already: a card frame would draw a card in a card, and flush
  // (the insets of a widget whose body bleeds) would pad it twice. It takes frame none.
  for (const card of input.components.filter((c) => /^card$/i.test(c.component))) for (const c of under(card)) if (c && /^chart$/i.test(c.component) && (c.frame ?? "none") !== "none") add("card-chart", c.id, `${c.id}: a chart inside a Card takes frame: "none"; the card's padding is its inset (frame ${c.frame} pads it again)`);
  // Every {path} a prop binds needs a starting value in data, so the surface opens with what the agent says it holds.
  const paths = [];
  const walk = (v) => { if (v && typeof v === "object") { if (typeof v.path === "string" && Object.keys(v).length === 1) paths.push(v.path); else Object.values(v).forEach(walk); } };
  input.components.forEach(walk);
  const at = (path) => pathKeys(path).reduce((o, k) => (o == null || !Object.hasOwn(o, k) ? undefined : o[k]), input.data || {});
  for (const path of new Set(paths)) if (at(path) === undefined) add("bound-data", path, `${path} is bound but data has no starting value for it (use "" or false for an empty field)`);
  return problems;
}

// ---- Applying ------------------------------------------------------------------------------------------------------

const index = (doc) => new Map(doc.components.map((c, i) => [c.id, i]));
// A component's children, or none when it holds something else there (the catalog check names that).
const kidsOf = (c) => (Array.isArray(c.children) ? c.children : []);
const parentsOf = (doc, cid) => doc.components.filter((c) => kidsOf(c).includes(cid)).map((c) => ({ parent: c.id, at: c.children.indexOf(cid) }));
// A data path's keys. None may name an object's prototype (__proto__, constructor, prototype): set through, one would
// change every object in the process, not the surface's data.
const UNSAFE = new Set(["__proto__", "constructor", "prototype"]);
// Each key is a JSON pointer segment, read as the runtime reads it (pathKeys in packages/components/lib/render.mjs): ~1 is a slash, ~0 a tilde, and
// an empty segment an empty key, so /a//b and /a/ name the keys the runtime's getAt and setAt do. "/" alone is the
// root, which a data step can't set or unset.
const segments = (path) => (path === "/" ? [] : path.split("/").slice(1));
// The path segment of one key, the inverse of keysOf's reading: ~ as ~0, then / as ~1.
export const escapeKey = (key) => String(key).replace(/~/g, "~0").replace(/\//g, "~1");
// A path's keys, unescaped: the one reader for data steps and composition's bound paths.
const pathKeys = (path) => segments(path).map((s) => s.replace(/~1/g, "/").replace(/~0/g, "~"));
const keysOf = (path) => {
  const ks = pathKeys(path);
  // An empty top-level key has no path of its own (/ is the root), so no step could undo it or a message carry it.
  if (ks.length && ks[0] === "") fail(`data: an empty top-level key has no path (${path}); name the key`);
  return ks.map((k) => (UNSAFE.has(k) ? fail(`data: ${k} can't be a key in a path (${path}); name the data's own keys`) : k));
};

function detach(doc, cid) {
  for (const c of doc.components) if (kidsOf(c).includes(cid)) c.children = c.children.filter((x) => x !== cid);
}
function attach(doc, cid, parent, at, catalog) {
  const p = doc.components.find((c) => c.id === parent) || fail(`no component #${parent} to put #${cid} in`);
  if (p.children === undefined && catalog && !catalog.components[p.component]?.properties?.children) fail(`#${parent} (${p.component}) holds no children; give it a slot with set or put`);
  p.children = [...kidsOf(p)];
  const n = at === undefined ? p.children.length : Math.min(at, p.children.length);
  p.children.splice(n, 0, cid);
}
function descends(doc, from, target) {
  const byId = new Map(doc.components.map((c) => [c.id, c]));
  const seen = new Set();
  const walk = (x) => { if (x === target) return true; if (seen.has(x)) return false; seen.add(x); return childrenOf(byId.get(x) || {}).some(walk); };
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
    for (const [k, v] of Object.entries(a.props)) { setOwn(old, k, clone(entryOf(c, k)) ?? null); if (v === null) delete c[k]; else setOwn(c, k, clone(v)); }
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
  for (const c of doc.components) if (c.children !== undefined && !Array.isArray(c.children)) errors.push(`#${c.id}: children must be a list of ids`);
  for (const c of doc.components) for (const child of childrenOf(c)) if (!ids.has(child)) errors.push(`#${c.id}: child #${child} isn't a component`);
  if (catalog) errors.push(...schemaErrors(doc, catalog));
  return errors;
}
// The components named (every one by default) against their schemas in the catalog.
export function schemaErrors(doc, catalog, ids = doc.components.map((c) => c.id)) {
  const errors = [];
  for (const cid of new Set(ids)) {
    const c = doc.components.find((x) => x.id === cid);
    if (!c) continue;
    const schema = entryOf(catalog.components, c.component);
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
    for (const p of new Set([...Object.keys(o), ...Object.keys(c)])) if (p !== "children" && JSON.stringify(entryOf(o, p)) !== JSON.stringify(entryOf(c, p))) setOwn(props, p, [entryOf(o, p) ?? null, entryOf(c, p) ?? null]);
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

// Whether two values are the same as JSON: an object's keys in any order, a list's items (and so the components, and a
// parent's children) in theirs. Read from the whole surface, since a diff leaves out what it has no line for.
const alike = (a, b) => {
  if (a === b) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object" || Array.isArray(a) !== Array.isArray(b)) return false;
  const [p, q] = [a, b].map((o) => Object.keys(o).filter((k) => o[k] !== undefined));
  return p.length === q.length && p.every((k) => Object.hasOwn(b, k) && alike(a[k], b[k]));
};

// Who may apply what, in one place: a person applies; an agent applies up to proposeAbove components and proposes above.
/** @param {import("./kernel.js").Caller} caller @param {import("./kernel.js").Diff} d @param {import("./kernel.js").Settings} [settings] */
export function decide(caller, d, settings = DEFAULTS) {
  if (caller === "person") return { verdict: "direct", reason: "a person's edit applies" };
  const n = size(d), limit = settings.proposeAbove ?? DEFAULTS.proposeAbove;
  return n > limit ? { verdict: "propose", reason: `touches ${n} components, over ${limit}: a person accepts it` } : { verdict: "direct", reason: `touches ${n} of at most ${limit} components` };
}

// A transaction: lines or steps, all or nothing. Returns {status: applied | planned | proposed | refused, doc, steps,
// inverse, diff, errors, reason}. doc is the surface after (as it was unless applied). unchanged is true on one applied or
// planned whose surface ends as it began: there is nothing to keep or undo.
// lint (true for composition, or a function from a surface to problems) refuses a transaction whose result has a
// problem the surface before it didn't, so a surface that already breaks a rule still takes edits that don't add one.
/**
 * @param {import("./kernel.js").SurfaceDoc} doc
 * @param {Parameters<typeof import("./kernel.js").run>[1]} input
 * @param {Parameters<typeof import("./kernel.js").run>[2]} [options]
 * @returns {import("./kernel.js").Result}
 */
export function run(doc, input, { catalog = null, caller = "person", plan = false, settings = DEFAULTS, why, lint = null } = {}) {
  const errors = [];
  let steps = [];
  for (const [n, item] of (Array.isArray(input) ? input : [input]).entries()) {
    try { steps.push(typeof item === "string" ? parse(item) : item); } catch (e) { if (!(e instanceof KernelError)) throw e; errors.push(`line ${n + 1}: ${e.message}`); }
  }
  why = oneLine(why);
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
  if (!errors.length && lint) {
    // lint: true knows a problem by its rule and subject (findings), so an edit to a component that already has one
    // isn't refused for it; a function's problems are compared as whole sentences.
    const found = lint === true ? findings : (d) => lint(d).map((text) => ({ key: text, parts: [], text }));
    const had = new Map(found(start).map((f) => [f.key, new Set(f.parts)]));
    for (const f of found(cur)) if (!had.has(f.key) || f.parts.some((p) => !had.get(f.key).has(p))) errors.push(`lint: ${f.text}`);
  }
  const d = diff(start, cur);
  if (errors.length) return { status: "refused", doc: start, steps, inverse: [], diff: d, errors };
  const gate = decide(caller, d, settings);
  const same = alike(start, cur) ? { unchanged: true } : {};
  if (plan) return { status: "planned", doc: start, steps, inverse, diff: d, errors, reason: gate.reason, would: gate.verdict === "propose" ? "propose" : "apply", ...same };
  if (gate.verdict === "propose") return { status: "proposed", doc: start, steps, inverse: [], diff: d, errors, reason: gate.reason };
  if (same.unchanged) return { status: "applied", doc: start, steps, inverse: [], diff: d, errors, reason: gate.reason, ...same };
  return { status: "applied", doc: cur, steps, inverse, diff: d, errors, reason: gate.reason };
}

// A session: one surface, its history of applied transactions (each with its why and inverse), undo and redo, and the
// proposals agents left. revision counts the changes, undo and redo with them, so it only goes up: a proposal is for the
// surface it was made on, and accept refuses it as stale once that has changed, though it may look the same again. A
// transaction that changes nothing makes no history, and leaves the redo and the revision as they were. script() is every applied step as text, which replays on a fresh session to the same surface.
export class Session {
  /** @param {import("./kernel.js").SurfaceDoc} doc @param {ConstructorParameters<typeof import("./kernel.js").Session>[1]} [options] */
  constructor(doc, { catalog = null, settings = DEFAULTS, lint = null } = {}) {
    /** @type {import("./kernel.js").SurfaceDoc} */
    this.doc = clone(doc);
    this.catalog = catalog;
    this.settings = settings;
    this.lint = lint;
    /** @type {import("./kernel.js").Session["history"]} */
    this.history = [];
    /** @type {import("./kernel.js").Session["undone"]} */
    this.undone = [];
    /** @type {import("./kernel.js").Session["proposals"]} */
    this.proposals = [];
    this.revision = 0;
  }
  /** @param {Parameters<import("./kernel.js").Session["run"]>[0]} input @param {Parameters<import("./kernel.js").Session["run"]>[1]} [options] */
  run(input, { caller = "person", plan = false, why } = {}) {
    const r = run(this.doc, input, { catalog: this.catalog, caller, plan, settings: this.settings, why, lint: this.lint });
    if (r.status === "applied" && !r.unchanged) { this.doc = r.doc; this.revision++; this.history.push({ why: oneLine(r.steps[0]?.why ?? why), steps: r.steps, inverse: r.inverse }); this.undone = []; }
    if (r.status === "proposed") r.proposal = this.proposals.push(clone({ steps: r.steps, diff: r.diff, reason: r.reason, base: { revision: this.revision, doc: r.doc } })) - 1;
    return r;
  }
  accept(n) {
    const p = this.proposals[n] || fail(`no proposal ${n}`);
    const now = { surfaceId: this.doc.surfaceId, components: this.doc.components || [], data: this.doc.data || {} };
    if (p.base.revision !== this.revision || !alike(p.base.doc, now)) return { status: "refused", stale: true, doc: now, steps: clone(p.steps), inverse: [], diff: diff(now, now), errors: [`proposal ${n} is stale: the surface changed after it was made. Run its steps again for a new one`] };
    const r = this.run(p.steps, { caller: "person" });
    if (r.status === "applied") this.proposals[n] = null;  // a stale one stays, so its steps can be read and run again
    return r;
  }
  undo() {
    const t = this.history.at(-1);
    if (!t) return null;
    const r = run(this.doc, t.inverse, { catalog: null, caller: "person" });
    if (r.status !== "applied") fail(`undo couldn't apply: ${r.errors.join("; ")}`);  // the transaction stays in history
    this.history.pop();
    this.doc = r.doc;
    this.revision++;
    this.undone.push(t);
    return t;
  }
  redo() {
    const t = this.undone.at(-1);
    if (!t) return null;
    const r = run(this.doc, t.steps, { catalog: this.catalog, caller: "person" });
    if (r.status !== "applied") fail(`redo couldn't apply: ${r.errors.join("; ")}`);  // it stays, as an undo does
    this.undone.pop();
    this.doc = r.doc;
    this.revision++;
    this.history.push({ ...t, inverse: r.inverse });
    return t;
  }
  script() { return this.history.flatMap((t) => t.steps.map(print)).join("\n"); }
}

// The steps that take one surface to another, for a door that holds whole surfaces (the studio's versions): each
// component gone is removed, each new or changed one put whole, each top-level data key that differs set or unset.
// Run on before, they make after (its components' order aside, which A2UI doesn't read: children do).
export function transition(before, after, why) {
  const was = new Map((before.components || []).map((c) => [c.id, JSON.stringify(c)])), now = new Set((after.components || []).map((c) => c.id));
  const b = before.data || {}, a = after.data || {};
  const steps = [
    ...[...was.keys()].filter((id) => !now.has(id)).map((id) => ({ op: "remove", args: { id } })),
    ...(after.components || []).filter((c) => was.get(c.id) !== JSON.stringify(c)).map((c) => ({ op: "put", args: { component: clone(c) } })),
    ...[...new Set([...Object.keys(b), ...Object.keys(a)])].filter((k) => JSON.stringify(b[k]) !== JSON.stringify(a[k])).map((k) => (k === "" ? fail("transition: an empty top-level data key has no path (/ is the root); name the key") : k)).map((k) => ({ op: "data", args: Object.hasOwn(a, k) ? { path: `/${escapeKey(k)}`, value: clone(a[k]) } : { path: `/${escapeKey(k)}` } })),
  ];
  return why ? steps.map((s) => ({ ...s, why })) : steps;
}

// A2UI messages to a surface and back.
export function fromMessages(messages) {
  const doc = { surfaceId: null, components: [], data: {} };
  for (const m of messages) {
    if (m.createSurface) doc.surfaceId = m.createSurface.surfaceId;
    if (m.updateComponents) { doc.surfaceId ??= m.updateComponents.surfaceId; for (const c of m.updateComponents.components) doc.components = applyStep(doc, { op: "put", args: { component: c } }).doc.components; }
    if (m.updateDataModel) {
      const { path, value: v } = m.updateDataModel;
      // No path is the root, as A2UI reads it (the runtime's catalog asks for one, but a file may leave it out).
      if (path !== undefined && typeof path !== "string") fail(`updateDataModel: the path is a JSON pointer, not ${JSON.stringify(path)}`);
      // The root, as A2UI and the runtime read it: the whole data model becomes the value, an object.
      if (path === undefined || path === "/") doc.data = v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(clone(v)).map(([key, x]) => [key === "" || UNSAFE.has(key) ? fail(`updateDataModel: the whole data model can't hold the key ${JSON.stringify(key)}`) : key, x])) : fail("updateDataModel: the value at / is the whole data model, so it must be an object");
      else doc.data = applyStep(doc, { op: "data", args: { path, value: v } }).doc.data;
    }
  }
  return doc;
}
export function toMessages(doc) {
  const surfaceId = doc.surfaceId;
  if (Object.hasOwn(doc.data || {}, "")) fail("toMessages: an empty top-level data key has no path (/ is the root); name the key");
  return [{ createSurface: { surfaceId, catalogId: "nowind" } }, ...Object.entries(doc.data || {}).map(([k, value]) => ({ updateDataModel: { surfaceId, path: `/${escapeKey(k)}`, value } })), { updateComponents: { surfaceId, components: doc.components } }];
}
