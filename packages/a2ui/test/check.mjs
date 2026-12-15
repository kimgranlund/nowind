#!/usr/bin/env node
// The A2UI runtime's checks: a sortable table sorts its cells by value, and the WebMCP bridge's tools do what they say. Usage:
//   node packages/a2ui/test/check.mjs                     check this repository
//   node packages/a2ui/test/check.mjs --self-test [--force] [--since <ref>]   break a copy each way BREAKS lists and confirm each is caught
//   node packages/a2ui/test/check.mjs --list-breaks       one line per break: suite, index, name, expected error, targets
// tooling/checks/check.mjs runs every suite; tooling/checks/breaks.mjs is the harness they share.
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { repo, CHECKERS, isMain, main } from "../../../tooling/checks/breaks.mjs";

export function check(root) {
  const errors = [];
  {
    // A sortable table sorts its cells by what they say: durations by length, figures by size, so a queue sorted by
    // waiting time puts 2 h 40 min above 48 min.
    const probe = `import { compareCells } from ${JSON.stringify(join(root, "packages", "a2ui", "src", "a2ui.js"))};
console.log(JSON.stringify([["48 min", "2 h 40 min", "31 min", "1 h 05 min"], ["\u20ac1.2M", "\u20ac950k", "9", "1,284"], ["99.98%", "100%", "\u22123.5%"]].map((l) => l.sort(compareCells))));`;
    const want = JSON.stringify([["31 min", "48 min", "1 h 05 min", "2 h 40 min"], ["9", "1,284", "\u20ac950k", "\u20ac1.2M"], ["\u22123.5%", "99.98%", "100%"]]);
    try {
      const got = execFileSync("node", ["--input-type=module", "-e", probe], { encoding: "utf8" }).trim();
      if (got !== want) errors.push(`packages/a2ui/src/a2ui.js: a sortable table sorts its cells out of order (${got}, not ${want}). Fix: compareCells, so durations and figures sort by their value.`);
    } catch (e) { errors.push(`packages/a2ui/src/a2ui.js: compareCells couldn't run (${e.message.split("\n")[0]}).`); }
  }
  {
    // The WebMCP bridge (packages/a2ui/src/bridge.js): with a stand-in model context and a stand-in surface on the real
    // catalog, it registers four tools, applies a message the catalog accepts, refuses one it rejects, checks without
    // applying on dryRun, presses an action, logs it for subscribe, unregisters on dispose and does nothing with no context.
    const probe = `import { bridge } from ${JSON.stringify(join(root, "packages", "a2ui", "src", "bridge.js"))};
import { readFileSync } from "node:fs";
const catalog = JSON.parse(readFileSync(${JSON.stringify(join(root, "packages", "catalogs", "dist", "a2ui.catalog.json"))}, "utf8"));
const out = [];
const surface = { id: "s", catalog, nodes: new Map(), data: {}, onData() {}, onAction() {}, onError() {},
  resolve(v) { return v && typeof v === "object" && "path" in v ? v.path.split("/").filter(Boolean).reduce((o, k) => o?.[k], this.data) : v; },
  apply(m) { if (m.updateComponents) for (const n of m.updateComponents.components) this.nodes.set(n.id, n); if (m.updateDataModel) { this.data[m.updateDataModel.path.slice(1)] = m.updateDataModel.value; this.onData(this.data); } } };
const registered = new Map();
const context = { registerTool(t) { registered.set(t.name, t); }, unregisterTool(n) { registered.delete(n); } };
const b = bridge(surface, { context });
out.push([...registered.keys()].join(","));
const act = (input) => registered.get("nowind_act").execute(input).then((r) => r.structuredContent);
const good = { updateComponents: { surfaceId: "s", components: [{ id: "send", component: "Button", label: "Send", action: { name: "send", context: { to: { path: "/to" } } } }] } };
const bad = { updateComponents: { surfaceId: "s", components: [{ id: "x", component: "Button", label: 3 }] } };
out.push((await act({ messages: [good], dryRun: true })).applied, surface.nodes.size);
out.push((await act({ messages: [good] })).applied, surface.nodes.size);
const refused = await act({ messages: [bad] });
out.push(refused.applied, refused.results[0].errors.length > 0, surface.nodes.has("x"));
await act({ messages: [{ updateDataModel: { surfaceId: "s", path: "/to", value: "Ada" } }], press: "send" });
const ev = (await registered.get("nowind_subscribe").execute({ since: 0 })).structuredContent.events;
out.push(ev.map((e) => e.kind).join(","), ev.find((e) => e.kind === "action")?.action.context.to);
out.push((await registered.get("nowind_query").execute({ component: "Button" })).structuredContent.components.length);
b.dispose();
out.push(registered.size, bridge(surface, { context: null }).tools.length);
console.log(JSON.stringify(out));`;
    const want = JSON.stringify(["nowind_snapshot,nowind_query,nowind_act,nowind_subscribe", false, 0, true, 1, false, true, false, "data,action", "Ada", 1, 0, 0]);
    try {
      const got = execFileSync("node", ["--input-type=module", "-e", probe], { encoding: "utf8" }).trim();
      if (got !== want) errors.push(`packages/a2ui/src/bridge.js: the WebMCP bridge doesn't do what its tools promise (${got}, not ${want}). Fix: bridge(), so act checks each message against the catalog before applying it, dryRun applies nothing, a press and a data edit are logged for subscribe, and dispose unregisters every tool.`);
    } catch (e) { errors.push(`packages/a2ui/src/bridge.js: the WebMCP bridge couldn't run (${e.message.split("\n")[0]}).`); }
  }
  return errors;
}

// Each break: a name, the file it changes, the change, and a phrase the error it should cause contains.
export const BREAKS = [
  ["table cells sorted as plain text", "packages/components/lib/chart-geometry.mjs", (s) => s.replace("if (x !== null && y !== null) return x - y;", ""), "sorts its cells out of order"],
  ["WebMCP act applies a message the catalog rejects", "packages/a2ui/src/bridge.js", (s) => s.replace("if (!dryRun && ok) for", "if (!dryRun) for"), "the WebMCP bridge doesn't do what its tools promise"],
  ["WebMCP dryRun applies its messages", "packages/a2ui/src/bridge.js", (s) => s.replace("if (!dryRun && ok) for", "if (ok) for"), "the WebMCP bridge doesn't do what its tools promise"],
];

export { CHECKERS };
export const SUITE = { name: "a2ui", file: join(repo, "packages/a2ui/test/check.mjs"), check, BREAKS, CHECKERS };

if (isMain(import.meta.url)) await main(SUITE);
