#!/usr/bin/env node
// The pattern, block and widget trees and their rendered fixtures (checkTrees in tooling/checks/contracts.mjs). Usage:
//   node packages/patterns/test/check.mjs                     check this repository
//   node packages/patterns/test/check.mjs --self-test [--force] [--since <ref>]   break a copy each way BREAKS lists and confirm each is caught
//   node packages/patterns/test/check.mjs --list-breaks       one line per break: suite, index, name, expected error, targets
// tooling/checks/check.mjs runs every suite; tooling/checks/breaks.mjs is the harness they share.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { repo, CHECKERS as SHARED, unitErrors, collect, isMain, main } from "../../../tooling/checks/breaks.mjs";
import { checkContracts, loadPatterns } from "../../../tooling/checks/contracts.mjs";

const TESTS = "packages/patterns/test/surfaces.test.mjs";
const CHECKERS = [...SHARED, TESTS, "apps/playground/playground-agent.mjs", "apps/playground/studio/context.json"];

export function check(root, { until } = {}) {
  const errors = collect(until);
  // 9. Component contracts (packages/components/components/*.json) pass their schema and themselves, render lint-clean in every
  // combination, and match the docs examples (tooling/checks/contracts.mjs).
  if (existsSync(join(root, "packages", "components", "components"))) { try { checkContracts(root, { parts: ["trees"], errors }); } catch (e) { errors.push(`tooling/checks/contracts.mjs: fails (${String(e.message).split("\n")[0]}). Fix: the contracts or the docs it reads.`); } }
  errors.push(...unitErrors(root, TESTS, until));
  return errors;
}

// Each break: a name, the file it changes, the change, and a phrase the error it should cause contains.
export const BREAKS = [
  ["Combobox URL guessed under dist", "packages/components/dist/index.json", s =>
    s.replace("/components/combobox.json", "/dist/components/combobox.json"),
  "direct contract and tree URLs resolve from the package root"],
  ["pattern URL guessed under dist", "packages/patterns/dist/index.json", s =>
    s.replace("/patterns/sign-in.json", "/dist/patterns/sign-in.json"),
  "direct contract and tree URLs resolve from the package root"],
  ["standalone Sign in code requires A2UI", "packages/catalogs/dist/components.index.json", s => {
    const index = JSON.parse(s);
    index.items.find(i => i.kind === "pattern" && i.id === "sign-in-code").load = ["a2ui"];
    return JSON.stringify(index);
  }, "composition dependencies match the controls import in the complete page"],
  ["password example drops its controls import", "apps/docs/docs/p-sign-in-password.md", s =>
    s.replace("import { controls }", "import { missing }"),
  "composition dependencies match the controls import in the complete page"],
  ["Sign in supplied as an editable tree", "packages/catalogs/dist/nowind.catalog.json", s => {
    const catalog = JSON.parse(s);
    catalog.patterns["sign-in"].components = loadPatterns(repo)["sign-in"].tree;
    return JSON.stringify(catalog);
  }, "each expanded surface validates with its own data, IDs and component dependencies"],
  ["Dashboard missing an embedded child", "packages/catalogs/dist/nowind.catalog.json", s => {
    const catalog = JSON.parse(s);
    const block = catalog.blocks.dashboard;
    const child = block.components.find(n => n.id === "header").children[0];
    block.components = block.components.filter(n => n.id !== child);
    return JSON.stringify(catalog);
  }, "each expanded surface validates with its own data, IDs and component dependencies"],
  ["widget size omits dependency", "packages/patterns/dist/index.json", s => {
    const index = JSON.parse(s);
    index.widgets[0].sizes.medium.dependencies.pop();
    return JSON.stringify(index);
  }, "each expanded surface validates with its own data, IDs and component dependencies"],
  ["Docs slugs described as components", "packages/catalogs/dist/components.index.json", s => {
    const index = JSON.parse(s);
    index.compositions.uses.kind = "component";
    return JSON.stringify(index);
  }, "editable sources and Docs links resolve separately from runtime dependencies"],
  ["pattern tree naming a missing child", "packages/patterns/patterns/sign-in.json", (s) => s.replace('"google",\n        "apple",', '"google",\n        "apples",'), "child apples isn't a component"],
  ["pattern tree using a component its docs entry doesn't name", "packages/patterns/patterns/details-panel.json", (s) => s.replace('"component": "badge"', '"component": "tag"').replace('"tone": "success"', '"face": "tinted"'), "which its docs entry doesn't name"],
  ["widget tree whose root is the wrong size", "packages/patterns/widgets/weather.json", (s) => s.replace('"size": "large",', '"size": "medium",'), "make root a widget with size large"],
  ["block tree embedding a pattern its docs entry doesn't name", "packages/patterns/blocks/dashboard.json", (s) => s.replace('"pattern": "page-header"', '"pattern": "faq"'), "which its docs entry doesn't name"],
  ["title spaced from its supporting line", "packages/patterns/patterns/settings-section.json", (s) => s.replace('"id": "head",\n      "component": "column",\n      "gap": "3xs",', '"id": "head",\n      "component": "column",\n      "gap": "md",'), "a title and its supporting line are one group"],
  ["section holding content straight", "packages/patterns/blocks/stats-band.json", (s) => s.replace('"component": "container"', '"component": "column"'), "a Section is a band and holds Containers"],
  ["gap between stacked sections", "packages/patterns/blocks/call-to-action.json", (s) => s.replace('"gap": "none"', '"gap": "md"'), "Sections stack with no gap"],
  ["page title at a section title's size", "packages/patterns/patterns/page-header.json", (s) => s.replace('"variant": "page"', '"variant": "title"'), "names the page, over"],
  ["stats one per row on a phone", "packages/patterns/blocks/dashboard.json", (s) => s.replace('"phone": "2",', ''), "Stats one per row fill a phone"],
  ["stat label too long for a phone's half row", "packages/patterns/blocks/dashboard.json", (s) => s.replace('"label": "Invoices"', '"label": "Invoices this quarter"'), "wraps on a phone, where two Stats share a row"],
  ["headline stats two to a phone's row", "packages/patterns/blocks/stats-band.json", (s) => s.replace('"phone": "1",', '"phone": "2",'), "which a phone's half row can't hold"],
  ["table primary column without stack", "packages/patterns/patterns/data-table.json", (s) => s.replace('"label": "Customer"\n        }', '"label": "Customer",\n          "primary": true\n        }'), "a primary column only takes effect with stack"],
  ["shell column region that always shows", "packages/patterns/blocks/app-shell.json", (s) => s.replace('"show": "wider",', '"show": "always",'), "squeezes the shell on a phone"],
  ["tree whose dialog names a title that has no id", "packages/components/components/dialog.json", (s) => s.replace('"id": "{id}-title"', '"id": "title"'), "an id nothing drawn has"],
  ["pattern's docs example whose help line nothing names", "apps/docs/build/pattern_docs.mjs", (s) => s.replace(' aria-describedby="pat-invite-help"', ""), "under pat-invite isn't linked"],
  ["block tree changing a node its pattern lacks", "packages/patterns/blocks/app-shell.json", (s) => s.replace('"edited": {', '"subtitle": {'), "has no node subtitle"],
];

export { CHECKERS };
export const SUITE = { name: "patterns", file: join(repo, "packages/patterns/test/check.mjs"), check, BREAKS, CHECKERS };

if (isMain(import.meta.url)) await main(SUITE);
