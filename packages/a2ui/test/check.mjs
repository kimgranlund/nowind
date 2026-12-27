#!/usr/bin/env node
// The A2UI runtime's checks: a sortable table sorts its cells by value, the WebMCP bridge's tools do what they say, and the surface kernel and nowind-surface apply, refuse, plan, propose and undo as they say. Usage:
//   node packages/a2ui/test/check.mjs                     check this repository
//   node packages/a2ui/test/check.mjs --self-test [--force] [--since <ref>]   break a copy each way BREAKS lists and confirm each is caught
//   node packages/a2ui/test/check.mjs --list-breaks       one line per break: suite, index, name, expected error, targets
// tooling/checks/check.mjs runs every suite; tooling/checks/breaks.mjs is the harness they share.
import { join } from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { repo, CHECKERS, collect, isMain, main } from "../../../tooling/checks/breaks.mjs";

export function check(root, { until } = {}) {
  const errors = collect(until);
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
    // A data path never reaches an object's prototype: setAt writes nothing at /__proto__/x (or constructor, prototype),
    // getAt reads nothing there, and both still work on the data's own keys.
    const probe = `import { setAt, getAt, safePath } from ${JSON.stringify(join(root, "packages", "a2ui", "src", "a2ui.js"))};
const data = {};
for (const p of ["/__proto__/polluted", "/a/__proto__/polluted", "/constructor/prototype/polluted"]) setAt(data, p, 1);
setAt(data, "/contact/name", "Ada");
console.log(JSON.stringify([{}.polluted === undefined, JSON.stringify(data), getAt(data, "/contact/name"), getAt(data, "/__proto__") === undefined, safePath("/a/b"), safePath("/a/prototype")]));`;
    const want = JSON.stringify([true, '{"contact":{"name":"Ada"}}', "Ada", true, true, false]);
    try {
      const got = execFileSync("node", ["--input-type=module", "-e", probe], { encoding: "utf8" }).trim();
      if (got !== want) errors.push(`packages/a2ui/src/a2ui.js (with packages/components/lib/render.mjs): a data path reaches an object's prototype (${got}, not ${want}). Fix: safePath in render.mjs, so setAt writes nothing and getAt reads nothing at a path with the key __proto__, constructor or prototype.`);
    } catch (e) { errors.push(`packages/a2ui/src/a2ui.js: setAt couldn't run (${e.message.split("\n")[0]}).`); }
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
// A data update the Surface refuses (a root value that isn't an object, a prototype's key) is refused by act too, dryRun or not.
for (const m of [{ updateDataModel: { surfaceId: "s", path: "/", value: "x" } }, { updateDataModel: { surfaceId: "s", path: "/__proto__/x", value: 1 } }]) {
  const before = JSON.stringify(surface.data), plan = await act({ messages: [m], dryRun: true }), real = await act({ messages: [m] });
  out.push([plan.results[0].errors.length > 0, real.applied, real.results[0].errors.length > 0, JSON.stringify(surface.data) === before].join(""));
}
b.dispose();
out.push(registered.size, bridge(surface, { context: null }).tools.length);
console.log(JSON.stringify(out));`;
    const want = JSON.stringify(["nowind_snapshot,nowind_query,nowind_act,nowind_subscribe", false, 0, true, 1, false, true, false, "data,action", "Ada", 1, "truefalsetruetrue", "truefalsetruetrue", 0, 0]);
    try {
      const got = execFileSync("node", ["--input-type=module", "-e", probe], { encoding: "utf8" }).trim();
      if (got !== want) errors.push(`packages/a2ui/src/bridge.js: the WebMCP bridge doesn't do what its tools promise (${got}, not ${want}). Fix: bridge(), so act checks each message against the catalog and a data update against the Surface's path and root tests (dataUpdateErrors) before applying it, dryRun applies nothing, a press and a data edit are logged for subscribe, and dispose unregisters every tool.`);
    } catch (e) { errors.push(`packages/a2ui/src/bridge.js: the WebMCP bridge couldn't run (${e.message.split("\n")[0]}).`); }
  }
  {
    // The surface kernel (packages/a2ui/src/kernel.js): every command prints back to itself, a transaction with a step
    // the catalog rejects changes nothing, a plan keeps nothing, an agent's change over the limit is a proposal, undo
    // returns to the start, a data path can't reach an object's prototype, a quoted value may hold " -- ", and the CLI (packages/a2ui/src/cli.mjs) exits by status and leaves a refused file alone.
    const kernel = JSON.stringify(join(root, "packages", "a2ui", "src", "kernel.js"));
    const probe = `import * as K from ${kernel};
import { readFileSync } from "node:fs";
const catalog = JSON.parse(readFileSync(${JSON.stringify(join(root, "packages", "catalogs", "dist", "a2ui.catalog.json"))}, "utf8"));
const start = { surfaceId: "s", components: [{ id: "root", component: "Column", children: [] }], data: {} };
const lines = ['add Button #b in #root at 0 label="Send" -- a send button', 'set #b label=null', 'move #b out', 'move #b in #root at 0', 'remove #b', 'put {"id":"t","component":"Text","text":"a b"}', 'data /to="Ada"', 'data /to', 'set #b label="a -- b" -- a why after a value that holds one'];
const out = [lines.every((l) => K.print(K.parse(l)) === l)];
const s = new K.Session(start, { catalog, settings: { proposeAbove: 2 } });
out.push(s.run(['add Text #t in #root text="Hi"', 'add Button #b in #root label="Send"', 'data /to="Ada"']).status, s.doc.components[0].children.join());
const r = K.run(s.doc, ['set #t text="Bye"', 'set #b label=3'], { catalog });
out.push(r.status, r.doc.components.find((c) => c.id === "t").text);
out.push(s.run("move #t in #root at 0", { plan: true }).status, s.doc.components[0].children.join());
const p = s.run(['add Text #x in #root text="1"', 'add Text #y in #root text="2"', 'add Text #z in #root text="3"'], { caller: "agent" });
out.push(p.status, s.doc.components.length, p.proposal === undefined ? "none" : s.accept(p.proposal).status, s.doc.components.length);
while (s.undo());
out.push(JSON.stringify(s.doc) === JSON.stringify(start));
try { K.parse("set #b"); out.push("parsed"); } catch (e) { out.push(e instanceof K.KernelError); }
try { K.applyStep(start, { op: "data", args: { path: "/__proto__/polluted", value: 1 } }); out.push("set"); } catch (e) { out.push(e instanceof K.KernelError); }
out.push({}.polluted === undefined, K.parse('set #b label="a -- b" -- why').why);
console.log(JSON.stringify(out));`;
    const want = JSON.stringify([true, "applied", "t,b", "refused", "Hi", "planned", "t,b", "proposed", 3, "applied", 6, true, true, true, true, "why"]);
    try {
      const got = execFileSync("node", ["--input-type=module", "-e", probe], { encoding: "utf8" }).trim();
      if (got !== want) errors.push(`packages/a2ui/src/kernel.js: the surface kernel doesn't do what its commands promise (${got}, not ${want}). Fix: kernel.js, so print(parse(line)) is the line, a transaction with a refused step changes nothing, a plan keeps nothing, an agent's change over proposeAbove is a proposal, undo returns to the start, a data path through __proto__, constructor or prototype is refused, and the why starts at the first " -- " outside quotes.`);
    } catch (e) { errors.push(`packages/a2ui/src/kernel.js: the surface kernel couldn't run (${e.message.split("\n")[0]}).`); }
    const tmp = mkdtempSync(join(tmpdir(), "nowind-surface-"));
    try {
      const file = join(tmp, "surface.json");
      writeFileSync(file, JSON.stringify({ surfaceId: "s", components: [{ id: "root", component: "Column", children: [] }], data: {} }));
      const cli = (args) => spawnSync("node", [join(root, "packages", "a2ui", "src", "cli.mjs"), ...args], { encoding: "utf8" }).status;
      const codes = [cli([file, 'add Button #b in #root label=3', "--write"]), readFileSync(file, "utf8").includes('"b"'), cli([file, 'add Button #b in #root label="Send"', "--plan", "--write"]), readFileSync(file, "utf8").includes('"b"'), cli([file, 'add Button #b in #root label="Send"', "--as", "agent", "--propose-above", "0"]), cli([file, 'add Button #b in #root label="Send"', "--write"]), readFileSync(file, "utf8").includes('"b"'), cli([join(tmp, "none.json"), "remove #b"])];
      if (JSON.stringify(codes) !== JSON.stringify([1, false, 0, false, 3, 0, true, 2])) errors.push(`packages/a2ui/src/cli.mjs: nowind-surface's exit codes or writes are off (${JSON.stringify(codes)}, not [1,false,0,false,3,0,true,2]). Fix: exit 1 refused, 0 applied or planned, 3 proposed, 2 a missing file, and write only what applied, never a plan.`);
    } finally { rmSync(tmp, { recursive: true, force: true }); }
  }
  {
    // The kernel's data steps and proposals: undo of a data step returns the data to what it was, parents it made or
    // replaced included; a path's keys are JSON pointer segments, as the runtime reads them; a proposal that is refused
    // on accept stays, to accept again.
    const probe = `import * as K from ${JSON.stringify(join(root, "packages", "a2ui", "src", "kernel.js"))};
import * as R from ${JSON.stringify(join(root, "packages", "a2ui", "src", "a2ui.js"))};
const mk = (data) => new K.Session({ surfaceId: "s", components: [{ id: "root", component: "Column", children: [] }], data }, { settings: { proposeAbove: 0 } });
const out = [];
for (const [d, line] of [[{}, 'data /contact/name="Ada"'], [{ contact: "none" }, 'data /contact/name="Ada"'], [{ a: { b: 1 } }, "data /a/b"], [{}, "data /x/y"]]) { const s = mk(d); s.run(line); s.undo(); out.push(JSON.stringify(s.doc.data) === JSON.stringify(d)); }
const e = mk({}); e.run("data /a~1b=1"); out.push(Object.keys(e.doc.data).join());
// The round trip: a key with a slash, a tilde or nothing in it, escaped by escapeKey, printed and parsed back, sets
// what the runtime's getAt reads at that path, and undo takes it away.
const path = "/" + ["a/b", "", "c~d"].map(K.escapeKey).join("/"), line = "data " + path + "=1";
const r = mk({}); r.run(K.print(K.parse(line))); out.push(K.print(K.parse(line)) === line, R.getAt(r.doc.data, path)); r.undo(); out.push(JSON.stringify(r.doc.data));
const s = mk({}); s.run('add Column #list in #root');
const p = s.run('add Text #t in #list text="x"', { caller: "agent" });
s.run("remove #list");
out.push(p.status, s.accept(p.proposal).status, s.proposals[p.proposal] !== null);
s.undo();
out.push(s.accept(p.proposal).status, s.proposals[p.proposal]);
console.log(JSON.stringify(out));`;
    const want = JSON.stringify([true, true, true, true, "a/b", true, 1, "{}", "proposed", "refused", true, "applied", null]);
    try {
      const got = execFileSync("node", ["--input-type=module", "-e", probe], { encoding: "utf8" }).trim();
      if (got !== want) errors.push(`packages/a2ui/src/kernel.js: a data step's undo, a path's keys or a refused proposal is off (${got}, not ${want}). Fix: the data step's inverse restores the first key it made or replaced, keysOf reads ~1, ~0 and an empty segment as pathKeys in render.mjs does (escapeKey the inverse), and accept clears a proposal only once it applied.`);
    } catch (e) { errors.push(`packages/a2ui/src/kernel.js: the data and proposal probe couldn't run (${e.message.split("\n")[0]}).`); }
    // nowind-surface --write keeps a surface file's other keys, and refuses a messages file that holds two surfaces or a
    // bad path with exit 2, the file untouched.
    const tmp = mkdtempSync(join(tmpdir(), "nowind-surface-"));
    try {
      const cli = (args) => spawnSync("node", [join(root, "packages", "a2ui", "src", "cli.mjs"), ...args], { encoding: "utf8" }).status;
      const one = join(tmp, "one.json"), two = join(tmp, "two.json"), bad = join(tmp, "bad.json");
      const root0 = { id: "root", component: "Column", children: [] };
      writeFileSync(one, JSON.stringify({ title: "Mine", surfaceId: "s", components: [root0], data: {} }));
      const twoText = JSON.stringify([{ updateComponents: { surfaceId: "a", components: [root0] } }, { updateComponents: { surfaceId: "b", components: [root0] } }]);
      writeFileSync(two, twoText);
      writeFileSync(bad, JSON.stringify([{ updateComponents: { surfaceId: "a", components: [root0] } }, { updateDataModel: { surfaceId: "a", path: "/", value: 1 } }]));
      const got = [cli([one, 'add Text #t in #root text="Hi"', "--write"]), JSON.parse(readFileSync(one, "utf8")).title, cli([two, 'add Text #t in #root text="Hi"', "--write"]), readFileSync(two, "utf8") === twoText, cli([bad, 'add Text #t in #root text="Hi"'])];
      if (JSON.stringify(got) !== JSON.stringify([0, "Mine", 2, true, 2])) errors.push(`packages/a2ui/src/cli.mjs: nowind-surface loses what a file holds (${JSON.stringify(got)}, not [0,"Mine",2,true,2]). Fix: --write keeps a surface file's other keys, and a messages file with two surfaces, a deleteSurface or a path the kernel refuses exits 2 unchanged.`);
    } finally { rmSync(tmp, { recursive: true, force: true }); }
  }
  {
    // A bridge whose tools can't all register leaves nothing behind: the tools before the failing one unregister and the
    // surface keeps its own callbacks.
    const probe = `import { bridge } from ${JSON.stringify(join(root, "packages", "a2ui", "src", "bridge.js"))};
const onData = () => {};
const surface = { id: "s", catalog: {}, nodes: new Map(), data: {}, onData, onAction() {}, onError() {}, resolve() {}, apply() {} };
const registered = new Set();
const context = { registerTool(t) { if (registered.size === 2) throw new Error("taken"); registered.add(t.name); }, unregisterTool(n) { registered.delete(n); } };
let threw = false;
try { bridge(surface, { context }); } catch { threw = true; }
console.log(JSON.stringify([threw, registered.size, surface.onData === onData]));`;
    try {
      const got = execFileSync("node", ["--input-type=module", "-e", probe], { encoding: "utf8" }).trim();
      if (got !== "[true,0,true]") errors.push(`packages/a2ui/src/bridge.js: a bridge that fails to register leaves the surface half-bridged (${got}, not [true,0,true]). Fix: bridge(), so a throw from registerTool unregisters the tools before it and the surface's callbacks are wrapped only after every tool registered.`);
    } catch (e) { errors.push(`packages/a2ui/src/bridge.js: the failed-registration probe couldn't run (${e.message.split("\n")[0]}).`); }
  }
  {
    // The lint step: with lint, a transaction that adds a composition problem (a navbar with two labelled buttons) is
    // refused and changes nothing, one that adds none applies on a surface that already has one, and nowind-surface
    // --lint exits 1 on it; without lint the same change applies. The gateway's checkSurface reads the same rules.
    const probe = `import * as K from ${JSON.stringify(join(root, "packages", "a2ui", "src", "kernel.js"))};
const doc = { surfaceId: "s", components: [{ id: "root", component: "Column", children: ["nav"] }, { id: "nav", component: "Navbar", brand: "Acme", children: ["a"] }, { id: "a", component: "Button", label: "Start" }], data: {} };
const two = 'add Button #b in #nav label="Sign in"';
const lint = K.run(doc, two, { lint: true }), loose = K.run(doc, two);
const broken = K.run(doc, two).doc, more = K.run(broken, 'add Text #t in #root text="Hi"', { lint: true });
console.log(JSON.stringify([lint.status, lint.errors.some((e) => e.startsWith("lint: nav:")), lint.doc === doc || lint.doc.components.length, loose.status, more.status, K.composition(broken).length]));`;
    const want = JSON.stringify(["refused", true, 3, "applied", "applied", 1]);
    let got;
    try { got = execFileSync("node", ["--input-type=module", "-e", probe], { encoding: "utf8" }).trim(); } catch (e) { got = `couldn't run (${e.message.split("\n")[0]})`; }
    const tmp = mkdtempSync(join(tmpdir(), "nowind-surface-"));
    try {
      const file = join(tmp, "surface.json");
      writeFileSync(file, JSON.stringify({ surfaceId: "s", components: [{ id: "root", component: "Column", children: ["nav"] }, { id: "nav", component: "Navbar", brand: "Acme", children: ["a"] }, { id: "a", component: "Button", label: "Start" }], data: {} }));
      const cli = (args) => spawnSync("node", [join(root, "packages", "a2ui", "src", "cli.mjs"), ...args], { encoding: "utf8" }).status;
      got += " " + JSON.stringify([cli([file, 'add Button #b in #nav label="Sign in"', "--lint"]), cli([file, 'add Button #b in #nav label="Sign in"'])]);
    } finally { rmSync(tmp, { recursive: true, force: true }); }
    if (got !== want + " [1,0]") errors.push(`packages/a2ui/src/kernel.js: the lint step is off (${got}, not ${want} [1,0]). Fix: run(…, {lint}) refuses a transaction whose result has a composition problem the surface before it didn't (composition in kernel.js), and nowind-surface --lint passes lint: true.`);
  }
  {
    // nowind-surface --mcp: an MCP server over stdio on one Session. It answers initialize with the client's protocol
    // version, lists its six tools, applies a run (saved with --write), refuses a bad one as an error result, plans
    // without keeping, prints the script, undoes and redoes whole transactions with their why, and ignores notifications.
    const tmp = mkdtempSync(join(tmpdir(), "nowind-mcp-"));
    try {
      const file = join(tmp, "surface.json");
      writeFileSync(file, JSON.stringify({ surfaceId: "s", components: [{ id: "root", component: "Column", children: [] }], data: {} }));
      const call = (id, name, args = {}) => JSON.stringify({ jsonrpc: "2.0", id, method: "tools/call", params: { name, arguments: args } });
      const input = [JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "check", version: "1" } } }), JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }), JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list" }),
        call(3, "surface_run", { commands: ['add Text #t in #root text="Hi" -- greet'] }), call(4, "surface_run", { commands: ["add Button #b in #root label=3"] }), call(5, "surface_plan", { commands: ['add Text #u in #root text="Plan"'] }), call(6, "surface_script"), call(7, "surface_undo"), call(8, "surface_redo"), call(9, "surface_snapshot")].join("\n") + "\n";
      const out = spawnSync("node", [join(root, "packages", "a2ui", "src", "cli.mjs"), file, "--mcp", "--write"], { input, encoding: "utf8" });
      const res = out.stdout.trim().split("\n").filter(Boolean).map((l) => JSON.parse(l));
      const body = (id) => { const r = res.find((x) => x.id === id)?.result; const t = r?.content?.[0]?.text; try { return JSON.parse(t); } catch { return t; } };
      const got = JSON.stringify([res.length, res[0]?.result?.protocolVersion, res[1]?.result?.tools?.length, body(3)?.status, res.find((x) => x.id === 4)?.result?.isError, body(4)?.status, body(5)?.status, body(6), body(7)?.undone?.why, body(8)?.redone?.why, body(9)?.components?.length, JSON.parse(readFileSync(file, "utf8")).components.length, out.status]);
      const want = JSON.stringify([9, "2025-06-18", 6, "applied", true, "refused", "planned", 'add Text #t in #root text="Hi" -- greet', "greet", "greet", 2, 2, 0]);
      if (got !== want) errors.push(`packages/a2ui/src/mcp.mjs: the MCP server doesn't do what its tools promise (${got}, not ${want}). Fix: mcp.mjs, so each tool runs through the one Session (run applies or refuses as an error result, plan keeps nothing, undo and redo return the transaction's why, script prints the history), --write saves each applied change, and a notification gets no reply.`);
    } finally { rmSync(tmp, { recursive: true, force: true }); }
  }
  {
    // transition: the steps from one surface to another (the studio's versions) make the second when run on the
    // first, a key with a slash included, and the Session's undo returns the first; the steps print and parse back.
    const probe = `import * as K from ${JSON.stringify(join(root, "packages", "a2ui", "src", "kernel.js"))};
const a = { surfaceId: "s", components: [{ id: "root", component: "Column", children: ["x", "y"] }, { id: "x", component: "Text", text: "A" }, { id: "y", component: "Text", text: "Y" }], data: { keep: 1, gone: 2, "a/b": 3 } };
const b = { surfaceId: "s", components: [{ id: "root", component: "Column", children: ["x", "z"] }, { id: "x", component: "Text", text: "B" }, { id: "z", component: "Text", text: "Z" }], data: { keep: 1, "a/b": 4, n: { m: 5 } } };
const norm = (d) => JSON.stringify([[...d.components].sort((p, q) => p.id.localeCompare(q.id)), Object.entries(d.data).sort()]);
const s = new K.Session(a), steps = K.transition(a, b, "asked");
const r = s.run(steps.map(K.print).map(K.parse));
const after = norm(s.doc) === norm(b), why = s.history[0]?.why;
s.undo();
console.log(JSON.stringify([r.status, after, why, norm(s.doc) === norm(a), K.transition(a, a).length]));`;
    const want = JSON.stringify(["applied", true, "asked", true, 0]);
    try {
      const got = execFileSync("node", ["--input-type=module", "-e", probe], { encoding: "utf8" }).trim();
      if (got !== want) errors.push(`packages/a2ui/src/kernel.js: transition doesn't take one surface to the other (${got}, not ${want}). Fix: transition removes each component gone, puts each new or changed one and sets or unsets each top-level data key that differs (escapeKey), each step with the why.`);
    } catch (e) { errors.push(`packages/a2ui/src/kernel.js: the transition probe couldn't run (${e.message.split("\n")[0]}).`); }
  }
  {
    // Hard inputs: every data key (a slash, a tilde, an =, spaces, " -- ", a bracket, a quote) round-trips through
    // print and parse to itself; a why with a newline stays one line of the script; composition reads a bound path's
    // escaped key; lint knows a problem by its rule and subject, so editing a title that already names the page isn't
    // refused; a children that isn't a list is refused, not thrown; and nowind-surface --mcp --lint answers a bad
    // request with an error and keeps serving, and refuses a composition problem.
    const probe = `import * as K from ${JSON.stringify(join(root, "packages", "a2ui", "src", "kernel.js"))};
const base = () => ({ surfaceId: "s", components: [{ id: "root", component: "Column", children: [] }], data: {} });
const out = [];
for (const k of ["a=b", "a  b", "x -- y", "{k", 'q"', "a/b", "c~d"]) { const s = new K.Session(base()); s.run(K.parse(K.print({ op: "data", args: { path: "/" + K.escapeKey(k), value: 1 } }))); out.push(JSON.stringify(s.doc.data) === JSON.stringify({ [k]: 1 })); }
const w = new K.Session(base()); w.run('add Text #t in #root text="x"', { why: "one\\ntwo" }); out.push(w.script().split("\\n").length, w.history[0].why);
out.push(K.composition({ surfaceId: "s", components: [{ id: "root", component: "Column", children: ["t"] }, { id: "t", component: "Text", text: { path: "/a~1b" } }], data: { "a/b": "x" } }).length);
const titled = { surfaceId: "s", components: [{ id: "root", component: "Column", children: ["t1", "t2"] }, { id: "t1", component: "Text", variant: "title", text: "Old name" }, { id: "t2", component: "Text", variant: "title", text: "Part" }], data: {} };
out.push(K.composition(titled).length, K.run(titled, 'set #t1 text="New name"', { lint: true }).status, K.run(titled, 'set #t1 text="New \\\\"quoted\\\\" name: 2"', { lint: true }).status);
// A new problem that differs from one already there only by digits in its path or id is still new.
const bound = { surfaceId: "s", components: [{ id: "root", component: "Column", children: ["f1"] }, { id: "f1", component: "Text", text: { path: "/form/field1" } }], data: {} };
out.push(K.run(bound, 'add Text #f2 in #root text=@/form/field2', { lint: true }).status);
let quoted; try { quoted = K.run(base(), 'data "/a\\\\x"=1').status; } catch (e) { quoted = "threw"; } out.push(quoted, K.run(base(), "data /a[=1 -- w").status);
// An empty top-level key has no path: a data step refuses to make one, and transition and toMessages refuse to carry
// one; an undo that can't apply leaves its transaction in the history. A value's open bracket doesn't swallow the why.
const tryK = (f) => { try { f(); return "ok"; } catch (e) { return e instanceof K.KernelError ? "refused" : "threw"; } };
out.push(K.run(base(), "data //=1").status, tryK(() => K.transition(base(), { ...base(), data: { "": 1 } })), tryK(() => K.toMessages({ ...base(), data: { "": 1 } })), K.run(base(), "data /a=x] -- why").status);
const u = new K.Session(base()); u.run("data /a=1"); u.history[0].inverse = [{ op: "data", args: { path: "/" } }]; out.push(tryK(() => u.undo()), u.history.length);
// A navbar that already holds two labelled buttons: a third is a worse problem, refused; taking one away or reordering
// them is not. A value whose bracket closes before it opens doesn't swallow the why either.
const nav = { surfaceId: "s", components: [{ id: "root", component: "Column", children: ["nav"] }, { id: "nav", component: "Navbar", brand: "Acme", children: ["b0", "b1", "b2"] }, ...["b0", "b1", "b2"].map((id) => ({ id, component: "Button", label: id }))], data: {} };
out.push(K.run(nav, 'add Button #b3 in #nav label="More"', { lint: true }).status, K.run(nav, "remove #b2", { lint: true }).status, K.run(nav, "move #b2 in #nav at 0", { lint: true }).status, K.run(base(), "data /a=] -- why [").status);
const bp = new K.Session(base()); bp.run('add Text #t in #root text={"path":"/a b"}'); out.push(new K.Session(base()).run(bp.script()).status);
let bad; try { bad = K.run(base(), 'put {"id":"root","component":"Column","children":5}').status; } catch (e) { bad = "threw"; } out.push(bad);
const { serve } = await import(${JSON.stringify(join(root, "packages", "a2ui", "src", "mcp.mjs"))});
const { Readable, Writable } = await import("node:stream");
const said = [];
await serve({ doc: { surfaceId: "s" }, run() { throw new TypeError("boom"); } }, {}, Readable.from(['{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"surface_run","arguments":{"commands":["x"]}}}\\n', '{"jsonrpc":"2.0","id":2,"method":"ping"}\\n']), new Writable({ write(c, e, done) { said.push(JSON.parse(String(c))); done(); } }));
out.push(said.map((m) => m.error?.code ?? "ok").join());
console.log(JSON.stringify(out));`;
    const want = JSON.stringify([true, true, true, true, true, true, true, 1, "one two", 0, 1, "applied", "applied", "refused", "refused", "refused", "refused", "refused", "refused", "refused", "refused", 1, "refused", "applied", "applied", "refused", "applied", "refused", "-32603,ok"]);
    let got;
    try { got = execFileSync("node", ["--input-type=module", "-e", probe], { encoding: "utf8" }).trim(); } catch (e) { got = `couldn't run (${e.message.split("\n")[0]})`; }
    const tmp = mkdtempSync(join(tmpdir(), "nowind-mcp-"));
    try {
      const file = join(tmp, "surface.json");
      writeFileSync(file, JSON.stringify({ surfaceId: "s", components: [{ id: "root", component: "Column", children: ["nav"] }, { id: "nav", component: "Navbar", brand: "Acme", children: ["a"] }, { id: "a", component: "Button", label: "Start" }], data: {} }));
      const call = (id, params) => JSON.stringify({ jsonrpc: "2.0", id, method: "tools/call", params });
      const input = [call(1, { name: "surface_run", arguments: null }), call(2, { name: "constructor" }), call(3, { name: "surface_run", arguments: { commands: ['put {"id":"root","component":"Column","children":5}'] } }), "[]", "7", JSON.stringify({ jsonrpc: "2.0", id: 5, method: "notifications/initialized" }),
        call(6, { name: "surface_run", arguments: { commands: ['add Button #b in #nav label="Sign in"'] } }), call(7, { name: "surface_snapshot" })].join("\n") + "\n";
      const res = spawnSync("node", [join(root, "packages", "a2ui", "src", "cli.mjs"), file, "--mcp", "--lint", "--as", "person"], { input, encoding: "utf8" }).stdout.trim().split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } });
      const by = (id) => res.find((x) => x?.id === id);
      const text = (id) => by(id)?.result?.content?.[0]?.text || "";
      got += " " + JSON.stringify([res.length, by(1)?.result?.isError, by(2)?.error?.code, by(3)?.result?.isError, res.filter((x) => x?.id === null && x.error?.code === -32600).length, by(5)?.error?.code, by(6)?.result?.isError && text(6).includes("lint: nav:"), JSON.parse(text(7) || "{}").components?.length]);
    } finally { rmSync(tmp, { recursive: true, force: true }); }
    const wantAll = want + " " + JSON.stringify([8, true, -32602, true, 2, -32601, true, 3]);
    if (got !== wantAll) errors.push(`packages/a2ui/src/kernel.js: the kernel mishandles a hard input (${got}, not ${wantAll}). Fix: print quotes a data path with any character but ASCII letters, digits and _~.-/:@$ and parse reads it back, a value's quotes and brackets close, an empty top-level key is refused and an undo that can't apply stays in the history; a why is one line; composition reads a bound path with pathKeys; lint compares a problem by its rule and subject, and the parts it counts (a worse one is new, a lesser one isn't); a non-list children is refused, not thrown (kidsOf); and mcp.mjs answers bad arguments, unknown tools, batches and a notification method with an id with errors, catches a fault per request, and --mcp passes --lint.`);
  }
  {
    // A palette's field names its active result (aria-activedescendant), on a stand-in for the DOM: Down moves it, a
    // filter that hides the result leaves none, showing it again brings it back, and a click names the one clicked.
    const probe = `import { Surface } from ${JSON.stringify(join(root, "packages", "a2ui", "src", "a2ui.js"))};
import { readFileSync } from "node:fs";
globalThis.CSS = { escape: String };
const el = (attrs, textContent = "") => ({ attrs, textContent, hidden: false, dataset: {}, get id() { return attrs.id || ""; }, tagName: attrs.tag || "LI", value: "",
  getAttribute: (k) => attrs[k] ?? null, setAttribute(k, v) { attrs[k] = String(v); }, removeAttribute(k) { delete attrs[k]; }, scrollIntoView() {}, querySelector: () => null, matches: () => false });
const input = el({ tag: "INPUT" }), options = ["One", "Two"].map((t, i) => Object.assign(el({ role: "option", id: "o" + i, "aria-selected": "false" }, t), { dataset: { value: t } }));
const wrap = { dataset: { a2uiNode: "root" }, contains: () => true, querySelector: (s) => (/input|combobox/.test(s) ? input : null), querySelectorAll: (s) => (/option|listbox/.test(s) ? options : []) };
for (const x of [input, ...options]) x.closest = (s) => (s.includes("data-a2ui-node") ? wrap : s.includes("data-value") && x !== input ? x : null);
const on = {}, host = { addEventListener(t, f) { (on[t] ||= []).push(f); }, querySelectorAll: () => options, querySelector: () => wrap };
const contracts = { CommandPalette: JSON.parse(readFileSync(${JSON.stringify(join(root, "packages", "components", "components", "command-palette.json"))}, "utf8")) };
const s = new Surface(host, { catalog: {}, contracts });
s.nodes.set("root", { id: "root", component: "CommandPalette" });
const fire = (t, target, more = {}) => { for (const f of on[t]) f({ target, preventDefault() {}, ...more }); return input.getAttribute("aria-activedescendant"); };
const type = (v) => { input.value = v; return fire("input", input); };
console.log(JSON.stringify([fire("keydown", input, { key: "ArrowDown" }), fire("keydown", input, { key: "ArrowDown" }), type("one"), type(""), fire("click", options[0])]));`;
    const want = JSON.stringify(["o0", "o1", null, "o1", "o0"]);
    let got;
    try { got = execFileSync("node", ["--input-type=module", "-e", probe], { encoding: "utf8" }).trim(); } catch (e) { got = `couldn't run (${String(e.stderr || e.message).split("\n").find((l) => /Error/.test(l)) || e.message.split("\n")[0]})`; }
    if (got !== want) errors.push(`packages/a2ui/src/a2ui.js: a command palette's field doesn't name its active result (${got}, not ${want}). Fix: #active, after a key, a filter and a click.`);
  }
  {
    // A root data update (path /, A2UI's whole data model): the runtime's setAt replaces the model and getAt reads it
    // whole; the kernel's fromMessages reads a lone slash or no path as the root, and refuses a path that isn't a string
    // or a root value that isn't an object of safe keys, so nowind-surface exits 2 on such a file instead of throwing.
    const probe = `import * as R from ${JSON.stringify(join(root, "packages", "a2ui", "src", "a2ui.js"))};
import * as K from ${JSON.stringify(join(root, "packages", "a2ui", "src", "kernel.js"))};
const d = { a: 1 }; R.setAt(d, "/", { x: 1 });
const self = { a: 1 }; R.setAt(self, "/", self);
const keep = { a: 1 }; R.setAt(keep, "/", JSON.parse('{"__proto__":{"p":1},"ok":2}')); R.setAt(keep, "/", { "": 1 }); R.setAt(keep, "/", 3); R.setAt(keep, "a", { z: 1 });
const out = [JSON.stringify(self), JSON.stringify(keep), Object.getPrototypeOf(keep) === Object.prototype];
// A Surface (its apply on a stand-in, no DOM) reports a root value that isn't an object and keeps its data.
const { readFileSync } = await import("node:fs");
const errs = [], stand = { catalog: JSON.parse(readFileSync(${JSON.stringify(join(root, "packages", "catalogs", "dist", "a2ui.catalog.json"))}, "utf8")), data: { a: 1 }, nodes: new Map(), id: "s", onData() {}, onError(e) { errs.push(...e); }, draw() {} };
R.Surface.prototype.apply.call(stand, { updateDataModel: { surfaceId: "s", path: "/", value: 3 } });
out.push(JSON.stringify(stand.data), errs.length);
const m = [{ createSurface: { surfaceId: "s", catalogId: "nowind" } }, { updateDataModel: { surfaceId: "s", path: "/b", value: 2 } }, { updateDataModel: { surfaceId: "s", path: "/", value: { a: 1 } } }];
const bad = (u) => { try { K.fromMessages([{ updateDataModel: { surfaceId: "s", ...u } }]); return "ok"; } catch (e) { return e instanceof K.KernelError ? "refused" : "threw"; } };
const none = K.fromMessages([{ updateDataModel: { surfaceId: "s", value: { n: 1 } } }]).data;
console.log(JSON.stringify([JSON.stringify(d), JSON.stringify(R.getAt(d, "/")), JSON.stringify(K.fromMessages(m).data), JSON.stringify(none), bad({ path: 7 }), bad({ path: "/", value: 3 }), bad({ path: "/", value: { "": 1 } }), ...out]));`;
    const want = JSON.stringify(['{"x":1}', '{"x":1}', '{"a":1}', '{"n":1}', "refused", "refused", "refused", '{"a":1}', '{"a":1}', true, '{"a":1}', 1]);
    let got;
    try { got = execFileSync("node", ["--input-type=module", "-e", probe], { encoding: "utf8" }).trim(); } catch (e) { got = `couldn't run (${e.message.split("\n")[0]})`; }
    const tmp = mkdtempSync(join(tmpdir(), "nowind-root-"));
    try {
      const file = join(tmp, "messages.json");
      writeFileSync(file, JSON.stringify([{ createSurface: { surfaceId: "s", catalogId: "nowind" } }, { updateDataModel: { surfaceId: "s", path: 1, value: 1 } }, { updateComponents: { surfaceId: "s", components: [{ id: "root", component: "Column", children: [] }] } }]));
      got += " " + spawnSync("node", [join(root, "packages", "a2ui", "src", "cli.mjs"), file, 'add Text #t in #root text="x"'], { encoding: "utf8" }).status;
    } finally { rmSync(tmp, { recursive: true, force: true }); }
    if (got !== want + " 2") errors.push(`packages/a2ui/src/a2ui.js: a root data update is off (${got}, not ${want} 2). Fix: pathKeys in packages/components/lib/render.mjs reads "/" as the root (no keys) and setAt replaces the model there only with a value rootValue accepts, reading it before it clears the model; fromMessages in kernel.js reads "/" or no path as the root, replaces the data with an object, and refuses a path that isn't a string or a root value that isn't an object of safe keys, with a KernelError.`);
  }
  return errors;
}

