import test from "node:test";
import { runInNewContext } from "node:vm";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { esc } from "../../../packages/components/lib/render.mjs";
import { agentToolbar, modelPicker } from "./examples-conversation.mjs";
import { PATTERNS } from "./pattern_docs.mjs";
import { COMPONENTS, drawnWith } from "./component_docs.mjs";
import { component_record, example_sources } from "./templates.mjs";

const fields = COMPONENTS.filter(c => c.field);
const catalog = JSON.parse(readFileSync("packages/catalogs/dist/a2ui.catalog.json", "utf8")).components;
const pages = new Map(fields.map(entry => [entry.slug, component_record(entry)]));
const sections = entry => Object.fromEntries(pages.get(entry.slug).sections.map(s => [s.id, s]));

test("component families offer a measured example for every case", () => {
  const expected = COMPONENTS.filter(c => c.group !== "Actions" && c.slug !== "action-menu");
  assert.deepEqual(fields.map(c => c.slug), expected.map(c => c.slug));
  for (const entry of fields) {
    const { example, variants, geometry, tokens } = sections(entry);
    const cases = entry.field.cases;
    assert.ok(cases.length >= 3, entry.slug);
    const source = example.markdown + "\n" + variants.markdown;
    const utilities = [...source.matchAll(/### Utility\n\n```html\n(.*?)\n```/gs)].map(m => m[1]);
    assert.equal(utilities.length, cases.length, entry.slug);
    assert.equal(new Set(cases.map(c => c.title)).size, cases.length, entry.slug);
    assert.ok(example.html.includes("data-case-note"), entry.slug);
    assert.ok(geometry.html.includes("data-field-geometry"), entry.slug);
    assert.ok(tokens.rows.length >= 3, entry.slug);
    for (const [i, item] of cases.entries()) {
      assert.ok(variants.html.includes('data-try="' + i + '"'), entry.slug);
      assert.ok(item.note && source.includes(item.note), entry.slug);
      assert.ok(item.measure ?? entry.field.measure, entry.slug);
      const markup = item.html ?? drawnWith(pages.get(entry.slug).contractId, item.props);
      assert.ok(utilities[i].replaceAll("https://nowind.nonoun.io/site/shared/media/", "/site/shared/media/").includes(markup), entry.slug);
      if (!i) assert.ok(example.html.includes(markup), entry.slug);
    }
    const initialCode = example.html.match(/<pre id="code"[^>]*><code>(.*?)<\/code><\/pre>/s);
    assert.equal(initialCode?.[1], esc(utilities[0]), entry.slug + " starting code");
    const file = readFileSync("apps/docs/docs/c-" + entry.slug + ".md", "utf8");
    for (const code of utilities) assert.ok(file.includes(code), entry.slug);
  }
});

test("Composer and Agent sessions focus the selected model and let Tab leave", () => {
  const helper = String(modelPicker);
  assert.ok(pages.get("composer").script.includes(helper));
  assert.ok(sections({ slug: "composer" }).variants.markdown.includes(helper));
  for (const slug of ["agent-session", "floating-agent-session"]) {
    assert.ok(PATTERNS.find(p => p.slug === slug).html.includes(helper), slug);
  }

  let focused;
  let open = true;
  const node = () => ({
    addEventListener(name, fn) { this[name] = fn; },
    focus() { focused = this; },
  });
  const label = { textContent: "Fast" };
  const trigger = { ...node(), querySelector: () => label };
  const options = ["Balanced", "Fast"].map((value, index) => ({
    ...node(), dataset: { value }, selected: String(index === 1), hiddenCheck: index !== 1,
    setAttribute(name, state) { assert.equal(name, "aria-selected"); this.selected = state; },
    querySelector() {
      return { classList: { toggle: (cls, hidden) => { assert.equal(cls, "invisible"); this.hiddenCheck = hidden; } } };
    },
  }));
  const menu = {
    ...node(), matches: () => open, hidePopover() { open = false; },
    querySelector: selector => selector === "[aria-selected=true]" && options.find(o => o.selected === "true"),
  };
  options[0].closest = () => menu;
  modelPicker({ querySelector: () => trigger, querySelectorAll: () => options });
  menu.toggle();
  assert.equal(focused, options[1]);
  options[1].keydown({ key: "ArrowDown", preventDefault() {}, stopPropagation() {} });
  assert.equal(focused, options[0]);

  options[0].click();
  assert.equal(open, false);
  assert.equal(focused, trigger);
  assert.equal(label.textContent, "Balanced");
  assert.deepEqual(options.map(o => [o.selected, o.hiddenCheck]), [["true", false], ["false", true]]);

  // Escape cancels without changing the choice or dismissing the outer chat.
  open = true;
  menu.toggle();
  assert.equal(focused, options[0]);
  options[1].focus();
  let prevented = false, stopped = false;
  menu.keydown({ key: "Escape", preventDefault() { prevented = true; }, stopPropagation() { stopped = true; } });
  assert.ok(prevented && stopped);
  assert.equal(open, false);
  assert.equal(focused, trigger);
  assert.equal(label.textContent, "Balanced");

  // Only forward Tab from the open trigger enters the list. Neither exit
  // cancels native focus traversal.
  for (const shiftKey of [false, true]) {
    open = true;
    trigger.focus();
    prevented = false;
    trigger.keydown({ key: "Tab", shiftKey, preventDefault() { prevented = true; } });
    assert.equal(prevented, !shiftKey);
    assert.equal(open, !shiftKey);
    assert.equal(focused, shiftKey ? trigger : options[0]);
    open = true;
    menu.toggle();
    menu.keydown({ key: "Tab", shiftKey });
    assert.equal(open, false);
    assert.equal(focused, trigger);
    menu.toggle();
    assert.equal(focused, trigger);
  }
});

test("Agent toolbars share local keyboard behavior in live and copied examples", () => {
  const helper = String(agentToolbar);
  for (const slug of ["composer", "response-actions"]) {
    const page = pages.get(slug);
    assert.ok(page.script.includes(helper), slug);
    assert.equal(page.catalog.controls, false);
    const { example, variants, running } = sections({ slug });
    const source = example.markdown + "\n" + variants.markdown;
    const copies = [...source.matchAll(/### Utility\n\n```html\n(.*?)\n```/gs)].map(m => m[1]);
    if (slug === "composer") {
      assert.match(source, /role="group" aria-label="Message context"/);
      copies.push(running.source);
    }
    for (const copy of copies) assert.ok(copy.includes(helper), slug);
  }
  for (const slug of ["agent-session", "floating-agent-session"]) {
    const { html } = PATTERNS.find(p => p.slug === slug);
    assert.ok(html.includes(helper), slug);
    if (slug === "floating-agent-session") {
      assert.match(html, /role="toolbar" aria-label="Chat actions"/);
      assert.match(html.split('role="toolbar"')[0], / data-drag-key /);
    }
  }

  const events = {};
  const tools = [{}, { disabled: true }, { hidden: true }, {}];
  const bar = { querySelectorAll: () => tools, addEventListener: (key, fn) => { events[key] = fn; } };
  for (const tool of tools) tool.parentElement = bar;
  tools[3].parentElement = { hidden: false };
  for (const target of tools) target.focus = () => events.focusin({ target });
  runInNewContext(`(${helper})(bar)`, {
    bar, getComputedStyle: () => ({ direction: "ltr" }),
    MutationObserver: class { constructor(fn) { events.change = fn; } observe() {} },
  });
  const stops = () => tools.map(button => button.tabIndex);
  assert.deepEqual(stops(), [0, -1, -1, -1]);
  events.keydown({ target: tools[0], key: "ArrowRight", preventDefault() {}, stopPropagation() {} });
  assert.deepEqual(stops(), [-1, -1, -1, 0]);
  tools[3].parentElement.hidden = true;
  events.change();
  assert.deepEqual(stops(), [0, -1, -1, -1]);
});

test("copied A2UI entries use required catalog properties and omit HTML slots", () => {
  for (const entry of fields) {
    const { example, variants } = sections(entry);
    const md = example.markdown + "\n" + variants.markdown;
    if (entry.slug === "text-field") assert.match(md, /### A2UI/);
    for (const [, json] of md.matchAll(/### A2UI\n\n```json\n(.*?)\n```/gs)) {
      const payload = JSON.parse(json);
      const schema = catalog[payload.component];
      assert.ok(schema, entry.slug);
      for (const name of schema.required) assert.ok(Object.hasOwn(payload, name), entry.slug + "." + name);
      for (const name of Object.keys(payload)) {
        assert.ok(Object.hasOwn(schema.properties, name), entry.slug + "." + name);
        // Slots require component IDs. Text properties can legitimately contain HTML, as in Code block.
        assert.notEqual(schema.properties[name].items?.$ref, "#/$defs/ComponentId", entry.slug + "." + name);
      }
    }
  }
});

test("Split rejects HTML in either pane even without an explicit A2UI opt-out", () => {
  const entry = fields.find(c => c.slug === "split");
  const first = entry.field.cases[0];
  for (const [slot, html] of [["start", "<article>Notes</article>"], ["end", '<img alt="" src="preview.png">']]) {
    const item = { ...first, a2ui: true, props: { id: first.props.id, label: first.props.label, [slot]: [html] } };
    const page = component_record({ ...entry, field: { ...entry.field, cases: [item] } });
    assert.doesNotMatch(page.sections.find(s => s.id === "example").markdown, /^### A2UI$/m, slot);
  }
});

test("Setup and preview use the controls helper only where required", () => {
  const requiresHelper = new Set(["password-field", "range-slider", "menubar", "split"]);
  for (const entry of fields) {
    const { slug } = entry;
    const page = pages.get(slug);
    const setup = sections(entry).example.markdown.split("```html\n")[1].split("```")[0];
    const required = requiresHelper.has(slug);
    assert.equal(page.catalog.controls, required, slug);
    assert.equal(setup.includes("/dist/js/a2ui.bundle.js"), required, slug);
    for (const [script, expected] of [[page.script, required || slug === "avatar"], [setup, required]]) {
      assert.equal(script.includes("import { controls }"), expected, slug);
      assert.equal(script.includes("controls(document)"), expected, slug);
    }
  }
});

test("Avatar adds the controls helper only to the picture", () => {
  const page = pages.get("avatar");
  assert.equal(page.catalog.scripted, true);
  assert.equal(page.catalog.controls, false);
  const variants = page.sections.find(section => section.id === "variants").markdown;
  const [picture, group] = [...variants.matchAll(/### Utility\n\n```html\n(.*?)\n```/gs)].map(m => m[1]);
  assert.match(picture, /<img [^>]*data-fallback/);
  assert.ok(picture.includes("@nowind-ui/a2ui@" + page.version + "/dist/js/a2ui.bundle.js"));
  assert.match(picture, /controls\(document\)/);
  assert.doesNotMatch(group, /<script/);
});

test("picker lint locations identify the module responsible for each case", () => {
  const sources = example_sources();
  for (const entry of fields) {
    const { source, cases } = entry.field;
    assert.match(source, /^apps\/docs\/build\/examples-[a-z]+\.mjs$/);
    assert.ok(existsSync(source), source);
    for (const item of cases) {
      assert.ok(sources.some(([where, html]) => where.startsWith(source + " " + entry.slug + " ") && html === item.markup), item.title);
    }
  }
});

test("the static Media card hides the decorative icon", () => {
  const media = fields.find(c => c.slug === "media-card");
  assert.match(media.html, /<i [^>]*aria-hidden="true"[^>]*>/);
});

test("the shared form page separates checkbox, switch and radio examples", () => {
  const { example, variants } = sections(fields.find(c => c.slug === "form-controls"));
  assert.match(example.markdown, /type="checkbox"/);
  assert.doesNotMatch(example.markdown, /role="switch"/);
  assert.match(variants.markdown, /type="checkbox" role="switch"/);
  assert.match(variants.markdown, /type="radio" name="doc-period"/);
});

test("Agent examples work without a controls import and keep local actions out of A2UI", () => {
  const agents = fields.filter(e => e.group === "Agent");
  assert.equal(agents.length, 10);
  for (const entry of agents) {
    const page = pages.get(entry.slug);
    assert.doesNotMatch(page.script, /^import .*a2ui/m, entry.slug);
    const { example, variants } = sections(entry);
    const snippets = (example.markdown + "\n" + variants.markdown).split(/^### Utility$/m).slice(1);
    for (const [i, item] of entry.field.cases.entries()) {
      if (item.a2ui === false) assert.doesNotMatch(snippets[i], /^### A2UI$/m, item.title);
    }
  }
});

test("media snippets point to published files in every copy format", () => {
  for (const slug of ["audio-player", "image", "video"]) {
    const { example, variants } = sections(fields.find(entry => entry.slug === slug));
    const source = example.markdown + "\n" + variants.markdown;
    assert.match(source, /https:\/\/nowind\.nonoun\.io\/site\/shared\/media\//);
    assert.doesNotMatch(source, /"\/site\/shared\/media\//);
  }
});

test("keyboard guidance covers static content as well as native and added controls", () => {
  for (const slug of ["alert", "badge", "tag", "banner", "callout", "empty-state", "loading", "card", "divider", "icon", "list", "audio-player", "image", "video"]) {
    const keyboard = pages.get(slug).sections.find(s => s.id === "keyboard");
    assert.ok(keyboard.rows.some(([name, , text]) => name === "keyboard" && text.trim()), slug);
  }
});
