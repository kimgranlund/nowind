import test from "node:test";
import { runInNewContext } from "node:vm";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { themes as editions } from "../../night-shift/themes.mjs";
import { changelog, docsLink, ITEMS, RELEASES, wrap_code } from "./templates.mjs";

const read = file => readFileSync(file, "utf8");
const page = slug => read("apps/docs/docs/" + slug + ".html").split("<main ")[1];
const manifest = name => JSON.parse(read("packages/core/generated/" + name + ".manifest.json"));
const search = JSON.parse(read("apps/docs/shared/search.json"));

test("unknown Docs slugs fail before navigation renders", () => {
  for (const slug of ["missing-guide", "constructor", "__proto__"]) {
    assert.throws(() => docsLink(slug), /Unknown Docs slug/);
  }
});

test("Site map keeps the result count with search and names both view buttons", () => {
  const map = page("site-map");
  const field = map.match(/<label data-map-tools[^>]*>([\s\S]*?)<\/label>/)?.[1];
  assert.match(field, /<input [^>]*data-map-search[^>]*aria-label=/);
  assert.match(field, /<span role="status" data-map-count/);
  // Icon-only controls must remain recognizable when web fonts are offline.
  assert.match(field, /<svg [^>]*><path /);
  for (const name of ["Tiles", "List"]) {
    const button = map.split(`data-map-view="${name.toLowerCase()}" aria-label="${name}"`)[1]?.split("</button>")[0];
    assert.match(button, /<svg [^>]*><path /);
  }
});

// Keep index completion under test control. The browser check covers native focus order.
function searchDialog(fetch) {
  const layout = { visible: true };
  const input = { value: "", select() {}, setAttribute(k, v) { this[k] = v; }, addEventListener(type, fn) { this[type] = fn; } };
  const list = {}, status = {};
  const select = { value: "", getClientRects: () => layout.visible ? [{}] : [], addEventListener() {} };
  const dialog = {
    setAttribute() {}, querySelectorAll: () => [], addEventListener() {},
    showModal() { this.open = true; },
    querySelector: key => ({ input, select, ul: list, "[aria-live]": status })[key] ?? { addEventListener() {} },
  };
  const document = {
    currentScript: { src: "https://example.org/site/shared/site.js" },
    createElement: () => dialog, body: { append() {} }, addEventListener(type, fn) { this[type] = fn; }, querySelectorAll: () => [],
  };
  const searchScript = read("apps/docs/shared/site.js").match(/^[\s\S]*?^\}\)\(\);/m)[0];
  let resized;
  class ResizeObserver {
    constructor(fn) { resized = fn; }
    observe(element) { assert.equal(element, select); }
  }
  runInNewContext(searchScript, { document, URL, ResizeObserver, fetch });
  return { input, select, dialog, document, layout, resized, list, status };
}

test("only the latest Search request may update results or report a failure", async () => {
  const response = name => ({ ok: true, json: async () => [[name, "docs/index.html", "Page", "Docs"], ["Help", "docs/help.html", "Page", "Docs"]] });
  for (const older of ["failure", "success", "first to finish"]) {
    const pending = [];
    const { document, dialog, list, status, input } = searchDialog(() =>
      new Promise((resolve, reject) => pending.push({ resolve, reject })));
    const open = () => document.keydown({ key: "/", preventDefault() {} });
    const settle = () => new Promise(resolve => setImmediate(resolve));
    open();
    dialog.open = false;
    open();
    assert.equal(pending.length, 2);
    if (older === "first to finish") {
      pending[0].resolve(response("Old"));
      await settle();
      assert.equal(status.textContent, "Loading…");
      pending[1].resolve({ ok: false, json: async () => [] });
      await settle();
      assert.equal(status.textContent, "Search unavailable");
      assert.doesNotMatch(list.innerHTML, /role="option"/);
      input.input();
      assert.equal(status.textContent, "Search unavailable");
      dialog.open = false;
      open();
      assert.equal(status.textContent, "Loading…");
      assert.equal(list.innerHTML, "");
      pending[2].resolve(response("Current"));
    } else {
      pending[1].resolve(response("Current"));
      await settle();
      assert.match(list.innerHTML, /Current/);
      if (older === "failure") pending[0].reject(new Error("offline"));
      else pending[0].resolve(response("Old"));
    }
    await settle();
    assert.match(list.innerHTML, /Current/);
    assert.equal(input["aria-activedescendant"], "search-0");
    assert.equal(status.textContent, "2 entries");
  }
});

