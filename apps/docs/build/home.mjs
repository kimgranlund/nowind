// The root product page and the card use one record and the same sample button.
// Source chrome stays on the hand page. Relocate only the fragments the root reuses.
import { readFileSync } from "node:fs";
import { join } from "node:path";

const escape = (s) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const attr = (s) => escape(s).replaceAll('"', "&quot;");
const block = (html, start, end) => {
  const i = html.indexOf(start), j = html.indexOf(end, i);
  if (i < 0 || j < 0) throw Error("Missing product page fragment: " + start);
  return html.slice(i, j).trimEnd();
};

const iconRenderer = (icons) => (key, size = "size-8 p-1.5 -m-px max-w-none") => icons[key].replace("<svg ", `<svg aria-hidden="true" class="${size} shrink-0" `);

export const brandMark = (logo) => logo.trim().replace('role="img" aria-label="Nowind"', 'aria-hidden="true" class="size-5"');

// map: the site map page's address from this page. close: on that page itself, where its X leads without script.
export function headerActions(icons, map, close = null) {
  const icon = iconRenderer(icons);
  const control = "inline-flex items-center justify-center size-8 p-0 rounded-sm border border-transparent bg-transparent state fg-neutral-12 cursor-pointer";
  const menu = close ? `<a href="${close}" data-site-map-close class="${control} no-underline" aria-label="Close site map">${icon("x-bold")}</a>`
    : `<a href="${map}" class="${control} no-underline" aria-label="Site map">${icon("list-bold")}</a>`;
  return `${menu}
      <button type="button" data-search-open aria-label="Search" class="${control}">${icon("magnifying-glass")}</button>
      <button type="button" popovertarget="site-settings" class="${control}" aria-label="Display settings">${icon("sliders-horizontal-bold")}</button>
      <a href="https://github.com/kimgranlund/nowind" class="${control} no-underline" aria-label="Nowind on GitHub">${icon("github-logo")}</a>`;
}

// The releases whose stylesheet has no px-cap, ps-cap or pe-cap. Add each release cut without them.
export const WITHOUT_CAP = ["1.12.0", "1.13.0"];

// The live preview uses this checkout. Copyable guides use the utilities in their pinned stylesheet.
export function releasedMarkup(html, version) {
  if (!WITHOUT_CAP.includes(version)) return html;
  return html.replace(/\bclass="([^"]*)"/g, (attr, classes) => {
    const size = classes.split(/\s+/).find(c => /^(?:h-(?:6|7|9|full)|field-(?:sm|lg))$/.test(c));
    const step = { "h-6": "2.5", "h-7": "3.5", "h-full": "3.5", "field-sm": "3.5", "h-9": "4.5", "field-lg": "4.5" }[size] ?? "4";
    return attr.replace(/\b(p[xse])-cap\b/g, (_, side) => side + "-" + step);
  });
}

