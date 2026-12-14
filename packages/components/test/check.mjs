#!/usr/bin/env node
// The component contracts: schema, props and variants, every combination and example rendered lint-clean, the don'ts and the docs examples (tooling/checks/contracts.mjs). Usage:
//   node packages/components/test/check.mjs                     check this repository
//   node packages/components/test/check.mjs --self-test [--force] [--since <ref>]   break a copy each way BREAKS lists and confirm each is caught
//   node packages/components/test/check.mjs --list-breaks       one line per break: suite, index, name, expected error, targets
// tooling/checks/check.mjs runs every suite; tooling/checks/breaks.mjs is the harness they share.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { repo, CHECKERS, isMain, main } from "../../../tooling/checks/breaks.mjs";
import { checkContracts } from "../../../tooling/checks/contracts.mjs";

export function check(root) {
  const errors = [];
  // 9. Component contracts (packages/components/components/*.json) pass their schema and themselves, render lint-clean in every
  // combination, and match the docs examples (tooling/checks/contracts.mjs).
  if (existsSync(join(root, "packages", "components", "components"))) { try { errors.push(...checkContracts(root, { parts: ["contracts"] })); } catch (e) { errors.push(`tooling/checks/contracts.mjs: fails (${String(e.message).split("\n")[0]}). Fix: the contracts or the docs it reads.`); } }
  return errors;
}

// Each break: a name, the file it changes, the change, and a phrase the error it should cause contains.
export const BREAKS = [
  ["variant on a derived value its function doesn't make", "packages/components/components/trace.json", (s) => s.replace(/("roll\.state": \{[^}]*?)"failed"/, '$1"faild"'), "which roll.state can't be"],
  ["docs example the recipe can't make", "apps/docs/build/component_docs.mjs", (s) => s.replace('h-8 px-4 rounded-sm state border border-transparent bg-accent-1-9 fg-accent-1-contrast text-base font-medium cursor-pointer"><span>Save changes', 'h-8 px-4 rounded-sm state border border-transparent bg-accent-1-9 fg-accent-1-contrast text-base font-medium cursor-pointer underline"><span>Save changes'), "which the recipe doesn't make"],
  ["card stacking its parts with a gap", "packages/components/components/card.json", (s) => s.replace('"p-6 rounded-md border space-y-4"', '"flex flex-col gap-4 p-6 rounded-md border"'), "card: gap gap-4"],
  ["contract variant without a class set", "packages/components/components/button.json", (s) => s.replace('"soft": "border-transparent bg-accent-1-3 fg-accent-1-11 hover:fg-accent-1-12",', ""), "has no class set for tone=soft"],
  ["pseudo part drawn by a class the contract doesn't render", "packages/components/components/carousel.json", (s) => s.replace('"utility": "scroll-markers"', '"utility": "scroll-dots"'), "which no part of the contract renders"],
  ["contract off the shared schema", "packages/components/components/button.json", (s) => s.replace('"type": "string",\n      "required": true', '"type": "text",\n      "required": true'), "must be one of string"],
  ["don't its rule doesn't flag", "packages/components/components/button.json", (s) => s.replace('"label": "Publish",\n          "tone": "primary"', '"label": "Publish",\n          "tone": "secondary"'), "doesn't flag it"],
  ["alternative that isn't a component", "packages/components/components/link.json", (s) => s.replace('"use": "breadcrumbs"', '"use": "breadcrumb-trail"'), "isn't a component or pattern"],
  ["contract since that disagrees with its docs entry", "packages/components/components/card.json", (s) => s.replace('"since": "0.6.0"', '"since": "0.5.0"'), "but its docs entry says"],
  ["link address typed as a plain string", "packages/components/components/link.json", (s) => s.replace('"href": {\n      "type": "url"', '"href": {\n      "type": "string"'), "make href a url"],
];

export { CHECKERS };
export const SUITE = { name: "components", file: join(repo, "packages/components/test/check.mjs"), check, BREAKS, CHECKERS };

if (isMain(import.meta.url)) await main(SUITE);
