// Writes what Nowind ships beside its CSS, for pages and tools outside this repository, all from sources kept elsewhere:
// dist/js/ (the A2UI runtime, a2ui.js, with the modules it imports, the glass lens, nowind.lens.js, the purge, nowind.purge.mjs,
// the build plugins, nowind.plugins.mjs, and the lint, nowind.lint.mjs),
// dist/nowind.catalog.json (the A2UI catalog with every contract embedded, so the runtime loads it in one request) and
// dist/manifests/ (every manifest a tool reads: classes, components, recipes, defaults and the theme's, listed in index.json).
// Run it after a2ui.mjs and templates.py, which write the catalog and the class and component manifests.
import { readFileSync, writeFileSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");
const read = (p) => readFileSync(join(root, p), "utf8");
const put = (p, s) => { mkdirSync(dirname(join(dist, p)), { recursive: true }); writeFileSync(join(dist, p), s); };

// The runtime: a2ui.js imports its siblings by ./ in dist, and finds the catalog one folder up.
const a2ui = read("site/shared/a2ui.js")
  .replaceAll('"../../scripts/', '"./')
  .replace('new URL("../../contracts/a2ui.catalog.json", import.meta.url)', 'new URL("../nowind.catalog.json", import.meta.url)');
if (/\.\.\/\.\.\//.test(a2ui)) throw new Error("runtime: site/shared/a2ui.js imports a path dist/js doesn't have");
put("js/a2ui.js", a2ui);
for (const m of ["render.mjs", "chart-geometry.mjs", "schema.mjs"]) {
  const src = read(`scripts/${m}`);
  for (const [, dep] of src.matchAll(/from "(\.[^"]+)"/g)) if (!["render.mjs", "chart-geometry.mjs", "schema.mjs"].includes(dep.replace("./", ""))) throw new Error(`runtime: scripts/${m} imports ${dep}, which dist/js doesn't ship`);
  put(`js/${m}`, src);
}
// The same runtime as one file, with no imports (a2ui.bundle.js): each module it needs becomes a function scope that
// returns its exports, so names two modules share (parts, MARKS) never meet. It loads the runtime catalog by default,
// so a page makes two requests. Its types, a2ui.d.ts, are hand-written beside the source.
const modules = { "chart-geometry.mjs": null, "schema.mjs": null, "render.mjs": null };
const linked = (src, imported) => {
  const seen = new Set();
  const from = (m) => { if (!(m in modules)) throw new Error(`runtime: the bundle can't link ${m}`); return imported(m); };
  return src
    .replace(/^import \{([^}]+)\} from "(?:\.\.\/\.\.\/scripts\/|\.\/)([\w-]+\.mjs)";$/gm, (_, names, m) => { names.split(",").forEach((n) => seen.add(n.trim())); return `const {${names}} = ${from(m)};`; })
    .replace(/^export \{([^}]+)\} from "(?:\.\.\/\.\.\/scripts\/|\.\/)([\w-]+\.mjs)";$/gm, (_, names, m) => {
      const fresh = names.split(",").map((n) => n.trim()).filter((n) => !seen.has(n));
      return `${fresh.length ? `const { ${fresh.join(", ")} } = ${from(m)};\n` : ""}export {${names}};`;
    });
};
const scope = (m) => `__${m.replace(/\W.*$/, "").replace(/-(\w)/g, (_, c) => c.toUpperCase())}`;
let bundle = "";
for (const m of Object.keys(modules)) {
  const src = linked(read(`scripts/${m}`), scope);
  const names = [...src.matchAll(/^export (?:async )?(?:function\*?|const|let|class) ([\w$]+)/gm)].map((x) => x[1]);
  bundle += `const ${scope(m)} = (() => {\n${src.replace(/^export (?=(?:async )?(?:function|const|let|class) )/gm, "")}\nreturn { ${names.join(", ")} };\n})();\n\n`;
}
bundle += linked(a2ui, scope).replace('new URL("../nowind.catalog.json", import.meta.url)', 'new URL("../nowind.catalog.runtime.json", import.meta.url)');
if (/^import /m.test(bundle) || /from "/.test(bundle.replace(/\/\/.*$/gm, ""))) throw new Error("runtime: a2ui.bundle.js still imports a module");
put("js/a2ui.bundle.js", bundle);
put("js/a2ui.d.ts", read("site/shared/a2ui.d.ts"));
put("js/a2ui.bundle.d.ts", read("site/shared/a2ui.d.ts"));
put("js/nowind.lens.js", read("src/lens.js"));
// The purge and the lint run from their copies with nothing installed, so they may import only Node's own modules.
for (const [from, to] of [["purge.mjs", "nowind.purge.mjs"], ["lint.mjs", "nowind.lint.mjs"]]) {
  const src = read(`scripts/${from}`);
  for (const [, dep] of src.matchAll(/(?:from|import)\s*\(?\s*"([^"]+)"/g)) if (!dep.startsWith("node:")) throw new Error(`runtime: scripts/${from} imports ${dep}; it may import only Node's own modules, so its copy runs with nothing installed`);
  put(`js/${to}`, src);
}
// The build plugins run the purge beside them: Node's own modules and the sibling purge only.
{
  const src = read("scripts/plugins.mjs").replaceAll('from "./purge.mjs"', 'from "./nowind.purge.mjs"');
  for (const [, dep] of src.replace(/^\s*\/\/.*$/gm, "").matchAll(/(?:from|import)\s*\(?\s*"([^"]+)"/g)) if (!dep.startsWith("node:") && dep !== "./nowind.purge.mjs") throw new Error(`runtime: scripts/plugins.mjs imports ${dep}; it may import only Node's own modules and ./purge.mjs, so its copy runs with nothing installed`);
  put("js/nowind.plugins.mjs", src);
  put("js/nowind.plugins.d.ts", read("scripts/plugins.d.ts"));
}

// The catalog, each contract embedded in place of its file name.
const catalog = JSON.parse(read("contracts/a2ui.catalog.json"));
catalog.contracts = Object.fromEntries(Object.entries(catalog.contracts).map(([name, file]) => [name, JSON.parse(read(join("contracts", file)))]));
put("nowind.catalog.json", JSON.stringify(catalog) + "\n");

// The runtime catalog: only what drawing reads. The patterns, blocks, widgets and instructions are for an agent writing
// a surface, and a contract's docs (description, examples, don'ts, states, events, a11y, recipes) for a person.
const DOCS = ["description", "examples", "donts", "alternatives", "states", "events", "a11y", "recipes", "docs", "since"];
const strip = (v) => Array.isArray(v) ? v.map(strip) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).filter(([k, x]) => !(k === "description" && typeof x === "string")).map(([k, x]) => [k, strip(x)])) : v;
const { patterns: _p, blocks: _b, widgets: _w, instructions: _i, ...lean } = catalog;
lean.components = strip(lean.components);
lean.contracts = Object.fromEntries(Object.entries(catalog.contracts).map(([name, c]) => [name, strip(Object.fromEntries(Object.entries(c).filter(([k]) => !DOCS.includes(k))))]));
put("nowind.catalog.runtime.json", JSON.stringify(lean) + "\n");

// The manifests, flat, with an index naming each and what it describes.
const MANIFESTS = [
  "generated/classes.manifest.json", "generated/components.manifest.json", "generated/nowind.manifest.json",
  "generated/nowind.recipes.manifest.json", "generated/nowind.defaults.manifest.json", "src/theme/tokens.lock.json",
  ...["src/theme", "generated/theme"].flatMap((d) => readdirSync(join(root, d)).filter((n) => n.endsWith(".manifest.json")).sort().map((n) => `${d}/${n}`)),
];
rmSync(join(dist, "manifests"), { recursive: true, force: true });
const index = MANIFESTS.map((p) => {
  const text = read(p), name = p.split("/").pop(), m = JSON.parse(text);
  put(`manifests/${name}`, text);
  return { file: name, source: p, description: typeof m.description === "string" ? m.description : "" };
});
put("manifests/index.json", JSON.stringify({ description: "Nowind's manifests: what each token, class, component and recipe is, how it is derived and what it is for. Each file is a copy of its source in the repository.", manifests: index }, null, 2) + "\n");

// VS Code's HTML custom data: every base class as a value of class, with what it declares and its docs page, so the
// editor completes and explains Nowind's classes (html.customData in a workspace's settings).
{
  const { classes } = JSON.parse(read("generated/classes.manifest.json"));
  const values = classes.map((c) => ({
    name: c.class,
    description: { kind: "markdown", value: `\`${c.declares}\`\n\n${c.category}${c.role ? ", role class" : ""}${c.pack !== "core" ? `, in the ${c.pack} pack` : ""}. [Docs](https://kimgranlund.github.io/nowind/${c.page})` },
  }));
  put("vscode/nowind.html-data.json", JSON.stringify({ version: 1.1, globalAttributes: [{ name: "class", description: "Nowind classes: base classes only; variants (hover:, md:, …) prefix them.", valueSet: "nowind" }], valueSets: [{ name: "nowind", values }] }) + "\n");
}
console.log(`dist/js: a2ui.js, a2ui.bundle.js, render.mjs, chart-geometry.mjs, schema.mjs, nowind.lens.js, nowind.purge.mjs, nowind.plugins.mjs, nowind.lint.mjs; dist/nowind.catalog.json (${Object.keys(catalog.contracts).length} contracts embedded, and its runtime copy); dist/manifests: ${index.length} + index.json; dist/vscode/nowind.html-data.json`);