test("slash reopens closed Search during focus restoration and stays text in active fields", () => {
  const { input, dialog, document } = searchDialog();
  input.tagName = "INPUT";
  dialog.contains = element => element === input;
  function slash(active) {
    document.activeElement = active;
    let prevented = false;
    document.keydown({ key: "/", preventDefault() { prevented = true; } });
    return prevented;
  }
  dialog.open = false;
  assert.equal(slash({ tagName: "INPUT" }), false);
  assert.equal(slash(input), true);
  assert.equal(dialog.open, true);
  assert.equal(slash(input), false);
});

test("Search leaves both Tab directions to the browser when the compact filter is visible", () => {
  const { input, select, dialog, document, layout, resized } = searchDialog();
  function tab(shiftKey) {
    let prevented = false;
    input.keydown({ key: "Tab", shiftKey, preventDefault() { prevented = true; } });
    return [prevented, select.value];
  }
  assert.deepEqual(tab(false), [false, ""]);
  assert.deepEqual(tab(true), [false, ""]);
  layout.visible = false;
  dialog.open = true;
  input.focus = () => { document.activeElement = input; };
  for (const lost of [document.body, select]) {
    document.activeElement = lost;
    resized();
    assert.equal(document.activeElement, input);
  }
  assert.deepEqual(tab(false), [true, "Page"]);
  assert.deepEqual(tab(true), [true, ""]);
  layout.visible = true;
  assert.deepEqual(tab(false), [false, ""]);
});

test("Search field shows a neutral hover border and keeps its focus border", () => {
  const field = read("apps/docs/shared/site.js").match(/<label [^>]+>(?=[^<]*<i [^>]*ph-magnifying-glass)/)?.[0];
  assert.match(field, /\bhover:border-neutral-7\b/);
  assert.match(field, /\bfocus-within:border-accent-1-8\b/);
});

test("Search input and compact filter use the standard field geometry and type", () => {
  const script = read("apps/docs/shared/site.js");
  const query = script.match(/<label [^>]+>(?=[^<]*<i [^>]*ph-magnifying-glass)[\s\S]*?<\/label>/)?.[0];
  const input = query.match(/<input [^>]+>/)?.[0];
  const filter = script.match(/<select aria-label="Filter"[^>]*>/)?.[0];
  for (const field of [query.split(">")[0], filter]) {
    const classes = field.match(/class="([^"]+)"/)[1].split(" ");
    for (const token of ["h-8", "rounded-sm", "text-base"]) assert.ok(classes.includes(token), token);
  }
  assert.match(input, /\btext-base\b/);
});

test("compact Search filter shows hover and focus borders on a translucent fill", () => {
  const filter = read("apps/docs/shared/site.js").match(/<select aria-label="Filter"[^>]*>/)?.[0];
  for (const token of ["border-transparent", "bg-neutral-a2", "hover:border-neutral-7", "focus-within:border-accent-1-8"]) {
    assert.ok(filter.includes(token), token);
  }
});

test("Site map count uses a text palette step", () => {
  const count = page("site-map").match(/<span [^>]*data-map-count[^>]*>/)?.[0];
  assert.match(count, /\bfg-neutral-11\b/);
});

