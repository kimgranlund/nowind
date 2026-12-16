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
      if (got !== want) errors.push(`packages/a2ui/src/a2ui.js: a data path reaches an object's prototype (${got}, not ${want}). Fix: safePath, so setAt writes nothing and getAt reads nothing at a path with the key __proto__, constructor or prototype.`);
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
b.dispose();
out.push(registered.size, bridge(surface, { context: null }).tools.length);
console.log(JSON.stringify(out));`;
    const want = JSON.stringify(["nowind_snapshot,nowind_query,nowind_act,nowind_subscribe", false, 0, true, 1, false, true, false, "data,action", "Ada", 1, 0, 0]);
    try {
      const got = execFileSync("node", ["--input-type=module", "-e", probe], { encoding: "utf8" }).trim();
      if (got !== want) errors.push(`packages/a2ui/src/bridge.js: the WebMCP bridge doesn't do what its tools promise (${got}, not ${want}). Fix: bridge(), so act checks each message against the catalog before applying it, dryRun applies nothing, a press and a data edit are logged for subscribe, and dispose unregisters every tool.`);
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
const mk = (data) => new K.Session({ surfaceId: "s", components: [{ id: "root", component: "Column", children: [] }], data }, { settings: { proposeAbove: 0 } });
const out = [];
for (const [d, line] of [[{}, 'data /contact/name="Ada"'], [{ contact: "none" }, 'data /contact/name="Ada"'], [{ a: { b: 1 } }, "data /a/b"], [{}, "data /x/y"]]) { const s = mk(d); s.run(line); s.undo(); out.push(JSON.stringify(s.doc.data) === JSON.stringify(d)); }
const e = mk({}); e.run("data /a~1b=1"); out.push(Object.keys(e.doc.data).join());
const s = mk({}); s.run('add Column #list in #root');
const p = s.run('add Text #t in #list text="x"', { caller: "agent" });
s.run("remove #list");
out.push(p.status, s.accept(p.proposal).status, s.proposals[p.proposal] !== null);
s.undo();
out.push(s.accept(p.proposal).status, s.proposals[p.proposal]);
console.log(JSON.stringify(out));`;
    const want = JSON.stringify([true, true, true, true, "a/b", "proposed", "refused", true, "applied", null]);
    try {
      const got = execFileSync("node", ["--input-type=module", "-e", probe], { encoding: "utf8" }).trim();
      if (got !== want) errors.push(`packages/a2ui/src/kernel.js: a data step's undo, a path's keys or a refused proposal is off (${got}, not ${want}). Fix: the data step's inverse restores the first key it made or replaced, keysOf reads ~1 and ~0 as a2ui.js does, and accept clears a proposal only once it applied.`);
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
  return errors;
}

// Each break: a name, the file it changes, the change, and a phrase the error it should cause contains.
export const BREAKS = [
  ["table cells sorted as plain text", "packages/components/lib/chart-geometry.mjs", (s) => s.replace("if (x !== null && y !== null) return x - y;", ""), "sorts its cells out of order"],
  ["runtime data path that reaches Object.prototype", "packages/a2ui/src/a2ui.js", (s) => s.replace("!keys(path).some((k) => UNSAFE.has(k))", "true"), "a data path reaches an object's prototype"],
  ["WebMCP act applies a message the catalog rejects", "packages/a2ui/src/bridge.js", (s) => s.replace("if (!dryRun && ok) for", "if (!dryRun) for"), "the WebMCP bridge doesn't do what its tools promise"],
  ["WebMCP dryRun applies its messages", "packages/a2ui/src/bridge.js", (s) => s.replace("if (!dryRun && ok) for", "if (ok) for"), "the WebMCP bridge doesn't do what its tools promise"],
  ["kernel keeps a transaction's earlier steps when a later one is refused", "packages/a2ui/src/kernel.js", (s) => s.replace('if (errors.length) return { status: "refused", doc: start,', 'if (errors.length) return { status: "refused", doc: cur,'), "the surface kernel doesn't do what its commands promise"],
  ["kernel never proposes", "packages/a2ui/src/kernel.js", (s) => s.replace("return n > limit ?", "return false ?"), "the surface kernel doesn't do what its commands promise"],
  ["kernel data path reaches Object.prototype", "packages/a2ui/src/kernel.js", (s) => s.replace("(UNSAFE.has(k) ?", "(false ?"), "the surface kernel doesn't do what its commands promise"],
  ["kernel why cut inside a quoted value", "packages/a2ui/src/kernel.js", (s) => s.replace(`if (ch === '"') quote = true;\n    else if (ch === "{"`, `if (ch === "{"`), "the surface kernel couldn't run"],
  ["kernel data undo that leaves the parent it made", "packages/a2ui/src/kernel.js", (s) => s.replace('const at = "/" + segments(a.path).slice(0, n + 1).join("/");', "const at = a.path;"), "a data step's undo, a path's keys or a refused proposal is off"],
  ["kernel path keys read without JSON pointer escapes", "packages/a2ui/src/kernel.js", (s) => s.replace('.map((s) => s.replace(/~1/g, "/").replace(/~0/g, "~"))', ""), "a data step's undo, a path's keys or a refused proposal is off"],
  ["kernel drops a proposal it refused", "packages/a2ui/src/kernel.js", (s) => s.replace('if (r.status === "applied") this.proposals[n] = null;', "this.proposals[n] = null;"), "the data and proposal probe couldn't run"],
  ["nowind-surface --write drops a file's other keys", "packages/a2ui/src/cli.mjs", (s) => s.replace("{ ...source, ...r.doc }", "r.doc"), "nowind-surface loses what a file holds"],
  ["nowind-surface folds two surfaces into one", "packages/a2ui/src/cli.mjs", (s) => s.replace("if (ids.size > 1) usage", "if (false) usage"), "nowind-surface loses what a file holds"],
  ["bridge wraps the surface before its tools register", "packages/a2ui/src/bridge.js", (s) => s.replace("catch (e) { unregister(); throw e; }", "catch (e) { throw e; }"), "leaves the surface half-bridged"],
  ["nowind-surface ignores --plan", "packages/a2ui/src/cli.mjs", (s) => s.replace("plan: opts.plan,", "plan: false,"), "nowind-surface's exit codes or writes are off"],
];

export { CHECKERS };
export const SUITE = { name: "a2ui", file: join(repo, "packages/a2ui/test/check.mjs"), check, BREAKS, CHECKERS };

if (isMain(import.meta.url)) await main(SUITE);
