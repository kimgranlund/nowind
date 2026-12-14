const __chart = (() => {
// Chart geometry for the chart contract, after native-dom-charts' geometry: pure functions from data to percentages of
// the plot, so every mark is an HTML element placed by custom properties (--x, --y, --w, --h, --shape) and the chart
// fills whatever container holds it. No DOM, no SVG, no measuring; it runs in node and in the browser, and render.mjs
// calls it through a contract's derive.

const STEPS = [1, 2, 2.5, 5, 10];
const r = (n) => Math.round(n * 100) / 100;
const finite = (v) => v !== null && v !== undefined && v !== "" && Number.isFinite(Number(v));

// A tick step near a quarter of the span, on the 1, 2, 2.5, 5 ladder.
function niceStep(span, count = 4) {
  if (!(span > 0)) return 1;
  const raw = span / count, mag = 10 ** Math.floor(Math.log10(raw));
  return STEPS.find((s) => s * mag >= raw) * mag;
}

// A value as printed: grouped digits, at most one decimal, a true minus, the prefix and unit beside it.
function format(v, { prefix = "", unit = "" } = {}) {
  const rounded = Math.round(v * 10) / 10;  // the sign follows the printed digits, so -0.04 prints 0, not −0
  const n = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 }).format(Math.abs(rounded));
  return `${rounded < 0 ? "−" : ""}${prefix}${n}${unit}`;
}

// The domain: min and max given, else from the data. Columns and areas show magnitude, so they include zero, as in
// native-dom-charts; a line includes it only when the data sits near it (its low end within half its span of zero),
// and otherwise fits the data, so its shape takes the height (a response time from 15 to 24 minutes, a share price).
function scale(values, { kind = "column", min, max, nice = true } = {}) {
  let lo = Math.min(...values), hi = Math.max(...values);
  const near = lo >= 0 ? lo <= (hi - lo) / 2 : hi >= 0 || -hi <= (hi - lo) / 2;
  if (kind === "column" || kind === "area" || (kind === "line" && near)) { lo = Math.min(0, lo); hi = Math.max(0, hi); }
  lo = min ?? lo; hi = max ?? hi;  // a given bound wins before the step is chosen, so the ticks fit what is drawn
  let step = niceStep(hi - lo || Math.abs(hi) || 1);
  // A full chart's scale ends on whole steps around the data (with at least a fortieth of the span above the peak),
  // so its top and floor are labelled gridlines in the gutter; a snapshot ends at the data itself. Zero stays the
  // floor where the kind includes it.
  const pad = nice ? (hi - lo) / 20 : 0;
  // Rounding out to whole steps may leave a third of the plot empty (data to 2,050 on a step of 1,000 tops out at
  // 3,000): then the step drops a rung on the 1, 2, 2.5, 5 ladder until the rounded domain overshoots the data by at
  // most a quarter of its span, while it keeps six intervals or fewer.
  const over = (st) => (Math.ceil((hi + pad / 2) / st) * st - hi) + (lo === 0 ? 0 : lo - Math.floor((lo - pad) / st) * st);
  const down = (st) => { const mag = 10 ** Math.floor(Math.log10(st) + 1e-9), k = STEPS.indexOf(Math.round((st / mag) * 10) / 10); return k > 0 ? STEPS[k - 1] * mag : 5 * mag / 10; };
  const intervals = (st) => (Math.ceil((hi + pad / 2) / st) * st - (lo === 0 ? 0 : Math.floor((lo - pad) / st) * st)) / st;
  while (nice && over(step) > (hi - lo) / 4 && intervals(down(step)) <= 6) step = down(step);  // at most six intervals
  lo = min ?? (lo === 0 ? 0 : nice ? Math.floor((lo - pad) / step) * step : lo);  // a floor off zero drops to a whole step, a labelled baseline
  hi = max ?? (nice ? Math.ceil((hi + pad / 2) / step) * step : hi);  // a full chart's top is a whole step too: a labelled gridline over the peak
  if (hi === lo) hi = lo + step;
  const at = (v) => r(((v - lo) / (hi - lo)) * 100);  // percent from the bottom (or the start, for a range)
  const ticks = [];
  for (let v = Math.ceil(lo / step - 1e-9) * step; v <= hi + step / 1e6; v += step) ticks.push({ value: r(v), y: at(v) });
  return { min: lo, max: hi, step, at, ticks };
}

// Monotone smoothstep between samples (native-dom-charts' area curve): it stays between neighbouring values, so it
// never overshoots the data.
function smooth(points, sub) {
  if (points.length < 2 || sub < 2) return points;
  const out = [];
  for (let i = 0; i < points.length - 1; i++) for (let j = 0; j < sub; j++) {
    const t = j / sub, u = t * t * (3 - 2 * t), a = points[i], b = points[i + 1];
    out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * u });
  }
  out.push(points.at(-1));
  return out;
}

// One continuous ribbon about a run of points, with bounded miter joins. The direction of each normal comes from the
// plot's aspect (known for fit=ratio, assumed for fill) and the offset is in pixels, so the stroke keeps its width at
// any size with no measuring: calc(x% + nx px) calc(y% + ny px).
function ribbon(points, { aspect = 16 / 9, stroke = 2 } = {}) {
  if (points.length < 2) return "";
  const p = points.map((v) => ({ x: v.x * aspect, y: v.y }));
  const normals = p.slice(1).map((v, i) => { const dx = v.x - p[i].x, dy = v.y - p[i].y, l = Math.hypot(dx, dy) || 1; return { x: -dy / l, y: dx / l }; });
  const edge = points.map((v, i) => {
    const a = normals[Math.max(0, i - 1)], b = normals[Math.min(i, normals.length - 1)];
    const den = Math.max(0.25, 1 + a.x * b.x + a.y * b.y);
    return { ...v, nx: (a.x + b.x) / den, ny: (a.y + b.y) / den };
  });
  const side = (v, s) => { const ox = r(v.nx * s * stroke / 2), oy = r(v.ny * s * stroke / 2); return `calc(${r(v.x)}% ${ox < 0 ? "-" : "+"} ${Math.abs(ox)}px) calc(${r(v.y)}% ${oy < 0 ? "-" : "+"} ${Math.abs(oy)}px)`; };
  return `polygon(${[...edge.map((v) => side(v, 1)), ...[...edge].reverse().map((v) => side(v, -1))].join(", ")})`;
}

// Everything a chart contract draws, from its props: the scale and its ticks, one point per datum, the line and area
// runs (a missing value splits them; a run of one is a dot), the x labels in density tiers, and the table rows.
// The paint of each part of a stacked column, bottom up, and of its legend swatch: shades of the chart's tone, its
// solid (9), then 11 and 12 (a mark holds no text, so the paint contract allows them), then 5.
const TONES = { accent: "accent-1", success: "success", danger: "danger" };
const parts = (tone = "accent") => [9, 11, 12, 5].map((step) => `bg-${TONES[tone] || "accent-1"}-${step}`);

