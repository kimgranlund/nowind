#!/usr/bin/env node
// Purge: cuts a Nowind stylesheet down to the classes a site uses. It reads the CSS as ranges (rules, at-rules and the
// gaps between them), keeps each selector whose classes all appear in the content, drops the rest, and writes the
// original text of what it keeps, so a kept rule is byte for byte what it was and nothing is reprinted. No dependencies:
// only Node's own modules and purge.browser.mjs, whose text its copy (dist/js/nowind.purge.mjs) holds, so that runs with nothing installed.
//
//   node nowind.purge.mjs <css> <content…> [--keep 'tier-*,material-*'] [--tokens] [--out file]
//
// Content is files or folders (searched for .html, .htm, .js, .mjs, .cjs, .jsx, .ts, .tsx, .vue, .svelte, .astro, .md,
// .json, .php, .erb, .twig, .liquid, .njk). Every file is read whole, so classes built in strings count. A page drawn by
// the A2UI runtime takes its classes from the catalog: pass nowind-a2ui's dist/ as content too. --keep keeps
// classes whose names match (a * matches any run), for names a script puts together at run time.
//
// A selector is kept when every class in it outside :not() is used; inside :is(), :where(), :has() and the other
// functional pseudo-classes one branch is enough. A selector with no class is always kept, so the theme, the reset and
// the element defaults stay whole. @keyframes, @property, @font-face and the @layer order statements are kept as they
// are; an @scope is kept when its root's classes are used; any other block whose rules are all dropped goes too.
//
// Exit codes: 0 done, 2 bad usage, a path that doesn't exist, a folder for the stylesheet or content that
// holds no file to read (nothing is written).
//
// --tokens also drops every custom property (theme token) no kept rule reads, following var() through tokens that read
// other tokens. A token the content names (`var(--accent-1-9)` in your own CSS or a style attribute, `--x` in a script)
// stays, so pass your own stylesheets as content; --keep '--brand-*' keeps tokens by pattern.
//
//   node packages/tools/src/purge.mjs --self-test   every dist/*.css kept whole when every class is used, purging twice changes
//                                        nothing, and a page's purge keeps its rules and drops the others
import { readFileSync, writeFileSync, readdirSync, statSync, realpathSync, mkdirSync, existsSync } from "node:fs";
import { join, extname, dirname } from "node:path";
import { gzipSync } from "node:zlib";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { contentCandidates, contentPatterns, contentTokens, pruneTokens, purge, purgeContent, stylesheetClasses } from "./purge.browser.mjs";
export * from "./purge.browser.mjs";

const real = (p) => { try { return realpathSync(p); } catch { return p; } };
const EXT = new Set([".html", ".htm", ".js", ".mjs", ".cjs", ".jsx", ".ts", ".tsx", ".vue", ".svelte", ".astro", ".md", ".json", ".php", ".erb", ".twig", ".liquid", ".njk"]);
export function files(path, out = [], walked = false) {
  if (statSync(path).isDirectory()) {
    for (const name of readdirSync(path)) if (name !== "node_modules" && !name.startsWith(".")) files(join(path, name), out, true);
  } else if ((!walked || EXT.has(extname(path).toLowerCase())) && real(path) !== real(fileURLToPath(import.meta.url))) out.push(path);
  return out;
}

