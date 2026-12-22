#!/usr/bin/env node
// The nowind command: nowind lint and nowind purge run the lint and the purge beside this file as nowind-lint and
// nowind-purge do, in a process of their own, so their output and exit codes are the same by construction.
import { existsSync, realpathSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const here = dirname(fileURLToPath(import.meta.url));
const USAGE = `usage: nowind <command>

  nowind lint <files or folders…>            check the classes in HTML, JSX and TSX
  nowind lint --page <page.html …>           check whole pages: sizes, geometry, behaviour
  nowind purge <css> <files or folders…>     cut the stylesheet to the classes your files use

They take every option of nowind-lint and nowind-purge.
Exit codes: 0 fine; 1 findings; 2 bad usage or nothing to read.`;

function main([command, ...args]) {
  if (command === "lint" || command === "purge") {
    const tool = [`nowind.${command}.mjs`, `${command}.mjs`].map((f) => join(here, f)).find((f) => existsSync(f));
    const r = spawnSync(process.execPath, [tool, ...args], { stdio: "inherit" });
    return r.status ?? 1;
  }
  if (command === "--help" || command === "-h" || command === "help") { console.log(USAGE); return 0; }
  console.error(command ? `nowind: no command ${command}\n\n${USAGE}` : USAGE);
  return 2;
}

// Only as the command: an import of the file (nowind-ui/dist/js/nowind.cli.mjs) runs nothing.
const real = (p) => { try { return realpathSync(p); } catch { return p; } };
if (process.argv[1] && real(fileURLToPath(import.meta.url)) === real(process.argv[1])) process.exitCode = main(process.argv.slice(2));
