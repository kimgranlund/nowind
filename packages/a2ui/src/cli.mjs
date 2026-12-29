#!/usr/bin/env node
// nowind-surface: edit an A2UI surface file with the kernel's one-line commands (kernel.js), checked against the catalog.
//   nowind-surface <surface.json> [command …] [-f script.txt | -f -] [--plan] [--as person|agent] [--propose-above <n>] [--write] [--json] [--lint] [--mcp]
// The file is a surface ({surfaceId, components, data}) or a list of A2UI messages. Each command is one line (quote it
// in the shell); a script holds one per line, # starts a comment. Every line applies as one transaction, or none does.
//   --plan             print what would change and keep nothing
//   --as agent         an agent's edit: over --propose-above components (12) it is a proposal, the file unchanged
//   --write            save the surface back to the file, in the form it came in
//   --lint             refuse a change that adds a composition problem (the studio's rules: composition in kernel.js)
//   --mcp              serve the file as an MCP server on stdio (mcp.mjs): surface_run, surface_plan, surface_undo,
//                      surface_redo, surface_script and surface_snapshot over one Session, edits an agent's unless
//                      --as person; with --write each change that applies is saved
//   --json             print the result as JSON: status, reason, unchanged when nothing changed, errors, steps, the undo steps, the diff and the surface
// Exit codes: 0 applied or planned, 1 refused, 2 bad usage or a missing file, 3 proposed.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { run, print, fromMessages, toMessages, DEFAULTS, KernelError, Session } from "./kernel.js";
import { serve } from "./mcp.mjs";

const usage = (msg) => { if (msg) console.error(`nowind-surface: ${msg}`); console.error("usage: nowind-surface <surface.json> [command …] [-f script.txt | -f -] [--plan] [--as person|agent] [--propose-above <n>] [--write] [--json] [--lint] [--mcp]"); process.exit(2); };
const argv = process.argv.slice(2);
if (!argv.length || argv[0] === "--help" || argv[0] === "-h") usage();
const file = argv.shift();
if (!existsSync(file)) usage(`${file}: no such file`);
const opts = { plan: false, caller: null, write: false, json: false, lint: false, mcp: false, settings: { ...DEFAULTS } };
const lines = [];
const fromScript = (text) => lines.push(...text.split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#")));
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === "--plan") opts.plan = true;
  else if (a === "--write") opts.write = true;
  else if (a === "--json") opts.json = true;
  else if (a === "--lint") opts.lint = true;
  else if (a === "--mcp") opts.mcp = true;
  else if (a === "--as") { opts.caller = argv[++i]; if (!["person", "agent"].includes(opts.caller)) usage(`--as takes person or agent, not ${opts.caller}`); }
  else if (a === "--propose-above") { opts.settings.proposeAbove = Number(argv[++i]); if (!Number.isInteger(opts.settings.proposeAbove)) usage("--propose-above takes a whole number"); }
  else if (a === "-f") { const f = argv[++i]; if (f === "-") fromScript(readFileSync(0, "utf8")); else if (f && existsSync(f)) fromScript(readFileSync(f, "utf8")); else usage(`-f ${f ?? ""}: no such file`); }
  else if (a.startsWith("--")) usage(`unknown flag ${a}`);
  else lines.push(a);
}
if (opts.mcp && (lines.length || opts.plan || opts.json)) usage("--mcp takes no commands, --plan or --json: the client sends them");
if (!opts.mcp && !lines.length) usage("give at least one command, or -f a script");

let source;
try { source = JSON.parse(readFileSync(file, "utf8")); } catch (e) { usage(`${file}: not JSON (${e.message})`); }
const messages = Array.isArray(source);
// A messages file holds one surface: the kernel edits one, and writing back would fold a second into it.
if (messages) {
  const ids = new Set(source.flatMap((m) => Object.values(m || {}).map((v) => v?.surfaceId)).filter((id) => id !== undefined));
  if (ids.size > 1) usage(`${file}: holds ${ids.size} surfaces (${[...ids].join(", ")}); give a file with one`);
  if (source.some((m) => m?.deleteSurface)) usage(`${file}: holds a deleteSurface message, which a surface file can't keep; take it out`);
}
let doc;
try { doc = messages ? fromMessages(source) : source; } catch (e) { if (!(e instanceof KernelError)) throw e; usage(`${file}: ${e.message}`); }
const catalog = JSON.parse(readFileSync(new URL("../../catalogs/dist/a2ui.catalog.json", import.meta.url), "utf8"));
const save = (d) => writeFileSync(file, JSON.stringify(messages ? toMessages(d) : { ...source, ...d }, null, 2) + "\n");  // a surface file keeps its other keys
if (opts.mcp) {
  await serve(new Session(doc, { catalog, settings: opts.settings, lint: opts.lint }), { caller: opts.caller ?? "agent", save: opts.write ? save : undefined });
} else run1();
// One run of the command line's commands. The exit code is set, not forced, so a pipe gets every line first.
function run1() {
  const r = run(doc, lines, { catalog, caller: opts.caller ?? "person", plan: opts.plan, settings: opts.settings, lint: opts.lint });

  if (opts.json) console.log(JSON.stringify({ status: r.status, reason: r.reason, would: r.would, unchanged: r.unchanged, errors: r.errors, steps: r.steps.map(print), undo: r.inverse.map(print), diff: r.diff, surface: r.doc }, null, 2));
  else {
    console.log(`${r.status}${r.would ? ` (would ${r.would})` : ""}${r.reason ? `: ${r.reason}` : ""}`);
    if (r.unchanged) console.log("  no change: the surface is already like this");
    for (const e of r.errors) console.log(`  error: ${e}`);
    const d = r.diff;
    for (const k of d.added) console.log(`  + #${k}`);
    for (const k of d.removed) console.log(`  - #${k}`);
    for (const c of d.changed) for (const [p, [b, a]] of Object.entries(c.props)) console.log(`  ~ #${c.id}.${p}: ${JSON.stringify(b)} → ${JSON.stringify(a)}`);
    for (const m of d.moved) console.log(`  > #${m.id}: ${m.from ? `#${m.from.parent}[${m.from.at}]` : "out"} → ${m.to ? `#${m.to.parent}[${m.to.at}]` : "out"}`);
    for (const x of d.data) console.log(`  = ${x.path}: ${JSON.stringify(x.before)} → ${JSON.stringify(x.after)}`);
    if (r.status === "applied") for (const u of r.inverse.map(print)) console.log(`  undo: ${u}`);
  }
  if (opts.write && r.status === "applied" && !r.unchanged) save(r.doc);
  process.exitCode = { applied: 0, planned: 0, refused: 1, proposed: 3 }[r.status];
}
