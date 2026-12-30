#!/usr/bin/env node
// Build plugins: run the purge (purge.mjs) when an app builds, so a Vite or PostCSS build ships only the classes the
// app uses, with no command of its own. Only Node's own modules and the sibling purge, so its copy
// (dist/js/nowind.plugins.mjs, beside nowind.purge.mjs) runs with nothing installed.
//
//   import { nowindVite } from "nowind-ui/vite";       plugins: [nowindVite()]           in vite.config.js
//   import { nowindPostcss } from "nowind-ui/postcss"; plugins: [nowindPostcss()]        in postcss.config.js
//
// Options, both: content (files, folders or globs from root; default index.html and
// src/**/*.{html,js,jsx,ts,tsx,vue,svelte,astro,md,mdx}), keep (class or token patterns, as --keep), tokens (as
// --tokens), force (true runs it in development too; false never), root (default Vite's root, or the working folder).
//
// The stylesheet it purges is Nowind's: a CSS file the app imports from nowind-ui, or a sheet whose text opens with
// Nowind's layer order (`@layer nowind.theme`, `@layer nowind.reset` before 1.12.0, or `@layer reset, defaults`). Vite's transform runs after Vite's own CSS
// step, so a CSS file that @imports Nowind first arrives with it inlined and is purged whole; when no module was, a CSS
// asset that still opens with the layer order is purged at the end. Tokens are pruned only in a sheet that
// holds the theme and the rules together (the core, all.css, classless.css): a part's tokens are read by other parts,
// so Vite prunes them at generateBundle, keeping every token another CSS asset reads.
// It runs in production builds only: Vite's mode, or NODE_ENV for PostCSS, other than development.
//
//   node packages/tools/src/plugins.mjs --self-test   both plugins over packages/tools/fixtures/plugins give what the purge command gives
import { readFileSync, readdirSync, statSync, existsSync, realpathSync } from "node:fs";
import { join, resolve, relative, dirname, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { files, purgeContent, pruneTokens, contentTokens } from "./purge.mjs";

export const DEFAULT_CONTENT = ["index.html", "src/**/*.{html,js,jsx,ts,tsx,vue,svelte,astro,md,mdx}"];

// Nowind's sheet opens with its layer order, before or after the rename to nowind.* layers. Comments, @charset,
// @import statements and @font-face blocks may come first: a CSS file that imports the fonts before Nowind arrives
// with their Google Fonts @import hoisted and Inter Field's face ahead of the layer order.
const ORDER = /@layer\s+(?:reset\s*,\s*defaults\b|nowind\.(?:theme|reset)\b)/;
const LAYER_ORDER = new RegExp(/^\uFEFF?\s*(?:\/\*[\s\S]*?\*\/\s*|@charset\s[^;]*;\s*|@import\s+(?:url\([^)]*\)|"[^"]*"|'[^']*')[^;]*;\s*|@font-face\s*\{[^{}]*\}\s*)*/.source + ORDER.source);
export const isNowind = (css) => LAYER_ORDER.test(css);
export const fromNowind = (file) => /[\\/]node_modules[\\/](nowind-ui|@nowind-ui[\\/]core)[\\/][^?#]*\.css$/.test(file || "");
const declaresTheme = (css) => /(?:^|[{;\s])--F\s*:/.test(css);
// A sheet whose tokens may be pruned: it opens with the layer order, declares the theme (--F) itself, and holds the rules
// that read it (the defaults or the utilities). The theme part alone opens with the order too, and every other part reads it.
const holdsRules = (css) => /@layer\s+(?:nowind\.)?(?:defaults|utilities)[\w.-]*\s*\{/.test(css);
const selfContained = (css) => isNowind(css) && declaresTheme(css) && holdsRules(css);
// Vite loads a CSS id with ?raw, ?url or ?worker as a JavaScript module, so a plugin's transform sees JavaScript; a
// plain id, or one marked ?direct, ?used or ?inline, is still CSS there (?inline becomes a string later, in vite:css-post).
const cssQuery = (id) => { const q = String(id).match(/\?([^#]*)/)?.[1]; return !q || q.split("&").every((k) => /^(?:direct|used|inline|t=\d+|v=[\w.-]+|lang\.css)$/.test(k)); };
const varReads = (css, into = new Set()) => { for (const m of css.matchAll(/var\(\s*(--[\w-]+)/g)) into.add(m[1]); return into; };
const warnOf = (ctx) => (ctx?.warn ? ctx.warn.bind(ctx) : console.warn);

const escape = (s) => s.replace(/[.+^$()|[\]\\]/g, "\\$&");
function globRegex(pattern) {
  let re = "";
  for (let i = 0; i < pattern.length; i++) {
    const c = pattern[i];
    if (c === "*" && pattern[i + 1] === "*") { i++; if (pattern[i + 1] === "/") { i++; re += "(?:.*/)?"; } else re += ".*"; }
    else if (c === "*") re += "[^/]*";
    else if (c === "?") re += "[^/]";
    else if (c === "{" && pattern.indexOf("}", i) > i) { const end = pattern.indexOf("}", i); re += `(?:${pattern.slice(i + 1, end).split(",").map(escape).join("|")})`; i = end; }
    else re += escape(c);
  }
  return new RegExp(`^${re}$`);
}
function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name.startsWith(".")) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out); else out.push(p);
  }
  return out;
}

// The content files, in the order named: a glob matches files under root (skipping node_modules and dot folders), a
// folder is searched as the purge command searches one, a file is read as it is, and a path that doesn't exist is skipped.
export function contentFiles(root, content = DEFAULT_CONTENT) {
  const seen = new Set(), out = [];
  const add = (f) => { const r = realpathSync(f); if (!seen.has(r)) { seen.add(r); out.push(f); } };
  for (const entry of [content].flat().filter(Boolean)) {
    const posix = entry.split(sep).join("/");
    if (!/[*?{]/.test(posix)) { const p = resolve(root, entry); if (existsSync(p)) files(p).forEach(add); continue; }
    const parts = posix.split("/"), at = parts.findIndex((s) => /[*?{]/.test(s));
    const base = resolve(root, parts.slice(0, at).join("/") || "."), re = globRegex(parts.slice(at).join("/"));
    if (existsSync(base) && statSync(base).isDirectory()) for (const f of walk(base)) if (re.test(relative(base, f).split(sep).join("/"))) add(f);
  }
  return out;
}

function settings(options) {
  const keep = (Array.isArray(options.keep) ? options.keep : String(options.keep || "").split(",")).map((k) => k.trim()).filter(Boolean);
  return { content: options.content || DEFAULT_CONTENT, keep, tokens: Boolean(options.tokens) };
}

// The purge command's output for a sheet over these texts; tokens only in a sheet that holds the theme.
const purgeSheet = (css, texts, { keep, tokens }) => purgeContent(css, texts, keep, tokens && selfContained(css)).css;
const declared = (css, into = new Set()) => { for (const m of css.matchAll(/(?:^|[{;\s])(--[\w-]+)\s*:/g)) into.add(m[1]); return into; };
// The custom properties Nowind declares, read from the stylesheets the package ships beside this file (dist/nowind.*.min.css,
// one folder up from dist/js, or dist/ from scripts/ here). Only these may be pruned: a custom property the app declares,
// in its own file or after Nowind in the same one, is never Nowind's to drop. None found, nothing is pruned.
let THEME = null;
const themeTokens = () => {
  if (THEME) return THEME;
  const here = dirname(fileURLToPath(import.meta.url));
  const installed = () => { try { return join(dirname(createRequire(import.meta.url).resolve("@nowind-ui/core/package.json")), "dist"); } catch { return ""; } };
  const dir = [join(here, ".."), join(here, "..", "..", "core", "dist")].find((d) => existsSync(join(d, "nowind.theme.min.css"))) || [installed()].find((d) => d && existsSync(join(d, "nowind.theme.min.css")));
  THEME = new Set();
  if (dir) for (const n of readdirSync(dir)) if (/^nowind\..*\.min\.css$/.test(n)) declared(readFileSync(join(dir, n), "utf8"), THEME);
  return THEME;
};
const holdsButLeft = (file) => `nowind: ${file} holds Nowind's layer order after other rules, so it is left whole. Import Nowind first in it (the fonts may come before), or from a file of its own.`;
const noContent = (root, content) => `nowind: no content file found from ${[content].flat().join(", ")} in ${root}, so Nowind is left whole. Set content to the files your classes are in.`;

export function nowindVite(options = {}) {
  const opts = settings(options);
  let root = resolve(options.root || process.cwd()), on = false, imported = false, read = null, warned = false;
  const unpurged = new Set();
  let themed = false;
  const texts = (ctx) => {
    if (!read) read = contentFiles(root, opts.content).map((f) => ({ f, text: readFileSync(f, "utf8") }));
    if (!read.length && !warned) { warned = true; (ctx?.warn ? ctx.warn.bind(ctx) : console.warn)(noContent(root, opts.content)); }
    return read.map((r) => r.text);
  };
  return {
    name: "nowind-purge",
    configResolved(config) {
      root = resolve(config.root || process.cwd(), options.root || ".");
      on = options.force ?? (config.command === "build" && config.mode !== "development");
    },
    buildStart() { read = null; imported = false; unpurged.clear(); themed = false; },
    // Classes are purged here, each module alone. Tokens wait for generateBundle, where every sheet that may read them
    // (a pack imported beside the core) is in the bundle.
    transform(code, id) {
      const file = String(id).replace(/[?#].*$/, "");
      if (!on || !file.endsWith(".css") || !cssQuery(id) || /^\s*(?:export|import)\s/.test(code)) return null;
      if (!fromNowind(file) && !isNowind(code)) {
        if (ORDER.test(code) && !unpurged.has(file)) { unpurged.add(file); warnOf(this)(holdsButLeft(file)); }
        return null;
      }
      const t = texts(this);
      if (!t.length) return null;
      imported = true;
      if (declaresTheme(code)) themed = true;
      if (this?.addWatchFile) for (const { f } of read) this.addWatchFile(f);
      return { code: purgeSheet(code, t, { ...opts, tokens: false }), map: null };
    },
    generateBundle(_, bundle) {
      if (!on) return;
      const assets = Object.values(bundle).filter((out) => out.type === "asset" && String(out.fileName).endsWith(".css"));
      const source = (out) => (typeof out.source === "string" ? out.source : new TextDecoder().decode(out.source));
      if (!imported) for (const out of assets) {
        const css = source(out);
        if (!isNowind(css)) { if (ORDER.test(css)) warnOf(this)(holdsButLeft(out.fileName)); continue; }
        const t = texts(this);
        if (!t.length) continue;
        if (declaresTheme(css)) themed = true;
        out.source = purgeSheet(css, t, { ...opts, tokens: false });
      }
      const ours = themeTokens();
      if (!opts.tokens || !themed || !ours.size) return;
      const t = texts(this);
      if (!t.length) return;
      // Seeds: what the content names, every var() any CSS asset reads (so a token a pack or the app reads stays), and
      // every custom property no shipped Nowind stylesheet declares (the app's own, which this never drops).
      const named = new Set(), patterns = new Set();
      for (const text of t) contentTokens(text, named, patterns);
      for (const out of assets) for (const n of declared(source(out))) if (!ours.has(n)) named.add(n);
      for (const out of assets) {
        const css = source(out);
        if (!declaresTheme(css)) continue;
        const seeds = new Set(named);
        for (const other of assets) if (other !== out) varReads(source(other), seeds);
        out.source = pruneTokens(css, seeds, [...opts.keep, ...patterns]);
      }
    },
  };
}

export function nowindPostcss(options = {}) {
  const opts = settings(options);
  return {
    postcssPlugin: "nowind-purge",
    Once(root, { result, postcss }) {
      if (!(options.force ?? process.env.NODE_ENV !== "development")) return;
      const file = root.source?.input?.file || result?.opts?.from || "", css = root.toString();
      if (!isNowind(css) && !fromNowind(file)) return;
      const base = resolve(options.root || process.cwd()), found = contentFiles(base, opts.content);
      if (!found.length) { result?.warn ? result.warn(noContent(base, opts.content), { plugin: "nowind-purge" }) : console.warn(noContent(base, opts.content)); return; }
      for (const f of found) result?.messages?.push({ type: "dependency", plugin: "nowind-purge", file: resolve(f), parent: file });
      const out = purgeSheet(css, found.map((f) => readFileSync(f, "utf8")), opts);
      if (out === css) return;
      const next = postcss.parse(out, file ? { from: file } : {});
      root.removeAll();
      root.append(next.nodes);
      root.raws = { ...next.raws };
    },
  };
}
nowindPostcss.postcss = true;

function selfTest() {
  const here = dirname(fileURLToPath(import.meta.url)), corePkg = join(here, "..", "..", "core");
  if (!existsSync(join(corePkg, "generated", "classes.manifest.json"))) { console.log("plugins self-test: runs only in the Nowind repository (packages/tools/src/plugins.mjs)"); process.exit(0); }
  const fixture = join(here, "..", "fixtures", "plugins");
  let failed = 0;
  const ok = (cond, what) => { console.log(`${cond ? "PASS" : "FAIL"}  ${what}`); if (!cond) failed++; };
  const sheet = (n) => join(corePkg, "dist", n), text = (n) => readFileSync(sheet(n), "utf8");
  const cli = (n, ...args) => execFileSync(process.execPath, [join(here, "purge.mjs"), sheet(n), join(fixture, "index.html"), join(fixture, "src"), ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1 << 26 });
  const core = text("nowind.min.css"), plain = cli("nowind.min.css"), tight = cli("nowind.min.css", "--keep", "tier-*", "--tokens");
  ok(plain.length < core.length / 3 && plain !== tight, "the fixture purges the core, and keep and tokens change it");
  const ctx = { warnings: [], warn(m) { this.warnings.push(m); }, addWatchFile() {} };
  const vite = (options, config) => { const p = nowindVite(options); p.configResolved({ root: fixture, command: "build", mode: "production", ...config }); p.buildStart.call(ctx); return p; };
  const viaVite = (p, css, id) => p.transform.call(ctx, css, id)?.code;
  ok(viaVite(vite({}), core, join("/app", "node_modules", "nowind-ui", "dist", "nowind.min.css")) === plain, "vite: an import from nowind-ui purges as the command does");
  ok(viaVite(vite({}), core, join("/app", "node_modules", "@nowind-ui", "core", "dist", "nowind.min.css")) === plain, "vite: an import from @nowind-ui/core purges as the command does");
  const throughBundle = (p, css, id) => { const b = { "assets/index.css": { type: "asset", fileName: "assets/index.css", source: p.transform.call(ctx, css, id)?.code ?? css } }; p.generateBundle.call(ctx, {}, b); return b["assets/index.css"].source; };
  ok(throughBundle(vite({ keep: ["tier-*"], tokens: true }), core, "/app/src/styles/nowind.css?direct") === tight, "vite: a sheet that opens with Nowind's layer order purges as the command does with --keep and --tokens");
  for (const q of ["?raw", "?url", "?worker"]) ok(viaVite(vite({}), `export default ${JSON.stringify(core.slice(0, 200))}`, `/app/node_modules/nowind-ui/dist/nowind.min.css${q}`) == null && viaVite(vite({}), core, `/app/node_modules/nowind-ui/dist/nowind.min.css${q}`) == null, `vite: an import with ${q}, a JavaScript module, is left alone`);
  const recipes = text("nowind.recipes.min.css"), pair = vite({ tokens: true });
  const keptRecipes = pair.transform.call(ctx, recipes, "/app/node_modules/nowind-ui/dist/nowind.recipes.min.css").code;
  const packRead = [...keptRecipes.matchAll(/var\((--[\w-]+)/g)].map((m) => m[1]).find((n) => plain.includes(`${n}:`) && !tight.includes(`${n}:`));
  const pairBundle = { "assets/a.css": { type: "asset", fileName: "assets/a.css", source: pair.transform.call(ctx, core, "/app/node_modules/nowind-ui/dist/nowind.min.css").code }, "assets/b.css": { type: "asset", fileName: "assets/b.css", source: keptRecipes } };
  pair.generateBundle.call(ctx, {}, pairBundle);
  ok(Boolean(packRead) && pairBundle["assets/a.css"].source.includes(`${packRead}:`), `vite: tokens keep what a pack imported beside the core reads (${packRead})`);
  const appProp = vite({ tokens: true }), appBundle = { "assets/index.css": { type: "asset", fileName: "assets/index.css", source: appProp.transform.call(ctx, core + ":root{--app-only:1px}", "/app/src/app.css").code + ":root{--app-after:1px}" } };
  appProp.generateBundle.call(ctx, {}, appBundle);
  ok(appBundle["assets/index.css"].source.includes("--app-only:1px") && appBundle["assets/index.css"].source.includes("--app-after:1px") && appBundle["assets/index.css"].source.length < plain.length, "vite: tokens never drop the app's own custom properties, in Nowind's module or after it, and still prune Nowind's");
  ok(viaVite(vite({}), core, "/app/node_modules/nowind-ui/dist/nowind.min.css?inline") === plain, "vite: an ?inline import, still CSS at transform, purges as the command does");
  const fonts = text("nowind.fonts.css").replace(/\/\*[\s\S]*?\*\//g, "");
  ok(isNowind(fonts + core) && viaVite(vite({}), fonts + core, "/app/src/app.css") != null, "vite: a sheet that imports the fonts before Nowind is still Nowind's");
  const before = ctx.warnings.length;
  ok(viaVite(vite({}), ".app{color:red}" + core, "/app/src/late.css") == null && ctx.warnings.length === before + 1, "vite: a sheet holding Nowind after other rules is left whole, with a warning");
  ok(viaVite(vite({}), ".card{color:red}", "/app/src/app.css") == null, "vite: the app's own CSS is left alone");
  ok(viaVite(vite({}, { command: "serve", mode: "development" }), core, "/app/node_modules/nowind-ui/dist/nowind.min.css") == null, "vite: nothing runs in development");
  ok(viaVite(vite({ force: true }, { command: "serve", mode: "development" }), core, "/app/node_modules/nowind-ui/dist/nowind.min.css") === plain, "vite: force runs it in development");
  const theme = text("nowind.theme.min.css");
  ok(viaVite(vite({ tokens: true }), theme, "/app/node_modules/nowind-ui/dist/nowind.theme.min.css") === cli("nowind.theme.min.css"), "vite: tokens leave a part's tokens alone, since other parts read them");
  const bundle = { "assets/index.css": { type: "asset", fileName: "assets/index.css", source: core }, "assets/app.css": { type: "asset", fileName: "assets/app.css", source: ".x{color:red}" } };
  const late = vite({});
  late.generateBundle.call(ctx, {}, bundle);
  ok(bundle["assets/index.css"].source === plain && bundle["assets/app.css"].source === ".x{color:red}", "vite: a CSS asset that opens with Nowind's layer order purges at the end, and no other");
  const empty = vite({ content: ["missing/**/*.html"] }), warnedBefore = ctx.warnings.length;
  ok(viaVite(empty, core, "/app/node_modules/nowind-ui/dist/nowind.min.css") == null && ctx.warnings.length === warnedBefore + 1, "vite: with no content found it warns and leaves Nowind whole");
  // PostCSS: a stand-in for the root and the helpers PostCSS passes to Once.
  const postcssRoot = (css, file) => ({ nodes: [css], raws: {}, source: { input: { file } }, toString() { return this.nodes.join(""); }, removeAll() { this.nodes = []; }, append(nodes) { this.nodes.push(...nodes); } });
  const helpers = { result: { messages: [], opts: {}, warn() {} }, postcss: { parse: (css) => ({ nodes: [css], raws: { after: "" } }) } };
  const viaPostcss = (options, css, file) => { const r = postcssRoot(css, file); nowindPostcss({ root: fixture, ...options }).Once(r, helpers); return r.toString(); };
  ok(nowindPostcss.postcss === true && nowindPostcss().postcssPlugin === "nowind-purge", "postcss: a plugin creator PostCSS accepts");
  ok(viaPostcss({ keep: "tier-*", tokens: true }, core, "/app/src/main.css") === tight, "postcss: a root that opens with Nowind's layer order purges as the command does with --keep and --tokens");
  ok(viaPostcss({}, core, "/app/node_modules/nowind-ui/dist/nowind.min.css") === plain, "postcss: an import from nowind-ui purges as the command does");
  ok(viaPostcss({ tokens: true }, theme, "/app/node_modules/nowind-ui/dist/nowind.theme.min.css") === cli("nowind.theme.min.css"), "postcss: tokens leave the theme part's tokens alone, since other parts read them");
  ok(viaPostcss({ tokens: true }, text("nowind.classless.min.css"), "/app/src/main.css").length < cli("nowind.classless.min.css").length, "postcss: tokens prune a sheet that holds the theme and the defaults");
  ok(viaPostcss({}, ".x{color:red}", "/app/src/app.css") === ".x{color:red}", "postcss: the app's own CSS is left alone");
  ok(helpers.result.messages.some((m) => m.type === "dependency" && m.file.endsWith("index.html")), "postcss: each content file is a dependency, so a watcher rebuilds on it");
  const env = process.env.NODE_ENV;
  process.env.NODE_ENV = "development";
  const dev = viaPostcss({}, core, "/app/src/main.css"), forced = viaPostcss({ force: true }, core, "/app/src/main.css");
  if (env === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = env;
  ok(dev === core && forced === plain, "postcss: nothing runs when NODE_ENV is development, unless forced");
  ok(isNowind("@layer reset, defaults, styles;") && isNowind("@layer nowind.reset,nowind.defaults;") && isNowind("@layer nowind.theme,nowind.packs,nowind.reset;") && !isNowind(".a{}@layer reset,defaults;"), "Nowind's sheet is known by its layer order, in each release's form");
  console.log(failed ? `plugins self-test: ${failed} failed` : "plugins self-test: every check passed");
  process.exit(failed ? 1 : 0);
}

const real = (p) => { try { return realpathSync(p); } catch { return p; } };
if (process.argv[1] && real(fileURLToPath(import.meta.url)) === real(process.argv[1]) && process.argv.includes("--self-test")) selfTest();
