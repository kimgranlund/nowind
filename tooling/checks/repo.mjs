#!/usr/bin/env node
// The repository-wide checks, which span packages: the packs and layer order, the Tailwind omissions, the CDN links, the context contracts, every package's name, version and files, and the deterministic build. Usage:
//   node tooling/checks/repo.mjs                     check this repository
//   node tooling/checks/repo.mjs --self-test [--force] [--since <ref>]   break a copy each way BREAKS lists and confirm each is caught
//   node tooling/checks/repo.mjs --list-breaks       one line per break: suite, index, name, expected error, targets
// tooling/checks/check.mjs runs every suite; tooling/checks/breaks.mjs is the harness they share.
import { readFileSync, readdirSync, statSync, cpSync, mkdtempSync, mkdirSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join, sep } from "node:path";
import { tmpdir } from "node:os";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { validate } from "../../packages/components/lib/schema.mjs";
import { childIds, render, renderTree } from "../../packages/components/lib/render.mjs";
import { PACKAGES } from "../build/packages.mjs";
import { OUTPUTS, isOutput, ignoreRules, isIgnored, sourceFiles, allFiles, build } from "../build/build.mjs";
import { changeErrors } from "../release/changes.mjs";
import { NAMES, nameErrors } from "./names.mjs";
import { typeErrors } from "./types.mjs";
import { steps } from "./workflows.mjs";
import { repo, CHECKERS, collect, unitErrors, builtErrors, deprecating, isMain, main } from "./breaks.mjs";

// .github/workflows/lane.yml as it was reviewed, comments and blank lines aside: a change to it sets this too.
const LANE_WORKFLOW = "0c8835ede40bd5cf";

