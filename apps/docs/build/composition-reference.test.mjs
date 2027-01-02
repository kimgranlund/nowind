import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { loadContracts, loadPatterns } from "../../../tooling/checks/contracts.mjs";
import { childIds } from "../../../packages/components/lib/render.mjs";
import { secondInstanceFor } from "./composition-reference.mjs";
import { compositionTree } from "./composition-tree.mjs";
import { composition_record, ITEMS } from "./templates.mjs";
import { markdown } from "./component-reference.mjs";

const read = file => readFileSync(file, "utf8");
const docs = name => read("apps/docs/docs/" + name);
const load = name => JSON.parse(read("packages/catalogs/dist/" + name + ".json"));
const families = { p: "pattern", b: "block", w: "widget" };
const entries = ITEMS.filter(([, prefix]) => families[prefix]);
const contracts = Object.fromEntries(loadContracts().map(({ contract }) => [contract.id, contract]));
const patterns = loadPatterns();

test("approved introductions and example notes reach both reference formats", () => {
  const metadata = JSON.parse(read("apps/docs/build/page-metadata.json"));
  for (const [entry, prefix] of entries) {
    const file = prefix + "-" + entry.slug;
    const { intro, exampleNote } = metadata[file + ".html"] ?? {};
    const html = docs(file + ".html").split("<main ")[1];
    const md = docs(file + ".md");
    if (intro) {
      assert.ok(html.split('<section id="example"')[0].includes(intro), file);
      assert.ok(md.split("## Example")[0].includes(intro), file);
    }
    const note = entry.exampleNote ?? exampleNote;
    if (note) {
      assert.ok(html.split('<section id="example"')[1].split('<section id="adapt"')[0].includes(note), file);
      assert.ok(md.split("## Example")[1].split("### Complete page")[0].includes(note), file);
    }
  }
});

