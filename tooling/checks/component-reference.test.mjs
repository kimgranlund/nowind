import test from "node:test";
import "../../apps/docs/build/component-actions.test.mjs";
import "../../apps/docs/build/field-reference.test.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { COMPONENTS } from "../../apps/docs/build/component_docs.mjs";
import { component_record } from "../../apps/docs/build/templates.mjs";
import { markdown } from "../../apps/docs/build/component-reference.mjs";

// The outer popover closes by native default action. Exercise it in the
// GitHub runner's Chrome and whenever a local Chrome binary is supplied.
if (process.env.GITHUB_JOB === "gates" || process.env.NOWIND_CHROME) {
  await import("./model-picker.test.mjs");
  await import("./linked-spacing.test.mjs");
}

const record = slug => component_record(COMPONENTS.find(c => c.slug === slug));
const read = name => readFileSync("apps/docs/docs/" + name, "utf8");

test("component pages and Markdown follow the same ordered sections", () => {
  const catalog = JSON.parse(readFileSync("packages/catalogs/dist/components.manifest.json", "utf8"));
  for (const c of COMPONENTS) {
    const r = component_record(c);
    const html = read(r.file + ".html");
    const md = read(r.file + ".md");
    const ids = r.sections.map(s => s.id);
    assert.equal(new Set(ids).size, ids.length, r.file);
    assert.deepEqual([...html.matchAll(/<section id="([^"]+)" class="col-span-12 grid /g)].map(m => m[1]), ids, r.file);
    assert.deepEqual([...md.matchAll(/^<a id="([^"]+)"><\/a>\n## /gm)].map(m => m[1]), ids, r.file);
    assert.ok(html.includes('rel="alternate" type="text/markdown" href="' + r.file + '.md"'), r.file);
    assert.equal(md, markdown(r), r.file);
    const item = catalog.components.find(item => item.slug === c.slug);
    const classes = r.sections.find(s => s.kind === "classes")?.items.map(x => x.name) ?? [];
    assert.deepEqual(item.classes, classes, r.file);
    for (const id of item.examples) assert.ok(html.includes(' id="' + id + '"'), r.file + "#" + id);
  }
});

test("component records respect shared and example-only pages and preserve authored anchors", () => {
  const forms = record("form-controls");
  assert.equal(forms.contractId, "checkbox");
  assert.match(forms.sections.find(s => s.id === "props").note, /Radio/);
  for (const slug of ["rich-text", "sortable-table"]) {
    const page = record(slug);
    assert.equal(page.contractId, null);
    assert.ok(!page.sections.some(s => s.id === "props"));
  }
  for (const [slug, id] of [["text-trigger", "parts"], ["text-field", "states"], ["tool-call", "states"]]) {
    const { sections } = record(slug);
    assert.equal(sections.find(s => s.id === id).kind, "example");
    assert.equal(sections.find(s => s.id === "api-" + id).kind, "rows");
  }
});

test("the button pair shares live sections and retains distinct semantics", () => {
  const one = record("button");
  const two = record("split-button");
  assert.deepEqual(two.sections.map(s => s.id), one.sections.map(s => s.id).filter(id => id !== "showcase"));
  for (const page of [one, two]) {
    const source = markdown(page);
    assert.match(source, /nowind\.fonts\.css/);
    assert.match(source, /type="button"/);
    assert.doesNotMatch(source, /type="submit"/);
    assert.match(source, /`<button>`/);
    assert.ok(page.sections.find(s => s.id === "geometry").html.includes('id="schematic"'));
  }
  const split = markdown(two);
  assert.match(split, /`options\[\]\.label`/);
  assert.match(split, /popovertarget="doc-save-menu"/);
  assert.match(split, /controls\(document\)/);
  const showcase = one.sections.find(s => s.id === "showcase");
  assert.ok(showcase);
  assert.doesNotMatch(markdown({ ...one, sections: one.sections.filter(s => s !== showcase) }), /popovertarget=/);
  assert.match(showcase.source, /value="fit" aria-pressed="true"/);
  assert.match(showcase.source, /value="fill" aria-pressed="false"/);
  assert.match(showcase.source, /ph-paper-plane-tilt size-8 p-2 /);
  assert.match(showcase.source, /popovertarget="doc-file-details"/);
  assert.equal(showcase.source.split('id="doc-file-details"').length, 2);
  assert.ok(markdown(one).includes("doc-file-details"));
  assert.match(showcase.source, /document\.currentScript\.previousElementSibling/);
  assert.doesNotMatch(showcase.source, /document\.querySelectorAll/);
  assert.match(showcase.source, /setAttribute\("popovertarget", details\.id\)/);
});

test("action examples keep their anchors, setup and code when the live picker is unavailable", () => {
  const sections = record("split-button").sections.map(s => s.id);
  for (const slug of ["button-group", "icon-button", "segmented", "action-menu"]) {
    const page = record(slug);
    const ids = page.sections.map(s => s.id);
    assert.deepEqual(ids.filter(id => sections.includes(id)), sections, slug);
    const source = markdown(page);
    for (const title of ["Utility", "Props", "A2UI"]) assert.ok(source.includes("### " + title + "\n"));
    const example = page.sections.find(s => s.id === "example");
    assert.ok(example.html.includes('id="live"'));
    assert.ok(example.html.includes('id="code"'));
    assert.ok(page.sections.find(s => s.id === "geometry").html.includes('id="schematic"'));
    const tokens = page.sections.find(s => s.id === "tokens");
    assert.ok(tokens.rows.length > 2 && tokens.rows.every(([, value]) => value !== "undefined"));
  }
  const menu = markdown(record("action-menu"));
  assert.match(menu, /`change` `Event`/);
  assert.match(menu, /role="menuitemcheckbox"/);
  assert.match(menu, /role="menuitemradio"/);
  assert.match(menu, /controls\(document\)/);
  const icon = markdown(record("icon-button"));
  assert.match(icon, /role="toolbar"/);
  assert.match(icon, /controls\(document\)/);
  const segmented = record("segmented");
  const variants = segmented.sections.find(s => s.id === "variants").groups[0];
  for (const item of variants.items) {
    assert.equal(item.html.match(/aria-pressed="true"/g)?.length, 1);
    assert.ok(item.html.includes('data-value="' + item.key + '" aria-pressed="true"'));
  }
  assert.match(segmented.sections.find(s => s.id === "icons").source, /setAttribute\("aria-pressed"/);
});

test("decorative glyphs leave the action name to the button", () => {
  for (const slug of ["button-group", "icon-button", "action-menu", "button", "split-button"]) {
    const page = record(slug);
    const icons = page.sections.find(s => s.id === "variants").groups
      .flatMap(g => g.items).flatMap(i => i.html.match(/<i [^>]+>/g) ?? []);
    assert.ok(icons.length, slug);
    for (const icon of icons) assert.match(icon, /aria-hidden="true"/, slug + " " + icon);
  }
});

test("component index loads A2UI only for primary examples that wire controls", () => {
  const index = JSON.parse(readFileSync("packages/catalogs/dist/components.index.json", "utf8"));
  const components = index.items.filter(entry => entry.kind === "component" && entry.docs);
  assert.ok(components.some(entry => entry.id === "toolbar"));
  for (const entry of components) {
    const md = read(entry.docs.split("/").at(-1).replace(".html", ".md"));
    const example = md.split(/^## /m).find(section => section.startsWith("Example\n"));
    assert.ok(example, entry.id);
    assert.equal(entry.load?.includes("a2ui") ?? false, example.includes("controls(document)"), entry.id);
  }
});
