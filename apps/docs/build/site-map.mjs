// The site map page: every page of the site in groups, as tiles with a small picture or as a list, and one search for
// both. templates.mjs hands over its sections, so a page listed there is on the map. Without script it is the list.
export const SITE_MAP = "docs/site-map.html";

const esc = (s) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const slug = (name) => "map-" + name.toLowerCase().replace(/[^a-z0-9]+/g, "-");

// ---- pictures: a guide's is drawn here, any other page's is its own example
const ramp = (palette, alpha = "") => `<span class="flex gap-px" data-role-demo>${Array.from({ length: 12 }, (_, i) => `<span class="size-2.5 rounded-xs bg-${palette}-${alpha}${i + 1}"></span>`).join("")}</span>`;
const code = (text) => `<code class="text-sm font-mono whitespace-pre">${esc(text)}</code>`;
const button = (fill, text) => `<span class="inline-flex items-center h-8 px-cap rounded-sm text-base font-medium ${fill}">${text}</span>`;
const row = (...parts) => `<span class="flex items-center gap-2">${parts.join("")}</span>`;
const line = (name, box) => `<span class="flex items-center gap-2 text-sm"><span class="w-10">${name}</span><span class="w-20 h-6 ${box}"></span></span>`;
const FIELD = "rounded-sm border border-neutral-9";
const DRAWINGS = {
  "docs/docs-home.html": code("<link\n  nowind.css>"),
  "docs/packages.html": code("npm install\n  nowind-ui"),
  "docs/guide.html": `<span class="flex gap-1 w-32 h-20"><span class="w-1/5 rounded-xs bg-accent-1-9"></span><span class="grow rounded-xs border border-neutral-9"></span><span class="w-1/5 rounded-xs bg-accent-1-9"></span></span>`,
  "docs/cli.html": code("$ nowind\n  find btn"),
  "docs/changelog.html": code("New\nChanged\nFixed"),
  "docs/themes.html": button("bg-accent-1-9 fg-accent-1-contrast", "Button") + ramp("accent-1") + ramp("neutral"),
  "docs/palette-seeds.html": ramp("accent-1") + ramp("accent-1", "a") + ramp("neutral"),
  "docs/colour.html": ramp("accent-1") + ramp("success") + ramp("warning") + ramp("danger"),
  "docs/type-space.html": `<span class="flex items-baseline gap-3"><span class="text-5xl font-display font-bold leading-none">Aa</span><span class="text-xl leading-none">Aa</span><span class="text-sm leading-none">Aa</span></span>`,
  "docs/control-layouts.html": line("Name", FIELD) + line("Email", FIELD),
  "docs/states.html": row(button("border border-neutral-9", "Rest"), button("bg-neutral-12 fg-neutral-1", "On")),
  "docs/materials.html": row(`<span class="size-10 rounded-md bg-neutral-12"></span>`, `<span class="size-10 rounded-md bg-neutral-9"></span>`, `<span class="size-10 rounded-md border border-neutral-9"></span>`),
  "docs/agents.html": code("“Make the\nbutton green”"),
  "docs/a2ui.html": code('{ "component":\n  "Button" }'),
  "docs/surface-tools.html": code("update_ui(\n  card)"),
  "docs/reference.html": `<span class="flex gap-1 w-32 h-20">${`<span class="grow rounded-xs bg-accent-1-9"></span>`.repeat(12)}</span>`,
  "docs/resets.html": line("Plain", "border border-neutral-9") + line("Reset", FIELD),
  "docs/recipes.html": code("btn = h-8\n  px-cap\n  rounded-sm"),
  "docs/classes.html": code(".flex\n.gap-2\n.rounded-md"),
  "docs/roles.html": code(".bg-surface\n.fg-weak"),
  "specimen.html": ramp("neutral") + ramp("accent-1") + `<span class="text-2xl font-display font-bold">Aa Bb 123</span>`,
};
const ICONS = {
  "docs/playground.html": "book-open", "docs/index.html": "file", "utilities.html": "cursor-click", "components.html": "squares-four",
  "playground/index.html": "play", "playground/agent-chat/index.html": "chat-circle", "playground/a2ui/index.html": "app-window",
  "playground/bridge/index.html": "plugs-connected", "playground/geometry/index.html": "ruler", "playground/studio/index.html": "pencil-ruler",
};
const drawing = (path) => `<span class="flex flex-col items-center justify-center gap-2 h-full">${DRAWINGS[path] ?? `<i class="icon ph ph-${ICONS[path] ?? "squares-four"} size-12 fg-neutral-11"></i>`}</span>`;

