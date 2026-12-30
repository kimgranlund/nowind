import { esc, render, renderTree } from "../../../packages/components/lib/render.mjs";

// The examples use the same names and props as the picker. IDs are local to a single preview.
export function variants(c) {
  function fromExample(id, key, props = {}) {
    const base = c.examples.find(item => item.id === id).props;
    const values = { ...base, ...props };
    const component = c.a2ui.name;
    return { key, html: c.id === "segmented" ? renderTree([{ id: "action", component, ...values }], { [component]: c }) : render(c, values) };
  }
  if (c.id === "text-trigger") return [{
    title: "What the label tells you",
    note: "A caret marks the choice. Add an icon to identify a tool or a detail to show the current setting.",
    items: [fromExample("place", "Label"), fromExample("icon", "Icon"), fromExample("model", "Detail"), fromExample("disabled", "Disabled")],
  }];
  if (c.id === "link") return [{
    title: "In a sentence or on its own",
    note: "Underline the words in a sentence. An arrow can point to the next page or signal a new tab.",
    items: [fromExample("inline", "Inline"), fromExample("standalone", "Standalone"), fromExample("external", "New tab")],
  }];
  if (c.id === "toolbar") {
    const { items } = c.examples.find(e => e.id === "format").props;
    return [{
      title: "Which tools belong together",
      note: "Bold, Italic and Underline can each stay on. Link and Insert run once. Dividers separate those commands from the toggles.",
      items: [fromExample("format", "Toggles", { items: items.filter(item => item.kind === "toggle") }), fromExample("format", "With commands")],
    }];
  }
  if (c.id === "button-group") return [{
    title: "Two commands or three",
    note: "Undo and Redo have a shared edge. Add a third button and only the two outside ends keep the larger corners.",
    items: [fromExample("history", "History"), fromExample("zoom", "Zoom")],
  }];
  if (c.id === "icon-button") return [
    { id: "sizes", title: "Sizes", note: "The gear stays the same size. The extra space goes around it, so the target can match the height of the next control.",
      items: c.props.size.values.map(size => fromExample("settings", size, { size })) },
    { title: "Shape", note: "Square has rounded corners. Round makes a circle with the same target size.",
      items: c.props.shape.values.map(shape => fromExample("add", shape, { shape })) },
    { title: "Tone", note: "Use a quiet tone for repeated actions in a row. Reserve danger for a destructive action such as Delete.",
      items: c.props.tone.values.map(tone => fromExample("settings", tone, { tone, ...(tone === "danger" && { label: "Delete", icon: "trash" }) })) },
  ];
  if (c.id === "segmented") return [{
    title: "One active choice",
    note: "The highlight moves from Day to Week. Only one button in the group has aria-pressed set to true.",
    items: ["Day", "Week"].map(value => fromExample("range", value, { value })),
  }];
  if (c.id === "action-menu" || c.id === "context-menu") {
    // Display the open panel from the contract. The source retains its trigger and native popover.
    const panel = structuredClone(c.root.children.find(part => part.part === "popover"));
    panel.attrs = {};
    panel.class = panel.class.replace("anchor-bottom ", "");
    const items = c.examples.map(({ id, props }) => {
      const instance = { ...props, id: "sample-" + id };
      return { key: props.label, html: render(c, instance), illustration: render({ ...c, root: panel }, instance) };
    });
    if (c.id === "context-menu") return [{
      title: "Commands for the target",
      note: "The canvas offers clipboard commands. A layer has visibility and lock settings, plus a submenu for stacking order.",
      items,
    }];
    return [{ id: "view", title: "Commands, checks and submenus",
      note: "Rename runs once. Show grid can be on or off. Small rows and Large rows are a pair, so only one can be checked. Export opens a submenu of file formats.",
      items }];
  }

  const split = c.id === "split-button";
  const base = split ? c.examples.find(x => x.id === "save").props : { label: "Save" };
  const sample = (key, changes) => ({ key, html: render(c, { ...base, ...(split ? { id: "sample-" + key } : {}), ...changes }) });
  const tone = { title: "Tone", note: split ? "Both halves share one tone. Use primary for the main action and secondary when another action takes priority."
    : "Primary stays neutral. Accent uses your theme’s accent color. Reserve danger for destructive actions.",
    items: c.props.tone.values.map(t => sample(t, { tone: t, label: t === "danger" ? "Delete" : "Save" })) };
  if (split) return [tone, {
    title: "With and without an icon", note: "The text gets its start padding back when you remove the icon. The arrow keeps the same target.",
    items: [sample("with-icon", { tone: "secondary" }), sample("text-only", { icon: undefined, tone: "secondary" })],
  }];
  return [tone,
    { id: "sizes", title: "Sizes", note: "At a 16 px base, small, medium and large measure 28, 32 and 36 px tall.",
      items: c.props.size.values.map(size => sample(size, { size, icon: "plus", label: "Add" })) },
    { id: "icon-sizes", title: "Icon sizes", note: "The icon changes size inside the same square. Medium is the default.",
      items: c.props.iconSize.values.map(iconSize => sample(iconSize, { iconSize, label: "New ticket", icon: "plus" })) },
    { title: "States you set", note: "Use aria-pressed for a toggle and disabled when the action is unavailable.",
      items: [sample("pressed", { label: "Like", pressed: "true", icon: "thumbs-up" }), sample("disabled", { disabled: true })] },
  ];
}