test("Optional fonts uses the accent on hover", () => {
  const summary = read("apps/docs/build/home.html").match(/<summary [^>]+>Optional fonts<\/summary>/)?.[0];
  assert.match(summary, / data-home-fonts /);
  assert.match(read("apps/docs/build/home.css"), /\[data-home-fonts\]\{line-height:/);
  assert.match(summary, /\bhover:fg-accent-1-11\b/);
});

test("Palette seeds offers every Night Shift poster in one editor", () => {
  const guide = page("palette-seeds");
  assert.equal(guide.match(/data-theme-lab/g)?.length, 1);
  assert.doesNotMatch(guide, /<section id="themes"|Example themes/);
  const intro = guide.split('<section id="try"')[1].split("data-theme-lab")[0];
  for (const id of ["themes", "theme-default", "theme-harbor", "theme-press", "theme-fern", "theme-iris", "theme-sunday"]) {
    assert.equal(guide.split(`id="${id}"`).length, 2, id);
    assert.ok(intro.includes(`id="${id}"`), id);
  }
  assert.match(guide, /type="checkbox" data-theme-transparent/);
  const picks = [...guide.matchAll(/data-theme-pick="([^"]+)"/g)].map(match => match[1]);
  assert.deepEqual(picks, ["default", ...Object.keys(editions)]);
  const options = JSON.parse(guide.match(/data-theme-list>(.*?)<\/script>/)[1]);
  assert.deepEqual(options.map(option => option.id), picks);
  for (const { id, tokens } of options.slice(1)) {
    const { spot, paper, ink, display, width } = editions[id];
    assert.equal(tokens["--accent-1-seed"], spot);
    const pair = [`light-dark(${paper}, ${ink})`, `light-dark(${ink}, ${paper})`];
    assert.deepEqual([tokens["--paper-seed"], tokens["--ink-seed"]].sort(), pair.sort());
    assert.equal(tokens["--font-display"], display);
    assert.equal(tokens["--border-width"], width + "px");
  }
});

test("every feature guide has an overview link and a search entry", () => {
  const cards = page("docs-home").split('id="guides"')[1].split("</section>")[0];
  for (const slug of ["packages", "cli", "playground", "themes", "palette-seeds", "agents", "a2ui", "surface-tools"]) {
    const [path, title] = docsLink(slug);
    assert.ok(cards.includes('href="' + slug + '.html"'), slug);
    assert.ok(search.some(([label, url, kind]) => url === path && kind === "Page" && label === title), slug);
    assert.ok(search.some(([, url, kind]) => url.startsWith(path + "#") && kind === "Section"), slug);
  }
});

test("the search index lists each widget with its summary", () => {
  const widgets = search.filter(row => row[2] === "Widget");
  const entries = ITEMS.filter(([, kind]) => kind === "w");
  assert.equal(widgets.length, entries.length);
  for (const [{ slug, name }] of entries) {
    assert.ok(widgets.some(([title, url, , summary]) => title === name && url === "docs/w-" + slug + ".html" && summary), slug);
  }
});

test("each class appears at its manifest target with its stylesheet", () => {
  const rows = new Map();
  for (const slug of ["classes", "roles"]) {
    const html = page(slug);
    for (const [, id, pack, name] of html.matchAll(/<li id="([^"]+)" data-row data-pack="([^"]+)"[^>]*>\s*<code[^>]*>\.([^< ]+)/g)) {
      const key = "site/docs/" + slug + ".html#" + id;
      assert.ok(!rows.has(key), key);
      rows.set(key, [name, pack]);
    }
  }
  const { classes } = manifest("classes");
  assert.equal(rows.size, classes.length);
  for (const c of classes) assert.deepEqual(rows.get(c.page), [c.class, c.pack], c.page);
});

test("type and space samples follow the generated scales", () => {
  const html = page("type-space");
  const rows = html.split("<tr>");
  for (const t of manifest("theme/theme.typography").sizes) {
    const cls = "text-" + t.token.slice(7);
    const row = rows.find(r => r.includes('class="' + cls + '">Aa</span>'));
    assert.ok(row?.includes(t.minPx + "–" + t.maxPx + "px") && row.includes(">" + t.lineHeight + "</td>"), cls);
  }
  for (const t of manifest("theme/theme.space").sizes) {
    const n = t.multiplier * 4;
    const row = rows.find(r => r.includes('href="classes.html#class-p-' + n + '"'));
    assert.ok(row?.includes(" w-" + n + " ") && row.includes(t.minPx + "–" + t.maxPx + "px"), t.token);
  }
});

test("Color and Themes include the published accent steps", () => {
  const html = page("colour");
  const accent = html.split('id="accent"')[1].split("</section>")[0];
  assert.ok(accent.includes('href="themes.html#scope"') && accent.includes("<code>scope</code>"));
  const palettes = JSON.parse(read("packages/core/src/theme/theme.colors.manifest.json")).palettes;
  for (const name of Object.keys(palettes)) {
    assert.ok(html.includes('<code class="wrap-anywhere">fg-' + name + '-contrast</code>'), name);
    for (let i = 1; i <= 12; i++) assert.ok(html.includes('title="--' + name + "-" + i + '"'), name);
  }
  for (const slug of ["colour", "themes"]) {
    const code = page(slug).split("<pre").slice(1).map(block => block.split("</pre>")[0]);
    const override = code.find(s => s.includes("--accent-1-1: var(--colors-crimson-1)"));
    for (const prefix of ["", "a"]) {
      for (let i = 1; i <= 12; i++) {
        const step = prefix + i;
        assert.ok(override?.includes("--accent-1-" + step + ": var(--colors-crimson-" + step + ")"), slug + " " + step);
      }
    }
  }
});

test("breaking links have unique targets and never contain another link", () => {
  const bullet = 'Breaking change to <a href="packages.html">packages</a>.';
  const fixture = [[null, bullet, []], ["Breaking", "A second change.", []], [null, "Compatible.", []]];
  const sample = changelog([["1.0.0", "2026-01-01", true, [], [["", fixture]]]]);
  assert.ok(sample.includes(bullet));
  assert.ok(sample.includes("Breaking change to packages.</a>"));
  for (const html of [page("changelog"), sample]) {
    const list = html.split('id="breaking"')[1].split("</section>")[0];
    const targets = [...list.matchAll(/<a href="#(v[\d.-]+-change-\d+)">/g)].map(m => m[1]);
    const entries = [...html.matchAll(/<li id="(v[\d.-]+-change-\d+)"/g)].map(m => m[1]);
    assert.doesNotMatch(list, /<a\b(?:(?!<\/a>)[\s\S])*<a\b/);
    assert.deepEqual(targets, entries);
    assert.equal(new Set(targets).size, targets.length);
    assert.equal(targets.length, html === sample ? 2 : Number(list.match(/(\d+) entries marked/)[1]));
  }
});

test("every release has a dated entry and a jump link", () => {
  const html = page("changelog");
  for (const [version, date] of RELEASES) {
    const id = "v" + version.replaceAll(".", "-");
    assert.ok(html.includes('href="#' + id + '">' + version + "</a>"), version);
    const entry = html.split('id="' + id + '"')[1]?.split("</section>")[0];
    assert.ok(entry?.includes('datetime="' + date + '"'), date);
  }
});

test("inline paths offer breaks in WebKit and copied code stays intact", () => {
  const path = "dist/js/a2ui.bundle.js";
  const source = "<pre><code>" + path + "</code></pre>";
  const html = wrap_code("<code>" + path + "</code>" + source);
  assert.equal(html.split("<wbr>").length, 3);
  assert.ok(html.endsWith(source));
});

test("a bare period finds decimal classes and values through the URL filter", () => {
  function toggleAttribute(name, force) {
    assert.equal(name, "data-filtered-out");
    this.excluded = force;
  }
  const rows = [["p-2.5", "padding: var(--spacing)"], ["opacity-50", "opacity: 0.5"], ["block", "display: block"]]
    .map(([name, declaration]) => ({ firstElementChild: { firstChild: { textContent: "." + name } },
      children: [null, { textContent: declaration }], id: name, toggleAttribute }));
  const section = { toggleAttribute, querySelector: () => ({}), querySelectorAll: () => rows };
  for (const [q, expected] of [[".", [false, false, true]], [".p-2.5", [false, true, true]]]) {
    const location = new URL("https://example.org/classes.html?q=" + q);
    const controls = new Map();
    const document = {
      querySelectorAll: selector => selector === "[data-classes]" ? [section] : [],
      createElement: () => ({ remove() {} }),
      getElementById(id) {
        if (!id) return null;
        if (!controls.has(id)) controls.set(id, { addEventListener() {}, getAttribute: () => "roles.html" });
        return controls.get(id);
      },
    };
    runInNewContext(read("apps/docs/shared/class-filter.js"), { document, window: { addEventListener() {} }, location, URL, URLSearchParams });
    assert.deepEqual(rows.map(row => row.excluded), expected);
    assert.equal(section.excluded, false);
  }
});

// WebKit exercises the rendered cases in docs-navigation.py. Guard both narrow exceptions in CI.
test("layout checks distinguish inline text and hanging punctuation from block overflow", () => {
  const script = read("apps/docs/shared/site.js");
  assert.ok(script.includes('cs(k).display !== "inline"'));
  assert.ok(script.includes('c.hangingPunctuation?.includes("last")'));
  assert.ok(script.includes("rg.setEnd(n, n.length - 1)"));
  assert.ok(script.includes("rg.getBoundingClientRect().right <= edge"));
});
