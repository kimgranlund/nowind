import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { esc } from "../../../packages/components/lib/render.mjs";
import { COMPONENTS, drawnWith } from "./component_docs.mjs";
import { component_record } from "./templates.mjs";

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
      for (const name of Object.keys(payload)) assert.ok(Object.hasOwn(schema.properties, name), entry.slug + "." + name);
      assert.doesNotMatch(json, /<(button|div|input|span|a)\b/);
    }
  }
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
