import { esc } from "../../../packages/components/lib/render.mjs";
import { loadContracts, loadPatterns } from "../../../tooling/checks/contracts.mjs";
import { compositionTree } from "./composition-tree.mjs";
import { blockGuidance } from "./block-guidance.mjs";
import { patternGuidance } from "./pattern-guidance.mjs";

const contracts = Object.fromEntries(loadContracts().map(({ contract }) => [contract.id, contract]));
const patterns = loadPatterns();
const fence = text => "\n\n```html\n" + text.trim() + "\n```";
const paragraph = text => `<p class="max-w-text wrap-anywhere">${esc(text)}</p>`;
const details = (label, body) => `<details class="group min-w-0">
  <summary class="py-2 font-medium cursor-pointer hover:fg-accent-1-11">${esc(label)}</summary>
  <div class="flex flex-col gap-3 pt-2">${body}</div></details>`;
const link = (name, url) => `<a class="fg-accent-1-11 hover:fg-neutral-12" href="${url}">${esc(name)}</a>`;

// Rewrite references as well as their targets, including the floating chat's drag handle.
// Field submission names stay intact. Radio groups need independent names in a shared form.
export function secondInstance(html) {
  const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]));
  const next = id => ids.has(id) ? "second-" + id : id;
  return html.replace(/\s(?:id|for|list|form|aria-(?:controls|describedby|labelledby|owns|activedescendant)|popovertarget|data-drag)="[^"]*"/g,
    attr => attr.replace(/"([^"]*)"/, (_, value) => '"' + value.split(" ").map(next).join(" ") + '"'))
    .replace(/href="#([^"]+)"/g, (_, id) => 'href="#' + next(id) + '"')
    .replace(/<input\b[^>]+>/g, input => input.includes('type="radio"') ? input.replace(' name="', ' name="second-') : input);
}

function example(c, guide, ui) {
  const setup = ui.setup(c.html);
  const standalone = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(c.name)}</title>
${setup}
</head>
<body>
${c.html}
</body>
</html>`;
  const second = secondInstance(c.html);
  const repeat = second !== c.html
    ? "Paste this fragment after the first example inside the same body. The second copy has its own identifiers."
    : "To show two instances, repeat the contents of the body.";
  const html = [
    ...ui.requirements(c.html, true),
    `<div data-example class="${ui.ground(c.html)} overflow-x-auto">\n${c.html}\n</div>`,
    paragraph(guide.behavior),
    details("Copy the complete page", ui.code(c.slug + ".html", "HTML", standalone)),
    details("Add a second instance", paragraph(repeat) + (second === c.html ? "" : ui.code("second-" + c.slug + ".html", "HTML", second))),
  ].join("\n");
  const markdown = [guide.behavior, "### Complete page" + fence(ui.external(standalone)),
    "### Second instance", repeat + (second === c.html ? "" : fence(ui.external(second)))].join("\n\n");
  return { id: "example", title: "Example", kind: "interactive", html, markdown };
}

function settings(part) {
  const inherited = Object.fromEntries(Object.entries(part.defaults).filter(([key]) => !Object.hasOwn(part.props, key)));
  return [["Template", part.props], ["Overrides", part.overrides], ["Inherited", inherited]]
    .filter(([, values]) => Object.keys(values).length)
    .map(([title, values]) => [title, Object.entries(values).map(([k, v]) => k + " = " + JSON.stringify(v)).join(" · ")]);
}

function includedPatterns(embeds) {
  const html = [], md = [];
  for (const { id, pattern, set, omitted } of embeds) {
    const title = patterns[pattern].name;
    const url = "p-" + pattern + ".html#example";
    const notes = Object.entries(set).flatMap(([part, properties]) =>
      Object.entries(properties).map(([key, value]) => part + "." + key + (value === null ? " cleared" : " = " + JSON.stringify(value))));
    if (omitted.length) notes.push("Omitted · " + omitted.join(", "));
    if (!notes.length) notes.push("Uses the original settings and children.");
    html.push(`<div class="space-y-1 wrap-anywhere"><h4>${link(title, url)} · <code>${esc(id)}</code></h4>
      <ul role="list" class="text-sm fg-neutral-11">${notes.map(note => `<li>${esc(note)}</li>`).join("")}</ul></div>`);
    md.push(`#### [${title}](${url}) · ${id}\n\n` + notes.map(note => "- " + note).join("\n"));
  }
  return { html: html.join(""), markdown: md.join("\n\n") };
}

