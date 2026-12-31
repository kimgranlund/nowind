#!/usr/bin/env node
// Writes the A2UI catalogs into packages/catalogs/dist/: a2ui.catalog.json, generated from the component contracts that name themselves for
// A2UI (packages/components/components/*.json, a2ui.name). Each component is a JSON Schema: id, component (its name), and its props,
// where a string or boolean may be a literal or a {path} into the surface's data model, children are component ids, and
// a component with an event takes an action ({name, context}). $defs also holds the message shapes the runtime accepts.
// After maison-ui's A2UI catalogs and the A2UI protocol's flat component form. a2ui.catalog.json names each contract by its path
// from the catalog (../../components/components/<n>.json), so it is for this repository; nowind.catalog.json embeds each contract,
// and nowind.catalog.runtime.json is its lean copy, which @nowind-ui/catalogs ships and runtime.mjs copies into packages/a2ui/dist/.
// Usage: node tooling/build/a2ui.mjs   (after editing a contract; check.mjs confirms the output matches)
import { writeFileSync, readFileSync, readdirSync, existsSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { componentTarget } from "./chooser.mjs";
import { loadContracts, loadPatterns, expandBlock } from "../checks/contracts.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const ref = (n) => ({ $ref: `#/$defs/${n}` });
const TYPES = {
  string: (p) => (p.pattern ? { anyOf: [{ type: "string", pattern: p.pattern }, ref("Path")] } : ref("DynamicString")),
  boolean: () => ref("DynamicBoolean"),
  enum: (p) => ({ enum: p.values }),
  icon: () => ({ type: "string", pattern: "^[a-z0-9-]+$", description: "A Phosphor icon name, without ph-." }),
  options: () => ({ type: "array", items: { type: "string" }, minItems: 1 }),
  children: () => ({ type: "array", items: ref("ComponentId") }),
  id: () => ({ type: "string" }),
  number: () => ref("DynamicNumber"),
  url: () => ({ ...ref("DynamicString"), description: "https, http, data or a relative path; anything else draws nothing." }),
  rows: () => ({ type: "array", items: { type: "array", items: { anyOf: [{ type: "string" }, { type: "object", required: ["child"], additionalProperties: false, properties: { child: ref("ComponentId") } }] } }, description: "Rows, each a list of cells in column order: a cell is text, or {\"child\": id} to hold a component (a checkbox, a badge)." }),
  items: (p) => {  // a list of objects, each with the contract's fields as literals (a label and an icon)
    const field = (f) => (f.type === "enum" ? { enum: f.values } : f.type === "icon" ? TYPES.icon() : f.type === "id" ? ref("ComponentId") : f.type === "numbers" ? { type: "array", items: { type: "number" } } : { type: f.type === "url" ? "string" : f.type });
    return { type: "array", minItems: 1, items: { type: "object", additionalProperties: false,
      properties: Object.fromEntries(Object.entries(p.fields).map(([k, f]) => [k, { ...field(f), description: f.description }])),
      required: Object.entries(p.fields).filter(([, f]) => f.required).map(([k]) => k) } };
  },
};

const components = {};
const contractsById = Object.fromEntries(loadContracts(root).map(({ contract }) => [contract.id, contract]));
const byIdName = (slug) => contractsById[slug]?.a2ui?.name || contractsById[slug]?.name || slug;
const files = {};
for (const { file, contract } of loadContracts(root)) {
  if (!contract.a2ui) continue;
  const name = contract.a2ui.name;
  files[name] = file.replace(/^packages\//, "../../");
  const properties = { id: ref("ComponentId"), component: { const: name } };
  const required = ["id", "component"];
  for (const [k, p] of Object.entries(contract.props)) {
    if (p.a2ui === "omit") continue;
    const binds = contract.a2ui.bind?.[k];
    const shape = binds === "tags" ? { anyOf: [{ type: "array", items: { type: "string" } }, ref("Path")] } : binds === "group" ? { anyOf: [{ type: "string" }, { type: "array", items: { type: "string" } }, ref("Path")] } : TYPES[p.type](p);
    properties[k] = { ...shape, description: (p.description + (binds ? " Bind it to a {path} and the surface writes what is entered back to the data model." : "")).trim() };
    if (p.default !== undefined) properties[k].default = p.default;
    if (p.required) required.push(k);
  }
  // An action only where the runtime sends one: a press (Button), following a link (Link) or Enter in a field (TextField,
  // its a2ui.action "enter", which the runtime reads: the lean catalog drops the events).
  // What a field holds reports through its binding.
  const SENDS = { press: "Sent when it is pressed.", navigate: "Sent instead of following the link when it is set.", submit: "Sent when Enter is pressed in it: give it the action of the form's button. Bind the value and read it in the action's context." };
  const fires = contract.a2ui.action === "enter" ? "submit" : ["press", "navigate"].find((ev) => ev in contract.events);
  if (fires) properties.action = { ...ref("Action"), description: SENDS[fires] };
  // When to pick something else: the alternatives the contract names, so an agent chooses the right component.
  const instead = (contract.alternatives || []).map(({ use, when }) => {
    const target = componentTarget(contractsById, use);
    return target?.a2ui ? ` If ${when}, use ${target.a2ui}.` : "";
  }).join("");
  components[name] = { type: "object", description: contract.description + instead, properties, required, additionalProperties: false };
}

// Patterns (packages/patterns/patterns/*.json): worked surfaces in the catalog's own names, for an agent to start from.
const patternDir = join(root, "packages", "patterns", "patterns");
const patterns = {};
for (const name of existsSync(patternDir) ? readdirSync(patternDir).filter((n) => n.endsWith(".json")).sort() : []) {
  const p = JSON.parse(readFileSync(join(patternDir, name), "utf8"));
  patterns[p.id] = { name: p.name, description: p.description, data: p.data || {}, components: p.tree.map(({ component, ...rest }) => ({ ...rest, component: byIdName(component) })) };
}

// Blocks (packages/patterns/blocks/*.json): whole sections of a page, with their embedded patterns expanded to the flat list a
// surface sends, and the patterns each is built from, so an agent drawing a page starts from a block.
const blockDir = join(root, "packages", "patterns", "blocks");
const blocks = {};
const allPatterns = loadPatterns(root);
for (const name of existsSync(blockDir) ? readdirSync(blockDir).filter((n) => n.endsWith(".json")).sort() : []) {
  const b = JSON.parse(readFileSync(join(blockDir, name), "utf8"));
  const { tree, data, problems } = expandBlock(b, allPatterns);
  if (problems.length) throw new Error(`packages/patterns/blocks/${name}: ${problems.join("; ")}`);
  const built = [...new Set(b.tree.filter((n) => n.pattern).map((n) => n.pattern))];
  blocks[b.id] = { name: b.name, description: b.description, patterns: built, data, components: tree.map(({ component, ...rest }) => ({ ...rest, component: byIdName(component) })) };
}

// Widgets (packages/patterns/widgets/*.json): glanceable cards at three sizes, one tree per size over one data model, each
// rooted in a Widget at that size, so an agent drawing a home-screen card starts from the size it has room for.
const widgetDir = join(root, "packages", "patterns", "widgets");
const widgets = {};
for (const name of existsSync(widgetDir) ? readdirSync(widgetDir).filter((n) => n.endsWith(".json")).sort() : []) {
  const w = JSON.parse(readFileSync(join(widgetDir, name), "utf8"));
  widgets[w.id] = { name: w.name, description: w.description, data: w.data || {},
    sizes: Object.fromEntries(Object.entries(w.sizes).map(([size, u]) => [size, { components: u.tree.map(({ component, ...rest }) => ({ ...rest, component: byIdName(component) })) }])) };
}

const catalog = {
  $schema: "https://json-schema.org/draft/2020-12/schema",
  $id: "urn:nowind:a2ui:catalog:v1",
  catalogId: "nowind",
  protocolVersion: "0.9",
  title: "Nowind A2UI catalog",
  generated: "tooling/build/a2ui.mjs from packages/components/components/*.json, packages/patterns/patterns/*.json, packages/patterns/blocks/*.json and packages/patterns/widgets/*.json",
  instructions: "Build a surface as a flat list of components, each with a unique id and a component name from this catalog; the one with id root is drawn first, and containers name their children by id. A string or boolean prop is a literal or {\"path\": \"/a/b\"} into the surface's data model; a bound field writes what is entered back to that path. A component with an action sends {name, context} when pressed (a field, at Enter), with each context value resolved from the data model. Use Card for a self-contained surface, Column and Row to arrange, Text for titles, body and supporting lines, and one primary Button per surface. Use the expanded components and data below for runnable A2UI. The editable trees in @nowind-ui/patterns use contract IDs and can embed patterns. Never pass a source tree as components. Node IDs are local to the surface. DOM IDs belong to the rendered document. patterns holds worked surfaces (components and starting data) for common tasks, and blocks whole sections of a page (a hero, a pricing section, an app shell, a dashboard) built from them, and widgets glanceable cards (weather, a metric, a calendar) at three sizes, small, medium and large, one surface per size: when the task matches one, start from it and change what differs.",
  components,
  patterns,
  blocks,
  widgets,
  contracts: files,
  $defs: {
    ComponentId: { type: "string", pattern: "^[A-Za-z0-9_-]+$" },
    Path: { type: "object", required: ["path"], properties: { path: { type: "string", pattern: "^/" } }, additionalProperties: false },
    DynamicString: { anyOf: [{ type: "string" }, ref("Path")] },
    DynamicBoolean: { anyOf: [{ type: "boolean" }, ref("Path")] },
    DynamicNumber: { anyOf: [{ type: "number" }, ref("Path")] },
    DynamicValue: { anyOf: [{ type: "string" }, { type: "number" }, { type: "boolean" }, ref("Path")] },
    Action: { type: "object", required: ["name"], properties: { name: { type: "string" }, context: { type: "object", additionalProperties: ref("DynamicValue") } }, additionalProperties: false },
    Message: {
      anyOf: [
        { type: "object", required: ["createSurface"], additionalProperties: false, properties: { createSurface: { type: "object", required: ["surfaceId"], additionalProperties: false, properties: { surfaceId: { type: "string" }, catalogId: { const: "nowind" } } } } },
        { type: "object", required: ["updateComponents"], additionalProperties: false, properties: { updateComponents: { type: "object", required: ["surfaceId", "components"], additionalProperties: false, properties: { surfaceId: { type: "string" }, components: { type: "array", items: { type: "object", required: ["id", "component"] } } } } } },
        { type: "object", required: ["updateDataModel"], additionalProperties: false, properties: { updateDataModel: { type: "object", required: ["surfaceId", "path", "value"], additionalProperties: false, properties: { surfaceId: { type: "string" }, path: { type: "string", pattern: "^/" }, value: {} } } } },
        { type: "object", required: ["deleteSurface"], additionalProperties: false, properties: { deleteSurface: { type: "object", required: ["surfaceId"], additionalProperties: false, properties: { surfaceId: { type: "string" } } } } },
      ],
    },
  },
};
const out = join(root, "packages", "catalogs", "dist");
mkdirSync(out, { recursive: true });
writeFileSync(join(out, "a2ui.catalog.json"), JSON.stringify(catalog, null, 2) + "\n");

// The catalog, each contract embedded in place of its file name, so the runtime loads it in one request.
const embedded = { ...catalog, contracts: Object.fromEntries(Object.entries(files).map(([name, file]) => [name, JSON.parse(readFileSync(join(out, file), "utf8"))])) };
writeFileSync(join(out, "nowind.catalog.json"), JSON.stringify(embedded) + "\n");

// The runtime catalog: only what drawing reads. The patterns, blocks, widgets and instructions are for an agent writing
// a surface, and a contract's docs (description, examples, don'ts, states, events, a11y, recipes) for a person.
const DOCS = ["description", "examples", "donts", "alternatives", "states", "events", "a11y", "recipes", "docs", "since"];
const strip = (v) => Array.isArray(v) ? v.map(strip) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).filter(([k, x]) => !(k === "description" && typeof x === "string")).map(([k, x]) => [k, strip(x)])) : v;
const { patterns: _p, blocks: _b, widgets: _w, instructions: _i, ...lean } = embedded;
lean.components = strip(lean.components);
lean.contracts = Object.fromEntries(Object.entries(embedded.contracts).map(([name, c]) => [name, strip(Object.fromEntries(Object.entries(c).filter(([k]) => !DOCS.includes(k))))]));
writeFileSync(join(out, "nowind.catalog.runtime.json"), JSON.stringify(lean) + "\n");
console.log(`packages/catalogs/dist: a2ui.catalog.json, nowind.catalog.json and nowind.catalog.runtime.json, ${Object.keys(components).length} components, ${Object.keys(patterns).length} patterns, ${Object.keys(blocks).length} blocks, ${Object.keys(widgets).length} widgets`);
