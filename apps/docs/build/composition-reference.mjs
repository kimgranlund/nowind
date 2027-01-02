import { readFileSync } from "node:fs";
import { esc } from "../../../packages/components/lib/render.mjs";
import { loadContracts, loadPatterns } from "../../../tooling/checks/contracts.mjs";
import { compositionTree } from "./composition-tree.mjs";
import { widgetGuidance } from "./widget-guidance.mjs";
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

// Work on generated opening tags. Preserve raw text and comments, including
// markup inside a textarea. Pass style blocks to the CSS rewriter.
function mapTags(html, visit, css = text => text) {
  const tags = /<!--[\s\S]*?-->|(<(script|style|textarea|title)\b(?:[^"'<>]|"[^"]*"|'[^']*')*>)([\s\S]*?)(<\/\2\s*>)|<[a-z](?:[^"'<>]|"[^"]*"|'[^']*')*>/gi;
  return html.replace(tags, (tag, opening, raw, body, closing) => {
    if (tag.startsWith("<!--")) return tag;
    if (!raw) return visit(tag);
    return visit(opening) + (raw.toLowerCase() === "style" ? css(body) : body) + closing;
  });
}

// Keep the spelling and delimiters. Only attribute names are case insensitive.
const attributes = /(\s([^\s"'=<>/]+)\s*=\s*)(?:(["'])(.*?)\3|([^\s"'`=<>]+))/gs;
function mapAttributes(tag, visit) {
  return tag.replace(attributes, (attr, start, name, quote = "", quoted, bare) => {
    const copy = visit(name.toLowerCase(), quoted ?? bare);
    return copy === undefined ? attr : start + quote + copy + quote;
  });
}

// Compare the characters the browser sees, but insert prefixes in the original
// source. Track offsets only for character references emitted in example HTML.
// HTML defines both semicolon-terminated names and a smaller legacy set.
// Numeric references in the C1 range have HTML's Windows-1252 replacements.
const named = new Map(Object.entries(JSON.parse(readFileSync(new URL("./html-entities.json", import.meta.url), "utf8"))));
const c1 = "€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ";
function attributeText(value) {
  if (!value.includes("&")) return { text: value, offset: i => i };
  const refs = /&(?:#(?:[xX]([\da-fA-F]+)|(\d+));?|([a-zA-Z][a-zA-Z\d]*(?:;|(?![a-zA-Z\d=]))))/g;
  const ends = [];
  let skipped = 0;
  const text = value.replace(refs, (raw, hex, decimal, name, index) => {
    let decoded = named.get(name);
    if (name && !decoded) return raw;
    if (!decoded) {
      const code = parseInt(hex ?? decimal, hex ? 16 : 10);
      decoded = c1[code - 128] ?? String.fromCodePoint(!code || code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff) ? 0xfffd : code);
    }
    skipped += raw.length - decoded.length;
    ends.push({ end: index + raw.length - skipped, skipped });
    return decoded;
  });
  return { text, offset: i => i + (ends.findLast(ref => ref.end <= i)?.skipped ?? 0) };
}

function insertPrefixes(source, positions, prefix, offset = i => i) {
  let start = 0, copy = "";
  for (const position of positions) {
    const at = offset(position);
    copy += source.slice(start, at) + prefix;
    start = at;
  }
  return copy + source.slice(start);
}

// Read the CSS spelling for comparisons only. One hex escape may consume
// a single whitespace character, including a CRLF pair.
function cssText(raw) {
  return raw.replace(/\\(?:([\da-fA-F]{1,6})(?:\r\n|[ \t\n\r\f])?|([\s\S]))/g, (_, hex, char) => {
    if (!hex) return char;
    const code = parseInt(hex, 16);
    return String.fromCodePoint(!code || code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff) ? 0xfffd : code);
  });
}

// A URL can contain braces, hashes and escaped parentheses. Consume the
// whole value even when the function name itself uses CSS escapes.
function* cssTokens(css) {
  const tokens = /\/\*[\s\S]*?\*\/|"(?:[^"\\]|\\[\s\S])*"|'(?:[^'\\]|\\[\s\S])*'|([#@]?)((?:[\w\u0080-\uFFFF-]|\\(?:[\da-fA-F]{1,6}(?:\r\n|[ \t\n\r\f])?|.))+)|\S/g;
  const argument = /\([ \t\n\r\f]*(?:"((?:[^"\\]|\\[\s\S])*)"|'((?:[^'\\]|\\[\s\S])*)'|((?:[^"'()\\]|\\[\s\S])*))[ \t\n\r\f]*\)/y;
  let match;
  while ((match = tokens.exec(css))) {
    const [token, sigil, raw] = match;
    if (token.startsWith("/*")) continue;
    const name = raw && cssText(raw);
    if (!sigil && name?.toLowerCase() === "url") {
      argument.lastIndex = tokens.lastIndex;
      const value = argument.exec(css);
      if (value) {
        // A space can terminate a hex escape inside an unquoted URL.
        const url = value[1] ?? value[2] ?? value[3].replace(/[ \t\r\n\f]+$/, "");
        const start = tokens.lastIndex + value[0].indexOf(url);
        tokens.lastIndex = argument.lastIndex;
        yield { token: "url()", url, start };
        continue;
      }
    }
    yield { token, sigil, name, index: match.index };
  }
}

// Only commit pending selector IDs at a rule boundary. Custom property
// values are data and may contain nested blocks with their own semicolons.
function selectorIds(css, ids, prefix) {
  const pending = [], positions = [];
  let first = true, property = false, value = false, depth = 0, selectors = true;
  for (const { token, sigil, name, index } of cssTokens(css)) {
    if (value) {
      if (!depth && (token === ";" || token === "}")) value = false;
      else {
        if (["(", "[", "{"].includes(token)) depth++;
        if ([")", "]", "}"].includes(token)) depth--;
        continue;
      }
    }
    if (property && token === ":") value = true;
    property = first && !sigil && name?.startsWith("--");
    first = false;
    if (sigil === "@") selectors = name.toLowerCase() === "scope";
    // A style query may test a whole block of custom property data.
    // Its braces do not open the body of the at-rule.
    if (!selectors) {
      if (token === "(" || token === "[") depth++;
      if (token === ")" || token === "]") depth--;
      if (depth) continue;
    }
    if (selectors && sigil === "#" && ids.has(name)) pending.push(index + 1);
    if (token === "{") positions.push(...pending);
    if (token === "{" || token === "}" || token === ";") {
      first = selectors = true;
      pending.length = 0;
    }
  }
  return insertPrefixes(css, positions, prefix);
}

// Choose the prefix from the original once. An author can use --second-pin
// too, so the copy alone cannot tell us which names were already isolated.
export function secondInstanceFor(source) {
  const ids = new Set(), maps = new Set();
  const anchors = /((?:^|;)\s*--anchor\s*:\s*)--([\w-]+)/g;
  const names = [];
  mapTags(source, tag => mapAttributes(tag, (name, raw) => {
    const { text: value } = attributeText(raw);
    if (name === "name" && value && /^<map(?=[\s>])/i.test(tag)) maps.add(value);
    if (name === "id" && value) ids.add(value);
    if (name === "id" || name === "name") names.push(value);
    if (name === "style") {
      for (const [, , anchor] of value.matchAll(anchors)) names.push(anchor);
    }
  }));
  let prefix = "second-";
  for (let n = 2; names.some(name => name.startsWith(prefix)); n++) prefix = "second" + n + "-";
  const localUrls = (raw, { text, offset } = { text: raw }) => {
    const positions = [];
    for (const { url, start } of cssTokens(text)) {
      if (!url) continue;
      const marker = url.match(/^(?:#|\\(?:[\da-fA-F]{1,6}(?:\r\n|[ \t\n\r\f])?|#))/)?.[0];
      if (!marker || cssText(marker) !== "#") continue;
      let id = cssText(url.slice(marker.length).replace(/\\(?:\r\n|[\r\n\f])/g, ""));
      try { id = decodeURIComponent(id); } catch { /* A literal percent sign can be part of an ID. */ }
      if (id && ids.has(id)) positions.push(start + marker.length);
    }
    return insertPrefixes(raw, positions, prefix, offset);
  };
  return html => mapTags(html, tag => {
    const radio = /^<input\b/i.test(tag) && [...tag.matchAll(attributes)].some(([, , name, , quoted, bare]) =>
      name.toLowerCase() === "type" && (quoted ?? bare).toLowerCase() === "radio");
    const grouped = radio || /^<(?:details|map)(?=[\s>])/i.test(tag);
    return mapAttributes(tag, (name, value) => {
      const decoded = attributeText(value);
      const { text, offset } = decoded;
      let copy = value;
      if (name === "style") {
        copy = localUrls(value, decoded).replace(anchors,
          (declaration, before, anchor) => anchor.startsWith(prefix) ? declaration : before + "--" + prefix + anchor);
      } else if (/^(?:fill|stroke|clip-path|mask|filter|cursor|marker(?:-start|-mid|-end)?)$/.test(name)) {
        copy = localUrls(value, decoded);
      } else if (/^(?:id|for|list|form|headers|commandfor|aria-(?:controls|describedby|details|errormessage|flowto|labelledby|owns|activedescendant)|popovertarget|interestfor|data-drag)$/.test(name)) {
        const positions = [];
        for (const match of text.matchAll(/[^\t\n\f\r ]+/g)) {
          if (ids.has(match[0])) positions.push(match.index);
        }
        copy = insertPrefixes(value, positions, prefix, offset);
      } else if (text.startsWith("#") && (name === "href" || name === "xlink:href" || name === "usemap")) {
        const targets = name === "usemap" ? maps : ids;
        if (targets.has(text.slice(1))) copy = insertPrefixes(value, [1], prefix, offset);
      } else if (grouped && name === "name" && value && !text.startsWith(prefix)) {
        copy = prefix + value;
      }
      return copy;
    });
  }, css => selectorIds(localUrls(css), ids, prefix));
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
  const isolate = secondInstanceFor(c.html);
  const second = isolate(c.html);
  const repeat = second !== c.html
    ? "Paste this fragment after the first example inside the same body. The second copy has its own identifiers."
    : "To show two instances, repeat the contents of the body.";
  const html = [
    ...ui.requirements(c.html, true),
    `<div data-example class="${ui.prefix === "w" ? "tier-product" : ui.ground(c.html)} overflow-x-auto">\n${c.html}\n</div>`,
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
  const [kind, guideMap] = { p: ["Pattern", patternGuidance], b: ["Block", blockGuidance], w: ["Widget", widgetGuidance] }[prefix];
  const guidance = guideMap[c.slug];
  const guide = { ...guidance, behavior: [ui.exampleNote, guidance?.behavior].filter(Boolean).join(" ") };
  if (!guidance || ["task", "adapt", "result", "behavior"].some(k => !guide[k]?.trim())) throw Error("Missing guidance for " + c.slug);
  const file = prefix + "-" + c.slug;
  const sizes = ui.source.sizes ? ["small", "medium", "large"] : [null];
  const units = sizes.map(size => compositionTree(ui.source, { contracts, patterns, size }));
  const embedded = includedPatterns(units[0].embeds);
  const dependencies = units.map((unit, i) => {
    const size = sizes[i];
    const label = size && size[0].toUpperCase() + size.slice(1);
    const resolved = catalog(unit);
    return label ? { html: `<h4 class="font-medium">${label}</h4>` + resolved.html,
      markdown: "#### " + label + "\n\n" + resolved.markdown.replace("### Parts and settings", "##### Parts and settings") } : resolved;
  });
  const preview = prefix === "w"
    ? "Each size has its own tree. Copy the wrapper for the size you need. Keep the heading and its matching ID together."
    : ui.drawn
    ? "The preview renders this catalog tree. Each path identifies a part and its position in the tree."
    : "The preview uses hand-written HTML. The catalog gives agents a separate version of this " + kind.toLowerCase() + ". Its parts and settings can differ from the preview.";
  const note = preview + (prefix === "w"
    ? ` To run this widget, open the A2UI catalog at #/widgets/${c.slug}. Use components from sizes.small, sizes.medium or sizes.large with the widget’s shared data.`
    : ` To run this ${kind.toLowerCase()}, open the A2UI catalog at #/${folder}/${c.slug} and use its components and data.`);
  const source = prefix === "w" ? `../../packages/patterns/widgets/${c.slug}.json`
    : `https://cdn.jsdelivr.net/npm/@nowind-ui/patterns@${ui.version}/${folder}/${c.slug}.json`;
  const runtime = prefix === "w" ? "../../packages/catalogs/dist/nowind.catalog.json"
    : `https://cdn.jsdelivr.net/npm/@nowind-ui/catalogs@${ui.version}/dist/nowind.catalog.json`;
  const related = c.components.map(slug => ui.related(slug));
  const sections = [
    example(c, guide, ui),
    { id: "adapt", title: "Try a change", kind: "interactive",
      html: paragraph(guide.task) + paragraph(guide.adapt) + '<div class="space-y-1 border-s border-neutral-5 ps-4"><h3 class="font-semibold">Expected result</h3>' + paragraph(guide.result) + "</div>",
      markdown: guide.task + "\n\n" + guide.adapt + "\n\n**Expected result**\n\n" + guide.result },
    { id: "built-from", title: "Built from", kind: "interactive",
      html: (related.length ? linkedParagraph(related.map(x => link(x.name, x.url))) : "") + paragraph(note)
        + (units[0].embeds.length ? '<h3 class="font-semibold">Included patterns</h3>' + embedded.html : "")
        + '<h3 class="font-semibold">Catalog dependencies</h3>' + dependencies.map(d => d.html).join(""),
      markdown: (related.length ? related.map(x => `[${x.name}](${x.url})`).join(" · ") + "\n\n" : "") + note + (units[0].embeds.length ? "\n\n### Included patterns\n\n" + embedded.markdown : "") + "\n\n### Catalog dependencies\n\n" + dependencies.map(d => d.markdown).join("\n\n") },
    { id: "usage", title: "Usage", kind: "usage", use: c.use, avoid: c.avoid },
    { id: "classes", title: "Classes", kind: "classes", items: ui.classes(c.html) },
  ];
  return { file, slug: c.slug, name: c.name, group: c.group, version: ui.version, intro: ui.intro,
    status: kind + " · since " + c.since, links: { "Editable source": source, "A2UI catalog": runtime }, sections, prefix, directory: ui.directory };
}
