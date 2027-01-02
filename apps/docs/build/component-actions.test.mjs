import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { geometry } from "./component-geometry.mjs";
import { COMPONENTS } from "./component_docs.mjs";
import { exampleStylesheet } from "./component-picker.mjs";
import { WITHOUT_CAP } from "./home.mjs";
import { component_record, VERSION } from "./templates.mjs";

const catalog = JSON.parse(readFileSync("packages/catalogs/dist/components.manifest.json", "utf8"));

for (const slug of ["text-trigger", "link", "toolbar", "context-menu"]) {
  test(slug + " keeps its example, copyable code and catalog entry in sync", () => {
    const page = component_record(COMPONENTS.find(c => c.slug === slug));
    const sections = Object.fromEntries(page.sections.map(s => [s.id, s]));
    const source = sections.example.markdown;
    const payload = JSON.parse(source.match(/```json\n(.*?)\n```/s)[1]);
    const item = catalog.components.find(c => c.slug === slug);
    const needsControls = ["toolbar", "context-menu"].includes(slug);
    assert.equal(item.scripted, needsControls);
    assert.equal(page.catalog.controls, needsControls);
    assert.equal(source.includes("controls(document)"), needsControls);
    assert.ok(sections.tokens.rows.length >= 3);
    assert.ok(sections.variants.groups[0].items.length >= 2);
    assert.ok(sections.geometry.html.includes('data-diagram="' + slug + '"'));
    for (const title of ["Utility", "Props", "A2UI"]) assert.ok(source.includes("### " + title + "\n"));
    const utility = source.match(/### Utility\n[^]*?```html\n([^]*?)\n```/)[1];
    const glyphs = sections.variants.groups.flatMap(g => g.items).map(i => i.html).join("").match(/<i [^>]+>/g);
    assert.ok(glyphs?.length);
    for (const glyph of glyphs) assert.match(glyph, /aria-hidden="true"/);
    assert.ok(sections.example.html.includes(utility));
    if (slug === "text-trigger") {
      assert.match(source, /popovertarget="doc-file-details"/);
      assert.match(source, /id="doc-file-details" popover/);
      assert.ok(!("controls" in payload));
      assert.match(sections.parts.source, /disabled/);
    } else if (slug === "link") {
      assert.match(source, /<p [^>]*>Read the <a /);
      assert.ok(source.includes('href="' + payload.href + '"'));
      for (const { html } of sections.variants.groups[0].items) assert.match(html, /href="https:\/\/[^"]+"/);
    } else if (slug === "toolbar") {
      assert.match(source, /role="toolbar" aria-label="Text formatting"/);
      assert.match(sections.disabled.source, /data-value="Redo" disabled/);
      for (const code of [source, sections.disabled.source]) {
        assert.match(code, /controls\(document\)/);
        assert.match(code, /tabIndex/);
        assert.doesNotMatch(code, /addEventListener\(["']keydown/);
      }
    } else {
      for (const [code, id] of [[source, "doc-canvas-menu"], [sections.layer.source, "cx-ctx"], [sections.layer.source, "cx-layer"]]) {
        for (const name of ["popovertarget", "data-context-menu", "id"]) assert.ok(code.includes(name + '="' + id + '"'));
        assert.match(code, /controls\(document\)/);
      }
      assert.equal(payload.id, "action");
      assert.match(sections.layer.source, /role="menuitemcheckbox"/);
    }
  });
}

test("Button showcase compares text padding and icon cells at each size", () => {
  const page = component_record(COMPONENTS.find(c => c.slug === "button"));
  const { example, showcase } = Object.fromEntries(page.sections.map(s => [s.id, s]));
  assert.match(example.html, /data-way="utilities"[^>]*h-full px-cap rounded-inner/);
  assert.match(example.html, /data-picker-only hidden class="grid grid-cols-4 gap-4"/);
  const row = name => showcase.source.split('role="group" aria-label="' + name + '"')[1]
    .split("</div>")[0].match(/<button [^>]+>.*?<\/button>/g);
  const plain = row("Text only"), icons = row("Leading icon");
  assert.equal(plain.length, 3);
  assert.equal(icons.length, 3);
  for (const [i, height] of [7, 8, 9].entries()) {
    const text = plain[i], leading = icons[i];
    assert.ok(text.includes(`h-${height} `) && text.includes("px-cap "));
    assert.ok(leading.includes(`h-${height} `) && leading.includes("ps-0 pe-cap "));
    assert.ok(leading.includes(`size-${height} p-${height / 2 - 2.5}`));
    assert.match(leading, /-ms-px/);
    assert.doesNotMatch(leading, /gap-/);
  }
});

test("Icon button needs controls only in its toolbar example", () => {
  const page = component_record(COMPONENTS.find(c => c.slug === "icon-button"));
  assert.equal(page.catalog.controls, false);
  assert.equal(page.catalog.scripted, true);
  const { example, toolbar } = Object.fromEntries(page.sections.map(s => [s.id, s]));
  assert.doesNotMatch(example.markdown, /controls\(document\)/);
  assert.match(toolbar.source, /controls\(document\)/);
  assert.match(toolbar.source, /tabIndex/);
  assert.doesNotMatch(toolbar.source, /addEventListener\(["']keydown/);
});

test("Action menu preserves option key order in copied JSON", () => {
  const menu = JSON.parse(readFileSync("packages/components/components/action-menu.json"));
  const page = component_record(COMPONENTS.find(e => e.slug === menu.id));
  const source = page.sections.find(s => s.id === "example").markdown;
  const payload = JSON.parse(source.match(/```json\n(.*?)\n```/s)[1]);
  assert.equal(JSON.stringify(payload.options), JSON.stringify(menu.examples[0].props.options));
});

test("Link geometry follows the standalone type utility", () => {
  const link = JSON.parse(readFileSync("packages/components/components/link.json"));
  assert.match(geometry(link).markdown, /Standalone text \| 4 \| 16 px/);
  const kind = link.root.variants.kind;
  kind.standalone = kind.standalone.replace("text-base", "text-sm");
  assert.match(geometry(link).markdown, /Standalone text \| 3\.5 \| 14 px/);
});

function checkPadding(id, label, at16, at18) {
  const contract = JSON.parse(readFileSync(`packages/components/components/${id}.json`));
  const { html, markdown } = geometry(contract);
  const row = html.split("</tr>").find(r => r.includes(`>${label}</th>`));
  const line = markdown.split("\n").find(r => r.startsWith(`| ${label} |`));
  assert.ok(row && line, `${id} needs ${label} in both geometry tables`);
  assert.deepEqual([...row.matchAll(/>([\d.]+)px<\/span>/g)].map(m => Number(m[1])), at16, id);
  assert.deepEqual([...line.matchAll(/([\d.]+) px/g)].map(m => Number(m[1])), at16.concat(at18 ?? []), id);
}

test("Button geometry reports curvature-adjusted text padding at each height", () => {
  checkPadding("button", "Side padding", [12.31, 14.06, 15.82]);
});

test("Grouped and split buttons have less text padding at their joined corners", () => {
  checkPadding("button-group", "Outer padding", [14.06], 15.82);
  checkPadding("button-group", "Joined padding", [12.73], 14.32);
  checkPadding("split-button", "End padding", [12.73], 14.32);
});

test("Segment and toolbar padding account for the fixed track border as text grows", () => {
  checkPadding("segmented", "Side padding", [12.06], 13.82);
  checkPadding("toolbar", "Label end padding", [12.06], 13.82);
});

test("adaptive control examples load the matching CSS before release", () => {
  for (const version of ["1.12.0", "1.13.0"]) for (const edge of ["px-cap", "ps-cap", "pe-cap"])
    assert.ok(exampleStylesheet(version, edge, "cdn").includes('href="https://nowind.nonoun.io/packages/core/dist/nowind.min.css"'));
  assert.equal(exampleStylesheet("1.13.0", "px-4", "cdn"), "cdn");
  assert.equal(exampleStylesheet("1.14.0", "px-cap", "cdn"), "cdn");
  if (WITHOUT_CAP.includes(VERSION)) {
    const page = component_record(COMPONENTS.find(c => c.slug === "button"));
    const example = page.sections.find(s => s.id === "example");
    for (const text of [example.html, example.markdown]) {
      assert.ok(text.includes("packages/core/dist/nowind.min.css"));
      assert.ok(!text.includes(`nowind-ui@${VERSION}/dist/nowind.min.css`));
    }
  }
});
