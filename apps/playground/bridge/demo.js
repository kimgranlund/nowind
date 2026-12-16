// The WebMCP bridge demo: draws the A2UI demo's contact form, registers it with the page's model context through
// bridge(surface) (packages/a2ui/src/bridge.js) and lets you call its four tools by hand, as an agent in the browser
// would. Where the browser has no model context (navigator.modelContext or document.modelContext), a stand-in that
// keeps the registered tools in a Map takes its place, so the page works everywhere. Every call goes through the
// context's registered tool, never the bridge's own list, so what you see is what an agent gets.
import { loadCatalog, Surface } from "../../../packages/a2ui/src/a2ui.js";
import { bridge } from "../../../packages/a2ui/src/bridge.js";

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
const toolSelect = $("[data-tool]"), exampleSelect = $("[data-example]"), args = $("[data-args]"), result = $("[data-result]"), log = $("[data-log]");
const lib = await loadCatalog();
const messages = await (await fetch(new URL("../a2ui/surface.json", import.meta.url))).json();

// The browser's model context, or a stand-in with the same registerTool and unregisterTool.
const native = globalThis.navigator?.modelContext ?? globalThis.document?.modelContext;
const registered = new Map();
const standIn = {
  registerTool(tool, { signal } = {}) {
    if (registered.has(tool.name)) throw new Error(`a tool named ${tool.name} is already registered`);
    registered.set(tool.name, tool);
    signal?.addEventListener("abort", () => registered.delete(tool.name));
    return { unregister: () => registered.delete(tool.name) };
  },
  unregisterTool(name) { registered.delete(name); },
};
// A native context registers the tools for the browser's agent; the page keeps its own copy of each to call by hand.
const context = native ? { registerTool: (tool, opts) => { registered.set(tool.name, tool); return native.registerTool(tool, opts); }, unregisterTool: (name) => { registered.delete(name); native.unregisterTool?.(name); } } : standIn;
$("[data-context]").textContent = native
  ? "This browser has a model context: the tools are registered with it, so its agent sees them too."
  : "This browser has no model context (navigator.modelContext), so a stand-in on the page holds the tools. In a browser with WebMCP, the same call registers them for its agent.";

const surface = new Surface($("[data-surface]"), lib, { onError: () => {}, onData: () => {}, onAction: () => {} });
for (const m of messages) surface.apply(m);
const handle = bridge(surface, { context });
addEventListener("pagehide", () => handle.dispose());

const send = messages.find((m) => m.updateComponents).updateComponents.components.find((c) => c.id === "send");
// Arguments to start from, per tool: each a call an agent might make.
const EXAMPLES = {
  nowind_snapshot: [["Everything", {}]],
  nowind_query: [["The text fields", { component: "TextField" }], ["One component", { id: "send" }], ["The data at a path", { path: "/contact" }]],
  nowind_act: [
    ["Fill in the name", { messages: [{ updateDataModel: { surfaceId: "contact", path: "/contact/name", value: "Ada Lovelace" } }] }],
    ["Relabel the button", { messages: [{ updateComponents: { surfaceId: "contact", components: [{ ...send, label: "Send it" }] } }] }],
    ["Check only (dryRun)", { messages: [{ updateComponents: { surfaceId: "contact", components: [{ id: "send", component: "Button", label: 3 }] } }], dryRun: true }],
    ["A change the catalog refuses", { messages: [{ updateComponents: { surfaceId: "contact", components: [{ id: "send", component: "Rocket" }] } }] }],
    ["Press the button", { press: "send" }],
  ],
  nowind_subscribe: [["Since the start", { since: 0 }]],
};
const tools = [...registered.values()];
toolSelect.innerHTML = tools.map((t) => `<option value="${esc(t.name)}">${esc(t.name)}</option>`).join("");
function pickTool() {
  const tool = registered.get(toolSelect.value);
  $("[data-description]").textContent = tool.description;
  const examples = EXAMPLES[tool.name] || [["No arguments", {}]];
  exampleSelect.innerHTML = examples.map(([label], i) => `<option value="${i}">${esc(label)}</option>`).join("");
  pickExample();
}
function pickExample() {
  const examples = EXAMPLES[toolSelect.value] || [["No arguments", {}]];
  args.value = JSON.stringify(examples[Number(exampleSelect.value) || 0][1], null, 2);
}
toolSelect.addEventListener("change", pickTool);
exampleSelect.addEventListener("change", pickExample);
pickTool();

$("[data-call]").addEventListener("click", async () => {
  const tool = registered.get(toolSelect.value);
  let input;
  try { input = JSON.parse(args.value || "{}"); } catch (e) { result.textContent = `The arguments aren't JSON: ${e.message}`; return; }
  const out = await tool.execute(input);
  const value = out.structuredContent ?? out.content?.[0]?.text;
  result.textContent = JSON.stringify(value, null, 2);
  if (log.querySelector(".fg-neutral-11")) log.innerHTML = "";
  const failed = value?.applied === false && !input.dryRun || value?.press?.errors?.length;
  log.insertAdjacentHTML("afterbegin", `<li class="p-3 rounded-sm ${failed ? "bg-danger-3" : "bg-neutral-3"} whitespace-pre-wrap">${esc(`${tool.name} ${JSON.stringify(input)}`)}</li>`);
});