function chart({ kind = "column", data = [], stack = [], tone = "accent", reference, referenceLabel, min, max, prefix, unit, fit = "ratio", size = "full", stroke = 2 } = {}) {
  const fmt = (v) => format(v, { prefix, unit });
  const range = kind === "range", curve = kind === "line" || kind === "area", stacked = kind === "stacked";
  const bars = kind === "column" || kind === "histogram" || stacked;
  const sum = (d) => (Array.isArray(d.parts) ? d.parts.reduce((a, b) => a + Number(b || 0), 0) : NaN);
  const valueOf = (d) => (stacked ? sum(d) : Number(d.value));
  const known = (d) => (range ? finite(d.low) && finite(d.high) : stacked ? Array.isArray(d.parts) && d.parts.length > 0 : finite(d.value));
  const values = data.filter(known).flatMap((d) => (range ? [Number(d.low), Number(d.high)] : [valueOf(d)])).concat(finite(reference) ? [Number(reference)] : []);
  if (!values.length) return { empty: true, ticks: [], gutter: [], points: [], runs: [], dots: [], bridges: [], legend: [] };
  const s = scale(values, { kind: bars ? "column" : kind, min, max, nice: size !== "snapshot" });
  const n = data.length, slot = 100 / n;
  const zero = s.at(Math.min(Math.max(0, s.min), s.max));
  // Labels: about three in a narrow box, and from the @md container width up every label to eight, about six past it.
  // Each width keeps one even step that counts from the current label (which always shows), so the ends show when the
  // step reaches them. Every label centres under its point but a curve's last, which ends at it, so it stays inside the
  // plot's edge (the first has the gutter beside it).
  const every = Math.max(1, Math.ceil((n - 1) / 3)), half = n <= 8 ? 1 : Math.ceil(n / 6);
  // Bars share the width evenly. Columns and stacked columns keep one gap, 0.7 of a bar, between bars and at both
  // edges, so the spacing reads the same everywhere; a histogram's bins sit flush to the edges with a narrow gap, so
  // the distribution reads as one shape.
  const ratio = kind === "histogram" ? 0.06 : 0.7, edge = kind === "histogram" ? 0 : 1;
  const cw = 100 / (n + ratio * (n - 1 + 2 * edge)), cg = cw * ratio;
  const colX = (i) => edge * cg + i * (cw + cg);
  const xOf = (i) => r(curve ? (n === 1 ? 50 : (i / (n - 1)) * 100) : bars ? colX(i) + cw / 2 : (i + 0.5) * slot);
  const at = data.findIndex((d) => d.current === true);
  const from = at >= 0 ? at : 0;
  const points = data.map((d, i) => {
    const k = Math.abs(i - from);
    const narrow = k % every === 0, wide = k % half === 0;
    const show = d.current === true || (narrow && wide) ? "flex" : wide ? "hidden @md:flex" : narrow ? "flex @md:hidden" : "hidden";
    const p = { label: d.label, icon: d.icon, heading: d.title || d.label, current: d.current === true, cx: xOf(i), x: r(colX(i)), w: r(cw), show, known: known(d), lean: curve && i === n - 1 && n > 1 ? "justify-end" : "justify-center", nudge: "" };
    if (!p.known) return { ...p, text: "No data" };
    if (range) {
      const lo = s.at(Number(d.low)), hi = s.at(Number(d.high));
      const now = finite(d.value) ? Math.min(100, Math.max(0, s.at(Number(d.value)))) : null;  // a marker where the value is now (the temperature today)
      return { ...p, lo, span: r(hi - lo), now, marked: now !== null, low: fmt(Number(d.low)), high: fmt(Number(d.high)), text: `${fmt(Number(d.low))} to ${fmt(Number(d.high))}${now !== null ? `, now ${fmt(Number(d.value))}` : ""}` };
    }
    const v = valueOf(d), y = s.at(v);
    const q = { ...p, y, top: r(100 - y), y0: r(Math.min(y, zero)), h: r(Math.abs(y - zero)), neg: v < 0, text: fmt(v), bar: bars && !stacked, stack: stacked };
    q.corner = kind === "histogram" ? "rounded-ss-xs rounded-se-xs" : v < 0 ? "rounded-es-sm rounded-ee-sm" : "rounded-ss-sm rounded-se-sm";
    if (stacked) {
      q.segments = d.parts.map((part, j) => ({ h: r(v ? (Number(part || 0) / v) * 100 : 0), paint: parts(tone)[j % 4], name: stack[j] ?? `Part ${j + 1}`, value: fmt(Number(part || 0)) }));
      q.text = `${fmt(v)}: ${d.parts.map((part, j) => `${stack[j] ?? `Part ${j + 1}`} ${fmt(Number(part || 0))}`).join(", ")}`;
    }
    return q;
  });
  // Hover: each datum owns a strip of the plot, halfway to each neighbour; the strip is an interest invoker whose
  // tooltip is a popover in the top layer, anchored to the point (tx, ty), so no container clips it.
  points.forEach((p, i) => {
    if (range || !p.known) return;
    const lo = i === 0 ? 0 : (points[i - 1].cx + p.cx) / 2;  // the strip runs halfway to each neighbour
    const hi = i === n - 1 ? 100 : (points[i + 1].cx + p.cx) / 2;
    p.hx = r(lo); p.hw = r(hi - lo); p.tx = r(((p.cx - lo) / (hi - lo || 1)) * 100);
    p.ty = r(p.neg ? zero : p.y);  // the tooltip opens above its anchor: a point's value, or a negative column's top (zero)
  });
  const runs = [], dots = [], bridges = [];
  if (curve) {
    const aspect = fit === "ratio" ? 16 / 9 : 2;
    let cur = [];
    const flush = () => {
      if (cur.length === 1) dots.push({ x: cur[0].x, y: r(100 - cur[0].y) });
      if (cur.length > 1) {
        const pts = kind === "area" ? smooth(cur, Math.min(10, Math.max(2, Math.ceil(48 / n)))) : cur;
        const base = r(100 - zero);
        runs.push({
          stroke: ribbon(pts, { aspect, stroke }),
          area: `polygon(${r(pts[0].x)}% ${base}%, ${pts.map((q) => `${r(q.x)}% ${r(q.y)}%`).join(", ")}, ${r(pts.at(-1).x)}% ${base}%)`,
        });
      }
      cur = [];
    };
    points.forEach((p) => (p.known ? cur.push({ x: p.cx, y: p.top }) : flush()));
    flush();
    // The current point is marked on the line, so the value the card is about shows where it sits.
    for (const p of points) if (p.current && p.known) dots.push({ x: p.cx, y: p.top });
    // A gap is bridged by a faint dashed ribbon from the last point before it to the first after it.
    let prev = null, gap = false;
    for (const p of points) {
      if (!p.known) { gap = prev !== null; continue; }
      if (gap) bridges.push({ shape: ribbon([prev, { x: p.cx, y: p.top }], { aspect, stroke }) });
      prev = { x: p.cx, y: p.top }; gap = false;
    }
  }
  const ticks = s.ticks.map((t) => ({ ...t, text: fmt(t.value) }));
  // The values sit in a gutter beside the plot, every tick from the floor up, off the marks.
  const gutter = s.ticks.map((t) => ({ ...t, text: t.value === 0 ? "0" : fmt(t.value) }));  // zero needs no unit
  // A reference line (an average, a target) across the plot, with its value and label in a pill at the start.
  const ref = finite(reference) && !range ? { y: s.at(Number(reference)), text: `${fmt(Number(reference))}${referenceLabel ? " " + referenceLabel : ""}` } : null;
  // With a current datum, the others step back, so the eye lands on it.
  const anyCurrent = points.some((p) => p.current);
  points.forEach((p) => { p.dim = anyCurrent && !p.current; p.pill = p.current ? "bg-accent-1-3 fg-accent-1-11" : "fg-neutral-11"; });
  const legend = stacked ? stack.map((label, j) => ({ label, paint: parts(tone)[j % 4] })) : [];
  return { empty: false, curve, legend, ref: !!ref, refY: ref?.y, refText: ref?.text, gutter, min: s.min, max: s.max, ticks, points, runs, dots, bridges };
}

// A dot grid (the days of a month, the weeks of a year) in rows of `columns`, each dot painted by its state: filled
// (done, past: the neutral solid, quieter than the text so the past doesn't shout), current (today, now) or empty (to come). A short last row keeps its cells, so the dots stay one size.
// Every dot carries a border width (transparent on a fill): a flex-1 cell's border adds to its share, so a row mixing
// bordered and borderless dots would draw its columns unevenly.
const DOT = { filled: "border border-transparent bg-neutral-5 fg-neutral-11", current: "border border-transparent bg-accent-1-9 fg-accent-1-contrast", empty: "border border-neutral-6" };
function dots({ items = [], columns = "7", headers = [] } = {}) {
  const n = Number(columns) || 7, rows = [];
  for (let i = 0; i < items.length; i += n) {
    const cells = items.slice(i, i + n).map((d) => ({ ...d, text: d.text ?? "", paint: DOT[d.state] || DOT.empty, shown: true }));
    while (cells.length < n) cells.push({ text: "", paint: "border border-transparent invisible", shown: false });
    rows.push({ cells });
  }
  return { rows, headers: headers.map((h) => ({ text: h })), filled: items.filter((d) => d.state === "filled" || d.state === "current").length, total: items.length };
}

