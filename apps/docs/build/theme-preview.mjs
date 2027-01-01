// What a theme does, drawn beside its CSS on the Themes and Palette seeds pages: the same small screen in light and dark,
// and the palettes it generates. A preview is a region with the declarations inline, so it needs no script.
const esc = (s) => String(s).replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");
const steps = Array.from({ length: 12 }, (_, i) => i + 1);

export const css = (tokens, selector = ":root") =>
  `${selector} {\n${Object.entries(tokens).map(([k, v]) => `  ${k}: ${v};`).join("\n")}\n}`;
// A region can't change the root size its text steps read, so a size reaches them through the tiers' own offset.
const inline = (tokens) => Object.entries(tokens).map(([k, v]) => `${k}: ${v}${k === "font-size" ? `; --tier-text: calc(${v} - 1rem)` : ""}`).join("; ");

const button = "inline-flex items-center justify-center state border border-transparent cursor-pointer h-8 px-cap rounded-sm text-base font-medium";
const badge = "inline-flex items-center w-fit h-6 shrink-0 rounded-full border text-sm font-medium whitespace-nowrap px-2";

const screen = `<div class="flex flex-col gap-4 p-md rounded-md border border-transparent bg-neutral-0">
                <div class="flex flex-wrap items-center justify-between gap-3"><span class="text-2xl font-bold font-display tracking-tight fg-neutral-12">Team invites</span><span class="${badge} bg-accent-1-3 border-accent-1-6 fg-accent-1-11"><span>3 waiting</span></span></div>
                <p class="text-base fg-neutral-11">Invites expire after seven days. <span class="fg-accent-1-11 underline">See who joined</span></p>
                <div class="flex items-center h-8 px-cap rounded-sm border border-accent-1-8 bg-neutral-a2 text-base fg-neutral-12">ada@example.com</div>
                <div class="flex flex-wrap gap-3"><button type="button" class="${button} bg-accent-1-9 fg-accent-1-contrast">Send invite</button><button type="button" class="${button} bg-neutral-12 fg-neutral-1">Copy link</button></div>
              </div>`;

export const ramp = (name, label = name, alpha = false) => `<div class="flex flex-col gap-1">
                <span class="text-sm fg-neutral-11">${label}</span>
                <div class="grid grid-cols-12 gap-1" aria-hidden="true">${steps.map((n) => `<span class="block aspect-square border ${n === 9 ? "rounded-full" : "rounded-xs"} bg-${name}-${alpha ? "a" : ""}${n}" title="--${name}-${alpha ? "a" : ""}${n}"></span>`).join("")}</div>
              </div>`;

