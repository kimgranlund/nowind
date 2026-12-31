// Source for the two component reference formats. Never read the finished Docs or the downstream agent index here.
import { fieldReference } from "./field-reference.mjs";

const show = value => typeof value === "string" ? value : JSON.stringify(value);
const entries = obj => Object.entries(obj ?? {});

function properties(props, prefix = "") {
  return entries(props).flatMap(([key, prop]) => {
    const type = prop.values?.join(" · ") || prop.type;
    const fallback = prop.required ? "Required" : prop.default === undefined ? "Optional" : "Default " + JSON.stringify(prop.default);
    return [[prefix + key, [type, fallback].join(" · "), prop.description || ""], ...properties(prop.fields, prefix + key + "[].")];
  });
}

function anatomy(node, prefix = "") {
  const key = prefix + (node.part || node.element || "item");
  const detail = [node.each && "One per " + node.each + " item", node.when && "When " + node.when,
    node.attrs?.role && "Role " + node.attrs.role, node.attrs?.["aria-label"] && "Named by " + node.attrs["aria-label"],
    node.attrs?.popovertarget && "Opens " + node.attrs.popovertarget, node.text].filter(Boolean);
  return [[key, node.element ? "<" + node.element + ">" : "", detail.join(" · ")],
    ...(node.children || []).flatMap(child => anatomy(child, key + (node.each ? "[]." : ".")))];
}

function themeInputs(id, registry, custom) {
  const actions = {
    link: {
      "--accent-1-11": "Colors the standard link.", "--neutral-11": "Colors a quiet link.", "--neutral-12": "Colors either link on hover.",
    },
    "text-trigger": {
      "--neutral-11": "Colors the label and caret.", "--neutral-12": "Colors the enabled trigger on hover.",
      "--neutral-1": "Fills the example’s panel.", "--radius-units": "Shapes the focus corners and the popover.",
    },
    toolbar: {
      "--neutral-a2": "Fills the toolbar.", "--neutral-11": "Colors an idle icon.", "--neutral-12": "Fills a pressed toggle.",
      "--neutral-1": "Colors a pressed toggle’s icon.", "--radius-units": "Shapes the row and its inner buttons.",
    },
    "context-menu": {
      "--neutral-6": "Draws the target’s dashed outline.", "--neutral-1": "Fills the menu.",
      "--neutral-11": "Colors keyboard shortcuts.", "--danger-11": "Colors Delete.", "--radius-units": "Shapes the target and menu.",
    },
  };
  const descriptions = custom ?? actions[id] ?? {
    "--fluid": "Set to 0 to keep the scale fixed as the window grows.",
    "--radius-units": ({
      "split-button": "Shapes the outer corners. The two inner corners use a smaller radius.",
      "button-group": "Shapes the outside corners where the group begins and ends.",
      "segmented": "Shapes the frame. The selected segment follows its inner edge.",
      "action-menu": "Shapes the trigger and the rows inside the menu.",
      "icon-button": "Shapes the square button. Round buttons keep their circular outline.",
    })[id] ?? "Sets the medium button’s corner radius in spacing units.",
    "--corner-shape": "Changes the curve of each corner.",
    ...(id !== "segmented" && { "--border-width": "Sets the width of the border." }),
    ...(id !== "icon-button" && { "--font-control": "Sets the label typeface." }),
    "--neutral-12": ({
      "button-group": "Colors the labels and icons.",
      "segmented": "Fills the selected segment.",
      "action-menu": "Colors the trigger icon and ordinary commands.",
    })[id] ?? "Fills the primary action.",
    "--neutral-a2": ({
      "button-group": "Fills each button. The gap shows the surface behind the group.",
      "segmented": "Fills the frame behind the segments.",
      "action-menu": "Fills the menu trigger.",
    })[id] ?? "Fills the secondary action.",
    ...(id === "button" && { "--accent-1-9": "Fills the accent action.", "--danger-9": "Fills the danger action." }),
    ...(id === "icon-button" && { "--accent-1-3": "Fills the soft button.", "--danger-9": "Fills the danger button." }),
    ...(id === "segmented" && { "--neutral-1": "Colors the selected label.", "--neutral-11": "Colors the other labels." }),
    ...(id === "action-menu" && { "--neutral-1": "Fills both menu panels.", "--danger-11": "Colors the Delete command." }),
  };
  return entries(descriptions).map(([key, note]) => {
    const token = registry.get(key);
    if (token?.kind !== "input") throw Error("Unknown theme input " + key);
    return [key, Array.isArray(token.value) ? token.value.join(", ") : String(token.value), note];
  });
}

