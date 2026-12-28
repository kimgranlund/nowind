#!/usr/bin/env node
// The nowind-ui package's checks: its name, repository, every path it names, none of the A2UI files, and its example pages. Usage:
//   node packages/nowind-ui/test/check.mjs                     check this repository
//   node packages/nowind-ui/test/check.mjs --self-test [--force] [--since <ref>]   break a copy each way BREAKS lists and confirm each is caught
//   node packages/nowind-ui/test/check.mjs --list-breaks       one line per break: suite, index, name, expected error, targets
// tooling/checks/check.mjs runs every suite; tooling/checks/breaks.mjs is the harness they share.
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { pageLint } from "../../tools/src/lint.mjs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { repo, CHECKERS, collect, isMain, main } from "../../../tooling/checks/breaks.mjs";

// What @nowind-ui/a2ui (packages/a2ui/) ships from packages/a2ui/dist, and nowind-ui no longer does.
const A2UI_FILES = [...["a2ui.js", "render.mjs", "chart-geometry.mjs", "schema.mjs", "icons.mjs", "bridge.js", "bridge.d.ts", "kernel.js", "kernel.d.ts", "nowind-surface.mjs", "a2ui.bundle.js", "a2ui.d.ts", "a2ui.bundle.d.ts"].map((n) => `js/${n}`),
  "nowind.catalog.json", "nowind.catalog.runtime.json", "manifests/components.manifest.json"];

const titles = {
  "app-frame": "App frame · Nowind example",
  form: "Sign up · Nowind example",
  settings: "Settings and account setup · Nowind example",
};
const descriptions = {
  "app-frame": "See project navigation, an account menu and a chat panel around a sample release notes page.",
  form: "See a sign-up layout with buttons for Google, Apple, GitHub and Microsoft and a work email field.",
  settings: "See notification checkboxes and a language picker above an account setup card with a password strength meter.",
  dashboard: "Review sample revenue figures and an invoice table with status controls.",
  report: "See team activity and page performance figures above a customer table with a search field.",
};

