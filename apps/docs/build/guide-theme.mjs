import { readFileSync } from "node:fs";
import { css, gallery, lab, palettesOnly, preview } from "./theme-preview.mjs";

const { example } = JSON.parse(readFileSync(new URL("home.json", import.meta.url), "utf8"));
const steps = Array.from({ length: 12 }, (_, i) => i + 1);
const crimson = [...steps, ...steps.map(n => "a" + n)]
  .map(step => `  --accent-1-${step}: var(--colors-crimson-${step});`).join("\n");

const crimsonTokens = Object.fromEntries([...steps, ...steps.map(n => "a" + n)].map(step => [`--accent-1-${step}`, `var(--colors-crimson-${step})`]));

const brand = { "--accent-1-seed": "oklch(0.634 0.213 1)" }, partner = { "--accent-1-seed": "oklch(0.463 0.081 188)" }, pair = { "--accent-1-seed": "light-dark(oklch(0.508 0.187 7), oklch(0.709 0.163 0))" };

const page = href => `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Team invites</title>
<link rel="stylesheet" href="${href}">
<link rel="stylesheet" href="theme.css">
<body class="p-4">
${example.html}
</body>
</html>`;

export const themeGuides = [
  {
    slug: "themes", title: "Themes", icon: "ph-paint-brush",
    description: "Set your brand color, resize the controls and give one region its own theme with CSS variables.",
    sections: [
      {
        id: "accent", title: "Set the brand color", blocks: [
          'Seeds are newer than 1.11.1, where the color below has no effect. Use the <a href="palette-seeds.html#build">build from main</a>, or <a href="#palette">set every step</a>.',
          'Save these files together. Load your <code>theme.css</code> after the <a href="packages.html">core stylesheet</a>, outside any layer.',
          { file: "index.html", lang: "HTML", source: page("https://cdn.jsdelivr.net/npm/nowind-ui@__VERSION__/dist/nowind.min.css") },
          { file: "theme.css", lang: "CSS", source: css(brand) },
          preview(brand, { palettes: [["accent-1", "Accent 1, steps 1 to 12"], ["accent-1", "Accent 1, transparent steps a1 to a12", true]] }),
          'One seed makes all 12 steps, their transparent counterparts and the label color, so links, pale fills and borders follow the button. <a href="palette-seeds.html">Palette seeds</a> has controls to try your own, six example themes and the seeds for grays and status colors.',
        ],
      },
      {
        id: "palette", title: "Set every step", blocks: [
          'Use this in 1.11.1, or to keep the exact steps of a color library. It sets all 12 colors, their 12 transparent counterparts and the label on a solid fill. For a light family like amber, use <code>--accent-1-contrast-black</code> for the label.',
          { file: "theme.css", lang: "CSS", source: `:root {
${crimson}
  --accent-1-contrast: var(--accent-1-contrast-white);
}` },
          preview({ ...crimsonTokens, "--accent-1-contrast": "var(--accent-1-contrast-white)" }, { palettes: [["accent-1", "Accent 1, steps 1 to 12"], ["accent-1", "Accent 1, transparent steps a1 to a12", true]] }),
          'See <a href="colour.html">Color</a> to choose a step for each use.',
        ],
      },
      {
        id: "size", title: "Set fonts, size and corners", blocks: [
          'Append this rule to use the system font for body text and controls, tighten the corners and keep the base size fixed as the window changes width.',
          { file: "theme.css", lang: "CSS", source: `:root {
  font-size: 18px;
  --fluid: 0;
  --F: 18px;
  --font-body: system-ui, sans-serif;
  --font-control: var(--font-body);
  --radius-units: 3;
}` },
          preview({ ...brand, "font-size": "18px", "--fluid": "0", "--F": "18px", "--font-body": "system-ui, sans-serif", "--font-control": "var(--font-body)", "--radius-units": "3" }, { palettes: [] }),
          'Inspect the button. At an 18px base, one spacing unit is 4.5px and <code>h-8</code> is 36px tall. <code>--F</code> is the size that spacing and controls grow from. Chrome takes it from the root size, but Safari and Firefox need it set. Change both sizes to 16px and the button becomes 32px tall. Remove all three to restore viewport scaling. See <a href="type-space.html">Type and space</a>.',
        ],
      },
      {
        id: "scope", title: "Theme one region", blocks: [
          'Paste this block after the first button, and give the region its own seed.',
          { file: "index.html", lang: "HTML", source: `<div id="partner" class="palette scope">
${example.html}
</div>` },
          { file: "theme.css", lang: "CSS", source: css(partner, "#partner") },
          { html: `<div data-theme-preview class="palette flex flex-wrap items-center gap-3 p-4 rounded-md bg-neutral-1" style="--accent-1-seed: ${brand["--accent-1-seed"]}">
${example.html}
<div class="palette scope" style="--accent-1-seed: ${partner["--accent-1-seed"]}">
${example.html}
</div>
          </div>` },
          'The first button keeps the page’s color. The <code>palette</code> class recalculates the steps in the region, and <code>scope</code> does the same for sizes and element defaults. A scope sizes controls from its own font size. Set <code>--font-control</code> and <code>--bg-page</code> locally if those need to change.',
          'In 1.11.1, use <code>scope</code> alone and set every step on <code>#partner</code>.',
        ],
      },
      {
        id: "modes", title: "Check light and dark", blocks: [
          'Nowind follows the system setting. Add <code>data-color-mode="dark"</code> to <code>&lt;html&gt;</code> or just the partner region. Switch to <code>light</code> to compare, then remove the attribute to follow the system again.',
          'One seed works in both modes. To choose a color for each, give the seed a pair. The first value applies in light mode and the second in dark mode. In 1.11.1, give each step a pair the same way.',
          { file: "theme.css", lang: "CSS", source: css(pair) },
          preview(pair, { palettes: [["accent-1", "Accent 1, steps 1 to 12"]] }),
        ],
      },
      {
        id: "tokens", title: "Use tokens in design tools", blocks: [
          'Import <a href="https://cdn.jsdelivr.net/npm/nowind-ui@__VERSION__/dist/nowind.tokens.json">nowind.tokens.json</a> into a tool that reads DTCG 2025.10. The package export is <code>nowind-ui/tokens.json</code>. It records the default product tier with a 16px root, fluid sizing off and no local scope. Your CSS overrides stay in your stylesheet.',
          'For example, <code>spacing.$value</code> is 4px. In 1.11.1, open <code>accent-1</code> → <code>3</code>. The light color is <code>$value.hex</code> (#ffccb5). The dark color is <code class="whitespace-normal wrap-anywhere">$extensions["dev.nowind"].modes.dark.hex</code> (#542814). If the dark entry is absent, reuse the light value.',
          'In the same extension, <code>css</code> gives the property name and <code>interface</code> tells you how to use it. Set an <code>input</code> like <code>--accent-1-3</code>. Read a <code>public</code> value like <code>--spacing</code> with <code>var()</code>. See <a href="agents.html#lookup">Coding agents</a> to look up a token in the registry.',
        ],
      },
    ],
  },
  {
    slug: "palette-seeds", title: "Palette seeds", icon: "ph-palette",
    description: "Build a palette from one color with the CSS on main. The published 1.11.1 package uses individual steps.",
    sections: [
      {
        id: "try", title: "Try your own theme", blocks: [
          "Start from a theme, then change its colors, fonts, size and corners. Accent makes the brand palette. Paper and ink make the grays. Size sets the text, and spacing and controls follow it.",
          ...lab(),
        ],
      },
      {
        id: "themes", title: "Example themes", blocks: [
          "Six themes on the same screen, with the palettes each one generates. Copy the CSS and change what you like.",
          ...gallery(),
        ],
      },
      {
        id: "build", title: "Use the build from main", blocks: [
          'For the npm or CDN files at 1.11.1, follow <a href="themes.html">Themes</a>. To try seeds, run <code>npm ci</code> and <code>npm run build</code> in a checkout of <a href="https://github.com/kimgranlund/nowind/tree/main">main</a>. Copy <code>packages/core/dist/nowind.min.css</code> beside your page.',
          'Load the local file in place of the CDN link. Start with an empty <code>theme.css</code> so earlier overrides don’t hide the effect of the seed.',
          { file: "index.html", lang: "HTML", source: page("nowind.min.css") },
        ],
      },
      {
        id: "seed", title: "Set a brand color", blocks: [
          { file: "theme.css", lang: "CSS", source: `:root {
  --accent-1-seed: teal;
}` },
          preview({ "--accent-1-seed": "teal" }, { palettes: [["accent-1", "Accent 1, steps 1 to 12"], ["accent-1", "Accent 1, transparent steps a1 to a12", true]] }),
          'Send invite turns teal. The seed supplies solid step 9. Nowind mixes the other steps with neutrals, builds the alpha steps and picks the label color from step 9. Warning keeps a light label. See <a href="colour.html">Color</a> for the steps.',
          'Each accent from <code>--accent-1-seed</code> through <code>--accent-4-seed</code> has its own input. The status colors use <code>--danger-seed</code>, <code>--warning-seed</code>, <code>--success-seed</code> and <code>--info-seed</code>. These are the default palettes, each from its one seed.',
          palettesOnly({}, [["accent-1", "--accent-1-seed"], ["accent-2", "--accent-2-seed"], ["accent-3", "--accent-3-seed"], ["accent-4", "--accent-4-seed"], ["danger", "--danger-seed"], ["warning", "--warning-seed"], ["success", "--success-seed"], ["info", "--info-seed"], ["neutral", "--paper-seed to --ink-seed"]]),
        ],
      },
      {
        id: "paper", title: "Set paper and ink", blocks: [
          'Paper supplies neutral step 1 and ink supplies step 12. They shape the intermediate grays and the colors mixed with them. Give each a light and dark value. You can pair accent colors the same way.',
          { file: "theme.css", lang: "CSS", source: `:root {
  --paper-seed: light-dark(oklch(0.986 0.014 85), oklch(0.206 0.011 81));
  --ink-seed: light-dark(oklch(0.253 0.018 71), oklch(0.97 0.03 84));
  --accent-1-seed: light-dark(oklch(0.463 0.081 188), oklch(0.815 0.107 184));
}` },
          preview({ "--paper-seed": "light-dark(oklch(0.986 0.014 85), oklch(0.206 0.011 81))", "--ink-seed": "light-dark(oklch(0.253 0.018 71), oklch(0.97 0.03 84))", "--accent-1-seed": "light-dark(oklch(0.463 0.081 188), oklch(0.815 0.107 184))" }, { palettes: [["neutral", "Neutral, from paper to ink"], ["accent-1", "Accent 1, steps 1 to 12"]] }),
          'Append the rule and switch <code>data-color-mode</code> on <code>&lt;html&gt;</code> between <code>light</code> and <code>dark</code>. Check the page background, button fill and label in each mode.',
        ],
      },
      {
        id: "region", title: "Give one region its own palette", blocks: [
          'Paste this block after the first button. Set the seed on the element with the <code>palette</code> class. The class recalculates steps and color roles there. Add <code>scope</code> too if the region needs its own sizing.',
          { file: "index.html", lang: "HTML", source: `<div id="partner" class="palette">
${example.html}
</div>` },
          { file: "theme.css", lang: "CSS", source: `#partner {
  --accent-1-seed: crimson;
}` },
          { html: `<div data-theme-preview class="palette flex flex-wrap items-center gap-3 p-4 rounded-md bg-neutral-1" style="--accent-1-seed: teal">
${example.html}
<div class="palette" style="--accent-1-seed: crimson">
${example.html}
</div>
          </div>` },
          'Only the second button turns crimson. If you remove <code>palette</code>, the region inherits the steps calculated on the root.',
        ],
      },
      {
        id: "pin", title: "Keep one exact color", blocks: [
          'Append this rule to pin the page’s solid fill to blue. The pale fills and borders still use the seed. Remove the declaration to let the seed set the fill again.',
          { file: "theme.css", lang: "CSS", source: `:root {
  --accent-1-9: var(--colors-blue-9);
}` },
          preview({ "--accent-1-seed": "teal", "--accent-1-9": "var(--colors-blue-9)" }, { palettes: [["accent-1", "Accent 1: step 9 is pinned, the rest still come from the teal seed"]] }),
          'The partner button stays crimson. A <code>palette</code> region recalculates every step, even one you pinned on the root. Repeat a pin on the region if you need it there too.',
          'For normal token declarations on the same element, unlayered CSS wins over <code>nowind.styles</code>, then <code>nowind.packs</code>, then <code>nowind.theme</code>. Load Nowind first to establish that order. A value set directly on a child always wins over an inherited value.',
        ],
      },
      {
        id: "upgrade", title: "Check an existing theme", blocks: [
          'Check any unlayered token overrides that load before Nowind. They now win over the default theme. If you replace the theme entirely, set <code>color-scheme</code> to <code>light dark</code> by default. Match the forced mode on <code>.light</code>, <code>.dark</code> and <code>[data-color-mode]</code>.',
          'Compare pale fills, borders and text in both modes. Step 9 keeps its default color, but other steps can shift. Keep exact library colors by pinning their steps, or remove old overrides to let the seed take over.',
          'Check for cycles. Pointing <code>--neutral-12</code> at <code>var(--accent-1-12)</code> invalidates both because the accent already reads that neutral. Set <code>--ink-seed</code> directly or reference a library value like <code>var(--colors-slate-12)</code>.',
          'If you use the <a href="cli.html#plugins">purge plugins</a>, check the production build. A combined stylesheet that starts with the theme’s layer order now puts your own rules through the purge too. Keep app CSS separate or list dynamic class names in <code>keep</code>.',
          'Search your markup for an existing class named <code>palette</code>. Rename it and its selectors wherever you want the region to keep inheriting the page’s pinned steps.',
        ],
      },
    ],
  },
];
