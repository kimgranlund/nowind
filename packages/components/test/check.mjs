#!/usr/bin/env node
// The component contracts: schema, props and variants, every combination and example rendered lint-clean, the don'ts and the docs examples (tooling/checks/contracts.mjs). Usage:
//   node packages/components/test/check.mjs                     check this repository
//   node packages/components/test/check.mjs --self-test [--force] [--since <ref>]   break a copy each way BREAKS lists and confirm each is caught
//   node packages/components/test/check.mjs --list-breaks       one line per break: suite, index, name, expected error, targets
// tooling/checks/check.mjs runs every suite; tooling/checks/breaks.mjs is the harness they share.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { repo, CHECKERS as SHARED, collect, unitErrors, isMain, main } from "../../../tooling/checks/breaks.mjs";
import { checkContracts, loadContracts, usedIcons } from "../../../tooling/checks/contracts.mjs";
import { render } from "../lib/render.mjs";
import { inlineIcons } from "../lib/icons.mjs";
import { kindOf } from "../../../tooling/build/chooser.mjs";

const TESTS = ["packages/components/test/chooser.test.mjs", "packages/components/test/render.test.mjs"];
const CHECKERS = [...SHARED, ...TESTS, "tooling/build/chooser.mjs", "apps/playground/playground-agent.mjs"];

