// The playground agent: one chat answer, from the page's messages to the events it streams back. It reads no file, no
// environment and no request, so the two servers that hold a key run the same agent: the playground gateway on this machine
// (playground-gateway.mjs) and the studio's public server on Cloudflare (server/server.mjs).
import { validate, entryOf } from "../../packages/components/lib/schema.mjs";
import { childIds } from "../../packages/components/lib/render.mjs";
import { applyStep, escapeKey, composition } from "../../packages/a2ui/src/kernel.js";

// Reads one streamed provider turn (Anthropic Messages SSE): forwards text as it comes, and returns the turn's content
// blocks (thinking with its signature, text, tool calls with their parsed input) so a tool round can send them back. An
// error the provider sends partway comes back as error, beside what came before it. A tool call the length limit broke off
// is cut, and isn't in content: it can't be drawn, and the calls before it can.
async function readTurn(body, onText, onStart = async () => {}) {
  const blocks = [];
  let buffer = "", tokens = 0, stop = null, usage = {}, error = "", cut = null;
  const decoder = new TextDecoder();
  for await (const chunk of body) {
    buffer += decoder.decode(chunk, { stream: true });
    let nl;
    while ((nl = buffer.indexOf("\n")) >= 0) {
      const line = buffer.slice(0, nl).trim();
      buffer = buffer.slice(nl + 1);
      if (!line.startsWith("data:")) continue;
      let ev;
      try { ev = JSON.parse(line.slice(5)); } catch { continue; }
      if (ev.type === "message_start") { usage = ev.message?.usage || {}; await onStart(usage); }
      else if (ev.type === "content_block_start") blocks[ev.index] = { ...ev.content_block, _json: "" };
      else if (ev.type === "content_block_delta") {
        const b = blocks[ev.index], d = ev.delta;
        if (d.type === "text_delta") { b.text = (b.text || "") + d.text; onText(d.text); }
        else if (d.type === "thinking_delta") b.thinking = (b.thinking || "") + d.thinking;
        else if (d.type === "signature_delta") b.signature = (b.signature || "") + d.signature;
        else if (d.type === "input_json_delta") b._json += d.partial_json;
      } else if (ev.type === "message_delta") { if (ev.usage?.output_tokens) tokens = ev.usage.output_tokens; if (ev.delta?.stop_reason) stop = ev.delta.stop_reason; }
      else if (ev.type === "error") error = ev.error?.message || "provider error";
    }
  }
  const content = blocks.filter(Boolean).map(({ _json, ...b }) => {
    if (b.type === "tool_use") { try { b.input = JSON.parse(_json || (stop === "max_tokens" ? "" : "{}")); } catch { b.input = {}; if (stop === "max_tokens") cut = b; } }
    return b;
  });
  return { content: content.filter((b) => b !== cut), tokens, stop, usage, error, cut };
}
// The tool the agent draws with: a surface as a flat list of catalog components and its starting data.
function renderTool(catalog) {
  return {
    name: "render_ui",
    description: "Draw an interactive surface in the conversation with Nowind's A2UI catalog (in the context). Give a short surfaceId, the components as a flat list (each with an id and a component name; the one with id root is drawn first; containers name children by id), and data, the starting data model that {path} props bind to. Use it when a form, a choice or a small tool serves the user better than prose; keep the prose answer short around it.",
    input_schema: {
      type: "object",
      properties: {
        surfaceId: { type: "string", pattern: "^[a-z0-9-]+$" },
        components: { type: "array", minItems: 1, items: { type: "object", properties: { id: { type: "string" }, component: { type: "string", enum: Object.keys(catalog.components) } }, required: ["id", "component"] } },
        data: { type: "object", description: "The starting data model; a prop's {\"path\": \"/a/b\"} reads and writes data.a.b. Give every bound path a starting value (\"\" or false when empty)." },
      },
      required: ["surfaceId", "components"],
    },
  };
}

