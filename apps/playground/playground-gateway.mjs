// The playground gateway: serves /api/playground/{project}/config, /context and /chat for the demos in apps/playground,
// after maison-ui's chat gateway. A project is a folder with session.json, which names its gateway and context files.
// The key stays here: it comes from the environment variable the gateway file names, or from .env at the repository
// root. The browser sends only a model, a thinking level, the messages and context source ids; the gateway builds the
// system prompt from the context file and streams the answer back as JSON lines: {type: "step" | "delta" | "ui" | "complete" | "error"}.
// A step is {id, label, status: running|done|failed, time, brief, detail}: what it did, how long it took, a phrase for the
// trace's one-line summary, and the facts behind its row, one a line.
// When the session's A2UI catalog source is attached, the agent gets a render_ui tool: each call is checked against the
// catalog (problems go back to the model to fix, up to maxRounds), and a surface that passes is streamed as {type: "ui"}.
import { readFile, stat } from "node:fs/promises";
import { existsSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { validate } from "../../packages/components/lib/schema.mjs";
import { childIds } from "../../packages/components/lib/render.mjs";
import { applyStep, escapeKey, composition } from "../../packages/a2ui/src/kernel.js";

const ROUTE = /^\/api\/playground\/([a-z0-9-]+)\/(config|context|chat)$/;

// Reads one streamed provider turn (Anthropic Messages SSE): forwards text as it comes, and returns the turn's content
// blocks (thinking with its signature, text, tool calls with their parsed input) so a tool round can send them back. An
// error the provider sends partway comes back as error, beside what came before it.
async function readTurn(body, onText) {
  const blocks = [];
  let buffer = "", tokens = 0, stop = null, usage = {}, error = "";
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
      if (ev.type === "message_start") usage = ev.message?.usage || {};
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
    if (b.type === "tool_use") { try { b.input = JSON.parse(_json || "{}"); } catch { b.input = {}; } }
    return b;
  });
  return { content, tokens, stop, usage, error };
}

