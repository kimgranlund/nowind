#!/usr/bin/env node
// npx nowind: hands over to nowind-ui's own command, in this process, so its output and exit code are the same.
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

const cli = createRequire(import.meta.url).resolve("nowind-ui/dist/js/nowind.cli.mjs");
process.argv[1] = cli; // It runs only as the command, not when it is imported.
await import(pathToFileURL(cli).href);