function selfTest() {
  const corePkg = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "core");
  const dist = join(corePkg, "dist");
  let failed = 0;
  if (!existsSync(join(corePkg, "generated", "classes.manifest.json"))) { console.log("purge self-test: runs only in the Nowind repository (packages/tools/src/purge.mjs)"); process.exit(0); }
  const ok = (cond, what) => { console.log(`${cond ? "PASS" : "FAIL"}  ${what}`); if (!cond) failed++; };
  const manifest = JSON.parse(readFileSync(join(corePkg, "generated", "classes.manifest.json"), "utf8"));
  const names = (Array.isArray(manifest) ? manifest : manifest.classes || Object.values(manifest)).map((c) => c.class || c.name).filter(Boolean);
  const core = readFileSync(join(dist, "nowind.min.css"), "utf8");
  const sheetSet = stylesheetClasses(readFileSync(join(dist, "nowind.all.min.css"), "utf8"));
  const missing = names.filter((n) => !sheetSet.has(n));
  ok(names.length > 0 && !missing.length, `every class in the classes manifest is read from the stylesheet (${names.length}; missing ${missing.slice(0, 3).join(", ") || "none"})`);
  for (const f of readdirSync(dist).filter((f) => f.endsWith(".css"))) {
    const css = readFileSync(join(dist, f), "utf8");
    ok(purge(css, /** @type {any} */ ({ has: () => true })) === css, `${f}: kept whole when every class is used`);
  }
  const page = '<div class="flex md:grid gap-4 hover:fg-accent-1-11 p-0.5 start-(--x)"><button class="h-8 px-4 rounded-sm">';
  const once = purge(core, contentCandidates(page)), twice = purge(once, contentCandidates(page));
  ok(once === twice, "purging twice changes nothing");
  const kept = stylesheetClasses(once);
  for (const c of ["flex", "md:grid", "gap-4", "hover:fg-accent-1-11", "p-0.5", "start-(--x)", "h-8", "px-4", "rounded-sm"]) ok(kept.has(c), `a page's class is kept: ${c}`);
  for (const c of ["block", "p-4", "hover:fg-accent-1-12", "lg:grid"]) ok(!kept.has(c), `an unused class is dropped: ${c}`);
  ok(once.startsWith("@layer nowind.theme,nowind.packs,nowind.reset,nowind.defaults,nowind.styles,nowind.recipes,nowind.utilities;"), "the layer order statement stays first");
  ok(/--accent-1-9:/.test(once), "the theme's tokens stay");
  ok(once.length < core.length / 3, `the page's stylesheet is a fraction of the core (${once.length} of ${core.length} bytes)`);
  ok([...contentCandidates("{?item.count:pe-1:pe-4}")].includes("pe-4"), "a class inside a template's choice is found");
  const tpl = [...contentPatterns('class="text-base fg-{tone}-12" `fg-${t}-11 h-${h}` {?item.icon:ps-0:ps-4} {size} `bg-${TONES[tone] || "accent-1"}-${step}`')];
  ok(tpl.includes("fg-*-12") && tpl.includes("fg-*-11") && tpl.includes("h-*") && tpl.includes("bg-*-*") && tpl.length === 4, `a template's class is a pattern (${tpl.join(" ")})`);
  ok(stylesheetClasses(purge(core, new Set(), tpl)).has("fg-info-12"), "a pattern keeps every class it could make");
  ok(purge(core, new Set(), ["material-*", "relief-*"]).includes("@scope (.material-glass)"), "--keep keeps a pattern, and an @scope by its root");
  ok(!purge(core, new Set()).includes("@scope (.material-glass)"), "an @scope whose root is unused is dropped");
  const commented = "/* a */ @media (width>1px){.flex{display:flex}.grid{display:grid}} /* .grid */ .block{display:block}";
  ok(purge(commented, new Set(["flex"])) === "/* a */ @media (width>1px){.flex{display:flex}}", "a comment before a rule is kept as a gap, not read as its selector");
  const tokenCss = "@layer a;:root{--a:1;--b:var(--a);--c:2;--d:var(--c)}.x{color:var(--b)}@keyframes k{to{opacity:var(--e)}}:root{--e:3;--f:4}";
  ok(pruneTokens(tokenCss) === "@layer a;:root{--a:1;--b:var(--a);}.x{color:var(--b)}@keyframes k{to{opacity:var(--e)}}:root{--e:3;}", "--tokens drops what no rule reads and keeps what a kept token reads");
  ok(pruneTokens(tokenCss, new Set(["--f"])).endsWith("--f:4}") && pruneTokens(tokenCss, new Set(), ["--c*"]).includes("--c:2"), "--tokens keeps a token the content names, and one --keep matches");
  const all = readFileSync(join(dist, "nowind.all.min.css"), "utf8"), allNames = new Set(all.match(/--[\w-]+/g));
  ok(pruneTokens(all, allNames) === all, "--tokens keeps nowind.all.min.css whole when every token is named");
  const slim = purge(core, contentCandidates(page), [], contentTokens(page));
  ok(slim.length < once.length * 0.8 && /--accent-1-11:/.test(slim) && /--spacing:/.test(slim) && !/--warning-a7:/.test(slim), `--tokens keeps the tokens a page's rules read and drops the rest (${once.length} → ${slim.length} bytes)`);
  console.log(failed ? `purge self-test: ${failed} failed` : "purge self-test: every check passed");
  process.exit(failed ? 1 : 0);
}

