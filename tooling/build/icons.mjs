#!/usr/bin/env node
// The inline icons' source: every Phosphor icon the contracts and the pattern, block and widget trees can draw, as SVG,
// in packages/components/icons/phosphor.json (keyed as packages/components/lib/icons.mjs looks them up: the name, with
// -bold or -fill for those weights). It collects each icon a contract's classes name (ph ph-x, ph-bold ph-caret-down)
// and each icon a contract's example or a tree sets on an icon prop, and fetches each from @phosphor-icons/core on
// jsDelivr. Online, so the build doesn't run it: run it after a contract, pattern, block or widget names a new icon
// (packages/components/test/check.mjs fails one the file lacks). tooling/build/agents.mjs writes the per-icon modules
// from the file.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { usedIcons } from "../checks/contracts.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const VERSION = "2.1.1";
const keys = usedIcons(root);
const icons = {};
for (const key of keys) {
  const [, name, weight = "regular"] = /^(.*?)(?:-(bold|fill|light|thin|duotone))?$/.exec(key);
  const url = `https://cdn.jsdelivr.net/npm/@phosphor-icons/core@${VERSION}/assets/${weight}/${name}${weight === "regular" ? "" : `-${weight}`}.svg`;
  const r = await fetch(url);
  if (!r.ok) throw new Error(`icons: ${url} answered ${r.status}`);
  icons[key] = (await r.text()).trim().replace(/\s+/g, " ");
}
const out = {
  description: "Phosphor's SVG for every icon Nowind's contracts and trees can draw, keyed by name (with -bold or -fill for those weights), for packages/components/lib/icons.mjs. Written by tooling/build/icons.mjs (online); edit the contracts, then run it.",
  source: `@phosphor-icons/core@${VERSION}`,
  license: "MIT, Copyright (c) 2020 Phosphor Icons (https://github.com/phosphor-icons/core)",
  icons,
};
writeFileSync(join(root, "packages/components/icons/phosphor.json"), JSON.stringify(out, null, 2) + "\n");
console.log(`packages/components/icons/phosphor.json: ${keys.length} icons`);