const region = (mode, tokens, body) => `<div class="${mode} scope palette font-sans text-base flex flex-col gap-4 min-w-0 p-4 rounded-md bg-neutral-2 fg-neutral-12" data-swatches data-theme-region style="${esc(inline(tokens))}">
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

// Faces a device already has, so a theme loads no file.
const FONTS = [
  { id: "default", name: "Nowind", stack: null },
  { id: "system", name: "System", stack: "system-ui, sans-serif" },
  { id: "grotesque", name: "Grotesque", stack: '"Helvetica Neue", Arial, sans-serif' },
  { id: "geometric", name: "Geometric", stack: 'Avenir, Montserrat, Corbel, "URW Gothic", sans-serif' },
  { id: "rounded", name: "Rounded", stack: 'ui-rounded, "Hiragino Maru Gothic ProN", Quicksand, sans-serif' },
  { id: "serif", name: "Serif", stack: 'Charter, "Bitstream Charter", "Sitka Text", Cambria, serif' },
  { id: "old-style", name: "Old style", stack: '"Iowan Old Style", "Palatino Linotype", "URW Palladio L", serif' },
];
const stack = (id) => FONTS.find((f) => f.id === id).stack;
const fonts = (body, display = body, control = body) => ({ "--font-body": stack(body), "--font-heading": stack(display), "--font-display": stack(display), "--font-control": stack(control) });
const size = (px) => ({ "font-size": `${px}px`, "--fluid": "0", "--F": `${px}px` });

// Whole themes, each a handful of declarations. The first is Nowind as it comes.
export const THEMES = [
  { id: "default", name: "Nowind", note: "The default: an orange accent on warm gray.", tokens: {} },
  { id: "harbor", name: "Harbor", note: "Teal on cream. Large serif text gives it more space.", tokens: {
    "--accent-1-seed": "light-dark(oklch(0.463 0.081 188), oklch(0.815 0.107 184))", "--paper-seed": "light-dark(oklch(0.986 0.014 85), oklch(0.206 0.011 81))", "--ink-seed": "light-dark(oklch(0.253 0.018 71), oklch(0.97 0.03 84))", ...fonts("serif", "serif", "system"), ...size(18) } },
  { id: "press", name: "Press", note: "Crimson on white. Small type, square corners and thick borders.", tokens: {
    "--accent-1-seed": "oklch(0.524 0.203 22)", "--paper-seed": "light-dark(oklch(1 0 0), oklch(0.191 0 0))", "--ink-seed": "light-dark(oklch(0.178 0 0), oklch(0.97 0 0))", ...fonts("grotesque"), ...size(14), "--radius-units": "0", "--border-width": "2px" } },
  { id: "fern", name: "Fern", note: "Green on pale green, with rounded letters and circular corners.", tokens: {
    "--accent-1-seed": "light-dark(oklch(0.524 0.134 144), oklch(0.782 0.138 145))", "--paper-seed": "light-dark(oklch(0.978 0.012 138), oklch(0.207 0.018 148))", "--ink-seed": "light-dark(oklch(0.248 0.028 151), oklch(0.951 0.021 148))", ...fonts("rounded"), "--corner-shape": "round", "--corner-factor": "1" } },
  { id: "iris", name: "Iris", note: "Violet on cool gray, with geometric letters and tighter corners.", tokens: {
    "--accent-1-seed": "light-dark(oklch(0.496 0.217 284), oklch(0.742 0.142 289))", "--paper-seed": "light-dark(oklch(0.978 0.007 286), oklch(0.195 0.016 285))", "--ink-seed": "light-dark(oklch(0.228 0.033 286), oklch(0.945 0.02 289))", ...fonts("geometric"), "--radius-units": "2" } },
  { id: "sunday", name: "Sunday", note: "Bright yellow with an old style headline. Nowind picks the dark label by itself.", tokens: {
    "--accent-1-seed": "oklch(0.854 0.157 84)", "--paper-seed": "light-dark(oklch(0.991 0.005 95), oklch(0.208 0.01 98))", "--ink-seed": "light-dark(oklch(0.245 0.012 85), oklch(0.96 0.019 94))", ...fonts("system", "old-style"), ...size(17) } },
];

// What a reader can set. Without its script the panel stays hidden and the page still shows every theme.
const well = (key, label, value) => `<label class="flex items-center gap-2 text-base"><input class="size-8 p-0 shrink-0 rounded-sm border border-neutral-6 bg-neutral-1 cursor-pointer" type="color" value="${value}" data-theme-input="${key}"><span>${label}</span></label>`;
const slide = (key, label, min, max, value, unit) => `<label class="flex flex-col gap-2 text-sm"><span class="flex justify-between gap-3"><span>${label}</span><span class="fg-neutral-11 tabular-nums" data-theme-value="${key}">${value}${unit}</span></span><input class="w-full" type="range" min="${min}" max="${max}" value="${value}" data-theme-slide="${key}" data-unit="${unit}"></label>`;
export const lab = () => [
  { html: `<div data-theme-lab hidden class="flex flex-col gap-4">
            <div class="flex flex-wrap gap-3" role="group" aria-label="Start from a theme">${THEMES.map((t) => `<button type="button" class="${button} bg-neutral-a3 fg-neutral-12 pressed:bg-neutral-12 pressed:fg-neutral-1" aria-pressed="${t.id === "harbor"}" data-theme-pick="${t.id}">${t.name}</button>`).join("")}</div>
            <div class="flex flex-wrap gap-x-6 gap-y-3">${well("accent-light", "Accent, light", "#006761")}${well("accent-dark", "Accent, dark", "#66d9ca")}${well("paper-light", "Paper, light", "#fffaf0")}${well("paper-dark", "Paper, dark", "#1a1712")}${well("ink-light", "Ink, light", "#282119")}${well("ink-dark", "Ink, dark", "#fff4df")}</div>
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              <label class="flex flex-col gap-2 text-sm"><span>Text font</span><select class="select-base w-full min-w-0 h-8 ps-cap pe-0 rounded-sm border border-transparent hover:border-neutral-7 bg-neutral-a2 text-base" data-theme-font="body">${FONTS.map((f) => `<option value="${f.id}">${f.name}</option>`).join("")}</select></label>
              <label class="flex flex-col gap-2 text-sm"><span>Headline font</span><select class="select-base w-full min-w-0 h-8 ps-cap pe-0 rounded-sm border border-transparent hover:border-neutral-7 bg-neutral-a2 text-base" data-theme-font="display">${FONTS.map((f) => `<option value="${f.id}">${f.name}</option>`).join("")}</select></label>
              ${slide("size", "Size", 14, 20, 18, "px")}
              ${slide("corners", "Corners", 0, 8, 4, "")}
              ${slide("border", "Border", 1, 4, 1, "px")}
            </div>
            <script type="application/json" data-theme-fonts>${JSON.stringify(FONTS)}</script>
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
