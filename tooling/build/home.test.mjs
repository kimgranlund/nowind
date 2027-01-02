import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { discoveryPlan, metadata, pageLinks } from "./discovery.mjs";
import { homeSources, releasedMarkup, WITHOUT_CAP } from "../../apps/docs/build/home.mjs";
import { render } from "../../packages/components/lib/render.mjs";

const data = (path) => JSON.parse(readFileSync(path, "utf8"));
const record = data("apps/docs/build/home.json");
const { files, card, mark } = homeSources(".");
const page = files["index.html"];
test("copied starter markup uses the classes shipped by its pinned release", () => {
  const source = '<div class="h-8 ps-0 pe-cap"><span class="h-6 px-cap"></span></div>';
  for (const version of ["1.12.0", "1.13.0"]) assert.equal(releasedMarkup(source, version), '<div class="h-8 ps-0 pe-4"><span class="h-6 px-2.5"></span></div>');
  assert.equal(releasedMarkup(source, "1.14.0"), source);
  const copied = page.match(/<code id="markup"[^>]*>([\s\S]*?)<\/code>/)[1];
  if (WITHOUT_CAP.includes(data("packages/nowind-ui/package.json").version)) {
    assert.match(copied, /\bpx-4\b/);
    assert.doesNotMatch(copied, /\bpx-cap\b/);
  }
});
test("the product is the canonical root and the former home keeps the query and fragment", () => {
  assert.equal(record.home.url, "https://nowind.nonoun.io/");
  assert.ok(page.includes(`<link rel="canonical" href="${record.home.url}">`));
  assert.ok(!page.includes("http-equiv="));
  assert.ok(files["site/index.html"].includes('location.replace("../" + location.search + location.hash)'));
  assert.ok(page.includes('id="link"') && page.includes('href="site/docs/c-button.html#accent"'));
});
test("the share card and homepage use the same copy and N", () => {
  const image = card();
  assert.ok(page.includes(`<title>${record.home.title}</title>`));
  assert.ok(page.includes(record.home.intro) && page.includes(record.home.description));
  assert.ok(page.includes(mark) && mark.includes('aria-hidden="true"'));
  assert.ok(image.includes(record.share.headline.replace(". ", ".<br>")) && image.includes(record.share.support));
  for (const network of ["og", "twitter"]) {
    for (const [field, value] of Object.entries({ title:record.share.headline, "image:alt":record.share.alt, image:record.home.url+"nowind-share.png" })) {
      assert.ok(page.includes(`"${network}:${field}" content="${value}"`), network + ":" + field);
    }
  }
});
test("the starter file is the demonstrated theme and the prompt produces the accent class stack", () => {
  const { html, prompt } = record.example;
  assert.equal(page.split(html).length - 1, 3);
  assert.ok(files["home.css"].includes(files["theme.css"].replace(":root", "#starter-preview")));
  const classes = (tag) => tag.match(/class="([^"]+)"/)[1].split(" ").sort();
  const expected = render(data("packages/components/components/button.json"), { tone:"accent", label:"Send invite" });
  assert.deepEqual(classes(html), classes(expected));
  assert.ok(page.includes(html) && page.includes(prompt));
  assert.ok(page.includes('download="theme.css"') && page.replace(/<\/?span>/g, "").includes(files["theme.css"].trim()));
  for (const [path, hue] of [["theme.css","orange"], ["theme-crimson.css","crimson"]]) {
    const inputs = data("packages/nowind-ui/dist/manifests/tokens.registry.json").tokens.filter(t => t.kind === "input");
    const tokens = Object.fromEntries([...files[path].matchAll(/^  (--[\w-]+): (.+);$/gm)].map(([, key, value]) => [key, value]));
    assert.deepEqual(tokens, { ...record.starter, "--accent-1-9": `var(--colors-${hue}-9)` });
    for (const key of Object.keys(tokens)) assert.ok(inputs.some(t => t.token === key), key);
    assert.equal(tokens["--F"], "1.25rem");
    assert.equal(tokens["--radius-units"], "1");
    assert.equal(tokens["--font-control"], "var(--font-body)");
  }
});

test("the sitemap lists only standalone pages and matches their canonical URLs", () => {
  const { routes, sitemap, search } = discoveryPlan(".");
  const base = record.home.url;
  const locations = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
  const pages = data("apps/docs/shared/search.json").filter(row => row[2] === "Page");
  const expected = [base, base + "brand-system/", base + "design-system/", ...pages.map(([, path]) => base + "site/" + path.replace(/(^|\/)index\.html$/, "$1"))];
  assert.deepEqual(locations, expected.sort());
  assert.equal(new Set(locations).size, locations.length);
  assert.equal(routes.get("site/index.html"), base);
  assert.equal(routes.get("site/docs/index.html"), base + "site/docs/");
  assert.equal(routes.get("site/docs/components-index.html"), base + "site/docs/components-index.html");
  assert.equal(routes.get("site/playground/studio/canvas.html"), null);
  assert.equal(routes.get("packages/nowind-ui/examples/form.html"), null);
  assert.equal(metadata(null), '<meta name="robots" content="noindex">');
  assert.equal(metadata(base), '<link rel="canonical" href="' + base + '">');
  assert.ok(JSON.parse(search).some(([, path]) => path === "playground/studio/"));
});

test("directory links keep query strings and fragments and skip external URLs", () => {
  const link = ref => '<a href="' + ref + '">Read</a>';
  for (const [ref, expected] of [
    ["index.html#start", "./#start"], ["../index.html?via=docs#link", "../../?via=docs#link"],
    ["../playground/index.html", "../playground/"], ["../playground/studio/index.html?demo", "../playground/studio/?demo"],
    ["patterns-index.html", "patterns-index.html"], ["https://example.org/index.html", "https://example.org/index.html"],
  ]) assert.equal(pageLinks(link(ref), "site/docs/c-button.html"), link(expected));
});

test("the Search Console tag belongs only to the public product head", () => {
  const tag = /<meta name="google-site-verification" content="[A-Za-z0-9_-]+"\s*\/?>/g;
  assert.equal(page.split("</head>")[0].match(tag)?.length, 1);
  assert.ok(!files["site/index.html"].includes("google-site-verification"));
});

test("settings and search use the shared Phosphor glyphs", () => {
  for (const weight of ["regular", "bold", "fill"]) assert.ok(page.includes("/src/" + weight + "/style.css"));
  for (const icon of ["moon", "desktop", "palette"]) assert.ok(page.includes("ph-" + icon));
  assert.ok(page.includes("text-lg state no-underline"));
  assert.doesNotMatch(files["home.css"], /border[^;{}]*var\(--neutral-4\)/);
});