const isMain = process.argv[1] && real(fileURLToPath(import.meta.url)) === real(process.argv[1]);
if (isMain) {
  const args = process.argv.slice(2);
  if (args.includes("--self-test")) selfTest();
  else {
    const opt = (name) => { const i = args.indexOf(name); if (i < 0) return null; const v = args[i + 1]; args.splice(i, 2); return v; };
    const tokensAt = args.indexOf("--tokens"), tokens = tokensAt >= 0;
    if (tokensAt >= 0) args.splice(tokensAt, 1);
    const outFile = opt("--out"), keep = (opt("--keep") || "").split(",").map((s) => s.trim()).filter(Boolean);
    // A stylesheet or content folder may be named as a package path (nowind-ui/core.css, @nowind-ui/a2ui), resolved from
    // the working folder as an import would be, so no command needs a node_modules/ path.
    // The stylesheet is the file the path imports; content named as a whole package (nowind-ui, @nowind-ui/a2ui) is its
    // folder, since its entry file alone holds few of the classes its files use.
    const resolve = (p, content) => {
      if (existsSync(p)) return p;
      const req = createRequire(join(process.cwd(), "noop.js"));
      const folder = () => { try { return dirname(req.resolve(`${p}/package.json`)); } catch { return null; } };
      const file = () => { try { return req.resolve(p); } catch { return null; } };
      const bare = /^(@[^/]+\/)?[^/@.][^/]*$/.test(p);
      return (content && bare ? folder() || file() : file() || folder()) || p;
    };
    const [cssFile, ...content] = args.map((p, i) => resolve(p, i > 0));
    if (!cssFile || !content.length) {
      console.error("usage: node nowind.purge.mjs <css> <content files or folders…> [--keep 'tier-*'] [--tokens] [--out file]");
      process.exit(2);
    }
    const missing = [cssFile, ...content].filter((p) => !existsSync(p));
    if (missing.length) { console.error(`purge: no such file or folder: ${missing.join(", ")}`); process.exit(2); }
    const found = content.map((c) => files(c)), empty = content.filter((c, i) => !found[i].length);
    if (statSync(cssFile).isDirectory()) { console.error(`purge: ${cssFile} is a folder, not a stylesheet; nothing written. Name the stylesheet first, then the files or folders your classes are in`); process.exit(2); }
    const css = readFileSync(cssFile, "utf8"), texts = found.flat().map((f) => readFileSync(f, "utf8")), n = texts.length;
    if (!n) { console.error(`purge: no content file read from ${content.join(", ")}; nothing written. Name the files or folders your classes are in (folders are searched for ${[...EXT].join(" ")}; a file named directly is always read)`); process.exit(2); }
    if (empty.length) console.error(`purge: no content file in ${empty.join(", ")}; classes used only there are dropped`);
    const { css: result, patterns } = purgeContent(css, texts, keep, tokens);
    if (outFile) { mkdirSync(dirname(outFile), { recursive: true }); writeFileSync(outFile, result); } else process.stdout.write(result);
    const gz = (s) => gzipSync(s).length;
    const bytes = (s) => Buffer.byteLength(s);
    console.error(`purge: ${n} file(s), ${patterns} pattern(s); ${bytes(css)} → ${bytes(result)} bytes, ${gz(css)} → ${gz(result)} gzipped`);
  }
}
