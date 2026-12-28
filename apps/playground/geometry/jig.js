// Geometry jig: sets Nowind's geometry inputs on the stage (a tier scope, so its own --F and every token derived from
// it), measures what the browser draws, and checks that each container's corner nests around the one inside it.
const stage = document.querySelector("[data-stage]");
// A browser without corner-shape draws round corners, for which the theme has its own radius and factor.
const SHAPED = CSS.supports("corner-shape", "round");
const INPUTS = {
  size: { prop: "font-size", unit: "px", base: 16 },
  radius: { prop: "--radius-units", unit: "", base: SHAPED ? 4 : 1.75 },
  margin: { prop: "--margin-units", unit: "", base: 1 },
  border: { prop: "--border-width", unit: "px", base: 1 },
  slot: { prop: "--slot-units", unit: "", base: 6 },
  corner: { prop: "--corner-factor", unit: "", base: SHAPED ? 1.57 : 1 },
};
const TIERS = ["product", "content", "brand"];
// Each shape as the exponent of its superellipse (|x|^n + |y|^n = 1); default is the theme's --corner-shape.
const SHAPES = { default: 2 ** 1.75, round: 2, squircle: 4, bevel: 1, scoop: 0.5, notch: 0 };
// How much a corner grows per pixel of gap for its curve to stay parallel to the one inside it, at the diagonal.
const parallel = (shape) => { const n = SHAPED ? SHAPES[shape] : 2; return (Math.SQRT2 - 1) / (Math.SQRT2 * (1 - (n ? 2 ** (-1 / n) : 0))); };
const KEY = "nowind-geometry-jig-2";

// A probe inside the stage resolves any token to pixels.
const probe = document.createElement("div");
probe.setAttribute("aria-hidden", "true");
probe.className = "absolute invisible";
stage.append(probe);
const px = (expr) => { probe.style.width = expr; return probe.getBoundingClientRect().width; };
const r1 = (n) => Math.round(n * 100) / 100;

const LENGTHS = [
  ["--F", "Base", "the stage's font size"],
  ["--spacing", "Unit", "F ÷ 4"],
  ["--control-height", "Control", "8 units"],
  ["--margin", "Margin", "margin units × unit"],
  ["--inset", "Inset", "margin − border"],
  ["--surface-padding", "Card padding", "slot × tier"],
  ["--dialog-padding", "Dialog padding", "control × tier"],
  ["--icon-box", "Icon box", "5 units"],
  ["--radius-xs", "rounded-xs", "sm − factor × margin"],
  ["--radius-sm", "rounded-sm", "radius units × unit"],
  ["--radius-md", "rounded-md", "sm + factor × margin"],
  ["--radius-lg", "rounded-lg", "sm + 2 × factor × margin"],
];

function read() {
  const v = {};
  for (const k of Object.keys(INPUTS)) v[k] = Number(document.querySelector(`[data-input="${k}"]`).value);
  v.tier = document.querySelector("[data-tier]").value;
  v.shape = document.querySelector("[data-shape]").value;
  return v;
}

function apply(v) {
  for (const [k, { prop, unit }] of Object.entries(INPUTS)) {
    stage.style.setProperty(prop, v[k] + unit);
    document.querySelector(`[data-out="${k}"]`).textContent = v[k] + unit;
  }
  stage.classList.remove(...TIERS.map((t) => `tier-${t}`));
  stage.classList.add(`tier-${v.tier}`);
  if (v.shape === "default") stage.style.removeProperty("--corner-shape"); else stage.style.setProperty("--corner-shape", v.shape);
  try { localStorage.setItem(KEY, JSON.stringify(v)); } catch {}
  requestAnimationFrame(() => report(v));
}

// The radius the browser draws: a corner past half the box's shorter side is scaled down to fit.
const drawn = (el) => {
  const r = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
  const b = el.getBoundingClientRect();
  return Math.min(r, b.height / 2, b.width / 2);
};

function cell(term, value, note) {
  return `<div class="flex flex-col gap-0.5 min-w-0 p-4 rounded-md border border-neutral-3 bg-neutral-1"><dt class="text-sm fg-neutral-11">${term}</dt><dd class="text-lg font-semibold font-mono tabular-nums">${value}</dd><dd class="text-sm fg-neutral-11">${note}</dd></div>`;
}

