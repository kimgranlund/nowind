// The surface kernel as an MCP server over stdio: nowind-surface <file> --mcp. JSON-RPC 2.0, one message a line, as
// the Model Context Protocol's stdio transport says. A thin client of kernel.js, as the CLI and the playground gateway
// are: every tool runs through one Session, so the statuses are the kernel's (applied, planned, refused, proposed),
// undo and redo are whole transactions with their why, and script() is the session's history as command lines.
import { readFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { print, KernelError, OPS } from "./kernel.js";

// The protocol versions this server speaks: it answers with the client's when it knows it, else the newest.
export const VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];

const lines = { type: "array", items: { type: "string" }, description: `Command lines, one transaction: ${Object.values(OPS).map((o) => o.spelling.split("  ")[0]).join("; ")}. A line may end in -- why.` };
export const TOOLS = [
  { name: "surface_run", description: "Apply command lines to the surface as one transaction, all or nothing. Returns status (applied, refused or proposed), the errors, the steps, their undo and the diff. An edit that changes nothing also returns unchanged: true.", inputSchema: { type: "object", properties: { commands: lines, why: { type: "string", description: "Why, for the history, when a line has no -- why of its own: one line (whitespace runs, newlines included, become one space)." } }, required: ["commands"] } },
  { name: "surface_plan", description: "Run command lines and keep nothing. Returns status planned or refused, what it would do (apply or propose) and the diff.", inputSchema: { type: "object", properties: { commands: lines }, required: ["commands"] } },
  { name: "surface_undo", description: "Undo the last applied transaction. Returns its steps and why, or nothing when there is none.", inputSchema: { type: "object", properties: {} } },
  { name: "surface_redo", description: "Redo the last undone transaction. Returns its steps and why, or nothing when there is none.", inputSchema: { type: "object", properties: {} } },
  { name: "surface_script", description: "Every applied step as one command line each, in order: replayed on the surface this session opened with, it makes the surface as it is now.", inputSchema: { type: "object", properties: {} } },
  { name: "surface_snapshot", description: "The surface as it is: surfaceId, components and data.", inputSchema: { type: "object", properties: {} } },
];

const text = (value, isError = false) => ({ content: [{ type: "text", text: typeof value === "string" ? value : JSON.stringify(value, null, 2) }], isError });
const result = (r) => text({ status: r.status, reason: r.reason, would: r.would, unchanged: r.unchanged, proposal: r.proposal, errors: r.errors, steps: r.steps.map(print), undo: r.inverse.map(print), diff: r.diff }, r.status === "refused");
const transaction = (t) => (t ? { why: t.why ?? null, steps: t.steps.map(print) } : null);

// One JSON-RPC message in, its response out (null for a notification). caller is whose edits these are ("agent" by
// default: an MCP client is a model, so a large change is a proposal); save(doc) runs after every change that applied.
/**
 * @param {import("./kernel.js").Session} session
 * @param {{ caller?: import("./kernel.js").Caller, save?: (doc: import("./kernel.js").SurfaceDoc) => void, version?: string }} [options]
 */
export function handler(session, { caller = "agent", save = () => {}, version = "0.0.0" } = {}) {
  const tools = {
    surface_run: (a) => { const r = session.run(a.commands, { caller, why: a.why }); if (r.status === "applied" && !r.unchanged) save(session.doc); return result(r); },
    surface_plan: (a) => result(session.run(a.commands, { caller, plan: true })),
    surface_undo: () => { const t = session.undo(); if (t) save(session.doc); return text({ undone: transaction(t) }); },
    surface_redo: () => { const t = session.redo(); if (t) save(session.doc); return text({ redone: transaction(t) }); },
    surface_script: () => text(session.script()),
    surface_snapshot: () => text(session.doc),
  };
  return (msg) => {
    const reply = (body) => (msg.id === undefined ? null : { jsonrpc: "2.0", id: msg.id, ...body });
    const error = (code, message) => reply({ error: { code, message } });
    // A batch (an array) and anything but an object are invalid requests, answered with id null.
    if (!msg || typeof msg !== "object" || Array.isArray(msg)) return { jsonrpc: "2.0", id: null, error: { code: -32600, message: "not a JSON-RPC 2.0 request: send one object a line (no batches)" } };
    if (msg.jsonrpc !== "2.0" || typeof msg.method !== "string") return msg.id === undefined ? null : error(-32600, "not a JSON-RPC 2.0 request");
    if (msg.method === "initialize") {
      const asked = msg.params?.protocolVersion;
      return reply({ result: { protocolVersion: VERSIONS.includes(asked) ? asked : VERSIONS[0], capabilities: { tools: {} }, serverInfo: { name: "nowind-surface", version }, instructions: `Edit the A2UI surface ${session.doc.surfaceId} with the kernel's command lines. Read it with surface_snapshot, try a change with surface_plan, apply it with surface_run.` } });
    }
    if (msg.method === "ping") return reply({ result: {} });
    if (msg.method === "tools/list") return reply({ result: { tools: TOOLS } });
    if (msg.method === "tools/call") {
      const { name, arguments: given } = msg.params || {};
      if (typeof name !== "string" || !Object.hasOwn(tools, name)) return error(-32602, `unknown tool ${name}: use one of ${Object.keys(tools).join(", ")}`);
      if (given != null && (typeof given !== "object" || Array.isArray(given))) return error(-32602, `${name}: arguments must be an object`);
      const args = given ?? {};
      if (TOOLS.find((t) => t.name === name).inputSchema.required?.includes("commands") && !(Array.isArray(args.commands) && args.commands.every((l) => typeof l === "string"))) return reply({ result: text("commands must be an array of command lines", true) });
      try { return reply({ result: tools[name](args) }); }
      catch (e) { if (!(e instanceof KernelError)) throw e; return reply({ result: text(e.message, true) }); }
    }
    if (msg.method.startsWith("notifications/") && msg.id === undefined) return null;
    return error(-32601, `no method ${msg.method}`);
  };
}

// Serves the handler on stdin and stdout until stdin closes. Logs go to stderr, never stdout.
export function serve(session, options = {}, input = process.stdin, output = process.stdout) {
  let version = "0.0.0";
  // The package's version, from its package.json one folder up (src/) or two (dist/js/).
  for (let dir = new URL("..", import.meta.url), k = 0; k < 2; k++, dir = new URL("..", dir)) {
    try { const p = JSON.parse(readFileSync(new URL("package.json", dir), "utf8")); if (p.name === "@nowind-ui/a2ui") { version = p.version; break; } } catch {}
  }
  const handle = handler(session, { version, ...options });
  const rl = createInterface({ input, crlfDelay: Infinity });
  rl.on("line", (line) => {
    if (!line.trim()) return;
    let msg, out;
    try { msg = JSON.parse(line); } catch { out = { jsonrpc: "2.0", id: null, error: { code: -32700, message: "not JSON" } }; }
    // A fault in a tool answers that request with an internal error; the server keeps serving.
    if (msg !== undefined) try { out = handle(msg); } catch (e) { out = msg && typeof msg === "object" && msg.id !== undefined ? { jsonrpc: "2.0", id: msg.id, error: { code: -32603, message: `internal error: ${e.message}` } } : null; }
    if (out) output.write(JSON.stringify(out) + "\n");
  });
  return new Promise((done) => rl.on("close", done));
}
