#!/usr/bin/env node
// The tools package's checks: the purge and build plugin self-tests, the JS lint's fixtures, its fix hints, exit codes and page lint, and both tools run without Node. Usage:
//   node packages/tools/test/check.mjs                     check this repository
//   node packages/tools/test/check.mjs --self-test [--force] [--since <ref>]   break a copy each way BREAKS lists and confirm each is caught
//   node packages/tools/test/check.mjs --list-breaks       one line per break: suite, index, name, expected error, targets
// tooling/checks/check.mjs runs every suite; tooling/checks/breaks.mjs is the harness they share.
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { pathToFileURL } from "node:url";
import { execFileSync, spawnSync } from "node:child_process";
import { repo, CHECKERS, isMain, main } from "../../../tooling/checks/breaks.mjs";

// QUICK leaves out the slow part, the nowind command's runs and its find module's (verdict in tooling/checks/breaks.mjs).
export const QUICK = { commands: false };

// What a child process that failed says: its error's line, not the command it ran.
const thrown = (e) => /^\w*Error: .*/m.exec(String(e.stderr || ""))?.[0] || String(e.message).split("\n")[0];

export function check(root, { commands = true } = {}) {
  const errors = [];
  // The purge keeps every dist stylesheet whole when every class is used, and a page's purge keeps its rules.
  try {
    execFileSync("node", [join(root, "packages/tools/src/purge.mjs"), "--self-test"], { cwd: root, encoding: "utf8", stdio: "pipe" });
  } catch (e) {
    const fails = String(e.stdout || "").split("\n").filter((l) => l.startsWith("FAIL"));
    errors.push(`packages/tools/src/purge.mjs --self-test: ${fails.slice(0, 3).join("; ") || String(e.stderr || e.message).trim().split("\n").pop()}. Fix: packages/tools/src/purge.mjs, or the stylesheet syntax it no longer reads.`);
  }

  // The build plugins (packages/tools/src/plugins.mjs, shipped as dist/js/nowind.plugins.mjs): the Vite plugin's hooks and the
  // PostCSS plugin's Once, called with stand-ins over packages/tools/fixtures/plugins, give what the purge command gives.
  try {
    execFileSync("node", [join(root, "packages/tools/src/plugins.mjs"), "--self-test"], { cwd: root, encoding: "utf8", stdio: "pipe" });
  } catch (e) {
    const fails = String(e.stdout || "").split("\n").filter((l) => l.startsWith("FAIL"));
    errors.push(`packages/tools/src/plugins.mjs --self-test: ${fails.slice(0, 3).join("; ") || String(e.stderr || e.message).trim().split("\n").pop()}. Fix: packages/tools/src/plugins.mjs, so a build plugin's output is the purge command's.`);
  }

  // 6c. The JS lint (packages/tools/src/lint.mjs, shipped as dist/js/nowind.lint.mjs) passes the good fixtures, reports each
  // finding its bad fixtures mark (an "expect: rule" comment on the line), and finds in the TSX what it finds in the HTML
  // with the same markup. The docs lint (templates.mjs --lint-file) runs on the same rules, so the two can't drift.
  {
    const fx = join(root, "packages/tools/fixtures/lint");
    const where = (f) => `packages/tools/fixtures/lint/${f}`;
    const js = (f) => {
      try { return JSON.parse(execFileSync(process.execPath, [join(root, "packages/tools/src/lint.mjs"), "--json", join(fx, f)], { cwd: root, encoding: "utf8", stdio: "pipe" })).findings; }
      catch (e) { try { return JSON.parse(e.stdout).findings; } catch { errors.push(`packages/tools/src/lint.mjs: fails on ${where(f)} (${String(e.stderr || e.message).trim().split("\n").pop()}). Fix: packages/tools/src/lint.mjs.`); return null; } }
    };
    const key = (x) => `${x.rule}@${x.line}`;
    for (const f of ["good.html", "good.tsx"]) {
      const got = js(f);
      if (got && got.length) errors.push(`packages/tools/src/lint.mjs: flags the good fixture ${where(f)}: ${got[0].line}: [${got[0].rule}] ${got[0].message.slice(0, 160)}. Fix: packages/tools/src/lint.mjs, or the fixture.`);
    }
    const found = {};
    for (const f of ["bad.html", "bad.tsx"]) {
      const got = js(f);
      if (!got) continue;
      found[f] = got;
      const want = readFileSync(join(fx, f), "utf8").split("\n").flatMap((l, i) => [...l.matchAll(/expect: ([\w-]+)/g)].map((m) => `${m[1]}@${i + 1}`)).sort();
      const have = got.map(key).sort();
      // Counted, not only named: two markers of a rule on one line want two findings.
      const less = (a, b) => { const left = [...b]; return a.filter((x) => { const i = left.indexOf(x); if (i >= 0) left.splice(i, 1); return i < 0; }); };
      const missing = less(want, have), extra = less(have, want);
      if (missing.length || extra.length) errors.push(`packages/tools/src/lint.mjs: ${where(f)} differs from its expect markers: missing ${missing.join(", ") || "none"}; extra ${extra.join(", ") || "none"}. Fix: packages/tools/src/lint.mjs.`);
      for (const r of ["undefined-class", "same-property", "variant-attribute", "step-by-job", "on-solid", "on-state", "defaults"]) if (!want.some((w) => w.startsWith(`${r}@`))) errors.push(`packages/tools/src/lint.mjs: ${where(f)} marks no ${r} finding, so nothing proves the rule. Fix: add a line that breaks it.`);
    }
    // A class a release removed is named with what to write instead, a variant's form too.
    for (const want of ["class gap-gutter was removed in 1.0.0, so it does nothing. Fix: write gap-1.", "class md:px-control was removed in 1.0.0, so it does nothing. Fix: write md:px-4.", "class hover:h-control was removed in 1.0.0, so it does nothing. Fix: write min-h-8, which takes no hover: here."])
      if (found["bad.html"] && !found["bad.html"].some((x) => x.message === want)) errors.push(`packages/tools/src/lint.mjs: doesn't say "${want}" on ${where("bad.html")}. Fix: undefinedClass in packages/tools/src/lint.browser.mjs.`);
    const full = (x) => `${x.rule}@${x.line} ${x.message}`;
    if (found["bad.html"] && found["bad.tsx"]) {
      const a = found["bad.html"].map(full).sort(), b = found["bad.tsx"].map(full).sort();
      const diff = [...a.filter((x) => !b.includes(x)), ...b.filter((x) => !a.includes(x))];
      if (diff.length) errors.push(`packages/tools/src/lint.mjs: reads bad.tsx unlike bad.html, the same markup: ${diff[0].slice(0, 200)}. Fix: the JSX reader in packages/tools/src/lint.browser.mjs.`);
    }
  }

  // The docs lint and the nowind-lint command read pages with two tokenizers (lint.mjs parseTree, docs or not). On markup
  // both read the same way (packages/tools/fixtures/lint/agree.html, and the good and bad fixtures) they must see the same
  // elements, nesting and classes; they differ by design only inside iframe, xmp, noembed, noframes, textarea and title.
  {
    const read = (f, docs) => JSON.parse(execFileSync(process.execPath, ["--input-type=module", "-e",
      `import { readClasses } from ${JSON.stringify(pathToFileURL(join(root, "packages/tools/src/lint.mjs")).href)}; import { readFileSync } from "node:fs";` +
      `process.stdout.write(JSON.stringify(readClasses(readFileSync(${JSON.stringify(join(root, "packages/tools/fixtures/lint", f))}, "utf8"), { docs: ${docs} })));`],
      { cwd: root, encoding: "utf8", stdio: "pipe" }));
    for (const f of ["agree.html", "good.html", "bad.html"]) {
      let a, b;
      try { a = read(f, true); b = read(f, false); }
      catch (e) { errors.push(`packages/tools/src/lint.mjs: readClasses fails on packages/tools/fixtures/lint/${f} (${String(e.stderr || e.message).trim().split("\n").pop()}). Fix: packages/tools/src/lint.mjs.`); continue; }
      const i = a.findIndex((x, k) => x !== b[k]);
      if (i >= 0 || a.length !== b.length) {
        const k = i >= 0 ? i : Math.min(a.length, b.length);
        errors.push(`packages/tools/src/lint.mjs: the docs and CLI readings of packages/tools/fixtures/lint/${f} differ at element ${k + 1}: docs "${(a[k] ?? "none").trim()}", CLI "${(b[k] ?? "none").trim()}". Fix: make the two tokenizers in packages/tools/src/lint.browser.mjs read it alike.`);
      }
    }
  }
  // The lint works from an npm install alone: every string it prints (its Fix: hints and their hint tables) names a shipped file (nowind-ui/manifests/…) or a URL, never a
  // path only the repository has, and a path that doesn't exist exits 2 with one line, not a stack trace.
  {
    const src = ["lint.mjs", "lint.browser.mjs"].map((n) => readFileSync(join(root, "packages/tools/src", n), "utf8")).join("\n");
    const printed = src.split("\n").filter((l) => !/^\s*\/\//.test(l)).join("\n");  // every string the lint can print, not its comments
    for (const m of printed.matchAll(/["`][^"`\n]*?\b((?:packages|apps|tooling)\/[\w./-]+)/g)) errors.push(`packages/tools/src/lint.mjs: a fix hint names ${m[1]}, which npm doesn't ship. Fix: name the shipped copy (nowind-ui/manifests/<file>) or a docs URL.`);
    let out = "", code = 0;
    try { out = execFileSync(process.execPath, [join(root, "packages/tools/src/lint.mjs"), join(root, "no-such-page.html")], { cwd: root, encoding: "utf8", stdio: "pipe" }); }
    catch (e) { code = e.status; out = String(e.stdout || "") + String(e.stderr || ""); }
    if (code !== 2 || /\n\s+at /.test(out)) errors.push(`packages/tools/src/lint.mjs: a path that doesn't exist exits ${code}${/\n\s+at /.test(out) ? " with a stack trace" : ""}, not 2 with one line. Fix: the missing-path check in main.`);
    // Paths that hold no file to check exit 2 and say so, in both modes: a stylesheet is no file the lint reads, and a TSX file no page.
    const empty = mkdtempSync(join(tmpdir(), "nowind-lint-"));
    for (const args of [[empty], [join(root, "packages/core/examples/brand.css")], ["--page", join(root, "packages/tools/fixtures/lint/good.tsx")]]) {
      const r = spawnSync(process.execPath, [join(root, "packages/tools/src/lint.mjs"), ...args], { cwd: root, encoding: "utf8" });
      if (r.status !== 2 || !/nothing checked/.test(r.stdout)) errors.push(`packages/tools/src/lint.mjs${args.length > 1 ? " --page" : ""}: a path with no file to check exits ${r.status}, not 2 with "nothing checked". Fix: main in packages/tools/src/lint.mjs.`);
    }
    // One empty path of several is named on stderr, --json's output stays JSON, and the others decide the exit code.
    for (const mode of [[], ["--page"]]) {
      const r = spawnSync(process.execPath, [join(root, "packages/tools/src/lint.mjs"), ...mode, "--json", empty, join(root, "packages/tools/fixtures/lint/good.html")], { cwd: root, encoding: "utf8" });
      let json = true;
      try { JSON.parse(r.stdout); } catch { json = false; }
      if (r.status === 2 || !json || !r.stderr.includes(`no file to check in ${empty};`)) errors.push(`packages/tools/src/lint.mjs${mode.length ? " --page" : ""}: an empty folder beside a full one isn't named on stderr (exit ${r.status}${json ? "" : ", its --json isn't JSON"}). Fix: main in packages/tools/src/lint.mjs.`);
    }
    // The purge too: content with no file to read exits 2 and writes nothing, and one empty path of several is named.
    const purge = (...content) => spawnSync(process.execPath, [join(root, "packages/tools/src/purge.mjs"), join(root, "packages/core/dist/nowind.min.css"), ...content], { cwd: root, encoding: "utf8" });
    const none = purge(empty), some = purge(empty, join(root, "packages/tools/fixtures/lint/good.html"));
    if (none.status !== 2 || none.stdout) errors.push(`packages/tools/src/purge.mjs: content with no file to read exits ${none.status}, not 2 with nothing written. Fix: the command in packages/tools/src/purge.mjs.`);
    if (some.status !== 0 || !some.stdout || !some.stderr.includes(`no content file in ${empty};`)) errors.push(`packages/tools/src/purge.mjs: an empty folder beside a full one isn't named on stderr (exit ${some.status}). Fix: the command in packages/tools/src/purge.mjs.`);
    rmSync(empty, { recursive: true, force: true });
    // The defaults layer's reading of a start tag: an input's type comes from its type attribute alone, and so does a
    // select's multiple. Each tag takes the field's stack (h-8) or doesn't.
    const TAGS = [['<input type="text" placeholder="e.g. type=image">', true], ['<input data-type="submit">', true], ["<input type=submit>", false], ["<input type=submit/>", true], ["<input TYPE = 'Checkbox'>", false], ["<input>", true],
      ['<select aria-label="Pick multiple">', true], ["<select multiple>", false], ["<select\nsize=4>", false],
      ['<label><input data-type="radio"> Name</label>', true, "text-sm"], ['<label><input class="size-4" type="radio"> Name</label>', false, "text-sm"], ['<label><INPUT type="radio"> Name</label>', false, "text-sm"]];
    try {
      const read = JSON.parse(execFileSync(process.execPath, ["--input-type=module", "-e",
        `import { expandDefaults } from ${JSON.stringify(pathToFileURL(join(root, "packages/tools/src/lint.mjs")).href)};` +
        `process.stdout.write(JSON.stringify(${JSON.stringify(TAGS.map(([t]) => t))}.map((t) => expandDefaults(t))));`], { cwd: root, encoding: "utf8", stdio: "pipe" }));
      TAGS.forEach(([t, want, cls = "h-8"], i) => { if (new RegExp(`\\b${cls}\\b`).test(read[i]) !== want) errors.push(`packages/tools/src/lint.mjs: expandDefaults reads ${JSON.stringify(t)} wrongly (${JSON.stringify(read[i])}). Fix: attributes in packages/tools/src/lint.browser.mjs.`); });
    } catch (e) { errors.push(`packages/tools/src/lint.mjs: expandDefaults fails on a start tag (${thrown(e)}). Fix: expandDefaults in packages/tools/src/lint.browser.mjs.`); }
    // With no data to read (a copy away from core), or data it can't read (a manifest that isn't JSON or is another shape, a
    // stylesheet that is a folder), it says so in one line on stderr and exits 2.
    const away = mkdtempSync(join(tmpdir(), "nowind-lint-"));
    try {
      for (const d of ["js", "manifests"]) mkdirSync(join(away, d));
      for (const f of ["lint.mjs", "lint.browser.mjs"]) writeFileSync(join(away, "js", f), readFileSync(join(root, "packages/tools/src", f)));
      const put = (f, text) => () => writeFileSync(join(away, "manifests", f), text), real = (f) => put(f, readFileSync(join(root, "packages/core/generated", f), "utf8"));
      const sheet = (f) => () => writeFileSync(join(away, f), "");
      const [cls, man, rec] = ["classes.manifest.json", "nowind.manifest.json", "nowind.recipes.manifest.json"];
      for (const [mode, broken, set] of [[[], ""], [["--page"], ""], [[], cls, [real(man), real(rec), sheet("nowind.min.css"), sheet("nowind.roles.min.css"), put(cls, "{ broken")]], [[], cls, [put(cls, '{"classes":[{"name":"flex"}]}')]], [["--page"], man, [real(cls), put(man, "[]")]],
        [[], rec, [real(man), put(rec, "null")]], [[], "nowind.min.css", [real(rec), () => { rmSync(join(away, "nowind.min.css")); mkdirSync(join(away, "nowind.min.css")); }]]]) {
        for (const step of set || []) step();
        const r = spawnSync(process.execPath, [join(away, "js", "lint.mjs"), ...mode, join(root, "packages/tools/fixtures/lint/good.html")], { cwd: away, encoding: "utf8" });
        if (r.status !== 2 || r.stdout || !(broken ? /^nowind-lint: can't read Nowind's .*\n$/ : /^nowind-lint: can't find Nowind's .*\n$/).test(r.stderr) || !r.stderr.includes(broken)) errors.push(`packages/tools/src/lint.mjs${mode.length ? " --page" : ""}: with ${broken ? `a ${broken} it can't read` : "no data to read"} it exits ${r.status}${/\n\s+at /.test(r.stderr) ? " with a stack trace" : ""}, not 2 with one line saying what it can't ${broken ? "read" : "find"}. Fix: readData and main in packages/tools/src/lint.mjs.`);
      }
    } finally { rmSync(away, { recursive: true, force: true }); }
    // Every class of a pack is that pack's, under each variant the name lock gives it; a made-up variant is none's. The
    // core's classes are the lock's and no other name in the stylesheet (a layer's: reset, utilities, bp-md).
    try {
      const locked = JSON.parse(readFileSync(join(root, "packages/core/src/names.lock.json"), "utf8")).classes;
      const packed = ["roles", "recipes"].flatMap((k) => Object.entries(locked[k]).flatMap(([c, v]) => [[c, k], ...v.split(" ").filter(Boolean).map((x) => [`${x}:${c}`, k])]));
      const asked = [...packed, ["nope:p-surface", ""]];
      const core = new Set(Object.entries(locked.core).flatMap(([c, v]) => [c, ...v.split(" ").filter(Boolean).map((x) => `${x}:${c}`)]));
      const defined = JSON.parse(execFileSync(process.execPath, ["--input-type=module", "-e",
        `import { classData } from ${JSON.stringify(pathToFileURL(join(root, "packages/tools/src/lint.mjs")).href)}; process.stdout.write(JSON.stringify([...classData().defined]));`], { cwd: root, encoding: "utf8", stdio: "pipe" }));
      // Text in a sheet that holds a dot, a quote or a bracket is no class, and hides none of those after it.
      const sheet = String.raw`@layer nowind.reset{.a{mask:url("data:x.org'rotate(4.5)'")}.b{mask:url(y.svg)}.c::before{content:"\".no"}.d{opacity:.5}}`;
      const seen = execFileSync(process.execPath, ["--input-type=module", "-e",
        `import { classData, setLintData } from ${JSON.stringify(pathToFileURL(join(root, "packages/tools/src/lint.browser.mjs")).href)};` +
        `setLintData(${JSON.stringify({ classes: { classes: [] }, manifest: { packs: { roles: [] } }, recipes: { classes: [] }, css: sheet })}); process.stdout.write([...classData().defined].join(" "));`], { cwd: root, encoding: "utf8", stdio: "pipe" });
      if (seen !== "a b c d") errors.push(`packages/tools/src/lint.browser.mjs: reads the classes "${seen}" from a sheet with "a b c d". Fix: names in packages/tools/src/lint.browser.mjs.`);
      const more = defined.filter((c) => !core.has(c)), gone = [...core].filter((c) => !defined.includes(c));
      if (more.length) errors.push(`packages/tools/src/lint.mjs: takes ${more.slice(0, 5).join(", ")} for a class of the core, which the name lock doesn't have. Fix: names in packages/tools/src/lint.browser.mjs, or the name lock for a new class.`);
      if (gone.length) errors.push(`packages/tools/src/lint.mjs: doesn't know ${gone.slice(0, 5).join(", ")}, which the name lock gives the core. Fix: names in packages/tools/src/lint.browser.mjs.`);
      const homes = JSON.parse(execFileSync(process.execPath, ["--input-type=module", "-e",
        `import { classHome } from ${JSON.stringify(pathToFileURL(join(root, "packages/tools/src/lint.mjs")).href)}; import { readFileSync } from "node:fs";` +
        `process.stdout.write(JSON.stringify(JSON.parse(readFileSync(0, "utf8")).map(classHome)));`], { cwd: root, encoding: "utf8", input: JSON.stringify(asked.map(([c]) => c)) }));
      const lost = asked.findIndex(([, k], i) => homes[i] !== k);
      if (lost >= 0) errors.push(`packages/tools/src/lint.mjs: takes ${asked[lost][0]} for ${homes[lost] ? `a class of the ${homes[lost]} pack` : homes[lost] === null ? "a class of the core" : "no class at all"}, not ${asked[lost][1] ? `one of the ${asked[lost][1]} pack` : "no class"}. Fix: packs in packages/tools/src/lint.browser.mjs, or its data in packages/tools/src/lint.mjs.`);
    } catch (e) {
      errors.push(`packages/tools/src/lint.mjs: the packs' classes couldn't be checked against packages/core/src/names.lock.json (${e.message.split("\n")[0]}). Fix: the name lock, or packages/tools/src/lint.mjs.`);
    }
    let page = "";
    try { execFileSync(process.execPath, [join(root, "packages/tools/src/lint.mjs"), "--page", join(root, "packages/tools/fixtures/lint/page.html")], { cwd: root, encoding: "utf8", stdio: "pipe" }); }
    catch (e) { page = String(e.stdout || ""); }
    if (!/geometryContract/.test(page)) errors.push("packages/tools/src/lint.mjs --page: runs no geometry audit on packages/tools/fixtures/lint/page.html, whose button has no height. Fix: pageLint in packages/tools/src/lint.browser.mjs.");
    // A field's two ends: each field in fields.html is linted on its own page, and gives the one finding its line expects, or none.
    const fields = readFileSync(join(root, "packages/tools/fixtures/lint/fields.html"), "utf8").split("\n").filter((l) => l.includes("<input")).map((l) => [l.replace(/\s*<!--.*-->/, "").trim(), /expect: (.*?) -->/.exec(l)?.[1]]);
    let got = null;
    try { got = JSON.parse(execFileSync(process.execPath, ["--input-type=module", "-e",
      `import { pageLint } from ${JSON.stringify(pathToFileURL(join(root, "packages/tools/src/lint.mjs")).href)};` +
      `process.stdout.write(JSON.stringify(${JSON.stringify(fields.map(([l]) => l))}.map((l) => pageLint([{ file: "fields.html", text: l }]).problems)));`], { cwd: root, encoding: "utf8", stdio: "pipe" })); }
    catch (e) { errors.push(`packages/tools/src/lint.mjs --page: fails on a field of packages/tools/fixtures/lint/fields.html (${thrown(e)}). Fix: pageLint in packages/tools/src/lint.browser.mjs.`); }
    if (!fields.some(([, want]) => want) || fields.every(([, want]) => want)) errors.push("packages/tools/fixtures/lint/fields.html: needs fields that pass and fields marked expect:. Fix: the fixture.");
    if (got) fields.forEach(([l, want], i) => {
      if (want ? got[i].length !== 1 || !got[i][0].includes(want) : got[i].length) errors.push(`packages/tools/src/lint.mjs --page: field ${i + 1} of packages/tools/fixtures/lint/fields.html gives ${got[i].length ? `"${got[i][0].slice(0, 160)}"` : "no finding"}, not ${want ? `"${want}"` : "none"}. Fix: fieldEnds in packages/tools/src/lint.browser.mjs, or the fixture.`);
    });
  }
  // The browser modules (lint.browser.mjs, purge.browser.mjs) import nothing and use nothing of Node's: each runs in a bare
  // context with only the web's fetch, which serves the built package, and gives what the Node module gives.
  {
    const fx = (f) => JSON.stringify(readFileSync(join(root, "packages/tools/fixtures/lint", f), "utf8"));
    const RUNS = {
      lint: ['await fetchLintData("https://cdn.test/dist");', `[lint(${fx("bad.html")}, { file: "bad.html" }), lint(${fx("bad.tsx")}, { file: "src/bad.tsx" }), pageLint([{ file: "page.html", text: ${fx("page.html")} }])]`],
      purge: ["", `purgeContent(await (await fetch("https://cdn.test/dist/nowind.min.css")).text(), [${fx("good.html")}], ["tier-*"], true)`],
    };
    for (const [name, [ready, call]] of Object.entries(RUNS)) {
      const file = `packages/tools/src/${name}.browser.mjs`;
      const script = `import { readFileSync } from "node:fs"; import { runInNewContext } from "node:vm";
        const fetch = async (url) => { const text = readFileSync(${JSON.stringify(join(root, "packages/nowind-ui/dist"))} + url.replace("https://cdn.test/dist", ""), "utf8"); return { ok: true, json: async () => JSON.parse(text), text: async () => text }; };
        const src = readFileSync(${JSON.stringify(join(root, file))}, "utf8").replace(/^export (?=(?:async )?(?:function|const) )/gm, "");
        const page = await runInNewContext("(async () => {" + src + ${JSON.stringify(`\n${ready} return JSON.stringify(${call}); })()`)}, { fetch });
        const { lint, pageLint, purgeContent } = await import(${JSON.stringify(pathToFileURL(join(root, `packages/tools/src/${name}.mjs`)).href)});
        process.stdout.write(page === JSON.stringify(${call}) && page.length > 100 ? "same" : "differ");`;
      const r = spawnSync(process.execPath, ["--input-type=module", "-e", script], { cwd: root, encoding: "utf8" });
      if (r.status !== 0) errors.push(`${file}: doesn't run without Node (${/^\w*Error: .*/m.exec(r.stderr)?.[0] || `exit ${r.status}`}). Fix: ${file}, which imports nothing and uses only what every browser has; reading files belongs in packages/tools/src/${name}.mjs.`);
      else if (r.stdout !== "same") errors.push(`${file}: gives something else in a page than packages/tools/src/${name}.mjs gives in Node. Fix: ${file}.`);
    }
  }
  // The shipped commands, single files that hold their browser module's text (tooling/build/runtime.mjs), print what the
  // sources print: a name both halves declare, legal in two modules, would stop the copy from loading.
  for (const [name, ...args] of [["lint", "--json", "packages/tools/fixtures/lint/bad.html", "packages/tools/fixtures/lint/bad.tsx"], ["purge", "packages/core/dist/nowind.min.css", "packages/tools/fixtures/lint/good.html"]]) {
    const [src, copy] = [`packages/tools/src/${name}.mjs`, `packages/nowind-ui/dist/js/nowind.${name}.mjs`].map((f) => spawnSync(process.execPath, [join(root, f), ...args], { cwd: root, encoding: "utf8", maxBuffer: 1 << 26 }));
    if (src.status !== copy.status || src.stdout !== copy.stdout) errors.push(`packages/nowind-ui/dist/js/nowind.${name}.mjs: doesn't print what packages/tools/src/${name}.mjs prints (${/^\w*Error: .*/m.exec(copy.stderr)?.[0] || `exit ${copy.status}, the source's ${src.status}`}). Fix: packages/tools/src/${name}.mjs or tooling/build/runtime.mjs, then npm run build.`);
  }
  // The nowind command, from its source and its shipped copy: lint and purge print and exit as the tools do, find says
  // what each kind of name is, and a name nothing holds, a missing name and a missing command have their own exit codes.
  if (commands) try {
    const run = (file, args) => spawnSync(process.execPath, [join(root, file), ...args], { cwd: root, encoding: "utf8", maxBuffer: 1 << 26 });
    const same = (a, b) => a.status === b.status && a.stdout === b.stdout && a.stderr === b.stderr;
    for (const [cli, dir] of [["packages/tools/src/cli.mjs", "packages/tools/src/"], ["packages/nowind-ui/dist/js/nowind.cli.mjs", "packages/nowind-ui/dist/js/nowind."]]) {
      const fix = `Fix: packages/tools/src/cli.mjs or packages/tools/src/find.mjs${cli.includes("/dist/") ? ", or their copies in tooling/build/runtime.mjs" : ""}.`;
      for (const args of [["lint", "packages/tools/fixtures/lint/bad.html"], ["purge", "packages/core/dist/nowind.min.css", "nowhere"], ["purge", "packages/core/dist/nowind.min.css", "packages/tools/fixtures/lint/good.html"]])
        if (!same(run(cli, args), run(`${dir}${args[0]}.mjs`, args.slice(1)))) errors.push(`${cli}: nowind ${args.join(" ")} isn't what nowind-${args.join(" ")} prints and exits with. ${fix}`);
      const FOUND = [["btn", 0, "btn: a recipe"], ["hover:bg-accent-1-9", 0, "background-color: var(--accent-1-9)"], ["--text-base", 0, "read, not set\n  value"], ["--body-lg--font-family", 0, "value     Inter, "], ["--ease-out", 0, "value     0"], ["hover:rounded", 1, "rounded-sm"], ["dark:bg-neutral-1", 1, "dark:bg-neutral-1: not in Nowind; write"], ["md:rounded-full", 1, "doesn't ship md:rounded-full"], ["scope", 0, "note      Every length"], ["dark", 0, "color-scheme: dark"], ["p-surface", 0, "needs     nowind-ui/roles.css"], ["--accent-1-9", 0, "a token you may set"], ["control-sm", 1, "removed in 1.0.0; write h-7 px-3.5"], ["text-gray-700", 1, "not in Nowind; write"], ["rounded", 1, "names that hold it"], ["qqzz", 1, "no class, recipe or token holds this"]];
      const all = run(cli, ["find", ...FOUND.map(([q]) => q)]).stdout.split("\n\n");
      FOUND.forEach(([q, , want], i) => { if (!all[i]?.includes(want)) errors.push(`${cli}: nowind find ${q} doesn't say "${want}". ${fix}`); });
      const imported = spawnSync(process.execPath, ["--input-type=module", "-e", `await import(${JSON.stringify(pathToFileURL(join(root, cli)).href)})`], { encoding: "utf8" });
      if (imported.status !== 0 || imported.stdout || imported.stderr) errors.push(`${cli}: importing it runs the command (exit ${imported.status}). ${fix}`);
      const usage = [[], ["nope"], ["--help"], ["find"], ["find", "--help"]].map((a) => { const u = run(cli, a); return `${u.status}${/usage: nowind (<command>|find <name…>)/.test(u.status ? u.stderr : u.stdout) ? "" : " without the usage"}`; }).join(", ");
      if (usage !== "2, 2, 0, 2, 0") errors.push(`${cli}: no command, a wrong command, --help, find with no name and find --help exit ${usage}, not 2, 2, 0, 2, 0. ${fix}`);
      if (cli.includes("/dist/")) continue;   // the copy is the source's text beside renamed siblings: found and run above
      for (const [q, code] of FOUND) { const got = run(cli, ["find", q]).status; if (got !== code) errors.push(`${cli}: nowind find ${q} exits ${got}, not ${code} (0 is a name you can write as it is). ${fix}`); }
      // Every stable name (the name lock's classes, the token lock's tokens) prints, whatever its records hold, is one you
      // can write, and takes the variants the lock gives it.
      const locked = Object.values(JSON.parse(readFileSync(join(root, "packages/core/src/names.lock.json"), "utf8")).classes).reduce((all, pack) => ({ ...all, ...pack }), {});
      const names = [...Object.keys(locked), ...JSON.parse(readFileSync(join(root, "packages/core/generated/tokens.registry.json"), "utf8")).tokens.map((t) => t.token)];
      const every = run(cli, ["find", ...names]), blocks = every.stdout.trimEnd().split("\n\n");
      const odd = names.findIndex((n, i) => !blocks[i]?.startsWith(`${n}: a `) || /\b(undefined|null|NaN)\b|\[object/.test(blocks[i]));
      if (every.status !== 0 || odd >= 0) errors.push(`${cli}: nowind find on every stable name exits ${every.status} (${/^\w*Error: .*/m.exec(every.stderr)?.[0] || `first wrong: ${names[odd]}`}). ${fix}`);
      else {
        const found = JSON.parse(run(cli, ["find", ...Object.keys(locked), "--json"]).stdout);
        const short = found.find((f) => String(locked[f.query]).split(" ").filter(Boolean).some((v) => !f.exact[0].variants.includes(`${v}:`)));
        if (short) errors.push(`${cli}: nowind find ${short.query} leaves out a variant the name lock gives it. ${fix}`);
      }
      const mixed = run(cli, ["find", "btn", "qqzz"]).status, dashed = run(cli, ["find", "--", "--F"]).status;
      if (mixed !== 1) errors.push(`${cli}: an unknown name beside a known one exits ${mixed}, not 1. ${fix}`);
      if (dashed !== 0) errors.push(`${cli}: nowind find -- --F exits ${dashed}, not 0: -- ends the options, it isn't a name. ${fix}`);
      // With no data to read (a copy away from core), it says so and exits 2.
      const away = mkdtempSync(join(tmpdir(), "nowind-find-"));
      try {
        for (const f of ["cli.mjs", "find.mjs", "purge.browser.mjs"]) writeFileSync(join(away, f), readFileSync(join(root, "packages/tools/src", f)));
        const lost = spawnSync(process.execPath, [join(away, "cli.mjs"), "find", "btn"], { cwd: away, encoding: "utf8" });
        if (lost.status !== 2 || !/^nowind find: can't find manifests\//.test(lost.stderr)) errors.push(`${cli}: nowind find with no data to read exits ${lost.status} (${lost.stderr.split("\n")[0]}), not 2 with what it can't find. ${fix}`);
        // Nor with a manifest that isn't JSON, or is another shape.
        for (const f of ["js", "manifests"]) mkdirSync(join(away, f));
        for (const f of ["cli.mjs", "find.mjs", "purge.browser.mjs"]) writeFileSync(join(away, "js", f), readFileSync(join(away, f)));
        for (const text of ["{ broken", "{}", '{"classes":[{"name":"btn"}]}']) {
          writeFileSync(join(away, "manifests", "classes.manifest.json"), text);
          const odd = spawnSync(process.execPath, [join(away, "js", "cli.mjs"), "find", "btn"], { cwd: away, encoding: "utf8" });
          if (odd.status !== 2 || odd.stdout || !/^nowind find: can't read Nowind's .*classes\.manifest\.json .*\n$/.test(odd.stderr)) errors.push(`${cli}: nowind find with the manifest ${text} exits ${odd.status}${/\n\s+at /.test(odd.stderr) ? " with a stack trace" : ""}, not 2 with one line saying what it can't read. ${fix}`);
        }
      } finally { rmSync(away, { recursive: true, force: true }); }
      try { if (JSON.parse(run(cli, ["find", "btn", "--json"]).stdout)[0].exact[0].is !== "recipe") throw 0; } catch { errors.push(`${cli}: nowind find btn --json isn't the result as data. ${fix}`); }
    }
    // find keeps nothing a caller can change: a result's list is its own.
    const twice = spawnSync(process.execPath, ["--input-type=module", "-e", `import { find } from ${JSON.stringify(pathToFileURL(join(root, "packages/tools/src/find.mjs")).href)};
      const data = { classes: { classes: [{ class: "m-0" }] }, manifest: { retired: { classes: {} }, tailwind: { omitted: [] } }, recipes: { classes: [] }, tokens: { tokens: [] }, css: ".hover\\\\:m-0:hover{margin:0}" };
      const first = find("m-0", data).exact[0].variants; const had = first.join(); first.push("zz:"); process.stdout.write(had + " " + find("zz:m-0", data).exact[0].ships);`], { encoding: "utf8" });
    if (twice.stdout !== "hover: false") errors.push(`packages/tools/src/find.mjs: a changed result changes the next one (gives ${twice.stdout || twice.stderr.split("\n")[0]}). Fix: hand out a copy of the variants.`);
    // find runs without Node: its text after the purge's browser module, in a bare context.
    const bare = `import { runInNewContext } from "node:vm"; import { readFileSync } from "node:fs";
      const text = (f) => readFileSync(${JSON.stringify(join(root, "packages/tools/src/"))} + f, "utf8").replace(/^import .*$/gm, "").replace(/^export (?=(?:async )?(?:function|const) )/gm, "");
      const data = { classes: { classes: [] }, manifest: { retired: { classes: {} }, tailwind: { omitted: [] } }, recipes: { classes: [{ class: "btn", recipe: "flex", use: "" }] }, tokens: { tokens: [] }, css: ".btn{color:red}" };
      process.stdout.write(runInNewContext("(() => {" + text("purge.browser.mjs") + "\\nreturn (() => {" + text("find.mjs") + "\\nreturn find('btn', data).exact[0].is; })(); })()", { data }));`;
    const r = spawnSync(process.execPath, ["--input-type=module", "-e", bare], { cwd: root, encoding: "utf8" });
    if (r.stdout !== "recipe") errors.push(`packages/tools/src/find.mjs: doesn't run without Node (${/^\w*Error: .*/m.exec(r.stderr)?.[0] || `gives ${r.stdout}`}). Fix: packages/tools/src/find.mjs, which works on the data it is handed; reading files belongs in packages/tools/src/cli.mjs.`);
  } catch (e) {   // an error like any other: thrown, it would hide what the rest found (QUICK)
    errors.push(`the nowind command couldn't be checked (${e.message.split("\n")[0]}). Fix: the file it reads: packages/core/src/names.lock.json, packages/core/generated/tokens.registry.json or packages/tools/src/.`);
  }
  // The page lint reads no class or style from a sentence that shows one, nor from data-class, and a > or < in a
  // value, a script or a sample split over elements hides none of a tag's: each line of markup, with what it must find. A
  // page with a template delimiter, or a tag that isn't plain, is read by the quotes alone, its text and data-class too.
  {
    const lines = [
      [`<p data-class="nope-a">Don't write class="nope-b" or style="nope: c".</p>`, ""],
      [`<title>class="nope-a"</title><textarea>class="nope-b"</textarea>`, ""],
      [`<code><b>class="nope-a</b> <b class="nope-b">nope-c"</b></code>`, "nope-b"],
      [`<p>Write class="flex<wbr>gap-4" on it. <span class="nope-a">x</span></p>`, "nope-a"],
      [`<p>Write style="flex<!-- a -->gap-4". <span style="nope: c">x</span></p>`, "nope"],
      [`<p class="nope-a <?= x ?> nope-b">x</p>`, "nope-a nope-b"],
      [`<p style="content: '</a>'; nope: c">x</p><p class="[&>p]:x nope-a [&<q]:y">x</p>`, "nope-a nope"],
      [`<li <?php if ($a->b): ?> class="nope-a" <?php endif; ?>>x</li><li <%= a %> class="nope-b" <%= b %>>x</li><p @if(a > b) class="nope-c" @endif>x</p>`, "nope-a nope-b nope-c"],
      [`<div <?= $a ?> data-tip="<b>x</b>" class="nope-a" style="nope: c">x</div>`, "nope-a nope"],
      [`<a href="<%= item["url"] %>" class="nope-a" style="nope: c">x</a>`, "nope-a nope"],
      [`<a href="@Url("a", b > c)" class="nope-a">x</a><p \${a > b} class="nope-b" title="<b>x</b>" style="nope: c">x</p>`, "nope-a nope-b nope"],
      [`<a href='x['a > b']' class="nope-a">x</a>`, "nope-a"],
      [`<li [% IF a > b %] class="nope-a" data-h="<b>x</b>" style="nope: c">x</li>`, "nope-a nope"],
      [`<a title="[% x(" a > b ") %]" class="nope-a">x</a>`, "nope-a"],
      [`<?php $a = 1; ?><p data-class="nope-b">class="nope-a"</p>`, "nope-a nope-b"],
      [`<svg><title><tspan class="nope-a">x</tspan></title></svg>`, "nope-a"],
      [`<p>a > b, class="nope-a"</p><p title='never closed><b class="nope-b">x</b>`, "nope-b"],
      [`<i title="a > b" class="nope-a" style="nope: c"></i>`, "nope-a nope"],
      [`<div data-x='a > b' class="nope-a" title="<b>x</b>" style="nope: c">x</div>`, "nope-a nope"],
      [`<script>x = 'class="nope-a"';</script>`, "nope-a"],
      [`<button title="a > b">x</button><p>Write class="nope-a".</p>`, ""],
      [`<button title="a > b" class="nope-a">x</button><p title="class='nope-b' > y" class='nope-c btn'>x</p>`, "nope-a nope-b nope-c"],
      [`<b title=it's class="nope-a"></b>`, "nope-a"],
      [`<script>for (; i<n; i++) x = a > b ? 'class="nope-a"' : 1; // don't</script><div data-x='a > b' class="nope-b">x</div>`, "nope-a nope-b"],
      [`<p>İİİİİİİİİİİİ</p><script>x = 1;</script><div class="nope-a" data-h="<b>x</b>">x</div>`, "nope-a"],
      [`<div <%= attrs %> class="nope-a" data-h="<b>x</b>">x</div><p {{#if a > b}} class="nope-b">x</p>`, "nope-a nope-b"],
      [`<a data-a="<i>x</i>"class="nope-a" data-b="<b>y</b>">x</a>`, "nope-a"],
    ];
    const r = spawnSync(process.execPath, ["--input-type=module", "-e", `import { pageLint } from ${JSON.stringify(pathToFileURL(join(root, "packages/tools/src/lint.mjs")).href)};
      process.stdout.write(JSON.stringify(${JSON.stringify(lines.map(([l]) => l))}.map((text) => pageLint([{ file: "p", text }]).problems.flatMap((p) => /^p: class (nope-\\w) |^p: style sets (nope),/.exec(p)?.slice(1).filter(Boolean) || []).join(" "))));`], { cwd: root, encoding: "utf8" });
    let got = [];
    try { got = JSON.parse(r.stdout); } catch { errors.push(`packages/tools/src/lint.mjs: pageLint couldn't run on a line of markup (${/^\w*Error: .*/m.exec(r.stderr)?.[0]}). Fix: packages/tools/src/lint.browser.mjs.`); }
    got.forEach((g, i) => { if (g !== lines[i][1]) errors.push(`packages/tools/src/lint.mjs: pageLint finds "${g}" in ${lines[i][0]}, not "${lines[i][1]}". Fix: valuesOf in packages/tools/src/lint.browser.mjs.`); });
  }
  // A folder where the purge's stylesheet goes exits 2 with one line.
  {
    const r = spawnSync(process.execPath, [join(root, "packages/tools/src/purge.mjs"), join(root, "packages/tools/src"), join(root, "packages/tools/fixtures/lint/good.html")], { encoding: "utf8" });
    if (r.status !== 2 || r.stdout || !/^purge: .* is a folder, not a stylesheet.*\n$/.test(r.stderr)) errors.push(`packages/tools/src/purge.mjs: a folder named as the stylesheet exits ${r.status}, not 2 with one line. Fix: the command in packages/tools/src/purge.mjs.`);
  }
  // nowind-purge reads a package named as content as its folder, not its entry file alone: a class only another of the
  // package's files uses is kept.
  {
    const tmp = mkdtempSync(join(tmpdir(), "nowind-purge-"));
    try {
      const pkg = join(tmp, "node_modules", "pkg");
      mkdirSync(pkg, { recursive: true });
      writeFileSync(join(pkg, "package.json"), JSON.stringify({ name: "pkg", version: "1.0.0", main: "index.js" }));
      writeFileSync(join(pkg, "index.js"), 'export const a = "block";\n');
      writeFileSync(join(pkg, "page.html"), '<p class="truncate"></p>\n');
      const out = join(tmp, "out.css");
      execFileSync("node", [join(root, "packages", "tools", "src", "purge.mjs"), join(root, "packages", "core", "dist", "nowind.min.css"), "pkg", "--out", out], { cwd: tmp, encoding: "utf8", stdio: "pipe" });
      if (!/\.truncate\b/.test(readFileSync(out, "utf8"))) errors.push("packages/tools/src/purge.mjs: a package named as content is read as its entry file alone, so a class its other files use is purged. Fix: resolve in purge.mjs, so a bare package name among the content is the package's folder.");
    } catch (e) { errors.push(`packages/tools/src/purge.mjs: the purge couldn't read a package named as content (${e.message.split("\n")[0]}).`); }
    finally { rmSync(tmp, { recursive: true, force: true }); }
  }
  return errors;
}

// Each break: a name, the file it changes, the change, and a phrase the error it should cause contains.
export const BREAKS = [
  ["lint that reads a sized recipe as two sizes", "packages/tools/src/lint.browser.mjs", (s) => s.replace("if (sizes.some((z) =>", "if (false && sizes.some((z) =>"), "flags the good fixture"],
  ["purge reads a content package as its entry file", "packages/tools/src/purge.mjs", (s) => s.replace("content && bare ? folder() || file()", "content && bare ? file() || folder()"), "a package named as content is read as its entry file alone"],
  ["lint that reads an input's type with its case", "packages/tools/src/lint.browser.mjs", (s) => s.replaceAll("if (attrs.type) attrs.type = attrs.type.toLowerCase();", ""), "field 6 of packages/tools/fixtures/lint/fields.html"],
  ["lint that passes a field with no side padding", "packages/tools/src/lint.browser.mjs", (s) => s.replace("if (bare(k) && none(", "if (false && bare(k) && none("), 'not "no padding at its start"'],
  ["lint that passes a field icon with no cell", "packages/tools/src/lint.browser.mjs", (s) => s.replace('&& !k.toks.includes(cell)) found', "&& false) found"), 'not "the icon at its start isn\'t a cell"'],
  ["lint fix hint naming a repository path", "packages/tools/src/lint.browser.mjs", (s) => s.replace("(nowind-ui/manifests/nowind.recipes.manifest.json lists it)", "(packages/core/generated/nowind.recipes.manifest.json lists it)"), "which npm doesn't ship"],
  ["lint that passes when it checks nothing", "packages/tools/src/lint.mjs", (s) => s.replace("if (!files.length) return nothing(", "if (false) return nothing("), "lint.mjs: a path with no file to check exits 0"],
  ["page lint that passes when it checks nothing", "packages/tools/src/lint.mjs", (s) => s.replace("if (!pages.length) return nothing(", "if (false) return nothing("), "--page: a path with no file to check exits 0"],
  ["lint that skips an empty path in silence", "packages/tools/src/lint.mjs", (s) => s.replace("if (empty.length && empty.length < paths.length)", "if (false)"), "lint.mjs: an empty folder beside a full one isn't named"],
  ["purge that skips an empty path in silence", "packages/tools/src/purge.mjs", (s) => s.replace("if (empty.length) console.error(", "if (false) console.error("), "purge.mjs: an empty folder beside a full one isn't named"],
  ["purge that calls no content a finding", "packages/tools/src/purge.mjs", (s) => s.replace("is always read)`); process.exit(2); }", "is always read)`); process.exit(1); }"), "content with no file to read exits 1"],
  ["lint that reads data-type as a type", "packages/tools/src/lint.browser.mjs", (s) => s.replace("const k = name.toLowerCase(), v", 'const k = name.toLowerCase().replace("data-", ""), v'), 'expandDefaults reads "<input data-type'],
  ["lint that misses an upper-case input in a label", "packages/tools/src/lint.browser.mjs", (s) => s.replace("matchAll(/<input\\b([^>]*)>/gi)", "matchAll(/<input\\b([^>]*)>/g)"), 'expandDefaults reads "<label><INPUT'],
  ["lint that crashes on a missing path", "packages/tools/src/lint.mjs", (s) => s.replace("const missing = paths.filter((p) => !existsSync(p));", "const missing = [];"), "not 2 with one line"],
  ["lint that takes a manifest of any shape", "packages/tools/src/lint.mjs", (s) => s.replace("if (!shaped(HOLDS[n], d))", "if (false)"), "with a classes.manifest.json it can't read it exits 1"],
  ["find that takes a manifest of any shape", "packages/tools/src/cli.mjs", (s) => s.replace("throw new Error(\"it doesn't hold what the lookup reads\");", "rows = null;"), "nowind find with the manifest {} exits"],
  ["page lint that reads a sentence as markup", "packages/tools/src/lint.browser.mjs", (s) => s.replace("spans.push([from, to]);", ";"), 'pageLint finds "nope-b nope" in <p data-class'],
  ["page lint that skips past a sentence's value", "packages/tools/src/lint.browser.mjs", (s) => s.replace("=(?=(${quoted}))`", "=(${quoted})`"), 'in <code><b>class="nope-a</b>'],
  ["page lint that reads a page with template code as HTML", "packages/tools/src/lint.browser.mjs", (s) => s.replace("if (TEMPLATE.test(html)) return null;", ""), 'in <?php $a = 1;'],
  ["page lint that misses template code in a tag", "packages/tools/src/lint.browser.mjs", (s) => s.replace("return plain ? spans : null;", "return spans;"), 'in <a href="@Url('],
  ["page lint that misses a bracket a tag leaves open", "packages/tools/src/lint.browser.mjs", (s) => s.replace(" && count(src, /[([{]/g) === count(src, /[)\\]}]/g)", ""), 'in <a title="[% x('],
  ["page lint that drops what follows a tag it can't read", "packages/tools/src/lint.browser.mjs", (s) => s.replace("&& !/<[a-zA-Z]/.test(html.slice(from, to))", ""), "in <p>a > b,"],
  ["page lint that drops a script's strings as text", "packages/tools/src/lint.browser.mjs", (s) => s.replace('if ((!raw || raw === "text") &&', "if ("), 'in <script>x = '],
  ["page lint that reads classes from the rewritten page", "packages/tools/src/lint.browser.mjs", (s) => s.replace("written.push([body, textSpans(body)]);", "").replace("raw.push([file, expandRecipes(body)]);", "raw.push([file, expandRecipes(body)]); written.push([srcs.at(-1)[1], textSpans(srcs.at(-1)[1])]);"), 'in <button title="a > b">'],
  ["page lint that reads data-class as class", "packages/tools/src/lint.browser.mjs", (s) => s.replace("(?<![\\\\w-])${name}=", "${name}="), 'pageLint finds "nope-a" in <p data-class'],
  ["lint that loses its place after a letter lower case makes two", "packages/tools/src/lint.browser.mjs", (s) => s.replace('html.slice(at).search(new RegExp(`</${tag}`, "i"))', "html.toLowerCase().indexOf(`</${tag}`, at) - at"), "the docs and CLI readings of"],
  ["purge that crashes on a folder for a stylesheet", "packages/tools/src/purge.mjs", (s) => s.replace("if (statSync(cssFile).isDirectory())", "if (false)"), "a folder named as the stylesheet exits 1"],
  ["lint tokenizers that read one page differently", "packages/tools/src/lint.browser.mjs", (s) => s.replace('const PARSE_VOID = new Set(["input", "img", "br", ', 'const PARSE_VOID = new Set(["input", "img", '), "the docs and CLI readings of"],
  ["browser lint that needs Node", "packages/tools/src/lint.browser.mjs", (s) => s.replace("kind = kind ||", "kind = kind || process.env.KIND ||"), "lint.browser.mjs: doesn't run without Node"],
  ["browser purge that needs Node", "packages/tools/src/purge.browser.mjs", (s) => s.replace("const candidates = new Set(), patterns", "Buffer.from(css); const candidates = new Set(), patterns"), "purge.browser.mjs: doesn't run without Node"],
  ["nowind command that hides a tool's exit code", "packages/tools/src/cli.mjs", (s) => s.replace("return r.status ?? 1;", "return 0;"), "nowind lint packages/tools/fixtures/lint/bad.html isn't what"],
  ["nowind command that passes a wrong command", "packages/tools/src/cli.mjs", (s) => s.replace("  return 2;\n}", "  return 0;\n}"), "find with no name and find --help exit 0 without the usage"],
  ["nowind command that hides its usage", "packages/tools/src/cli.mjs", (s) => s.replace("const USAGE = `usage: nowind <command>", "const USAGE = `nowind"), "without the usage"],
  ["find with no name that passes", "packages/tools/src/cli.mjs", (s) => s.replace('[--json]"); return 2;', '[--json]"); return 0;'), "find with no name and find --help exit 2, 2, 0, 0"],
  ["find with no data that passes", "packages/tools/src/cli.mjs", (s) => s.replace("console.error(e.message); return 2;", "console.error(e.message); return 0;"), "nowind find with no data to read exits 0"],
  ["find that forgets one bad name among good ones", "packages/tools/src/cli.mjs", (s) => s.replace("found.every(usable)", "found.some(usable)"), "an unknown name beside a known one exits 0"],
  ["find that takes -- as a name", "packages/tools/src/cli.mjs", (s) => s.replace(' && a !== "--" &&', " &&"), "-- ends the options"],
  ["nowind command that runs when imported", "packages/tools/src/cli.mjs", (s) => s.replace("if (process.argv[1] && real(", "if (true || real("), "importing it runs the command"],
  ["find that forgets a left-out variant on a real class", "packages/tools/src/find.mjs", (s) => s.replace("if (!known || has.ships === false)", "if (!known)"), "nowind find dark:bg-neutral-1 doesn't say"],
  ["find that calls a left-out class usable", "packages/tools/src/cli.mjs", (s) => s.replace("found.every(usable)", "found.every((f) => f.exact.length)"), "nowind find text-gray-700 exits 0, not 1"],
  ["find that can't print a list of numbers", "packages/tools/src/cli.mjs", (s) => s.replace("String(x).startsWith", "x.startsWith"), "nowind find on every stable name exits 1 (TypeError"],
  ["find that hands out its own list of variants", "packages/tools/src/find.mjs", (s) => s.replace("variants = [...(variantsOf(css).get(base) || [])]", "variants = variantsOf(css).get(base) || []"), "find.mjs: a changed result changes the next one"],
  ["find that doesn't know a scope class", "packages/core/generated/classes.manifest.json", (s) => s.replace('"class": "prose"', '"class": "prose-x"'), "first wrong: prose"],
  ["find that loses a variant", "packages/tools/src/find.mjs", (s) => s.replace("map.get(base).push(name.slice(0, at));", 'if (!name.startsWith("md:")) map.get(base).push(name.slice(0, at));'), "leaves out a variant the name lock gives it"],
  ["find that forgets a removed class", "packages/tools/src/find.mjs", (s) => s.replace("if (gone) exact.push", "if (false) exact.push"), "nowind find control-sm doesn't say"],
  ["find that passes a variant Nowind doesn't ship", "packages/tools/src/find.mjs", (s) => s.replace("ships: variants.includes(variant)", "ships: true"), "nowind find md:rounded-full doesn't say"],
  ["find that needs Node", "packages/tools/src/find.mjs", (s) => s.replace("const name = query.trim()", "process.cwd(); const name = query.trim()"), "find.mjs: doesn't run without Node"],
  ["lint that lets inverse text sit anywhere", "packages/tools/src/lint.browser.mjs", (s) => s.replace("(k === 6 && inverse)", "k === 6"), "differs from its expect markers"],
  ["lint that refuses quiet inverse text", "packages/tools/src/lint.browser.mjs", (s) => s.replace(" || (k === 6 && inverse)", ""), "good.html"],
  ["shipped lint that declares a name twice", "packages/nowind-ui/dist/js/nowind.lint.mjs", (s) => s + "\nconst PACKS = [];\n", "nowind.lint.mjs: doesn't print what"],
  ["shipped purge that drops the content", "packages/nowind-ui/dist/js/nowind.purge.mjs", (s) => s.replace("if (name && !used(name)) return false;", "if (name) return false;"), "nowind.purge.mjs: doesn't print what"],
  ["lint that drops a rule", "packages/tools/src/lint.browser.mjs", (s) => s.replace("if (solid && !variant && surface[0] !== pal", "if (false && solid && !variant && surface[0] !== pal"), "differs from its expect markers"],
  ["lint that doesn't name a removed class's replacement", "packages/tools/src/lint.browser.mjs", (s) => s.replace("const was = Object.hasOwn(retired, name) ? retired[name] : null;", "const was = null;"), "doesn't say \"class gap-gutter was removed"],
  ["lint that misses a removed class under a variant", "packages/tools/src/lint.browser.mjs", (s) => s.replace("name = t.slice(variant.length);", "name = t;"), "doesn't say \"class md:px-control was removed"],
  ["purge that keeps an unused class", "packages/tools/src/purge.browser.mjs", (s) => s.replace("if (name && !used(name)) return false;", "if (name && !used(name) && 0) return false;"), "packages/tools/src/purge.mjs --self-test"],
  ["build plugin that forgets keep", "packages/tools/src/plugins.mjs", (s) => s.replace("return { content: options.content || DEFAULT_CONTENT, keep, tokens", "return { content: options.content || DEFAULT_CONTENT, keep: [], tokens"), "packages/tools/src/plugins.mjs --self-test"],
  ["build plugin that misses Nowind's renamed layers", "packages/tools/src/plugins.mjs", (s) => s.replace("|nowind\\.reset\\b)/", ")/"), "packages/tools/src/plugins.mjs --self-test"],
  ["token purge that drops a token another reads", "packages/tools/src/purge.browser.mjs", (s) => s.replace("for (const r of graph.get(n) || []) todo.push(r);", ""), "packages/tools/src/purge.mjs --self-test"],
  ["lint that takes a pack class's variant for no class", "packages/tools/src/lint.mjs", (s) => s.replace(', roles: sheet("nowind.roles.min.css")', ""), "for no class at all, not one of the roles pack"],
  ["lint that takes a layer's name for a class", "packages/tools/src/lint.browser.mjs", (s) => s.replace('@layer[^{;]*|', ""), "for a class of the core, which the name lock doesn't have"],
  ["lint that loses a class", "packages/tools/src/lint.browser.mjs", (s) => s.replace("(?![0-9])(?:", "(?![0-9t])(?:"), "which the name lock gives the core"],
  ["lint that loses the classes after a bracket in a url", "packages/tools/src/lint.browser.mjs", (s) => s.replace(String.raw`url\((?:"(?:\\.|[^"\\])*"|[^)"]*)\)`, String.raw`url\([^)]*\)`), 'from a sheet with "a b c d"'],
  ["lint with a broken manifest it doesn't name", "packages/tools/src/lint.mjs", (s) => s.replace("throw new Error(`nowind-lint: can't read", "throw e; new Error(`nowind-lint: can't read"), "with a classes.manifest.json it can't read it exits 2"],
  ["lint with no data that crashes", "packages/tools/src/lint.mjs", (s) => s.replace("console.error(e.message); return 2;", "throw e;"), "with no data to read it exits 1 with a stack trace"],
  ["lint that gives one finding where two are marked", "packages/tools/src/lint.mjs", (s) => s.replace("findings.push(...r.findings);", "findings.push(...r.findings.filter((x, i, all) => all.findIndex((y) => y.rule === x.rule && y.line === x.line) === i));"), "missing undefined-class@7"],
  ["lint whose defaults reader throws", "packages/tools/src/lint.browser.mjs", (s) => s.replace("export function expandDefaults(", "export function expandDefaults() { throw new Error(\"broken\"); }\nfunction unused("), "expandDefaults fails on a start tag (Error: broken)"],
  ["lint that takes any variant of a pack class", "packages/tools/src/lint.browser.mjs", (s) => s.replace("PACKS.find((k) => packs[k].has(t))", 'PACKS.find((k) => packs[k].has(t.slice(t.lastIndexOf(":") + 1)))'), "takes nope:p-surface for a class of the roles pack"],
  ["a nowind command check that can't read its data", "packages/core/src/names.lock.json", () => "{", "the nowind command couldn't be checked ("],
];

export { CHECKERS };
export const SUITE = { name: "tools", file: join(repo, "packages/tools/test/check.mjs"), check, BREAKS, CHECKERS, QUICK };

if (isMain(import.meta.url)) await main(SUITE);
