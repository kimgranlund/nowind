// The approved examples and their discovery copy, as served by the Pages stage.
// Run with node tooling/build/surfaces.test.mjs after npm run build.
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { realpathSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { execFileSync } from "node:child_process";
import { publicationErrors } from "../checks/links.mjs";
import { projectSource } from "../../apps/playground/playground-agent.mjs";
import { stage } from "./pages.mjs";
import { PACKAGES } from "./packages.mjs";
import { component_page, kind_index } from "../../apps/docs/build/templates.mjs";
import { loadContracts } from "../checks/contracts.mjs";
import { render, renderTree } from "../../packages/components/lib/render.mjs";
import { WITHOUT_CAP } from "../../apps/docs/build/home.mjs";

// A deterministic stand-in keeps unit checks browser-free. The Pages workflow renders and compares the real PNG.
const testCard = (_dir, html) => Buffer.from(html);
let out;
function stagedRoot() {
  if (!out) {
    const dir = mkdtempSync(join(tmpdir(), "nowind-pages-check-"));
    try {
      stage(dir, ".", testCard);
      out = dir;
    } catch (error) {
      rmSync(dir, { recursive: true, force: true });
      throw error;
    }
  }
  return out;
}
function read(path) {
  return readFileSync(join(stagedRoot(), path), "utf8");
}
after(() => { if (out) rmSync(out, { recursive: true, force: true }); });
const docs = (slug) => read(`site/docs/${slug}.html`);
function head(html, title, description) {
  assert.deepEqual([...html.matchAll(/<title>(.*?)<\/title>/gs)].map((m) => m[1]), [title]);
  assert.deepEqual([...html.matchAll(/<meta name="description" content="([^"]*)">/g)].map((m) => m[1]), [description]);
}

function installPacks(t, packages) {
  const app = realpathSync(mkdtempSync(join(tmpdir(), "nowind-indexes-")));
  t.after(() => rmSync(app, { recursive: true, force: true }));
  writeFileSync(join(app, "package.json"), JSON.stringify({ name: "index-consumer", private: true }));
  const npm = (cwd, ...args) => execFileSync(process.platform === "win32" ? "npm.cmd" : "npm",
    [...args, "--offline", "--ignore-scripts"], { cwd, encoding: "utf8", stdio: "pipe" });
  const tarballs = packages.map(dir => {
    const [pack] = JSON.parse(npm(join("packages", dir), "pack", "--json", "--pack-destination", app));
    return join(app, pack.filename);
  });
  npm(app, "install", "--no-audit", "--no-fund", ...tarballs);
  const require = createRequire(join(app, "consumer.cjs"));
  return { app, require };
}

// Use the installed export targets as the inventory, independent of packStyles.
test("packed CSS agrees with the class, recipe and agent guides", t => {
  const { app, require } = installPacks(t, ["core", "tools", "nowind-ui"]);
  const examples = { scope: { pack: "core" }, "p-surface": { pack: "roles" }, btn: { pack: "recipes" } };
  const version = require("nowind-ui/package.json").version;
  const urls = {};
  for (const [dir, name] of [["core", "@nowind-ui/core"], ["nowind-ui", "nowind-ui"]]) {
    const root = join(app, "node_modules", name);
    const pkg = require(name + "/package.json");
    const files = {};
    for (const pack of ["core", "roles", "recipes"]) {
      const file = pkg.exports["./" + pack + ".css"].slice(2);
      files[pack] = file;
      urls[pack] = "https://cdn.jsdelivr.net/npm/nowind-ui@" + version + "/" + file;
      const path = require.resolve(name + "/" + pack + ".css");
      assert.equal(path, join(root, file));
      const css = readFileSync(path, "utf8");
      assert.ok(css === read("packages/" + dir + "/" + file), name + "/" + file);
      for (const [cls, expected] of Object.entries(examples)) {
        const selector = new RegExp("\\." + cls + "(?=[\\s,{:)])");
        assert.equal(selector.test(css), expected.pack === pack, file + " ." + cls);
      }
    }
    const manifest = key => {
      const path = "dist/manifests/" + key + ".manifest.json";
      const json = readFileSync(join(root, path), "utf8");
      assert.ok(json === read("packages/" + dir + "/" + path), path);
      assert.doesNotMatch(json, /nowind\.(roles|recipes)\.css/);
      return JSON.parse(json);
    };
    const classes = manifest("classes"), recipes = manifest("nowind.recipes"), utilities = manifest("nowind");
    const { linked } = manifest("theme.geometry");
    const installed = path => JSON.parse(readFileSync(join(root, path), "utf8"));
    const registry = installed("dist/manifests/tokens.registry.json");
    assert.deepEqual(registry.themes.spacing, linked);
    assert.deepEqual(JSON.parse(read("packages/catalogs/dist/components.manifest.json")).linked, linked);
    assert.ok(installed("agents.json").rules.some(rule => rule.includes('data-spacing="linked"')));
    const search = JSON.parse(read("site/shared/search.json"));
    const reference = read("site/docs/reference.html");
    assert.ok(reference.includes('id="linked"'));
    for (const role of linked.roles) {
      assert.ok(reference.includes(role.token), role.token);
      assert.ok(search.some(([title, url]) => title.includes(role.token) && url === "docs/reference.html#linked"), role.token);
      const record = registry.tokens.find(t => t.token === role.token);
      assert.equal(record.linked.term, role.term);
      assert.equal(record.linked.change, role.change);
    }
    assert.deepEqual(classes.stylesheets, files);
    assert.deepEqual(utilities.setup.stylesheets, files);
    assert.deepEqual(utilities.setup.link, [files.core]);
    assert.equal(recipes.stylesheet, files.recipes);
    assert.ok(recipes.description.includes(files.recipes));
    assert.ok(recipes.classes.some(c => c.class === "btn"));
    assert.ok(recipes.classes.every(c => c.pack === "recipes"));
    const roles = new Set(utilities.packs.roles);
    for (const c of classes.classes) assert.equal(c.pack, roles.has(c.class) ? "roles" : "core", c.class);
    for (const cls of ["scope", "p-surface"]) {
      const entry = classes.classes.find(c => c.class === cls);
      assert.equal(entry.role, true);
      assert.equal(entry.pack, examples[cls].pack);
    }
  }
  const link = url => '<link rel="stylesheet" href="' + url + '">';
  const lines = [urls.core, urls.roles, urls.recipes].map(link);
  const readme = readFileSync(join(app, "node_modules/nowind-ui/README.md"), "utf8");
  assert.ok(readme.includes(lines.join("\n") + '\n\n<div class="scope p-surface">'));
  const code = slug => docs(slug).replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&quot;", '"');
  assert.ok(code("roles").includes(lines[1]));
  assert.ok(code("recipes").includes(lines[0] + "\n" + lines[2]));
  const catalog = JSON.parse(read("packages/catalogs/dist/components.manifest.json"));
  assert.ok(catalog.description.includes(new URL(urls.recipes).pathname.split("/").pop()));
  for (const { dir } of PACKAGES) {
    const { load, page } = JSON.parse(read("packages/" + dir + "/agents.json"));
    assert.equal(load.css, urls.core);
    assert.deepEqual(load.packs, { roles: urls.roles, recipes: urls.recipes });
    assert.deepEqual(load.examples, examples);
    assert.ok(page.includes(lines[0]));
    const guide = read("packages/" + dir + "/llms.txt");
    assert.ok(guide.includes(lines[0]));
    assert.ok(guide.includes("For pack=roles (p-surface), add " + urls.roles));
    assert.ok(guide.includes("For pack=recipes (btn), add " + urls.recipes));
    assert.doesNotMatch(guide + page, /nowind\.(roles|recipes)\.css/);
  }
  for (const project of ["agent-chat", "studio"]) {
    const context = JSON.parse(read("site/playground/" + project + "/context.json"));
    const source = context.sources.find(s => s.projection === "classes");
    const { text, cut } = projectSource(source, source.files.map(read));
    assert.equal(cut, false);
    for (const [cls, { pack }] of Object.entries(examples))
      assert.ok(text.includes(cls === "btn" ? "btn needs pack=recipes" : "." + cls + " (role) pack=" + pack + " {"), project + " " + cls);
  }
});

// Compare the two installed indexes with Pages. Source directories supply the expected
// inventory only. Resolve every consumer path, schema and validator from the tarballs.
test("packed indexes resolve package paths and shared schemas on npm and Pages", async t => {
  const packages = ["components", "patterns"];
  const { app, require } = installPacks(t, packages);
  const { validate } = await import(pathToFileURL(require.resolve("@nowind-ui/components/lib/schema.mjs")));
  const version = JSON.parse(read("packages/core/package.json")).version;
  const componentPackage = "@nowind-ui/components";
  const keys = ["components", "patterns", "blocks", "widgets"];
  for (const dir of packages) {
    const name = "@nowind-ui/" + dir;
    const indexFile = require.resolve(name + "/index.json");
    const root = join(app, "node_modules", name);
    assert.equal(indexFile, join(root, "dist/index.json"));
    const index = require(indexFile);
    const pkg = require(name + "/package.json");
    assert.deepEqual(index, JSON.parse(read("packages/" + dir + "/dist/index.json")));
    assert.equal(index.package, name);
    assert.equal(index.version, version);
    assert.equal(pkg.version, version);
    const base = new URL(index.base, pathToFileURL(indexFile));
    assert.equal(base.href, pathToFileURL(root + "/").href);
    const folders = dir === "components" ? keys.slice(0, 1) : keys.slice(1);
    const fields = [...folders.map(f => f + "[].file"), "schemas[]"];
    const files = (folder, ext) => readdirSync(join("packages", dir, folder))
      .filter(f => f.endsWith(ext)).map(f => folder + "/" + f).sort();
    const paths = [...index.schemas];
    assert.deepEqual(index.schemas, files("schema", ".schema.json"));
    if (dir === "components") {
      fields.push("modules[]", "types", "icons");
      assert.deepEqual(index.modules, files("lib", ".mjs"));
      assert.equal(index.types, "dist/types.d.ts");
      assert.equal(index.icons, "dist/icons/index.js");
      paths.push(...index.modules, index.types, index.icons);
    }
    assert.deepEqual(index.pathFields, fields);
    for (const folder of folders) {
      const rows = index[folder].map(x => x.file);
      assert.deepEqual(rows.sort(), files(folder, ".json"));
      paths.push(...rows);
    }
    for (const path of paths) {
      const url = new URL(path, base);
      const specifier = index.npmOverrides?.[path] ?? name + "/" + path;
      assert.equal(pathToFileURL(require.resolve(specifier)).href, url.href, specifier);
      assert.equal(readFileSync(url, "utf8"), read("packages/" + dir + "/" + path), path);
    }
    const registry = Object.fromEntries(index.schemas.map(path => [basename(path), require(name + "/" + path)]));
    if (dir === "patterns") {
      assert.equal(pkg.dependencies[componentPackage], version);
      const shared = index.schemaDependencies["common.schema.json"];
      assert.deepEqual(shared, {
        package: componentPackage, version, npm: componentPackage + "/schema/common.schema.json",
        url: `https://cdn.jsdelivr.net/npm/${componentPackage}@${version}/schema/common.schema.json`,
      });
      registry["common.schema.json"] = require(shared.npm);
    }
    for (const folder of folders) for (const row of index[folder]) {
      const source = require(name + "/" + row.file);
      assert.equal(source.id, row.id);
      assert.equal(row.file, folder + "/" + row.id + ".json");
      const schema = registry[folder.slice(0, -1) + ".schema.json"];
      const errors = [];
      validate(source, schema, row.file, errors, "", schema, registry);
      assert.deepEqual(errors, [], row.file);
    }
  }
});

test("calendar pages identify distinct examples", () => {
  head(docs("c-calendar"), "Choose a date · Nowind", "See how a calendar marks today with aria-current and the selected day with aria-pressed.");
  head(docs("w-calendar"), "Calendar widget · Nowind", "Compare three calendar sizes. The smallest shows today’s date, the next lists events and the largest shows the month.");
});

test("calendar identifies the static days", () => {
  const html = docs("c-calendar").split('<section id="example"')[1].split("</section>")[0];
  assert.match(html, /March 3, 2027 as today/);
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

test("calendar browser titles stay out of navigation and the agent chooser", () => {
  const rows = JSON.parse(read("site/shared/search.json"));
  assert.equal(rows.find(([, url, kind]) => url === "docs/c-calendar.html" && kind === "Page")[0], "Calendar");
  assert.doesNotMatch(docs("c-date-time-field"), />Choose a date</);
  const { items } = JSON.parse(read("packages/catalogs/dist/components.index.json"));
  for (const [kind, id] of [["component", "calendar"], ["widget", "calendar"], ["block", "dashboard"], ["component", "textarea"]]) {
    const item = items.find((x) => x.kind === kind && x.id === id);
    assert.ok(item?.purpose);
    assert.doesNotMatch(item.purpose, /^(See how|Compare three|Set the height)/);
  }
});

test("publication checks reject altered pages, sitemap, agent files and share image", () => {
  read("index.html");
  const errors = () => publicationErrors(out, ".", testCard);
  assert.deepEqual(errors(), []);
  const changes = [
    ["index.html", (s) => s.replace("google-site-verification", "missing")],
    ["site/docs/c-button.html", (s) => s.replace('rel="canonical"', 'rel="alternate"')],
    ["site/playground/studio/canvas.html", (s) => s.replace("noindex", "index")],
    ["sitemap.xml", (s) => s.replace("</urlset>", "<url><loc>private</loc></url></urlset>")],
    ["packages/core/agents.json", () => "{}"],
    ["nowind-share.png", () => "wrong image"],
  ];
  const originals = changes.map(([path]) => read(path));
  try {
    changes.forEach(([path, change], i) => writeFileSync(join(out, path), change(originals[i])));
    const findings = errors();
    for (const [path] of changes) assert.ok(findings.some((f) => f.startsWith(path + ":")), path);
  } finally {
    changes.forEach(([path], i) => writeFileSync(join(out, path), originals[i]));
  }
});

test("docs share the product header actions and one control row", () => {
  const pages = ["index.html", "site/docs/colour.html", "site/components.html", "site/playground/studio/index.html"];
  let actions;
  for (const path of pages) {
    const top = read(path).split("<!--nowind:top-->").at(-1).split("<!--/nowind:top-->")[0];
    const header = top.match(/<header [^>]*>[\s\S]*?<\/header>/)?.[0];
    assert.ok(header, path);
    const home = header.match(/data-home-brand href="([^"]+)"/)?.[1];
    assert.equal(home, "../".repeat(path.split("/").length - 1) || "./", path);
    assert.match(header, /aria-label="NOWIND"/);
    assert.deepEqual([...header.matchAll(/>([^<]+)<\/a>/g)].map(m => m[1]), ["Docs", "Components", "Patterns", "Playground"]);
    assert.equal(top.match(/data-search-open/g)?.length, 1, path);
    assert.equal(top.match(/href="[^"]*docs\/site-map\.html"|href="site-map\.html"/g)?.length, 1, path);
    const controls = header.split("</nav>")[1];
    assert.deepEqual([...controls.matchAll(/aria-label="([^"]+)"/g)].map(m => m[1]), ["Site map", "Search", "Display settings", "Nowind on GitHub"]);
    assert.equal(controls.match(/\bsize-8 p-0 rounded-sm\b/g)?.length, 4, path);
    // The one address in them that depends on the page.
    const same = controls.replace(/href="[^"]*site-map\.html"/, 'href="site-map.html"');
    actions ??= same;
    assert.equal(same, actions, path);
  }
});

function docFiles() {
  return readdirSync(join(stagedRoot(), "site/docs")).filter(f => f.endsWith(".html"));
}

function checkSections() {
  const version = JSON.parse(read("packages/core/package.json")).version;
  const css = read("packages/core/dist/nowind.min.css");
  const generated = docFiles().map(f => "site/docs/" + f);
  assert.ok(generated.includes("site/docs/guide.html"));
  const hand = readdirSync(join(stagedRoot(), "site")).filter(f => f.endsWith(".html")).map(f => "site/" + f);
  for (const path of [...generated, ...hand]) {
    const html = read(path);
    const nav = html.match(/<nav\b[^>]*\saria-label="On this page"[^>]*>([\s\S]*?)<\/nav>/)?.[1];
    const built = path.startsWith("site/docs/");
    if (built) assert.match(html, /<main [^>]*data-reading>/, path);
    if (!built && nav === undefined && !["site/components.html", "site/utilities.html", "site/specimen.html"].includes(path)) continue;
    assert.ok(nav, path);
    // Specimen builds its links and sections together in the browser.
    if (path === "site/specimen.html" && !nav.includes("href=")) continue;
    const targets = [...nav.matchAll(/href="#([^"]+)"/g)].map(m => m[1]);
    assert.ok(targets.length > 0, path);
    const ids = [...html.matchAll(/<([\w-]+)\b[^<>]*?\sid="([^"]+)"/g)];
    for (const target of targets) {
      const tags = ids.filter(([, , id]) => id === target).map(([, tag]) => tag);
      const isFilter = target === "filter" && (path === "site/docs/classes.html" || path === "site/docs/roles.html");
      assert.deepEqual(tags, [isFilter ? "div" : "section"], `${path}#${target}`);
    }
    if (!built) continue;
    const file = path.slice("site/docs/".length);
    if (!/^[bcpw]-/.test(file)) {
      if (WITHOUT_CAP.includes(version)) {
        for (const [, snippet] of html.matchAll(/<pre [^>]*><code>([\s\S]*?)<\/code>/g))
          assert.doesNotMatch(snippet, /\bp[xse]-cap\b/, file + " copies an unreleased utility");
      }
      continue;
    }
    const example = html.split('<section id="example"')[1];
    assert.ok(example?.includes('href="docs-home.html#start"'), file);
    const setup = example.split("</section>")[0];
    if (WITHOUT_CAP.includes(version) && setup.includes('href=&quot;https://nowind.nonoun.io/packages/core/dist/nowind.min.css&quot;')) {
      assert.ok(!setup.includes("nowind-ui@" + version + "/dist/nowind.min.css"), file);
      for (const edge of ["px-cap", "ps-cap", "pe-cap"]) assert.ok(css.includes("." + edge + "{"), file + " needs " + edge);
    } else {
      assert.ok(setup.includes("nowind-ui@" + version + "/dist/nowind.min.css"), file);
    }
    for (const [, source] of example.matchAll(/<figure data-doc-code [^>]*>[\s\S]*?<pre [^>]*><code>([\s\S]*?)<\/code>/g)) {
      assert.ok(!source.includes("../../packages/"), file);
      if (source.includes("controls(document)")) assert.match(source, /@nowind-ui\/a2ui@[\d.]+\/dist\/js\/a2ui\.bundle\.js/, file);
    }
  }
}

test("every docs page has working section links and portable examples", checkSections);

test("section checks include a staged page before it has metadata", () => {
  const file = join(stagedRoot(), "site/docs/sample-without-metadata.html");
  writeFileSync(file, '<main data-reading><nav id="nav" aria-label="On this page"><a href="#missing">Sample</a></nav></main>', { flag: "wx" });
  try {
    assert.throws(checkSections, /sample-without-metadata\.html#missing/);
  } finally {
    rmSync(file);
  }
});

test("account examples and their copies cannot submit credentials", () => {
  for (const slug of ["sign-in", "sign-in-password", "account-details", "sign-up", "sign-in-code", "verify-email"]) {
    const sample = docs("p-" + slug).split('<section id="example"')[1].split('<section id="usage"')[0];
    assert.ok(sample.includes("<input ") && sample.includes("&lt;input "), slug);
    assert.doesNotMatch(sample, /(?:<|&lt;)form\b|type=(?:"|&quot;)submit/, slug);
  }
});

test("a new example uses its summary before it has a metadata entry", () => {
  const item = { slug: "sample-without-metadata", icon: "ph-star", name: "Sample", group: "Inputs",
    summary: "Read the <code>value</code>.", html: "<input>", use: [], avoid: [] };
  const page = component_page(item);
  assert.ok(page.includes(item.summary));
  assert.ok(page.includes('<meta name="description" content="Read the value.">'));
  assert.ok(kind_index([item], "c", "Components", "Pick a component.").includes(item.summary));
});

test("Setup and preview load the icon weights used by each example", () => {
  const files = docFiles().filter(f => /^[bcpw]-.*\.html$/.test(f));
  assert.ok(files.includes("c-media-card.html"));
  for (const file of files) {
    const html = read("site/docs/" + file);
    const section = html.split('<section id="example"')[1];
    const setup = section.split("<div data-example")[0];
    const preview = section.split("<div data-example")[1].split("<figure data-doc-code")[0];
    const head = html.split("</head>")[0];
    for (const [, classes] of preview.matchAll(/\bclass="([^"]*)"/g)) {
      for (const token of classes.split(/\s+/)) {
        if (!/^ph(?:-(?:thin|light|bold|fill|duotone))?$/.test(token)) continue;
        const weight = token === "ph" ? "regular" : token.slice(3);
        const link = `/src/${weight}/style.css`;
        assert.ok(setup.includes(link), `${file} missing ${weight} in Setup`);
        assert.ok(head.includes(link), `${file} missing ${weight} in the preview`);
      }
    }
  }
});

test("background swatches match the searchable name and declaration in both lists", () => {
  for (const page of ["classes", "roles"]) {
    const section = docs(page).split('<section id="background-color"')[1].split("</section>")[0];
    const rows = [...section.matchAll(/<li id="class-([^"]+)" data-row[^>]*>([\s\S]*?)<\/li>/g)];
    assert.ok(rows.some(([, k]) => k === (page === "classes" ? "bg-accent-2-4" : "bg-component-accent-1-weak")));
    for (const [, k, row] of rows) {
      assert.ok(row.trimStart().startsWith("<code ") && row.includes(`>.${k}`), k);
      assert.match(row, /<\/code>\s*<span [^>]*>background-color: /, k);
      assert.ok(row.includes(` ${k}"></span>`), k);
    }
  }
});

test("each class has one destination shared by search and the manifest", () => {
  const entries = JSON.parse(readFileSync(new URL("../../packages/core/generated/classes.manifest.json", import.meta.url), "utf8")).classes;
  const search = JSON.parse(read("site/shared/search.json")).filter(([, , kind]) => kind === "Class");
  const links = new Map(search.map(([name, url]) => [name, "site/" + url]));
  const destinations = new Map();
  for (const page of ["classes", "roles"]) {
    for (const [, id, name] of docs(page).matchAll(/<li id="([^"]+)" data-row[^>]*>\s*<code [^>]*>(\.[^\s<]+)/g)) {
      const url = `site/docs/${page}.html#${id}`;
      assert.ok(!destinations.has(url), `${url} shared by ${destinations.get(url)} and ${name}`);
      destinations.set(url, name);
    }
  }
  for (const file of docFiles()) {
    for (const [, link, name] of docs(file.slice(0, -5)).matchAll(/<a href="((?:classes|roles)\.html#class-[^"]+)"[^>]*>([^<]+)<\/a>/g)) {
      assert.equal(destinations.get("site/docs/" + link), "." + name.split(":").at(-1), `${file} links ${name} to ${link}`);
    }
  }
  assert.equal(destinations.size, entries.length);
  assert.equal(search.length, entries.length);
  for (const entry of entries) {
    const name = "." + entry.class;
    assert.equal(destinations.get(entry.page), name, entry.page);
    assert.equal(links.get(name), entry.page, name);
  }
  for (let i = 1; i <= 4; i++) {
    assert.equal(links.get(`.w-${i}.5`), `site/docs/classes.html#class-w-${i}_5`);
    assert.equal(links.get(`.w-${i}/5`), `site/docs/classes.html#class-w-${i}-of-5`);
  }
});

test("the button comparisons include live examples and preserve the native reset", () => {
  for (const [page, id] of [["colour", "solid"], ["resets", "reset"]]) {
    const section = docs(page).split(`<section id="${id}"`)[1].split("</section>")[0];
    const preview = section.split("<figure data-doc-code")[0];
    assert.equal(preview.match(/<button\b/g)?.length, 2, page);
    // A first frame on Color would exclude all other sections from the browser audits.
    if (page === "colour") assert.doesNotMatch(docs(page), /<[^>]+\sdata-example\b/);
    if (page === "resets") {
      assert.match(preview, /<div data-example\b/);
      assert.deepEqual(preview.match(/<button[^>]*>/g), ['<button type="submit">', '<button type="submit" class="rounded-none">']);
    }
  }
});

test("the two system guides share the current theme examples and only their public assets", () => {
  const product = read("index.html");
  const brand = read("brand-system/index.html");
  const design = read("design-system/index.html");
  for (const folder of ["brand-system", "design-system"]) {
    assert.ok(product.includes('href="' + folder + '/"'));
    assert.doesNotMatch(read(folder + "/index.html"), /review\/|Private draft|brand-system\.manifest\.json/);
  }
  assert.deepEqual(readdirSync(join(stagedRoot(), "brand-system")).sort(), ["gull.svg", "index.html"]);
  assert.deepEqual(readdirSync(join(stagedRoot(), "design-system")).sort(),
    ["example-css.js", "examples.js", "guide.css", "guide.js", "index.html", "proof.js", "theatre.js"]);
  assert.ok(brand.includes("../design-system/#matinee") && design.includes("../brand-system/#idea"));
  const guide = JSON.parse(read("design-system/examples.js").split("window.nowindGuide = ")[1].trim().slice(0, -1));
  assert.equal(guide.nowind.agent.orange, read("theme.css"));
  assert.equal(guide.nowind.agent.crimson, read("theme-crimson.css"));
  assert.ok(guide.nowind.signature.includes("NOWIND") && !guide.nowind.signature.includes("<a "));
  assert.ok(guide.nowind.primary.includes('type="submit"') && guide.nowind.accent.includes("bg-accent-1-9"));
  assert.ok(guide.colors.some(t => t.token === "--accent-1-9"));
  assert.equal(guide.topics.length, (brand + design).match(/<section [^>]*data-nav=/g).length);
  for (const { chapter, id } of guide.topics) assert.ok(read(chapter + "-system/index.html").includes('id="' + id + '"'));
  assert.equal(read("design-system/example-css.js"), "window.nowindExampleCSS = " + JSON.stringify(read("packages/core/dist/nowind.min.css")) + ";\n");
});

test("Night Shift shares ticket artwork and copyable theme inputs with all eight sites", () => {
  const base = "site/playground/night-shift/";
  const landing = read("site/playground/index.html");
  const gallery = read(base+"index.html");
  assert.ok(landing.includes("custom layouts in site.css") && !landing.includes("utility classes only"));
  assert.ok(read("brand-system/index.html").includes('id="inspect-ticket" hidden'));
  const guide = JSON.parse(read("design-system/examples.js").split("window.nowindGuide = ")[1].trim().slice(0,-1));
  const inputs = new Set(JSON.parse(read("packages/core/dist/manifests/tokens.registry.json")).tokens
    .filter(t => t.kind==="input").map(t => t.token));
  const ids = ["catnap","signal","moonpool","lunar-garden","moon-garden","hot-wax","relay-radio","relay"];
  const transition = "@media (prefers-reduced-motion: no-preference){@view-transition{navigation:auto}}";
  assert.ok(gallery.includes(transition));
  const plates = new Set();
  for (const id of ids) {
    const mono = read(base+"assets/"+id+"-mono.svg");
    const plate = mono.match(/<mask id="([^"]+)"/)?.[1];
    assert.ok(plate && !plates.has(plate) && mono.includes("url(#"+plate+")"),id);
    plates.add(plate);
    const css = read(base+id+"/theme.css");
    assert.ok(landing.includes(`href="night-shift/${id}/"`));
    assert.ok(gallery.includes(`href="${id}/design-system.html"`));
    assert.ok(read(base+id+"/design-system.html").includes(`<code id="overrides">${css}</code>`));
    for (const [,token] of css.matchAll(/^  (--[\w-]+):/gm)) assert.ok(token.startsWith("--night-") || inputs.has(token),token);
    for (const page of ["index","lineup","visit","tickets","design-system"]) {
      const html = read(base+id+"/"+page+".html");
      assert.ok(html.includes(transition), id + "/" + page);
      assert.match(html, /class="pass [^"]*h-8 ps-0 pe-cap"[^>]*><span class="icon size-8 p-1.5 -ms-px"/);
      assert.match(html, /class="cta [^"]*h-9 ps-cap pe-0"[^>]*>[^<]*<span class="icon size-9 p-2 -me-px"/);
      assert.ok(html.includes('href="theme.css"') && html.includes('content="noindex"'));
      assert.ok(html.includes('href="../'+id+'.zip"') && html.includes('href="design-system.html"'));
    }
    const archive = readFileSync(join(stagedRoot(),base,id+".zip"));
    assert.equal(archive.readUInt32LE(-22 + archive.length),0x06054b50);
    const system = read(base+id+"/design-system.html");
    assert.equal((system.match(/<iframe /g)||[]).length,3);
    const edge = ".save > .icon{margin-inline-start:calc(-1 * var(--border-width))}";
    assert.ok(read(base+"site.css").includes(edge));
    assert.equal(system.split(edge).length - 1, 3, id);
    assert.doesNotMatch(system, /style=(?:"|&quot;)margin-inline-start/);
    assert.ok(system.includes('download the five-page site') && system.includes(id+"-mono.svg"));
    assert.ok(archive.includes("assets/"+id+"-mono.svg"));
    assert.ok(archive.includes("assets/grain.svg") && archive.includes("assets/sky.svg"));
    assert.ok(archive.includes(id+"/design-system.html") && archive.includes(id+"/theme.css"));
    assert.ok(!archive.includes("viewer.css"));
    if (ids.indexOf(id)<3) {
      assert.equal(guide.nightShift[id].css,css);
      assert.equal(guide.nightShift[id].ticket,read(base+"assets/"+id+"-admit.svg"));
      assert.ok(!read(base+"assets/"+id+"-blind.svg").toLowerCase().includes(id));
    }
  }
});

test("each task guide is reachable from Docs, the menu, search and the published sitemap", () => {
  const html = docs("docs-home");
  const menu = docs("site-map");
  const cards = html.split('<section id="guides"')[1].split("</section>")[0];
  const rows = JSON.parse(read("site/shared/search.json"));
  const sitemap = read("sitemap.xml");
  const slugs = [...cards.matchAll(/href="([^"]+)\.html"/g)].map(m => m[1]);
  for (const expected of ["packages", "cli", "themes", "palette-seeds", "agents", "playground", "a2ui", "surface-tools"]) {
    assert.ok(slugs.includes(expected), expected);
  }
  assert.equal(slugs.length, new Set(slugs).size);
  for (const slug of slugs) {
    const path = "docs/" + slug + ".html";
    const page = docs(slug);
    assert.equal(menu.split(`href="${slug}.html"`).length, 2, path);
    assert.equal(rows.filter(([, url, kind]) => kind === "Page" && url === path).length, 1, path);
    assert.equal(sitemap.split("/site/" + path + "</loc>").length, 2, path);
    assert.ok(page.includes("data-doc-code") && !page.includes("__VERSION__"), path);
    const ids = Array.from(page.matchAll(/<section id="([^"]+)"/g), m => m[1]);
    assert.ok(ids.length, path);
    for (const id of ids) {
      assert.ok(rows.some(([, url, kind]) => kind === "Section" && url === path + "#" + id), path + "#" + id);
    }
  }
  const home = read("index.html").split('<section id="go"')[1].split("</section>")[0];
  for (const slug of ["packages", "classes", "components-index"]) assert.ok(home.includes('href="site/docs/' + slug + '.html"'), slug);
});

test("the site map has every page of the site once, in a named group, and its pictures can't act", () => {
  const html = docs("site-map"), main = html.split("<main")[1].split("</main>")[0];
  const shown = main.replace(/<template>[\s\S]*?<\/template>/g, "");
  const links = [...shown.matchAll(/<a href="([^"#]+)" data-map-page/g)].map(m => new URL(m[1], "https://x.org/docs/").pathname.slice(1));
  const rows = JSON.parse(read("site/shared/search.json")).map(([, url, kind]) => [url.replace(/(^|\/)$/, "$1index.html"), kind]);
  const pages = new Set(rows.filter(([, kind]) => !["Section", "Class"].includes(kind)).map(([url]) => url));
  pages.delete("docs/site-map.html");
  assert.deepEqual(links.map(x => x.replace(/(^|\/)$/, "$1index.html")).sort(), [...pages].sort());
  assert.ok(shown.includes(`>${pages.size} pages<`));
  const groups = [...shown.matchAll(/<section id="([^"]+)"[\s\S]*?<\/section>/g)];
  const side = [...shown.matchAll(/<a href="#([^"]+)"[^>]*>.*?data-map-number[^>]*>(\d+)</g)].map(m => [m[1], Number(m[2])]);
  assert.deepEqual(side, groups.map(([section, id]) => [id, section.split("data-map-page").length - 1]));
  for (const [picture] of main.matchAll(/<template>[\s\S]*?<\/template>/g)) {
    // Tags only: a code sample's text may say href.
    assert.doesNotMatch(picture.match(/<[a-z](?:"[^"]*"|[^"<>])*>/g).join("\n").replace(/="[^"]*"/g, "="), /<(?:a|script|iframe|video|audio)\b|\s(?:id|name|for|href|popover|popovertarget|commandfor)[=\s>]/, picture.slice(0, 300));
    assert.doesNotMatch(picture, /\ssrc="(?!data:)/, picture.slice(0, 300));
  }
  // Of what opens a picture shows one at most, and none of several side by side or of a chart's tooltips, as on the page itself.
  for (const [page, what, least, open = 0] of [["c-chart", /<[^>]*role="tooltip"[^>]*>/g, 2], ["w-metric", /<[^>]*role="tooltip"[^>]*>/g, 2], ["w-stocks", /<[^>]*role="tooltip"[^>]*>/g, 2], ["c-menubar", /<[^>]*anchor-bottom[^>]*>/g, 3], ["b-app-shell", /<[^>]*anchor-(?:top|bottom)[^>]*>/g, 2], ["p-floating-agent-session", /<[^>]*anchor-(?:top|bottom)[^>]*>/g, 2, 1]]) {
    const tags = main.match(new RegExp(`<a href="${page}\\.html"[\\s\\S]*?</template>`))[0].match(what) ?? [];
    assert.ok(tags.length >= least && tags.filter(tag => !/\shidden\s*>$/.test(tag)).length === open, `${page}: ${tags}`);
  }
  // The way back works without script, and only here is it an X.
  assert.match(html, /<a href="docs-home\.html" data-site-map-close [^>]*aria-label="Close site map">/);
});

test("search offers filters for every kind and can find a widget by its description", async () => {
  const rows = JSON.parse(read("site/shared/search.json"));
  const open = {}, input = { value: "", select() {}, setAttribute() {}, addEventListener(k, fn) { this[k] = fn; } };
  const list = {}, dialog = {
    setAttribute() {}, addEventListener() {}, showModal() {},
    querySelectorAll: () => [],
    querySelector: s => s === "input" ? input : s === "ul" ? list : { addEventListener() {} },
  };
  const document = {
    currentScript: { src: "https://example.org/site/shared/site.js" }, body: { append() {} },
    createElement: () => dialog, addEventListener() {},
    querySelectorAll: s => s === "[data-search-open]" ? [{ addEventListener(k, fn) { open[k] = fn; } }] : [],
  };
  // Run the search closure on its own, without the page settings or audits.
  const script = read("site/shared/site.js").split("\n})();")[0] + "\n})();";
  const { runInNewContext } = await import("node:vm");
  runInNewContext(script, { document, URL, fetch: async () => ({ json: async () => rows }) });
  await open.click();
  for (const kind of new Set(rows.map(row => row[2]))) assert.ok(dialog.innerHTML.includes(`data-filter="${kind}"`), kind);
  input.value = "temperature";
  input.input();
  assert.match(list.innerHTML, /href="https:\/\/example.org\/site\/docs\/w-weather.html"/);
});