test("composition pages share sections, copy and links with Markdown", () => {
  const search = new Set(JSON.parse(read("apps/docs/shared/search.json")).map(row => row[1]));
  assert.equal(entries.length, 55);
  for (const [c, prefix] of entries) {
    const r = composition_record(c, prefix);
    const html = docs(r.file + ".html"), md = docs(r.file + ".md");
    const ids = r.sections.map(s => s.id);
    assert.deepEqual([...html.matchAll(/<section id="([^"]+)" class="col-span-12 grid /g)].map(m => m[1]), ids, r.file);
    assert.deepEqual([...md.matchAll(/^<a id="([^"]+)"><\/a>\n## /gm)].map(m => m[1]), ids, r.file);
    assert.equal(md, markdown(r), r.file);
    assert.ok(html.includes('rel="alternate" type="text/markdown" href="' + r.file + '.md"'), r.file);
    for (const end of ["", ...ids.map(id => "#" + id)]) assert.ok(search.has("docs/" + r.file + ".html" + end), r.file + end);
    for (const slug of c.components) {
      const url = "c-" + slug + ".html#example";
      assert.ok(html.includes('href="' + url + '"') && md.includes("](" + url + ")"), url);
      assert.ok(docs(url.split("#")[0]).includes('<section id="example"'), url);
    }
    const copies = [...md.matchAll(/```html\n([\s\S]*?)\n```/g)].map(m => m[1]);
    assert.match(copies[0], /^<!doctype html>[\s\S]*nowind\.min\.css[\s\S]*<body>[\s\S]*<\/body>\n<\/html>$/);
    if (prefix === "w") {
      const frame = '<div data-example class="tier-product overflow-x-auto">';
      assert.ok(html.includes(frame), r.file);
      const preview = html.split(frame)[1].split("</div>\n<p")[0];
      for (const sample of [preview, copies[0].split("<body>")[1], ...copies.slice(1)]) {
        assert.ok(sample.trimStart().startsWith('<div class="flex flex-col gap-6">'), r.file);
        const cards = [...sample.matchAll(/<div class="flex flex-col gap-2 w-full [^"]+">\s*<span[^>]*>([^<]+)<\/span>/g)];
        assert.deepEqual(cards.map(m => m[1]), ["Small", "Medium", "Large"], r.file);
      }
      assert.doesNotMatch(md.replaceAll("../../packages/patterns/widgets/" + c.slug + ".json", "")
        .replaceAll("../../packages/catalogs/dist/nowind.catalog.json", ""), /__VERSION__|\.\.\/\.\.\/packages\//);
    } else assert.doesNotMatch(md, /__VERSION__|\.\.\/\.\.\/packages\//);
    assert.doesNotMatch(copies.join(""), /__VERSION__|\.\.\/\.\.\/packages\//);
    const names = copies.flatMap(source => [...source.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]));
    if (names.length) assert.equal(copies.length, 2, r.file);
    assert.equal(new Set(names).size, names.length, r.file);
  }
});

test("composition paths and dependencies match the catalog and agent index", () => {
  const catalog = load("nowind.catalog"), index = load("components.index"), manifest = load("components.manifest");
  const byId = (kind, id) => index.items.find(item => item.kind === kind && item.id === id);
  for (const [c, prefix] of entries) {
    const kind = families[prefix], folder = kind + "s", id = c.slug;
    const entry = byId(kind, id), built = catalog[folder][id];
    const item = manifest[folder].find(p => p.slug === id);
    assert.equal(entry.contract, folder + "/" + id + ".json");
    assert.equal(entry.surface, "#/" + folder + "/" + id);
    assert.equal(entry.docs, "site/docs/" + prefix + "-" + id + ".html");
    assert.equal(entry.docs, item.page);
    assert.deepEqual(entry.uses, item.components);
    for (const ext of ["html", "md"]) {
      const page = docs(prefix + "-" + id + "." + ext);
      const sourceURL = (prefix === "w" ? "../../packages/patterns/" : index.roots.contract[kind]) + entry.contract;
      const runtimeURL = prefix === "w" ? "../../packages/catalogs/dist/nowind.catalog.json" : index.roots.surface;
      for (const [label, url] of [["Editable source", sourceURL], ["A2UI catalog", runtimeURL]]) {
        assert.ok(page.includes(ext === "md" ? `[${label}](${url})` : `href="${url}"`), id + " " + label);
      }
      assert.ok(page.includes(entry.surface), id);
      if (prefix === "w") for (const size of ["small", "medium", "large"]) assert.ok(page.includes("sizes." + size), id);
    }
    const source = JSON.parse(read("packages/patterns/" + entry.contract));
    for (const size of source.sizes ? ["small", "medium", "large"] : [null]) {
      const { tree, data, parts, embeds } = compositionTree(source, { contracts, patterns, size });
      assert.deepEqual(embeds.map(e => e.pattern), c.patterns ?? []);
      for (const embed of embeds) {
        assert.ok(docs(prefix + "-" + id + ".md").includes("](p-" + embed.pattern + ".html#example)"));
      }
      assert.deepEqual(data, built.data);
      assert.deepEqual(tree.map(({ component, ...node }) => ({ ...node, component: contracts[component].a2ui.name })), (size ? built.sizes[size] : built).components, id);
      const ids = [];
      function walk(node) {
        ids.push(node.id);
        for (const ref of childIds(node)) walk(tree.find(n => n.id === ref));
      }
      walk(tree.find(n => n.id === "root"));
      assert.deepEqual(parts.map(part => part.id), ids, id);
      const md = docs(prefix + "-" + id + ".md");
      for (const part of parts) {
        const agent = byId("component", part.component);
        assert.equal(agent.docs, part.slug ? "site/docs/c-" + part.slug + ".html" : undefined);
        assert.ok(md.includes("`" + part.path.join(" / ") + "`"), id);
        if (part.slug) assert.ok(md.includes("](c-" + part.slug + ".html#example)"), id);
        for (const [key, value] of Object.entries(part.defaults)) {
          assert.deepEqual(catalog.components[agent.a2ui].properties[key].default, value);
        }
      }
    }
  }
});

test("table cells retain slot identity and distinguish overrides from defaults", () => {
  const { parts } = compositionTree(patterns["bulk-actions"], { contracts });
  const pick = parts.find(p => p.id === "pick-2");
  assert.deepEqual(pick.path, ["root", "folders", "pick-2"]);
  assert.equal(pick.slot, "rows[1][0].child");
  assert.equal(pick.slug, "form-controls");
  assert.equal(pick.overrides.checked, true);
  assert.equal(parts.find(p => p.id === "pick-3").overrides.checked, undefined);
  const { dependencies } = compositionTree(patterns["sign-in"], { contracts });
  assert.equal(dependencies.find(d => d.component === "button").count, 6);
});

test("block embeds preserve overrides, omissions and local data", () => {
  const block = slug => compositionTree(JSON.parse(read("packages/patterns/blocks/" + slug + ".json")), { contracts, patterns });
  const dashboard = block("dashboard");
  assert.deepEqual(dashboard.embeds[0].omitted.sort(), ["crumbs", "more", "share"]);
  assert.equal(dashboard.parts.find(p => p.id === "header-title").props.text, "Overview");
  const md = docs("b-dashboard.md");
  assert.match(md, /Omitted · crumbs, share, more/);
  assert.match(md, /title.text = "Overview"/);
  const feature = block("feature-section").parts.find(p => p.id === "features");
  assert.equal(feature.component, "grid");
  assert.ok(!("align" in feature.props));
  const signup = block("call-to-action");
  assert.equal(signup.parts.find(p => p.id === "news-email").props.value.path, "/news/email");
  assert.equal(signup.data.news.email, "");
});

test("App shell wires Message actions in the preview and both copies", () => {
  const [shell] = entries.find(([c, prefix]) => prefix === "b" && c.slug === "app-shell");
  const { html, markdown } = composition_record(shell, "b").sections.find(s => s.id === "example");
  const copies = [...markdown.matchAll(/\x60{3}html\n([\s\S]*?)\n\x60{3}/g)].map(m => m[1]);
  assert.equal(copies.length, 2);
  assert.ok(html.includes(shell.html));
  for (const source of [shell.html, ...copies]) {
    assert.match(source, /role="toolbar" aria-label="Message actions"/);
    assert.match(source, /document\.currentScript\.previousElementSibling.*function agentToolbar/);
    assert.doesNotMatch(source, /controls\(document\)/);
  }
});

test("second copies keep local references and radio groups separate", () => {
  const source = '<section id="options"><label for="annual">Annual</label><input id="annual" type="radio" name="plan" aria-describedby="options external"><input name="email"><a href="#options">Plans</a><button popovertarget="options">Show</button></section>';
  const isolate = secondInstanceFor(source);
  assert.equal(isolate(source), '<section id="second-options"><label for="second-annual">Annual</label><input id="second-annual" type="radio" name="second-plan" aria-describedby="second-options external"><input name="email"><a href="#second-options">Plans</a><button popovertarget="second-options">Show</button></section>');
});

test("copied commands and descriptions resolve local IDs across whitespace", () => {
  const source = `<dialog id="open"></dialog><span id="info"></span>
    <button commandfor="open" aria-details="info" aria-errormessage="info" aria-labelledby="info\toutside\n  open"></button>
    <table><tr><th id="row"></th><td headers="outside\r\nrow"></td></tr></table>`;
  const isolate = secondInstanceFor(source);
  const copy = isolate(source);
  assert.equal(copy, source.replace(/\b(open|info|row)\b/g, "second-$1"));
  assert.equal(isolate(copy), copy);
});

test("copied inputs preserve attribute case and unquoted values", () => {
  const source = `<LABEL For = Choice></LABEL><INPUT NAME=Plan Id=Choice TYPE = RaDiO>
    <a HREF=#Choice ARIA-controls='Choice choice'></a><input title='sample type="radio"' name=other>`;
  const isolate = secondInstanceFor(source);
  const copy = isolate(source);
  assert.equal(copy, source.replace(/Choice|Plan/g, "second-$&"));
  assert.equal(isolate(copy), copy);
});

test("copied CSS and SVG URLs point to local definitions", () => {
  const source = `<svg><defs><linearGradient id="paint"/></defs>
    <path fill="url(#paint)" stroke="url(#outside)" style="filter:URL( '#paint' );--sample:'url(#paint)'" />
    <style>.mark { fill: url("#paint"); stroke: url(other.svg#paint) } /* url(#paint) */</style></svg>
    <p title="url(#paint)">url(#paint)</p>`;
  const isolate = secondInstanceFor(source);
  const copy = isolate(source);
  assert.equal(copy, source.replace('id="paint"', 'id="second-paint"').replace('url(#paint)', 'url(#second-paint)')
    .replace("'#paint'", "'#second-paint'").replace('"#paint"', '"#second-paint"'));
  assert.equal(isolate(copy), copy);
});

test("copies keep flow targets, named maps and disclosure groups local", () => {
  const source = '<p aria-flowto="step\toutside"></p><p id="step"></p>' +
    '<img usemap="#plan"><map name="plan"></map><input name="plan">' +
    '<map id="map-id" name="map-id"></map><object USEMAP=#map-id></object>' +
    '<img usemap="#step"><img usemap="other.html#plan"><img usemap="#">' +
    '<details name=days></details><DETAILS Name="days"></DETAILS><details name=""></details>';
  const isolate = secondInstanceFor(source);
  const copy = isolate(source);
  assert.equal(copy, '<p aria-flowto="second-step\toutside"></p><p id="second-step"></p>' +
    '<img usemap="#second-plan"><map name="second-plan"></map><input name="plan">' +
    '<map id="second-map-id" name="second-map-id"></map><object USEMAP=#second-map-id></object>' +
    '<img usemap="#step"><img usemap="other.html#plan"><img usemap="#">' +
    '<details name=second-days></details><DETAILS Name="second-days"></DETAILS><details name=""></details>');
  assert.equal(isolate(copy), copy);
});

test("copies preserve encoded quotes around local fragment URLs", () => {
  const source = '<svg><filter id="blur"></filter><path filter="url(&quot;#blur&quot;)" ' +
    'style="filter: URL( &#x27;#blur&#39; ); --sample: &quot;url(#blur)&quot;; mask: url(&quot;external.svg#blur&quot;)" /></svg>';
  const isolate = secondInstanceFor(source);
  const copy = isolate(source);
  assert.equal(copy, source.replace('id="blur"', 'id="second-blur"')
    .replace('&quot;#blur', '&quot;#second-blur').replace('&#x27;#blur', '&#x27;#second-blur'));
  assert.equal(isolate(copy), copy);
});

test("copies isolate CSS ID selectors without changing colors or literal hashes", () => {
  const source = '<section id="abc"><i id="dot.one"></i><i id="second-abc"></i></section>' +
    '<style>/* #abc { */ #abc:is(#outside, #abc), #dot\\.one { color: #abc; content: "#abc {"; fill: url(#abc) }' +
    '@supports (color: #abc) { @media screen { [title="#abc"] > #abc { --ink: #abc } } }</style>';
  const isolate = secondInstanceFor(source);
  const copy = isolate(source);
  assert.equal(copy, '<section id="second2-abc"><i id="second2-dot.one"></i><i id="second2-second-abc"></i></section>' +
    '<style>/* #abc { */ #second2-abc:is(#outside, #second2-abc), #second2-dot\\.one { color: #abc; content: "#abc {"; fill: url(#second2-abc) }' +
    '@supports (color: #abc) { @media screen { [title="#abc"] > #second2-abc { --ink: #abc } } }</style>');
  assert.equal(isolate(copy), copy);
});

test("second copies isolate CSS anchor names beyond Docs widgets", () => {
  const source = '<i style="--anchor:--pin"></i><span style="--x: 5%; --anchor: --pin; --anchor-color: --ink">--anchor: --pin</span>';
  const isolate = secondInstanceFor(source);
  assert.equal(isolate(source),
    '<i style="--anchor:--second-pin"></i><span style="--x: 5%; --anchor: --second-pin; --anchor-color: --ink">--anchor: --pin</span>');
});

test("anchor isolation handles either quote style and leaves isolated names alone", () => {
  const source = `<i style='--anchor:--pin'></i><b style="--x: 1; --anchor: --pin"></b><code>--anchor: --pin</code>`;
  const isolate = secondInstanceFor(source);
  const copy = isolate(source);
  assert.equal(copy, `<i style='--anchor:--second-pin'></i><b style="--x: 1; --anchor: --second-pin"></b><code>--anchor: --pin</code>`);
  assert.equal(isolate(copy), copy);
});

test("copies isolate authored second-prefixed anchors without rewriting code or labels", () => {
  const text = `<code>&lt;i style='--anchor:--pin'&gt;</code><b title="example style='--anchor:--pin'">label</b>`;
  const script = `<script>const sample = "<i style='--anchor:--pin'>";</script>`;
  const source = `<i style="--anchor:--pin"></i><b title="Keep data-nw-anchor-copy here" style='--anchor:--second-pin'></b><em style="--anchor:--pin"></em>`;
  const isolate = secondInstanceFor(text + script + source);
  const copy = isolate(text + script + source);
  assert.ok(copy.startsWith(text + script));
  const names = [...copy.slice((text + script).length).matchAll(/--anchor:(--[\w-]+)/g)].map(m => m[1]);
  assert.equal(names.length, 3);
  assert.equal(names[0], names[2]);
  assert.notEqual(names[0], names[1]);
  assert.ok(names.every(name => name !== "--pin" && name !== "--second-pin"));
  assert.equal(isolate(copy), copy);
});

test("copy prefixes ignore prose and preserve SVG and empty fragment links", () => {
  const source = '<p id="">second-hand</p><svg><path id="pin"/><use xlink:href="#pin"/></svg><a href="#">Top</a>';
  const isolate = secondInstanceFor(source);
  const copy = isolate(source);
  assert.equal(copy, source.replaceAll("pin", "second-pin"));
  assert.equal(isolate(copy), copy);
});

test("second copies update textarea targets without rewriting the sample inside", () => {
  const text = '<i id="sample" style="--anchor:--pin">';
  const source = '<label for="sample">Code</label><textarea title="x > y" id="sample">' + text + '</textarea>';
  const isolate = secondInstanceFor(source);
  assert.equal(isolate(source), '<label for="second-sample">Code</label><textarea title="x > y" id="second-sample">' + text + '</textarea>');
});

test("authored marker attributes do not bypass anchor isolation", () => {
  const source = '<i data-nw-anchor-copy style="--anchor:--pin"></i><path style="--anchor:--pin" data-nw-anchor-copy/>';
  const isolate = secondInstanceFor(source);
  const copy = isolate(source);
  assert.equal(copy, source.replaceAll("--pin", "--second-pin"));
  assert.equal(isolate(copy), copy);
});

test("self-closing anchors stay isolated on a second pass and publish without metadata", () => {
  const source = '<path style="--anchor:--pin"/><use style="--anchor:--pin" />';
  const isolate = secondInstanceFor(source);
  const copy = isolate(source);
  assert.equal(isolate(copy), copy);
  for (const input of [source, copy]) {
    assert.equal(isolate(input), source.replaceAll("--pin", "--second-pin"));
  }
  for (const slug of ["metric", "stocks"]) {
    for (const ext of ["md", "html"]) {
      const page = docs("w-" + slug + "." + ext);
      assert.match(page, /--anchor: --second-/);
      assert.doesNotMatch(page, /data-nw-anchor-copy/);
    }
  }
});

test("copied widgets isolate their radio groups, tooltip targets and CSS anchors", () => {
  for (const [c, prefix] of entries) {
    const isolate = secondInstanceFor(c.html);
    const copy = isolate(c.html);
    assert.equal(isolate(copy), copy, c.slug);
    if (prefix !== "w") continue;
    const md = docs("w-" + c.slug + ".md");
    const [first, second] = [...md.matchAll(/```html\n([\s\S]*?)\n```/g)].map(m => m[1]);
    for (const size of ["Small", "Medium", "Large"]) assert.ok(md.includes("#### " + size));
    for (const [, id] of first.matchAll(/interestfor="([^"]+)"/g)) {
      assert.ok(second.includes('interestfor="second-' + id + '"'));
      assert.ok(second.includes('id="second-' + id + '"'));
    }
    for (const [, name] of first.matchAll(/--anchor: --([\w-]+)/g)) {
      assert.ok(second.includes("--anchor: --second-" + name));
      assert.ok(!second.includes("--anchor: --" + name));
    }
    for (const [, name] of first.matchAll(/<input[^>]* name="([^"]+)"/g)) {
      assert.ok(second.includes('name="second-' + name + '"'));
    }
  }
});

