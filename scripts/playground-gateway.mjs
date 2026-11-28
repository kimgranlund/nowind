// The playground gateway: serves /api/playground/{project}/config, /context and /chat for the demos in site/playground,
// after maison-ui's chat gateway. A project is a folder with session.json, which names its gateway and context files.
// The key stays here: it comes from the environment variable the gateway file names, or from .env at the repository
// root. The browser sends only a model, a thinking level, the messages and context source ids; the gateway builds the
// system prompt from the context file and streams the answer back as JSON lines: {type: "step" | "delta" | "complete" | "error"}.
import { readFile } from "node:fs/promises";
import { existsSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";

const ROUTE = /^\/api\/playground\/([a-z0-9-]+)\/(config|context|chat)$/;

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
    const dir = join(root, "site", "playground", project);
    const session = JSON.parse(await readFile(join(dir, "session.json"), "utf8"));
    const gateway = JSON.parse(await readFile(join(dir, session.connection.gateway), "utf8"));
    const context = JSON.parse(await readFile(join(dir, session.connection.context), "utf8"));
    return { session, gateway, context };
  };

  const project = async (source) => {
    const texts = await Promise.all(source.files.map((f) => readFile(join(root, f), "utf8")));
    let text;
    if (source.projection === "classes") {
      text = texts.flatMap((t) => JSON.parse(t).classes.map((c) => `.${c.class}${c.semantic ? " (semantic)" : ""} { ${c.declares} }`)).join("\n");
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
      const timer = setTimeout(() => ac.abort(), gateway.limits.timeoutMs);
      res.on("close", () => ac.abort());
      try {
        const blocks = [{ type: "text", text: context.preamble }];
        for (const s of sources) {
          const { text } = await project(s);
          blocks.push({ type: "text", text: `# Context: ${s.label}\n\n${text}` });
          send({ type: "step", id: `context-${s.id}`, label: `Read ${s.label}`, status: "done", detail: `${text.length.toLocaleString("en")} characters` });
        }
        blocks[blocks.length - 1].cache_control = { type: "ephemeral" };
        send({ type: "step", id: "model", label: `Asked ${model.label}`, status: "running" });
        const request = { ...p.request, ...thinking.request, model: model.upstreamModel, system: blocks, messages };
        const upstream = await fetch(p.endpoint, {
          method: "POST", signal: ac.signal,
          headers: { "content-type": "application/json", "x-api-key": key, ...p.headers, ...extra },
          body: JSON.stringify(request),
        });
        if (!upstream.ok) {
          const detail = await upstream.text();
          let message = `${upstream.status} from the provider`;
          try { message = JSON.parse(detail).error?.message || message; } catch {}
          send({ type: "step", id: "model", label: `Asked ${model.label}`, status: "failed", detail: `${upstream.status}` });
          send({ type: "error", message });
        } else {
          let buffer = "", tokens = 0;
          const decoder = new TextDecoder();
          for await (const chunk of upstream.body) {
            buffer += decoder.decode(chunk, { stream: true });
            let nl;
            while ((nl = buffer.indexOf("\n")) >= 0) {
              const line = buffer.slice(0, nl).trim();
              buffer = buffer.slice(nl + 1);
              if (!line.startsWith("data:")) continue;
              let ev;
              try { ev = JSON.parse(line.slice(5)); } catch { continue; }
              if (ev.type === "content_block_delta" && ev.delta?.type === "text_delta") send({ type: "delta", text: ev.delta.text });
              else if (ev.type === "message_delta" && ev.usage?.output_tokens) tokens = ev.usage.output_tokens;
              else if (ev.type === "error") send({ type: "error", message: ev.error?.message || "provider error" });
            }
          }
          const duration = (Date.now() - started) / 1000;
          send({ type: "step", id: "model", label: `Asked ${model.label}`, status: "done", detail: `${duration.toFixed(1)} s` });
          send({ type: "complete", tokens, duration });
        }
      } catch (e) {
        if (!ac.signal.aborted || !res.destroyed) send({ type: "error", message: ac.signal.aborted ? "stopped" : String(e.message || e) });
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
