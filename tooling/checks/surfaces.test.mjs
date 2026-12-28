// The approved examples and their discovery copy, as served by the Pages stage.
// Run with node tooling/checks/surfaces.test.mjs after npm run build.
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { stage } from "../build/pages.mjs";
import { loadContracts } from "./contracts.mjs";
import { render, renderTree } from "../../packages/components/lib/render.mjs";

let out;
function read(path) {
  if (!out) {
    out = mkdtempSync(join(tmpdir(), "nowind-pages-check-"));
    stage(out);
  }
  return readFileSync(join(out, path), "utf8");
}
after(() => { if (out) rmSync(out, { recursive: true, force: true }); });
const docs = (slug) => read(`site/docs/${slug}.html`);
function head(html, title, description) {
  assert.deepEqual([...html.matchAll(/<title>(.*?)<\/title>/gs)].map((m) => m[1]), [title]);
  assert.deepEqual([...html.matchAll(/<meta name="description" content="([^"]*)">/g)].map((m) => m[1]), [description]);
}

test("calendar pages identify distinct examples", () => {
  head(docs("c-calendar"), "Choose a date · Nowind", "See how a calendar marks today with aria-current and the selected day with aria-pressed.");
  head(docs("w-calendar"), "Calendar widget · Nowind", "Compare three calendar sizes. The smallest shows today’s date, the next lists events and the largest shows the month.");
});

test("calendar identifies the static days", () => {
  const html = docs("c-calendar").split('<section id="example"')[1].split("</section>")[0];
  assert.match(html, /This example is static\./);
  const buttons = [...html.matchAll(/<button [^>]+><span>\d+<\/span><\/button>/g)].map((m) => m[0]);
  for (const [attr, day] of [['aria-current="date"', 3], ['aria-pressed="true"', 5]]) {
    const marked = buttons.filter((b) => b.includes(attr));
    assert.equal(marked.length, 1);
    assert.ok(marked[0].includes(`aria-label="${day} March 2027"><span>${day}</span>`));
  }
});

test("calendar sizes match the date, events and month", () => {
  const cards = [...docs("w-calendar").matchAll(/<section [^>]*aria-labelledby="doc-calendar-(\w+)-root-title"[^>]*>(.*?)<\/section>/gs)];
  assert.deepEqual(cards.map((m) => m[1]), ["small", "medium", "large"]);
  assert.match(cards[0][2], />15<.*>June 2026</s);
  assert.match(cards[1][2], />3 events<.*>Meeting with Jen<.*>Team lunch<.*>Dental appointment</s);
  assert.match(cards[2][2], /aria-label="June 2026: today is Monday the 15th".*>1<.*>30</s);
});

test("dashboard describes invoice controls", () => {
  head(docs("b-dashboard"), "Dashboard · Nowind", "See how the dashboard groups summary figures, invoice filters and a table of recent invoices.");
});

test("the two public playground links name their destinations", () => {
  const index = read("site/playground/index.html");
  for (const [id, title] of [["studio", "NOWIND Studio"], ["agent-chat", "Agent chat"]]) {
    const page = read(`site/playground/${id}/index.html`);
    assert.ok(page.includes(`<h1 class="sr-only">${title}</h1>`));
    assert.ok(index.includes(`>${title}</span>`));
  }
});

test("sign-in separators match the rendered Divider", () => {
  const contracts = Object.fromEntries(loadContracts().map(({ contract }) => [contract.id, contract]));
  const { tree, data } = JSON.parse(readFileSync(new URL("../../packages/patterns/patterns/sign-in.json", import.meta.url)));
  const pattern = renderTree(tree, contracts, { data });
  for (const label of ["Continue with", "or"]) {
    const separator = render(contracts.divider, { label });
    assert.ok(pattern.includes(separator), `Sign in is missing the ${label} separator.`);
    for (const slug of ["p-sign-in", "p-sign-up"]) assert.ok(docs(slug).includes(separator), `${slug} is missing the ${label} separator.`);
  }
});

test("reviewed docs metadata reaches the page head", () => {
  const entries = JSON.parse(readFileSync(new URL("../../apps/docs/build/page-metadata.json", import.meta.url), "utf8"));
  const titles = new Set();
  for (const [file, { title, description }] of Object.entries(entries)) {
    const html = read("site/docs/" + file);
    const actual = html.match(/<title>(.*?)<\/title>/)?.[1];
    assert.ok(actual?.endsWith(" · Nowind") && !titles.has(actual), file);
    titles.add(actual);
    assert.ok(description.trim() && description.length <= 160, file);
    const encoded = description.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("'", "&#x27;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
    head(html, title ? title + " · Nowind" : actual, encoded);
  }
  assert.doesNotMatch(docs("c-textarea"), /help line under it counts down/);
});