const related = {
  "button": [["split-button", "the main action has a few variations"], ["icon-button", "a familiar symbol can stand alone"], ["button-group", "related actions should all stay visible"]],
  "split-button": [["button", "there’s only one action"]],
  "button-group": [["action-menu", "secondary commands can stay in a menu"]],
  "icon-button": [["button-group", "several actions need to stay visible"], ["action-menu", "one icon opens a list of commands"]],
  "segmented": [["button-group", "each button runs a separate command, such as Undo or Redo"]],
  "action-menu": [["split-button", "there’s a default command with a few variations"], ["button-group", "people need to see several commands at once"]],
};

export function componentRecord(entry, { contract: c, alternatives, donts }, env) {
  const { slug, name, group } = entry;
  const file = "c-" + slug;
  const meta = env.metadata[file + ".html"] ?? {};
  const intro = meta.intro ?? meta.description ?? entry.summary;
  const since = c?.since ?? entry.since;
  const status = !since || since === "unreleased" ? "Unreleased" : (since === env.version ? "New · " : "") + "Experimental · since " + since;
  const links = c ? {
    Contract: "https://cdn.jsdelivr.net/npm/@nowind-ui/components@" + env.version + "/components/" + c.id + ".json",
    Source: "https://github.com/kimgranlund/nowind/blob/main/packages/components/components/" + c.id + ".json",
  } : {};
  const field = fieldReference(c, entry, env);
  const pick = field || (c && env.picker(c, env.version));
  const examples = entry.examples ?? [];
  const reserved = new Set(examples.map(x => x.id));
  const sections = [];
  function add(id, title, data) {
    if (sections.some(s => s.id === id)) throw Error("Duplicate Docs section " + file + "#" + id);
    sections.push({ id, title, ...data });
  }
  function table(id, title, rows, note = "") {
    if (rows.length) add(reserved.has(id) ? "api-" + id : id, title, { kind: "rows", rows, note });
  }
  function example(id, title, html, note) {
    const script = id !== "example" && pick?.behavior ? "\n" + pick.behavior : "";
    if (field?.extraScript && id === "invalid") html += field.extraScript;
    const source = html + script;
    add(id, title, { kind: "example", html, source, note, setup: env.setup(source), filename: slug + (id === "example" ? "" : "-" + id) + ".html" });
  }
  if (pick) {
    add("example", "Example", { kind: "interactive", html: pick.html, markdown: pick.markdown });
    add("variants", "Variants", field?.variants ?? { kind: "variants", groups: env.variants(c) });
    add("geometry", "Geometry", { kind: "interactive", ...(field?.geometry ?? env.geometry(c)) });
    // Keep utility-only compositions distinct from the contract's supported choices.
    for (const item of examples) {
      if (!field && !["showcase", "toolbar", "icons", "parts", "disabled", "layer"].includes(item.id)) continue;
      example(item.id, item.label, item.html, item.summary);
    }
  } else {
    example("example", "Example", entry.html, entry.exampleNote ?? meta.exampleNote);
    for (const x of examples) example(x.id, x.label, x.html, x.summary);
  }
  add("usage", "Usage", { kind: "usage", use: entry.use, avoid: entry.avoid });
  if (c) {
    const note = slug === "form-controls" ? "Applies to Checkbox and Switch. Radio is a separate control. The Radio example uses native inputs with one shared name." : "";
    table("props", "Props", properties(c.props), note);
    table("parts", "Parts", anatomy(c.root), note);
    table("states", "States and events", [
      ...entries(c.states).map(([key, state]) => [key, "State", state.trigger || show(state)]),
      ...entries(c.events).map(([key, event]) => [key, "Event", show(event)]),
    ], slug === "context-menu" ? "Listen for change on the menu and read aria-checked on the event target."
      : slug === "action-menu"
      ? "Listen for change on the menu. Read aria-checked on the event target. For a radio item, the other choices in its group have already been updated."
      : note);
    table("keyboard", "Keyboard and accessibility", entries(c.a11y).map(([key, value]) => [key, "", show(value)]), note);
  }
  const family = [...alternatives];
  for (const [use, when] of related[slug] ?? []) if (!family.some(a => a.use === use)) family.push({ use, when });
  if (["button", "split-button"].includes(slug)) {
    const choices = {
      "button-group": "people need to see all the actions at once",
      "action-menu": "there’s no default and the actions can stay in a menu",
      "split-button": "one command leads and the others are variations on it",
      "segmented": "one choice stays selected until you pick another",
    };
    for (const [i, option] of family.entries()) {
      if (choices[option.use]) family[i] = { use: option.use, when: choices[option.use] };
    }
  }
  if (family.length) add("instead", pick ? "Related controls" : "Alternatives", {
    kind: "family", items: family.map(a => ({ ...env.related(a.use), text: "When " + a.when + "." + (a.why ? " " + a.why : "") })),
  });
  const mistakes = donts.map(d => ({ ...d, link: d.instead && env.related(d.instead) }));
  if (slug === "split-button") mistakes.push(
    { label: "A menu with no clear first choice", why: "If Save and Export both need to stay visible, show them side by side.", link: env.related("button-group") },
    { label: "Two buttons called Save", why: "Keep Save on the main button. Give the arrow its own name, such as “More save options”, with menuLabel." }
  );
  if (slug === "button-group") mistakes.push(
    { label: "A selection that looks like a command", why: "Undo runs once. Week stays selected until the reader changes the range.", link: env.related("segmented") },
    { label: "Four rounded corners on every button", why: "Keep the larger corners at the ends of the group. Use the smaller corners on both sides of each gap." }
  );
  if (slug === "icon-button") mistakes.push(
    { label: "Three buttons named Delete", why: "In a list, include the item in the accessible name. For example, use “Delete Q3 report”." }
  );
  if (slug === "segmented") mistakes.push(
    { label: "Two ranges selected at once", why: "When Week becomes true, set Day and Month to false. Keep Week selected if the reader presses it again." },
    { label: "A separate panel for each choice", why: "A calendar changes its range in place. If each choice opens a different panel, give each panel a tab.", link: env.related("tabs") }
  );
  if (slug === "toolbar") mistakes.push(
    { label: "A Tab stop for every tool", why: "Use one Tab stop for the toolbar and let the arrow keys move between tools. For a few commands with separate stops, use a Button group.", link: env.related("button-group") },
    { label: "A pressed state on Insert", why: "Insert acts once. Reserve aria-pressed for a setting such as Bold that stays on until you turn it off." }
  );
  if (slug === "context-menu") mistakes.push(
    { label: "Commands only available on right-click", why: "Keep a visible button beside the target so people using touch can open the same menu.", link: env.related("action-menu") },
    { label: "Two targets that open the same menu by mistake", why: "Give each menu a unique ID. Match its target and button to that ID so Escape returns to the right place." }
  );
  if (slug === "action-menu") mistakes.push(
    { label: "A row of identical More buttons", why: "Include the item in the trigger’s name. “Actions for Q3 report” tells a reader which report they’re about to rename." },
    { label: "Hiding the main command", why: "Keep Save visible and put variations such as Save as copy in the menu beside it.", link: env.related("split-button") }
  );
  if (mistakes.length) add("donts", "Common mistakes", { kind: "mistakes", items: mistakes });
  if (pick) table("tokens", "Theme tokens", themeInputs(slug, env.tokens, field?.tokens), "Reference values in light mode at 16 px with fluid sizing off. Your theme may override them.");
  const samples = field ? [...field.samples] : pick ? [...pick.samples, ...sections.find(s => s.kind === "variants").groups.flatMap(g => g.items.map(i => i.html))]
    : [entry.html, ...examples.map(x => x.html)];
  if (pick) samples.push(...sections.filter(x => x.kind === "example").map(x => x.html));
  const markup = samples.join("\n");
  const controls = Boolean(pick?.behavior || field?.controls);
  const classes = env.classes(markup);
  if (classes.length) add("classes", "Classes", { kind: "classes", items: classes });
  return { slug, file, name, group, intro, version: env.version, status: c ? status : "Example", links,
    catalog: { ...env.catalog(entry, controls ? markup + env.controls : markup, classes), controls },
    contractId: c?.id ?? null, sections, script: pick?.script };
}
