// The playground gateway: serves /api/playground/{project}/config, /context and /chat for the demos in apps/playground,
// after maison-ui's chat gateway. A project is a folder with session.json, which names its gateway and context files.
// The key stays here: it comes from the environment variable the gateway file names, or from .env at the repository
// root. The browser sends only a model, a thinking level, the messages and context source ids; the agent
// (playground-agent.mjs) builds the system prompt from the context file, and its events stream back as JSON lines.
import { readFile, stat } from "node:fs/promises";
import { existsSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { answer, projectSource } from "./playground-agent.mjs";

const ROUTE = /^\/api\/playground\/([a-z0-9-]+)\/(config|context|chat)$/;

const catalogs = new Map();
// Read again when the file changes, so a regenerated catalog reaches the agent without restarting the server.
async function loadCatalog(path) {
  const { mtimeMs } = await stat(path);
  const hit = catalogs.get(path);
  if (!hit || hit.mtimeMs !== mtimeMs) catalogs.set(path, { mtimeMs, catalog: JSON.parse(await readFile(path, "utf8")) });
  return catalogs.get(path).catalog;
}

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

  const project = async (source) => projectSource(source, await Promise.all(source.files.map((f) => readFile(join(root, f), "utf8"))));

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
      const ac = new AbortController();
      const timer = setTimeout(() => ac.abort("timeout"), gateway.limits.timeoutMs);
      res.on("close", () => ac.abort("closed"));
      try {
        await answer({ session, preamble: context.preamble, provider: p, model, thinking, messages, sources, shown: body.surfaces, key, headers: extra, signal: ac.signal, send,
          readSource: project, readCatalog: () => loadCatalog(join(root, "apps", "playground", m[1], session.a2ui.catalog)) });
      } catch (e) {
        if (!res.destroyed) send({ type: "error", message: ac.signal.reason === "timeout" ? `The answer took longer than ${Math.round(gateway.limits.timeoutMs / 1000)} s and was stopped.` : ac.signal.aborted ? "Stopped." : String(e.message || e), ...(ac.signal.aborted ? {} : { code: "provider" }) });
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
