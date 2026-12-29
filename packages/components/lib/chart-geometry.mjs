// Chart geometry for the chart contract, after native-dom-charts' geometry: pure functions from data to percentages of
// the plot, so every mark is an HTML element placed by custom properties (--x, --y, --w, --h, --shape) and the chart
// fills whatever container holds it. No DOM, no SVG, no measuring; it runs in node and in the browser, and render.mjs
// calls it through a contract's derive.

const STEPS = [1, 2, 2.5, 5, 10];
const r = (n) => Math.round(n * 100) / 100;
const finite = (v) => v !== null && v !== undefined && v !== "" && Number.isFinite(Number(v));

// A tick step near a quarter of the span, on the 1, 2, 2.5, 5 ladder.
export function niceStep(span, count = 4) {
  if (!(span > 0)) return 1;
  const raw = span / count, mag = 10 ** Math.floor(Math.log10(raw));
  return STEPS.find((s) => s * mag >= raw) * mag;
}

// A value as printed: grouped digits, at most one decimal, a true minus, the prefix and unit beside it.
export function format(v, { prefix = "", unit = "" } = {}) {
  const rounded = Math.round(v * 10) / 10;  // the sign follows the printed digits, so -0.04 prints 0, not −0
  const n = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 }).format(Math.abs(rounded));
  return `${rounded < 0 ? "−" : ""}${prefix}${n}${unit}`;
}

