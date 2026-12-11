// Writes what Nowind ships beside its CSS, for pages and tools outside this repository, all from sources kept elsewhere:
// dist/js/ (the A2UI runtime, a2ui.js, with the modules it imports, the glass lens, nowind.lens.js, and the purge, nowind.purge.mjs),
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
put("js/nowind.lens.js", read("src/lens.js"));
const purge = read("scripts/purge.mjs");
for (const [, dep] of purge.matchAll(/(?:from|import)\s*\(?\s*"([^"]+)"/g)) if (!dep.startsWith("node:")) throw new Error(`runtime: scripts/purge.mjs imports ${dep}; it may import only Node's own modules, so its copy runs with nothing installed`);
put("js/nowind.purge.mjs", purge);

// The catalog, each contract embedded in place of its file name.
const catalog = JSON.parse(read("contracts/a2ui.catalog.json"));
catalog.contracts = Object.fromEntries(Object.entries(catalog.contracts).map(([name, file]) => [name, JSON.parse(read(join("contracts", file)))]));
put("nowind.catalog.json", JSON.stringify(catalog) + "\n");

// The manifests, flat, with an index naming each and what it describes.
const MANIFESTS = [
  "generated/classes.manifest.json", "generated/components.manifest.json", "generated/nowind.manifest.json",
  "generated/nowind.recipes.manifest.json", "generated/nowind.defaults.manifest.json",
  ...["src/theme", "generated/theme"].flatMap((d) => readdirSync(join(root, d)).filter((n) => n.endsWith(".manifest.json")).sort().map((n) => `${d}/${n}`)),
];
rmSync(join(dist, "manifests"), { recursive: true, force: true });
const index = MANIFESTS.map((p) => {
  const text = read(p), name = p.split("/").pop(), m = JSON.parse(text);
  put(`manifests/${name}`, text);
  return { file: name, source: p, description: typeof m.description === "string" ? m.description : "" };
});
put("manifests/index.json", JSON.stringify({ description: "Nowind's manifests: what each token, class, component and recipe is, how it is derived and what it is for. Each file is a copy of its source in the repository.", manifests: index }, null, 2) + "\n");
console.log(`dist/js: a2ui.js, render.mjs, chart-geometry.mjs, schema.mjs, nowind.lens.js, nowind.purge.mjs; dist/nowind.catalog.json (${Object.keys(catalog.contracts).length} contracts embedded); dist/manifests: ${index.length} + index.json`);