test("large Metric separates the average from the top tick", () => {
  const tree = JSON.parse(read("packages/patterns/widgets/metric.json")).sizes.large.tree;
  const bars = tree.find(p => p.id === "bars");
  const series = tree.find(p => p.children?.includes("bars") && p.children.includes("fig"));
  assert.equal(series?.component, "column");
  assert.equal(series.gap, "sm");
  const preview = docs("w-metric.html").split('aria-labelledby="doc-metric-large-root-title"')[1];
  assert.ok(preview.includes('<div class="flex flex-col gap-4" data-nw-layout="column"><div class="flex flex-col gap-0 px-6" data-nw-layout="column">'));
  assert.equal(bars.reference, bars.data.reduce((sum, d) => sum + d.value, 0) / bars.data.length);
});

test("copied image maps match names by decoded value and preserve source spelling", () => {
  const source = '<map name="plan&amp;view"></map><img usemap="#plan&#38;view"><img usemap="#plan&amp;#38;view">';
  const isolate = secondInstanceFor(source);
  const copy = isolate(source);
  assert.equal(copy, '<map name="second-plan&amp;view"></map><img usemap="#second-plan&#38;view"><img usemap="#plan&amp;#38;view">');
  assert.equal(isolate(copy), copy);
});

test("continued CSS strings keep literal selectors and URLs", () => {
  for (const newline of ["\n", "\r\n", "\f"]) {
    const text = 'content: "Line\\' + newline + '#ink { url(#ink)";';
    const source = '<i id="ink"></i><style>#ink::after { ' + text + ' } #ink { color: red }</style>';
    assert.equal(secondInstanceFor(source)(source), '<i id="second-ink"></i><style>#second-ink::after { ' + text + ' } #second-ink { color: red }</style>');
  }
});