export function check(root, { until } = {}) {
  const errors = collect(until);
  for (const file of TESTS) errors.push(...unitErrors(root, file, until));
  // 9. Component contracts (packages/components/components/*.json) pass their schema and themselves, render lint-clean in every
  // combination, and match the docs examples (tooling/checks/contracts.mjs).
  if (existsSync(join(root, "packages", "components", "components"))) { try { checkContracts(root, { parts: ["contracts"], errors }); } catch (e) { errors.push(`tooling/checks/contracts.mjs: fails (${String(e.message).split("\n")[0]}). Fix: the contracts or the docs it reads.`); } }
  // A leading cell covers only the start border. Pulling both sides in also steals a pixel from the label.
  {
    const file = "packages/components/components/button-group.json";
    try {
      const group = JSON.parse(readFileSync(join(root, file), "utf8"));
      const html = render(group, { label: "Zoom", buttons: [
        { label: "Zoom in", icon: "plus" }, { label: "Zoom out", icon: "minus", iconOnly: true },
      ] });
      const margins = [...html.matchAll(/<i class="([^"]+)"/g)].map(([, cls]) => cls.split(" ").filter((c) => c.startsWith("-m")).join(" "));
      if (margins.join(",") !== "-ms-px,-m-px") errors.push(`${file}: incorrect group icon margins. Fix: use -ms-px before a label and -m-px only on a square key.`);
    } catch (e) { errors.push(`${file}: could not draw the zoom buttons (${e.message.split("\n")[0]}).`); }
  }
  // The agent files keep contract IDs, even when a component's page has another slug.
  try {
    const read = (name) => JSON.parse(readFileSync(join(root, "packages/catalogs/dist", name), "utf8"));
    const docs = read("components.manifest.json").components;
    const items = read("components.index.json").items.filter((x) => x.kind === "component");
    const pages = read("chooser.json").pages;
    for (const { contract } of loadContracts(root)) {
      const { id, docs: slug = id } = contract;
      const item = items.find((x) => x.id === id);
      const entry = slug === "none" ? undefined : docs.find((d) => d.slug === slug);
      if (slug !== "none" && !entry) {
        errors.push(`components.manifest.json: missing docs entry ${slug} for ${id}. Fix: check the component's docs slug and rebuild.`);
        continue;
      }
      const group = entry?.group || "Layout";
      const job = pages[kindOf(group)]?.jobs.find((j) => j.kind === "component" && j.use === id);
      const summary = entry?.summary || contract.description || "";
      const purpose = (summary.match(/^.*?[.!?](?=\s|$)/)?.[0] || summary).trim();
      const avoid = entry?.avoid?.[0] || contract.donts?.[0]?.label || null;
      if (!item || item.docs !== entry?.page || item.group !== group || item.purpose !== purpose ||
          item.avoid !== avoid) {
        errors.push(`components.index.json: ${id} does not match its docs entry (${slug}). Fix: use the contract's docs slug in tooling/build/agents.mjs.`);
      }
      if (item && Boolean(item.load?.includes("a2ui")) !== Boolean(entry?.controls)) {
        errors.push(`components.index.json: ${id} has the wrong A2UI dependency. Fix: use the primary example’s controls flag in tooling/build/agents.mjs.`);
      }
      if (!job || job.when !== (entry?.use?.[0] || null) || job.job !== purpose) {
        errors.push(`chooser.json: ${id} does not match its docs entry (${slug}). Fix: use the same docs group and guidance as the index in tooling/build/agents.mjs.`);
      }
    }
  } catch (e) {
    errors.push(`Component guidance unavailable (${e.message.split("\n")[0]}). Fix: run npm run build and check the catalog files.`);
  }
  // The inline icons (packages/components/icons/phosphor.json, from tooling/build/icons.mjs): an SVG for every icon the
  // contracts and trees can draw, and inlineIcons swapping a font icon for its SVG while keeping its size classes.
  {
    const file = "packages/components/icons/phosphor.json";
    let icons = {};
    try { icons = JSON.parse(readFileSync(join(root, file), "utf8")).icons || {}; } catch { errors.push(`${file}: missing or not JSON. Fix: node tooling/build/icons.mjs (online).`); }
    for (const k of usedIcons(root)) if (!/^<svg\b[\s\S]*<\/svg>$/.test(icons[k] || "")) errors.push(`${file}: lacks ${k}, which a contract or tree draws. Fix: node tooling/build/icons.mjs (online).`);
    const got = inlineIcons('<i class="icon ph-bold ph-check size-5" aria-hidden="true"></i>', { "check-bold": '<svg viewBox="0 0 256 256"><path d="M0"/></svg>' });
    if (got !== '<i class="icon size-5" aria-hidden="true"><svg width="1em" height="1em" aria-hidden="true" focusable="false" viewBox="0 0 256 256"><path d="M0"/></svg></i>') errors.push(`packages/components/lib/icons.mjs: inlineIcons draws a bold check as ${got}. Fix: keep the <i> and its own classes, drop the font classes, put the SVG inside.`);
  }
  // renderTree reads a bound path as the runtime's getAt does (issue #32): a key's ~1 and ~0 are a slash and a tilde, and a
  // prototype's key reads nothing ("/" as the root is held by the a2ui suite). Run on root's own render.mjs, so a break in a copy is seen.
  {
    const probe = `import { renderTree } from ${JSON.stringify(join(root, "packages", "components", "lib", "render.mjs"))};
import { readFileSync } from "node:fs";
const text = JSON.parse(readFileSync(${JSON.stringify(join(root, "packages", "components", "components", "text.json"))}, "utf8"));
const draw = (path, data) => renderTree([{ id: "root", component: "text", text: { path } }], { text }, { data });
console.log(JSON.stringify([draw("/a~1b", { "a/b": "Hi" }).includes(">Hi<"), draw("/a~0b", { "a~b": "Yo" }).includes(">Yo<"), draw("/a/b", { a: { b: "Ok" } }).includes(">Ok<"), draw("/constructor/name", {}).includes("Object")]));`;
    const want = JSON.stringify([true, true, true, false]);
    try {
      const got = execFileSync("node", ["--input-type=module", "-e", probe], { encoding: "utf8" }).trim();
      if (got !== want) errors.push(`packages/components/lib/render.mjs: renderTree reads a bound data path unlike the runtime (${got}, not ${want}). Fix: renderTree reads with getAt, so a path's keys are JSON pointer segments (~1, ~0) and a prototype's key reads nothing.`);
    } catch (e) { errors.push(`packages/components/lib/render.mjs: the renderTree path probe couldn't run (${e.message.split("\n")[0]}).`); }
  }
  // The generated types (packages/components/dist/types.d.ts, tooling/build/agents.mjs): a props interface for every
  // contract and a node type for every catalog component, joined in A2uiNode.
  {
    const file = "packages/components/dist/types.d.ts";
    const text = existsSync(join(root, file)) ? readFileSync(join(root, file), "utf8") : "";
    if (!text) errors.push(`${file}: missing. Fix: node tooling/build/agents.mjs.`);
    else {
      const pascal = (id) => id.replace(/(^|-)(\w)/g, (_, __, c) => c.toUpperCase());
      const dir = join(root, "packages/components/components");
      for (const n of existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(".json")) : []) {
        const id = n.slice(0, -5);
        if (!text.includes(`export interface ${pascal(id)}Props {`)) errors.push(`${file}: has no ${pascal(id)}Props for the contract ${id}. Fix: node tooling/build/agents.mjs.`);
      }
      if (!/export type A2uiNode = \w+Node( \| \w+Node)+;/.test(text)) errors.push(`${file}: has no A2uiNode union of the catalog's node types. Fix: node tooling/build/agents.mjs.`);
    }
  }
  return errors;
}

