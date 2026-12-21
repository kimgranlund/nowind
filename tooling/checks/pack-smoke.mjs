#!/usr/bin/env node
// The package as people get it: packs it with npm, installs the tarball into an empty project and checks what that
// project sees. Every export resolves to a file that is there (a pattern export through each file the package ships
// under it), every JavaScript export imports (a browser-only module may stop at a missing document or window), every command runs, every file package.json lists is in the tarball,
// and the default stylesheet is the core. release.mjs runs it before it tags, and .github/workflows/publish.yml before
// it publishes. Offline: it also packs every package of tooling/build/packages.mjs the target's dependencies name,
// recursively, and installs the tarballs together, so the target's own ranges resolve to this tree's packages.
//   node tooling/checks/pack-smoke.mjs [package folder]   (default: every package of tooling/build/packages.mjs, in order)
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, realpathSync, rmSync, writeFileSync, existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { PACKAGES } from "../build/packages.mjs";

const repo = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
// No folder: smoke each package in its own process, one line each, and fail when any fails.
if (!process.argv[2]) {
  let failed = 0;
  for (const { dir } of PACKAGES) {
    const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), join(repo, "packages", dir)], { encoding: "utf8" });
    process.stdout.write(r.stdout); process.stderr.write(r.stderr);
    if (r.status !== 0) failed++;
  }
  process.exit(failed ? 1 : 0);
}
const root = resolve(process.argv[2]);
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const npm = process.platform === "win32" ? "npm.cmd" : "npm";
const errors = [];
const work = realpathSync(mkdtempSync(join(tmpdir(), "nowind-pack-")));
try {
  const packed = JSON.parse(execFileSync(npm, ["pack", "--json", "--pack-destination", work], { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }))[0];
  const shipped = new Set(packed.files.map((f) => f.path));
  // The dependency closure: each package the target depends on that this repository holds, packed beside it.
  const byName = new Map(PACKAGES.map((p) => [p.name, join(repo, "packages", p.dir)]));
  const closure = [], todo = Object.keys(pkg.dependencies || {});
  while (todo.length) {
    const name = todo.shift();
    if (!byName.has(name) || closure.includes(name)) continue;
    closure.push(name);
    todo.push(...Object.keys(JSON.parse(readFileSync(join(byName.get(name), "package.json"), "utf8")).dependencies || {}));
  }
  const tarballs = [join(work, packed.filename), ...closure.map((name) => join(work, JSON.parse(execFileSync(npm, ["pack", "--json", "--pack-destination", work], { cwd: byName.get(name), encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }))[0].filename))];
  for (const entry of pkg.files || []) {
    const hit = entry.endsWith("/") ? [...shipped].some((f) => f.startsWith(entry)) : entry.includes("*") ? [...shipped].some((f) => new RegExp(`^${entry.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, "[^/]*")}$`).test(f)) : shipped.has(entry);
    if (!hit) errors.push(`files: ${entry} matches nothing in the tarball. Fix: build it (tooling/build/CONTEXT.md, After a change) or drop it from files.`);
  }
  const app = join(work, "app");
  execFileSync("mkdir", ["-p", app]);
  writeFileSync(join(app, "package.json"), JSON.stringify({ name: "smoke", private: true, type: "module" }));
  execFileSync(npm, ["install", "--no-audit", "--no-fund", "--offline", "--ignore-scripts", "--omit=peer", ...tarballs], { cwd: app, stdio: ["ignore", "ignore", "pipe"] });
  const installed = join(app, "node_modules", pkg.name);
  const require = createRequire(join(app, "index.js"));
  const files = (dir) => readdirSync(dir).flatMap((n) => statSync(join(dir, n)).isDirectory() ? files(join(dir, n)) : [join(dir, n)]);
  const targets = (v) => typeof v === "string" ? [v] : Object.values(v).flatMap(targets);
  let checked = 0;
  for (const [key, value] of Object.entries(pkg.exports || {})) {
    const subpaths = [];
    if (key.includes("*")) {
      const [pre, post] = targets(value)[0].split("*");
      const base = join(installed, pre);
      const found = existsSync(base) ? files(base).map((f) => f.slice(base.length)).filter((f) => f.endsWith(post)) : [];
      if (!found.length) errors.push(`exports ${key}: no shipped file matches ${targets(value)[0]}.`);
      for (const f of found) subpaths.push(key.replace("*", f.slice(0, f.length - post.length)));
    } else subpaths.push(key);
    for (const sub of subpaths) {
      const spec = sub === "." ? pkg.name : `${pkg.name}/${sub.slice(2)}`;
      let file;
      try { file = require.resolve(spec); } catch {
        const pick = (v) => typeof v === "string" ? v : pick(v.import ?? v.default ?? v.require ?? Object.values(v).find((x) => typeof x === "string" && !/\.d\.m?ts$/.test(x)));
        const target = key.includes("*") ? pick(value).replace("*", sub.slice(key.indexOf("*"))) : pick(value);
        file = join(installed, target);
      }
      if (!realpathSync(dirname(file)).startsWith(installed) && !file.startsWith(installed)) { errors.push(`exports ${sub}: ${spec} resolves outside the installed package (${file}).`); continue; }
      if (!existsSync(file)) { errors.push(`exports ${sub}: resolves to ${file}, which the tarball doesn't hold.`); continue; }
      checked++;
      for (const t of targets(value)) if (/\.d\.m?ts$/.test(t) && !key.includes("*") && !existsSync(join(installed, t))) errors.push(`exports ${sub}: its types ${t} aren't in the tarball.`);
      if (/\.m?js$/.test(file) && !/\.d\.m?ts$/.test(file)) {
        try { execFileSync(process.execPath, ["--input-type=module", "-e", `await import(${JSON.stringify(spec)})`], { cwd: app, stdio: ["ignore", "ignore", "pipe"] }); }
        catch (e) { if (!/ReferenceError: (document|window|navigator|HTMLElement|customElements|matchMedia) is not defined/.test(String(e.stderr))) errors.push(`exports ${sub}: importing ${spec} fails (${String(e.stderr).trim().split("\n").find((l) => /Error/.test(l)) || "exit " + e.status}).`); }
      }
    }
  }
  for (const [name, path] of Object.entries(typeof pkg.bin === "string" ? { [pkg.name]: pkg.bin } : pkg.bin || {})) {
    const bin = join(app, "node_modules", ".bin", name);
    if (!existsSync(bin)) { errors.push(`bin ${name}: npm didn't link it (${path}).`); continue; }
    const r = (() => { try { return execFileSync(bin, [], { cwd: app, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }); } catch (e) { return String(e.stdout) + String(e.stderr); } })();
    if (!/usage/i.test(r)) errors.push(`bin ${name}: running it with no arguments printed no usage line.`);
  }
  if (pkg.style) { const s = join(installed, pkg.style); if (!existsSync(s) || !readFileSync(s, "utf8").startsWith("@layer")) errors.push(`style: ${pkg.style} isn't a Nowind stylesheet in the tarball.`); }
  console.log(`pack smoke: ${pkg.name}@${pkg.version}, ${packed.entryCount} files, ${(packed.size / 1024).toFixed(0)} KiB packed; ${checked} export paths resolved${closure.length ? `; installed with ${closure.join(", ")}` : ""}`);
} finally {
  rmSync(work, { recursive: true, force: true });
}
for (const e of errors) console.error(`pack smoke: ${e}`);
process.exit(errors.length ? 1 : 0);