test("selectors and references match decoded IDs without decoding style text as HTML", () => {
  const source = '<i id="paint&amp;tone"></i><a href="#paint&#x26;tone"></a>' +
    '<style>#paint\\&tone { color: red } #paint\\&amp\\;tone { color: blue }</style>';
  const isolate = secondInstanceFor(source);
  const copy = isolate(source);
  assert.equal(copy, '<i id="second-paint&amp;tone"></i><a href="#second-paint&#x26;tone"></a>' +
    '<style>#second-paint\\&tone { color: red } #paint\\&amp\\;tone { color: blue }</style>');
  assert.equal(isolate(copy), copy);
});

test("SVG attribute URLs accept omitted quote terminators at HTML boundaries", () => {
  const source = '<svg><filter id="glow"></filter><path filter="url(&quot#glow&quot;)" style="filter:url(&#34#glow&#x22)" /></svg>';
  const isolate = secondInstanceFor(source);
  const copy = isolate(source);
  assert.equal(copy, source.replace('id="glow"', 'id="second-glow"').replaceAll('#glow', '#second-glow'));
  assert.equal(isolate(copy), copy);
});

test("external CSS URLs keep hashes and braces when a selector matches the fragment", () => {
  for (const url of ["url(icons.svg#mark{dark})", "url(/icons/\\73 heet.svg#mark{dark})", "url(data:text/plain,\\61 #mark{literal})", "\\75rl(icons.svg#mark{dark})", "U\\52 L(icons.svg#mark{dark})", "URL(icons\\).svg#mark{dark})", 'url("icons.svg#mark{dark}")']) {
    const source = '<i id="mark"></i><style>#mark { list-style-image: ' + url + '; filter: url(#mark) } #mark { color: red }</style>';
    const isolate = secondInstanceFor(source);
    const copy = isolate(source);
    assert.equal(copy, '<i id="second-mark"></i><style>#second-mark { list-style-image: ' + url + '; filter: url(#second-mark) } #second-mark { color: red }</style>');
    assert.equal(isolate(copy), copy);
  }
});

