#!/usr/bin/env node
// Stages what GitHub Pages serves (.github/workflows/pages.yml): each mount of apps/mounts.mjs copied to its URL path
// under <out>, so apps/docs/ lands in <out>/site/ and every published URL keeps working. Usage:
//   node tooling/build/pages.mjs <out>   <out> must be absent or empty; run npm run build first
// The files a mount leaves UNSERVED (the docs builder, the dev server, the gateway) are not staged.
import { cpSync, existsSync, mkdirSync, readdirSync, realpathSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { MOUNTS, UNSERVED } from "../../apps/mounts.mjs";

import { stageDiscovery } from "./discovery.mjs";
import { stageNightShift } from "./night-shift.mjs";
import { stageGuides } from "./guides.mjs";
import { stageHome } from "./site-home.mjs";

const repo = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const SKIP_DIRS = new Set(["node_modules", "__pycache__"]);

export function stage(out, root = repo, render) {
  let n = 0;
  const copy = (disk, url) => {
    if (disk === "packages/tools/fixtures") return;
    const from = join(root, disk);
    if (statSync(from).isDirectory()) {
      for (const name of readdirSync(from)) {
        if (SKIP_DIRS.has(name)) continue;
        copy(`${disk}/${name}`.replace(/\/\//g, "/"), `${url}/${name}`.replace(/\/\//g, "/"));
      }
      return;
    }
    if (UNSERVED.some((u) => (u.endsWith("/") ? disk.startsWith(u) : disk === u))) return;
    mkdirSync(dirname(join(out, url)), { recursive: true });
    cpSync(from, join(out, url));
    n++;
  };
  for (const [url, disk] of MOUNTS) copy(disk.replace(/\/$/, ""), url.replace(/\/$/, ""));
  n += stageHome(out, root, render);
  n += stageNightShift(out, root);
  n += stageGuides(out, root);
  return n + stageDiscovery(out, root);
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const arg = process.argv[2];
  if (!arg) { console.log("usage: node tooling/build/pages.mjs <out>"); process.exit(2); }
  const out = resolve(arg);
  if (existsSync(out) && readdirSync(out).length) { console.log(`pages: ${arg} isn't empty. Fix: stage into a new folder.`); process.exit(1); }
  const n = stage(out);
  const missing = ["index.html", "site/index.html"].filter((f) => !existsSync(join(out, f)));
  if (missing.length) { console.log(`pages: ${missing.join(" and ")} missing from ${arg}. Fix: npm run build, then stage again.`); process.exit(1); }
  console.log(`pages: staged ${n} files`);
}
