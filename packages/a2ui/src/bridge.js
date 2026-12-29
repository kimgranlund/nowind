// The WebMCP bridge: registers a Surface's tools with the page's model context (WebMCP), so an agent in the browser can
// read the surface, change it and follow it through the same catalog the surface draws from. Opt-in: nothing registers
// until a page calls bridge(surface), and with no model context it does nothing. Four tools, each named with a prefix:
//   {prefix}snapshot   the surface's id, its components and its data model
//   {prefix}query      components by id or by component type, or the data at a path
//   {prefix}act        A2UI messages (updateComponents, updateDataModel), or a press of a component's action; checked
//                      against the catalog and the surface's data path rules first, and with dryRun only checked
//   {prefix}subscribe  what changed since a cursor: data edits, actions and errors, in order
// The model context is navigator.modelContext or document.modelContext (drafts differ), or one passed as context, so a
// test can stand in for it. Every tool returns {content: [{type: "text", text}], structuredContent}, the MCP shape.
import { validate, entryOf } from "../../components/lib/schema.mjs";
import { dataUpdateErrors } from "../../components/lib/render.mjs";

const LOG = 200;  // the events subscribe keeps

/**
 * @typedef {import("./a2ui.js").Surface & { nodes: Map<string, any>, catalog: import("./a2ui.js").Catalog } & Required<import("./a2ui.js").SurfaceOptions>} Internals  what the bridge reads of a Surface past its public type
 * @param {Internals} surface
 * @param {import("./bridge.js").BridgeOptions} [options]
 */
export function bridge(surface, { context = globalThis.navigator?.modelContext ?? globalThis.document?.modelContext, prefix = "nowind_" } = {}) {
  if (!context?.registerTool) return { tools: [], events: () => [], dispose() {} };
  const log = [];
  let cursor = 0;
  const note = (kind, detail) => { log.push({ at: ++cursor, kind, ...detail }); if (log.length > LOG) log.shift(); };

  /** @returns {{ content: { type: "text", text: string }[], structuredContent: any }} */
  const reply = (value) => ({ content: [{ type: "text", text: JSON.stringify(value) }], structuredContent: value });
  const components = () => [...surface.nodes.values()];
  const check = (message) => {
    const errors = [];
    validate(message, surface.catalog.$defs.Message, "message", errors, "", surface.catalog);
    if (errors.length) return errors;
    for (const node of message.updateComponents?.components || []) {
      const schema = entryOf(surface.catalog.components, node.component);
      if (!schema) errors.push(`component ${node.id}: ${node.component} isn't in the catalog`);
      else validate(node, schema, `component ${node.id}`, errors, "", surface.catalog);
    }
    // The tests Surface.apply runs on a data update (a prototype's key, a root value that isn't an object of safe keys),
    // so act never reports applied what the surface refuses.
    if (message.updateDataModel) errors.push(...dataUpdateErrors(message.updateDataModel));
    return errors;
  };
  const pressable = (id) => {
    const node = surface.nodes.get(id);
    if (!node) return [`component ${id}: no such component on the surface`];
    if (!node.action?.name) return [`component ${id}: ${node.component} has no action`];
    return [];
  };
  const press = (id) => {
    const errors = pressable(id);
    if (errors.length) return errors;
    const node = surface.nodes.get(id);
    const context = Object.fromEntries(Object.entries(node.action.context || {}).map(([k, v]) => [k, surface.resolve(v)]));
    surface.onAction({ surfaceId: surface.id, componentId: id, name: node.action.name, context });
    return [];
  };

  /** @type {import("./bridge.js").BridgeTool[]} */
  const tools = [
    {
      name: `${prefix}snapshot`,
      description: "Read the Nowind A2UI surface: its id, every component (A2UI's flat form, with id and component type) and its data model.",
      inputSchema: { type: "object", properties: {} },
      execute: async () => reply({ surfaceId: surface.id, components: components(), data: surface.data, cursor }),
    },
    {
      name: `${prefix}query`,
      description: "Find components on the surface by id or by component type (Button, TextField…), or read the data model at a JSON pointer path such as /contact/name.",
      inputSchema: { type: "object", properties: { id: { type: "string" }, component: { type: "string" }, path: { type: "string" } } },
      /** @param {{ id?: string, component?: string, path?: string }} [input] */
      execute: async ({ id, component, path } = {}) => {
        if (path !== undefined) return reply({ path, value: surface.resolve({ path }) });
        return reply({ components: components().filter((n) => (id === undefined || n.id === id) && (component === undefined || n.component === component)) });
      },
    },
    {
      name: `${prefix}act`,
      description: "Change the surface with A2UI messages ({updateComponents: {surfaceId, components}} or {updateDataModel: {surfaceId, path, value}}), or press a component's action by its id. Every message is checked against the catalog first, and a data update against the surface's path rules (no __proto__, constructor or prototype key; a value at / must be an object, not a list, with no empty or prototype-named key): a message with errors is not applied. With dryRun, only check.",
      inputSchema: {
        type: "object",
        properties: { messages: { type: "array", items: { type: "object" } }, press: { type: "string" }, dryRun: { type: "boolean" } },
      },
      /** @param {{ messages?: import("./a2ui.js").Message[], press?: string, dryRun?: boolean }} [input] */
      execute: async ({ messages = [], press: id, dryRun = false } = {}) => {
        const results = messages.map((message) => ({ errors: check(message) }));
        const ok = results.every((r) => !r.errors.length);
        if (!dryRun && ok) for (const message of messages) surface.apply(message);
        const pressed = id === undefined ? [] : dryRun ? pressable(id) : ok ? press(id) : [`component ${id}: not pressed, since a message has errors`];
        return reply({ applied: !dryRun && ok, results, press: id === undefined ? undefined : { errors: pressed }, cursor });
      },
    },
    {
      name: `${prefix}subscribe`,
      description: "List what happened on the surface since a cursor (0 for everything kept): data edits, actions and errors, in order, with the cursor to pass next time.",
      inputSchema: { type: "object", properties: { since: { type: "number" } } },
      execute: async ({ since = 0 } = {}) => reply({ events: log.filter((e) => e.at > since), cursor }),
    },
  ];

  const abort = new AbortController();
  const handles = [];
  const unregister = () => { abort.abort(); handles.forEach((h, i) => { if (h?.unregister) h.unregister(); else context.unregisterTool?.(tools[i].name); }); };
  // If a tool can't register (a second bridge under the same prefix, say), the ones before it leave and the surface is
  // left as it was: the error goes to the caller, who has no handle to dispose.
  try { for (const tool of tools) handles.push(context.registerTool(tool, { signal: abort.signal })); }
  catch (e) { unregister(); throw e; }
  // Wrap the surface's callbacks so every data edit, action and error is logged, and the page's own still run.
  const own = { onData: surface.onData, onAction: surface.onAction, onError: surface.onError };
  surface.onData = (data) => { note("data", { data: structuredClone(data) }); own.onData.call(surface, data); };
  surface.onAction = (action) => { note("action", { action }); own.onAction.call(surface, action); };
  surface.onError = (errors) => { note("error", { errors }); own.onError.call(surface, errors); };
  return {
    tools,
    events: (since = 0) => log.filter((e) => e.at > since),
    dispose() {
      unregister();
      Object.assign(surface, own);
    },
  };
}
