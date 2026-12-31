import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { checkSurface, projectSource } from "../../../apps/playground/playground-agent.mjs";
import { expandBlock, loadPatterns } from "../../../tooling/checks/contracts.mjs";

const read = path => JSON.parse(readFileSync(new URL("../../../" + path, import.meta.url), "utf8"));
const full = read("packages/catalogs/dist/nowind.catalog.json");
const index = read("packages/catalogs/dist/components.index.json");
const sources = read("packages/patterns/dist/index.json");
const manifest = read("packages/catalogs/dist/components.manifest.json");
const patterns = loadPatterns();

test("direct contract and tree URLs resolve from the package root in every source index", () => {
  const { registries, version } = read("packages/nowind-ui/agents.json");
  const contracts = read("packages/components/dist/index.json");
  for (const kind of ["component", "pattern", "block", "widget"]) {
    const component = kind === "component";
    const pkg = component ? contracts : sources;
    const name = component ? "contracts" : "trees";
    const entry = registries.find(r => r.name === name);
    const root = new URL(pkg.base, entry.url);
    assert.equal(root.href, `https://cdn.jsdelivr.net/npm/${pkg.package}@${version}/`);
    assert.equal(root.href, index.roots.contract[kind]);
    const rows = new Map(pkg[kind + "s"].map(row => [row.id, row]));
    for (const item of index.items.filter(i => i.kind === kind)) {
      const row = rows.get(item.id);
      assert.equal(row.file, item.contract, item.id);
      assert.equal(row.url, new URL(row.file, root).href, item.id);
      assert.equal(read("packages/" + (component ? "components" : "patterns") + "/" + row.file).id, item.id);
    }
  }
});

test("composition dependencies match the controls import in the complete page", () => {
  for (const item of index.items.filter(i => i.kind !== "component")) {
    const docs = manifest[item.kind + "s"].find(d => d.slug === item.id);
    const markdown = docs.page.replace(/^site\//, "apps/docs/").replace(/\.html$/, ".md");
    const text = readFileSync(new URL("../../../" + markdown, import.meta.url), "utf8");
    const html = text.match(/```html\n<!doctype html>[\s\S]*?\n```/)?.[0];
    assert.ok(html, markdown);
    const controls = html.includes('import { controls } from "' + index.load.a2ui + '"');
    assert.equal(docs.controls, controls, markdown);
    assert.equal((item.load ?? []).includes("a2ui"), controls, item.id);
    if (item.id === "sign-in-code" || item.id === "sign-in-password") {
      assert.equal(docs.scripted, true);
      assert.equal(controls, item.id === "sign-in-password", markdown);
    }
  }
});

test("editable sources and Docs links resolve separately from runtime dependencies", () => {
  assert.equal(sources.version, index.version);
  assert.equal(sources.catalog, index.roots.surface);
  assert.deepEqual(index.compositions.uses, { kind: "docs", path: "site/docs/c-<slug>.html" });
  const pages = new Map(manifest.components.map(d => [d.slug, d.page]));
  for (const kind of ["pattern", "block", "widget"]) {
    const dir = kind + "s";
    const items = index.items.filter(i => i.kind === kind);
    const ids = list => list.map(i => i.id).sort();
    assert.deepEqual(ids(items), Object.keys(full[dir]).sort());
    assert.deepEqual(ids(sources[dir]), ids(items));
    for (const item of items) {
      const row = sources[dir].find(x => x.id === item.id);
      assert.equal(row.file, dir + "/" + item.id + ".json");
      assert.equal(item.contract, row.file);
      assert.equal(row.surface, "#/" + dir + "/" + item.id);
      assert.equal(item.surface, row.surface);
      const docs = manifest[dir].find(d => d.slug === item.id);
      assert.deepEqual(item.uses, docs.components ?? []);
      for (const slug of item.uses) assert.equal(pages.get(slug), index.compositions.uses.path.replace("<slug>", slug));
    }
  }
  assert.ok(index.items.some(i => i.uses?.includes("form-controls")));
});

test("each expanded surface validates with its own data, IDs and component dependencies", () => {
  const ids = new Map(index.items.filter(i => i.kind === "component").map(i => [i.a2ui, i.id]));
  for (const dir of ["patterns", "blocks", "widgets"]) for (const row of sources[dir]) {
    const source = read("packages/patterns/" + row.file);
    assert.equal(source.id, row.id);
    const entry = full[dir][row.id];
    const expanded = dir === "blocks" ? expandBlock(source, patterns) : source;
    assert.deepEqual(expanded.problems ?? [], []);
    assert.deepEqual(entry.data, expanded.data ?? {}, row.file);
    const widget = dir === "widgets";
    const sizes = ["large", "medium", "small"];
    if (widget) for (const record of [source, entry, row]) assert.deepEqual(Object.keys(record.sizes).sort(), sizes);
    for (const size of widget ? sizes : [null]) {
      const at = row.surface + (size ? "/" + size : "");
      const part = record => size ? record.sizes[size] : record;
      const { components } = part(entry);
      assert.deepEqual(checkSurface({ surfaceId: row.id, components, data: entry.data }, full), [], at);
      const dependencies = components.map(node => {
        const id = full.contracts[node.component].id;
        assert.equal(id, ids.get(node.component), at);
        return id;
      });
      assert.deepEqual(part(row).dependencies, [...new Set(dependencies)].sort(), at);
      assert.deepEqual(components.map((node, i) => ({ ...node, component: dependencies[i] })), part(expanded).tree, at);
    }
  }
});

test("Sign in rejects source IDs and Dashboard rejects a missing embedded child", () => {
  const input = { surfaceId: "sign-in", components: patterns["sign-in"].tree };
  assert.ok(checkSurface(input, full).some(p => p.includes("card isn't in the catalog")));
  const dashboard = structuredClone(full.blocks.dashboard);
  assert.ok(dashboard.patterns.includes("page-header"));
  const header = dashboard.components.find(n => n.id === "header");
  const child = header.children[0];
  dashboard.components = dashboard.components.filter(n => n.id !== child);
  assert.ok(checkSurface({ ...dashboard, surfaceId: "dashboard" }, full).some(p => p.includes("child " + child + " isn't a component")));
});

test("Studio distinguishes editable trees from runnable examples", () => {
  const source = read("apps/playground/studio/context.json").sources.find(s => s.projection === "catalog");
  const { text, cut } = projectSource(source, source.files.map(path => JSON.stringify(read(path))));
  assert.equal(cut, false);
  assert.match(text, /editable trees in @nowind-ui\/patterns/);
  assert.ok(text.includes(JSON.stringify(full.patterns["sign-in"].components)));
  assert.ok(text.includes(JSON.stringify(full.blocks.dashboard.components)));
});