function report(v) {
  document.querySelector("[data-lengths]").innerHTML = LENGTHS.map(([t, name, how]) => cell(name, `${r1(px(`var(${t})`))}px`, `<code>${t}</code>: ${how}`)).join("");
  const bw = px("var(--border-width)");
  const q = (sel) => stage.querySelector(sel);
  const card = q(".rounded-md.p-6"), field = q("#jig-email"), bar = q('[role="toolbar"]'), tool = bar.querySelector("button"), dialog = q(".rounded-lg"), danger = dialog.querySelector(".bg-danger-9");
  const pickerR = px("var(--radius-md)"), pickerGap = px("var(--inset)") + bw;
  const k = parallel(v.shape);
  const rows = [
    ["A control's corner is drawn as set, not clamped", px("var(--radius-sm)"), drawn(field), null, "rounded-sm against half the control's height"],
    ["A select's picker around its options", pickerR, drawn(field) + k * pickerGap, pickerR, "rounded-md = option corner + factor × (inset + border)"],
    ["A toolbar around its small buttons", drawn(bar), drawn(tool) + k * (tool.getBoundingClientRect().left - bar.getBoundingClientRect().left), null, "rounded-sm = rounded-xs + factor × (inset + border)"],
    ["A dialog around its buttons", drawn(dialog), drawn(danger) + k * px("var(--dialog-padding)"), null, "rounded-lg against rounded-sm + dialog padding: padding wider than a margin can't nest, so it takes rounded-inner"],
    ["A card around its fields", drawn(card), drawn(field) + k * px("var(--surface-padding)"), null, "rounded-md against rounded-sm + card padding: the same, by design"],
  ];
  document.querySelector("[data-nesting]").innerHTML = rows.map(([what, outer, inner, , how], i) => {
    const off = r1(outer - inner);
    const ok = Math.abs(off) < 0.5;
    const nests = i < 3;
    const mark = i === 0 ? (r1(outer) <= r1(drawn(field)) + 0.01 ? ["ph-check-circle", "fg-success-11", "Drawn as set"] : ["ph-warning", "fg-warning-11", `Set ${r1(outer)}px, drawn ${r1(drawn(field))}px`])
      : ok ? ["ph-check-circle", "fg-success-11", "Parallel"] : nests ? ["ph-warning", "fg-warning-11", `Off by ${Math.abs(off)}px`] : ["ph-info", "fg-info-11", `${Math.abs(off)}px apart, not nested`];
    return `<li class="flex items-first-line gap-2 px-5 py-3 text-base ${i ? "border-t border-neutral-3" : ""}"><i class="icon ph ${mark[0]} ${mark[1]}"></i><div class="flex flex-col gap-0.5 grow min-w-0"><span class="font-medium">${what}</span><span class="text-sm fg-neutral-11">${how}</span></div><span class="max-w-24 shrink-0 text-end text-sm font-mono tabular-nums fg-neutral-11">${mark[2]}</span></li>`;
  }).join("");
  const changed = Object.entries(INPUTS).filter(([k, { base }]) => k !== "size" && v[k] !== base).map(([k, { prop, unit }]) => `  ${prop}: ${v[k]}${unit};`);
  const lines = v.shape === "default" ? changed : [...changed, `  --corner-shape: ${v.shape};`];
  document.querySelector("[data-tokens]").textContent = lines.length ? `:root {\n${lines.join("\n")}\n}` : "/* Nowind's defaults: nothing to override. */";
}

for (const [k, { base }] of Object.entries(INPUTS)) document.querySelector(`[data-input="${k}"]`).value = base;
let saved = null;
try { saved = JSON.parse(localStorage.getItem(KEY)); } catch {}
if (saved) {
  for (const k of Object.keys(INPUTS)) if (k in saved) document.querySelector(`[data-input="${k}"]`).value = saved[k];
  if (TIERS.includes(saved.tier)) document.querySelector("[data-tier]").value = saved.tier;
  if (saved.shape in SHAPES) document.querySelector("[data-shape]").value = saved.shape;
}
document.addEventListener("input", (e) => { if (e.target.closest("[data-input], [data-tier], [data-shape]")) apply(read()); });
document.addEventListener("change", (e) => { if (e.target.closest("[data-tier], [data-shape]")) apply(read()); });
document.querySelector("[data-reset]").addEventListener("click", () => {
  for (const [k, { base }] of Object.entries(INPUTS)) document.querySelector(`[data-input="${k}"]`).value = base;
  document.querySelector("[data-tier]").value = "product";
  document.querySelector("[data-shape]").value = "default";
  apply(read());
});
document.querySelector("[data-copy]").addEventListener("click", async () => {
  const label = document.querySelector("[data-copy-label]");
  try { await navigator.clipboard.writeText(document.querySelector("[data-tokens]").textContent); label.textContent = "Copied"; }
  catch { getSelection().selectAllChildren(document.querySelector("[data-tokens]")); label.textContent = "Selected"; }
  setTimeout(() => { label.textContent = "Copy"; }, 1500);
});
new ResizeObserver(() => report(read())).observe(stage);
apply(read());
