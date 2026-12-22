// Records every module a process loads, and every node process it starts: preloaded through NODE_OPTIONS (scriptsLoaded in
// tooling/checks/breaks.mjs), it appends each file URL to the file NOWIND_LOADS names. The self-test's --affected reads it
// to tell which of CHECKERS a suite's check is made of, so no list of them is kept by hand.
import * as hooks from "node:module";
import { appendFileSync } from "node:fs";

const to = process.env.NOWIND_LOADS;
if (to) hooks.registerHooks?.({ load(url, context, next) { if (url.startsWith("file:")) appendFileSync(to, `${url}\n`); return next(url, context); } });
