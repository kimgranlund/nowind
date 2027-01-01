// The tools' unit tests: the purge, the build plugins, the lint and the page lint on their fixtures, what the commands
// print and exit with, the browser modules without Node, the shipped copies against the sources, and the nowind command
// with find. packages/tools/test/check.mjs runs it, and each of its breaks names the test that fails; alone:
// node packages/tools/test/tools.test.mjs (after npm run build: it reads core's and nowind-ui's built files).
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { runInNewContext } from "node:vm";
import { fileURLToPath, pathToFileURL } from "node:url";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { classData, classHome, expandDefaults, geometryAudit, lint, pageLint, readClasses } from "../src/lint.mjs";
import { purgeContent } from "../src/purge.mjs";
import { find } from "../src/find.mjs";

const same = assert.deepEqual;
const root = fileURLToPath(new URL("../../../", import.meta.url));
const read = (path) => readFileSync(join(root, path), "utf8");
const SRC = "packages/tools/src", SHIPPED = "packages/nowind-ui/dist/js", FX = "packages/tools/fixtures/lint", CSS = "packages/core/dist/nowind.min.css";
const fixture = (name) => read(`${FX}/${name}`);

// Made at the first use, so a file that fails to load leaves none.
let tmp, folders = 0;
after(() => { if (tmp) rmSync(tmp, { recursive: true, force: true }); });
const folder = (...inside) => { tmp ??= mkdtempSync(join(tmpdir(), "nowind-tools-")); const dir = join(tmp, String(++folders)); mkdirSync(join(dir, ...inside), { recursive: true }); return dir; };

// A command of the repository, run at its root, or a file anywhere, run where cwd says: its exit code and what it prints.
const run = (file, args = [], cwd = root) => { const r = spawnSync(process.execPath, [cwd === root ? join(root, file) : file, ...args], { cwd, encoding: "utf8", maxBuffer: 1 << 26 }); return { status: r.status, stdout: r.stdout, stderr: r.stderr }; };
const lintCli = (...args) => run(`${SRC}/lint.mjs`, args), purgeCli = (...args) => run(`${SRC}/purge.mjs`, args);
const passes = (r) => assert.equal(r.status, 0, r.stdout.split("\n").filter((l) => l.startsWith("FAIL")).slice(0, 3).join("; ") || r.stderr.trim().split("\n").pop());
// One line on stderr that matches, nothing on stdout, exit 2.
const refuses = (r, line, note) => { same([r.status, r.stdout, r.stderr.trimEnd().split("\n").length], [2, "", 1], `${note ?? ""} ${r.stderr.slice(0, 200)}`); assert.match(r.stderr, line, note); };

// ---- The purge and the build plugins ---------------------------------------------------------------------------------

test("the purge passes its self-test", () => passes(purgeCli("--self-test")));
test("the build plugins pass their self-test", () => passes(run(`${SRC}/plugins.mjs`, ["--self-test"])));
test("the purge exits 2 and writes nothing when no content file is found", () => { const r = purgeCli(CSS, folder()); same([r.status, r.stdout], [2, ""]); });
test("the purge names an empty folder beside a full one", () => {
  const empty = folder(), r = purgeCli(CSS, empty, `${FX}/good.html`);
  same([r.status, r.stdout.length > 0, r.stderr.includes(`no content file in ${empty};`)], [0, true, true]);
});
test("the purge refuses a folder for a stylesheet", () => refuses(purgeCli(SRC, `${FX}/good.html`), /^purge: .* is a folder, not a stylesheet/));
test("the purge reads a package named as content as its whole folder", () => {
  const dir = folder("node_modules", "pkg"), put = (f, text) => writeFileSync(join(dir, "node_modules", "pkg", f), text), out = join(dir, "out.css");
  put("package.json", JSON.stringify({ name: "pkg", version: "1.0.0", main: "index.js" }));
  put("index.js", 'export const a = "block";\n');
  put("page.html", '<p class="truncate"></p>\n');
  passes(run(join(root, SRC, "purge.mjs"), [join(root, CSS), "pkg", "--out", out], dir));
  assert.match(readFileSync(out, "utf8"), /\.truncate\b/);
});

// ---- The lint on its fixtures ----------------------------------------------------------------------------------------

