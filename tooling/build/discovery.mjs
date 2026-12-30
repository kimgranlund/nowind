// Only the Pages copy gets search metadata. The Page rows already enumerate the
// standalone site destinations. Section and class hits often point into the same page.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const examples = ["app-frame", "dashboard", "form", "report", "settings"]
  .map(name => "packages/nowind-ui/examples/" + name + ".html");
import { base as nightPath, themes, pages } from "../../apps/night-shift/themes.mjs";
import { guideFolders } from "./guides.mjs";

const canvas = "site/playground/studio/canvas.html";
const searchFile = "site/shared/search.json";

// Only normalize the complete index.html segment. Keep components-index.html,
// external links, query strings and fragments intact.
function directory(ref) {
  if (/^(?:[a-z]+:|\/)/i.test(ref)) return ref;
  const path = ref.split(/[?#]/, 1)[0];
  if (!/(^|\/)index\.html$/.test(path)) return ref;
  return (path.slice(0, -"index.html".length) || "./") + ref.slice(path.length);
}

export function pageLinks(html, file) {
  return html.replace(/(<a\b[^<>]*?\shref=)(["'])([^"']+)\2/gi, (tag, prefix, quote, value) => {
    const ref = directory(value);
    if (ref === value) return tag;
    // Links to the old product page go directly home, even from nested demos.
    const target = new URL(ref, "https://site.invalid/" + file);
    const href = target.origin === "https://site.invalid" && target.pathname === "/site/"
      ? ("../".repeat(file.split("/").length - 1) || "./") + target.search + target.hash : ref;
    return prefix + quote + href + quote;
  });
}

export function discoveryPlan(root) {
  const read = file => JSON.parse(readFileSync(join(root, file), "utf8"));
  const { home: { url } } = read("apps/docs/build/home.json");
  const base = new URL(url);
  if (base.protocol !== "https:" || !url.endsWith("/") || base.search || base.hash || base.href !== url)
    throw Error("Expected the HTTPS product root in home.json");
  const routes = new Map([["index.html", url], ["site/index.html", url], [canvas, null], ...examples.map(f => [f, null])]);
  for (const folder of guideFolders) routes.set(folder + "/index.html", new URL(folder + "/", url).href);
  // These are alternate fictional editions of the same event. Index Playground once.
  routes.set(nightPath + "/index.html", null);
  for (const id of Object.keys(themes)) {
    for (const page of Object.keys(pages)) routes.set(nightPath + "/" + id + "/" + page + ".html", null);
  }
  const rows = read("apps/docs/shared/search.json");
  for (const row of rows) {
    const [, path, kind] = row;
    if (kind === "Page") {
      const file = "site/" + path;
      if (!/^(?:[\w-]+\/)*[\w-]+\.html$/.test(path) || routes.has(file))
        throw Error("Invalid or duplicate public page: " + path);
      routes.set(file, new URL(directory(file), url).href);
    }
    row[1] = directory(path);
  }
  const urls = [...routes].filter(([file, href]) => href && file !== "site/index.html").map(([, href]) => href).sort();
  if (new Set(urls).size !== urls.length) throw Error("Duplicate canonical URL");
  const sitemap = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls.map(href => '  <url><loc>' + href.replaceAll("&", "&amp;") + '</loc></url>'), '</urlset>', ''].join("\n");
  return { routes, sitemap, search: JSON.stringify(rows) + "\n" };
}

export function metadata(href) {
  return href ? `<link rel="canonical" href="${href}">` : '<meta name="robots" content="noindex">';
}

export function htmlFiles(dir) {
  return readdirSync(dir, { recursive: true }).filter(f => /\.html?$/i.test(f)).map(f => f.replaceAll("\\", "/"));
}

export function stageDiscovery(dir, root) {
  const { routes, sitemap, search } = discoveryPlan(root);
  for (const file of htmlFiles(dir)) {
    if (!routes.has(file)) throw Error("Unclassified Pages output: " + file);
  }
  for (const [file, href] of routes) {
    const path = join(dir, file);
    const html = readFileSync(path, "utf8");
    // The landing page and its forward already carry the home record's canonical.
    const tagged = file === "index.html" || file === "site/index.html" ? html
      : html.replace("</title>", "</title>\n" + metadata(href));
    if (!tagged.includes(metadata(href))) throw Error("Missing search metadata: " + file);
    writeFileSync(path, pageLinks(tagged, file));
  }
  writeFileSync(join(dir, searchFile), search);
  writeFileSync(join(dir, "sitemap.xml"), sitemap);
  return 1;
}