const catalogs = new Map();
// Read again when the file changes, so a regenerated catalog reaches the agent without restarting the server.
async function loadCatalog(path) {
  const { mtimeMs } = await stat(path);
  const hit = catalogs.get(path);
  if (!hit || hit.mtimeMs !== mtimeMs) catalogs.set(path, { mtimeMs, catalog: JSON.parse(await readFile(path, "utf8")) });
  return catalogs.get(path).catalog;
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
    const schema = catalog.components[c.component];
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

export function createPlaygroundGateway(root) {
  const env = () => {
    const file = join(root, ".env");
    const vars = { ...process.env };
    if (existsSync(file)) {
      for (const line of readFileSync(file, "utf8").split("\n")) {
        const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
        if (m && !(m[1] in process.env)) vars[m[1]] = m[2].replace(/^["']|["']$/g, "");
      }
    }
    return vars;
  };

  const load = async (project) => {
    const dir = join(root, "apps", "playground", project);
    const session = JSON.parse(await readFile(join(dir, "session.json"), "utf8"));
    const gateway = JSON.parse(await readFile(join(dir, session.connection.gateway), "utf8"));
    const context = JSON.parse(await readFile(join(dir, session.connection.context), "utf8"));
    return { session, gateway, context };
  };

  const project = async (source) => {
    const texts = await Promise.all(source.files.map((f) => readFile(join(root, f), "utf8")));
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
        return [`Numeric spacing (Tailwind's): ${pres.join(" ")} take -N for N in ${steps.join(", ")}; each is N × --spacing (a quarter of the base size), px is 1px; p-N also sets --_inset, size-N sets width and height, -m*-N is negative.`,
          ...all.filter((c) => !numeric(c)).map((c) => `.${c.class}${c.role ? " (role)" : ""} { ${c.declares} }`)];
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
  };

  const json = (res, status, body) => {
    res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
    res.end(JSON.stringify(body));
  };

  const readBody = (req, limit) => new Promise((resolve, reject) => {
    let size = 0;
    const parts = [];
    req.on("data", (c) => { size += c.length; if (size > limit) { reject(new Error("too large")); req.destroy(); } else parts.push(c); });
    req.on("end", () => resolve(Buffer.concat(parts).toString("utf8")));
    req.on("error", reject);
  });

  return async function handle(req, res) {
    const url = new URL(req.url ?? "/", "http://localhost");
    const m = url.pathname.match(ROUTE);
    if (!m) return false;
    let cfg;
    try { cfg = await load(m[1]); } catch { json(res, 404, { error: `no playground project ${m[1]}` }); return true; }
    const { session, gateway, context } = cfg;
    const provider = (id) => gateway.providers.find((p) => p.id === id);

    if (m[2] === "config" && req.method === "GET") {
      const vars = env();
      json(res, 200, {
        defaults: gateway.defaults,
        hasKey: gateway.providers.every((p) => !!vars[p.keyVariable]),
        models: gateway.models.map((x) => ({ value: x.value, label: x.label, thinkingOptions: x.thinkingOptions.map(({ value, label }) => ({ value, label })) })),
        sources: context.sources.map(({ id, label, type }) => ({ id, label, type })),
      });
      return true;
    }

    if (m[2] === "context" && req.method === "GET") {
      const source = context.sources.find((s) => s.id === url.searchParams.get("source"));
      if (!source) { json(res, 404, { error: "no such source" }); return true; }
      const { text, cut } = await project(source);
      json(res, 200, { id: source.id, label: source.label, characters: text.length, cut, text });
      return true;
    }

    if (m[2] === "chat" && req.method === "POST") {
      let body;
      try { body = JSON.parse(await readBody(req, gateway.limits.maxRequestBytes)); } catch { json(res, 400, { error: "bad request" }); return true; }
      const model = gateway.models.find((x) => x.value === body.model);
      const thinking = model?.thinkingOptions.find((t) => t.value === body.thinking);
      const messages = Array.isArray(body.messages) ? body.messages : [];
      const ids = Array.isArray(body.context?.sources) ? body.context.sources : [];
      if (!model || !thinking) { json(res, 400, { error: "unknown model or thinking level" }); return true; }
      if (!messages.length || messages.length > gateway.limits.maxMessages
        || messages.some((x) => !["user", "assistant"].includes(x.role) || typeof x.content !== "string" || x.content.length > gateway.limits.maxMessageChars)) {
        json(res, 400, { error: "messages must be user and assistant turns of text, within the limits" }); return true;
      }
      const sources = ids.map((id) => context.sources.find((s) => s.id === id)).filter(Boolean);
      const p = provider(model.provider);
      const vars = env();
      const key = vars[p.keyVariable];
      const extra = Object.fromEntries(Object.entries(p.environmentHeaders || {}).filter(([, v]) => vars[v]).map(([h, v]) => [h, vars[v]]));
      if (!key) { json(res, 503, { error: "no key", code: "no-key" }); return true; }

      res.writeHead(200, { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" });
      const send = (e) => res.write(JSON.stringify(e) + "\n");
      const started = Date.now();
      const ac = new AbortController();
      const timer = setTimeout(() => ac.abort("timeout"), gateway.limits.timeoutMs);
      res.on("close", () => ac.abort("closed"));
      try {
        const blocks = [{ type: "text", text: context.preamble }];
        const read = [], cuts = [];
        for (const s of sources) {
          const { text, cut } = await project(s);
          blocks.push({ type: "text", text: `# Context: ${s.label}\n\n${text}` });
          read.push(`${s.label}: ${text.length.toLocaleString("en")} characters${cut ? `, cut at ${s.maxChars.toLocaleString("en")}` : ""}`);
          if (cut) cuts.push(s.label);
        }
        const n = (k, one, many = `${one}s`) => `${k.toLocaleString("en")} ${k === 1 ? one : many}`;
        // A time under a tenth of a second reads in milliseconds, so a quick step says it ran (12 ms), not 0.0 s; under a
        // millisecond it says so, not 0 ms.
        const secs = (t) => { const ms = Date.now() - t; return ms < 1 ? "under 1 ms" : ms < 100 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`; };
        // Each step says what it did (label), its time, a phrase for the trace's one-line summary (brief) and, behind
        // the row, what it read, produced or found (detail, one fact a line).
        if (sources.length) send({ type: "step", id: "context", label: `Read ${n(sources.length, "context source")}${cuts.length ? `; ${cuts.join(", ")} cut to fit` : ""}`, status: "done", time: secs(started), brief: `read ${n(sources.length, "source")}`, detail: read.join("\n") });
        blocks[blocks.length - 1].cache_control = { type: "ephemeral" };
        // The A2UI tool is offered while the session's catalog source is attached: the agent can then draw surfaces.
        const ui = session.a2ui && sources.some((s) => s.id === session.a2ui.source) ? await loadCatalog(join(root, "apps", "playground", m[1], session.a2ui.catalog)) : null;
        // The surfaces update_ui can change: those the page says it shows (the studio's frame), then each drawn in this
        // turn. The tool is offered only to a page that sends its surfaces.
        const known = new Map(Object.entries(body.surfaces && typeof body.surfaces === "object" ? body.surfaces : {})
          .filter(([id, v]) => /^[a-z0-9-]+$/.test(id) && Array.isArray(v?.components) && v.components.every((c) => c && typeof c.id === "string")).map(([id, v]) => [id, { components: v.components, data: v.data && typeof v.data === "object" ? v.data : {} }]));
        const tools = ui ? [renderTool(ui), ...(known.size ? [updateTool(ui)] : [])] : undefined;
        const convo = [...messages];
        let tokens = 0, surfaces = 0, spoke = false, lastFailed = false, failed = false, pending = false;
        for (let round = 0; round < (ui ? session.a2ui.maxRounds : 1); round++) {
          // Step copy: what is happening while it runs, what happened when done; the model sits in the detail column.
          const doing = lastFailed ? "Fixing the surface" : round > 0 ? "Writing the follow-up" : thinking.value === "off" ? "Writing the reply" : "Thinking";
          const roundStarted = Date.now();
          send({ type: "step", id: `model-${round}`, label: doing, status: "running", time: "", brief: doing.toLowerCase() });
          const request = { ...p.request, ...thinking.request, model: model.upstreamModel, system: blocks, messages: convo, ...(tools ? { tools } : {}) };
          const upstream = await fetch(p.endpoint, {
            method: "POST", signal: ac.signal,
            headers: { "content-type": "application/json", "x-api-key": key, ...p.headers, ...extra },
            body: JSON.stringify(request),
          });
          if (!upstream.ok) {
            const detail = await upstream.text();
            let message = `${upstream.status} from the provider`;
            try { message = JSON.parse(detail).error?.message || message; } catch {}
            send({ type: "step", id: `model-${round}`, label: `${model.label} didn't answer`, status: "failed", time: secs(roundStarted), brief: "no answer", detail: `${upstream.status} from the provider: ${message}` });
            send({ type: "error", message });
            failed = true;
            break;
          }
          let first = true;
          const turn = await readTurn(upstream.body, (t) => { send({ type: "delta", text: (first && spoke ? "\n\n" : "") + t }); first = false; spoke = true; });
          tokens += turn.tokens;
          const calls = turn.content.filter((b) => b.type === "tool_use");
          // The step is named by what the round produced: words, a surface to draw, or both.
          const words = turn.content.filter((b) => b.type === "text").map((b) => b.text).join(" ").split(/\s+/).filter(Boolean).length;
          const thought = turn.content.filter((b) => b.type === "thinking").map((b) => b.thinking).join(" ").split(/\s+/).filter(Boolean).length;
          const drew = calls.filter((c) => c.name === "render_ui" || c.name === "update_ui").map((c) => c.input?.surfaceId).filter(Boolean);
          const wrote = words ? (round > 0 && !lastFailed ? `Followed up in ${n(words, "word")}` : `Wrote ${n(words, "word")}`) : "";
          const planned = drew.length ? (lastFailed ? `revised ${drew.join(", ")}` : `planned ${drew.join(", ")}`) : "";
          // A turn the provider broke off, or one that reached the length limit with nothing to show for it (a surface half
          // drawn, or only thinking), failed: the page is told why, and no complete follows.
          const broke = turn.error || (turn.stop !== "max_tokens" ? "" : calls.length ? "The answer reached its length limit before its drawing was finished, so the drawing isn't shown." : words ? "" : "The answer reached its length limit while it was still thinking.");
          const did = [wrote, planned].filter(Boolean).join(", then ") || (broke ? "Stopped before it finished" : "Finished without text");
          const u = turn.usage || {}, cached = u.cache_read_input_tokens || 0, input = (u.input_tokens || 0) + cached + (u.cache_creation_input_tokens || 0);
          send({ type: "step", id: `model-${round}`, label: did[0].toUpperCase() + did.slice(1), status: broke ? "failed" : "done", time: secs(roundStarted), brief: broke ? "stopped early" : wrote.toLowerCase(), detail: [
            `${model.label}, thinking ${thinking.label.replace(/^Thinking:\s*/i, "").toLowerCase()}${thought ? `: thought ${n(thought, "word")} first` : ""}`,
            input ? `Read ${n(input, "token")} of input${cached ? `, ${Math.round((cached / input) * 100)}% from the cache` : ""}` : "",
            `Wrote ${n(turn.tokens, "token")}`,
            turn.error ? `Stopped by an error: ${turn.error}` : { tool_use: "Stopped to draw a surface", end_turn: "Stopped at the end of its answer", max_tokens: "Stopped at the token limit" }[turn.stop] || (turn.stop ? `Stopped: ${turn.stop}` : ""),
          ].filter(Boolean).join("\n") });
          if (broke) { send({ type: "error", message: broke }); failed = true; break; }
          pending = turn.stop === "tool_use" && calls.length > 0;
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
          convo.push({ role: "assistant", content: turn.content }, { role: "user", content: results });
        }
        if (pending && !failed) send({ type: "error", message: lastFailed ? "The surface still didn't pass the catalog after the last try." : "The answer ran out of rounds before it finished." });
        const duration = (Date.now() - started) / 1000;
        if (!failed) send({ type: "complete", tokens, duration, surfaces });
      } catch (e) {
        if (!res.destroyed) send({ type: "error", message: ac.signal.reason === "timeout" ? `The answer took longer than ${Math.round(gateway.limits.timeoutMs / 1000)} s and was stopped.` : ac.signal.aborted ? "Stopped." : String(e.message || e) });
      } finally {
        clearTimeout(timer);
        res.end();
      }
      return true;
    }

    json(res, 405, { error: "method not allowed" });
    return true;
  };
}