// The derive functions a contract may name: each takes the props and returns one value the templates read.
// A stepped slider over a list of named levels (a composer's thinking): the last step and the chosen level's step.
function steps({ levels = [], level } = {}) {
  return { max: Math.max(0, levels.length - 1), index: Math.max(0, levels.indexOf(level)) };
}

// A trace's roll-up: failed if any step failed, running while one runs, waiting when none has started, else done.
function trace({ items = [] } = {}) {
  const s = items.map((i) => i.state);
  return { state: s.includes("failed") ? "failed" : s.includes("running") ? "running" : s.every((x) => x === "waiting") ? "waiting" : "done" };
}
trace.values = { state: ["done", "running", "waiting", "failed"] };  // what the contracts check holds a variant on roll.state to

// A table cell's value: a duration (2 h 40 min, 1d 4h, 90 s) in seconds, a figure (€48k, 1,284, 99.98%, −3.2M) as a
// number, otherwise null, so a sortable table puts "48 min" below "2 h 40 min" and a bar column sizes "€950k" by its value.
const UNIT = { d: 86400, day: 86400, days: 86400, h: 3600, hr: 3600, hrs: 3600, hour: 3600, hours: 3600, m: 60, min: 60, mins: 60, minute: 60, minutes: 60, s: 1, sec: 1, secs: 1, second: 1, seconds: 1 };
const SCALE = { k: 1e3, K: 1e3, M: 1e6, m: 1e6, B: 1e9, bn: 1e9 };
function cellValue(text) {
  const t = String(text).trim().replace(/[−‒–]/g, "-");
  const parts = [...t.matchAll(/(\d+(?:\.\d+)?)\s*([a-z]+)/gi)];
  const unit = (u) => (u === "M" ? undefined : UNIT[u.toLowerCase()]);  // M is millions (1.2M), never minutes
  if (parts.length && parts.every((p) => unit(p[2]) !== undefined) && t.replace(/(\d+(?:\.\d+)?)\s*([a-z]+)/gi, "").trim() === "")
    return parts.reduce((sum, p) => sum + Number(p[1]) * unit(p[2]), 0);
  const m = t.match(/^([+-])?\s*(?:US\$|CHF|[$€£¥#])?\s*([+-])?(\d[\d,  ]*(?:\.\d+)?)\s*(k|K|M|m|B|bn)?\s*(%|pts?|[$€£¥])?$/);
  if (!m) return null;
  const n = Number(m[3].replace(/[,  ]/g, "")) * (SCALE[m[4]] ?? 1);
  return (m[1] === "-" || m[2] === "-") ? -n : n;
}

// Sort order for two cells: figures and durations by value and before text; text numeric-aware.
function compareCells(a, b) {
  const x = cellValue(a), y = cellValue(b);
  if (x !== null && y !== null) return x - y;
  if (x !== null) return -1;
  if (y !== null) return 1;
  return String(a).localeCompare(String(b), undefined, { numeric: true });
}

// A table's bar columns (a share, a count against the others): each cell becomes its figure with a bar sized by the
// figure against the column's largest, as markup the cell writes as is. Other cells pass through.
const escText = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
function tableBars({ columns = [], rows = [] } = {}) {
  const bars = columns.map((c, i) => (c && c.bar ? i : -1)).filter((i) => i >= 0);
  if (!bars.length || !Array.isArray(rows)) return rows;
  const max = Object.fromEntries(bars.map((i) => [i, Math.max(0, ...rows.map((r) => cellValue(typeof r[i] === "string" ? r[i] : "") ?? 0))]));
  return rows.map((r) => r.map((cell, i) => {
    if (!bars.includes(i) || typeof cell !== "string") return cell;
    const v = cellValue(cell), w = v !== null && max[i] > 0 ? Math.max(0, Math.min(100, (v / max[i]) * 100)) : 0;
    return { html: `<span class="flex items-center gap-3"><span class="block grow min-w-24 h-2 rounded-full bg-neutral-3 overflow-hidden" aria-hidden="true"><span class="block h-full w-(--w) rounded-full bg-accent-1-9" style="--w: ${+w.toFixed(1)}%"></span></span><span class="shrink-0 tabular-nums">${escText(cell)}</span></span>`, text: cell };
  }));
}

const DERIVE = { chart, dots, steps, trace, tableBars };

return { niceStep, format, scale, smooth, ribbon, parts, chart, dots, steps, trace, cellValue, compareCells, tableBars, DERIVE };
})();

const __schema = (() => {
// A small JSON Schema check, for the subset Nowind's schemas use: $ref (to #/$defs, or file.json#/$defs in a schema passed
// in registry), anyOf, type, const, enum, required,
// properties, additionalProperties, items, minItems, minLength, pattern, minimum. Errors are pushed as strings.
function validate(value, sch, where, errors, path = "", rootSchema = sch, registry = {}) {
  if (sch.$ref) {
    // #/$defs/x points into this schema; file.json#/$defs/x into another one the caller passed in registry.
    const [file, pointer = ""] = sch.$ref.split("#");
    const base = file ? registry[file] : rootSchema;
    if (!base) { errors.push(`${where}: the schema refers to ${file}, which wasn't loaded`); return; }
    return validate(value, pointer.replace(/^\//, "").split("/").filter(Boolean).reduce((o, k) => o[k], base), where, errors, path, base, registry);
  }
  const at = `${where}${path ? ` at ${path}` : ""}`;
  if (sch.anyOf) {
    const tries = sch.anyOf.map((alt) => { const e = []; validate(value, alt, where, e, path, rootSchema, registry); return e; });
    if (!tries.some((e) => !e.length)) errors.push(`${at}: matches none of its allowed forms (${tries.map((e) => e[0]?.split(": ").slice(1).join(": ")).join("; ")}).`);
    return;
  }
  const kind = Array.isArray(value) ? "array" : value === null ? "null" : Number.isInteger(value) ? "integer" : typeof value;
  if (sch.const !== undefined && value !== sch.const) return errors.push(`${at}: must be ${JSON.stringify(sch.const)}.`);
  if (sch.enum && !sch.enum.includes(value)) return errors.push(`${at}: must be one of ${sch.enum.join(", ")}.`);
  if (sch.type && !(sch.type === kind || (sch.type === "number" && kind === "integer"))) return errors.push(`${at}: must be ${sch.type}, is ${kind}.`);
  if (kind === "string") {
    if (sch.minLength && value.length < sch.minLength) errors.push(`${at}: must not be empty.`);
    if (sch.pattern && !new RegExp(sch.pattern).test(value)) errors.push(`${at}: must match ${sch.pattern}.`);
  }
  if ((kind === "integer") && sch.minimum !== undefined && value < sch.minimum) errors.push(`${at}: must be at least ${sch.minimum}.`);
  if (kind === "array") {
    if (sch.minItems && value.length < sch.minItems) errors.push(`${at}: needs at least ${sch.minItems} item(s).`);
    if (sch.items) value.forEach((x, i) => validate(x, sch.items, where, errors, `${path}[${i}]`, rootSchema, registry));
  }
  if (kind === "object") {
    for (const r of sch.required ?? []) if (!(r in value)) errors.push(`${at}: needs ${r}.`);
    for (const [k, x] of Object.entries(value)) {
      const p = sch.properties?.[k];
      if (p) validate(x, p, where, errors, `${path}.${k}`, rootSchema, registry);
      else if (sch.additionalProperties === false) errors.push(`${at}: ${k} isn't in the schema.`);
      else if (typeof sch.additionalProperties === "object") validate(x, sch.additionalProperties, where, errors, `${path}.${k}`, rootSchema, registry);
    }
  }
}


return { validate };
})();

const __render = (() => {
// Renders a component contract (packages/components/components/*.json) with props into Nowind markup: an HTML string, no DOM, so
// it runs the same in node (tooling/checks/contracts.mjs) and in a browser (the playground). The contract's parts say what to
// render; its variants pick classes by prop value. Small template forms, used in class, attrs and text:
//   {prop}             the prop's value (escaped)
//   {prop|cond}        the prop's value only when cond holds (see when)
//   {prop?text}        text when the prop is set, where text may hold {other}
//   {?cond:yes:no}     yes when cond holds, else no (aria-selected="{?index=0:true:false}"); yes and no may hold {name}
//   {item}, {index}    the option and its position, in a part that repeats (each) or a slot's wrap
//   {ordinal}          the position counted from 1, for a step's number
// A part's html names a value holding markup already rendered (item.html: a component in a table cell), written as is.
//   {item.field}       a field of the item (and prev.field, the item before; row.last, column.align in a nested repeat), when the prop is a list of items (type items: an icon and a label)
// A part's when (and cond above) is one or more tests joined by &: prop (set), !prop (unset), prop=value, prop!=value,
// and prop<value, prop>value for numbers. A name may be item.field, index or last (true on a repeat's last item), and
// a value @prop compares with another prop (item.value=@value: this item is the chosen one).
// An attribute whose template is exactly {prop} for a boolean prop is present only when the prop is true, and any
// attribute that comes out empty is left out. A variants key may carry a condition, prop|cond: the class set applies
// only when cond holds (inheritSize|size!=icon). A part with a slot holds the children prop it names: an array of
// already-rendered HTML strings (the A2UI runtime renders each child component first); with wrap, each child sits in
// that element (a carousel's slides in <li>). A contract's derive ({"plot": "chart"}) computes a value from the props
// before rendering, with a pure function from chart-geometry.mjs (DERIVE), read in templates like a prop ({plot.area}).

const { DERIVE } = __chart;

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

function withDefaults(contract, props) {
  const out = { ...props };
  for (const [k, p] of Object.entries(contract.props)) if (out[k] === undefined && p.default !== undefined) out[k] = p.default;
  return out;
}

const set = (v) => v !== undefined && v !== null && v !== "" && v !== false;

// A name's value: a prop, or a field of the repeating item (item.icon).
// A dotted name reads a field of an object in scope: item (this repeat's item), prev (the one before it), row (the
// outer repeat, inside a nested one: row.last) or column (the matching entry of the list a nested repeat runs along).
const get = (props, name) => { const i = name.indexOf("."); return i < 0 ? props[name] : props[name.slice(0, i)]?.[name.slice(i + 1)]; };
const operand = (props, v) => (v.startsWith("@") ? String(get(props, v.slice(1))) : v);

function holds(cond, props) {
  if (!cond) return true;
  return cond.split("&").every((t) => {
    t = t.trim();
    let m;
    if ((m = t.match(/^([\w.-]+)!=(.*)$/))) return String(get(props, m[1])) !== operand(props, m[2]);
    if ((m = t.match(/^([\w.-]+)([=<>])(.*)$/))) {
      const a = get(props, m[1]), b = operand(props, m[3]);
      return m[2] === "=" ? String(a) === b : m[2] === "<" ? Number(a) < Number(b) : Number(a) > Number(b);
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
function partClasses(part, props) {
  const out = (part.class ? fill(part.class, props) : "").split(/\s+/).filter(Boolean);
  for (const [key, values] of Object.entries(part.variants || {})) {
    const [prop, cond] = key.split("|");
    if (!holds(cond, props)) continue;
    const v = values[String(get(props, prop))];
    if (v) out.push(...v.split(/\s+/).filter(Boolean));
  }
  return [...new Set(out)];
}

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
    if (whole && props[whole[1]] === "none") continue;
    const v = fill(t, props, item);
    if (v !== "") attrs.push(`${k}="${esc(v)}"`);
  }
  const open = `<${part.element}${attrs.length ? " " + attrs.join(" ") : ""}>`;
  if (["input", "img", "br", "hr"].includes(part.element)) return open;
  const text = part.text ? esc(fill(part.text, props, item)) : "";
  const raw = part.html ? get(props, part.html) || "" : "";  // markup the caller already rendered (a component in a table cell)
  const wrap = (html, i) => {
    if (!part.wrap) return html;
    const at = { ...props, index: i };
    const extra = Object.entries(part.wrap.attrs || {}).map(([k, t]) => [k, t === true ? true : fill(t, at, item)]).filter(([, v]) => v !== "");
    const cls = part.wrap.class ? fill(part.wrap.class, at, item) : "";
    return `<${part.wrap.element}${cls ? ` class="${esc(cls)}"` : ""}${extra.map(([k, v]) => (v === true ? ` ${k}` : ` ${k}="${esc(v)}"`)).join("")}>${html}</${part.wrap.element}>`;
  };
  const kids = part.slot ? (props[part.slot] || []).map(wrap).join("") : (part.children || []).map((c) => renderPart(contract, c, props, item)).join("");
  return `${open}${text}${raw}${kids}</${part.element}>`;
}

function derived(contract, props) {
  const out = { ...props };
  for (const [name, fn] of Object.entries(contract.derive || {})) out[name] = DERIVE[fn](out);
  return out;
}

function render(contract, props = {}) {
  return renderPart(contract, contract.root, derived(contract, withDefaults(contract, props)));
}

// Every part, depth first, for checks that walk the anatomy.
function parts(part, out = []) {
  out.push(part);
  for (const c of part.children || []) parts(c, out);
  return out;
}

// The ids a node points at: its children, and any component held in a table cell or header ({child: id}).
function childIds(node) {
  const out = [...(node.children || [])];
  const walk = (v) => { if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === "object") { if (typeof v.child === "string") out.push(v.child); Object.values(v).forEach(walk); } };
  for (const [k, v] of Object.entries(node)) if (k !== "children" && k !== "action") walk(v);
  return out;
}

// Puts rendered markup where a list or a row holds {child: id}: a cell becomes {html}, an item gains html.
function withChildren(value, draw) {
  if (Array.isArray(value)) return value.map((v) => withChildren(v, draw));
  if (value && typeof value === "object" && typeof value.child === "string") return { ...value, html: draw(value.child) };
  return value;
}

// Renders a component tree: nodes in the flat form A2UI uses ({id, component, …props, children: [ids]}), where component
// is a contract id. The node with id root is drawn (else the first); children are rendered first and handed to the slot
// that takes them. As the A2UI runtime does, an id prop the node leaves out is derived (prefix + the node's id), and a
// prop bound to the data model ({path: "/a/b"}) reads its value from data.
function renderTree(nodes, contracts, { prefix = "", data = {} } = {}) {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const at = (path) => path.split("/").slice(1).reduce((o, k) => (o == null ? undefined : o[k]), data);
  const draw = (id, trail = new Set()) => {
    const node = byId.get(id);
    if (!node || trail.has(id)) return "";
    const contract = contracts[node.component];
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
    if (!MARKS[dom] || value === undefined || value === null || value === "") continue;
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

return { withDefaults, get, holds, partClasses, derived, render, parts, childIds, withChildren, renderTree };
})();

// The A2UI runtime: draws a surface from A2UI messages with Nowind's component contracts. Each component a message
// names is rendered by packages/components/lib/render.mjs from its contract (listed in packages/catalogs/dist/a2ui.catalog.json), so a surface is
// made only of recipes the contracts check. Messages (A2UI's flat form):
//   {createSurface: {surfaceId, catalogId: "nowind"}}
//   {updateComponents: {surfaceId, components: [{id, component: "Button", label: "Send", action: {...}}, …]}}
//   {updateDataModel: {surfaceId, path: "/contact/name", value: "Ada"}}
//   {deleteSurface: {surfaceId}}
// A string or boolean prop may be {path} into the surface's data model; a bound field writes edits back to its path. A
// component with an action calls onAction({surfaceId, componentId, name, context}) when pressed, with the context's
// values resolved from the data model. Every message and component is checked against the catalog first; problems go
// to onError and the rest still draws.
const { render, withChildren } = __render;
const { validate } = __schema;
const { compareCells } = __chart;

const { cellValue } = __chart;
export { cellValue, compareCells };

export async function loadCatalog(url = new URL("../nowind.catalog.runtime.json", import.meta.url)) {
  const catalog = await (await fetch(url)).json();
  const contracts = {};
  // A contract is a file beside the catalog, or the contract itself (dist/nowind.catalog.json embeds them, one request).
  await Promise.all(Object.entries(catalog.contracts).map(async ([name, file]) => {
    contracts[name] = typeof file === "string" ? await (await fetch(new URL(file, url))).json() : file;
  }));
  return { catalog, contracts };
}

// Controls that work without the catalog, wired once per element (a surface, or a docs page): a toolbar's arrow keys
// and toggles, and a resizable split's handle (drag it, or Left, Right, Home and End on it).
const WIRED = new WeakSet();
export function controls(el) {
  if (WIRED.has(el)) return;
  WIRED.add(el);
  el.addEventListener("click", (e) => {
    const b = e.target.closest?.("[role=toolbar] button[aria-pressed]");
    if (b) b.setAttribute("aria-pressed", String(b.getAttribute("aria-pressed") !== "true"));
  });
  el.addEventListener("keydown", (e) => {
    const bar = e.target.closest?.("[role=toolbar]");
    if (bar && ["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) {
      const tools = [...bar.querySelectorAll("button:not([disabled])")], i = tools.indexOf(document.activeElement);
      if (i < 0) return;
      const step = (e.key === "ArrowRight") !== (getComputedStyle(bar).direction === "rtl") ? 1 : -1;
      e.preventDefault();
      (e.key === "Home" ? tools[0] : e.key === "End" ? tools.at(-1) : tools[(i + step + tools.length) % tools.length]).focus();
      return;
    }
    const h = e.target.closest?.("[role=separator][aria-valuenow][aria-controls]");
    if (!h || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
    e.preventDefault();
    const now = +h.getAttribute("aria-valuenow"), rtl = getComputedStyle(h).direction === "rtl";
    const dir = (e.key === "ArrowRight") !== rtl ? 1 : -1;
    resize(h, e.key === "Home" ? -Infinity : e.key === "End" ? Infinity : now + 5 * dir);
  });
  el.addEventListener("pointerdown", (e) => {
    const h = e.target.closest?.("[role=separator][aria-valuenow][aria-controls]");
    if (!h || e.button !== 0) return;
    e.preventDefault();
    h.setPointerCapture(e.pointerId);
    h.focus();
    const box = h.parentElement.getBoundingClientRect(), rtl = getComputedStyle(h).direction === "rtl";
    const move = (m) => resize(h, ((rtl ? box.right - m.clientX : m.clientX - box.left) / box.width) * 100);
    const up = () => { h.removeEventListener("pointermove", move); h.removeEventListener("pointerup", up); h.removeEventListener("pointercancel", up); };
    h.addEventListener("pointermove", move);
    h.addEventListener("pointerup", up);
    h.addEventListener("pointercancel", up);
  });
}
function resize(h, to) {
  const min = +h.getAttribute("aria-valuemin") || 0, max = +(h.getAttribute("aria-valuemax") || 100);
  const v = Math.round(Math.min(max, Math.max(min, to)));
  h.setAttribute("aria-valuenow", v);
  h.ownerDocument.getElementById(h.getAttribute("aria-controls"))?.style.setProperty("--w", `${v}%`);
}

const SAFE_URL = /^(https?:|data:image\/|\/|\.{1,2}\/|#|[^:]*$)/i;
// The attribute each marking binding moves, and the value that marks the chosen option.
const MARKS = { pressed: "aria-pressed", selected: "aria-selected", current: "aria-current" };
const MARKS_ON = { pressed: "true", selected: "true", current: "page" };
const mark = (el, dom, on) => el.setAttribute(MARKS[dom], on ? MARKS_ON[dom] : "false");
const isPath = (v) => v && typeof v === "object" && !Array.isArray(v) && typeof v.path === "string";
const keys = (path) => path.split("/").slice(1).map((k) => k.replace(/~1/g, "/").replace(/~0/g, "~"));
export const getAt = (data, path) => keys(path).reduce((o, k) => (o == null ? undefined : o[k]), data);
export function setAt(data, path, value) {
  const ks = keys(path);
  let o = data;
  ks.slice(0, -1).forEach((k) => { if (o[k] == null || typeof o[k] !== "object") o[k] = {}; o = o[k]; });
  if (ks.length) o[ks.at(-1)] = value;
  return data;
}

// A calendar month (YYYY-MM): its title and its days, blanks first so the 1st sits under its weekday (weeks start Monday).
function monthOf(ym) {
  const now = new Date();
  const [y, m] = /^\d{4}-(0[1-9]|1[0-2])$/.test(String(ym)) ? String(ym).split("-").map(Number) : [now.getFullYear(), now.getMonth() + 1];  // a month the catalog would refuse draws this month, not nothing
  const first = new Date(y, m - 1, 1), count = new Date(y, m, 0).getDate();
  const blanks = (first.getDay() + 6) % 7;
  return { title: first.toLocaleDateString("en", { month: "long", year: "numeric" }), days: [...Array(blanks).fill(""), ...Array.from({ length: count }, (_, i) => String(i + 1))] };
}
const pad = (n) => String(n).padStart(2, "0");

export class Surface {
  constructor(el, { catalog, contracts }, { onAction = () => {}, onError = () => {}, onData = () => {} } = {}) {
    Object.assign(this, { el, catalog, contracts, onAction, onError, onData });
    this.id = null;
    this.nodes = new Map();
    this.data = {};
    controls(el);  // first, so a bound option's mark (#pick, below) has the last word over a toolbar toggle's flip
    el.addEventListener("click", (e) => { this.#tab(e); this.#step(e); this.#untag(e); this.#day(e); this.#pick(e); this.#sort(e); this.#copy(e); this.#press(e); this.#sent(e); this.#closeMenu(e); });
    el.addEventListener("submit", (e) => e.preventDefault());  // a composer's form sends through its action, never a page load
    el.addEventListener("contextmenu", (e) => this.#context(e));
    el.addEventListener("keydown", (e) => { this.#tabKey(e); this.#tag(e); this.#otpKey(e); this.#enter(e); this.#menuKey(e); this.#paletteKey(e); });
    el.addEventListener("input", (e) => this.#filter(e.target.closest?.("[data-a2ui-node]")));
    el.addEventListener("input", (e) => this.#compose(e.target.closest?.("[data-a2ui-node]")));
    el.addEventListener("input", (e) => this.#otp(e));
    el.addEventListener("input", (e) => this.#edit(e));
    el.addEventListener("change", (e) => this.#edit(e));
  }

  apply(message) {
    const errors = [];
    validate(message, this.catalog.$defs.Message, "message", errors, "", this.catalog);
    if (errors.length) return this.onError(errors);
    if (message.createSurface) { this.id = message.createSurface.surfaceId; this.nodes.clear(); this.data = {}; }
    else if (message.deleteSurface) { this.nodes.clear(); this.data = {}; this.el.innerHTML = ""; return; }
    else if (message.updateComponents) {
      for (const node of message.updateComponents.components) {
        const schema = this.catalog.components[node.component];
        if (!schema) { errors.push(`component ${node.id}: ${node.component} isn't in the catalog`); continue; }
        const e = [];
        validate(node, schema, `component ${node.id}`, e, "", this.catalog);
        if (e.length) errors.push(...e);
        else this.nodes.set(node.id, node);
      }
    } else if (message.updateDataModel) {
      setAt(this.data, message.updateDataModel.path, message.updateDataModel.value);
      this.onData(this.data);
    }
    if (errors.length) this.onError(errors);
    this.draw();
  }

  resolve(v) { return isPath(v) ? getAt(this.data, v.path) : v; }

  #html(id, trail = new Set()) {
    const node = this.nodes.get(id);
    if (!node) return trail.size ? `<span class="text-sm fg-danger-11">Missing ${id}</span>` : "";
    if (trail.has(id)) return "";
    trail = new Set(trail).add(id);
    const contract = this.contracts[node.component];
    const props = {};
    for (const [k, p] of Object.entries(contract.props)) {
      if (p.type === "id") props[k] = `${this.id}-${node.id}`;
      else if (p.type === "children") props[k] = (node[k] || []).map((c) => this.#html(c, trail));
      else if (node[k] !== undefined) props[k] = this.resolve(node[k]);
      if (p.type === "url" && props[k] !== undefined && !SAFE_URL.test(String(props[k]))) props[k] = undefined;  // only https, http, data images and relative addresses
      if ((p.type === "rows" || p.type === "items") && Array.isArray(props[k])) props[k] = withChildren(props[k], (c) => this.#html(c, trail));  // a component in a cell or a header
      if (p.type === "items" && Array.isArray(props[k])) props[k] = props[k].map((it) => Object.fromEntries(Object.entries(it || {}).map(([f, v]) => [f, p.fields?.[f]?.type === "url" && !SAFE_URL.test(String(v)) ? "#" : v])));
    }
    if (contract.behaviour === "calendar") Object.assign(props, monthOf(node._month || props.month));
    if (contract.behaviour === "sort" && props.sort && Array.isArray(props.rows)) {  // sorted by the chosen column, figures as numbers
      const i = (props.columns || []).findIndex((c) => c.label === props.sort);
      const key = (c) => (c && typeof c === "object" ? String(c.html || "").replace(/<[^>]*>/g, "") : String(c));  // a component cell sorts by its text
      if (i >= 0) props.rows = [...props.rows].sort((a, b) => compareCells(key(a[i]), key(b[i])) * (props.direction === "descending" ? -1 : 1));
    }
    if (contract.behaviour === "otp") { const code = String(props.value ?? ""); props.cells = Array.from({ length: (props.cells || [1, 2, 3, 4, 5, 6]).length }, (_, i) => code[i] || ""); }
    return `<div class="contents" data-a2ui-node="${node.id}">${render(contract, props)}</div>`;
  }

  draw() {
    if (this.nodes.size && !this.nodes.has("root")) this.onError([`surface ${this.id}: no component has id root, so nothing is drawn`]);
    this.el.innerHTML = this.#html("root");
    for (const [id, node] of this.nodes) {
      const bind = this.contracts[node.component]?.a2ui?.bind || {};
      if (this.contracts[node.component]?.behaviour === "calendar") {
        const chosen = this.resolve(node.value), month = node._month || this.resolve(node.month);
        for (const b of this.el.querySelectorAll(`[data-a2ui-node="${CSS.escape(id)}"] [data-day]`)) b.setAttribute("aria-pressed", chosen === `${month}-${pad(b.dataset.day)}`);
      }
      for (const [prop, dom] of Object.entries(bind)) {
        if (dom === "code" || dom === "day") continue;  // drawn from the value itself
        if (MARKS[dom]) {  // options marked by their state: press, select or make current the one whose value is chosen
          const chosen = node[prop] === undefined ? undefined : this.resolve(node[prop]);
          for (const b of this.#options(id, prop)) mark(b, dom, b.dataset.value === String(chosen));
          continue;
        }
        if (dom === "group") {  // a choice group: check the inputs whose value is chosen
          const chosen = [].concat(node[prop] === undefined ? [] : this.resolve(node[prop]) ?? []);
          for (const input of this.el.querySelectorAll(`[data-a2ui-node="${CSS.escape(id)}"] input`)) input.checked = chosen.includes(input.value);
          continue;
        }
        const field = this.#field(id, prop);
        if (dom === "tags") continue;  // tags draw from the bound list itself
        const value = node[prop] === undefined ? undefined : this.resolve(node[prop]);
        if (field && value !== undefined) field[dom] = value;
        else if (field && isPath(node[prop])) { setAt(this.data, node[prop].path, field[dom]); this.onData(this.data); }  // an unset binding takes the field's own start (a select's first option)
      }
      this.#compose(this.el.querySelector(`[data-a2ui-node="${CSS.escape(id)}"]`));
      this.#filter(this.el.querySelector(`[data-a2ui-node="${CSS.escape(id)}"]`));
    }
  }

  // Composer (behaviour: composer): Dictate shows while the box is empty, Send once something is typed.
  #compose(wrap) {
    if (this.contracts[this.nodes.get(wrap?.dataset.a2uiNode)?.component]?.behaviour !== "composer") return;
    const empty = !wrap.querySelector("textarea")?.value.trim();
    for (const b of wrap.querySelectorAll("[data-when]")) b.hidden = (b.dataset.when === "empty") !== empty;
  }
  // Enter sends a composer's text (Shift+Enter adds a line); after the send's action goes, the box empties.
  #enter(e) {
    if (e.key !== "Enter" || e.shiftKey || e.target.tagName !== "TEXTAREA") return;
    const send = e.target.closest("[data-a2ui-node]")?.querySelector('[data-when="text"]');
    if (!send || send.hidden) return;
    e.preventDefault(); send.click();
  }
  #sent(e) {
    const send = e.target.closest('[data-when="text"]'), wrap = send?.closest("[data-a2ui-node]");
    const node = wrap && this.nodes.get(wrap.dataset.a2uiNode);
    if (!node) return;
    if (isPath(node.value)) { setAt(this.data, node.value.path, ""); this.onData(this.data); } else node.value = "";
    this.draw();
  }

  // Sortable table (behaviour: sort): a header's button sorts by its column, again to reverse.
  #sort(e) {
    const b = e.target.closest("[data-sort]"), wrap = b?.closest("[data-a2ui-node]");
    const node = wrap && this.nodes.get(wrap.dataset.a2uiNode);
    if (!node) return;
    const same = this.resolve(node.sort) === b.dataset.sort;
    const direction = same && this.resolve(node.direction) !== "descending" ? "descending" : "ascending";
    for (const [k, v] of [["sort", b.dataset.sort], ["direction", direction]]) { if (isPath(node[k])) setAt(this.data, node[k].path, v); else node[k] = v; }
    if (isPath(node.sort) || isPath(node.direction)) this.onData(this.data);
    this.draw();
  }

  // A copy key (data-copy) puts its component's code on the clipboard.
  #copy(e) {
    const b = e.target.closest("[data-copy]");
    const code = b?.closest("[data-a2ui-node]")?.querySelector("code")?.textContent;
    if (code !== undefined) navigator.clipboard?.writeText(code).catch(() => {});
  }

  // A component's field for a prop: the one marked data-bind with that prop's name (a date range has two), else its first.
  #field(id, prop) {
    const wrap = this.el.querySelector(`[data-a2ui-node="${CSS.escape(id)}"]`);
    return wrap?.querySelector(`[data-bind="${CSS.escape(prop)}"]`) || wrap?.querySelector("input, select, textarea");
  }

  #edit(e) {
    const wrap = e.target.closest("[data-a2ui-node]");
    const node = wrap && this.nodes.get(wrap.dataset.a2uiNode);
    if (!node) return;
    const bind = this.contracts[node.component]?.a2ui?.bind || {};
    let changed = false;
    const contract = this.contracts[node.component];
    for (const [prop, dom] of Object.entries(bind)) {
      if (dom === "level") {  // a stepped slider over named levels: the step names the level, bound or not
        if (e.target.dataset.bind !== prop) continue;  // only the slider moves the level, not typing in the text area
        const levels = [].concat(this.resolve(node.levels) ?? []);
        const value = levels[Number(e.target.value)] ?? "";
        for (const l of wrap.querySelectorAll("[data-chosen-level], [data-level-name]")) l.textContent = value;
        for (const l of wrap.querySelectorAll("[data-chosen-level]")) l.hidden = Number(e.target.value) === 0;  // the first level (Off) goes unnamed
        e.target.setAttribute("aria-valuetext", value);
        if (isPath(node[prop])) { setAt(this.data, node[prop].path, value); changed = true; }
        continue;
      }
      if (!isPath(node[prop]) || ["tags", "code", "day"].includes(dom) || MARKS[dom]) continue;
      if (e.target.dataset.bind && e.target.dataset.bind !== prop) continue;  // a date range: only the field that changed
      let value;
      if (dom === "group") {
        const checked = [...wrap.querySelectorAll("input:checked")].map((i) => i.value);
        value = contract.props.multiple && this.resolve(node.multiple) ? checked : checked[0] ?? "";
      } else value = contract.props[prop]?.type === "number" ? Number(e.target[dom]) : (e.target.dataset.bind ? e.target : this.#field(wrap.dataset.a2uiNode, prop))[dom];
      setAt(this.data, node[prop].path, value);
      changed = true;
      const shown = wrap.querySelector('[data-value=""]');  // a bare data-value prints the value (a slider's); one with a value is an option
      if (shown && dom !== "group") shown.textContent = value;
    }
    if (changed) this.onData(this.data);
  }

  // Tabs (a contract with behaviour: tabs): a click or an arrow key chooses a tab and shows its panel.
  #choose(tab) {
    const list = tab.closest("[role=tablist]"), tabs = [...list.querySelectorAll("[role=tab]")];
    for (const t of tabs) {
      const on = t === tab;
      t.setAttribute("aria-selected", on); t.tabIndex = on ? 0 : -1;
      const panel = this.el.querySelector(`#${CSS.escape(t.getAttribute("aria-controls"))}`);
      if (panel) panel.hidden = !on;
    }
  }
  #tab(e) { const tab = e.target.closest("[role=tab]"); if (tab && this.el.contains(tab)) this.#choose(tab); }
  #tabKey(e) {
    const tab = e.target.closest?.("[role=tab]");
    if (!tab || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
    const tabs = [...tab.closest("[role=tablist]").querySelectorAll("[role=tab]")], i = tabs.indexOf(tab);
    const next = { ArrowLeft: tabs[(i + tabs.length - 1) % tabs.length], ArrowRight: tabs[(i + 1) % tabs.length], Home: tabs[0], End: tabs.at(-1) }[e.key];
    e.preventDefault(); this.#choose(next); next.focus();
  }

  // Stepper (behaviour: stepper): a step button steps its number and reports it like typing would.
  #step(e) {
    const b = e.target.closest("[data-step]");
    const input = b?.closest("[data-a2ui-node]")?.querySelector("input[type=number]");
    if (!input) return;
    b.dataset.step === "up" ? input.stepUp() : input.stepDown();
    input.dispatchEvent(new Event("input", { bubbles: true }));
  }
  // Tags (behaviour: tags): Enter adds the typed tag, a remove button takes one out, Backspace in an empty field the last.
  #tagList(wrap) {
    const node = this.nodes.get(wrap.dataset.a2uiNode);
    if (this.contracts[node?.component]?.behaviour !== "tags") return null;
    const list = [].concat(this.resolve(node.tags) ?? []);
    const save = (next) => { if (isPath(node.tags)) { setAt(this.data, node.tags.path, next); this.onData(this.data); } else node.tags = next; this.draw(); };
    return { list, save, id: wrap.dataset.a2uiNode };
  }
  #tag(e) {
    const input = e.target.closest?.("input:not([type])");
    const t = input && this.#tagList(input.closest("[data-a2ui-node]"));
    if (!t) return;
    if (e.key === "Enter" && input.value.trim()) { e.preventDefault(); if (!t.list.includes(input.value.trim())) t.save([...t.list, input.value.trim()]); this.#field(t.id)?.focus(); }
    else if (e.key === "Backspace" && !input.value && t.list.length) { t.save(t.list.slice(0, -1)); this.#field(t.id)?.focus(); }
  }
  #untag(e) {
    const b = e.target.closest("[data-remove]");
    const t = b && this.#tagList(b.closest("[data-a2ui-node]"));
    if (t) t.save(t.list.filter((x) => x !== b.dataset.remove));
  }

  // Calendar (behaviour: calendar): a day button picks that date into the bound value; the keys change month.
  #day(e) {
    const b = e.target.closest("[data-day], [data-month]");
    const wrap = b?.closest("[data-a2ui-node]"), node = wrap && this.nodes.get(wrap.dataset.a2uiNode);
    if (!node || this.contracts[node.component]?.behaviour !== "calendar") return;
    const month = node._month || this.resolve(node.month);
    if (b.dataset.month) { const [y, m] = month.split("-").map(Number), d = new Date(y, m - 1 + Number(b.dataset.month), 1); node._month = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; }
    else if (isPath(node.value)) { setAt(this.data, node.value.path, `${month}-${pad(b.dataset.day)}`); this.onData(this.data); }
    else node.value = `${month}-${pad(b.dataset.day)}`;
    this.draw();
    this.el.querySelector(`[data-a2ui-node="${CSS.escape(node.id)}"] ${b.dataset.month ? `[data-month="${b.dataset.month}"]` : `[data-day="${b.dataset.day}"]`}`)?.focus();
  }
  // One-time code (behaviour: otp): a cell keeps one digit and moves on; a pasted or autofilled code spreads; the digits
  // join into the bound value.
  #otpCells(target) {
    const wrap = target.closest?.("[data-a2ui-node]"), node = wrap && this.nodes.get(wrap.dataset.a2uiNode);
    if (!node || this.contracts[node.component]?.behaviour !== "otp" || target.tagName !== "INPUT") return null;
    return { node, cells: [...wrap.querySelectorAll("input")] };
  }
  #otp(e) {
    const o = this.#otpCells(e.target);
    if (!o) return;
    const i = o.cells.indexOf(e.target), digits = e.target.value.replace(/\D/g, "");
    [...(digits || "")].slice(0, o.cells.length - i).forEach((d, j) => { o.cells[i + j].value = d; });
    if (!digits) e.target.value = "";
    o.cells[Math.min(i + Math.max(digits.length, 0), o.cells.length - 1)][digits ? "focus" : "blur"]?.();
    if (!digits) e.target.focus();
    const code = o.cells.map((c) => c.value).join("");
    if (isPath(o.node.value)) { setAt(this.data, o.node.value.path, code); this.onData(this.data); }
  }
  #otpKey(e) {
    const o = this.#otpCells(e.target);
    if (!o) return;
    const i = o.cells.indexOf(e.target);
    if (e.key === "Backspace" && !e.target.value && i > 0) { e.preventDefault(); o.cells[i - 1].focus(); }
    if (e.key === "ArrowLeft" && i > 0) o.cells[i - 1].focus();
    if (e.key === "ArrowRight" && i < o.cells.length - 1) o.cells[i + 1].focus();
  }

  // A component's options for a marked prop: the elements carrying a value (a bare data-value only prints one). A
  // component with two marked props (a palette's results and its filters) names the second's options with data-for;
  // options with no data-for belong to its first.
  #options(id, prop) {
    const node = this.nodes.get(id), first = Object.entries(this.contracts[node?.component]?.a2ui?.bind || {}).find(([, d]) => MARKS[d])?.[0];
    return [...this.el.querySelectorAll(`[data-a2ui-node="${CSS.escape(id)}"] [data-value]:not([data-value=""])`)]
      .filter((o) => o.closest("[data-a2ui-node]").dataset.a2uiNode === id && (o.dataset.for || first) === (prop || first));
  }

  // Marked options (bind: pressed, selected or current): a click on an option chooses it, writes it to the bound path,
  // moves the mark and closes the popover it sits in; previous and next keys (data-action) move the mark one option.
  #pick(e) {
    const hit = e.target.closest('[data-value]:not([data-value=""]), [data-action="previous"], [data-action="next"]'), wrap = hit?.closest("[data-a2ui-node]");
    const node = wrap && this.nodes.get(wrap.dataset.a2uiNode);
    const marked = Object.entries(this.contracts[node?.component]?.a2ui?.bind || {}).filter(([, d]) => MARKS[d]);
    const [prop, dom] = (hit?.dataset.for ? marked.find(([p]) => p === hit.dataset.for) : marked[0]) || [];
    if (!prop) return;
    // A link with somewhere to go and nothing listening (no bound value, no action) just goes there.
    if (hit.matches("a") && !hit.dataset.action && !isPath(node[prop]) && !node.action && hit.getAttribute("href") && hit.getAttribute("href") !== "#") return;
    const options = this.#options(node.id, prop);
    let b = hit;
    if (hit.dataset.action) {
      const i = options.findIndex((o) => o.getAttribute(MARKS[dom]) === MARKS_ON[dom]);
      b = options[Math.min(options.length - 1, Math.max(0, i + (hit.dataset.action === "next" ? 1 : -1)))];
      if (!b) return;
    }
    if (hit.matches("a")) e.preventDefault();  // a link option chooses in place; the action, if any, tells the agent
    if (isPath(node[prop])) { setAt(this.data, node[prop].path, b.dataset.value); this.onData(this.data); } else node[prop] = b.dataset.value;
    for (const o of options) { mark(o, dom, o === b); o.querySelector("[data-check]")?.classList.toggle("invisible", o !== b); }
    const at = options.indexOf(b);  // a scale (Rating) fills its marks up to the chosen one: data-fill names the on and off classes
    options.forEach((o, i) => { const f = o.querySelector("[data-fill]"); if (!f) return; const [on, off] = f.dataset.fill.split(" "); f.classList.toggle(on, i <= at); f.classList.toggle(off, i > at); });
    for (const l of wrap.querySelectorAll("[data-chosen]")) l.textContent = b.dataset.value;  // a trigger that names the choice
    hit.closest("[popover]")?.hidePopover();
  }

  // Context menu (behaviour: context-menu): a right-click, or Shift+F10 or the menu key on the focused area, opens the
  // menu at the pointer (the area's centre from the keyboard), kept on screen, with focus on its first item.
  #context(e) {
    const area = e.target.closest("[data-context-menu]"), wrap = area?.closest("[data-a2ui-node]");
    const node = wrap && this.nodes.get(wrap.dataset.a2uiNode);
    if (this.contracts[node?.component]?.behaviour !== "context-menu") return;
    const menu = wrap.querySelector(`#${CSS.escape(area.dataset.contextMenu)}`);
    if (!menu) return;
    e.preventDefault();
    const r = area.getBoundingClientRect();
    const keyboard = e.button !== 2 && e.clientX === 0 && e.clientY === 0;  // Shift+F10 or the menu key: no pointer to open at
    const x = keyboard ? r.left + r.width / 2 : e.clientX, y = keyboard ? r.top + r.height / 2 : e.clientY;
    Object.assign(menu.style, { margin: "0", inset: "auto" });
    menu.showPopover();
    menu.style.left = `${Math.min(x, innerWidth - menu.offsetWidth - 8)}px`;
    menu.style.top = `${Math.min(y, innerHeight - menu.offsetHeight - 8)}px`;
    menu.querySelector("[role=menuitem]")?.focus();
    const back = (t) => { if (t.newState !== "closed") return; menu.removeEventListener("toggle", back); area.focus(); };  // the open's own toggle passes by
    menu.removeEventListener("toggle", menu._nwBack || back); menu._nwBack = back;
    menu.addEventListener("toggle", back);
  }
  // In any menu, Up and Down move between items; choosing one closes the popover it sits in.
  #menuKey(e) {
    const menu = e.target.closest?.("[role=menu]");
    if (!menu || !["ArrowDown", "ArrowUp"].includes(e.key)) return;
    const items = [...menu.querySelectorAll("[role=menuitem]")], i = items.indexOf(document.activeElement);
    e.preventDefault(); items[(i + (e.key === "ArrowDown" ? 1 : items.length - 1)) % items.length]?.focus();
  }
  // Command palette (behaviour: palette): what is typed filters the results, and a group with none left hides its
  // heading; Up and Down move the active result among those shown, and Enter opens it (as a click would).
  #filter(wrap) {
    if (this.contracts[this.nodes.get(wrap?.dataset.a2uiNode)?.component]?.behaviour !== "palette") return;
    const q = (wrap.querySelector("input")?.value || "").trim().toLowerCase();
    let heading = null, shown = 0;
    const close = () => { if (heading) heading.hidden = !shown; };
    for (const li of wrap.querySelectorAll("[role=listbox] > li")) {
      if (li.getAttribute("role") !== "option") { close(); heading = li; shown = 0; continue; }
      li.hidden = !!q && !li.textContent.toLowerCase().includes(q);
      if (!li.hidden) shown++;
    }
    close();
  }
  #paletteKey(e) {
    const wrap = e.target.closest?.("[data-a2ui-node]"), node = wrap && this.nodes.get(wrap.dataset.a2uiNode);
    if (this.contracts[node?.component]?.behaviour !== "palette" || e.target.tagName !== "INPUT" || !["ArrowDown", "ArrowUp", "Enter"].includes(e.key)) return;
    e.preventDefault();
    const shown = [...wrap.querySelectorAll("[role=option]")].filter((o) => !o.hidden);
    const i = shown.findIndex((o) => o.getAttribute("aria-selected") === "true");
    if (e.key === "Enter") { (shown[i] || shown[0])?.click(); return; }
    const next = i < 0 ? shown[e.key === "ArrowDown" ? 0 : shown.length - 1] : shown[(i + (e.key === "ArrowDown" ? 1 : shown.length - 1)) % shown.length];
    if (!next) return;
    if (isPath(node.value)) { setAt(this.data, node.value.path, next.dataset.value); this.onData(this.data); } else node.value = next.dataset.value;
    for (const o of wrap.querySelectorAll("[role=option]")) o.setAttribute("aria-selected", o === next);
    next.scrollIntoView({ block: "nearest" });
  }
  #closeMenu(e) { if (e.target.closest("[role=menuitem]")) e.target.closest("[popover]")?.hidePopover(); }

  #press(e) {
    const wrap = e.target.closest("[data-a2ui-node]");
    const node = wrap && this.nodes.get(wrap.dataset.a2uiNode);
    if (!node?.action || !e.target.closest("button, a, [role=option]") || e.target.closest("[data-for]")) return;  // a filter chooses, it doesn't act  // a button's press, or a link that sends an action instead of going
    if (this.contracts[node.component]?.behaviour === "composer" && !e.target.closest('[data-when="text"]')) return;  // a composer's action is its Send
    e.preventDefault();
    const context = Object.fromEntries(Object.entries(node.action.context || {}).map(([k, v]) => [k, this.resolve(v)]));
    const which = e.target.closest("[data-action], [data-value]:not([data-value=''])");  // which item of a menu or list was pressed
    if (which && wrap.contains(which) && context.value === undefined) context.value = which.dataset.action ?? which.dataset.value;
    this.onAction({ surfaceId: this.id, componentId: node.id, name: node.action.name, context });
  }
}