const findings = (f) => JSON.parse(lintCli("--json", `${FX}/${f}`).stdout).findings;
for (const f of ["good.html", "good.tsx"]) test(`the lint passes ${f}`, () => same(findings(f), []));
// Counted, not only named: two markers of a rule on one line want two findings.
for (const f of ["bad.html", "bad.tsx"]) test(`the lint finds what ${f} marks, and nothing else`, () => {
  const want = fixture(f).split("\n").flatMap((l, i) => [...l.matchAll(/expect: ([\w-]+)/g)].map((m) => `${m[1]}@${i + 1}`)).sort();
  same(findings(f).map((x) => `${x.rule}@${x.line}`).sort(), want);
  for (const r of ["undefined-class", "same-property", "variant-attribute", "step-by-job", "on-solid", "on-state", "defaults"]) assert.ok(want.some((w) => w.startsWith(`${r}@`)), `no line of ${f} breaks ${r}`);
});
test("the lint says the same of bad.tsx as of bad.html, the same markup", () => {
  const full = (f) => findings(f).map((x) => `${x.rule}@${x.line} ${x.message}`).sort();
  same(full("bad.tsx"), full("bad.html"));
});
for (const [name, write] of [["gap-gutter", "gap-1."], ["md:px-control", "md:px-4."], ["hover:h-control", "min-h-8, which takes no hover: here."]])
  test(`the lint says what to write for the removed class ${name}`, () => assert.ok(findings("bad.html").some((x) => x.message === `class ${name} was removed in 1.0.0, so it does nothing. Fix: write ${write}`)));