// Read the index as shipped. A valid root alone isn't enough: every child in the flat list must be
// legal, reachable and resolvable (also in named slots such as Modal.actions and Split.end).
function checkAgentExamples(index, catalog, errors) {
  const missing = new Set(Object.keys(catalog.components));
  for (const item of index.items) {
    const at = `components.index.json: ${item.kind} ${item.id}`;
    let examples;
    if (item.kind === "component") {
      // Only catalog components have A2UI nodes. A missing catalog item still fails the coverage check below.
      if (item.a2ui === null && item.example === null && !item.schema && !item.exampleChildren) continue;
      const contract = catalog.contracts[item.a2ui];
      if (!contract || contract.id !== item.id || item.schema !== `#/components/${item.a2ui}` || item.example?.component !== item.a2ui || item.example?.id !== "root") {
        errors.push(`${at}: needs a root example matching its catalog schema.`);
        continue;
      }
      missing.delete(item.a2ui);
      const nodes = [item.example, ...(item.exampleChildren || [])];
      const edges = new Map();
      for (const n of nodes) {
        const schema = catalog.components[n.component];
        if (!schema) { errors.push(`${at}: unknown example node ${n.component}.`); continue; }
        validate(n, schema, at, errors, "", catalog);
        if (edges.has(n.id)) errors.push(`${at}: duplicate example id ${n.id}.`);
        const slots = Object.entries(schema.properties).flatMap(([k, p]) => p.items?.$ref === "#/$defs/ComponentId" ? n[k] || [] : []);
        edges.set(n.id, [...slots, ...childIds({ ...n, children: [] })]);
      }
      const seen = new Set(), stack = new Set();
      const walk = (id) => {
        if (!edges.has(id)) return errors.push(`${at}: missing example child ${id}.`);
        if (stack.has(id)) return errors.push(`${at}: cycle at example child ${id}.`);
        if (seen.has(id)) return;
        seen.add(id);
        stack.add(id);
        edges.get(id).forEach(walk);
        stack.delete(id);
      };
      walk("root");
      for (const id of edges.keys()) if (!seen.has(id)) errors.push(`${at}: unreachable example child ${id}.`);
      examples = contract.examples.map((x) => render(contract, x.props || {}));
    } else {
      const surface = catalog[item.kind + "s"]?.[item.id];
      if (!surface) { errors.push(`${at}: missing catalog surface.`); continue; }
      examples = (surface.sizes ? Object.values(surface.sizes) : [surface]).map(({ components }) =>
        renderTree(components, catalog.contracts, { data: surface.data }));
    }
    const icons = examples.some((html) => /class="[^"]*\bph(?:-|\s|")/.test(html));
    if (icons !== !!item.icons) errors.push(`${at}: rendered examples require icons=${icons}. Fix: detect Phosphor before filtering utility classes.`);
  }
  for (const name of missing) errors.push(`components.index.json: missing example for ${name}.`);
}

export function check(root, { twice = false, until } = {}) {
  // Every check reads the built files, so an unbuilt tree stops here.
  const built = builtErrors(root);
  if (built.length) return built;
  const errors = collect(until);
  // The Pages artifact combines the docs, playground and package output.
  errors.push(...unitErrors(root, "tooling/build/home.test.mjs", until));
  errors.push(...unitErrors(root, "tooling/build/surfaces.test.mjs", until));
  // 0a. The stable names hold (README.md, Stability): no released class, variant, export, shipped file or command of the
  // stable packages disappears without a deprecation entry.
  errors.push(...nameErrors(root));

  // 0b. The packs: the core (reset, defaults, packages/core/generated/nowind.css) names no class the roles pack ships, so a page
  // that links only the core carries no rule for a class it can't use; and nothing sits directly in @layer nowind.utilities,
  // where it would beat every sublayer. Every height on the control ladder trims its label and counts as a control in
  // the audits, so a size added to the ladder can't miss one of the lists (h-9 once did).
  {
    const unesc = (t) => t.replace(/\\([0-9a-fA-F]{1,6}) ?/g, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/\\(.)/g, "$1");
    const packs = JSON.parse(readFileSync(join(root, "packages/core/generated/nowind.manifest.json"), "utf8")).packs;
    const packed = new Map(["roles"].flatMap((p) => packs[p].map((c) => [c, p])));
    for (const f of ["packages/core/generated/reset.css", "packages/core/generated/defaults.css", "packages/core/generated/nowind.css"]) {
      const css = readFileSync(join(root, f), "utf8");
      const named = new Set([...css.matchAll(/\.((?:\\[0-9a-fA-F]{1,6} ?|\\.|[\w-])+)/g)].map((m) => unesc(m[1]).split(":").pop()));
      const hits = [...named].filter((c) => packed.has(c));
      if (hits.length) errors.push(`${f}: names ${hits.slice(0, 5).map((c) => "." + c).join(", ")}, which the ${packed.get(hits[0])} pack ships, so the core carries a rule for a class it doesn't define. Fix: let the rule go with its pack (packOfRule in tooling/build/utilities.mjs), or give the core list numeric classes only.`);
    }
    for (const f of ["packages/core/generated/nowind.css", "packages/core/generated/roles.css"]) {
      if (/^@layer nowind(\.utilities)? \{/m.test(readFileSync(join(root, f), "utf8"))) errors.push(`${f}: has rules directly in @layer nowind.utilities, outside a sublayer, so they beat every utility in any sublayer. Fix: put each rule in its sublayer (subOf in tooling/build/utilities.mjs).`);
    }
    // A recipe whose stack sets a height is exempt from the defaults' minimum height (HAS_HEIGHT), as the h-* stack is,
    // or the recipe renders taller than its stack.
    const defaultsCss = readFileSync(join(root, "packages/core/generated/defaults.css"), "utf8");
    const exempt = [...(defaultsCss.split("\n").find((l) => l.includes("min-block-size") && l.includes("[class*=\"min-h-\"]")) || "").matchAll(/\[class([~*^])="([^"]+)"\]/g)];
    const isExempt = (cls) => exempt.some(([, op, v]) => op === "~" ? cls.split(/\s+/).includes(v) : op === "^" ? cls.startsWith(v) : cls.includes(v));
    const partEl = new Map();
    for (const f of readdirSync(join(root, "packages", "components", "components"))) {
      const c = JSON.parse(readFileSync(join(root, "packages", "components", "components", f), "utf8"));
      const walk = (p) => { for (const r of c.recipes || []) if (r.part === p.part) partEl.set(r.name, p.element); (p.children || []).forEach((k) => typeof k === "object" && walk(k)); };
      walk(c.root);
    }
    for (const r of JSON.parse(readFileSync(join(root, "packages/core/generated/nowind.recipes.manifest.json"), "utf8")).classes) {
      if (/(^|\s)(h|size|min-h)-/.test(r.recipe) && ["button", "input"].includes(partEl.get(r.class)) && !isExempt(r.class))
        errors.push(`packages/core/generated/defaults.css: the recipe ${r.class} sets a height but the defaults' minimum height still applies to it. Fix: add [class~="${r.class}"] to HAS_HEIGHT in tooling/build/utilities.mjs.`);
    }
    // The glass faces read the palette's steps, so they are worked out wherever the steps are.
    if (!/:root, \.palette \{\n  --glass-face-frosted:[^}]*--glass-face-clear:/.test(readFileSync(join(root, "packages/core/generated/theme/theme.materials.css"), "utf8"))) errors.push("packages/core/generated/theme/theme.materials.css: the glass faces aren't declared on :root and .palette, so glass in a palette region keeps the page's colour. Fix: declare them there in tooling/build/materials.mjs.");
    // Every role class and every relief is drawn on a docs page that links its stylesheet, so the review renders it.
    const drawn = (f) => { const h = readFileSync(join(root, f), "utf8"); return { h, used: new Set([...h.matchAll(/class="([^"]*)"/g)].flatMap((m) => m[1].split(/\s+/))) }; };
    const roles = drawn("apps/docs/docs/roles.html"), mats = drawn("apps/docs/docs/materials.html");
    if (!roles.h.includes('href="../../packages/core/generated/roles.css"')) errors.push(`apps/docs/docs/roles.html: doesn't link packages/core/generated/roles.css, so its previews draw nothing. Fix: classes_page in apps/docs/build/templates.mjs.`);
    else if (roles.h.indexOf('href="../../packages/core/generated/roles.css"') < roles.h.indexOf('href="../../packages/core/generated/nowind.css"')) errors.push(`apps/docs/docs/roles.html: links packages/core/generated/roles.css before packages/core/generated/nowind.css, so a core utility beats a role class on the same element. Fix: doc_page's packs slot in apps/docs/build/templates.mjs.`);
    const undrawn = packs.roles.filter((c) => !roles.used.has(c));
    if (undrawn.length) errors.push(`apps/docs/docs/roles.html: draws no preview for ${undrawn.slice(0, 5).map((c) => "." + c).join(", ")}${undrawn.length > 5 ? ` and ${undrawn.length - 5} more` : ""}, so no review renders it. Fix: ROLE_PREVIEW in apps/docs/build/templates.mjs.`);
    const reliefs = [...readFileSync(join(root, "packages/core/generated/nowind.css"), "utf8").matchAll(/\.(relief-[\w-]+)/g)].map((m) => m[1]);
    const unshown = [...new Set(reliefs)].filter((c) => !mats.used.has(c));
    if (unshown.length) errors.push(`apps/docs/docs/materials.html: shows no part with ${unshown.map((c) => "." + c).join(", ")}. Fix: MATERIAL_DEMOS["reliefs"] in apps/docs/build/templates.mjs.`);
    const reset = readFileSync(join(root, "packages/core/generated/reset.css"), "utf8").split("\n").find((l) => l.includes("text-box: trim-both cap")) || "";
    const siteJs = readFileSync(join(root, "apps/docs/shared/site.js"), "utf8");
    for (const n of ["6", "7", "8", "9", "10", "11"]) {
      for (const c of [`h-${n}`, `size-${n}`]) if (!new RegExp(`\\.${c}[,)]`).test(reset)) errors.push(`packages/core/generated/reset.css: a control sized ${c} doesn't trim its label to its cap height, as every other size on the ladder does. Fix: LADDER_NUM in tooling/build/utilities.mjs.`);
      if (!siteJs.includes(`.h-${n},`)) errors.push(`apps/docs/shared/site.js: the audits don't count h-${n} as a control height. Fix: add .h-${n} beside the other ladder heights in its control lists.`);
    }
  }

  // Tailwind classes Nowind leaves out (nowind.manifest.json's tailwind.omitted) stay out of the bundle, what to write
  // instead exists, and README.md's "What Nowind leaves out" names each.
  {
    const bundle = readFileSync(join(root, "packages/core/dist/nowind.all.min.css"), "utf8");
    const classes = new Set([...bundle.matchAll(/\.((?:[\w-]|\\.)+)/g)].map((m) => m[1].replace(/\\(.)/g, "$1")));
    const readme = readFileSync(join(root, "README.md"), "utf8");
    const section = (readme.split("### What Nowind leaves out")[1] || "").split(/\n## /)[0];
    for (const o of JSON.parse(readFileSync(join(root, "packages/core/generated/nowind.manifest.json"), "utf8")).tailwind?.omitted || []) {
      const re = new RegExp(o.match);
      const hit = [...classes].find((c) => re.test(c));
      if (hit) errors.push(`packages/core/generated/nowind.manifest.json: tailwind.omitted says ${o.names[0]} is left out, but the bundle defines ${hit}. Fix: drop the omission (and its README line), or the class.`);
      for (const u of o.use) if (!classes.has(u)) errors.push(`packages/core/generated/nowind.manifest.json: tailwind.omitted points ${o.names[0]} at ${u}, which the bundle doesn't define. Fix: name a class that exists.`);
      if (!o.names.some((n) => section.includes("`" + n.replace(/\*$/, "")))) errors.push(`README.md: "What Nowind leaves out" doesn't name ${o.names[0]}. Fix: list it with what to write instead.`);
    }
  }

  // CDN links point at the npm packages (cdn.jsdelivr.net/npm/nowind-ui@X/…, and @nowind-ui/<dir>@X/… for each package
  // in tooling/build/packages.mjs) and at files the package they name ships.
  {
    const packages = [...PACKAGES.filter(({ dir }) => existsSync(join(root, "packages", dir, "package.json"))).map(({ dir, name }) => [name, `packages/${dir}/package.json`, `packages/${dir}/`])];
    const examples = existsSync(join(root, "packages/nowind-ui/examples")) ? readdirSync(join(root, "packages/nowind-ui/examples")).filter((n) => n.endsWith(".html")).map((n) => `packages/nowind-ui/examples/${n}`) : [];
    const entry = PACKAGES.flatMap(({ dir }) => [`packages/${dir}/llms.txt`, `packages/${dir}/agents.json`]);
    for (const page of ["README.md", ...PACKAGES.map(({ dir }) => `packages/${dir}/README.md`), "apps/docs/index.html", "apps/docs/build/templates.mjs", ...entry, "packages/catalogs/dist/components.index.json", ...examples]) {
      if (!existsSync(join(root, page))) continue;
      const text = readFileSync(join(root, page), "utf8");
      if (/cdn\.jsdelivr\.net\/gh\/kimgranlund\/nowind@/.test(text)) errors.push(`${page}: links the GitHub copy on jsDelivr. Fix: link the npm package, https://cdn.jsdelivr.net/npm/nowind-ui@<version>/….`);
      for (const [name, file, dir] of packages) {
        if (!existsSync(join(root, file))) continue;
        const pkg = JSON.parse(readFileSync(join(root, file), "utf8"));
        // A folder (a base URL for fetchLintData) ships when a file under it does.
        const ships = (f) => (pkg.files || []).some((g) => f.endsWith("/") && g.startsWith(f) ? true : g.endsWith("/") ? f.startsWith(g) : new RegExp("^" + g.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, "[^/]*") + "$").test(f));
        for (const m of text.matchAll(new RegExp(`cdn\\.jsdelivr\\.net\\/npm\\/${name.replace(/[./]/g, "\\$&")}@[^/]+\\/([^"'\`)\\s<&\\\\]+)`, "g"))) if (!ships(m[1]) || !existsSync(join(root, dir, m[1]))) errors.push(`${page}: links ${m[1]} on the CDN, which ${name} doesn't ship. Fix: link a file under ${file}'s files.`);
      }
    }
  }

  // The agent entry files (tooling/build/agents.mjs): every package has llms.txt and agents.json at its root and ships
  // both, agents.json names its own package, the components index stays under INDEX_BUDGET, and each of its records
  // points at a contract the package ships (its CDN links are checked with the others above).
  {
    for (const { dir, name } of PACKAGES) {
      const pkgFile = join(root, "packages", dir, "package.json");
      if (!existsSync(pkgFile)) continue;
      const { files = [], description } = JSON.parse(readFileSync(pkgFile, "utf8"));
      if (!description?.trim() || description.length > 160 || !description.includes("llms.txt"))
        errors.push(`packages/${dir}/package.json: describe the package and point agents to llms.txt in at most 160 characters.`);
      for (const f of ["llms.txt", "agents.json"]) {
        if (!existsSync(join(root, "packages", dir, f))) errors.push(`packages/${dir}/${f}: missing. Fix: node tooling/build/agents.mjs.`);
        if (!files.includes(f)) errors.push(`packages/${dir}/package.json: doesn't ship ${f}, the agent entry file. Fix: add it to files and exports.`);
      }
      const file = `packages/${dir}/agents.json`;
      if (!existsSync(join(root, file)) || !existsSync(join(root, "packages", dir, "llms.txt"))) continue;
      const a = JSON.parse(readFileSync(join(root, file), "utf8"));
      const llms = readFileSync(join(root, "packages", dir, "llms.txt"), "utf8");
      if (a.package !== name) errors.push(`${file}: names ${a.package}, not ${name}. Fix: tooling/build/agents.mjs.`);
      const base = `https://cdn.jsdelivr.net/npm/nowind-ui@${a.version}/dist/`;
      for (const n of ["classes.manifest.json", "tokens.registry.json"]) {
        const url = base + "manifests/" + n;
        if (a.registries?.find((r) => r.name === n)?.url !== url || !llms.includes(url)) errors.push(`${file}: missing lookup registry ${n}.`);
      }
      if (a.load?.css !== base + "nowind.min.css" || ["roles", "recipes"].some((p) => a.load.packs?.[p] !== base + `nowind.${p}.min.css`) ||
          a.load.a2ui !== `https://cdn.jsdelivr.net/npm/@nowind-ui/a2ui@${a.version}/dist/js/a2ui.bundle.js` || !a.load.model?.includes("Roles and recipes are optional packs") ||
          !a.load.model.includes("separate A2UI runtime") || !llms.includes(a.load.model) || /every class exists|holds every class|core includes recipes/i.test(a.description + llms))
        errors.push(`${file}: distinguish core utilities, optional packs and the separate runtime.`);
      // Check whole strings. A prose link scan stops at the space before a stray export name.
      for (const [symbol, key, npm, url] of [
        ["icons", "svg", "@nowind-ui/components/icons/index.js", `https://cdn.jsdelivr.net/npm/@nowind-ui/components@${a.version}/dist/icons/index.js`],
        ["inlineIcons", "inline", "@nowind-ui/a2ui", `https://cdn.jsdelivr.net/npm/@nowind-ui/a2ui@${a.version}/dist/js/a2ui.bundle.js`],
      ]) {
        if (a.load?.icons?.[key] !== url || a.imports?.[symbol]?.url !== url || a.imports?.[symbol]?.npm !== npm)
          errors.push(`${file}: invalid ${symbol} import. Use the full URL and the exported npm specifier in tooling/build/agents.mjs.`);
        for (const source of [npm, url]) if (!llms.includes(`import { ${symbol} } from "${source}"`))
          errors.push(`packages/${dir}/llms.txt: missing ${symbol} import from ${source}.`);
      }
      if (!a.lookup?.includes("bg-accent-1-9") || !a.lookup.includes("--accent-1-9") || !llms.includes(a.lookup)) errors.push(`${file}: missing class and token lookup example.`);
    }
    // Import the built modules in the checkout being checked, including in isolated self-test copies.
    const probe = spawnSync(process.execPath, ["--input-type=module", "-e", `
      import { createRequire } from "node:module";
      import { icons } from "./packages/components/dist/icons/index.js";
      import { inlineIcons } from "./packages/a2ui/dist/js/a2ui.bundle.js";
      for (const [dir, specifier, file] of [
        ["components", "@nowind-ui/components/icons/index.js", "./dist/icons/index.js"],
        ["a2ui", "@nowind-ui/a2ui", "./dist/js/a2ui.bundle.js"],
      ]) {
        const resolve = createRequire(new URL("./packages/" + dir + "/package.json", import.meta.url)).resolve;
        if (resolve(specifier) !== resolve(file)) throw new Error("Wrong icon export for " + specifier);
      }
      if (!inlineIcons('<i class="icon ph ph-check"></i>', icons).includes("<svg")) process.exit(1);
    `], { cwd: root, encoding: "utf8" });
    if (probe.status !== 0) errors.push(`agent icon exports must render an inline SVG. ${probe.error || probe.stderr.slice(0, 400)}`);
    const file = "packages/catalogs/dist/components.index.json";
    if (existsSync(join(root, file))) {
      const text = readFileSync(join(root, file), "utf8"), budget = 96 * 1024;  // about 24k tokens
      if (Buffer.byteLength(text) > budget) errors.push(`${file}: ${Buffer.byteLength(text)} bytes, over its budget of ${budget}, so it no longer fits a prompt. Fix: shorten its records in tooling/build/agents.mjs.`);
      const index = JSON.parse(text);
      if (!index.requires?.icons?.includes('import { icons } from "@nowind-ui/components/icons/index.js"') ||
          !index.requires.icons.includes('import { inlineIcons } from "@nowind-ui/a2ui"'))
        errors.push(`${file}: incorrect icon import guidance. Use the npm exports in tooling/build/agents.mjs.`);
      checkAgentExamples(index, JSON.parse(readFileSync(join(root, "packages/catalogs/dist/nowind.catalog.json"), "utf8")), errors);
      for (const x of index.items || []) {
        const dir = x.kind === "component" ? "components" : "patterns";
        if (!existsSync(join(root, "packages", dir, x.contract || ""))) errors.push(`${file}: ${x.kind} ${x.id} points at ${x.contract}, which @nowind-ui/${dir} doesn't ship. Fix: tooling/build/agents.mjs.`);
        if (!x.purpose) errors.push(`${file}: ${x.kind} ${x.id} has no purpose. Fix: its summary in the docs entry, or its contract's description.`);
      }
    }
    const chooser = "packages/catalogs/dist/chooser.json";
    if (existsSync(join(root, chooser)) && existsSync(join(root, file))) {
      const jobs = new Set(Object.values(JSON.parse(readFileSync(join(root, chooser), "utf8")).pages || {}).flatMap((p) => p.jobs.map((j) => `${j.kind}:${j.use}`)));
      for (const x of JSON.parse(readFileSync(join(root, file), "utf8")).items || []) if (!jobs.has(`${x.kind}:${x.id}`)) errors.push(`${chooser}: no job picks the ${x.kind} ${x.id}. Fix: PAGE_KINDS in tooling/build/chooser.mjs must cover its group.`);
    }
  }

  // 7. AGENTS.md and the folder contracts name every file in the repo (by path, glob or directory), and every path they
  // name is a source or built file a clean checkout has. A folder contract (CONTEXT.md, INDEX.md, INSTRUCTIONS.md,
  // CONTRIBUTING.md, or a package root's AGENTS.md) names files in its own folder and in the folders a root row hands it (a row whose first cell is only folders and that
  // links the folder's CONTEXT.md). A root route row reaches every contract, and no folder but the root has an
  // AGENTS.md or CLAUDE.md (every package under packages/ has a CONTEXT.md). A folder's file tables live in its
  // INDEX.md, beside its CONTEXT.md: each has the other, the CONTEXT.md links it, and no CONTEXT.md holds a
  // `| Path |` table.
  {
    const PACKAGE_ROOTS = [];
    const mdFiles = (dir) => readdirSync(join(root, dir)).flatMap((n) => {
      const p = dir ? `${dir}/${n}` : n;
      if (statSync(join(root, p)).isDirectory()) return n.startsWith(".") || n === "node_modules" || n === "review" ? [] : mdFiles(p);
      return n.endsWith(".md") ? [p] : [];
    });
    const nested = mdFiles("").filter((p) => p.includes("/"));
    for (const p of nested.filter((p) => /(^|\/)(AGENTS|CLAUDE)\.md$/.test(p) && !PACKAGE_ROOTS.includes(dirname(p)))) errors.push(`${p}: a nested entry file, which Codex and Claude Code don't reach before the first edit. Fix: only the root has an AGENTS.md or CLAUDE.md; put the folder's routes in its CONTEXT.md, its file rows in its INDEX.md and its rules in its INSTRUCTIONS.md, reached by a route row in AGENTS.md.`);
    const contracts = nested.filter((p) => /(^|\/)(CONTEXT|INDEX|INSTRUCTIONS|CONTRIBUTING)\.md$/.test(p) || PACKAGE_ROOTS.some((d) => p === `${d}/AGENTS.md`));
    const parse = (name) => {
      const text = readFileSync(join(root, name), "utf8");
      const fenced = [...text.matchAll(/```[^\n]*\n([\s\S]*?)```/g)].map((m) => m[1]);
      const prose = text.replace(/```[\s\S]*?```/g, "");
      const tokens = [...fenced, ...[...prose.matchAll(/`([^`\n]+)`/g)].map((m) => m[1])].flatMap((t) => t.split(/\s+/));
      const rows = text.split("\n").filter((l) => l.startsWith("| "));
      const handed = rows.filter((l) => /^\| (`[\w/-]+\/`(, )?)+ \|/.test(l) && /[\w/-]+\/CONTEXT\.md/.test(l));
      return { name, rows, handed, refs: new Set(tokens.filter((t) => /^[\w.*/-]+$/.test(t) && /[./]/.test(t))), rowDirs: rows.filter((l) => !handed.includes(l)).map((l) => /^\| `([\w/-]+\/)`/.exec(l)?.[1]).filter(Boolean), scope: [""] };
    };
    const top = parse("AGENTS.md");
    const docs = [top, ...contracts.map((c) => ({ ...parse(c), scope: [`${dirname(c)}/`] }))];
    for (const row of top.handed) {
      const folders = [...row.split(" | ")[0].matchAll(/`([\w/-]+\/)`/g)].map((m) => m[1]);
      const to = new Set([...row.matchAll(/([\w/-]+)\/CONTEXT\.md/g)].map((m) => `${m[1]}/`));
      for (const d of docs) if (to.has(d.scope[0])) d.scope.push(...folders);
    }
    const glob = (pat) => new RegExp("^" + pat.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, "[^/]*") + "$");
    const covers = (f) => docs.some((d) => d.scope.some((s) => f.startsWith(s)) && ([...d.refs].some((r) => r === f || (r.includes("*") && glob(r).test(f))) || d.rowDirs.some((dir) => f.startsWith(dir))));
    const home = (f) => docs.filter((d) => d.name.endsWith("INDEX.md") && d.scope.some((s) => f.startsWith(s))).sort((a, b) => b.scope[0].length - a.scope[0].length)[0]?.name || "the table in AGENTS.md, Files at the root";
    const rules = ignoreRules(root);
    const listed = [
      ...readdirSync(root).filter((n) => n !== ".lane.json" && /\.(css|json|md|html)$/.test(n)),
      ...[".claude", ".claude/agents", ".codex", ".codex/agents", ".github", ".github/workflows", ".github/rulesets", "apps", "apps/docs", "apps/docs/build", "apps/playground", "tooling/build", "tooling/checks", "tooling/release", "evals", "packages/core/src", "packages/core/src/theme", "packages/core/generated", "packages/core/generated/theme", "packages/core/dist", "packages/core/examples", "packages",
        ...PACKAGES.flatMap(({ dir }) => ["", "/lib", "/src", "/schema", "/dist", "/dist/js", "/test"].map((x) => `packages/${dir}${x}`))].flatMap((d) => existsSync(join(root, d)) ? readdirSync(join(root, d)).filter((n) => /\.(css|json|md|html|js|mjs|py|yml|toml)$/.test(n)).map((n) => `${d}/${n}`) : []),
    ].filter((f) => isOutput(f) || !isIgnored(rules, f, false));
    for (const f of listed) if (!covers(f) && !f.endsWith("/INDEX.md")) errors.push(`${f}: neither AGENTS.md nor a contract of its folder names it. Fix: add its row to ${home(f)}.`);
    // A named path counts only when a clean checkout has it: a source (tracked by git, or in sourceFiles, the one list
    // in a self-test copy, which has no .git) or a built file, which the build writes before the check runs. A file on
    // disk that git ignores (the review folder's output, local settings) passes on the owner's machine and fails on CI.
    let tracked = [];
    if (existsSync(join(root, ".git"))) try { tracked = execFileSync("git", ["ls-files", "-z"], { cwd: root, encoding: "utf8", maxBuffer: 64 << 20 }).split("\0").filter(Boolean); } catch {}
    const sources = new Set([...sourceFiles(root), ...tracked]);
    const real = (p) => sources.has(p) || (isOutput(p) && existsSync(join(root, p)));
    const realDir = (p) => existsSync(join(root, p)) && (isOutput(p) || [...sources].some((f) => f.startsWith(p)) || readdirSync(join(root, p), { recursive: true }).some((n) => isOutput(`${p}${n}`.split(sep).join("/"))));
    for (const d of docs) for (const r of d.refs) {
      if (!r.includes("/") || /^(https?:|\.\.?\/|@|--)/.test(r) || /[{}]/.test(r) || !/(\.(css|json|md|html|js|mjs|py|toml|yml)|\/)$/.test(r.split(/[#:]/)[0])) continue;
      const path = r.split(/[#:]/)[0].replace(/^\//, "");
      const matches = path.includes("*") ? (existsSync(join(root, dirname(path))) ? readdirSync(join(root, dirname(path))).map((n) => `${dirname(path)}/${n}`).filter((f) => glob(path).test(f)) : []) : null;
      const on = matches ? matches.length > 0 : existsSync(join(root, path));
      const ok = matches ? matches.some(real) : path.endsWith("/") ? realDir(path) : real(path);
      if (!on) errors.push(`${d.name}: names ${r}, which doesn't exist. Fix: update the path.`);
      else if (!ok) errors.push(`${d.name}: names ${r}, which a clean checkout doesn't have: it is on disk but neither tracked by git, a source (sourceFiles in tooling/build/build.mjs) nor a built file. Fix: name a committed or built file; an ignored one (the review folder's output, local settings) is never named.`);
    }
    for (const c of contracts.filter((c) => /(^|\/)(CONTEXT|INDEX)\.md$/.test(c))) {
      const dir = dirname(c), index = c.endsWith("INDEX.md"), other = `${dir}/${index ? "CONTEXT" : "INDEX"}.md`;
      if (!existsSync(join(root, other))) errors.push(`${c}: has no ${other} beside it. Fix: every folder contract has both: CONTEXT.md for its routes and rules, INDEX.md for its file tables.`);
      else if (index && !/\]\((\.\/)?INDEX\.md[#)]/.test(readFileSync(join(root, other), "utf8"))) errors.push(`${c}: ${other} doesn't link it, so no agent finds the files. Fix: a route row in ${other} such as "Find what a file here is | [INDEX.md](INDEX.md#files)".`);
      if (!index && /^\|\s*Path\s*\||^## (Files|Built files|Scripts)\s*$/m.test(readFileSync(join(root, c), "utf8"))) errors.push(`${c}: holds a file table (| Path | or a Files, Built files or Scripts section). Fix: move it to ${other}; CONTEXT.md keeps the routes and rules.`);
    }
    for (const c of contracts.filter((c) => !c.endsWith("INDEX.md"))) if (!top.rows.some((l) => l.includes(c))) errors.push(`${c}: no route row in AGENTS.md reaches it, so no agent reads it. Fix: add a row to the route table in AGENTS.md that names it and says when to load it.`);
  }

  // Every package under packages/ (tooling/build/packages.mjs): its name, the version every package shares (the newest
  // release in the changelog), the exact repository URL provenance needs with its own folder, every range on another
  // of Nowind's packages at that version, every path it exports, ships or runs, and a copy of the root's LICENSE; and
  // package-lock.json, which npm ci installs from, holds each package at that version with the same ranges.
  {
    const released = /^## (\d+\.\d+\.\d+) \(/m.exec(readFileSync(join(root, "CHANGELOG.md"), "utf8"))?.[1];
    const url = "git+https://github.com/kimgranlund/nowind.git";
    const ours = new Set([...PACKAGES.map((p) => p.name), "nowind-ui"]);
    const leaves = (v) => typeof v === "string" ? [v] : Object.values(v || {}).flatMap(leaves);
    const license = readFileSync(join(root, "LICENSE"));
    const lock = existsSync(join(root, "package-lock.json")) ? JSON.parse(readFileSync(join(root, "package-lock.json"), "utf8")) : null;
    if (!lock) errors.push("package-lock.json: missing, so npm ci fails. Fix: npm install --package-lock-only, and commit it.");
    for (const { dir, name } of PACKAGES) {
      const at = `packages/${dir}`, file = `${at}/package.json`;
      if (!existsSync(join(root, at))) continue;
      if (!existsSync(join(root, file))) { errors.push(`${file}: missing. Fix: every folder under packages/ is a package (tooling/build/packages.mjs names it ${name}).`); continue; }
      const p = JSON.parse(readFileSync(join(root, file), "utf8"));
      if (p.name !== name) errors.push(`${file}: name ${p.name}, but tooling/build/packages.mjs names it ${name}.`);
      if (p.version !== released) errors.push(`${file}: version ${p.version}, but the newest release in CHANGELOG.md is ${released}. Fix: every package shares the version; tooling/release/release.mjs sets it.`);
      if (p.repository?.url !== url || p.repository?.directory !== at) errors.push(`${file}: repository must be ${url} with directory ${at}, or npm's provenance check fails the publish.`);
      for (const k of ["dependencies", "peerDependencies"]) for (const [dep, range] of Object.entries(p[k] || {})) if (ours.has(dep) && range !== released) errors.push(`${file}: depends on ${dep} ${range}, but every package is ${released}. Fix: set it to ${released}; tooling/release/release.mjs sets every range with the version.`);
      const targets = [p.style, p.types, ...Object.values(p.bin || {}), ...leaves(p.exports), ...(p.files || [])].filter((t) => t && !t.includes("*"));
      for (const t of targets) if (!existsSync(join(root, at, t))) errors.push(`${file}: names ${t}, which doesn't exist in ${at}/. Fix: the path, or the script that writes it (tooling/build/CONTEXT.md).`);
      if (!existsSync(join(root, at, "LICENSE")) || !readFileSync(join(root, at, "LICENSE")).equals(license)) errors.push(`${at}/LICENSE: isn't a copy of LICENSE. Fix: copy it.`);
      const locked = lock?.packages?.[at];
      if (lock && !locked) errors.push(`package-lock.json: has no entry for ${at}. Fix: npm install --package-lock-only.`);
      if (locked) for (const k of ["version", "dependencies", "peerDependencies"]) if (JSON.stringify(locked[k] ?? null) !== JSON.stringify(p[k] ?? null)) errors.push(`package-lock.json: ${at} ${k} differs from ${file}. Fix: npm install --package-lock-only; tooling/release/release.mjs sets both.`);
      if (dir === "a2ui" && !p.peerDependenciesMeta?.["@nowind-ui/core"]?.optional) errors.push(`${file}: the @nowind-ui/core peer must be optional (peerDependenciesMeta), since the CSS may come from a link.`);
    }
  }

  // The built files are blocked as well as detected: .claude/settings.json denies Claude Code an Edit of each OUTPUTS
  // pattern (a folder as its **), so an agent can't hand-edit one; a shell write is still caught by the build check (4).
  {
    const file = ".claude/settings.json";
    const deny = new Set(existsSync(join(root, file)) ? JSON.parse(readFileSync(join(root, file), "utf8")).permissions?.deny || [] : []);
    for (const p of OUTPUTS) {
      const rule = `Edit(.${p}${p.endsWith("/") ? "**" : ""})`;
      if (!deny.has(rule)) errors.push(`${file}: no ${rule} in permissions.deny, so an agent can hand-edit the built ${p}. Fix: add it (every OUTPUTS pattern in tooling/build/build.mjs has one).`);
    }
  }

  // The reviewer agent is written twice, for Claude Code and for Codex: the same description and the same instructions,
  // so a PR gets the same review from either. The TOML is compared as written, so neither text holds what a TOML string
  // reads as something else: a backslash, or the quotes that end it.
  {
    const md = ".claude/agents/reviewer.md", toml = ".codex/agents/reviewer.toml";
    const read = (f) => existsSync(join(root, f)) ? readFileSync(join(root, f), "utf8") : "";
    const [, head = "", body = ""] = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(read(md)) || [];
    const claude = [/^description: (.*)$/m.exec(head)?.[1], body.trim()];
    const codex = [/^description = "(.*)"$/m.exec(read(toml))?.[1], /^developer_instructions = """\n([\s\S]*?)"""/m.exec(read(toml))?.[1].trim()];
    for (const [i, part] of ["description", "instructions"].entries()) {
      if (!claude[i] || claude[i] !== codex[i]) errors.push(`${toml}: its ${part} differ${i ? "" : "s"} from ${md}. Fix: make the same edit in both.`);
      if (claude[i] && [/[\\"]/, /\\|"""/][i].test(claude[i])) errors.push(`${md}: its ${part} hold${i ? "" : "s"} a backslash or ${i ? "three quotes" : "a quote"}, which ${toml} would read as TOML's own. Fix: say it without, in both.`);
    }
  }

  // README links. A relative link in the root README or a package's own README names a committed file: one the build
  // writes isn't on GitHub (link its jsDelivr copy instead). nowind-ui's README and CHANGELOG, copied in by
  // tooling/build/runtime.mjs, hold no relative link, since npmjs.com would resolve it against packages/nowind-ui/.
  {
    const relative = (text) => [...text.matchAll(/\]\((?![a-z][a-z0-9+.-]*:|#)([^)\s]+)\)/gi)].map((m) => m[1].split("#")[0]);
    const readmes = ["README.md", ...PACKAGES.map((p) => `packages/${p.dir}/README.md`)].filter((f) => !isOutput(f) && existsSync(join(root, f)));
    for (const f of readmes) {
      const base = dirname(f) === "." ? "" : dirname(f) + "/";
      for (const to of new Set(relative(readFileSync(join(root, f), "utf8")))) {
        const target = join(base, to).replace(/\/$/, "");
        if (!existsSync(join(root, target))) errors.push(`${f}: links ${to}, which doesn't exist. Fix: correct the path.`);
        else if (isOutput(target) || isOutput(target + "/")) errors.push(`${f}: links ${to}, a built file that isn't committed, so the link 404s on GitHub. Fix: link its jsDelivr copy (https://cdn.jsdelivr.net/npm/<package>@<version>/...).`);
      }
    }
    for (const f of ["packages/nowind-ui/README.md", "packages/nowind-ui/CHANGELOG.md"]) {
      if (!existsSync(join(root, f))) continue;
      const rel = relative(readFileSync(join(root, f), "utf8"));
      if (rel.length) errors.push(`${f}: ${rel.length} relative link(s) (first: ${rel[0]}), which npmjs.com resolves against packages/nowind-ui/. Fix: tooling/build/runtime.mjs rewrites them to GitHub URLs when it copies the file.`);
    }
  }
  // allFiles (tooling/build/build.mjs) lists the built files but not what another ignore rule covers inside a built
  // folder (.DS_Store), and the agent entry files name the package in every npx command (npx -p <package> <command>),
  // since a bare npx nowind-lint in an empty folder asks the registry for a package of that name, and a bare npx nowind runs the
  // newest release, not the one the file describes.
  {
    const tmp = mkdtempSync(join(tmpdir(), "nowind-allfiles-"));
    try {
      cpSync(join(root, ".gitignore"), join(tmp, ".gitignore"));
      cpSync(join(root, ".gitignore"), join(tmp, "packages", "core", "dist", "a.css"));
      cpSync(join(root, ".gitignore"), join(tmp, "packages", "core", "dist", ".DS_Store"));
      const probe = `import { allFiles } from ${JSON.stringify(join(root, "tooling", "build", "build.mjs"))}; console.log(allFiles(${JSON.stringify(tmp)}).join(" "));`;
      const got = execFileSync("node", ["--input-type=module", "-e", probe], { encoding: "utf8" }).trim();
      if (got !== ".gitignore packages/core/dist/a.css") errors.push(`tooling/build/build.mjs: allFiles lists ${got}, not .gitignore packages/core/dist/a.css. Fix: allFiles, so a file another ignore rule covers (.DS_Store) is skipped inside a built folder too.`);
    } catch (e) { errors.push(`tooling/build/build.mjs: allFiles couldn't run (${e.message.split("\n")[0]}).`); }
    finally { rmSync(tmp, { recursive: true, force: true }); }
    // The self-test's key (keyedFiles in tooling/checks/breaks.mjs) is allFiles, the sources and the built files, so
    // .gitignore is its one skip list.
    try {
      const at = (f) => JSON.stringify(join(root, f));
      const probe = `import { keyedFiles } from ${at("tooling/checks/breaks.mjs")}; import { allFiles } from ${at("tooling/build/build.mjs")}; const k = new Set(keyedFiles(${JSON.stringify(root)})), s = new Set(allFiles(${JSON.stringify(root)})); console.log(JSON.stringify([[...s].filter((f) => !k.has(f)), [...k].filter((f) => !s.has(f))]));`;
      const [missed, extra] = JSON.parse(execFileSync("node", ["--input-type=module", "-e", probe], { encoding: "utf8" }));
      if (missed.length) errors.push(`tooling/checks/breaks.mjs: the self-test's key misses ${missed.length} file(s) (first: ${missed[0]}), so a change there can leave a stale pass. Fix: keyedFiles reads allFiles (tooling/build/build.mjs); what it skips goes in .gitignore, not a list of its own.`);
      if (extra.length) errors.push(`tooling/checks/breaks.mjs: the self-test's key holds ${extra.length} file(s) that are neither sources nor built files (first: ${extra[0]}). Fix: keyedFiles reads allFiles (tooling/build/build.mjs); what it skips goes in .gitignore.`);
    } catch (e) { errors.push(`tooling/checks/breaks.mjs: keyedFiles couldn't run (${e.message.split("\n")[0]}).`); }
    // A break's check stops at the error it expects (collect), a try around that error included, with the break's own
    // options; an error it doesn't expect goes on, and a control runs everything.
    try {
      const probe = `import { verdict, collect } from ${JSON.stringify(join(root, "tooling/checks/breaks.mjs"))};
        let ran; const suite = { check: (root, { until, own } = {}) => { const errors = collect(until); ran = own || ""; ran += 1; errors.push("one"); ran += 2; try { errors.push("two"); } catch { errors.push("caught"); } ran += 3; return errors; } };
        console.log(["one", "two", "none", "!two", "!none"].map((want) => verdict(suite, "", "", want, { own: "o" }).ok + ran).join(" "));`;
      const got = execFileSync("node", ["--input-type=module", "-e", probe], { encoding: "utf8", stdio: "pipe" }).trim();
      if (got !== "trueo1 trueo12 falseo123 falseo123 trueo123") errors.push(`tooling/checks/breaks.mjs: a break its check's first error answers, one its second does inside a try, one none does, a control that is flagged and a clean one pass and run as ${got}, not trueo1 trueo12 falseo123 falseo123 trueo123. Fix: collect and verdict.`);
    } catch (e) { errors.push(`tooling/checks/breaks.mjs: verdict couldn't run (${(e.stderr || e.message).split("\n").find((l) => /Error/.test(l)) || e.message.split("\n")[0]}).`); }
    for (const { dir } of PACKAGES) for (const f of ["llms.txt", "agents.json"]) {
      const file = join(root, "packages", dir, f);
      if (existsSync(file) && /npx nowind\b/.test(readFileSync(file, "utf8"))) errors.push(`packages/${dir}/${f}: runs a command with a bare npx, which with nothing installed fetches the newest version of a package, not the one this file describes. Fix: npx -p <package>@<version> <command> in tooling/build/agents.mjs.`);
    }
  }
  // The next release's changelog entries, one file per PR (tooling/release/changes.mjs), and the fold a release does.
  errors.push(...changeErrors(root));
  {
    const tmp = mkdtempSync(join(tmpdir(), "nowind-changes-"));
    try {
      mkdirSync(join(tmp, "changes"));
      for (const [f, text] of [["CHANGELOG.md", "# Changelog\n\n## 1.0.0 (2026-01-01)\n\n- **Old.** x\n"], ["changes/README.md", "how\n"], ["changes/b.md", "- **B.** b\n  more\n\n"], ["changes/a.md", "- **A.** a"]]) writeFileSync(join(tmp, f), text);
      const probe = `import { foldChanges } from ${JSON.stringify(join(root, "tooling/release/changes.mjs"))}; foldChanges(${JSON.stringify(tmp)}, "1.1.0", "2026-02-02");`;
      execFileSync("node", ["--input-type=module", "-e", probe], { encoding: "utf8", stdio: "pipe" });
      const got = readFileSync(join(tmp, "CHANGELOG.md"), "utf8"), left = readdirSync(join(tmp, "changes")).join(" ");
      if (got !== "# Changelog\n\n## 1.1.0 (2026-02-02)\n\n- **A.** a\n- **B.** b\n  more\n\n## 1.0.0 (2026-01-01)\n\n- **Old.** x\n" || left !== "README.md") errors.push(`tooling/release/changes.mjs: foldChanges writes ${JSON.stringify(got.slice(0, 160))} and leaves ${left || "nothing"}, so a release's notes are wrong. Fix: foldChanges.`);
      // An entry of the wrong shape and a folder each stop it with nothing written.
      const [entry, log] = [join(tmp, "changes", "c.md"), join(tmp, "CHANGELOG.md")];
      for (const [what, set] of [["an entry that isn't a bullet", () => writeFileSync(entry, "## Added\n")], ["a folder named as an entry", () => { rmSync(entry); mkdirSync(entry); }]]) {
        set();
        const before = readFileSync(log, "utf8"), r = spawnSync("node", ["--input-type=module", "-e", probe], { encoding: "utf8" });
        if (r.status === 0 || !existsSync(entry) || readFileSync(log, "utf8") !== before || /EISDIR/.test(r.stderr)) errors.push(`tooling/release/changes.mjs: foldChanges doesn't stop, with nothing written, on ${what}. Fix: changeErrors, which foldChanges runs first.`);
      }
    } catch (e) { errors.push(`tooling/release/changes.mjs: foldChanges couldn't run (${(e.stderr || e.message).split("\n").find((l) => /Error/.test(l)) || e.message.split("\n")[0]}).`); }
    finally { rmSync(tmp, { recursive: true, force: true }); }
  }
  // A release that stops puts back what it changed, staged and created, and leaves an ignored file (tooling/release/restore.mjs).
  {
    const tmp = mkdtempSync(join(tmpdir(), "nowind-restore-"));
    try {
      // Without GIT_DIR and the rest, which a hook sets: they would point these commands at this repository.
      const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith("GIT_")));
      const git = (...a) => execFileSync("git", ["-c", "user.name=check", "-c", "user.email=check@localhost", "-c", "commit.gpgsign=false", "-c", "core.hooksPath=/dev/null", ...a], { cwd: tmp, env, encoding: "utf8", stdio: "pipe" });
      const put = (f, text) => writeFileSync(join(tmp, f), text);
      git("init", "-q");
      for (const f of ["changed", "staged", "deleted"]) put(f, "before\n");
      put(".gitignore", "built\n");
      git("add", "-A");
      git("commit", "-q", "-m", "x");
      put("staged", "after\n"); put("created-staged", "x"); rmSync(join(tmp, "deleted"));
      git("add", "-A");
      put("changed", "after\n"); put("created", "x"); put("built", "x");
      const probe = `import { restore } from ${JSON.stringify(join(root, "tooling/release/restore.mjs"))}; console.log(restore(${JSON.stringify(tmp)}), restore(${JSON.stringify(join(tmp, "missing"))}));`;
      const said = execFileSync("node", ["--input-type=module", "-e", probe], { env, encoding: "utf8", stdio: "pipe" }).trim();
      const left = git("status", "--porcelain").trim().replace(/\s+/g, " ");
      if (said !== "true false" || left || !existsSync(join(tmp, "built"))) errors.push(`tooling/release/restore.mjs: restore leaves ${left || "nothing changed"}${existsSync(join(tmp, "built")) ? "" : ", deletes an ignored file"} and answers ${said} for a tree it can put back and one it can't, so a release that stops isn't undone as it says. Fix: restore.`);
    } catch (e) { errors.push(`tooling/release/restore.mjs: restore couldn't run (${(e.stderr || e.message).split("\n").find((l) => /Error/.test(l)) || e.message.split("\n")[0]}).`); }
    finally { rmSync(tmp, { recursive: true, force: true }); }
  }

  // The lane gate (AGENTS.md, Lanes and merging): tooling/checks/lane.mjs decides each of its CASES as it says, and every
  // check the ruleset requires is a job a workflow runs on pull_request, or a status it posts there, so the ruleset never waits on a check that never reports.
  {
    {
      const r = spawnSync("node", [join(root, "tooling/checks/lane.mjs"), "--self-test"], { encoding: "utf8" });
      const out = r.stdout || "";
      const before = errors.length;
      for (const l of out.split("\n").filter((l) => l.startsWith("tooling/checks/lane.mjs:"))) errors.push(`${l}. Fix: decide or LANE_FLOORS in tooling/checks/lane.mjs, or the case, with AGENTS.md, Lanes and merging.`);
      const done = /^lane: (\d+) cases, 0 error\(s\)$/m.exec(out);
      if (r.status !== 0 && errors.length === before) errors.push(`tooling/checks/lane.mjs: --self-test failed (exit ${r.status}): ${((r.stderr || "") + out).trim().split("\n").slice(-3).join(" / ")}. Fix: the script, so it runs on node: modules alone.`);
      else if (r.status === 0 && !(done && Number(done[1]) > 0)) errors.push(`tooling/checks/lane.mjs: --self-test ran no cases (no "lane: N cases, 0 error(s)" line), so it proves nothing. Fix: run CASES when called as a script.`);
    }
    const laneSrc = readFileSync(join(root, "tooling/checks/lane.mjs"), "utf8");
    for (const m of laneSrc.matchAll(/^import .* from "([^"]+)";$/gm)) if (!m[1].startsWith("node:")) errors.push(`tooling/checks/lane.mjs: imports ${m[1]}, so a change there, outside the deep lane, can stop the lane gate from deciding. Fix: node: modules only.`);
    const wf = join(root, ".github/workflows");
    const jobs = new Set(readdirSync(wf).filter((f) => f.endsWith(".yml")).map((f) => readFileSync(join(wf, f), "utf8")).filter((t) => /^ {2}pull_request(_target)?:/m.test(t)).flatMap((t) => [...(t.split(/^jobs:\n/m)[1] || "").matchAll(/^ {2}([\w-]+):|\/statuses\/.* -f context=([\w-]+)/gm)].map((m) => m[1] || m[2])));
    // The lane is a status, pending while a PR waits. A job of that name would be a second, green check beside it.
    for (const f of readdirSync(wf).filter((f) => f.endsWith(".yml"))) if (/^ {2}["']?lane["']?:|^ {4}name:\s*["']?lane["']?\s*(?:#.*)?$/m.test(readFileSync(join(wf, f), "utf8").split(/^jobs:.*\n/m)[1] || "")) errors.push(`.github/workflows/${f}: has a job named lane, whose green would read as the lane gate's while the status lane is pending. Fix: another job id.`);
    // The type check needs TypeScript, so a job that runs it installs first: a tag's publish job would fail with nothing
    // published. A step that may be skipped or fail (soft) installs nothing the job can count on, nor does npm ci without
    // the development dependencies. A package's own suite (npm test -w) reads no types.
    const TYPED = /tooling\/checks\/(?:check|repo|types)\.mjs|\bnpm (?:test|t|run test)\b(?!.*\s(?:-w|--workspace)\b)/;
    const INSTALLS = /(?:^|&&|;)\s*["']?npm ci\b(?![^\n;&]*--(?:omit[= ]dev|production|only[= ]prod))/m;
    for (const f of readdirSync(wf).filter((f) => f.endsWith(".yml"))) for (const job of (readFileSync(join(wf, f), "utf8").split(/^jobs:.*\n/m)[1] || "").split(/^(?= {2}[\w-]+:)/m)) {
      let installed = false;
      for (const s of steps(job)) {
        const run = s.run.replace(/\\\n/g, " ").replace(/^\s*#.*$/gm, "");
        const typed = TYPED.exec(run);
        if (typed && !installed && !INSTALLS.test(run.slice(0, typed.index))) errors.push(`.github/workflows/${f}: runs ${typed[0]} with no npm ci before it, so the type check has no TypeScript and the job fails. Fix: npm ci first, with the development dependencies, in a step nothing skips.`);
        installed ||= !s.soft && INSTALLS.test(run);
      }
    }
    // The lane's status: pending first, so no older success outlives a run that stops, then what lane.mjs decided. These
    // rules say what is wrong with the usual slips; the pin after them holds the rest of the file, comments aside.
    const plain = (f) => readFileSync(join(wf, f), "utf8").replace(/(^|\s)#.*$/gm, "$1").replace(/[ \t]+$/gm, "").replace(/\n{2,}/g, "\n");
    const lane = plain("lane.yml"), laneJobs = (lane.split(/^jobs:\n/m)[1] || "").split(/^(?= {2}\S)/m).filter((t) => t.trim());
    const softJob = /^ {4}["']?(if|needs|continue-on-error|strategy)["']?:/m.exec(laneJobs[0] || "")?.[1];
    if (laneJobs.length !== 1 || softJob) errors.push(`.github/workflows/lane.yml: ${softJob ? `its job has ${softJob}:, so it can be skipped and leave an older success standing` : `has ${laneJobs.length} jobs, so which one decides isn't sure`}. Fix: one job, with nothing that skips it.`);
    const laneSteps = steps(laneJobs[0] || "", { every: true }).map((s) => [s, [...s.run.matchAll(/\/statuses\/.* -f context=lane -f state=(\S+)/g)].map((m) => m[1])]);
    const [first, ...rest] = laneSteps, posts = rest.filter(([, p]) => p.length);
    if (first?.[0].soft || first?.[1].join() !== "pending") errors.push(`.github/workflows/lane.yml: its first step doesn't post the status lane as pending, so a run that stops leaves an older success standing. Fix: that post, in the first step, before any uses:, with nothing that skips it.`);
    if (posts.length !== 1 || posts[0][0].soft || posts[0][1].join() !== '"$state"' || !/lane\.mjs/.test(posts[0][0].run)) errors.push(`.github/workflows/lane.yml: after the first step, the status lane isn't posted once, with the state tooling/checks/lane.mjs decided. Fix: -f state="$state", in the step that runs it.`);
    const pin = createHash("sha256").update(lane).digest("hex").slice(0, 16);
    if (pin !== LANE_WORKFLOW) errors.push(`.github/workflows/lane.yml: isn't the workflow that was reviewed (${pin}, not ${LANE_WORKFLOW}). Fix: undo the change, or, when it is meant, run its steps against a stand-in for gh, then set LANE_WORKFLOW in tooling/checks/repo.mjs to ${pin}.`);
    // Any other workflow that can write a status or a check could post a green lane of its own.
    for (const f of readdirSync(wf).filter((f) => /\.ya?ml$/.test(f) && f !== "lane.yml")) {
      const may = /["']?\b(statuses|checks)["']?:\s*["']?write\b|\bwrite-all\b/.exec(plain(f));
      if (may) errors.push(`.github/workflows/${f}: may write ${may[1] || "everything"}, so it could post a lane that passes. Fix: leave statuses and checks to .github/workflows/lane.yml.`);
    }
    const rules = JSON.parse(readFileSync(join(root, ".github/rulesets/main.json"), "utf8")).rules || [];
    if (!/^ {2}pull_request_target:/m.test(readFileSync(join(wf, "lane.yml"), "utf8"))) errors.push(`.github/workflows/lane.yml: doesn't run on pull_request_target, so a PR runs its own copy of the lane gate and can loosen it. Fix: on: pull_request_target, with no checkout of the PR's head.`);
    // GitHub alone runs the whole self-test before a merge (AGENTS.md, After a change), so one job of ci.yml runs all three
    // gates, with nothing that lets it pass without them, and the ruleset requires that job.
    const GATES = ["npm run build", "node tooling/checks/check.mjs", "node tooling/checks/check.mjs --self-test --force --since origin/main"];
    const ciJobs = (readFileSync(join(wf, "ci.yml"), "utf8").split(/^jobs:.*\n/m)[1] || "").split(/^(?= {2}[\w-]+:)/m).map((t) => [/^ {2}([\w-]+):/.exec(t)?.[1], t]).filter(([id]) => id);
    const [gate, job] = ciJobs.find(([, t]) => GATES.every((g) => t.split("\n").some((l) => l.replace(/^\s*(- )?run:\s*/, "") === g && /^\s*(- )?run:/.test(l)))) || [];
    if (!gate) errors.push(`.github/workflows/ci.yml: no job runs all three gates (${GATES.join("; ")}), so a green check says nothing and the reviewer, who reads it instead of running them, passes a PR on it. Fix: a run: step for each, in one job.`);
    else {
      const soft = /^\s*(?:- )?(continue-on-error|if|needs|shell):/m.exec(job)?.[1];
      if (soft) errors.push(`.github/workflows/ci.yml: the job ${gate} has ${soft}:, so it can pass, or count as passed, with a gate failing or skipped. Fix: take it out of the job that runs the gates.`);
      if (!rules.find((r) => r.type === "required_status_checks")?.parameters.required_status_checks?.some((c) => c.context === gate)) errors.push(`.github/rulesets/main.json: doesn't require the check ${gate}, which the reviewer reads instead of running the gates, so a PR could merge with them failing. Fix: require it.`);
    }
    for (const { context } of rules.find((r) => r.type === "required_status_checks")?.parameters.required_status_checks || []) if (!jobs.has(context)) errors.push(`.github/rulesets/main.json: requires the check ${context}, which no workflow in .github/workflows runs on pull_request, so every PR waits for it forever. Fix: the job's id, the status's context (lane), or the ruleset.`);
  }

  // 3b. The shipped scripts hold their types (tooling/checks/types.mjs).
  errors.push(...typeErrors(root));

  // 4. The build is deterministic and the tree is what it writes: the sources (sourceFiles) are copied into a fresh
  // folder and built (with twice, into a second one too, and the two compared byte for byte); every built file in root
  // matches the fresh build's, every source the build rewrites (a hand page's stamp) is already as it writes it, every
  // file the build writes matches an OUTPUTS pattern, and .gitignore lists every pattern. Last, since it is the slow part (collect in
  // tooling/checks/breaks.mjs).
  {
    const ignored = new Set((existsSync(join(root, ".gitignore")) ? readFileSync(join(root, ".gitignore"), "utf8") : "").split("\n").map((l) => l.trim()));
    for (const p of OUTPUTS) if (!ignored.has(p)) errors.push(`${p}: an OUTPUTS pattern .gitignore doesn't list. Fix: add the line to .gitignore.`);
    const dirs = [];
    const copy = () => {
      const dir = mkdtempSync(join(tmpdir(), "nowind-check-"));
      dirs.push(dir);
      for (const f of sourceFiles(root)) cpSync(join(root, f), join(dir, f));
      return dir;
    };
    try {
      const built = [];
      for (let k = 0; k < (twice ? 2 : 1); k++) {
        const dir = copy();
        try { build(dir); built.push(dir); } catch (e) { errors.push(`${e.message}. Fix: the script or the files it reads.`); break; }
      }
      if (built.length === dirs.length) {
        const [a, b] = built;
        const filesA = allFiles(a);
        if (b) {
          const filesB = new Set(allFiles(b));
          for (const f of new Set([...filesA, ...filesB])) {
            const same = filesA.includes(f) && filesB.has(f) && readFileSync(join(a, f)).equals(readFileSync(join(b, f)));
            if (!same) errors.push(`${f}: is not deterministic: two fresh builds differ. Fix: make the script that writes it write the same bytes from the same sources (no time, randomness or file order).`);
          }
        }
        const sources = new Set(sourceFiles(root));
        for (const f of filesA) {
          if (isOutput(f)) {
            if (!existsSync(join(root, f))) errors.push(`${f}: missing. Fix: npm run build.`);
            else if (!readFileSync(join(root, f)).equals(readFileSync(join(a, f)))) errors.push(`${f}: differs from what the build writes. Fix: edit its source or script, then npm run build.`);
          } else if (!sources.has(f)) {
            errors.push(`${f}: the build writes it, but no OUTPUTS pattern (tooling/build/build.mjs) covers it. Fix: add a pattern, and the line to .gitignore.`);
          } else if (!readFileSync(join(root, f)).equals(readFileSync(join(a, f)))) {
            errors.push(`${f}: differs from what the build writes. Fix: edit its source or script, then npm run build.`);
          }
        }
        const writes = new Set(filesA.filter(isOutput));
        for (const f of allFiles(root).filter(isOutput)) if (!writes.has(f)) errors.push(`${f}: a built file the build no longer writes. Fix: delete it, then npm run build.`);
      }
    } catch (e) {
      errors.push(`the fresh build couldn't be compared with the tree (${e.message.split("\n")[0]}). Fix: npm run build, or the file it names.`);
    } finally {
      for (const d of dirs) {
        try { rmSync(d, { recursive: true, force: true }); } catch (e) { errors.push(`a fresh build's folder can't be deleted (${e.message.split("\n")[0]}). Fix: the script that leaves a file or folder locked, then delete ${d}.`); }
      }
    }
  }
  return errors;
}

const editExample = (id, change) => (s) => {
  const index = JSON.parse(s);
  change(index.items.find((row) => row.kind === "component" && row.id === id));
  return JSON.stringify(index);
};
const agentIndex = "packages/catalogs/dist/components.index.json";
const patternsIndex = "packages/patterns/dist/index.json";
const packedCSS = "packed CSS agrees with the class, recipe and agent guides";
const packedIndexes = "packed indexes resolve package paths and shared schemas on npm and Pages";

// Each break: a name, the file it changes, the change, and a phrase the error it should cause contains.
export const BREAKS = [
  ["glass faces declared on the root alone", "packages/core/generated/theme/theme.materials.css", (s) => s.replace(":root, .palette {\n  --glass-face-frosted", ":root {\n  --glass-face-frosted"), "the glass faces aren't declared on"],
  ["stale home title", "apps/docs/build/home.html", (s) => s.replace("{{title}}", "Old"), "the share card and homepage use the same copy and N"],
  ["missing starter download", "apps/docs/build/home.html", (s) => s.replace('download="theme.css"', ''), "the starter file is the demonstrated theme and the prompt produces the accent class stack"],
  ["old home drops the query", "apps/docs/build/home.mjs", (s) => s.replace("location.search + ", ""), "the product is the canonical root and the former home keeps the query and fragment"],
  ["private file in a staged guide", "tooling/build/guides.mjs", s => s.replace("return count + 2;", 'writeFileSync(join(out, "brand-system/review.txt"), "private"); return count + 2;'), "the two system guides share the current theme examples and only their public assets"],
  ["a canvas in search results", "tooling/build/discovery.mjs", s => s.replace("[canvas, null]", "[canvas, url + canvas]"), "the sitemap lists only standalone pages"],
  ["directory links lose their fragment", "tooling/build/discovery.mjs", s => s.replace(" + ref.slice(path.length)", ""), "directory links keep query strings and fragments"],
  ["missing Search Console tag", "apps/docs/build/home.html", s => s.replace("google-site-verification", "missing"), "the Search Console tag belongs only to the public product head"],
  ["duplicate calendar titles", "apps/docs/docs/w-calendar.html", (s) => s.replace("Calendar widget · Nowind", "Choose a date · Nowind"), "calendar pages identify distinct examples"],
  ["double product suffix", "apps/docs/docs/c-calendar.html", (s) => s.replace("Choose a date · Nowind", "Choose a date · Nowind · Nowind"), "calendar pages identify distinct examples"],
  ["calendar marks a different day", "apps/docs/docs/c-calendar.html", (s) => s.replace('aria-current="date"', 'aria-current="false"'), "calendar identifies the static days"],
  ["calendar selection missing", "apps/docs/docs/c-calendar.html", (s) => s.replace('aria-pressed="true" aria-label="5 March 2027"', 'aria-pressed="false" aria-label="5 March 2027"'), "calendar identifies the static days"],
  ["month in place of the events widget", "apps/docs/docs/w-calendar.html", (s) => s.replace("doc-calendar-medium-root-title", "doc-calendar-large-root-title"), "calendar sizes match the date, events and month"],
  ["dashboard promising a working search", "apps/docs/docs/b-dashboard.html", (s) => s.replace("See how the dashboard groups", "Search the records and see"), "dashboard describes invoice controls"],
  ["stale docs description", "apps/docs/docs/c-slider.html", (s) => s.replace('<meta name="description" content="', '<meta name="description" content="Stale. '), "reviewed docs metadata reaches the page head"],
  ["old docs browser title", "apps/docs/docs/c-color-picker.html", (s) => s.replace("<title>Color picker", "<title>Colour picker"), "reviewed docs metadata reaches the page head"],
  ["stale provider separator", "apps/docs/docs/p-sign-in.html", (s) => s.replace("grow border-t border-neutral-5", "grow border-t border-neutral-2"), "sign-in separators match the rendered Divider"],
  ["obsolete playground heading", "apps/playground/studio/index.html", (s) => s.replace('<h1 class="sr-only">NOWIND Studio', '<h1 class="sr-only">Design studio'), "the two public playground links name their destinations"],
  ["product icons missing", "apps/docs/build/home.html", (s) => s.replace("{{iconFonts}}", ""), "settings and search use the shared Phosphor glyphs"],
  ["stale sitemap allowed", "tooling/checks/links.mjs", (s) => s.replace('read("sitemap.xml") !== sitemap', 'false'), "publication checks reject altered pages, sitemap, agent files and share image"],
  ["stale share card allowed", "tooling/checks/links.mjs", (s) => s.replace('compare("nowind-share.png", render(dir, card()));', ''), "publication checks reject altered pages, sitemap, agent files and share image"],
  ["calendar action in navigation", "apps/docs/shared/search.json", (s) => {
    const rows = JSON.parse(s);
    rows.find(([, url, kind]) => url === "docs/c-calendar.html" && kind === "Page")[0] = "Choose a date";
    return JSON.stringify(rows);
  }, "calendar browser titles stay out of navigation and the agent chooser"],
  ["site map without one of the pages", "apps/docs/docs/site-map.html", (s) => s.replace(/<li><a href="c-slider\.html"[\s\S]*?<\/li>/, ""), "the site map has every page of the site once"],
  ["site map picture with a tooltip showing", "apps/docs/docs/site-map.html", (s) => s.replace(/(<[^>]*role="tooltip"[^>]*) hidden>/g, "$1>"), "the site map has every page of the site once"],
  ["site map picture with its menus showing", "apps/docs/docs/site-map.html", (s) => s.replace(/(<[^>]*anchor-bottom[^>]*) hidden>/g, "$1>"), "the site map has every page of the site once"],
  ["site map picture with a working link", "apps/docs/docs/site-map.html", (s) => s.replace("<template>", '<template><a href="c-button.html">x</a>'), "the site map has every page of the site once"],
  ["undersized docs header actions", "apps/docs/docs/colour.html", (s) => s.replace('popovertarget="site-settings" class="inline-flex items-center justify-center size-8', 'popovertarget="site-settings" class="inline-flex items-center justify-center size-6'), "docs share the product header actions and one control row"],
  ["docs section link with no target", "apps/docs/docs/colour.html", (s) => s.replace('href="#solid"', 'href="#missing-section"'), "every docs page has working section links and portable examples"],
  ["a password example that submits", "apps/docs/docs/p-sign-in-password.html", (s) => s.replace('<section class="max-w-form', '<form class="max-w-form'), "account examples and their copies cannot submit credentials"],
  ["Media card Setup without its icon stylesheet", "apps/docs/docs/c-media-card.html", (s) => s.replace("/src/light/style.css&quot;", "/src/regular/style.css&quot;"), "Setup and preview load the icon weights used by each example"],
  ["Media card preview without its icon stylesheet", "apps/docs/docs/c-media-card.html", (s) => s.replace('/src/light/style.css"', '/src/regular/style.css"'), "Setup and preview load the icon weights used by each example"],
  ["background class with the wrong swatch", "apps/docs/docs/classes.html", (s) => s.replace(' h-full bg-accent-2-4"></span>', ' h-full bg-accent-2-5"></span>'), "background swatches match the searchable name and declaration in both lists"],
  ["Patterns link shadowed by the main element", "apps/docs/docs/patterns-index.html", (s) => s.replace('<main id="docs-content"', '<main id="content"'), "every docs page has working section links and portable examples"],
  ["copied controls without a versioned bundle", "apps/docs/docs/c-action-menu.html", (s) => s.replace("a2ui.bundle.js", "missing.js"), "every docs page has working section links and portable examples"],
  ["Utilities section sharing a card ID", "apps/docs/utilities.html", (s) => s.replace('<article class="max-w-form', '<article id="card" class="max-w-form'), "every docs page has working section links and portable examples"],
  ["width fraction sharing its decimal target", "apps/docs/docs/classes.html", (s) => s.replace('id="class-w-1-of-5"', 'id="class-w-1_5"'), "each class has one destination shared by search and the manifest"],
  ["Weather chip pointing at the decimal width", "apps/docs/docs/w-weather.html", (s) => s.replace("classes.html#class-w-1-of-5", "classes.html#class-w-1_5"), "each class has one destination shared by search and the manifest"],
  ["Color audits limited to the comparison", "apps/docs/docs/colour.html", (s) => s.replace('<div class="grid grid-cols-2 rounded-md overflow-hidden">', '<div data-example class="grid grid-cols-2 rounded-md overflow-hidden">'), "the button comparisons include live examples and preserve the native reset"],
  ["reset comparison overriding the default height", "apps/docs/docs/resets.html", (s) => s.replace('class="rounded-none">Save', 'class="rounded-none h-8">Save'), "the button comparisons include live examples and preserve the native reset"],
  ["reset comparison outside the browser audits", "apps/docs/docs/resets.html", (s) => s.replace('<div data-example class="grid grid-cols-2 rounded-md overflow-hidden">', '<div class="grid grid-cols-2 rounded-md overflow-hidden">'), "the button comparisons include live examples and preserve the native reset"],
  ["a class gone without a deprecation", "packages/core/generated/classes.manifest.json", (s) => s.replace('"class": "h-7"', '"class": "h-7-x"'), "class h-7 (core) disappeared without a deprecation entry"],
  ["a variant gone without a deprecation", "packages/core/dist/nowind.min.css", (s) => s.replaceAll(".hover\\:bg-neutral-4", ".hover\\:bg-neutral-4x"), "class hover:bg-neutral-4 disappeared without a deprecation entry"],
  ["an export gone without a deprecation", "packages/nowind-ui/package.json", (s) => s.replace('    "./all.css": "./dist/nowind.all.min.css",\n', ""), "export nowind-ui ./all.css disappeared without a deprecation entry"],
  ["a new class the lock doesn't hold", NAMES, (s) => s.replace(/\n\s*"h-7": "[^"]*",/, ""), "doesn't hold class h-7 (core)"],
  ["a deprecated class dropped early", [[NAMES, deprecating({ kind: "class", name: "h-7", since: "1.1.0", use: "h-8", removeIn: "9.0.0" })], ["packages/core/generated/classes.manifest.json", (s) => s.replace('"class": "h-7"', '"class": "h-7-x"')]], null, "class h-7 is deprecated until 9.0.0, but"],
  ["a name deprecated in the release that removes it", NAMES, deprecating({ kind: "class", name: "h-7", since: "2.0.0", use: "h-8", removeIn: "2.0.0" }), "so no release warns of it"],
  ["a deprecated class's variant dropped early", [[NAMES, deprecating({ kind: "class", name: "bg-neutral-4", since: "1.1.0", use: "bg-neutral-5", removeIn: "9.0.0" })], ["packages/core/dist/nowind.min.css", (s) => s.replaceAll(".hover\\:bg-neutral-4", ".hover\\:bg-neutral-4x")]], null, "class hover:bg-neutral-4 disappeared without a deprecation entry"],
  ["a theme class gone without a deprecation", "packages/core/dist/nowind.min.css", (s) => s.replaceAll(".prose", ".prosex"), "class prose (core) disappeared without a deprecation entry"],
  ["an attribute gone without a deprecation", "packages/core/dist/nowind.min.css", (s) => s.replaceAll("[data-tone", "[data-tonex"), "attribute data-tone disappeared without a deprecation entry"],
  ["a file gone without a deprecation", NAMES, (s) => s.replace('"dist/nowind.all.min.css"', '"dist/nowind.gone.min.css"'), "dist/nowind.gone.min.css disappeared without a deprecation entry"],
  ["a command gone without a deprecation", NAMES, (s) => s.replace('"nowind-lint"', '"nowind-gone"'), "nowind-gone disappeared without a deprecation entry"],
  ["a deprecation of a name never held", NAMES, deprecating({ kind: "class", name: "h-nowhere", since: "1.1.0", use: "h-8", removeIn: "9.0.0" }), "deprecates class h-nowhere, which the lock never held"],
  ["a deprecation without its replacement", NAMES, deprecating({ kind: "class", name: "h-7", since: "1.1.0", removeIn: "9.0.0" }), "the deprecation of class h-7 lacks since, use or removeIn"],
  ["a deprecated class that outlives its major", [[NAMES, deprecating({ kind: "class", name: "h-7", since: "1.1.0", use: "h-8", removeIn: "9.0.0" })], ["packages/core/package.json", (s) => s.replace(/"version": "[^"]+"/, '"version": "9.0.0"')]], null, "class h-7 was to be removed in 9.0.0, and 9.0.0 still ships it"],
  ["a deprecation since no release", NAMES, deprecating({ kind: "class", name: "h-7", since: "soon", use: "h-8", removeIn: "9.0.0" }), "class h-7 is deprecated in soon, which is not a release"],
  ["control: a deprecated class gone in its major", [[NAMES, deprecating({ kind: "class", name: "h-7", since: "1.1.0", use: "h-8", removeIn: "9.0.0" })], ["packages/core/package.json", (s) => s.replace(/"version": "[^"]+"/, '"version": "9.0.0"')], ["packages/core/generated/classes.manifest.json", (s) => s.replace('"class": "h-7"', '"class": "h-7-x"')]], null, "!class h-7 "],
  ["a name to be removed in a minor", NAMES, deprecating({ kind: "class", name: "h-7", since: "1.1.0", use: "h-8", removeIn: "1.2.0" }), "which is not a major release"],
  ["a self-test key with a skip list of its own", "tooling/checks/breaks.mjs", (s) => s.replace("export const keyedFiles = (root) => allFiles(root);", 'export const keyedFiles = (root) => allFiles(root).filter((f) => !f.startsWith("evals/"));'), "the self-test's key misses"],
  ["a self-test key holding an ignored file", "tooling/checks/breaks.mjs", (s) => s.replace("export const keyedFiles = (root) => allFiles(root);", 'export const keyedFiles = (root) => [...allFiles(root), "node_modules/x"];'), "neither sources nor built files"],
  ["allFiles counting junk in a built folder", "tooling/build/build.mjs", (s) => s.replace("if (isIgnored(junk, rel, isDir)) continue;", ""), "allFiles lists"],
  ["agent entry file with a bare npx", "packages/nowind-ui/llms.txt", (s) => s.replace(/npx -p nowind-ui@[0-9.]+ nowind-lint/, "npx nowind-lint"), "runs a command with a bare npx"],
  ["agent entry file with a bare npx nowind", "packages/core/agents.json", (s) => s.replace(/npx -p nowind-ui@[0-9.]+ nowind find/, "npx nowind find"), "runs a command with a bare npx"],
  ["agent icon URL includes the export name", "packages/components/agents.json", (s) => s.replace(/("inline": "[^"]+bundle\.js)"/, '$1 (inlineIcons)"'), "invalid inlineIcons import"],
  ["agent icon npm path is a CDN path", "packages/core/agents.json", (s) => s.replace('"@nowind-ui/components/icons/index.js"', '"@nowind-ui/components/dist/icons/index.js"'), "invalid icons import"],
  ["agent icon helper missing from bundle", "packages/a2ui/dist/js/a2ui.bundle.js", (s) => s.replace("export { inlineIcons };", ""), "agent icon exports must render an inline SVG"],
  ["agent instructions omit the helper import", "packages/tools/llms.txt", (s) => s.replace('import { inlineIcons } from "@nowind-ui/a2ui"', "missing"), "missing inlineIcons import"],
  ["agent index names an unexported icon path", agentIndex, (s) => s.replace("@nowind-ui/components/icons/index.js", "@nowind-ui/components/dist/icons/index.js"), "incorrect icon import guidance"],
  ["icon helper named elsewhere but imported from the wrong subpath", agentIndex, s => {
    const index = JSON.parse(s);
    index.requires.icons = index.requires.icons.replace('"@nowind-ui/a2ui"', '"@nowind-ui/a2ui/dist/js/a2ui.bundle.js"') + ' See "@nowind-ui/a2ui".';
    return JSON.stringify(index);
  }, "incorrect icon import guidance"],
  ["agent icon npm export removed", "packages/components/package.json", (s) => s.replace('"./icons/*"', '"./missing/*"'), "agent icon exports must render an inline SVG"],
  ["agent entry file missing", "packages/tools/agents.json", () => null, "packages/tools/agents.json: missing"],
  ["roles pack missing p-surface", "packages/nowind-ui/dist/nowind.roles.min.css", s => s.replaceAll(".p-surface", ".missing-surface"), packedCSS],
  ["scope incorrectly needs the roles pack", "packages/core/dist/manifests/classes.manifest.json", s => {
    const data = JSON.parse(s);
    data.classes.find(c => c.class === "scope").pack = "roles";
    return JSON.stringify(data);
  }, packedCSS],
  ["recipe load example drops its pack", "packages/tools/agents.json", s => {
    const data = JSON.parse(s);
    delete data.load.examples.btn.pack;
    return JSON.stringify(data);
  }, packedCSS],
  ["recipe advice links a repository file", "packages/tools/llms.txt", s => s.replace("nowind.recipes.min.css", "nowind.recipes.css"), packedCSS],
  ["class projection drops the pack", "apps/playground/playground-agent.mjs", s => s.replace('" pack=" +', '" " +'), packedCSS],
  ["component files resolved from dist", "packages/components/dist/index.json", s => s.replace('"base": "../"', '"base": "./"'), packedIndexes],
  ["pattern index lists a missing file", patternsIndex, s => s.replace("patterns/sign-in.json", "patterns/sign-in-missing.json"), packedIndexes],
  ["patterns omit the common schema", patternsIndex, s => {
    const data = JSON.parse(s);
    delete data.schemaDependencies["common.schema.json"];
    return JSON.stringify(data);
  }, packedIndexes],
  ["patterns reference another schema version", patternsIndex, s => {
    const data = JSON.parse(s);
    data.schemaDependencies["common.schema.json"].version = "0.0.0";
    return JSON.stringify(data);
  }, packedIndexes],
  ["component index uses a different package version", "packages/components/dist/index.json", s => {
    const data = JSON.parse(s);
    data.version = "0.0.0";
    return JSON.stringify(data);
  }, packedIndexes],
  ["index gives an unexported npm subpath for icons", "packages/components/dist/index.json", s =>
    s.replace("@nowind-ui/components/icons/index.js", "@nowind-ui/components/dist/icons/index.js"), packedIndexes],
  ["agent index linking a file no package ships", "packages/catalogs/dist/components.index.json", (s) => s.replace('"schema": "https://cdn.jsdelivr.net/npm/@nowind-ui/catalogs@', '"schema": "https://cdn.jsdelivr.net/npm/@nowind-ui/catalogs@0.0.0/dist/nowind.catalogue.json", "x": "'), "links dist/nowind.catalogue.json on the CDN"],
  ["chooser missing a part", "packages/catalogs/dist/chooser.json", (s) => s.replace(/,\s*\{\s*"job": "[^"]*",\s*"use": "button",[\s\S]*?\n {8}\}/, ""), "no job picks the component button"],
  ["agent component without an A2UI mapping", agentIndex, (s) => {
    const index = JSON.parse(s);
    index.items.push({ kind: "component", id: "html-only", a2ui: null, example: null });
    return JSON.stringify(index);
  }, "!component html-only:"],
  ["agent example missing catalog coverage", agentIndex, editExample("button", (x) => { x.a2ui = null; x.example = null; delete x.schema; delete x.exampleChildren; }), "missing example for Button"],
  ["agent example duplicate node", agentIndex, editExample("accordion", (x) => { x.exampleChildren.push(x.exampleChildren[0]); }), "duplicate example id children1"],
  ["agent example cycle", agentIndex, editExample("accordion", (x) => { x.example.children = ["root"]; }), "cycle at example child root"],
  ["agent example unreachable child", agentIndex, editExample("accordion", (x) => { x.example.children = []; }), "unreachable example child children1"],
  ["agent example unknown node", agentIndex, editExample("accordion", (x) => { x.exampleChildren[0].component = "Nonexistent"; }), "unknown example node Nonexistent"],
  ["agent example missing surface", agentIndex, (s) => {
    const index = JSON.parse(s);
    index.items.find((row) => row.kind === "widget").id = "missing";
    return JSON.stringify(index);
  }, "widget missing: missing catalog surface"],
  ["agent example missing a child", agentIndex, editExample("accordion", (x) => { x.example.children = ["gone"]; }), "accordion: missing example child gone"],
  ["agent example has a renderer-only prop", agentIndex, editExample("calendar", (x) => { x.example.days = []; }), "calendar: days isn't in the schema"],
  ["agent example child invalid", agentIndex, editExample("dialog", (x) => { delete x.exampleChildren[1].label; }), "dialog: needs label"],
  ["agent example missing root id", agentIndex, editExample("button", (x) => { delete x.example.id; }), "button: needs a root example"],
  ["agent calendar missing icons", agentIndex, editExample("calendar", (x) => { delete x.icons; }), "calendar: rendered examples require icons=true"],
  ["agent text with spurious icons", agentIndex, editExample("text", (x) => { x.icons = true; }), "text: rendered examples require icons=false"],
  ["agent lookup missing token registry", "packages/core/agents.json", (s) => s.replace('"name": "tokens.registry.json"', '"name": "missing"'), "missing lookup registry tokens.registry.json"],
  ["agent guide bundles recipes in core", "packages/core/llms.txt", (s) => s.replace("Roles and recipes are optional packs", "Core includes recipes"), "distinguish core utilities"],
  ["agent lookup omits the utility", "packages/core/agents.json", (s) => s.replace("bg-accent-1-9", "bg-other"), "missing class and token lookup example"],
  ["package summary over the limit", "packages/core/package.json", (s) => s.replace('"description": "', '"description": "' + "x".repeat(161)), "describe the package and point agents to llms.txt"],
  ["package summary missing its agent pointer", "packages/catalogs/package.json", (s) => s.replace("Agents can start with llms.txt.", ""), "describe the package and point agents to llms.txt"],
  ["agent index over its budget", "packages/catalogs/dist/components.index.json", (s) => s.replace('"version":', `"pad": "${"x".repeat(100000)}",\n  "version":`), "over its budget"],
  ["a README link to a built file", "README.md", (s) => s.replace(/https:\/\/cdn\.jsdelivr\.net\/npm\/nowind-ui@[^/]+\/dist\/manifests\/nowind\.manifest\.json/, "packages/core/generated/nowind.manifest.json"), "a built file that isn't committed"],
  ["a README link to a missing file", "packages/core/README.md", (s) => s + "\nSee [the guide](docs/guide.md).\n", "links docs/guide.md, which doesn't exist"],
  ["a relative link in nowind-ui's README", "packages/nowind-ui/README.md", (s) => s + "\nSee [the agent guide](AGENTS.md).\n", "relative link(s) (first: AGENTS.md)"],
  ["hand-edited A2UI catalog", "packages/catalogs/dist/a2ui.catalog.json", (s) => s.replace('"catalogId": "nowind"', '"catalogId": "nowind-edited"'), "packages/catalogs/dist/a2ui.catalog.json: differs"],
  ["runtime copy out of step", "packages/a2ui/dist/js/a2ui.js", (s) => s.replace('"./render.mjs"', '"../../components/lib/render.mjs"'), "packages/a2ui/dist/js/a2ui.js: differs from what the build writes"],
  ["A2UI package version out of step with nowind-ui", "packages/a2ui/package.json", (s) => s.replace(/"version": "[^"]+"/, '"version": "0.0.1"'), "packages/a2ui/package.json: version 0.0.1, but the newest release in CHANGELOG.md is"],
  ["an internal range off the shared version", "packages/a2ui/package.json", (s) => s.replace(/"@nowind-ui\/catalogs": "[^"]+"/, '"@nowind-ui/catalogs": "0.0.1"'), "packages/a2ui/package.json: depends on @nowind-ui/catalogs 0.0.1"],
  ["a lockfile off the shared version", "package-lock.json", (s) => s.replace(/("packages\/a2ui": \{\s*"name": "@nowind-ui\/a2ui",\s*"version": )"[^"]+"/, '$1"0.0.1"'), "package-lock.json: packages/a2ui version differs from packages/a2ui/package.json"],
  ["a missing lockfile", "package-lock.json", () => null, "package-lock.json: missing, so npm ci fails"],
  ["an A2UI styles peer made required", "packages/a2ui/package.json", (s) => s.replace('"optional": true', '"optional": false'), "packages/a2ui/package.json: the @nowind-ui/core peer must be optional"],
  ["package version out of step with the changelog", "packages/nowind-ui/package.json", (s) => s.replace(/"version": "[^"]+"/, '"version": "0.0.1"'), "packages/nowind-ui/package.json: version 0.0.1, but the newest release in CHANGELOG.md is"],
  ["hand-edited generated file", "packages/core/generated/nowind.css", (s) => s + "\n.hand-edit { color: red; }\n", "packages/core/generated/nowind.css: differs from what the build writes"],
  ["a built file the build no longer writes", "packages/core/dist/stale.css", (s) => s + ".stale { color: red; }\n", "packages/core/dist/stale.css: a built file the build no longer writes"],
  ["file no entry names", "apps/docs/unlisted.html", () => "<!doctype html>\n", "apps/docs/unlisted.html: neither AGENTS.md nor a contract of its folder names it"],
  ["generated file no row names", "packages/core/generated/unlisted.css", () => "@layer nowind;\n", "packages/core/generated/unlisted.css: neither AGENTS.md nor a contract of its folder names it"],
  ["a build script no contract names", "tooling/build/stray.mjs", () => "export {};\n", "tooling/build/stray.mjs: neither AGENTS.md nor a contract of its folder names it"],
  ["a package file no entry names", "packages/tools/src/stray.mjs", () => "export {};\n", "packages/tools/src/stray.mjs: neither AGENTS.md nor a contract of its folder names it"],
  ["file named only by another folder's contract", [["apps/docs/stray.html", () => "<!doctype html>\n"], ["apps/playground/CONTEXT.md", (s) => s + "\n`apps/docs/stray.html` is named here.\n"]], null, "apps/docs/stray.html: neither AGENTS.md nor a contract of its folder names it"],
  ["folder contract naming a missing path", "apps/docs/CONTEXT.md", (s) => s + "\n`apps/docs/build/missing.mjs` is named here.\n", "apps/docs/CONTEXT.md: names apps/docs/build/missing.mjs, which doesn't exist"],
  ["folder contract naming an ignored file", [["review/stats.md", () => "# stats\n"], ["tooling/checks/CONTEXT.md", (s) => s + "\nThe last run is in `review/stats.md`.\n"]], null, "tooling/checks/CONTEXT.md: names review/stats.md, which a clean checkout doesn't have"],
  ["a file table left in a folder contract", "apps/playground/CONTEXT.md", (s) => s + "\n| Path | What it is | Edit by hand? |\n|---|---|---|\n", "apps/playground/CONTEXT.md: holds a file table"],
  ["a folder contract with no index", "packages/tools/INDEX.md", () => null, "packages/tools/CONTEXT.md: has no packages/tools/INDEX.md beside it"],
  ["an index its folder contract doesn't link", "packages/catalogs/CONTEXT.md", (s) => s.replaceAll("](INDEX.md", "](FILES.md"), "packages/catalogs/INDEX.md: packages/catalogs/CONTEXT.md doesn't link it"],
  ["folder contract no route reaches", "packages/components/schema/CONTEXT.md", () => "# packages/components/schema\n", "packages/components/schema/CONTEXT.md: no route row in AGENTS.md reaches it"],
  ["nested entry file", "apps/docs/AGENTS.md", () => "# site\n", "apps/docs/AGENTS.md: a nested entry file"],
  ["core names a pack class", "packages/core/generated/nowind.css", (s) => s.replace("@layer nowind.utilities.base {", "@layer nowind.utilities.base {\n  .p-surface { padding: 0; }"), "packages/core/generated/nowind.css: names .p-surface"],
  ["recipe the height defaults miss", "packages/core/generated/defaults.css", (s) => s.replaceAll(', [class~="tab"]', ""), "the recipe tab sets a height"],
  ["role class with no preview", "apps/docs/docs/roles.html", (s) => s.replaceAll(`class="text-display-sm truncate"`, `class="truncate"`), "draws no preview for .text-display-sm"],
  ["pack linked before the core", "apps/docs/docs/roles.html", (s) => s.replace('<link rel="stylesheet" href="../../packages/core/generated/roles.css">\n', "").replace('<link rel="stylesheet" href="../../packages/core/src/fonts.css">', '<link rel="stylesheet" href="../../packages/core/generated/roles.css">\n<link rel="stylesheet" href="../../packages/core/src/fonts.css">'), "links packages/core/generated/roles.css before packages/core/generated/nowind.css"],
  ["relief shown nowhere", "apps/docs/docs/materials.html", (s) => s.replaceAll("relief-etched ", ""), "shows no part with .relief-etched"],
  ["rule outside a sublayer", "packages/core/generated/roles.css", (s) => s + "@layer nowind.utilities {\n  .x-test { color: red; }\n}\n", "packages/core/generated/roles.css: has rules directly in @layer nowind.utilities"],
  ["ladder height the reset doesn't trim", "packages/core/generated/reset.css", (s) => s.replaceAll(".h-9, ", ""), "a control sized h-9 doesn't trim its label"],
  ["Tailwind omission the bundle defines", "packages/core/generated/nowind.manifest.json", (s) => s.replace('"match": "^size-full$"', '"match": "^size-8$"'), "but the bundle defines size-8"],
  ["CDN link to a file the package doesn't ship", "README.md", (s) => s.replace(/(nowind-ui@[^/]+)\/dist\/nowind\.min\.css/, "$1/dist/nowind.bundle.css"), "links dist/nowind.bundle.css on the CDN"],
  ["a build that is not deterministic", "tooling/build/bundle.mjs", (s) => s.replace('writeFileSync(join(dist, "nowind.classless.min.css"), classless);', 'writeFileSync(join(dist, "nowind.classless.min.css"), classless + ".t" + Date.now() + "{}");'), "is not deterministic", { twice: true }],
  ["an output no OUTPUTS pattern covers", "tooling/build/runtime.mjs", (s) => s + '\nwriteFileSync(join(root, "packages/core/generated/stray.txt"), "stray\\n");\n', "no OUTPUTS pattern"],
  ["a built file no deny rule blocks", ".claude/settings.json", (s) => s.replace('      "Edit(./apps/docs/shared/search.json)",\n', ""), "no Edit(./apps/docs/shared/search.json) in permissions.deny"],
  ["a reviewer changed for one agent only", ".codex/agents/reviewer.toml", (s) => s.replace("You did not write it.", ""), "its instructions differ from .claude/agents/reviewer.md"],
  ["a reviewer with a backslash TOML reads as an escape", ".claude/agents/reviewer.md", (s) => s.replace("You did not write it.", "You did not write \\\\d it."), "its instructions hold a backslash or three quotes"],
  ["an ignored file a contract names", [["docs/loops/run/shots/one.json", () => "{}\n"], ["tooling/checks/CONTEXT.md", (s) => s + "\nThe last shot is `docs/loops/run/shots/one.json`.\n"]], null, "tooling/checks/CONTEXT.md: names docs/loops/run/shots/one.json, which a clean checkout doesn't have"],
  ["an OUTPUTS pattern missing from .gitignore", ".gitignore", (s) => s.replace("/apps/docs/shared/search.json\n", ""), ".gitignore doesn't list"],
  ["a stale stamp on a hand page", "apps/docs/components.html", (s) => s.replace("<!--/nowind:head-->", "<!-- stale --><!--/nowind:head-->"), "apps/docs/components.html: differs from what the build writes"],
  ["a workflow no entry names", ".github/workflows/stray.yml", () => "name: stray\n", ".github/workflows/stray.yml: neither AGENTS.md nor a contract of its folder names it"],
  ["a package test file no entry names", "packages/tools/test/stray.mjs", () => "export {};\n", "packages/tools/test/stray.mjs: neither AGENTS.md nor a contract of its folder names it"],
  ["a lane rule that lets a workflow change through", "tooling/checks/lane.mjs", (s) => s.replace('[/^\\.github\\//, "deep", "CI, merge rules and workflows"],', ""), 'case "a workflow change in a quick PR"'],
  ["a lane gate that lets a token through as quick", "tooling/checks/lane.mjs", (s) => s.replace('"deep", "a token or a manifest contract"', '"quick", "a token or a manifest contract"'), 'case "a token in a quick PR"'],
  ["a build check that can't read a built file", [["apps/docs/shared/search.json", () => null], ["apps/docs/shared/search.json/x", () => "x"]], null, "the fresh build couldn't be compared with the tree ("],
  ["a self-test that drops a break's options", "tooling/checks/breaks.mjs", (s) => s.replace("{ ...options, until: expect }", "{ until: expect }"), "a break its check's first error answers"],
  ["a SOL review accepted at the cutoff", "tooling/checks/lane.mjs", (s) => s.replace("now < SOL_UNTIL", "now <= SOL_UNTIL"), 'case "SOL at expiry"'],
  ["a lane gate that takes a hedged verdict", "tooling/checks/lane.mjs", (s) => s.replace("/^pass\\s+\\((?:claude-)?(?:fable|opus|sonnet|haiku)[\\w.-]*\\)\\s+(", "/^pass.*\\s("), 'case "a hedged verdict"'],
  ["a lane gate a PR can rewrite", ".github/workflows/lane.yml", (s) => s.replace("  pull_request_target:\n", "  pull_request:\n"), "doesn't run on pull_request_target"],
  ["a lane gate that imports the repository", "tooling/checks/lane.mjs", (s) => s.replace('import { fileURLToPath } from "node:url";', 'import { fileURLToPath } from "node:url";\nimport { isMain } from "./breaks.mjs";'), "tooling/checks/lane.mjs: imports ./breaks.mjs"],
  ["a lane self-test that runs no cases", "tooling/checks/lane.mjs", (s) => s.replace("if (main) {", "if (false) {"), "--self-test ran no cases"],
  ["a publish that checks without installing", ".github/workflows/publish.yml", (s) => s.replace("run: npm ci --ignore-scripts", "run: echo skipped"), ".github/workflows/publish.yml: runs tooling/checks/check.mjs with no npm ci before it"],
  ["a publish that installs without TypeScript", ".github/workflows/publish.yml", (s) => s.replace("run: npm ci --ignore-scripts", "run: npm ci --omit=dev"), ".github/workflows/publish.yml: runs tooling/checks/check.mjs with no npm ci before it"],
  ["a publish whose install may be skipped", ".github/workflows/publish.yml", (s) => s.replace("        run: npm ci --ignore-scripts", "        if: false\n        run: npm ci --ignore-scripts"), ".github/workflows/publish.yml: runs tooling/checks/check.mjs with no npm ci before it"],
  ["a deploy that tests in a block without installing", ".github/workflows/pages.yml", (s) => s.replace("        run: npm run build", "        run: |\n          # npm ci\n          npm run build\n          npm test"), ".github/workflows/pages.yml: runs npm test with no npm ci before it"],
  ["a deploy that installs and tests in one block", ".github/workflows/pages.yml", (s) => s.replace("        run: npm run build", "        run: |\n          npm ci\n          npm run build\n          npm test"), "!.github/workflows/pages.yml: runs npm test"],
  ["a gates job that skips a gate", ".github/workflows/ci.yml", (s) => s.replace("run: node tooling/checks/check.mjs\n", "run: \"true\"\n"), ".github/workflows/ci.yml: no job runs all three gates"],
  ["a gates job that passes with a gate failing", ".github/workflows/ci.yml", (s) => s.replace("    timeout-minutes: 60\n", "    timeout-minutes: 60\n    continue-on-error: true\n"), "the job gates has continue-on-error:"],
  ["a gates job that waits for another", ".github/workflows/ci.yml", (s) => s.replace("    timeout-minutes: 60\n", "    timeout-minutes: 60\n    needs: lint\n"), "the job gates has needs:"],
  ["a ruleset that stops requiring the gates", ".github/rulesets/main.json", (s) => { const j = JSON.parse(s), p = j.rules.find((r) => r.type === "required_status_checks").parameters; p.required_status_checks = p.required_status_checks.filter((c) => c.context !== "gates"); return JSON.stringify(j, null, 2) + "\n"; }, ".github/rulesets/main.json: doesn't require the check gates"],
  ["a self-test that runs a whole check for one error", "tooling/checks/breaks.mjs", (s) => s.replace("if (hit) throw new Found(hit);", ""), "a break its check's first error answers"],
  ["a self-test that clears a flagged control", "tooling/checks/breaks.mjs", (s) => s.replace("e.includes(expect.slice(1))", "e.includes(expect)"), "a break its check's first error answers"],
  ["a changelog that collects entries again", "CHANGELOG.md", (s) => s.replace("\n## ", "\n## Unreleased\n\n- **New.** x\n\n## "), "CHANGELOG.md: has an Unreleased section"],
  ["a release that folds in a malformed entry", "tooling/release/changes.mjs", (s) => s.replace("if (wrong.length)", "if (false)"), "with nothing written, on an entry that isn't a bullet"],
  ["a release that keeps the entry files", "tooling/release/changes.mjs", (s) => s.replace("  for (const f of files) rmSync(join(root, f));\n", ""), "tooling/release/changes.mjs: foldChanges writes"],
  ["a stopped release that leaves its changes staged", "tooling/release/restore.mjs", (s) => s.replace('git("reset", "-q", "--hard");', 'git("checkout", "--", ".");'), "tooling/release/restore.mjs: restore leaves"],
  ["a stopped release that says a failed restore worked", "tooling/release/restore.mjs", (s) => s.replace("catch { return false; }", "catch { return true; }"), "tooling/release/restore.mjs: restore leaves"],
  ["a lane job that reads as the lane gate", ".github/workflows/lane.yml", (s) => s.replace("  decide:\n", "  lane:\n"), "has a job named lane"],
  ["a lane job shown as the lane gate", ".github/workflows/lane.yml", (s) => s.replace("  decide:\n", "  decide:\n    name: lane\n"), "has a job named lane"],
  ["a lane run that starts on an older success", ".github/workflows/lane.yml", (s) => s.replace("-f state=pending", "-f state=success"), "its first step doesn't post the status lane as pending"],
  ["a lane run that checks out before it blocks", ".github/workflows/lane.yml", (s) => s.replace("      - uses: actions/checkout@v5\n\n", "").replace("    steps:\n", "    steps:\n      - uses: actions/checkout@v5\n"), "its first step doesn't post the status lane as pending"],
  ["a lane run whose first post is a comment", ".github/workflows/lane.yml", (s) => s.replace('            gh api "repos/$GITHUB_REPOSITORY/statuses/$HEAD"', '            exit 0 # gh api "repos/$GITHUB_REPOSITORY/statuses/$HEAD"'), "its first step doesn't post the status lane as pending"],
  ["a lane job that can be skipped", ".github/workflows/lane.yml", (s) => s.replace("  decide:\n", "  decide:\n    if: github.actor != 'x'\n"), "its job has if:"],
  ["a lane workflow changed unseen", ".github/workflows/lane.yml", (s) => s.replace("            gh api", "            false && gh api"), "isn't the workflow that was reviewed"],
  ["another workflow that can post the lane", ".github/workflows/ci.yml", (s) => s.replace(/^jobs:/m, "permissions:\n  statuses: write\n\njobs:"), "ci.yml: may write statuses"],
  ["a lane status that isn't the decision", ".github/workflows/lane.yml", (s) => s.replace('-f state="$state"', "-f state=success"), "the status lane isn't posted once"],
  ["a lane gate that waits on a verdict it can't read", "tooling/checks/lane.mjs", (s) => s.replace("(pending|fail\\b.*)?$/", "/"), 'case "a verdict with a full stop"'],
  ["a lane gate that passes a PR waiting for its review", "tooling/checks/lane.mjs", (s) => s.replace('waits.length ? "pending" : "success"', '"success"'), 'case "standard without review" should be pending'],
  ["a lane gate that posts no status", ".github/workflows/lane.yml", (s) => s.replaceAll("context=lane", "context=lint"), "requires the check lane"],
  ["a required check no workflow runs", ".github/rulesets/main.json", (s) => s.replace('"context": "lane"', '"context": "lint"'), "requires the check lint"],
  ["a wrong name in a script beside its own types", "packages/a2ui/src/kernel.js", (s) => s.replace("this.undone.push(t);", "this.undoen.push(t);"), "Property 'undoen' does not exist"],
  ["a wrong argument in a tools script", "packages/tools/src/lint.browser.mjs", (s) => s.replace("start(tag, attrs, rest === \"/>\");", "start(attrs, tag, rest === \"/>\");"), "types: packages/tools/src/lint.browser.mjs"],
  ["a script the type check doesn't read", "tsconfig.json", (s) => s.replace('"packages/tools/src/find.mjs", ', ""), "packages/tools/src/find.mjs: the type check doesn't read it"],
  ["a script that turns the type check off", "packages/core/src/lens.js", (s) => `// @TS-NoCheck\n${s}`, "packages/core/src/lens.js: turns the type check off"],
  ["a type file that turns the type check off", "packages/a2ui/src/bridge.d.ts", (s) => `// @ts-nocheck\n${s}`, "packages/a2ui/src/bridge.d.ts: turns the type check off"],
  ["an unbuilt tree", "packages/core/dist/nowind.min.css", () => null, "packages/core/dist/nowind.min.css: missing, so the tree isn't built"],
];

const OWN = [...CHECKERS, "tooling/build/pages.mjs", "tooling/build/site-home.mjs", "tooling/build/discovery.mjs", "tooling/build/guides.mjs", "tooling/build/night-shift.mjs", "tooling/build/night-art.mjs", "apps/night-shift/templates.mjs", "apps/night-shift/themes.mjs", "tooling/checks/links.mjs", "tooling/build/home.test.mjs", "apps/docs/build/home.mjs", "tooling/build/surfaces.test.mjs"];
export { OWN as CHECKERS };
export const SUITE = { name: "repo", file: join(repo, "tooling/checks/repo.mjs"), check, BREAKS, CHECKERS: OWN };

if (isMain(import.meta.url)) await main(SUITE);