// The tool the agent changes a drawn surface with: only the components that change or are new, the ids it removes and
// the data that changes. The gateway merges them into the surface as last drawn (this turn, or as the page sends it in
// surfaces) and checks the whole result, so a small edit costs a small answer and leaves the rest exactly as it was.
function updateTool(catalog) {
  return {
    name: "update_ui",
    description: "Change a surface already drawn, without sending all of it again: give its surfaceId, the components that change or are new (each complete, with its id; a component with an id already on the surface replaces it), the ids to remove, and any data that changes. Change a container's children list when you add or remove its children. The merged surface is checked like render_ui's. Prefer it to render_ui for an edit to part of a surface.",
    input_schema: {
      type: "object",
      properties: {
        surfaceId: { type: "string", pattern: "^[a-z0-9-]+$" },
        components: { type: "array", items: { type: "object", properties: { id: { type: "string" }, component: { type: "string", enum: Object.keys(catalog.components) } }, required: ["id", "component"] } },
        remove: { type: "array", items: { type: "string" } },
        data: { type: "object", description: "Top-level data keys to set; each replaces that key's value." },
      },
      required: ["surfaceId"],
    },
  };
}
// What an update_ui call must look like before it can be merged; anything else goes back to the model as a problem.
export function updateShape(input) {
  const problems = [];
  if (!input || typeof input !== "object") return ["the input must be an object"];
  if (input.components !== undefined && (!Array.isArray(input.components) || input.components.some((c) => !c || typeof c !== "object" || typeof c.id !== "string"))) problems.push("components must be an array of components, each with a string id");
  if (input.remove !== undefined && (!Array.isArray(input.remove) || input.remove.some((id) => typeof id !== "string"))) problems.push("remove must be an array of ids");
  if (input.data !== undefined && (!input.data || typeof input.data !== "object" || Array.isArray(input.data))) problems.push("data must be an object");
  else for (const k of Object.keys(input.data || {})) if (!k || ["__proto__", "constructor", "prototype"].includes(k)) problems.push(`data key ${JSON.stringify(k)} isn't a key the data model can hold; name one top-level key (not empty, not __proto__, constructor or prototype) and give its whole value`);
  return problems;
}
// The surface an update_ui call makes: the base's components in their order, each replaced where the call gives it, the
// removed ones left out, new ones after; the base's data with the call's keys set.
export function mergeSurface(base, input) {
  // update_ui as kernel steps (packages/a2ui/src/kernel.js), so the studio edits a surface the way the CLI does: each
  // component given replaces its old self or is added, each id in remove leaves (and leaves its parents' children),
  // each data key is set. The whole result is checked after, by checkSurface.
  const gone = new Set(input.remove || []);
  const steps = [
    ...[...gone].filter((id) => base.components.some((c) => c.id === id)).map((id) => ({ op: "remove", args: { id } })),
    ...(input.components || []).filter((c) => !gone.has(c.id)).map((component) => ({ op: "put", args: { component } })),
    ...Object.entries(input.data || {}).map(([k, value]) => ({ op: "data", args: { path: `/${escapeKey(k)}`, value } })),  // a key with / or ~ is one segment, escaped
  ];
  let doc = { surfaceId: input.surfaceId, components: base.components, data: { ...(base.data || {}) } };
  for (const step of steps) {
    try { doc = applyStep(doc, step).doc; }
    catch (e) {
      if (step.op !== "put") throw e;  // updateShape lets through only removes and data keys the kernel takes
      doc = { ...doc, components: [...doc.components, step.args.component] };  // a component with no type: kept, so checkSurface names it
    }
  }
  return doc;
}