// Each break: a name, the file it changes, the change, and a phrase the error it should cause contains.
export const BREAKS = [
  ["palette key that leaves the old active result named", "packages/a2ui/src/a2ui.js", (s) => s.replace('o === next);\n    this.#active(wrap);', "o === next);"), "doesn't name its active result"],
  ["palette naming a result its filter hides", "packages/a2ui/src/a2ui.js", (s) => s.replace('find((o) => !o.hidden && o.getAttribute("aria-selected")', 'find((o) => o.getAttribute("aria-selected")'), "doesn't name its active result"],
  ["palette click that leaves the old active result named", "packages/a2ui/src/a2ui.js", (s) => s.replace('?.behaviour === "palette") this.#active(wrap);', '?.behaviour === "palette") ;'), "doesn't name its active result"],
  ["runtime reading / as the key \"\"", "packages/components/lib/render.mjs", (s) => s.replace('const pathKeys = (path) => (path === "/" ? [] : path.split("/").slice(1)).map(', 'const pathKeys = (path) => path.split("/").slice(1).map('), "a root data update is off"],
  ["kernel refusing a root data update", "packages/a2ui/src/kernel.js", (s) => s.replace('if (path === undefined || path === "/") doc.data =', 'if (false) doc.data ='), "a root data update is off"],
  ["kernel refusing a missing path", "packages/a2ui/src/kernel.js", (s) => s.replace('if (path === undefined || path === "/")', 'if (path === "/")'), "a root data update is off"],
  ["runtime root replace that clears before it reads", "packages/a2ui/src/a2ui.js", (s) => s.replace("const next = Object.entries(value);\n    for (const k of Object.keys(data)) delete data[k];", "for (const k of Object.keys(data)) delete data[k];\n    const next = Object.entries(value);"), "a root data update is off"],
  ["runtime root taking a prototype's key", "packages/components/lib/render.mjs", (s) => s.replace('!Object.keys(value).some((k) => k === "" || UNSAFE.has(k))', "true"), "a root data update is off"],
  ["runtime root taken by a path with no slash", "packages/a2ui/src/a2ui.js", (s) => s.replace('else if (path === "/" && rootValue(value))', "else if (rootValue(value))"), "a root data update is off"],
  ["Surface taking a root value that isn't an object", "packages/components/lib/render.mjs", (s) => s.replace('if (path === "/" && !rootValue(value)) return [', "if (false) return ["), "a root data update is off"],
  ["table cells sorted as plain text", "packages/components/lib/chart-geometry.mjs", (s) => s.replace("if (x !== null && y !== null) return x - y;", ""), "sorts its cells out of order"],
  ["runtime data path that reaches Object.prototype", "packages/components/lib/render.mjs", (s) => s.replace("!pathKeys(path).some((k) => UNSAFE.has(k))", "true"), "a data path reaches an object's prototype"],
  ["WebMCP act applies a message the catalog rejects", "packages/a2ui/src/bridge.js", (s) => s.replace("if (!dryRun && ok) for", "if (!dryRun) for"), "the WebMCP bridge doesn't do what its tools promise"],
  ["WebMCP act reports applied a data update the surface refuses", "packages/a2ui/src/bridge.js", (s) => s.replace("if (message.updateDataModel) errors.push(...dataUpdateErrors(message.updateDataModel));", ""), "the WebMCP bridge doesn't do what its tools promise"],
  ["WebMCP dryRun applies its messages", "packages/a2ui/src/bridge.js", (s) => s.replace("if (!dryRun && ok) for", "if (ok) for"), "the WebMCP bridge doesn't do what its tools promise"],
  ["kernel keeps a transaction's earlier steps when a later one is refused", "packages/a2ui/src/kernel.js", (s) => s.replace('if (errors.length) return { status: "refused", doc: start,', 'if (errors.length) return { status: "refused", doc: cur,'), "the surface kernel doesn't do what its commands promise"],
  ["kernel never proposes", "packages/a2ui/src/kernel.js", (s) => s.replace("return n > limit ?", "return false ?"), "the surface kernel doesn't do what its commands promise"],
  ["kernel data path reaches Object.prototype", "packages/a2ui/src/kernel.js", (s) => s.replace("(UNSAFE.has(k) ?", "(false ?"), "the surface kernel doesn't do what its commands promise"],
  ["kernel why cut inside a quoted value", "packages/a2ui/src/kernel.js", (s) => s.replace(`if (ch === '"') quote = true;\n    else if (ch === "{"`, `if (ch === "{"`), "the surface kernel couldn't run"],
  ["kernel data undo that leaves the parent it made", "packages/a2ui/src/kernel.js", (s) => s.replace('const at = "/" + segments(a.path).slice(0, n + 1).join("/");', "const at = a.path;"), "a data step's undo, a path's keys or a refused proposal is off"],
  ["kernel paths dropping an empty key", "packages/a2ui/src/kernel.js", (s) => s.replace('path.split("/").slice(1))', 'path.split("/").filter(Boolean))'), "a data step's undo, a path's keys or a refused proposal is off"],
  ["kernel path keys read without JSON pointer escapes", "packages/a2ui/src/kernel.js", (s) => s.replace('.map((s) => s.replace(/~1/g, "/").replace(/~0/g, "~"))', ""), "a data step's undo, a path's keys or a refused proposal is off"],
  ["kernel drops a proposal it refused", "packages/a2ui/src/kernel.js", (s) => s.replace('if (r.status === "applied") this.proposals[n] = null;', "this.proposals[n] = null;"), "the data and proposal probe couldn't run"],
  ["nowind-surface --write drops a file's other keys", "packages/a2ui/src/cli.mjs", (s) => s.replace("{ ...source, ...d }", "d"), "nowind-surface loses what a file holds"],
  ["nowind-surface folds two surfaces into one", "packages/a2ui/src/cli.mjs", (s) => s.replace("if (ids.size > 1) usage", "if (false) usage"), "nowind-surface loses what a file holds"],
  ["bridge wraps the surface before its tools register", "packages/a2ui/src/bridge.js", (s) => s.replace("catch (e) { unregister(); throw e; }", "catch (e) { throw e; }"), "leaves the surface half-bridged"],
  ["kernel lint step that never runs", "packages/a2ui/src/kernel.js", (s) => s.replace("if (!errors.length && lint) {", "if (false) {"), "the lint step is off"],
  ["kernel lint that refuses a problem the surface had", "packages/a2ui/src/kernel.js", (s) => s.replace("const had = new Map(found(start).map((f) => [f.key, new Set(f.parts)]));", "const had = new Map();"), "the lint step is off"],
  ["nowind-surface ignores --lint", "packages/a2ui/src/cli.mjs", (s) => s.replace("lint: opts.lint });", "lint: false });"), "the lint step is off"],
  ["nowind-surface --mcp ignores --lint", "packages/a2ui/src/cli.mjs", (s) => s.replace("settings: opts.settings, lint: opts.lint }), {", "settings: opts.settings }), {"), "the kernel mishandles a hard input"],
  ["navbar rule gone from composition", "packages/a2ui/src/kernel.js", (s) => s.replace("if (labelled.length > 1) add(", "if (false) add("), "the lint step is off"],
  ["MCP plan that keeps its change", "packages/a2ui/src/mcp.mjs", (s) => s.replace("session.run(a.commands, { caller, plan: true })", "session.run(a.commands, { caller })"), "the MCP server doesn't do what its tools promise"],
  ["MCP reply to a notification", "packages/a2ui/src/mcp.mjs", (s) => s.replace("const reply = (body) => (msg.id === undefined ? null :", "const reply = (body) => (false ? null :").replace('if (msg.method.startsWith("notifications/") && msg.id === undefined) return null;', ""), "the MCP server doesn't do what its tools promise"],
  ["nowind-surface --mcp that ignores --write", "packages/a2ui/src/cli.mjs", (s) => s.replace("save: opts.write ? save : undefined", "save: undefined"), "the MCP server doesn't do what its tools promise"],
  ["transition that leaves a removed data key", "packages/a2ui/src/kernel.js", (s) => s.replace("Object.hasOwn(a, k) ? { path: `/${escapeKey(k)}`, value: clone(a[k]) } : { path: `/${escapeKey(k)}` }", "{ path: `/${escapeKey(k)}`, value: clone(a[k]) ?? null }"), "transition doesn't take one surface to the other"],
  ["transition that keeps a removed component", "packages/a2ui/src/kernel.js", (s) => s.replace('...[...was.keys()].filter((id) => !now.has(id)).map((id) => ({ op: "remove", args: { id } })),', ""), "transition doesn't take one surface to the other"],
  ["data path printed bare", "packages/a2ui/src/kernel.js", (s) => s.replace("const showPath = (path) => (PLAIN_PATH.test(path) ? path : JSON.stringify(path));", "const showPath = (path) => path;"), "the kernel mishandles a hard input"],
  ["a why that keeps its newline", "packages/a2ui/src/kernel.js", (s) => s.replace('String(why).replace(/\\s+/g, " ").trim()', "String(why)"), "the kernel mishandles a hard input"],
  ["composition reading a bound path raw", "packages/a2ui/src/kernel.js", (s) => s.replace("const at = (path) => pathKeys(path).reduce(", 'const at = (path) => path.split("/").slice(1).reduce('), "the kernel mishandles a hard input"],
  ["lint that compares a problem's quoted values", "packages/a2ui/src/kernel.js", (s) => s.replace("const had = new Map(found(start).map((f) => [f.key, new Set(f.parts)]));", "const had = new Map(found(start).map((f) => [f.text, new Set(f.parts)]));"), "the kernel mishandles a hard input"],
  ["kernel that throws on a children that isn't a list", "packages/a2ui/src/kernel.js", (s) => s.replace("const kidsOf = (c) => (Array.isArray(c.children) ? c.children : []);", "const kidsOf = (c) => c.children || [];"), "the kernel mishandles a hard input"],
  ["MCP that dies on a fault", "packages/a2ui/src/mcp.mjs", (s) => s.replace("if (msg !== undefined) try { out = handle(msg); } catch (e) {", "if (msg !== undefined) try { out = handle(msg); } finally {} if (false) {"), "the kernel mishandles a hard input"],
  ["MCP tool looked up through the prototype", "packages/a2ui/src/mcp.mjs", (s) => s.replace('typeof name !== "string" || !Object.hasOwn(tools, name)', "!tools[name]"), "the kernel mishandles a hard input"],
  ["a quoted path that throws", "packages/a2ui/src/kernel.js", (s) => s.replace("try { path = JSON.parse(m[0]); } catch { fail(`data: the quoted path isn't a JSON string in: ${line}`); }", "path = JSON.parse(m[0]);"), "the kernel mishandles a hard input"],
  ["a bare path with a bracket taken", "packages/a2ui/src/kernel.js", (s) => s.replace('if (path.startsWith("/") && !PLAIN_PATH.test(path)) fail(', "if (false) fail("), "the kernel mishandles a hard input"],
  ["a binding printed bare whatever its path", "packages/a2ui/src/kernel.js", (s) => s.replace('typeof v.path === "string" && PLAIN_PATH.test(v.path) ?', 'typeof v.path === "string" ?'), "the kernel mishandles a hard input"],
  ["a data step that makes an empty top-level key", "packages/a2ui/src/kernel.js", (s) => s.replace('if (ks.length && ks[0] === "") fail(', "if (false) fail("), "the kernel mishandles a hard input"],
  ["transition that carries an empty key", "packages/a2ui/src/kernel.js", (s) => s.replace('.map((k) => (k === "" ? fail("transition: an empty top-level data key has no path (/ is the root); name the key") : k))', ""), "the kernel mishandles a hard input"],
  ["toMessages that carries an empty key", "packages/a2ui/src/kernel.js", (s) => s.replace('if (Object.hasOwn(doc.data || {}, "")) fail(', "if (false) fail("), "the kernel mishandles a hard input"],
  ["undo that drops a transaction it couldn't apply", "packages/a2ui/src/kernel.js", (s) => s.replace("const t = this.history.at(-1);", "const t = this.history.pop();"), "the kernel mishandles a hard input"],
  ["a data value whose bracket swallows the why", "packages/a2ui/src/kernel.js", (s) => s.replace("  if (rest) tokens(rest.slice(1));", ""), "the kernel mishandles a hard input"],
  ["lint that ignores the parts a problem counts", "packages/a2ui/src/kernel.js", (s) => s.replace(" || f.parts.some((p) => !had.get(f.key).has(p))", ""), "the kernel mishandles a hard input"],
  ["lint that keys a problem by its parts' order", "packages/a2ui/src/kernel.js", (s) => s.replace('add("navbar-buttons", c.id, labelled.map((x) => x.id),', 'add("navbar-buttons", `${c.id} ${labelled.map((x) => x.id).join()}`, labelled.map((x) => x.id),'), "the kernel mishandles a hard input"],
  ["a bracket that closes nothing", "packages/a2ui/src/kernel.js", (s) => s.replace('if ((ch === "}" || ch === "]") && --depth < 0) fail(`a ${ch} closes nothing in: ${line}`);', 'if (ch === "}" || ch === "]") depth--;'), "the kernel mishandles a hard input"],
  ["nowind-surface ignores --plan", "packages/a2ui/src/cli.mjs", (s) => s.replace("plan: opts.plan,", "plan: false,"), "nowind-surface's exit codes or writes are off"],
];

export { CHECKERS };
export const SUITE = { name: "a2ui", file: join(repo, "packages/a2ui/test/check.mjs"), check, BREAKS, CHECKERS };

if (isMain(import.meta.url)) await main(SUITE);