const DEAD = /^(?:id|for|name|popover|popovertarget|popovertargetaction|commandfor|command|autofocus|autoplay|list|href|aria-(?:labelledby|describedby|controls|activedescendant|errormessage|owns))$/;
const TAG = /<(\/?)([a-z][\w-]*)(?:"[^"]*"|[^"<>])*>/g, POPOVER = /\spopover(?=[\s=>])/;
// The popover a picture shows open, as its place in the HTML. They would all show, since they aren't popovers there. A single
// menu, card or panel stays, which tells what the page is about, and so does one that holds the rest. Of several side by
// side, as in a menu bar, and of tooltips none shows, as on their own page.
const open = (html) => {
  const tags = [...html.matchAll(TAG)], all = tags.filter(([tag]) => POPOVER.test(tag)), [first] = all;
  if (!first || /\srole="tooltip"/.test(first[0])) return -1;
  let depth = 0;
  const end = tags.find((tag) => tag.index >= first.index && tag[2] === first[2] && (depth += tag[1] ? -1 : 1) === 0);
  return all.at(-1).index < (end?.index ?? html.length) ? first.index : -1;
};
// An example as a picture: nothing in it works, names anything or loads anything, and a link can't stand in a link.
const still = (html) => {
  const shown = open(html);
  return html.replace(TAG, (tag, slash, name, at) => (POPOVER.test(tag) && at !== shown ? tag.replace(/(?=\s*>$)/, " hidden") : tag))
  .replace(/<script[\s\S]*?<\/script>/g, "")
  .replace(/<(?:img|video|audio|iframe|source)\b[^>]*>/g, (tag) => (/src="data:/.test(tag) ? tag : '<span class="block w-full h-32 rounded-md bg-neutral-5"></span>')).replace(/<\/(?:video|audio|iframe)>/g, "")
  .replace(/<[a-z](?:"[^"]*"|[^"<>])*>/g, (tag) => tag.replace(/\s([\w-]+)(?:="[^"]*")?/g, (attribute, name) => (DEAD.test(name) ? "" : attribute)))
  .replace(/<(\/?)a\b/g, "<$1span");
};

// ---- the page's main part. groups: [name, [{ path, name, about, html, wide }]]; href: from the map to a page.
export function site_map_main(groups, href) {
  const count = groups.reduce((n, [, pages]) => n + pages.length, 0);
  const pressed = "inline-flex items-center gap-0.5 h-full ps-1 pe-cap rounded-inner border-0 state bg-transparent pressed:bg-neutral-12 fg-neutral-11 hover:fg-neutral-12 pressed:fg-neutral-1 text-base font-medium cursor-pointer transition-colors";
  const view = (name, icon) => `<button type="button" data-map-view="${name.toLowerCase()}" aria-pressed="false" class="${pressed}"><i class="icon ph ph-${icon}" aria-hidden="true"></i><span>${name}</span></button>`;
  const tile = ({ path, name, about, html, wide }) => `<li><a href="${href(path)}" data-map-page data-about="${esc(about)}" class="block rounded-md fg-neutral-12 hover:fg-accent-1-11 no-underline transition-colors"><template>${html ? `<span data-map-real${wide ? "=wide" : ""}>${still(html)}</span>` : drawing(path)}</template><span data-map-name class="text-base">${name}</span></a></li>`;
  return `<main id="content" class="tier-product px-3 sm:px-8 lg:px-10 xl:px-12" data-reading><div class="mx-auto max-w-7xl" data-map>
  <div data-map-bar class="flex flex-wrap items-baseline gap-x-6 gap-y-2 py-4 bg-page">
    <h1 class="text-2xl font-bold font-display tracking-tight">Site map</h1>
    <div class="flex grow items-baseline gap-4 min-w-0" data-map-tools hidden>
      <label class="flex grow items-center gap-1 h-8 min-w-0 ps-0 pe-cap rounded-sm border border-transparent hover:border-neutral-7 focus-within:border-accent-1-8 bg-neutral-a2 text-base cursor-text transition"><i class="icon ph ph-magnifying-glass size-8 p-1.5 -ms-px -me-1 fg-neutral-11" aria-hidden="true"></i><input type="search" data-map-search autocomplete="off" spellcheck="false" placeholder="Find a page or a component" aria-label="Find a page or a component" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12"></label>
      <span role="status" data-map-count class="shrink-0 text-sm fg-neutral-11">${count} pages</span>
    </div>
    <div class="flex h-8 rounded-sm border-2 border-transparent bg-neutral-3" role="group" aria-label="View" data-map-tools data-map-views hidden>${view("Tiles", "squares-four")}${view("List", "list-bullets")}</div>
  </div>
  <div data-map-body>
    <nav aria-label="On this page" data-map-rail class="overflow-x-auto scrollbar-none">${groups.map(([name, pages]) => `<a href="#${slug(name)}" class="flex items-center justify-between gap-1 min-h-8 px-cap py-1 rounded-sm border border-transparent text-base fg-neutral-11 hover:fg-neutral-12 no-underline state"><span>${name}</span><span data-map-number class="tabular-nums">${pages.length}</span></a>`).join("")}</nav>
    <div data-map-groups>${groups.map(([name, pages]) => `<section id="${slug(name)}" aria-labelledby="${slug(name)}-title" data-map-group><h2 id="${slug(name)}-title" class="pb-2 text-base font-semibold">${name}</h2><ul role="list" class="m-0 p-0 list-none">${pages.map(tile).join("")}</ul></section>`).join("\n")}
      <p data-map-none hidden class="text-base fg-neutral-11"></p></div>
  </div>
</div></main>
`;
}