// The domain: min and max given, else from the data. Columns and areas show magnitude, so they include zero, as in
// native-dom-charts; a line includes it only when the data sits near it (its low end within half its span of zero),
// and otherwise fits the data, so its shape takes the height (a response time from 15 to 24 minutes, a share price).
/** @param {number[]} values @param {{ kind?: string, min?: number, max?: number, nice?: boolean }} [options] */
export function scale(values, { kind = "column", min, max, nice = true } = {}) {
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
export function smooth(points, sub) {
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
export function ribbon(points, { aspect = 16 / 9, stroke = 2 } = {}) {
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
export const parts = (tone = "accent") => [9, 11, 12, 5].map((step) => `bg-${Object.hasOwn(TONES, tone) ? TONES[tone] : "accent-1"}-${step}`);

/**
 * @typedef {{ label?: string, icon?: string, title?: string, current?: boolean, value?: number, low?: number, high?: number, parts?: number[] }} Datum
 * @param {{ kind?: string, data?: Datum[], stack?: string[], tone?: string, reference?: number, referenceLabel?: string, min?: number, max?: number, prefix?: string, unit?: string, fit?: string, size?: string, stroke?: number }} [props]
 */
export function chart({ kind = "column", data = [], stack = [], tone = "accent", reference, referenceLabel, min, max, prefix, unit, fit = "ratio", size = "full", stroke = 2 } = {}) {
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
  /**
   * @typedef {{ label?: string, icon?: string, heading?: string, current: boolean, cx: number, x: number, w: number, show: string, known: boolean, lean: string, nudge: string, text?: string }} Base
   * @typedef {{ lo: number, span: number, now: number | null, marked: boolean, low: string, high: string }} Range
   * @typedef {{ y: number, top: number, y0: number, h: number, neg: boolean, bar: boolean, stack: boolean, corner: string, segments: { h: number, paint: string, name: string, value: string }[] }} Value
   * @typedef {{ hx: number, hw: number, tx: number, ty: number, dim: boolean, pill: string }} Placed  set once every point is known
   * @type {(Base & Partial<Range & Value & Placed>)[]}
   */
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
    /** @type {Base & Partial<Value>} */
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
const DOT = { filled: "border border-transparent bg-neutral-5 fg-neutral-11", current: "border border-transparent bg-neutral-12 fg-neutral-1", empty: "border border-neutral-6" };
export function dots({ items = [], columns = "7", headers = [] } = {}) {
  const n = Number(columns) || 7, rows = [];
  for (let i = 0; i < items.length; i += n) {
    const cells = items.slice(i, i + n).map((d) => ({ ...d, text: d.text ?? "", paint: Object.hasOwn(DOT, d.state) ? DOT[d.state] : DOT.empty, shown: true }));
    while (cells.length < n) cells.push({ text: "", paint: "border border-transparent invisible", shown: false });
    rows.push({ cells });
  }
  return { rows, headers: headers.map((h) => ({ text: h })), filled: items.filter((d) => d.state === "filled" || d.state === "current").length, total: items.length };
}

// The derive functions a contract may name: each takes the props and returns one value the templates read.
// A stepped slider over a list of named levels (a composer's thinking): the last step and the chosen level's step.
/** @param {{ levels?: string[], level?: string }} [props] */
export function steps({ levels = [], level } = {}) {
  return { max: Math.max(0, levels.length - 1), index: Math.max(0, levels.indexOf(level)) };
}

// A trace's roll-up: failed if any step failed, running while one runs, waiting when none has started, else done.
export function trace({ items = [] } = {}) {
  const s = items.map((i) => i.state);
  return { state: s.includes("failed") ? "failed" : s.includes("running") ? "running" : s.every((x) => x === "waiting") ? "waiting" : "done" };
}
trace.values = { state: ["done", "running", "waiting", "failed"] };  // what the contracts check holds a variant on roll.state to

// A table cell's value: a duration (2 h 40 min, 1d 4h, 90 s) in seconds, a figure (€48k, 1,284, 99.98%, −3.2M) as a
// number, otherwise null, so a sortable table puts "48 min" below "2 h 40 min" and a bar column sizes "€950k" by its value.
const UNIT = { d: 86400, day: 86400, days: 86400, h: 3600, hr: 3600, hrs: 3600, hour: 3600, hours: 3600, m: 60, min: 60, mins: 60, minute: 60, minutes: 60, s: 1, sec: 1, secs: 1, second: 1, seconds: 1 };
const SCALE = { k: 1e3, K: 1e3, M: 1e6, m: 1e6, B: 1e9, bn: 1e9 };
export function cellValue(text) {
  const t = String(text).trim().replace(/[−‒–]/g, "-");
  const parts = [...t.matchAll(/(\d+(?:\.\d+)?)\s*([a-z]+)/gi)];
  const unit = (u) => (u === "M" || !Object.hasOwn(UNIT, u.toLowerCase()) ? undefined : UNIT[u.toLowerCase()]);  // M is millions (1.2M), never minutes; constructor, which every object has, is no unit
  if (parts.length && parts.every((p) => unit(p[2]) !== undefined) && t.replace(/(\d+(?:\.\d+)?)\s*([a-z]+)/gi, "").trim() === "")
    return parts.reduce((sum, p) => sum + Number(p[1]) * unit(p[2]), 0);
  const m = t.match(/^([+-])?\s*(?:US\$|CHF|[$€£¥#])?\s*([+-])?(\d[\d,  ]*(?:\.\d+)?)\s*(k|K|M|m|B|bn)?\s*(%|pts?|[$€£¥])?$/);
  if (!m) return null;
  const n = Number(m[3].replace(/[,  ]/g, "")) * (SCALE[m[4]] ?? 1);
  return (m[1] === "-" || m[2] === "-") ? -n : n;
}

// Sort order for two cells: figures and durations by value and before text; text numeric-aware.
export function compareCells(a, b) {
  const x = cellValue(a), y = cellValue(b);
  if (x !== null && y !== null) return x - y;
  if (x !== null) return -1;
  if (y !== null) return 1;
  return String(a).localeCompare(String(b), undefined, { numeric: true });
}

// Markup the renderer drew itself: what a part's html writes as is (render.mjs). Data is JSON, so it can never hold one,
// and an html it brings is not drawn.
export class Markup {
  /** @param {string} html */
  constructor(html) { this.html = html; }
}

// A table's bar columns (a share, a count against the others): each cell becomes its figure with a bar sized by the
// figure against the column's largest, as the Markup the cell writes as is. Other cells pass through.
const escText = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
export function tableBars({ columns = [], rows = [] } = {}) {
  const bars = columns.map((c, i) => (c && c.bar ? i : -1)).filter((i) => i >= 0);
  if (!bars.length || !Array.isArray(rows)) return rows;
  const max = Object.fromEntries(bars.map((i) => [i, Math.max(0, ...rows.map((r) => cellValue(typeof r[i] === "string" ? r[i] : "") ?? 0))]));
  return rows.map((r) => r.map((cell, i) => {
    if (!bars.includes(i) || typeof cell !== "string") return cell;
    const v = cellValue(cell), w = v !== null && max[i] > 0 ? Math.max(0, Math.min(100, (v / max[i]) * 100)) : 0;
    return { html: new Markup(`<span class="flex items-center gap-3"><span class="block grow min-w-24 h-2 rounded-full bg-neutral-3 overflow-hidden" aria-hidden="true"><span class="block h-full w-(--w) rounded-full bg-neutral-12" style="--w: ${+w.toFixed(1)}%"></span></span><span class="shrink-0 tabular-nums">${escText(cell)}</span></span>`), text: cell };
  }));
}

// The chosen item of a list whose keyboard focus stays in a field (a command palette's results): its place, which the
// field's aria-activedescendant names. Empty when nothing listed is chosen; a heading never is.
/** @param {{ items?: Record<string, any>[], value?: string }} [props] */
export function activeItem({ items = [], value } = {}) {
  if (!Array.isArray(items) || value === undefined || value === null || value === "") return {};
  const index = items.findIndex((it) => it && it.kind !== "heading" && String(it.label) === String(value));
  return index < 0 ? {} : { index };
}

// A menu's options (a flat list, as an agent writes it) as its entries: an option whose under names another's label goes
// into that one's submenu (one level deep; one whose name matches nothing, or a checkable option, stays in the menu), at is its place in the list,
// and check gives it a menu's checkable role and state. In a menu with a checkable item, one with no icon keeps an empty
// cell where the check would be, so the labels line up.
const CHECK = { checkbox: "menuitemcheckbox", radio: "menuitemradio" };
/** @param {{ options?: Record<string, any>[], items?: Record<string, any>[] }} [props] */
export function menu({ items = [], options = items } = {}) {
  if (!Array.isArray(options)) return [];
  /** @type {Record<string, any>[]} */
  const all = options.map((o, at) => ({ ...o, at, check: Object.hasOwn(CHECK, o?.check ?? "") ? o.check : undefined }));  // any other check is none
  const top = all.filter((o) => !o.under || !all.some((t) => t !== o && !t.under && !t.check && t.label === o.under));
  const draw = (list) => {
    const checks = list.some((o) => o.check);
    return list.map((o) => {
      const under = all.filter((s) => !top.includes(s) && s.under === o.label), cell = Boolean(o.check || (checks && !o.icon));
      return { ...o, cell, lead: cell || Boolean(o.icon), role: o.check ? CHECK[o.check] : "menuitem", state: o.check ? String(Boolean(o.checked)) : undefined, items: under.length && !o.check ? draw(under) : undefined };
    });
  };
  return draw(top);
}

// Where a range between two values starts and how much of its track it covers, as the custom properties a range slider reads.
export function span({ low = 0, high = 0, min = 0, max = 100 } = {}) {
  const at = (v) => (max > min ? +(Math.min(1, Math.max(0, (v - min) / (max - min))) * 100).toFixed(2) : 0);
  return { style: `--lo: ${at(low)}%; --span: ${+Math.max(0, at(high) - at(low)).toFixed(2)}%` };
}

// A menubar's options as its menus, in the order they first appear, each with its entries (menu, above).
/** @param {{ options?: Record<string, any>[] }} [props] */
export function menubar({ options = [] } = {}) {
  if (!Array.isArray(options)) return [];
  /** @type {Record<string, any>[]} */
  const at = options.map((o, i) => ({ ...o, at: i }));
  return [...new Set(at.map((o) => o.menu))].map((label, i) => {
    const mine = at.filter((o) => o.menu === label);
    const place = (list) => list.map((e) => ({ ...e, at: mine[e.at].at, items: e.items && place(e.items) }));
    return { label, key: `menu-${i}`, tab: i === 0 ? "0" : "-1", entries: place(menu({ options: mine })) };
  });
}

// A one-time code's cells, a digit in each; with no code, the cells as given.
/** @param {{ value?: string, cells?: string[] }} [props] */
export function digits({ value, cells = [] } = {}) {
  return !Array.isArray(cells) || !said(value) ? cells : cells.map((_, i) => String(value)[i] || "");
}
// A value the data gives as text or a number; a list or an object is neither.
const said = (v) => ["string", "number"].includes(typeof v);
// What the browser reads from an <option>'s text: outer spaces off, inner ones single.
const optionValue = (o) => String(o).replace(/[\t\n\f\r ]+/g, " ").replace(/^ | $/g, "");
// The place of a select's chosen option, the first that says the value; none, when none does.
/** @param {{ value?: string, options?: string[] }} [props] */
export const chosenOption = ({ value, options } = {}) => { const at = Array.isArray(options) && said(value) ? options.findIndex((o) => said(o) && optionValue(o) === String(value)) : -1; return at < 0 ? "" : at; };
// Whether a message box holds more than space, which is what Send waits for.
/** @param {{ value?: string }} [props] */
export const written = ({ value } = {}) => said(value) && String(value).trim() !== "";

// A calendar month (YYYY-MM): its title and its days, blanks first so the 1st sits under its weekday (weeks start Monday).
function monthOf(ym) {
  const now = new Date();
  const [y, m] = /^\d{4}-(0[1-9]|1[0-2])$/.test(said(ym) ? String(ym) : "") ? String(ym).split("-").map(Number) : [now.getFullYear(), now.getMonth() + 1];  // a month the catalog would refuse draws this month, not nothing
  const first = new Date(y, m - 1, 1), count = new Date(y, m, 0).getDate();
  const blanks = (first.getDay() + 6) % 7;
  return { title: first.toLocaleDateString("en", { month: "long", year: "numeric" }), days: [...Array(blanks).fill(""), ...Array.from({ length: count }, (_, i) => String(i + 1))] };
}
// The month's title and days, unless they are given, and the number of the chosen day when it is in the month.
/** @param {{ month?: string, title?: string }} [props] */
export const monthTitle = ({ month, title } = {}) => title ?? monthOf(month).title;
/** @param {{ month?: string, days?: string[] }} [props] */
export const monthDays = ({ month, days } = {}) => days ?? monthOf(month).days;
/** @param {{ month?: string, value?: string }} [props] */
export const chosenDay = ({ month, value } = {}) => (typeof value === "string" && /^\d{4}-\d\d-\d\d$/.test(value) && value.slice(0, 7) === month ? String(Number(value.slice(8))) : "");

export const DERIVE = { chart, dots, steps, trace, tableBars, activeItem, menu, menubar, span, digits, monthTitle, monthDays, chosenDay, chosenOption, written };
