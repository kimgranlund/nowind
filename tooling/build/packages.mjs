#!/usr/bin/env node
// The one place the npm packages are named: each folder under packages/ and its package name, in publish order,
// dependencies first. check.mjs, pack-smoke.mjs, release.mjs, the publish workflow and the generators read them here.
// setVersion(root, version) sets every package's version, and every range on another of them, to one version, in each
// package.json and in package-lock.json.
// Run as a script it prints one "<dir> <name>" line per package.
//   node tooling/build/packages.mjs
import { readFileSync, realpathSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const SCOPE = "@nowind-ui";
export const PACKAGES = [...["core", "components", "patterns", "catalogs", "tools", "a2ui"].map((dir) => ({ dir, name: `${SCOPE}/${dir}` })), { dir: "nowind-ui", name: "nowind-ui" }, { dir: "nowind", name: "nowind" }];

// The easy install copies core's dist. Both packages must export the same files.
// Read the targets here, then check the tarballs after the build.
export function packStyles(root) {
  const packages = ["nowind-ui", "core"].map(dir => JSON.parse(readFileSync(join(root, "packages", dir, "package.json"), "utf8")));
  return Object.fromEntries(["core", "roles", "recipes"].map(pack => {
    const key = "./" + pack + ".css";
    const file = packages[0].exports[key];
    if (!file?.startsWith("./dist/") || !file.endsWith(".min.css") || file !== packages[1].exports[key])
      throw new Error(`Check the ${key} exports in nowind-ui and @nowind-ui/core.`);
    return [pack, file.slice(2)];
  }));
}

// Every package shares one version: release.mjs sets it in <root>/packages/<dir>/package.json, with the exact ranges
// one package holds on another (dependencies and peerDependencies), as 2-space JSON with a trailing newline, and the
// same in each package's entry of <root>/package-lock.json, so npm ci installs from a lock that matches.
export function setVersion(root, version) {
  const ours = new Set(PACKAGES.map((p) => p.name));
  const set = (pkg) => {
    pkg.version = version;
    for (const k of ["dependencies", "peerDependencies"]) for (const dep of Object.keys(pkg[k] || {})) if (ours.has(dep)) pkg[k][dep] = version;
  };
  for (const { dir } of PACKAGES) {
    const file = join(root, "packages", dir, "package.json");
    const pkg = JSON.parse(readFileSync(file, "utf8"));
    set(pkg);
    writeFileSync(file, JSON.stringify(pkg, null, 2) + "\n");
  }
  const lockFile = join(root, "package-lock.json");
  const lock = JSON.parse(readFileSync(lockFile, "utf8"));
  for (const { dir } of PACKAGES) if (lock.packages?.[`packages/${dir}`]) set(lock.packages[`packages/${dir}`]);
  writeFileSync(lockFile, JSON.stringify(lock, null, 2) + "\n");
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  for (const p of PACKAGES) console.log(`${p.dir} ${p.name}`);
}