// The docs' tokenizer and the command's differ by design only inside iframe, xmp, noembed, noframes, textarea and title.
for (const f of ["agree.html", "good.html", "bad.html"]) test(`the docs lint and the command read ${f} alike`, () => same(readClasses(fixture(f), { docs: true }), readClasses(fixture(f), { docs: false })));
test("the lint's words name no file npm doesn't ship", () => {
  const printed = ["lint.mjs", "lint.browser.mjs"].map((n) => read(`${SRC}/${n}`)).join("\n").split("\n").filter((l) => !/^\s*\/\//.test(l)).join("\n");   // not its comments
  same([...printed.matchAll(/["`][^"`\n]*?\b((?:packages|apps|tooling)\/[\w./-]+)/g)].map((m) => m[1]), []);
});
// An input's type comes from its type attribute alone, and so does a select's multiple: each tag takes the field's
// classes or doesn't.
for (const [tag, takes, cls = "h-8"] of [['<input type="text" placeholder="e.g. type=image">', true], ['<input data-type="submit">', true], ["<input type=submit>", false], ["<input type=submit/>", true], ["<input TYPE = 'Checkbox'>", false], ["<input>", true],
  ['<select aria-label="Pick multiple">', true], ["<select multiple>", false], ["<select\nsize=4>", false],
  ['<label><input data-type="radio"> Name</label>', true, "text-sm"], ['<label><input class="size-4" type="radio"> Name</label>', false, "text-sm"], ['<label><INPUT type="radio"> Name</label>', false, "text-sm"]])
  test(`the defaults layer ${takes ? "gives" : "doesn't give"} ${cls} to ${tag.replace("\n", " ")}`, () => { const got = expandDefaults(tag); assert.equal(new RegExp(`\\b${cls}\\b`).test(got), takes, got); });

// ---- The classes the lint knows --------------------------------------------------------------------------------------

const locked = () => JSON.parse(read("packages/core/src/names.lock.json")).classes;
const spelled = (pack) => Object.entries(pack).flatMap(([c, v]) => [c, ...v.split(" ").filter(Boolean).map((x) => `${x}:${c}`)]);
test("the lint knows no core class the name lock doesn't have", () => { const core = new Set(spelled(locked().core)); same([...classData().defined].filter((c) => !core.has(c)), []); });
test("the lint knows every core class the name lock has", () => { const known = new Set(classData().defined); same(spelled(locked().core).filter((c) => !known.has(c)), []); });
test("every class of a pack is that pack's, under each of its variants", () => { for (const pack of ["roles", "recipes"]) same(spelled(locked()[pack]).filter((c) => classHome(c) !== pack), [], pack); });
test("a pack class under a made-up variant is no pack's", () => assert.equal(classHome("nope:p-surface"), ""));
test("the lint reads a sheet's classes past text that holds a dot, a quote or a bracket", async () => {
  const own = await import("../src/lint.browser.mjs?own");   // a copy of its own: setLintData replaces the data the tests above read
  own.setLintData({ classes: { classes: [] }, manifest: { packs: { roles: [] } }, recipes: { classes: [] }, css: String.raw`@layer nowind.reset{.a{mask:url("data:x.org'rotate(4.5)'")}.b{mask:url(y.svg)}.c::before{content:"\".no"}.d{opacity:.5}}` });
  same([...own.classData().defined], ["a", "b", "c", "d"]);
});

// ---- The lint's command ----------------------------------------------------------------------------------------------

test("the lint exits 2 with no stack trace on a path that doesn't exist", () => { const r = lintCli("no-such-page.html"); assert.equal(r.status, 2); assert.doesNotMatch(r.stdout + r.stderr, /\n\s+at /); });
for (const [mode, other] of [[[], "packages/core/examples/brand.css"], [["--page"], `${FX}/good.tsx`]]) {
  const name = ["the lint", ...mode].join(" ");
  test(`${name} exits 2 when it finds no file to check`, () => { for (const path of [folder(), other]) { const r = lintCli(...mode, path); assert.equal(r.status, 2, path); assert.match(r.stdout, /nothing checked/, path); } });
  test(`${name} names an empty folder beside a full one, its --json still JSON`, () => {
    const empty = folder(), r = lintCli(...mode, "--json", empty, `${FX}/good.html`);
    assert.notEqual(r.status, 2);
    assert.ok(r.stderr.includes(`no file to check in ${empty};`), r.stderr);
    JSON.parse(r.stdout);
  });
}
// A copy of the lint away from core, with the data files given.
function lintAway(data, mode = []) {
  const dir = folder("js");
  mkdirSync(join(dir, "manifests"));
  for (const f of ["lint.mjs", "lint.browser.mjs"]) writeFileSync(join(dir, "js", f), read(`${SRC}/${f}`));
  for (const [f, text] of Object.entries(data)) if (text === null) mkdirSync(join(dir, f)); else writeFileSync(join(dir, f), text);
  return run(join(dir, "js", "lint.mjs"), [...mode, join(root, FX, "good.html")], dir);
}
const DATA = () => ({ ...Object.fromEntries(["classes.manifest.json", "nowind.manifest.json", "nowind.recipes.manifest.json"].map((f) => [`manifests/${f}`, read(`packages/core/generated/${f}`)])), "nowind.min.css": "", "nowind.roles.min.css": "" });
test("the lint with no data to read says so in one line", () => { for (const mode of [[], ["--page"]]) refuses(lintAway({}, mode), /^nowind-lint: can't find Nowind's /, mode.join()); });
for (const [what, file, text, mode] of [["that isn't JSON", "manifests/classes.manifest.json", "{ broken"], ["of another shape", "manifests/classes.manifest.json", '{"classes":[{"name":"flex"}]}'], ["that is a list", "manifests/nowind.manifest.json", "[]", ["--page"]],
  ["that is null", "manifests/nowind.recipes.manifest.json", "null"], ["that is a folder", "nowind.min.css", null]])
  test(`the lint names a ${file.replace("manifests/", "")} ${what}`, () => { const r = lintAway({ ...DATA(), [file]: text }, mode); refuses(r, /^nowind-lint: can't read Nowind's /); assert.ok(r.stderr.includes(file.replace("manifests/", "")), r.stderr); });

// ---- The page lint ---------------------------------------------------------------------------------------------------

test("the page lint runs the geometry audit", () => assert.match(lintCli("--page", `${FX}/page.html`).stdout, /geometryContract/));
test("the defaults layer gives buttons and fields curvature-adjusted padding", () => {
  for (const tag of ["button", "input", "select", "textarea"]) assert.match(expandDefaults(`<${tag}>`), /\bpx-cap\b/);
});
for (const [part, html, fixed] of [
  ["nested button", '<button class="h-6 px-cap rounded-xs border">Save</button>', "px-2.5"],
  ["small select", '<select class="h-7 px-cap rounded-3.5 border"></select>', "px-3.5"],
  ["button", '<button class="h-8 px-cap rounded-sm border">Save</button>', "px-4"],
  ["large field", '<div class="cursor-text h-9 ps-0 pe-cap rounded-4.5 border"><i class="icon size-9"></i><input class="p-0 border-0"></div>', "pe-4.5"],
  ["segment", '<button class="h-full px-cap rounded-inner border-0">Month</button>', "px-3.5"],
  ["text input", '<input class="h-8 px-cap rounded-sm border">', "px-4"],
  ["wrapping button", '<button class="min-h-8 px-cap py-1 rounded-sm border">Save</button>', "px-4"],
  ["textarea", '<textarea class="px-cap py-3 rounded-sm border"></textarea>', "px-4"],
  ["chip", '<label class="h-6 px-cap rounded-full border"><input type="radio" class="sr-only">Daily</label>', "px-2.5"],
  ["menu item", '<div role="menuitem" class="h-8 ps-cap pe-1 rounded-sm border">Settings</div>', "ps-4"],
  ["tab", '<button role="tab" class="h-8 px-cap rounded-none">Open</button>', "px-4"],
]) test(`the geometry audit requires cap padding instead of ${fixed} on ${part}`, () => {
  same(geometryAudit([["fixture", html]]), []);
  const problems = geometryAudit([["fixture", html.replace(/p[xse]-cap/, fixed)]]);
  same(problems.map(([, , problem]) => problem.split(" (")[0]), [`padding ${fixed}`]);
});
test("the geometry audit leaves numeric padding on layouts, badges and icon cells", () => {
  same(geometryAudit([["fixture", '<div class="px-4"><span class="h-6 px-2.5 rounded-full">Draft</span><button class="h-8 ps-0 pe-cap rounded-sm border"><i class="icon size-8 p-1.5"></i>Save</button></div>']]), []);
});
// A toast floats: an inverse status band that casts no shadow isn't held to the toast's padding and corner.
for (const [what, cls, want] of [["an inverse status band", "", false], ["a toast, its shadow the difference,", " shadow-lg", true]])
  test(`the page lint ${want ? "holds" : "leaves"} ${what} ${want ? "to" : "out of"} the toast's geometry`, () => same(pageLint([{ file: "p.html", text: `<main><div role="status" class="p-6 bg-neutral-12 fg-neutral-1${cls}">Saved</div></main>` }]).problems.some((p) => /toast/.test(p)), want));
// Each field of fields.html is a page of its own, and gives the one finding its line expects, or none.
const FIELDS = fixture("fields.html").split("\n").filter((l) => l.includes("<input")).map((l) => [l.replace(/\s*<!--.*-->/, "").trim(), /expect: (.*?) -->/.exec(l)?.[1]]);
test("fields.html holds fields that pass and fields that don't", () => same([FIELDS.some(([, want]) => want), FIELDS.some(([, want]) => !want)], [true, true]));
FIELDS.forEach(([field, want], i) => test(`the page lint gives field ${i + 1} of fields.html ${want ? `"${want}"` : "no finding"}`, () => {
  const { problems } = pageLint([{ file: "fields.html", text: field }]);
  same(problems.map((p) => !want || !p.includes(want) ? p : want), want ? [want] : []);
}));

// ---- Without Node, and as shipped --------------------------------------------------------------------------------------

// A browser module's text as a script, any import left in to fail: a bare context with only the web's fetch, which serves the built package.
const script = (file) => read(`${SRC}/${file}`).replace(/^export (?=(?:async )?(?:function|const) )/gm, "");
const fetchBuilt = async (url) => { const text = read(`packages/nowind-ui/dist${url.replace("https://cdn.test/dist", "")}`); return { ok: true, json: async () => JSON.parse(text), text: async () => text }; };
const inPage = (file, call) => runInNewContext(`(async () => { ${script(file)}\nreturn JSON.stringify(await (${call})()); })()`, { fetch: fetchBuilt });
test("the lint gives in a page what it gives in Node", async () => {
  const [html, tsx, page] = ["bad.html", "bad.tsx", "page.html"].map(fixture);
  const got = await inPage("lint.browser.mjs", `async () => { await fetchLintData("https://cdn.test/dist"); return [lint(${JSON.stringify(html)}, { file: "bad.html" }), lint(${JSON.stringify(tsx)}, { file: "src/bad.tsx" }), pageLint([{ file: "page.html", text: ${JSON.stringify(page)} }])]; }`);
  assert.ok(got.length > 100, got);
  assert.equal(got, JSON.stringify([lint(html, { file: "bad.html" }), lint(tsx, { file: "src/bad.tsx" }), pageLint([{ file: "page.html", text: page }])]));
});
test("the purge gives in a page what it gives in Node", async () => {
  const got = await inPage("purge.browser.mjs", `async () => purgeContent(await (await fetch("https://cdn.test/dist/nowind.min.css")).text(), [${JSON.stringify(fixture("good.html"))}], ["tier-*"], true)`);
  assert.ok(got.length > 100, got);
  assert.equal(got, JSON.stringify(purgeContent(read("packages/nowind-ui/dist/nowind.min.css"), [fixture("good.html")], ["tier-*"], true)));
});
// find imports the purge's module alone, whose text comes before it here.
test("find runs in a page, after the purge's module", () => {
  same([...script("find.mjs").matchAll(/^import .* from "(.*)";$/gm)].map((m) => m[1]), ["./purge.browser.mjs"]);
  const data = { classes: { classes: [] }, manifest: { retired: { classes: {} }, tailwind: { omitted: [] } }, recipes: { classes: [{ class: "btn", recipe: "flex", use: "" }] }, tokens: { tokens: [] }, css: ".btn{color:red}" };
  assert.equal(runInNewContext(`(() => { ${script("purge.browser.mjs")}\nreturn (() => { ${script("find.mjs").replace(/^import .*$/gm, "")}\nreturn find("btn", data).exact[0].pack; })(); })()`, { data }), "recipes");
});
// The shipped commands are single files that hold their browser module's text (tooling/build/runtime.mjs): a name both
// halves declare, legal in two modules, would stop the copy from loading.
for (const [name, ...args] of [["lint", "--json", `${FX}/bad.html`, `${FX}/bad.tsx`], ["purge", CSS, `${FX}/good.html`]])
  test(`the shipped ${name} prints what the source prints`, () => same(run(`${SHIPPED}/nowind.${name}.mjs`, args), run(`${SRC}/${name}.mjs`, args)));

// ---- The nowind command, from its source and its shipped copy ----------------------------------------------------------

const CLI = `${SRC}/cli.mjs`;
// A name, find's exit code (0: write it as it is) and words of what it says.
const FOUND = [["btn", 0, "btn: a recipe"], ["hover:bg-accent-1-9", 0, "background-color: var(--accent-1-9)"], ["--text-base", 0, "read, not set\n  value"], ["--body-lg--font-family", 0, "value     Inter, "], ["--ease-out", 0, "value     0"], ["hover:rounded", 1, "rounded-sm"], ["dark:bg-neutral-1", 1, "dark:bg-neutral-1: not in Nowind; write"], ["md:rounded-full", 1, "doesn't ship md:rounded-full"], ["scope", 0, "note      Every length"], ["dark", 0, "color-scheme: dark"],
  ["p-surface", 0, "needs     nowind-ui/roles.css"], ["--accent-1-9", 0, "a token you may set"], ["control-sm", 1, "removed in 1.0.0; write h-7 px-3.5"], ["text-gray-700", 1, "not in Nowind; write"], ["rounded", 1, "names that hold it"], ["qqzz", 1, "no class, recipe or token holds this"]];
for (const [who, cli, tool] of [["nowind", CLI, `${SRC}/`], ["the shipped nowind", `${SHIPPED}/nowind.cli.mjs`, `${SHIPPED}/nowind.`]]) {
  for (const [what, name, ...args] of [["lint", "lint", `${FX}/bad.html`], ["purge", "purge", CSS, `${FX}/good.html`], ["purge with no content", "purge", CSS, "nowhere"]])
    test(`${who} ${what} is nowind-${what}`, () => same(run(cli, [name, ...args]), run(`${tool}${name}.mjs`, args)));
  test(`${who} find says what each name is`, () => {
    const said = run(cli, ["find", ...FOUND.map(([q]) => q)]).stdout.split("\n\n");
    FOUND.forEach(([q, , want], i) => assert.ok(said[i]?.includes(want), `${q}: ${said[i]}`));
  });
  test(who + " find prints the stylesheet packs in text and JSON", () => {
    const queries = ["scope", "p-surface", "btn"];
    const results = JSON.parse(run(cli, ["find", ...queries, "--json"]).stdout);
    same(results.map(r => r.exact[0].pack), ["core", "roles", "recipes"]);
    same(results.slice(0, 2).map(r => r.exact[0].role), [true, true]);
    const text = run(cli, ["find", ...queries]).stdout.split("\n\n");
    results.forEach(({ exact: [item] }, i) => {
      const prefix = item.pack === "core" ? "" : "nowind-ui/" + item.pack + ".css after ";
      assert.ok(text[i].includes("pack      " + item.pack));
      assert.ok(text[i].includes("needs     " + prefix + "nowind-ui/core.css"));
    });
  });
  test(`${who} runs nothing when imported`, () => { const r = spawnSync(process.execPath, ["--input-type=module", "-e", `await import(${JSON.stringify(pathToFileURL(join(root, cli)).href)})`], { encoding: "utf8" }); same([r.status, r.stdout, r.stderr], [0, "", ""]); });
  for (const [args, code] of [[[], 2], [["nope"], 2], [["--help"], 0], [["find"], 2], [["find", "--help"], 0]])
    test(`${[who, ...args].join(" ")} prints the usage and exits ${code}`, () => { const r = run(cli, args); assert.equal(r.status, code); assert.match(code ? r.stderr : r.stdout, /usage: nowind (<command>|find <name…>)/); });
}
for (const [q, code] of FOUND) test(`nowind find ${q} exits ${code}`, () => assert.equal(run(CLI, ["find", q]).status, code));
test("nowind find exits 1 on an unknown name beside a known one", () => assert.equal(run(CLI, ["find", "btn", "qqzz"]).status, 1));
test("nowind find reads -- as the end of its options", () => assert.equal(run(CLI, ["find", "--", "--F"]).status, 0));
test("nowind find --json prints the result as data", () => assert.equal(JSON.parse(run(CLI, ["find", "btn", "--json"]).stdout)[0].exact[0].is, "recipe"));
test("nowind find knows every stable name, whatever its record holds", () => {
  const names = [...Object.values(locked()).flatMap(Object.keys), ...JSON.parse(read("packages/core/generated/tokens.registry.json")).tokens.map((t) => t.token)];
  const r = run(CLI, ["find", ...names]), said = r.stdout.trimEnd().split("\n\n");
  same(names.filter((n, i) => !said[i]?.startsWith(`${n}: a `) || /\b(undefined|null|NaN)\b|\[object/.test(said[i])).slice(0, 5), [], r.stderr.slice(0, 200));
  assert.equal(r.status, 0);
});
test("nowind find separates linked and classic control spacing", () => {
  const args = ["find", "--control-icon-padding"];
  const plain = run(CLI, args).stdout;
  assert.match(plain, /value +4px/);
  assert.match(plain, /linked +8px from calc/);
  assert.match(plain, /Icon padding \(icon end, changed\)/);
  const token = JSON.parse(run(CLI, [...args, "--json"]).stdout)[0].exact[0];
  same(token.linked.reads, ["--control-icon-padding-units", "--control-unit"]);
  assert.equal(token.linked.value.value, 8);
});
test("nowind find gives each class the variants the name lock gives it", () => {
  const all = Object.assign({}, ...Object.values(locked())), found = JSON.parse(run(CLI, ["find", ...Object.keys(all), "--json"]).stdout);
  same(found.flatMap((f) => all[f.query].split(" ").filter((v) => v && !f.exact[0].variants.includes(`${v}:`)).map((v) => `${v}:${f.query}`)), []);
});
// A copy of the command away from core, with the class manifest given.
function findAway(classes) {
  const dir = folder("js");
  for (const f of ["cli.mjs", "find.mjs", "purge.browser.mjs"]) writeFileSync(join(dir, "js", f), read(`${SRC}/${f}`));
  if (classes !== undefined) { mkdirSync(join(dir, "manifests")); writeFileSync(join(dir, "manifests", "classes.manifest.json"), classes); }
  return run(join(dir, "js", "cli.mjs"), ["find", "btn"], dir);
}
test("nowind find with no data to read says so", () => { const r = findAway(); assert.equal(r.status, 2); assert.match(r.stderr, /^nowind find: can't find manifests\//); });
for (const text of ["{ broken", "{}", '{"classes":[{"name":"btn"}]}']) test(`nowind find names the manifest it can't read: ${text}`, () => refuses(findAway(text), /^nowind find: can't read Nowind's .*classes\.manifest\.json /));
test("find hands out a list of variants of its own", () => {
  const data = { classes: { classes: [{ class: "m-0" }] }, manifest: { retired: { classes: {} }, tailwind: { omitted: [] } }, recipes: { classes: [] }, tokens: { tokens: [] }, css: ".hover\\:m-0:hover{margin:0}" };
  const { variants } = find("m-0", data).exact[0];
  same(variants, ["hover:"]);
  variants.push("zz:");
  assert.equal(find("zz:m-0", data).exact[0].ships, false);
});