// A surface passes when every component is in the catalog and matches its schema, ids are unique, root exists, every
// child id names a component, and it keeps the kernel's composition rules (composition in packages/a2ui/src/kernel.js).
export function checkSurface(input, catalog) {
  const problems = [];
  if (!input || !Array.isArray(input.components)) return ["components must be an array"];
  if (typeof input.surfaceId !== "string" || !/^[a-z0-9-]+$/.test(input.surfaceId)) problems.push("surfaceId must be lowercase letters, digits and hyphens");
  const ids = new Set();
  for (const c of input.components) {
    if (ids.has(c.id)) problems.push(`id ${c.id} is used twice`);
    ids.add(c.id);
    const schema = entryOf(catalog.components, c.component);
    if (!schema) { problems.push(`${c.id}: ${c.component} isn't in the catalog (use one of ${Object.keys(catalog.components).join(", ")})`); continue; }
    validate(c, schema, c.id, problems, "", catalog);
  }
  if (!ids.has("root")) problems.push("no component has id root");
  for (const c of input.components) for (const child of childIds(c)) if (!ids.has(child)) problems.push(`${c.id}: child ${child} isn't a component`);
  if (input.data !== undefined && (typeof input.data !== "object" || Array.isArray(input.data))) problems.push("data must be an object");
  // The composition rules (the shell, the page model, tables, the navbar, Stats, charts, titles, bound data): the
  // kernel's lint step, so nowind-surface --lint and run(…, {lint: true}) apply the ones the studio does.
  problems.push(...composition(input));
  return problems;
}

const toMessages = ({ surfaceId, components, data }) => [
  { createSurface: { surfaceId, catalogId: "nowind" } },
  ...Object.entries(data || {}).map(([k, value]) => ({ updateDataModel: { surfaceId, path: `/${escapeKey(k)}`, value } })),
  { updateComponents: { surfaceId, components } },
];
// A context source as text: its files (texts, in the source's order) in the projection it names, under its instructions,
// cut at maxChars.
export function projectSource(source, texts) {
  let text;
  if (source.projection === "classes") {
    // The numeric spacing scale (p-4, h-9, gap-2.5) is one rule, not 1,400 lines: say it once.
    // Only the prefixes utilities.mjs writes on the numeric scale (NUM), so no other class ending in a number joins them.
    const NUMERIC = /^(-?m[trblxyse]?|p[trblxyse]?|gap(-[xy])?|space-y|h|w|size|min-[wh]|max-[wh]|inset|top|bottom|start|end|scroll-[mp]t)-(px|\d+(\.5)?)$/;
    const numeric = (c) => NUMERIC.test(c.class) && /var\(--spacing\)|\b1px\b/.test(c.declares);
    text = texts.flatMap((t) => {
      const all = JSON.parse(t).classes;
      const steps = [...new Set(all.filter(numeric).map((c) => c.class.match(/-(px|[\d.]+)$/)[1]))];
      const pres = [...new Set(all.filter(numeric).map((c) => c.class.replace(/-(px|[\d.]+)$/, "")))];
      return ["Default pack: core. A role label describes meaning. Load core first, then add only the optional packs used. The recipe btn needs pack=recipes.",
        `Numeric spacing (Tailwind's): ${pres.join(" ")} take -N for N in ${steps.join(", ")}; each is N × --spacing (a quarter of the base size), px is 1px; p-N also sets --_inset, size-N sets width and height, -m*-N is negative.`,
        ...all.filter((c) => !numeric(c)).map((c) => `.${c.class}${c.role ? " (role)" : ""}${c.role || (c.pack && c.pack !== "core") ? " pack=" + (c.pack ?? "core") : ""} { ${c.declares} }`)];
    }).join("\n");
  } else if (source.projection === "components") {
    text = texts.flatMap((t) => {
      const m = JSON.parse(t);
      return ["components", "patterns", "blocks"].flatMap((kind) => (m[kind] || []).map((x) => [
        `## ${x.name} (${kind.slice(0, -1)}, ${x.slug})`,
        x.summary,
        x.components ? `Built from: ${[...x.components, ...(x.patterns || [])].join(", ")}` : "",
        `Use: ${x.use.join(" ")}`,
        `Avoid: ${x.avoid.join(" ")}`,
        `Classes: ${x.classes.join(" ")}`,
      ].filter(Boolean).join("\n")));
    }).join("\n\n");
  } else if (source.projection === "catalog") {
    // The A2UI catalog in short: each component's description and props on a line or two, then each pattern and block as
    // the components and data it opens with, so the whole catalog fits where its JSON Schema would be cut.
    const shape = (sch) => {
      if (!sch) return "any";
      if (sch.enum) return sch.enum.join("|");
      if (sch.$ref) return { "#/$defs/DynamicString": "text", "#/$defs/DynamicBoolean": "bool", "#/$defs/DynamicNumber": "number", "#/$defs/ComponentId": "id", "#/$defs/Action": "action" }[sch.$ref] || sch.$ref.split("/").pop();
      if (sch.anyOf) return sch.anyOf.map(shape).join(" or ");
      if (sch.type === "array") return sch.items?.type === "object" ? `[{${Object.entries(sch.items.properties).map(([k, v]) => `${k}${(sch.items.required || []).includes(k) ? "" : "?"}: ${shape(v)}`).join(", ")}}]` : `[${shape(sch.items)}]`;
      return sch.type || "any";
    };
    text = texts.flatMap((t) => {
      const c = JSON.parse(t);
      const comps = Object.entries(c.components).map(([name, sch]) => `${name}: ${sch.description}\n  props: ${Object.entries(sch.properties).filter(([k]) => !["id", "component"].includes(k)).map(([k, v]) => `${k}${sch.required.includes(k) ? "" : "?"}: ${shape(v)}`).join("; ")}`);
      const pats = Object.entries(c.patterns || {}).map(([id, p]) => `${p.name} (${id}): ${p.description}\n  data: ${JSON.stringify(p.data)}\n  components: ${JSON.stringify(p.components)}`);
      const blocks = Object.entries(c.blocks || {}).map(([id, b]) => `${b.name} (${id}): ${b.description}${b.patterns.length ? ` Built from: ${b.patterns.join(", ")}.` : ""}\n  data: ${JSON.stringify(b.data)}\n  components: ${JSON.stringify(b.components)}`);
      const widgets = Object.entries(c.widgets || {}).map(([id, w]) => `${w.name} (${id}): ${w.description}\n  data: ${JSON.stringify(w.data)}${Object.entries(w.sizes).map(([size, u]) => `\n  ${size}: ${JSON.stringify(u.components)}`).join("")}`);
      return [c.instructions, "# Components", ...comps, "# Patterns", ...pats, "# Blocks", ...blocks, "# Widgets (one surface per size; draw the size asked for)", ...widgets];
    }).join("\n");
  } else if (source.projection === "json") {
    text = texts.map((t, i) => `// ${source.files[i]}\n${JSON.stringify(JSON.parse(t))}`).join("\n\n");
  } else {
    text = texts.join("\n\n");
  }
  const cut = text.length > source.maxChars;
  return { text: `${source.instructions}\n\n${cut ? text.slice(0, source.maxChars) + "\n[cut at maxChars]" : text}`, cut };
}