const href = ({ url, name }) => `<a class="fg-accent-1-11 hover:fg-neutral-12 underline" href="${esc(url)}">${esc(name)}</a>`;
const note = s => s ? `<p class="fg-neutral-11 max-w-text">${s}</p>` : "";
const list = items => `<ul class="flex flex-col gap-2 ps-5 list-disc">${items.map(s => `<li>${s}</li>`).join("")}</ul>`;
const code = s => `<code class="wrap-anywhere">${esc(s)}</code>`;
function htmlBlock(s, ui) {
  switch (s.kind) {
    case "interactive": return s.html;
    case "example":
      return [note(s.note), ...ui.requirements(s.source, s.id === "example"),
        `<div data-example class="${ui.ground(s.html)} ${s.html.includes('role="tooltip"') ? "pb-10" : "overflow-x-auto"}">\n${s.html}\n</div>`,
        ui.code(s.filename, "HTML", s.source)].join("\n");
    case "variants": return '<p class="fg-neutral-11">These samples show the available options. Try them in the <a class="fg-accent-1-11 hover:fg-neutral-12" href="#example">live example</a>.</p>' + s.groups.map(g => `<div class="space-y-3">
        <div class="space-y-1"><h3${g.id ? ` id="${g.id}"` : ""} class="text-lg font-semibold">${g.title}</h3>${note(g.note)}</div>
        <ul role="list" class="tier-product flex flex-wrap gap-3 items-start p-4 bg-neutral-1 border border-neutral-3 rounded-sm">
          ${g.items.map(i => `<li${i.key === "accent" ? ' id="accent"' : ""} class="flex flex-col gap-2 items-start max-w-full">
            <span class="font-mono text-sm fg-neutral-11">${esc(i.key)}</span><div inert class="max-w-full">${i.illustration ?? i.html}</div></li>`).join("\n")}
        </ul></div>`).join("\n");
    case "usage": return `<div class="grid grid-cols-1 md:grid-cols-2 gap-5">
      <div class="space-y-2"><h3 class="font-semibold fg-success-11">Use</h3>${list(s.use)}</div>
      <div class="space-y-2"><h3 class="font-semibold fg-danger-11">Avoid</h3>${list(s.avoid)}</div></div>`;
    case "rows": return note(s.note) + `<dl>${s.rows.map(([key, type, value]) => `<div class="grid grid-cols-1 md:grid-cols-12 gap-x-4 gap-y-1 py-3 border-b border-neutral-5">
      <dt class="min-w-0 md:col-span-5">${code(key)}${type ? `<span class="block text-sm fg-neutral-11 wrap-anywhere">${esc(type)}</span>` : ""}</dt>
      <dd class="min-w-0 md:col-span-7 wrap-anywhere">${esc(value)}</dd></div>`).join("\n")}</dl>`;
    case "family": return `<ul role="list" class="space-y-4 max-w-text">${s.items.map(item =>
      `<li class="space-y-1">${href(item)}<p>${esc(item.text)}</p></li>`).join("")}</ul>`;
    case "mistakes": return s.items.map(d => `<div data-dont class="space-y-2">
      ${d.html ? `<div inert class="tier-product p-4 rounded-sm border border-dashed border-danger-6 bg-neutral-2">${d.html}</div>` : ""}
      <h3 class="font-semibold">${esc(d.label)}</h3><p class="max-w-text">${esc(d.why)}${d.link ? ` Use ${href(d.link)} instead.` : ""}</p></div>`).join("\n");
    case "classes": return `<p>Select a class to see its CSS declaration.</p><div class="flex flex-wrap gap-2">${s.items.map(i =>
      `<a href="${i.url}" class="inline-flex items-center max-w-full min-h-6 px-2.5 rounded-full border border-neutral-6 hover:border-accent-1-7 no-underline font-mono text-sm wrap-anywhere">${esc(i.name)}</a>`).join("")}</div>`;
    default: throw Error("Unknown section " + s.kind);
  }
}