export function check(root, { until } = {}) {
  const errors = collect(until);
  // nowind-ui (packages/nowind-ui), the easy install: its name, the exact repository URL provenance needs, every path it
  // exports, ships or runs, and none of the A2UI files; its version, folder and ranges are held with every package below.
  {
    const file = "packages/nowind-ui/package.json";
    const pkg = existsSync(join(root, file)) ? JSON.parse(readFileSync(join(root, file), "utf8")) : {};
    if (pkg.name !== "nowind-ui") errors.push(`${file}: name ${pkg.name}, but the npm package is nowind-ui.`);
    if (pkg.repository?.url !== "git+https://github.com/kimgranlund/nowind.git") errors.push(`${file}: repository.url must be git+https://github.com/kimgranlund/nowind.git, or npm's provenance check fails the publish.`);
    const leaves = (v) => typeof v === "string" ? [v] : Object.values(v || {}).flatMap(leaves);
    const targets = [pkg.style, ...Object.values(pkg.bin || {}), ...leaves(pkg.exports), ...(pkg.files || [])].filter((t) => !t.includes("*"));
    for (const t of targets) if (!existsSync(join(root, "packages/nowind-ui", t))) errors.push(`${file}: names ${t}, which doesn't exist in packages/nowind-ui/. Fix: the path, or tooling/build/runtime.mjs, which assembles it.`);
    // The A2UI runtime, catalogs and components manifest ship in @nowind-ui/a2ui, not here.
    const moved = A2UI_FILES.map((n) => `dist/${n}`);
    for (const t of [...leaves(pkg.exports), ...(pkg.files || [])]) if (moved.includes(t.replace(/^\.\//, ""))) errors.push(`${file}: ships ${t}, which moved to @nowind-ui/a2ui (packages/a2ui/). Fix: drop it from nowind-ui's files and exports.`);
    for (const k of Object.keys(pkg.exports || {})) if (/^\.\/(a2ui|catalog)/.test(k)) errors.push(`${file}: exports ${k}, which moved to @nowind-ui/a2ui (packages/a2ui/). Fix: drop it; import from @nowind-ui/a2ui.`);
    for (const m of moved.flatMap((x) => [`packages/nowind-ui/${x}`, `packages/core/${x}`])) if (existsSync(join(root, m))) errors.push(`${m}: still in nowind-ui's dist, which ships it, but it moved to @nowind-ui/a2ui (packages/a2ui/dist). Fix: delete it; node tooling/build/runtime.mjs writes packages/a2ui/dist.`);
  }
  // Exercise the shipped command against the shipped copies, without an install or CDN request.
  const cli = join(root, "packages/nowind-ui/dist/js/nowind.cli.mjs");
  if (existsSync(cli)) {
    const args = [cli, "find", "bg-accent-1-9", "--accent-1-9", "--neutral-0", "--bg-page", "--json"];
    let results;
    try { results = JSON.parse(execFileSync(process.execPath, args, { cwd: root, encoding: "utf8" })); }
    catch { errors.push("nowind find: packaged class or token lookup failed. Fix: build the package and its registries."); }
    if (results) {
      const [fill, accent, panel, page] = results.map((x) => x.exact[0]);
      if (fill?.pack !== "core" || !fill.declares.includes("var(--accent-1-9)") || accent?.kind !== "input")
        errors.push("nowind find: the example accent utility must read an input and ship in core.");
      const neutral = JSON.parse(readFileSync(join(root, "packages/core/src/theme/theme.colors.manifest.json"), "utf8")).accents.neutral;
      if (!panel?.purpose || panel.purpose !== neutral || /step 0 of sand/i.test(panel.purpose)) errors.push("nowind find: --neutral-0 must describe the panel alias from the color manifest.");
      if (!page?.purpose || page.purpose !== neutral) errors.push("nowind find: --bg-page must describe the page background from the color manifest.");
    }
  }
  // The example pages (packages/nowind-ui/examples/*.html, tooling/build/agents.mjs): one per kind, each passing the
  // page lint and linking only pinned https URLs, so a copy works anywhere with no install.
  {
    const dir = join(root, "packages/nowind-ui/examples");
    const pages = existsSync(dir) ? readdirSync(dir).filter((n) => n.endsWith(".html")).sort() : [];
    for (const k of ["form", "settings", "dashboard", "report", "app-frame"]) if (!pages.includes(`${k}.html`)) errors.push(`packages/nowind-ui/examples/${k}.html: missing. Fix: EXAMPLES in tooling/build/agents.mjs.`);
    for (const n of pages) {
      const file = `packages/nowind-ui/examples/${n}`, text = readFileSync(join(dir, n), "utf8");
      for (const m of text.matchAll(/\s(?:href|src)="([^"]+)"|\sfrom\s+"([^"]+)"/g)) { const u = m[1] || m[2]; if (!/^https:\/\/cdn\.jsdelivr\.net\/npm\/[^/]+(?:\/[^/@]+)?@\d/.test(u) && !u.startsWith("#")) errors.push(`${file}: links ${u}, not a pinned CDN URL, so a copy of the page breaks. Fix: EXAMPLES in tooling/build/agents.mjs.`); }
      const kind = n.slice(0, -5);
      const title = titles[kind], expected = descriptions[kind];
      if (title && (!text.includes(`<title>${title}</title>`) || text.match(/<title>/g)?.length !== 1))
        errors.push(`${file}: the example title has drifted. Fix: use the approved title in EXAMPLES.`);
      if (expected && (!text.includes(`<meta name="description" content="${expected}">`) || text.match(/<meta name="description"/g)?.length !== 1))
        errors.push(`${file}: the example description has drifted. Fix: use the approved wording for this example in EXAMPLES.`);
      const { problems } = pageLint([{ file, text }]);
      for (const p of problems.slice(0, 3)) errors.push(`${p.slice(0, 300)} Fix: the tree it draws, or EXAMPLES in tooling/build/agents.mjs.`);
    }
  }
  return errors;
}

// Each break: a name, the file it changes, the change, and a phrase the error it should cause contains.
const editRecord = (list, key, name, update) => (s) => {
  const manifest = JSON.parse(s);
  update(manifest[list].find((x) => x[key] === name));
  return JSON.stringify(manifest);
};
const registry = "packages/nowind-ui/dist/manifests/tokens.registry.json";
export const BREAKS = [
  ["accent example assigned to the wrong pack", "packages/nowind-ui/dist/manifests/classes.manifest.json", editRecord("classes", "class", "bg-accent-1-9", (x) => { x.pack = "roles"; }), "accent utility must read an input and ship in core"],
  ["panel alias described as sand step zero", registry, editRecord("tokens", "token", "--neutral-0", (x) => { x.purpose = "Step 0 of sand."; }), "--neutral-0 must describe the panel alias"],
  ["page purpose missing", registry, editRecord("tokens", "token", "--bg-page", (x) => { x.purpose = null; }), "--bg-page must describe the page background"],
  ["dashboard with report description", "packages/nowind-ui/examples/dashboard.html", (s) => s.replace(descriptions.dashboard, descriptions.report), "dashboard.html: the example description has drifted"],
  ["report promising a searchable table", "packages/nowind-ui/examples/report.html", (s) => s.replace("customer table with a search field", "searchable customer table"), "report.html: the example description has drifted"],
  ["example page with a version in its title", "packages/nowind-ui/examples/form.html", (s) => s.replace(titles.form, "Sign up: a Nowind 1.8.0 example"), "form.html: the example title has drifted"],
  ["example page missing its description", "packages/nowind-ui/examples/settings.html", (s) => s.replace(descriptions.settings, ""), "settings.html: the example description has drifted"],
  ["example page linking a relative stylesheet", "packages/nowind-ui/examples/form.html", (s) => s.replace(/href="https:\/\/cdn\.jsdelivr\.net\/npm\/nowind-ui@[^"]*nowind\.min\.css"/, 'href="../dist/nowind.min.css"'), "links ../dist/nowind.min.css, not a pinned CDN URL"],
  ["example page off the page lint", "packages/nowind-ui/examples/dashboard.html", (s) => s.replace('<main class="flex flex-col gap-6 p-6">', '<main class="flex flex-col gap-6 p-6 frobnicate">'), "class frobnicate is not in the bundle"],
  ["A2UI runtime back in nowind-ui's files", "packages/nowind-ui/package.json", (s) => s.replace('"dist/js/",', '"dist/js/",\n    "dist/nowind.catalog.json",'), "packages/nowind-ui/package.json: ships dist/nowind.catalog.json, which moved to @nowind-ui/a2ui"],
];

export { CHECKERS };
export const SUITE = { name: "nowind-ui", file: join(repo, "packages/nowind-ui/test/check.mjs"), check, BREAKS, CHECKERS };

if (isMain(import.meta.url)) await main(SUITE);