test("CSS hex escapes consume CRLF as a single terminator", () => {
  for (const space of ["\r\n", "\n", "\r", "\f", " ", "\t"]) {
    const selector = "icon-\\32" + space + "x";
    const source = '<i id="icon-2x"></i><style>#' + selector + ' { font-weight: 700 }</style>';
    assert.equal(secondInstanceFor(source)(source), '<i id="second-icon-2x"></i><style>#second-' + selector + ' { font-weight: 700 }</style>');
  }
});

test("named HTML references resolve in image maps and selectors without changing their spelling", () => {
  const source = '<i id="field&colon;label"></i><a href="#field:label"></a><style>#field\\:label { color: red }</style>';
  assert.equal(secondInstanceFor(source)(source), '<i id="second-field&colon;label"></i><a href="#second-field:label"></a><style>#second-field\\:label { color: red }</style>');
  for (const [name, ref] of [["caf&eacute;", "caf&#233;"], ["caf&eacute", "café"], ["&euro;", "&#128;"], ["&NotEqualTilde;", "&#8770;&#824;"]]) {
    const original = '<map name="' + name + '"></map><img usemap="&num;' + ref + '">';
    const isolate = secondInstanceFor(original);
    const copy = isolate(original);
    assert.equal(copy, '<map name="second-' + name + '"></map><img usemap="&num;second-' + ref + '">');
    assert.equal(isolate(copy), copy);
  }
  const unrelated = '<map name="&amp;="></map><img usemap="#&amp="><img usemap="#&unknown;">';
  assert.equal(secondInstanceFor(unrelated)(unrelated), unrelated.replace('name="', 'name="second-'));
});

