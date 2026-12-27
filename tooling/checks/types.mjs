#!/usr/bin/env node
// The type check: TypeScript reads the scripts the packages ship (tsconfig.json) and finds a name that doesn't exist, a
// wrong argument, or a value of the wrong type. Nothing is compiled. tooling/checks/repo.mjs runs it.
//   node tooling/checks/types.mjs
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, realpathSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { repo, isMain } from "./breaks.mjs";

// The compiler comes from this repository's node_modules, so a copy of the tree needs none of its own.
export function typeErrors(root) {
  const tsc = join(repo, "node_modules/typescript/bin/tsc");
  if (!existsSync(tsc)) return ["node_modules/typescript: missing, so the types aren't checked. Fix: npm ci."];
  const real = realpathSync(root);
  const r = spawnSync(process.execPath, [tsc, "-p", "tsconfig.json", "--listFiles", "--pretty", "false"], { cwd: real, encoding: "utf8", maxBuffer: 1 << 26 });
  const lines = (r.stdout ?? "").split("\n");
  const errors = lines.filter((l) => /error TS\d+:/.test(l)).map((l) => `types: ${l.trim()} Fix: the code, or its type (JSDoc, or the .d.ts beside it).`);
  if (r.status !== 0 && !errors.length) return [`types: TypeScript couldn't run (${(r.error?.message ?? r.stderr ?? "").trim().split("\n")[0] || `exit ${r.status}`}). Fix: npm ci, or tsconfig.json.`];
  // A script beside its own .d.mts is left out unless tsconfig.json lists it in files.
  const read = new Set(lines.map((l) => relative(real, l.trim()).split(sep).join("/")));
  const dirs = [...readdirSync(join(root, "packages")).map((d) => `packages/${d}/src`), "packages/components/lib"].filter((d) => existsSync(join(root, d)));
  for (const d of dirs) for (const f of readdirSync(join(root, d), { recursive: true }).map((f) => `${d}/${String(f).split(sep).join("/")}`)) {
    if (!/\.([mc]?[jt]s|[jt]sx)$/.test(f)) continue;
    if (!read.has(f)) errors.push(`${f}: the type check doesn't read it. Fix: list it in files in tsconfig.json.`);
    else if (/@ts-(nocheck|ignore|expect-error)/i.test(readFileSync(join(root, f), "utf8"))) errors.push(`${f}: turns the type check off. Fix: give the value its type.`);
  }
  return errors;
}

if (isMain(import.meta.url)) {
  const errors = typeErrors(repo);
  for (const e of errors) console.log(`ERROR ${e}`);
  console.log(`types: ${errors.length} error(s)`);
  process.exitCode = errors.length ? 1 : 0;
}