function catalog(unit) {
  const items = unit.dependencies.map(({ name, slug, count }) => {
    const label = name + (count > 1 ? " × " + count : "");
    const url = slug && "c-" + slug + ".html#example";
    return [url ? link(label, url) : esc(label), url ? `[${label}](${url})` : label];
  });
  const parts = unit.parts.map(part => {
    const path = part.path.join(" / ");
    const location = part.name + (part.slot ? " · " + part.slot : "");
    const fields = settings(part);
    return [`<li class="flex flex-col gap-1 py-3 border-t border-neutral-5 wrap-anywhere">
      <code class="font-medium">${esc(path)}</code><span>${esc(location)}</span>
      ${fields.map(([label, text]) => `<p class="text-sm fg-neutral-11 max-w-text">${label} · <code class="wrap-anywhere">${esc(text)}</code></p>`).join("")}</li>`,
      "- `" + path + "` · " + location + fields.map(([k, v]) => "\n  - " + k + " · `" + v + "`").join("")];
  });
  const list = items.map(item => item[0]);
  const html = linkedParagraph(list) + details("Parts and settings", `<ol role="list">${parts.map(p => p[0]).join("")}</ol>`);
  return { html, markdown: items.map(i => i[1]).join(" · ") + "\n\n### Parts and settings\n\n" + parts.map(p => p[1]).join("\n") };
}

function linkedParagraph(items) {
  return `<ul role="list" class="flex flex-wrap gap-x-4 gap-y-2">${items.map(item => `<li>${item}</li>`).join("")}</ul>`;
}

export function compositionRecord(c, ui) {
  const { prefix, folder } = ui;
  const kind = prefix === "b" ? "Block" : "Pattern";
  const guidance = (prefix === "b" ? blockGuidance : patternGuidance)[c.slug];
  const guide = { ...guidance, behavior: [ui.exampleNote, guidance?.behavior].filter(Boolean).join(" ") };
  if (!guidance || ["task", "adapt", "result", "behavior"].some(k => !guide[k]?.trim())) throw Error("Missing guidance for " + c.slug);
  const file = prefix + "-" + c.slug;
  const unit = compositionTree(ui.source, { contracts, patterns });
  const embedded = includedPatterns(unit.embeds);
  const resolved = catalog(unit);
  const preview = ui.drawn
    ? "The preview renders this catalog tree. Each path identifies a part and its position in the tree."
    : "The preview uses hand-written HTML. The catalog gives agents a separate version of this " + kind.toLowerCase() + ". Its parts and settings can differ from the preview.";
  const note = preview + ` To run this ${kind.toLowerCase()}, open the A2UI catalog at #/${folder}/${c.slug} and use its components and data.`;
  const source = `https://cdn.jsdelivr.net/npm/@nowind-ui/patterns@${ui.version}/${folder}/${c.slug}.json`;
  const runtime = `https://cdn.jsdelivr.net/npm/@nowind-ui/catalogs@${ui.version}/dist/nowind.catalog.json`;
  const related = c.components.map(slug => ui.related(slug));
  const sections = [
    example(c, guide, ui),
    { id: "adapt", title: "Try a change", kind: "interactive",
      html: paragraph(guide.task) + paragraph(guide.adapt) + '<div class="space-y-1 border-s border-neutral-5 ps-4"><h3 class="font-semibold">Expected result</h3>' + paragraph(guide.result) + "</div>",
      markdown: guide.task + "\n\n" + guide.adapt + "\n\n**Expected result**\n\n" + guide.result },
    { id: "built-from", title: "Built from", kind: "interactive",
      html: (related.length ? linkedParagraph(related.map(x => link(x.name, x.url))) : "") + paragraph(note)
        + (unit.embeds.length ? '<h3 class="font-semibold">Included patterns</h3>' + embedded.html : "")
        + '<h3 class="font-semibold">Catalog dependencies</h3>' + resolved.html,
      markdown: related.map(x => `[${x.name}](${x.url})`).join(" · ") + "\n\n" + note + (unit.embeds.length ? "\n\n### Included patterns\n\n" + embedded.markdown : "") + "\n\n### Catalog dependencies\n\n" + resolved.markdown },
    { id: "usage", title: "Usage", kind: "usage", use: c.use, avoid: c.avoid },
    { id: "classes", title: "Classes", kind: "classes", items: ui.classes(c.html) },
  ];
  return { file, slug: c.slug, name: c.name, group: c.group, version: ui.version, intro: ui.intro,
    status: kind + " · since " + c.since, links: { "Editable source": source, "A2UI catalog": runtime }, sections, prefix, directory: ui.directory };
}
