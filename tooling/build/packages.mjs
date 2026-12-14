#!/usr/bin/env node
// The one place the npm packages are named: each folder under packages/ and its package name, in publish order,
// dependencies first. check.mjs, pack-smoke.mjs, release.mjs, the publish workflow and the generators read them here.
// setVersion(root, version) sets every package's version, and every range on another of them, to one version.
// Run as a script it prints one "<dir> <name>" line per package.
//   node tooling/build/packages.mjs
import { readFileSync, realpathSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const SCOPE = "@nowind-ui";
export const PACKAGES = [...["core", "components", "patterns", "catalogs", "tools", "a2ui"].map((dir) => ({ dir, name: `${SCOPE}/${dir}` })), { dir: "nowind-ui", name: "nowind-ui" }];

// Every package shares one version: release.mjs sets it in <root>/packages/<dir>/package.json, with the exact ranges
// one package holds on another (dependencies and peerDependencies), as 2-space JSON with a trailing newline.
export function setVersion(root, version) {
  const ours = new Set(PACKAGES.map((p) => p.name));
  for (const { dir } of PACKAGES) {
    const file = join(root, "packages", dir, "package.json");
    const pkg = JSON.parse(readFileSync(file, "utf8"));
    pkg.version = version;
    for (const k of ["dependencies", "peerDependencies"]) for (const dep of Object.keys(pkg[k] || {})) if (ours.has(dep)) pkg[k][dep] = version;
    writeFileSync(file, JSON.stringify(pkg, null, 2) + "\n");
  }
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  for (const p of PACKAGES) console.log(`${p.dir} ${p.name}`);
}
