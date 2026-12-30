#!/usr/bin/env node
// The link check: every static link in the site resolves to a file the site serves. Usage:
//   node tooling/checks/links.mjs                  the mounted site: index.html, apps/docs/ and apps/playground/ through apps/mounts.mjs
//   node tooling/checks/links.mjs --staged <dir>   a staged site (tooling/build/pages.mjs): the homepage, site/ and both guides, URLs as paths under <dir>
//   node tooling/checks/links.mjs --self-test      fixtures it must catch, and controls it must accept
// A link is a double-quoted href or src inside an HTML tag, an href, src or relative import in a script, or an @import
// in a stylesheet. Text outside a tag (an escaped code sample) is never read. Absolute URLs, fragments, templates and
// the playground's /api/ routes are skipped.
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { homeSources } from "../../apps/docs/build/home.mjs";
import { guideFolders } from "../build/guides.mjs";
import { discoveryPlan, examples, htmlFiles, metadata, pageLinks } from "../build/discovery.mjs";
import { PACKAGES } from "../build/packages.mjs";
import { renderCard } from "../build/site-home.mjs";
import { MOUNTS, toDisk, toUrl } from "../../apps/mounts.mjs";

const repo = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

// A page's deliberate missing file, as [the page's URL, the value as written]: the specimen's broken image.
const ALLOW_MISSING = [["/site/specimen.html", "missing.png"]];

// The staged site's URL folder for apps/docs/ (the /site/ mount), under the staging folder.
const URL_SITE = MOUNTS.find(([, d]) => d === "apps/docs/")[0].slice(1);
const EXT = /\.(html|js|mjs|css)$/;
const SKIP_DIRS = new Set(["node_modules", "__pycache__"]);

const walk = (dir) => readdirSync(dir).flatMap((n) => {
  const p = join(dir, n);
  if (statSync(p).isDirectory()) return SKIP_DIRS.has(n) ? [] : walk(p);
  return EXT.test(n) ? [p] : [];
});