export function article(r, ui) {
  const anchors = { Markdown: r.file + ".md", ...r.links };
  const actions = Object.entries(anchors).map(([name,url]) => href({name,url})).join("\n");
  const meta = `<div class="flex flex-wrap gap-x-5 gap-y-2 py-2"><span class="fg-neutral-11">${esc(r.status)}</span><span class="flex flex-wrap gap-x-4 gap-y-1">${actions}</span></div>`;
  return [ui.heading(r.group, r.name, r.intro, [], r.directory ?? ["components-index.html", "Components"], meta),
    ...r.sections.map(s => ui.section(s.id, esc(s.title), htmlBlock(s, ui)))].join("\n");
}

// Only authored rich text passes through prose(). Preserve literal markup in fenced examples.
const prose = s => (s || "").replace(/<code[^>]*>|<\/code>/g, "`").replace(/<a [^>]*href="([^"]+)"[^>]*>(.*?)<\/a>/g, "[$2]($1)")
  .replace(/<[^>]+>/g, "").replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&quot;", '"').replaceAll("&#x27;", "'").replaceAll("&amp;", "&");
const mdLink = item => "[" + item.name + "](" + item.url + ")";
const fence = src => "```html\n" + src.trim() + "\n```";
function mdBlock(s) {
  switch (s.kind) {
    case "interactive": return s.markdown;
    case "example": return [prose(s.note), fence(s.setup), fence(s.source.replaceAll('from "../../packages/a2ui/src/a2ui.js"', 'from "https://cdn.jsdelivr.net/npm/@nowind-ui/a2ui@__VERSION__/dist/js/a2ui.bundle.js"'))].filter(Boolean).join("\n\n");
    case "variants": return s.groups.map(g => [g.id && `<a id="${g.id}"></a>`, "### " + g.title, g.note,
      ...g.items.map(i => (i.key === "accent" ? '<a id="accent"></a>\n' : "") + "`" + i.key + "`\n\n" + fence(i.html))].filter(Boolean).join("\n\n")).join("\n\n");
    case "usage": return ["Use", ...s.use.map(x => "- " + prose(x)), "\nAvoid", ...s.avoid.map(x => "- " + prose(x))].join("\n");
    case "rows": return [s.note, s.rows.map(([key, type, value]) => "- `" + key + "` " + [type && "`" + type + "`",value].filter(Boolean).join(" — ")).join("\n")].filter(Boolean).join("\n\n");
    case "family": return s.items.map(i => "- " + mdLink(i) + " " + i.text).join("\n");
    case "mistakes": return s.items.map(d => "**" + d.label + "**\n\n" + d.why + (d.link ? " Use " + mdLink(d.link) + " instead." : "") + (d.html ? "\n\n" + fence(d.html) : "")).join("\n\n");
    case "classes": return s.items.map(i => "- " + mdLink(i) + (i.declaration ? " `" + i.declaration + "`" : "")).join("\n");
    default: throw Error("Unknown section " + s.kind);
  }
}

export function markdown(r) {
  return ["# " + r.name, prose(r.intro), "Nowind " + r.version + " · " + r.status + " · " + r.group,
    ...Object.entries(r.links).map(([name,url]) => mdLink({name,url})),
    ...r.sections.map(s => `<a id="${s.id}"></a>\n## ${s.title}\n\n${mdBlock(s)}`)].join("\n\n").replaceAll("__VERSION__", r.version) + "\n";
}