test("CSS custom property blocks keep hashes while nested selectors still resolve", () => {
  for (const value of ["#abc { active }", "(#abc { active })", "{ #abc { color: #abc; } }"]) {
    const data = "--sample /* note */ : " + value;
    const source = '<i id="abc"></i><style>#abc { ' + data + '; & #abc { color: #abc } } #abc { ' + data + ' }</style>';
    const isolate = secondInstanceFor(source);
    const copy = isolate(source);
    assert.equal(copy, '<i id="second-abc"></i><style>#second-abc { ' + data + '; & #second-abc { color: #abc } } #second-abc { ' + data + ' }</style>');
    assert.equal(isolate(copy), copy);
  }
});

test("CSS URLs resolve encoded local fragments and quoted parentheses", () => {
  const escaped = '<i id="paint" style="fill: url(\\23 paint); stroke: url(#\\70 aint )"></i>';
  assert.equal(secondInstanceFor(escaped)(escaped), '<i id="second-paint" style="fill: url(\\23 second-paint); stroke: url(#second-\\70 aint )"></i>');
  const source = '<svg><filter id="soft(1)"/><path filter="url(&quot;#soft(1)&quot;)"/></svg>' +
    '<i id="mark"></i><style>#mark { fill: \\75rl(#ma%72k); stroke: url(other.svg#ma%72k) }</style>';
  const copy = secondInstanceFor(source)(source);
  assert.equal(copy, '<svg><filter id="second-soft(1)"/><path filter="url(&quot;#second-soft(1)&quot;)"/></svg>' +
    '<i id="second-mark"></i><style>#second-mark { fill: \\75rl(#second-ma%72k); stroke: url(other.svg#ma%72k) }</style>');
});

test("at-rule conditions preserve custom property data before real selectors", () => {
  for (const rule of ["@container style", "@supports "]) {
    const condition = rule + "(--theme: { #paint { dark } })";
    const source = '<i id="paint"></i><style>' + condition + ' { #paint { opacity: .5 } }</style>';
    assert.equal(secondInstanceFor(source)(source), '<i id="second-paint"></i><style>' + condition + ' { #second-paint { opacity: .5 } }</style>');
  }
  const url = 'url("#pa\\\nint")';
  const source = '<i id="paint"></i><style>i { fill: ' + url + ' }</style>';
  assert.equal(secondInstanceFor(source)(source), source.replace('id="paint"', 'id="second-paint"').replace('#pa', '#second-pa'));
});