// Answers the conversation: sends the events a page draws ({type: "step" | "delta" | "ui" | "complete" | "error"}) as they
// happen, and resolves when the answer ended. A step is {id, label, status: running|done|failed, time, brief, detail}: what
// it did, how long it took, a phrase for the trace's one-line summary, and the facts behind its row, one a line. With the
// session's A2UI source among sources the agent draws with render_ui, and with update_ui when shown holds the surfaces the
// page shows; each drawing is checked against the catalog, and problems go back to the model, up to the session's maxRounds.
//   readSource(source) → { text, cut }     a context source as text (projectSource)
//   readCatalog()      → the A2UI catalog
//   budget             the public server's: before(request) → "" or why no call is made, started(usage) once the
//                      provider has read it, after(usage | null) once it ended, and
//                      excuse, what a visitor reads in place of the provider's own words
export async function answer({ session, preamble, provider, model, thinking, messages, sources, shown, key, headers = {}, signal, send, readSource, readCatalog, budget = null, fetch = globalThis.fetch }) {
  const started = Date.now();
  const blocks = [{ type: "text", text: preamble }];
  const read = [], cuts = [];
  for (const s of sources) {
    const { text, cut } = await readSource(s);
    blocks.push({ type: "text", text: `# Context: ${s.label}\n\n${text}` });
    read.push(`${s.label}: ${text.length.toLocaleString("en")} characters${cut ? `, cut at ${s.maxChars.toLocaleString("en")}` : ""}`);
    if (cut) cuts.push(s.label);
  }
  // An error in the provider's own words says whose they are.
  const theirs = (yes) => (yes ? { code: "provider" } : {});
  const n = (k, one, many = `${one}s`) => `${k.toLocaleString("en")} ${k === 1 ? one : many}`;
  // A time under a tenth of a second reads in milliseconds, so a quick step says it ran (12 ms), not 0.0 s; under a
  // millisecond it says so, not 0 ms.
  const secs = (t) => { const ms = Date.now() - t; return ms < 1 ? "under 1 ms" : ms < 100 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`; };
  // Each step says what it did (label), its time, a phrase for the trace's one-line summary (brief) and, behind
  // the row, what it read, produced or found (detail, one fact a line).
  if (sources.length) send({ type: "step", id: "context", label: `Read ${n(sources.length, "context source")}${cuts.length ? `; ${cuts.join(", ")} cut to fit` : ""}`, status: "done", time: secs(started), brief: `read ${n(sources.length, "source")}`, detail: read.join("\n") });
  blocks[blocks.length - 1].cache_control = { type: "ephemeral" };
  // The A2UI tool is offered while the session's catalog source is attached: the agent can then draw surfaces.
  const ui = session.a2ui && sources.some((s) => s.id === session.a2ui.source) ? await readCatalog() : null;
  // The surfaces update_ui can change: those the page says it shows (the studio's frame), then each drawn in this
  // turn. The tool is offered only to a page that sends its surfaces.
  const known = new Map(Object.entries(shown && typeof shown === "object" ? shown : {})
    .filter(([id, v]) => /^[a-z0-9-]+$/.test(id) && Array.isArray(v?.components) && v.components.every((c) => c && typeof c.id === "string")).map(([id, v]) => [id, { components: v.components, data: v.data && typeof v.data === "object" ? v.data : {} }]));
  const tools = ui ? [renderTool(ui), ...(known.size ? [updateTool(ui)] : [])] : undefined;
  const convo = [...messages];
  let tokens = 0, surfaces = 0, spoke = false, lastFailed = false, unfinished = false, failed = false, pending = false, cutOff = false;
  const rounds = ui ? session.a2ui.maxRounds : 1;
  for (let round = 0; round < rounds; round++) {
    // Step copy: what is happening while it runs, what happened when done; the model sits in the detail column.
    const doing = lastFailed ? "Fixing the surface" : unfinished ? "Drawing the rest" : round > 0 ? "Writing the follow-up" : thinking.value === "off" ? "Writing the reply" : "Thinking";
    const roundStarted = Date.now();
    send({ type: "step", id: `model-${round}`, label: doing, status: "running", time: "", brief: doing.toLowerCase() });
    const request = { ...provider.request, ...thinking.request, model: model.upstreamModel, system: blocks, messages: convo, ...(tools ? { tools } : {}) };
    // The public server counts what a call may cost before it is made, and what it did cost after; over its limit, no call.
    const stopped = budget ? await budget.before(request) : "";
    if (stopped) {
      send({ type: "step", id: `model-${round}`, label: "Stopped at the limit", status: "failed", time: secs(roundStarted), brief: "stopped" });
      send({ type: "error", code: "limit", message: stopped });
      failed = true;
      break;
    }
    const upstream = await fetch(provider.endpoint, {
      method: "POST", signal,
      headers: { "content-type": "application/json", "x-api-key": key, ...provider.headers, ...headers },
      body: JSON.stringify(request),
    });
    if (!upstream.ok) {
      const detail = await upstream.text();
      let message = `${upstream.status} from the provider`;
      try { message = JSON.parse(detail).error?.message || message; } catch {}
      if (budget) { await budget.after(null); message = budget.excuse; }
      send({ type: "step", id: `model-${round}`, label: `${model.label} didn't answer`, status: "failed", time: secs(roundStarted), brief: "no answer", detail: budget ? "" : `${upstream.status} from the provider: ${message}` });
      send({ type: "error", message, ...theirs(!budget) });
      failed = true;
      break;
    }
    let first = true;
    const turn = await readTurn(upstream.body, (t) => { send({ type: "delta", text: (first && spoke ? "\n\n" : "") + t }); first = false; spoke = true; }, budget?.started);
    if (budget && turn.stop && !turn.error) await budget.after({ ...turn.usage, output_tokens: turn.tokens });
    if (budget && turn.error) turn.error = budget.excuse;
    tokens += turn.tokens;
    const calls = turn.content.filter((b) => b.type === "tool_use");
    // The step is named by what the round produced: words, a surface to draw, or both.
    const words = turn.content.filter((b) => b.type === "text").map((b) => b.text).join(" ").split(/\s+/).filter(Boolean).length;
    const thought = turn.content.filter((b) => b.type === "thinking").map((b) => b.thinking).join(" ").split(/\s+/).filter(Boolean).length;
    const drew = calls.filter((c) => c.name === "render_ui" || c.name === "update_ui").map((c) => c.input?.surfaceId).filter(Boolean);
    const wrote = words ? (round > 0 && !lastFailed ? `Followed up in ${n(words, "word")}` : `Wrote ${n(words, "word")}`) : "";
    // Up to two surfaces are named in the row; more are counted there and named behind it.
    const planned = drew.length ? `${lastFailed ? "revised" : "planned"} ${drew.length > 2 ? n(drew.length, "drawing") : drew.join(", ")}` : "";
    unfinished = turn.stop === "max_tokens" && calls.length > 0;
    // A turn that reached the length limit after a finished drawing goes on: what is finished is drawn, and the agent
    // draws the rest in the next round. One the provider broke off, or that reached the limit with nothing to show for it
    // (one surface half drawn, or only thinking), failed: the page is told why, and no complete follows.
    const broke = turn.error || (!turn.stop ? "The answer broke off before it was finished." : turn.stop === "refusal" ? "The model declined to answer this." : turn.stop !== "max_tokens" || calls.length ? "" : turn.cut ? "The answer reached its length limit before its drawing was finished, so the drawing isn't shown." : words ? "" : "The answer reached its length limit while it was still thinking.");
    const did = [wrote, planned].filter(Boolean).join(", then ") || (broke ? "Stopped before it finished" : "Finished without text");
    const u = turn.usage || {}, cached = u.cache_read_input_tokens || 0, input = (u.input_tokens || 0) + cached + (u.cache_creation_input_tokens || 0);
    send({ type: "step", id: `model-${round}`, label: did[0].toUpperCase() + did.slice(1), status: broke ? "failed" : "done", time: secs(roundStarted), brief: broke ? "stopped early" : wrote.toLowerCase(), detail: [
      `${model.label}, thinking ${thinking.label.replace(/^Thinking:\s*/i, "").toLowerCase()}${thought ? `: thought ${n(thought, "word")} first` : ""}`,
      input ? `Read ${n(input, "token")} of input${cached ? `, ${Math.round((cached / input) * 100)}% from the cache` : ""}` : "",
      drew.length > 2 ? `${lastFailed ? "Revised" : "Planned"} ${drew.join(", ")}` : "",
      `Wrote ${n(turn.tokens, "token")}`,
      turn.error ? `Stopped by an error: ${turn.error}` : { tool_use: "Stopped to draw a surface", end_turn: "Stopped at the end of its answer", max_tokens: `Stopped at the token limit${unfinished && round + 1 < rounds ? "; the next step draws the rest" : ""}` }[turn.stop] || (turn.stop ? `Stopped: ${turn.stop}` : ""),
    ].filter(Boolean).join("\n") });
    if (broke) { send({ type: "error", message: broke, ...theirs(!budget && turn.error) }); failed = true; break; }
    pending = (turn.stop === "tool_use" || unfinished) && calls.length > 0;
    // Words the limit cut off are an answer, but not all of it: complete says so.
    cutOff = turn.stop === "max_tokens" && !pending;
    if (!pending) break;
    const results = [];
    for (const call of calls) {
      const checked = Date.now();
      const update = call.name === "update_ui";
      const base = update ? known.get(call.input?.surfaceId) : null;
      const shape = update ? updateShape(call.input) : [];
      const surface = update ? (base && !shape.length ? mergeSurface(base, call.input) : null) : call.input;
      const problems = call.name === "render_ui" ? checkSurface(call.input, ui)
        : update ? (shape.length ? shape : base ? checkSurface(surface, ui) : [`surface ${call.input?.surfaceId} isn't drawn on this page; draw it with render_ui first`])
        : [`no tool ${call.name}`];
      if (problems.length) {
        send({ type: "step", id: `ui-${call.id}`, label: `${call.input?.surfaceId || "The surface"} failed the catalog check`, status: "failed", time: secs(checked), brief: `${n(problems.length, "problem")} to fix`, detail: problems.slice(0, 12).join("\n") });
        results.push({ type: "tool_result", tool_use_id: call.id, is_error: true, content: `The surface didn't pass the catalog. Fix these and call ${call.name} again:\n- ${problems.slice(0, 12).join("\n- ")}` });
      } else {
        surfaces++;
        // Each kind once, with its count when it repeats (TextField ×2), so the names add up to the total.
        known.set(surface.surfaceId, { components: surface.components, data: surface.data || {} });
        const counts = surface.components.reduce((m, c) => m.set(c.component, (m.get(c.component) || 0) + 1), new Map());
        const kinds = [...counts].map(([k, c]) => (c > 1 ? `${k} ×${c}` : k));
        const bound = [];
        const walk = (v) => { if (v && typeof v === "object") { if (typeof v.path === "string" && Object.keys(v).length === 1) bound.push(v.path); else Object.values(v).forEach(walk); } };
        surface.components.forEach(walk);
        const edit = update ? `Changed ${n((call.input.components || []).length, "component")}${call.input.remove?.length ? `, removed ${call.input.remove.length}` : ""}` : "";
        send({ type: "step", id: `ui-${call.id}`, label: `${update ? "Updated" : "Drew"} ${surface.surfaceId}`, status: "done", time: secs(checked), brief: `${update ? "updated" : "drew"} ${surface.surfaceId}`, detail: [
          ...(edit ? [edit] : []),
          `${n(surface.components.length, "component")}: ${kinds.join(", ")}`,
          bound.length ? `Binds ${[...new Set(bound)].join(", ")}` : "Binds no data",
          "Passed the catalog check",
        ].join("\n") });
        send({ type: "ui", surfaceId: surface.surfaceId, messages: toMessages(surface), ...(update ? { update: true } : {}) });
        results.push({ type: "tool_result", tool_use_id: call.id, content: `${update ? "Updated" : "Drew"} surface ${surface.surfaceId}. The user sees it now; when they press a button its action comes back as their next message.` });
      }
    }
    lastFailed = results.some((r) => r.is_error);
    if (unfinished) results.push({ type: "text", text: `Your last answer reached its length limit${turn.cut ? " partway through a drawing, which was dropped" : ""}. The drawings that passed are kept. Draw what is still missing, one drawing after another, and don't draw again what is kept. If nothing is missing, finish your answer.` });
    // A thought the limit broke off before its signature, or words before their first letter, can't be sent back.
    const said = unfinished ? turn.content.filter((b) => (b.type === "thinking" ? b.signature : b.type !== "text" || b.text)) : turn.content;
    convo.push({ role: "assistant", content: said }, { role: "user", content: results });
  }
  if (pending && !failed) send({ type: "error", message: lastFailed ? "The surface still didn't pass the catalog after the last try." : "The answer ran out of rounds before it finished." });
  const duration = (Date.now() - started) / 1000;
  if (!failed) send({ type: "complete", tokens, duration, surfaces, ...(cutOff ? { cut: true } : {}) });
}
