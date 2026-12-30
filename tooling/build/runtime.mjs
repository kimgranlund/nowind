// Writes what Nowind ships beside its CSS, for pages and tools outside this repository, all from sources kept elsewhere.
// For @nowind-ui/core, in packages/core/dist/: js/nowind.lens.js (the glass lens), js/nowind.signals.js (Signals, with its types), manifests/ (every manifest a tool
// reads: classes, recipes, defaults and the theme's, listed in index.json), vscode/ and nowind.tokens.json (the token
// interface as DTCG tokens, a copy of packages/core/generated/nowind.tokens.json). For @nowind-ui/a2ui, in
// packages/a2ui/dist/: js/ (the A2UI runtime, a2ui.js, with the modules it imports, and the same runtime in one file),
// and copies of packages/catalogs/dist/'s nowind.catalog.json (every contract embedded, so the runtime loads it in one
// request), its runtime copy and the components manifest (manifests/). For nowind-ui, packages/nowind-ui/: dist/ (a copy
// of core's, with the purge, the build plugins and the lint from packages/tools/src in dist/js/), README.md, CHANGELOG.md
// and examples/brand.css.
// Run it after a2ui.mjs, tokens.mjs and templates.mjs, which write the catalogs, the tokens and the class and component manifests.
import { readFileSync, writeFileSync, mkdirSync, readdirSync, rmSync, cpSync, copyFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const dist = join(root, "packages/core/dist"), a2uiDist = join(root, "packages", "a2ui", "dist"), ui = join(root, "packages", "nowind-ui");
const read = (p) => readFileSync(join(root, p), "utf8");
const write = (at) => (p, s) => { mkdirSync(dirname(join(at, p)), { recursive: true }); writeFileSync(join(at, p), s); };
const put = write(dist), putA2ui = write(a2uiDist), putUi = write(join(ui, "dist"));
// The A2UI files ship in @nowind-ui/a2ui (packages/a2ui/dist), not in nowind-ui: an old copy left in dist would ship again.
for (const f of ["js/a2ui.js", "js/a2ui.bundle.js", "js/a2ui.d.ts", "js/a2ui.bundle.d.ts", "js/render.mjs", "js/chart-geometry.mjs", "js/schema.mjs", "js/icons.mjs", "js/bridge.js", "js/bridge.d.ts", "js/kernel.js", "js/kernel.d.ts", "js/mcp.mjs", "js/nowind-surface.mjs", "nowind.catalog.json", "nowind.catalog.runtime.json"]) rmSync(join(dist, f), { force: true });

// The runtime: a2ui.js imports its siblings by ./ in packages/a2ui/dist/js, and finds the catalog one folder up.
const a2ui = read("packages/a2ui/src/a2ui.js")
  .replaceAll('"../../components/lib/', '"./')
  .replace('new URL("../../catalogs/dist/a2ui.catalog.json", import.meta.url)', 'new URL("../nowind.catalog.json", import.meta.url)');
if (/\.\.\/\.\.\//.test(a2ui)) throw new Error("runtime: packages/a2ui/src/a2ui.js imports a path packages/a2ui/dist/js doesn't have");
putA2ui("js/a2ui.js", a2ui);
// The WebMCP bridge (opt-in, not in the bundle): its own module beside the runtime, importing schema.mjs and render.mjs (the data path readers, which import chart-geometry.mjs) by ./.
const bridgeJs = read("packages/a2ui/src/bridge.js").replaceAll('"../../components/lib/', '"./');
if (/\.\.\/\.\.\//.test(bridgeJs)) throw new Error("runtime: packages/a2ui/src/bridge.js imports a path packages/a2ui/dist/js doesn't have");
putA2ui("js/bridge.js", bridgeJs);
putA2ui("js/bridge.d.ts", read("packages/a2ui/src/bridge.d.ts"));
// The surface kernel and its command line, nowind-surface (the package's bin): the CLI finds the catalog one folder up.
const kernelJs = read("packages/a2ui/src/kernel.js").replaceAll('"../../components/lib/', '"./');
const cliJs = read("packages/a2ui/src/cli.mjs").replace('new URL("../../catalogs/dist/a2ui.catalog.json", import.meta.url)', 'new URL("../nowind.catalog.json", import.meta.url)');
for (const [n, src] of [["kernel.js", kernelJs], ["mcp.mjs", read("packages/a2ui/src/mcp.mjs")], ["nowind-surface.mjs", cliJs]]) { if (/\.\.\/\.\.\//.test(src)) throw new Error(`runtime: packages/a2ui/dist/js/${n} imports a path packages/a2ui/dist/js doesn't have`); putA2ui(`js/${n}`, src); }
putA2ui("js/kernel.d.ts", read("packages/a2ui/src/kernel.d.ts"));
for (const m of ["render.mjs", "chart-geometry.mjs", "schema.mjs", "icons.mjs"]) {
  const src = read(`packages/components/lib/${m}`);
  for (const [, dep] of src.matchAll(/from "(\.[^"]+)"/g)) if (!["render.mjs", "chart-geometry.mjs", "schema.mjs", "icons.mjs"].includes(dep.replace("./", ""))) throw new Error(`runtime: packages/components/lib/${m} imports ${dep}, which packages/a2ui/dist/js doesn't ship`);
  putA2ui(`js/${m}`, src);
}
// The same runtime as one file, with no imports (a2ui.bundle.js): each module it needs becomes a function scope that
// returns its exports, so names two modules share (parts, MARKS) never meet. It loads the runtime catalog by default,
// so a page makes two requests. Its types, a2ui.d.ts, are hand-written beside the source.
const modules = { "chart-geometry.mjs": null, "schema.mjs": null, "render.mjs": null, "icons.mjs": null };
const linked = (src, imported) => {
  const seen = new Set();
  const from = (m) => { if (!(m in modules)) throw new Error(`runtime: the bundle can't link ${m}`); return imported(m); };
  return src
    .replace(/^import \{([^}]+)\} from "(?:\.\.\/\.\.\/components\/lib\/|\.\/)([\w-]+\.mjs)";$/gm, (_, names, m) => { names.split(",").forEach((n) => seen.add(n.trim())); return `const {${names}} = ${from(m)};`; })
    .replace(/^export \{([^}]+)\} from "(?:\.\.\/\.\.\/components\/lib\/|\.\/)([\w-]+\.mjs)";$/gm, (_, names, m) => {
      const fresh = names.split(",").map((n) => n.trim()).filter((n) => !seen.has(n));
      return `${fresh.length ? `const { ${fresh.join(", ")} } = ${from(m)};\n` : ""}export {${names}};`;
    });
};
const scope = (m) => `__${m.replace(/\W.*$/, "").replace(/-(\w)/g, (_, c) => c.toUpperCase())}`;
let bundle = "";
for (const m of Object.keys(modules)) {
  const src = linked(read(`packages/components/lib/${m}`), scope);
  const names = [...src.matchAll(/^export (?:async )?(?:function\*?|const|let|class) ([\w$]+)/gm)].map((x) => x[1]);
  bundle += `const ${scope(m)} = (() => {\n${src.replace(/^export (?=(?:async )?(?:function|const|let|class) )/gm, "")}\nreturn { ${names.join(", ")} };\n})();\n\n`;
}
bundle += linked(a2ui, scope).replace('new URL("../nowind.catalog.json", import.meta.url)', 'new URL("../nowind.catalog.runtime.json", import.meta.url)');
if (/^import /m.test(bundle) || /from "/.test(bundle.replace(/\/\/.*$/gm, ""))) throw new Error("runtime: a2ui.bundle.js still imports a module");
putA2ui("js/a2ui.bundle.js", bundle);
putA2ui("js/a2ui.d.ts", read("packages/a2ui/src/a2ui.d.ts"));
putA2ui("js/a2ui.bundle.d.ts", read("packages/a2ui/src/a2ui.d.ts"));
put("js/nowind.lens.js", read("packages/core/src/lens.js"));
put("js/nowind.signals.js", read("packages/core/src/signals.js"));
put("js/nowind.signals.d.ts", read("packages/core/src/signals.d.ts"));
// nowind-ui ships the tools from packages/tools/src as dist/js copies. Each is two modules: name.browser.mjs, which imports
// nothing, so a page can load it, and name.mjs, the command, which reads files. The command's copy holds the browser module's
// text in place of its two import lines, so the one file runs with nothing beside it; it may import only Node's own modules.
// Every module text loads, by any form (from "x", import "x", import("x")); its comment lines hold usage, so they go first.
const imports = (src) => [...src.replace(/^\s*\/\/.*$/gm, "").matchAll(/(?:from|import)\s*\(?\s*"([^"]+)"/g)].map((m) => m[1]);
const tools = {};
for (const name of ["purge", "lint"]) {
  const browser = read(`packages/tools/src/${name}.browser.mjs`), beside = `"./${name}.browser.mjs"`;
  if (imports(browser).length) throw new Error(`runtime: packages/tools/src/${name}.browser.mjs imports a module; it may import nothing, so a page loads it alone`);
  const lines = read(`packages/tools/src/${name}.mjs`).split("\n");
  const at = lines.findIndex((l) => l.startsWith("import {") && l.endsWith(`from ${beside};`));
  if (at < 0 || lines[at + 1] !== `export * from ${beside};`) throw new Error(`runtime: packages/tools/src/${name}.mjs doesn't import and re-export ${beside} on two lines, so its copy can't hold it`);
  lines.splice(at, 2, "", browser.trimEnd());
  const src = lines.join("\n");
  for (const dep of imports(src)) if (!dep.startsWith("node:")) throw new Error(`runtime: packages/tools/src/${name}.mjs imports ${dep}; it may import only Node's own modules and ${beside}, so its copy runs with nothing installed`);
  tools[`js/nowind.${name}.mjs`] = src;
  tools[`js/nowind.${name}.browser.mjs`] = browser;
  for (const types of [`${name}.d.mts`, `${name}.browser.d.mts`]) tools[`js/nowind.${types}`] = read(`packages/tools/src/${types}`).replaceAll(beside, `"./nowind.${name}.browser.mjs"`);
}
// The build plugins run the purge beside them: Node's own modules and the sibling purge only.
{
  const src = read("packages/tools/src/plugins.mjs").replaceAll('from "./purge.mjs"', 'from "./nowind.purge.mjs"');
  for (const dep of imports(src)) if (!dep.startsWith("node:") && dep !== "./nowind.purge.mjs") throw new Error(`runtime: packages/tools/src/plugins.mjs imports ${dep}; it may import only Node's own modules and ./purge.mjs, so its copy runs with nothing installed`);
  tools["js/nowind.plugins.mjs"] = src;
  tools["js/nowind.plugins.d.ts"] = read("packages/tools/src/plugins.d.ts");
}

// The lookup and the nowind command, beside the tools they use: each names its siblings by their dist names here.
for (const [name, siblings] of [["find", ["purge.browser"]], ["cli", ["find"]]]) {
  let src = read(`packages/tools/src/${name}.mjs`);
  for (const dep of imports(src)) if (!dep.startsWith("node:") && !siblings.includes(dep.replace(/^\.\/|\.mjs$/g, ""))) throw new Error(`runtime: packages/tools/src/${name}.mjs imports ${dep}; it may import only Node's own modules and ${siblings.join(", ")}.mjs, so its copy runs with nothing installed`);
  for (const s of siblings) src = src.replaceAll(`from "./${s}.mjs"`, `from "./nowind.${s}.mjs"`);
  tools[`js/nowind.${name}.mjs`] = src;
}
tools["js/nowind.find.d.mts"] = read("packages/tools/src/find.d.mts");

// The catalogs and the components manifest go with the runtime: copies of what tooling/build/a2ui.mjs and
// apps/docs/build/templates.mjs write into packages/catalogs/dist/, since jsDelivr serves only the package's own tarball and the
// bundle loads ../nowind.catalog.runtime.json beside itself.
const catalog = JSON.parse(read("packages/catalogs/dist/nowind.catalog.json"));
for (const n of ["nowind.catalog.json", "nowind.catalog.runtime.json"]) putA2ui(n, read(`packages/catalogs/dist/${n}`));
rmSync(join(a2uiDist, "manifests"), { recursive: true, force: true });
putA2ui("manifests/components.manifest.json", read("packages/catalogs/dist/components.manifest.json"));

// The manifests, flat, with an index naming each and what it describes.
const MANIFESTS = [
  "packages/core/generated/classes.manifest.json", "packages/core/generated/nowind.manifest.json",
  "packages/core/generated/nowind.recipes.manifest.json", "packages/core/generated/nowind.defaults.manifest.json", "packages/core/src/theme/tokens.lock.json", "packages/core/generated/tokens.registry.json",
  ...["packages/core/src/theme", "packages/core/generated/theme"].flatMap((d) => readdirSync(join(root, d)).filter((n) => n.endsWith(".manifest.json")).sort().map((n) => `${d}/${n}`)),
];
rmSync(join(dist, "manifests"), { recursive: true, force: true });
const index = MANIFESTS.map((p) => {
  const text = read(p), name = p.split("/").pop(), m = JSON.parse(text);
  put(`manifests/${name}`, text);
  return { file: name, source: p, description: typeof m.description === "string" ? m.description : "" };
});
put("manifests/index.json", JSON.stringify({ description: "Nowind's manifests: what each token, class and recipe is, how it is derived and what it is for. Each file is a copy of its source in the repository.", manifests: index }, null, 2) + "\n");

// The token interface as DTCG tokens, for design tools: a copy of what tooling/build/tokens.mjs writes.
put("nowind.tokens.json", read("packages/core/generated/nowind.tokens.json"));

// VS Code's HTML custom data: every base class as a value of class, with what it declares and its docs page, so the
// editor completes and explains Nowind's classes (html.customData in a workspace's settings).
{
  const { classes } = JSON.parse(read("packages/core/generated/classes.manifest.json"));
  const values = classes.map((c) => ({
    name: c.class,
    description: { kind: "markdown", value: `\`${c.declares}\`\n\n${c.note ? `${c.note.replace(/</g, "&lt;")}\n\n` : ""}${c.category}${c.role ? ", role class" : ""}${c.pack !== "core" ? `, in the ${c.pack} pack` : ""}. [Docs](https://nowind.nonoun.io/${c.page})` },
  }));
  put("vscode/nowind.html-data.json", JSON.stringify({ version: 1.1, globalAttributes: [{ name: "class", description: "Nowind classes: base classes only; variants (hover:, md:, …) prefix them.", valueSet: "nowind" }], valueSets: [{ name: "nowind", values }] }) + "\n");
}
// nowind-ui, assembled from file copies (an export can't point into a dependency, and jsDelivr serves only the package's
// own tarball): every file of packages/core/dist/, the tools' copies in dist/js/, the root README and CHANGELOG (its npm
// page stays the full guide) and core's brand example.
rmSync(join(ui, "dist"), { recursive: true, force: true });
cpSync(dist, join(ui, "dist"), { recursive: true });
for (const [p, text] of Object.entries(tools)) putUi(p, text);
// A relative link would resolve against packages/nowind-ui/ on npmjs.com, so each points at the file on GitHub.
const absoluteLinks = (text) => text.replace(/\]\((?![a-z][a-z0-9+.-]*:|#)([^)\s]+)\)/gi, (_, to) => `](https://github.com/kimgranlund/nowind/blob/main/${to})`);
for (const n of ["README.md", "CHANGELOG.md"]) writeFileSync(join(ui, n), absoluteLinks(readFileSync(join(root, n), "utf8")));
mkdirSync(join(ui, "examples"), { recursive: true });
copyFileSync(join(root, "packages/core/examples/brand.css"), join(ui, "examples/brand.css"));
console.log(`packages/core/dist/js: nowind.lens.js, nowind.signals.js; packages/core/dist/manifests: ${index.length} + index.json; packages/core/dist/vscode/nowind.html-data.json; packages/core/dist/nowind.tokens.json; packages/a2ui/dist/js: a2ui.js, a2ui.bundle.js, render.mjs, chart-geometry.mjs, schema.mjs, icons.mjs, bridge.js, kernel.js, mcp.mjs, nowind-surface.mjs; packages/a2ui/dist: the catalogs (${Object.keys(catalog.contracts).length} contracts embedded) and manifests/components.manifest.json; packages/nowind-ui: dist/ (core's, with the tools in dist/js), README.md, CHANGELOG.md, examples/brand.css`);
