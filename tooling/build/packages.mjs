#!/usr/bin/env node
// The one place the npm packages are named: each folder under packages/ and its package name, in publish order,
// dependencies first. check.mjs, pack-smoke.mjs, release.mjs, the publish workflow and the generators read them here.
// Run as a script it prints one "<dir> <name>" line per package.
//   node tooling/build/packages.mjs
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const SCOPE = "@nowind-ui";
export const PACKAGES = [...["core", "components", "patterns", "catalogs", "tools", "a2ui"].map((dir) => ({ dir, name: `${SCOPE}/${dir}` })), { dir: "nowind-ui", name: "nowind-ui" }];

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  for (const p of PACKAGES) console.log(`${p.dir} ${p.name}`);
}