// Each break: a name, the file it changes, the change, and a phrase the error it should cause contains.
export const BREAKS = [
  ["decorative image that drops its alt", "packages/components/lib/render.mjs", (s) => s.replace('v !== "" || k === "alt"', 'v !== ""'), "the raw renderer preserves alt for older callers"],
  ["command option without its text inset", "packages/components/components/command-palette.json", s => s.replace("item.kind!=heading&!item.icon:ps-cap:", "item.kind!=heading&!item.icon:ps-0:"), "controls reserve cap padding for exposed text edges"],
  ["selected chip border that overrides focus", "packages/components/components/choice-group.json", (s) => s.replace("has-checked:bg-neutral-12", "has-checked:border-neutral-8 has-checked:bg-neutral-12"), "a checked chip leaves the border for keyboard focus"],
  ["alternative points to a contract ID instead of its grouped page", "tooling/checks/contracts.mjs", s =>
    s.replace("use: slug || alt.use", "use: alt.use"), "alternative IDs keep their identity when Docs groups or omits a page"],
  ["renderTree reading a bound path without JSON pointer escapes", "packages/components/lib/render.mjs", (s) => s.replace("const at = (path) => getAt(data, path);", 'const at = (path) => path.split("/").slice(1).reduce((o, k) => (o == null ? undefined : o[k]), data);'), "renderTree reads a bound data path unlike the runtime"],
  ["types missing a contract's props", "packages/components/dist/types.d.ts", (s) => s.replace("export interface ButtonProps {", "export interface ButtonProp {"), "has no ButtonProps"],
  ["inline icon missing for a drawn glyph", "packages/components/icons/phosphor.json", (s) => s.replace(/\n    "check-bold": [^\n]*/, ""), "lacks check-bold"],
  ["variant on a derived value its function doesn't make", "packages/components/components/trace.json", (s) => s.replace(/("roll\.state": \{[^}]*?)"failed"/, '$1"faild"'), "which roll.state can't be"],
  ["docs example the recipe can't make", "apps/docs/build/component_docs.mjs", (s) => s.replace('h-8 px-cap rounded-sm state border border-transparent bg-neutral-12 fg-neutral-1 text-base font-medium cursor-pointer"><span>Save changes', 'h-8 px-cap rounded-sm state border border-transparent bg-neutral-12 fg-neutral-1 text-base font-medium cursor-pointer underline"><span>Save changes'), "which the recipe doesn't make"],
  ["card stacking its parts with a gap", "packages/components/components/card.json", (s) => s.replace('"p-6 rounded-md border space-y-4"', '"flex flex-col gap-4 p-6 rounded-md border"'), "card: gap gap-4"],
  ["contract variant without a class set", "packages/components/components/button.json", (s) => s.replace('"soft": "border-transparent bg-accent-1-3 fg-accent-1-11 hover:fg-neutral-12",', ""), "has no class set for tone=soft"],
  ["pseudo part drawn by a class the contract doesn't render", "packages/components/components/carousel.json", (s) => s.replace('"utility": "scroll-markers"', '"utility": "scroll-dots"'), "which no part of the contract renders"],
  ["contract off the shared schema", "packages/components/components/button.json", (s) => s.replace('"type": "string",\n      "required": true', '"type": "text",\n      "required": true'), "must be one of string"],
  ["don't its rule doesn't flag", "packages/components/components/button.json", (s) => s.replace('"label": "Publish",\n          "tone": "primary"', '"label": "Publish",\n          "tone": "secondary"'), "doesn't flag it"],
  ["alternative that isn't a component", "packages/components/components/link.json", (s) => s.replace('"use": "breadcrumbs"', '"use": "breadcrumb-trail"'), "isn't a component or pattern"],
  ["contract since that disagrees with its docs entry", "packages/components/components/card.json", (s) => s.replace('"since": "0.6.0"', '"since": "0.5.0"'), "but its docs entry says"],
  ["docs example whose help line nothing names", "apps/docs/build/component_docs.mjs", (s) => s.replace(' aria-describedby="doc-photo-help"', ""), "under doc-photo isn't linked"],
  ["field that names its help only where it isn't drawn", "packages/components/components/text-field.json", (s) => s.replace("{?help&!error:{id}-help:}", "{?help&error:{id}-help:}"), "isn't linked to its field"],
  ["field whose help line nothing names", "packages/components/components/text-field.json", (s) => s.replace("{?help&!error:{id}-help:}", ""), "isn't linked to its field"],
  ["help line without its id", "packages/components/components/textarea.json", (s) => s.replace('"id": "{id}-help"', '"id": "{id}-hint"'), "isn't linked to its field"],
  ["link to an id nothing drawn has", "packages/components/components/dialog.json", (s) => s.replace('"id": "{id}-title"', '"id": "{id}-heading"'), "an id nothing drawn has"],
  ["palette that doesn't name its active result", "packages/components/components/command-palette.json", (s) => s.replace("{?active.index:{id}-option-{active.index}:}", ""), "doesn't name its chosen option"],
  ["two results with one id", "packages/components/components/command-palette.json", (s) => s.replace("{?item.kind!=heading:{id}-option-{index}:}", "{?item.kind!=heading:{id}-option:}"), "is used twice"],
  ["tag read from free text", "packages/components/components/card.json", (s) => s.replace('"h{level}"', '"h{kicker}"'), "element reads kicker, which isn't an enum prop"],
  ["link address typed as a plain string", "packages/components/components/link.json", (s) => s.replace('"href": {\n      "type": "url"', '"href": {\n      "type": "string"'), "make href a url"],
  ["group icon pulls its label into the cell", "packages/components/components/button-group.json", (s) => s.replace("{?item.iconOnly:-m-px:-ms-px}", "-m-px"), "incorrect group icon margins"],
  ["toolbar drops its controls dependency", "packages/catalogs/dist/components.index.json", s => {
    const index = JSON.parse(s);
    delete index.items.find(x => x.kind === "component" && x.id === "toolbar").load;
    return JSON.stringify(index);
  }, "toolbar has the wrong A2UI dependency"],
  ["checkbox missing its shared docs link", "packages/catalogs/dist/components.index.json", (s) => {
    const index = JSON.parse(s);
    delete index.items.find((x) => x.kind === "component" && x.id === "checkbox").docs;
    return JSON.stringify(index);
  }, "components.index.json: checkbox does not match its docs entry"],
  ["date alternative suggests the calendar widget", "packages/catalogs/dist/chooser.json", (s) => {
    const chooser = JSON.parse(s);
    const job = chooser.pages.form.jobs.find(j => j.use === "date-range");
    job.instead.find(a => a.use === "calendar").kind = "widget";
    return JSON.stringify(chooser);
  }, "chooser alternatives retain their source and identify one target"],
  ["reader link becomes an A2UI recommendation", "packages/catalogs/dist/a2ui.catalog.json", (s) => {
    const catalog = JSON.parse(s);
    catalog.components.TextArea.description += " For formatted content, use rich-text.";
    return JSON.stringify(catalog);
  }, "Studio recommends runnable components and keeps reading links out of the prompt"],
  ["checkbox protocol name loses internal capital", "packages/catalogs/dist/components.index.json", (s) => {
    const index = JSON.parse(s);
    index.items.find(x => x.kind === "component" && x.id === "checkbox").a2ui = "Checkbox";
    return JSON.stringify(index);
  }, "protocol names come from contracts and remain distinct from page slugs"],
  ["checkbox moved to the wrong chooser page", "packages/catalogs/dist/chooser.json", (s) => {
    const chooser = JSON.parse(s);
    const jobs = chooser.pages.form.jobs;
    const i = jobs.findIndex((j) => j.kind === "component" && j.use === "checkbox");
    chooser.pages.layout.jobs.push(...jobs.splice(i, 1));
    return JSON.stringify(chooser);
  }, "chooser.json: checkbox does not match its docs entry"],
  ["checkbox missing its chooser guidance", "packages/catalogs/dist/chooser.json", (s) => {
    const chooser = JSON.parse(s);
    chooser.pages.form.jobs.find((j) => j.kind === "component" && j.use === "checkbox").when = null;
    return JSON.stringify(chooser);
  }, "chooser.json: checkbox does not match its docs entry"],
  ["broken label after the first picker case", "apps/docs/build/component_docs.mjs", s => s.replace("entry.html ??=", `if (entry.slug === "text-field") spec.cases[1].markup = spec.cases[1].markup.replace('for="doc-project-name"', 'for="unknown-field"');\n  entry.html ??=`), "for names unknown-field, an id nothing drawn has"],
  ["extra class after the first picker case", "apps/docs/build/component_docs.mjs", s => s.replace("entry.html ??=", `if (entry.slug === "badge") spec.cases[1].markup = spec.cases[1].markup.replace("inline-flex", "inline-flex opacity-50");\n  entry.html ??=`), "adds opacity-50, which the recipe doesn't make"],
  ["Image with an implicit decorative default", "packages/components/components/image.json", s => {
    const image = JSON.parse(s);
    image.props.alt.default = "";
    return JSON.stringify(image);
  }, "Image requires alt in the source contract and generated types"],
  ["Image that accepts a missing alt", "packages/catalogs/dist/nowind.catalog.runtime.json", s => {
    const catalog = JSON.parse(s);
    const image = catalog.components.Image;
    image.required = image.required.filter(k => k !== "alt");
    return JSON.stringify(catalog);
  }, "Image validation rejects missing alt"],
  ["optional alt in the Image props", "packages/components/dist/types.d.ts", s => s.replace("alt: string;", "alt?: string;"), "Image requires alt in the source contract and generated types"],
  ["optional alt in the Image node", "packages/components/dist/types.d.ts", s => s.replace("alt: DynamicString;", "alt?: DynamicString;"), "Image requires alt in the source contract and generated types"],
];

export { CHECKERS };
export const SUITE = { name: "components", file: join(repo, "packages/components/test/check.mjs"), check, BREAKS, CHECKERS };

if (isMain(import.meta.url)) await main(SUITE);