export function homeSources(root) {
  const text = (name) => readFileSync(join(root, name), "utf8");
  const source = (name) => text("apps/docs/build/" + name);
  const { home, share, identity, example, accents, starter } = JSON.parse(source("home.json"));
  const version = JSON.parse(text("packages/nowind-ui/package.json")).version;
  const { icons } = JSON.parse(text("packages/components/icons/phosphor.json"));
  const logo = source("nowind.svg").trim();
  const mark = brandMark(logo);
  const icon = iconRenderer(icons);
  const page = text("apps/docs/index.html")
    .replace(/((?:href|src)=)"([^"]*)"/g, (full, a, ref) => {
      if (/^(?:#|\/|\w+:)/.test(ref)) return full;
      const target = new URL(ref, home.url + "site/").href;
      if (!target.startsWith(home.url)) throw Error("Home link outside the project: " + ref);
      const path = target.slice(home.url.length);
      return a + '"' + (path === "site/index.html" ? "./" : path) + '"';
    });
  const inputs = Object.entries(starter).map(([key, value]) => `  ${key}: ${value};`).join("\n");
  const themes = Object.fromEntries(accents.map((hue) => [hue, `:root {
${inputs}
  --accent-1-9: var(--colors-${hue}-9);
}`]));
  const accent = "var(--colors-" + accents[0] + "-9)";
  const values = {
    title: attr(home.title), name: attr(identity.home), url: attr(home.url), intro: escape(home.intro),
    description: attr(home.description), heading: escape(home.title.split(" · ").at(-1)),
    headline: attr(share.headline), headlineBreak: escape(share.headline).replace(". ", ".<br>"),
    support: escape(share.support), alt: attr(share.alt), version, mark, logo, accent,
    button: example.html, prompt: escape(example.prompt),
    markup: attr(releasedMarkup(example.html, version)).replace("bg-accent-1-9", "<mark>bg-accent-1-9</mark>"),
    theme: escape(themes.orange).replace(accent, "<span>" + accent + "</span>"),
    themeMarkup: `:root {\n  --accent-1-9: <mark>${accent}</mark>;\n}`,
    siteHeader: block(page, "<!--nowind:top-->", "<!--/nowind:top-->"),
    iconFonts: page.split("\n").filter(line => line.startsWith('<link rel="stylesheet"') && line.includes("@phosphor-icons/web")).join("\n"),
    settingsScript: block(page, "<!--nowind:head-->", '<link rel="stylesheet"'),
    destinations: block(page, '<section id="go"', "</main>")
      .replaceAll('class="flex items-first-line gap-3 p-6 rounded-md', 'class="flex h-full items-first-line gap-3 p-3 rounded-lg')
      .replaceAll("state hover:border-neutral-7", "state")
      .replaceAll("size-10 p-0 shrink-0 rounded-sm", "size-10 p-0 shrink-0 rounded-inner"),
    footer: block(page, "<!--nowind:bottom-->", "</body>").replace('<footer class="flex', '<footer data-home-wrap class="flex')
      .replace("gap-1 px-6 py-6 border-t", "gap-1 py-6 border-t").replace(" Every page here is built from Nowind utility classes only.", ""),
  };
  const fill = (template) => source(template).replace(/\{\{([^{}]+)\}\}/g, (_, key) => {
    if (key.startsWith("icon:")) return icon(...key.split(":").slice(1));
    if (!Object.hasOwn(values, key)) throw Error("Unknown homepage field " + key);
    return values[key];
  });
  const files = {
    "index.html": fill("home.html"),
    "site/index.html": `<!doctype html><html lang="en"><meta charset="utf-8"><title>${values.name}</title>
<link rel="canonical" href="${values.url}"><script>location.replace("../" + location.search + location.hash)</script>
<noscript><meta http-equiv="refresh" content="0;url=../"></noscript><a href="../">${values.name}</a></html>\n`,
    "home.css": source("home.css") + "\n" + themes.orange.replace(":root", "#starter-preview") + "\n", "home.js": source("home.js"),
    "theme.css": themes.orange + "\n", "theme-crimson.css": themes.crimson + "\n",
    "nowind.svg": logo.replace('fill="currentColor"', 'fill="currentColor" style="color-scheme:light dark;color:CanvasText"'),
  };
  function card() {
    const dist = "packages/nowind-ui/dist/";
    values.css = text(dist + "nowind.min.css");
    values.fonts = [["Inter", "inter-latin-normal-400-700", "400 700"], ["Tight", "inter-tight-latin-normal-500-800", "500 800"], ["Paper", "paper-mono", "400 600"]]
      .map(([family, name, weight]) => {
        const data = readFileSync(join(root, dist, "fonts", name + ".woff2")).toString("base64");
        return `@font-face{font-family:${family};font-weight:${weight};src:url(data:font/woff2;base64,${data}) format("woff2")}`;
      }).join("");
    return fill("share.html");
  }
  return { files, card, mark, name: values.name };
}
