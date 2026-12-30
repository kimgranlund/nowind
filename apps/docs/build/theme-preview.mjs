// What a theme does, drawn beside its CSS on the Themes and Palette seeds pages: the same small screen in light and dark,
// and the palettes it generates. A preview is a region with the declarations inline, so it needs no script.
const esc = (s) => String(s).replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");
const steps = Array.from({ length: 12 }, (_, i) => i + 1);

export const css = (tokens, selector = ":root") =>
  `${selector} {\n${Object.entries(tokens).map(([k, v]) => `  ${k}: ${v};`).join("\n")}\n}`;
const inline = (tokens) => Object.entries(tokens).map(([k, v]) => `${k}: ${v}`).join("; ");

const button = "inline-flex items-center justify-center state border border-transparent cursor-pointer h-8 px-4 rounded-sm text-base font-medium";
const badge = "inline-flex items-center w-fit h-6 shrink-0 rounded-full border text-sm font-medium whitespace-nowrap px-2";

const screen = `<div class="flex flex-col gap-4 p-md rounded-md border border-transparent bg-neutral-0">
                <div class="flex items-center justify-between gap-3"><span class="text-lg font-semibold font-heading fg-neutral-12">Team invites</span><span class="${badge} bg-accent-1-3 border-accent-1-6 fg-accent-1-11"><span>3 waiting</span></span></div>
                <p class="text-base fg-neutral-11">Invites expire after seven days. <span class="fg-accent-1-11 underline">See who joined</span></p>
                <div class="flex items-center h-8 px-4 rounded-sm border border-accent-1-8 bg-neutral-a2 text-base fg-neutral-12">ada@example.com</div>
                <div class="flex flex-wrap gap-3"><button type="button" class="${button} bg-accent-1-9 fg-accent-1-contrast">Send invite</button><button type="button" class="${button} bg-neutral-12 fg-neutral-1">Copy link</button></div>
              </div>`;

export const ramp = (name, label = name, alpha = false) => `<div class="flex flex-col gap-1">
                <span class="text-sm fg-neutral-11">${label}</span>
                <div class="grid grid-cols-12 gap-px" aria-hidden="true">${steps.map((n) => `<span class="block h-8 border border-neutral-a4 ${n === 9 ? "rounded-full" : "rounded-xs"} bg-${name}-${alpha ? "a" : ""}${n}" title="--${name}-${alpha ? "a" : ""}${n}"></span>`).join("")}</div>
              </div>`;

const region = (mode, tokens, body) => `<div class="${mode} scope palette flex flex-col gap-4 min-w-0 p-4 rounded-md bg-neutral-2 fg-neutral-12" data-theme-region style="${esc(inline(tokens))}">
              <span class="text-sm font-mono fg-neutral-11">${mode}</span>
              ${body}
            </div>`;

// One theme in both modes. palettes: the ramps under the screen, [palette, label, alpha].
export const preview = (tokens, { palettes = [["accent-1", "Accent 1, steps 1 to 12"], ["neutral", "Neutral, steps 1 to 12"]], ui = true, id = "" } = {}) => ({
  html: `<div${id ? ` id="${id}"` : ""} data-theme-preview class="grid grid-cols-1 lg:grid-cols-2 gap-3">
            ${["light", "dark"].map((mode) => region(mode, tokens, [ui ? screen : "", ...palettes.map((r) => ramp(...r))].filter(Boolean).join("\n              "))).join("\n            ")}
          </div>`,
});
export const palettesOnly = (tokens, palettes) => preview(tokens, { palettes, ui: false });

// Whole themes, each a handful of declarations. The first is Nowind as it comes.
export const THEMES = [
  { id: "default", name: "Nowind", note: "The default: an orange accent on warm gray.", tokens: {} },
  { id: "harbor", name: "Harbor", note: "Teal on cream, with a lighter teal in dark mode.", tokens: {
    "--accent-1-seed": "light-dark(#006761, #67d9ca)", "--paper-seed": "light-dark(#fffaf0, #1a1712)", "--ink-seed": "light-dark(#282119, #fff4df)" } },
  { id: "press", name: "Press", note: "Crimson on white, with square corners.", tokens: {
    "--accent-1-seed": "#c4122f", "--paper-seed": "light-dark(#ffffff, #141414)", "--ink-seed": "light-dark(#111111, #f5f5f5)", "--radius-units": "0" } },
  { id: "fern", name: "Fern", note: "Green on a pale green page, with tighter corners.", tokens: {
    "--accent-1-seed": "light-dark(#2f7d32, #7ccf7f)", "--paper-seed": "light-dark(#f4faf2, #121a13)", "--ink-seed": "light-dark(#17251a, #e6f3e7)", "--radius-units": "2" } },
  { id: "iris", name: "Iris", note: "Violet on cool gray, with larger corners.", tokens: {
    "--accent-1-seed": "light-dark(#5b3fd6, #a99bff)", "--paper-seed": "light-dark(#f7f7fc, #14141c)", "--ink-seed": "light-dark(#1b1a2b, #ecebfa)", "--radius-units": "6" } },
  { id: "sunday", name: "Sunday", note: "Bright yellow. Nowind picks a dark label by itself.", tokens: {
    "--accent-1-seed": "#ffc53d", "--paper-seed": "light-dark(#fdfcf8, #191813)", "--ink-seed": "light-dark(#23201a, #f6f2e4)" } },
];

// The colors a reader can set. Without its script the panel stays hidden and the page still shows every theme.
const well = (key, label, value) => `<label class="flex items-center gap-2 text-base"><input class="size-8 p-0 shrink-0 rounded-sm border border-neutral-6 bg-neutral-1 cursor-pointer" type="color" value="${value}" data-theme-input="${key}"><span>${label}</span></label>`;
export const lab = () => [
  { html: `<div data-theme-lab hidden class="flex flex-col gap-4">
            <div class="flex flex-wrap gap-2" role="group" aria-label="Start from a theme">${THEMES.map((t) => `<button type="button" class="${button} bg-neutral-a3 fg-neutral-12 pressed:bg-neutral-12 pressed:fg-neutral-1" aria-pressed="${t.id === "harbor"}" data-theme-pick="${t.id}">${t.name}</button>`).join("")}</div>
            <div class="flex flex-wrap gap-x-6 gap-y-3">${well("accent-light", "Accent, light", "#006761")}${well("accent-dark", "Accent, dark", "#67d9ca")}${well("paper-light", "Paper, light", "#fffaf0")}${well("paper-dark", "Paper, dark", "#1a1712")}${well("ink-light", "Ink, light", "#282119")}${well("ink-dark", "Ink, dark", "#fff4df")}</div>
            <script type="application/json" data-theme-list>${JSON.stringify(THEMES.map(({ id, tokens }) => ({ id, tokens }))).replaceAll("<", "\\u003c")}</script>
          </div>` },
  preview(THEMES[1].tokens, { id: "theme-lab", palettes: [["accent-1", "Accent 1, steps 1 to 12"], ["accent-1", "Accent 1, transparent steps a1 to a12", true], ["neutral", "Neutral, steps 1 to 12"]] }),
  { file: "theme.css", lang: "CSS", source: css(THEMES[1].tokens) },
  { html: '<script src="../shared/theme-lab.js" defer></script>' },
];

export const gallery = () => THEMES.flatMap((t) => [
  { html: `<h3 id="theme-${t.id}" class="text-base font-semibold">${t.name}</h3>` },
  t.note,
  preview(t.tokens),
  ...(Object.keys(t.tokens).length ? [{ file: "theme.css", lang: "CSS", source: css(t.tokens) }] : []),
]);
