import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { comparison } from "../../apps/night-shift/templates.mjs";
import { base, themes } from "../../apps/night-shift/themes.mjs";
import { render, renderTree } from "../../packages/components/lib/render.mjs";
import { inlineIcons } from "../../packages/components/lib/icons.mjs";

// Publish only the reader-facing sources. Build the examples from this same Pages artifact.
const assets = {
  "brand-system": ["index.html", "gull.svg"],
  "design-system": ["index.html", "guide.js", "guide.css", "proof.js", "theatre.js"],
};
export const guideFolders = Object.keys(assets);

export function stageGuides(out, root) {
  let count = 0;
  for (const [folder, files] of Object.entries(assets)) {
    mkdirSync(join(out, folder), { recursive: true });
    for (const file of files) {
      copyFileSync(join(root, "apps", folder, file), join(out, folder, file));
      count++;
    }
  }
  const read = path => readFileSync(join(out, path), "utf8");
  const data = path => JSON.parse(read("packages/" + path));
  const { home, share, example } = JSON.parse(readFileSync(join(root, "apps/docs/build/home.json"), "utf8"));
  const { icons } = data("components/icons/phosphor.json");
  const flow = data("patterns/patterns/sign-in.json");
  const ids = new Set(flow.tree.map(node => node.component));
  const contracts = Object.fromEntries([...ids].map(id => [id, data("components/components/" + id + ".json")]));
  function sample(tone) {
    const tree = flow.tree.map(node => {
      if (node.id === "root") return { ...node, children: ["email", "continue"] };
      if (node.id === "continue") return { ...node, tone };
      return node;
    });
    return inlineIcons(renderTree(tree, contracts, { data: flow.data }), icons);
  }
  const button = props => render(contracts.button, props);
  const header = read("site/docs/c-button.html").match(/<a data-home-brand [^>]*class="([^"]+)"[^>]*>([\s\S]*?)<\/a>/);
  if (!header) throw Error("Missing Nowind home link for the brand guide");
  const nowind = {
    origin: home.url, share,
    signature: `<span class="${header[1]}">${header[2]}</span>`,
    agent: { ...example, orange: read("theme.css"), crimson: read("theme-crimson.css") },
    primary: sample("primary"), accent: sample("accent"),
    buttons: contracts.button.props.tone.values.map(tone => button({ tone, label: tone[0].toUpperCase() + tone.slice(1) })),
    disabled: button({ tone: "primary", label: "Disabled", disabled: true }),
  };
  const topics = guideFolders.flatMap(folder => {
    const chapter = folder.split("-")[0];
    return [...read(folder + "/index.html").matchAll(/<section id="([^"]+)" data-nav="([^"]+)" data-terms="([^"]+)">/g)]
      .map(([, id, name, terms]) => ({ chapter, id, name, words: [name, id, terms, chapter].join(" ").toLowerCase() }));
  });
  const colors = data("core/dist/manifests/tokens.registry.json").tokens.filter(t => /^--(neutral|accent-1|accent-4)-\d+$/.test(t.token));
  // The form takes the brand example's seed, which works on a palette region only.
  if (!/<form id="sample" class="[^"]*\bpalette\b/.test(read("design-system/index.html"))) throw Error("apps/design-system/index.html: the form #sample isn't a palette region, so the brand example's --accent-1-seed changes nothing there. Fix: give it the class palette.");
  const scopedCSS = read("packages/core/examples/brand.css").replace(":root", '#sample[data-theme="customer"]');
  const nightShift = Object.fromEntries(["catnap", "signal", "moonpool"].map(id => [id, {
    comparison: comparison(id, "../packages/core/dist/", "../"+base+"/"+id+"/theme.css", "../"+base+"/site.css"),
    name: themes[id].name, paper: themes[id].paper, css: read(base + "/" + id + "/theme.css"), ticket: read(base + "/assets/" + id + "-admit.svg")
  }]));
  const guide = { nightShift, topics, nowind, colors, scopedCSS, gull: read("brand-system/gull.svg") };
  writeFileSync(join(out, "design-system/examples.js"), "window.nowindGuide = " + JSON.stringify(guide) + ";\n");
  writeFileSync(join(out, "design-system/example-css.js"), "window.nowindExampleCSS = " + JSON.stringify(read("packages/core/dist/nowind.min.css")) + ";\n");
  return count + 2;
}
