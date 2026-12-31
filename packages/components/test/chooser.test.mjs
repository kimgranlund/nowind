import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { docsAlternatives } from "../../../tooling/checks/contracts.mjs";
import { projectSource } from "../../../apps/playground/playground-agent.mjs";
import { PAGE_KINDS, kindOf, chooserAlternative } from "../../../tooling/build/chooser.mjs";

test("the chooser routes account, data and glanceable groups to their own pages", () => {
  assert.equal(kindOf("Account"), "form");
  assert.equal(kindOf("Data"), "report");
  for (const group of ["Everyday", "Shopping and travel", "Deciding"]) {
    assert.equal(kindOf(group), "glance", group);
  }
  assert.equal(kindOf("Forms"), "form");
  assert.equal(kindOf("Unlisted"), "layout");
});

test("a Docs group belongs to only one chooser page", () => {
  for (const [page, { groups }] of Object.entries(PAGE_KINDS)) {
    for (const group of groups) assert.equal(kindOf(group), page, group);
  }
});

const read = path => JSON.parse(readFileSync(path, "utf8"));
const built = name => read("packages/catalogs/dist/" + name + ".json");
const jobs = () => Object.values(built("chooser").pages).flatMap(page => page.jobs);

test("alternatives distinguish pattern IDs, reading links and missing targets", () => {
  const use = "sign-in", when = "the visitor returns";
  const pick = (contracts, patterns, docs = new Map()) => chooserAlternative({ use, when }, contracts, patterns, docs);
  assert.deepEqual(pick({}, { [use]: {} }), { use, when, kind: "pattern" });
  assert.deepEqual(pick({ [use]: {} }, {}), { use, when, kind: "component" });
  assert.throws(() => pick({}, {}), /Unknown chooser alternative/);
});

test("alternative IDs keep their identity when Docs groups or omits a page", () => {
  const contracts = built("nowind.catalog").contracts;
  const byId = Object.fromEntries(Object.values(contracts).map(c => [c.id, c]));
  const alternatives = ["checkbox", "column", "rich-text", "sign-in"].map(use => ({ use, when: "needed" }));
  assert.deepEqual(docsAlternatives(alternatives, byId).map(a => a.use), ["form-controls", "rich-text", "sign-in"]);
  assert.equal(chooserAlternative(alternatives[0], byId).a2ui, "CheckBox");
  assert.equal(chooserAlternative(alternatives[1], byId).a2ui, "Column");
});

test("chooser alternatives retain their source and identify one target", () => {
  const { items } = built("components.index");
  const docs = built("components.manifest").components;
  const all = jobs();
  const matches = (kind, use) => items.filter(x => x.kind === kind && x.id === use);
  for (const kind of ["widget", "component"]) {
    assert.equal(all.filter(j => j.kind === kind && j.use === "calendar").length, 1);
  }
  for (const job of all) {
    const [entry] = matches(job.kind, job.use);
    assert.ok(entry, job.use);
    if (job.kind !== "component") continue;
    const contract = read("packages/components/" + entry.contract);
    const legacy = ({ use, when }) => ({ use, when });
    const choices = job.instead ?? [];
    assert.deepEqual(choices.map(legacy), (contract.alternatives ?? []).map(legacy), job.use);
    for (const target of choices) {
      const { use, kind } = target;
      if (kind === "docs") {
        const page = docs.find(d => d.slug === use);
        assert.ok(page?.page, use);
        assert.deepEqual(target, { ...legacy(target), kind, docs: page.page });
        assert.equal(matches("component", use).length + matches("pattern", use).length, 0);
      } else {
        assert.ok(["component", "pattern"].includes(kind), kind);
        const parts = matches(kind, use);
        assert.equal(parts.length, 1, use);
        assert.equal(target.a2ui, parts[0].a2ui ?? undefined, use);
      }
    }
  }
  for (const id of ["date-range", "date-time-field"]) {
    const alternative = all.find(j => j.use === id).instead.find(a => a.use === "calendar");
    assert.equal(alternative.kind, "component");
    assert.equal(alternative.a2ui, "Calendar");
  }
  const link = all.find(j => j.use === "textarea").instead.find(a => a.use === "rich-text");
  assert.equal(link.kind, "docs");
  assert.equal(link.docs, "site/docs/c-rich-text.html");
  assert.deepEqual(read("packages/a2ui/dist/manifests/chooser.json"), built("chooser"));
});

test("protocol names come from contracts and remain distinct from page slugs", () => {
  const { items } = built("components.index");
  const catalog = built("nowind.catalog");
  const names = { checkbox: "CheckBox", dialog: "Modal", "choice-group": "ChoicePicker",
    "date-time-field": "DateTimeInput", otp: "OneTimeCode", textarea: "TextArea" };
  for (const [id, name] of Object.entries(names)) {
    const part = items.find(x => x.kind === "component" && x.id === id);
    assert.equal(read("packages/components/" + part.contract).a2ui.name, name);
    assert.equal(part.a2ui, name);
    assert.equal(catalog.components[name].properties.component.const, name);
    if (id === "checkbox") assert.equal(part.docs, "site/docs/c-form-controls.html");
  }
});

test("Studio recommends runnable components and keeps reading links out of the prompt", () => {
  const runtime = built("a2ui.catalog");
  const full = built("nowind.catalog");
  const { text, cut } = projectSource({ projection: "catalog", instructions: "", maxChars: Infinity }, [JSON.stringify(runtime)]);
  assert.equal(cut, false);
  const line = name => text.split("\n").find(row => row.startsWith(name + ": "));
  assert.match(line("TextArea"), /use TextField\./);
  assert.doesNotMatch(line("TextArea"), /rich-text/);
  for (const name of ["DateRange", "DateTimeInput"]) assert.match(line(name), /use Calendar\./);
  for (const [name, schema] of Object.entries(runtime.components)) {
    assert.equal(schema.description, full.components[name].description, name);
    for (const [, type] of schema.description.matchAll(/, use ([\w-]+)\./g))
      assert.ok(Object.hasOwn(runtime.components, type), name + " recommends " + type);
  }
});