// The values a file links to, by its kind.
export function refs(file, text) {
  const attrs = (s) => [...s.matchAll(/\b(?:href|src)="([^"]*)"/g)].map((m) => m[1]);
  if (file.endsWith(".html")) return [...text.matchAll(/<[a-zA-Z][^<>]*>/g)].flatMap((m) => attrs(m[0]));
  if (file.endsWith(".css")) return [...text.matchAll(/@import\s+(?:url\(\s*)?["']([^"']+)["']/g)].map((m) => m[1]);
  const imports = [
    ...text.matchAll(/\b(?:import|export)\s[^;"'`]*?\sfrom\s*["']([^"']+)["']/g),
    ...text.matchAll(/\bimport\s*["']([^"']+)["']/g),
    ...text.matchAll(/\bimport\(\s*["']([^"']+)["']\s*\)/g),
  ].map((m) => m[1]).filter((v) => /^(\.\.?\/|\/)/.test(v));
  return [...attrs(text), ...imports];
}

const skipped = (v) => !v || /^(https?:|\/\/|mailto:|data:|#|javascript:|\/api\/)/.test(v) || v.includes("${") || v.includes("{{");

// Every finding in a set of files: [{ file, value, url }], and how many values were resolved.
// files: [{ path (shown), url (the page's URL), text }]; exists(url) says whether the site serves a file at a URL path.
function check(files, exists) {
  const findings = [];
  let n = 0;
  for (const { path, url, text } of files) {
    for (const raw of refs(path, text)) {
      if (skipped(raw)) continue;
      if (ALLOW_MISSING.some(([page, v]) => page === url && v === raw)) continue;
      const value = raw.replace(/[?#].*$/, "");
      if (!value) continue;
      let target;
      try { target = decodeURIComponent(new URL(value, "http://x" + url).pathname); } catch { target = null; }
      n++;
      if (target === null || !exists(target)) findings.push({ file: path, value: raw, url: target ?? value });
    }
  }
  return { findings, n };
}

const isFile = (p) => existsSync(p) && statSync(p).isFile();

// The mounted site: every file under each mount's disk side but packages/, at the URL toUrl gives it.
export function mounted(root = repo) {
  const disk = MOUNTS.map(([, d]) => d).filter((d) => !d.startsWith("packages/"));
  const files = disk.flatMap((d) => (d.endsWith("/") ? walk(join(root, d)) : [join(root, d)]))
    .map((p) => relative(root, p).split(sep).join("/"))
    .map((rel) => ({ path: rel, url: toUrl(rel) }))
    .filter((f) => f.url !== null)
    .map((f) => ({ ...f, text: readFileSync(join(root, f.path), "utf8") }));
  return check(files, (url) => { const d = toDisk(url); return d !== null && isFile(join(root, d)); });
}

// The staged product, site and system guides, with URLs as paths under the output directory.
export function staged(dir) {
  const roots = [URL_SITE, ...guideFolders].map(folder => join(dir, folder));
  const list = [join(dir, "index.html"), ...roots.filter(existsSync).flatMap(walk)].filter(isFile);
  const files = list.map((p) => {
    const rel = relative(dir, p).split(sep).join("/");
    return { path: rel, url: "/" + rel, text: readFileSync(p, "utf8") };
  });
  return check(files, (url) => isFile(join(dir, url.endsWith("/") ? url + "index.html" : url)));
}

// Compare with the built checkout, never infer the expected routes from the upload.
export function discoveryErrors(dir, root = repo) {
  const { routes, sitemap, search } = discoveryPlan(root);
  const errors = [];
  const read = file => isFile(join(dir, file)) ? readFileSync(join(dir, file), "utf8") : null;
  if (read("sitemap.xml") !== sitemap) errors.push("sitemap.xml: missing, duplicate or unexpected URLs, or stale XML");
  if (read("site/shared/search.json") !== search) errors.push("Stale site search destinations");
  for (const file of htmlFiles(dir)) {
    if (!routes.has(file)) errors.push("Unclassified HTML in Pages: " + file);
  }
  for (const [file, href] of routes) {
    const html = read(file);
    if (!html) {
      errors.push((examples.includes(file) ? "Missing example " : "Missing search destination ") + file);
      continue;
    }
    // These are deterministic generated heads. Reject extra or conflicting signals,
    // including different quoting, attribute order and crawler-specific directives.
    const head = html.split(/<\/head\s*>|<body\b/i, 1)[0];
    const signals = (head.match(/<(?:meta|link)\b[^>]*>/gi) || []).filter(tag =>
      /\brel\s*=\s*(?:["'][^"']*\bcanonical\b|canonical\b)|\bname\s*=\s*["']?(?:robots|googlebot|bingbot)\b/i.test(tag));
    if (signals.length !== 1 || signals[0] !== metadata(href))
      errors.push(file + ": expected one search directive " + metadata(href));
    if (pageLinks(html, file) !== html) errors.push(file + ": internal link to index.html");
  }
  const pointers = ["llms.txt", ...PACKAGES.flatMap(({ dir }) =>
    ["llms.txt", "agents.json"].map(name => "packages/" + dir + "/" + name))];
  for (const file of pointers) {
    if (read(file) !== readFileSync(join(root, file), "utf8")) errors.push(file + ": missing or stale agent entry");
  }
  return errors;
}

// A staged root is a release artifact. Reproduce it from the checkout, including its offline image.
export function publicationErrors(dir, root = repo, render = renderCard) {
  const { files, card, mark, name } = homeSources(root);
  const errors = [];
  const compare = (file, expected) => {
    const path = join(dir, file);
    if (!isFile(path) || !readFileSync(path).equals(Buffer.from(expected))) errors.push(file + ": stale or missing Pages output");
  };
  for (const [file, content] of Object.entries(files)) compare(file, file === "index.html" ? pageLinks(content, file) : content);
  compare("nowind-share.png", render(dir, card()));
  if (existsSync(join(dir, "packages/tools/fixtures"))) errors.push("Tools fixtures in Pages output");
  errors.push(...discoveryErrors(dir, root));
  for (const file of walk(join(dir, "site")).filter((p) => p.endsWith(".html"))) {
    const html = readFileSync(file, "utf8");
    if (!html.includes('id="site-settings"')) continue;
    const header = html.split("</header>")[0];
    if (!header.includes(mark) || !header.includes('aria-label="' + name + '"') || !header.includes('nowind.svg"'))
      errors.push(relative(dir, file) + ": missing home identity");
  }
  return errors;
}

function report({ findings, n }) {
  for (const f of findings) console.log(`${f.file}: links ${f.value}, which the site doesn't serve (${f.url})`);
  console.log(`links: ${n} links, ${findings.length} missing`);
  return findings.length ? 1 : 0;
}

function selfTest() {
  const page = (body) => `<!doctype html><html><body>${body}</body></html>`;
  const cases = [
    ["missing file", "gone.html", { "site/index.html": page('<a href="gone.html">Gone</a>') }],
    ["linked file", true, { "site/index.html": page('<link rel="stylesheet" href="../packages/core/dist/nowind.min.css"><a href="docs/a.html">A</a><script src="shared/site.js"></script>'), "site/docs/a.html": page('<a href="../index.html">Home</a>'), "site/shared/site.js": 'import { x } from "./x.mjs";\n', "site/shared/x.mjs": "export const x = 1;\n" }],
    ["escaped tag in a code sample", true, { "site/index.html": page('<pre><code>&lt;link href="nowind.min.css"&gt;</code></pre>') }],
    ["broken guide script", "../design-system/missing.js", { "brand-system/index.html": page('<script src="../design-system/missing.js"></script>') }],
    ["allowed missing file", true, { "site/specimen.html": page('<img alt="Broken image" src="missing.png">') }],
  ];
  let ok = true;
  for (const [name, expected, files] of cases) {
    const dir = mkdtempSync(join(tmpdir(), "nowind-links-"));
    try {
      for (const [f, text] of Object.entries({ "index.html": '<a href="site/">Nowind</a>', "site/index.html": page(""), "packages/core/dist/nowind.min.css": "", ...files })) {
        mkdirSync(dirname(join(dir, f)), { recursive: true });
        writeFileSync(join(dir, f), text);
      }
      const { findings } = staged(dir);
      const accept = expected === true;
      const pass = accept ? findings.length === 0 : findings.length === 1 && findings[0].value === expected;
      ok &&= pass;
      const label = accept ? `control "${name}" is accepted` : `"${name}" is caught`;
      console.log(`${pass ? "PASS" : "FAIL"}  links self-test ${label}${pass ? "" : `: ${findings.map((x) => `${x.file} ${x.value}`).join(", ") || "nothing found"}`}`);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }
  console.log(ok ? "links self-test: every case passed" : "links self-test: a case failed");
  return ok ? 0 : 1;
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const at = process.argv.indexOf("--staged");
  if (process.argv.includes("--self-test")) process.exitCode = selfTest();
  else if (at > -1) {
    const dir = process.argv[at + 1];
    if (!dir || !existsSync(join(dir, "index.html"))) { console.log(`links: ${dir || "(no folder)"} has no index.html. Fix: node tooling/build/pages.mjs <dir> first.`); process.exitCode = 1; }
    else {
      const errors = publicationErrors(dir);
      for (const error of errors) console.error(error);
      process.exitCode = report(staged(dir)) || Number(errors.length > 0);
    }
  } else process.exitCode = report(mounted());
}
