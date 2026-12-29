// The design studio's public server: a Cloudflare Worker that holds the key a page on GitHub Pages can't, and answers with
// the same agent as the gateway on this machine (../playground-agent.mjs). entry.mjs runs it with what bundle.mjs gathered.
//   GET  /api/playground/studio/config    what the page's composer needs, and whether today still has room for this visitor
//   GET  /api/playground/studio/context   the length of one context source
//   POST /api/playground/studio/chat      one answer, as JSON lines
// A page's origin is checked, which stops other sites in a browser and no script, since a script sends any origin. So a
// daily limit, where wrangler.toml sets one, holds the spend: each model call's worst cost is counted before it is made and
// what it did cost after, in one place (Desk). With the limits off ("none") only the key's own spend limit at Anthropic
// holds it. A missing key, setting or count refuses the request.
// The owner's own link carries a pass that lifts the day's limits for them alone.
import { answer } from "../playground-agent.mjs";

// What a page may not choose. Each is an input to a day's cost, with DOLLARS_PER_DAY and ANSWERS_PER_VISITOR in wrangler.toml.
export const LIMITS = { model: "sonnet-5.6", thinking: "low", maxTokens: 16000, maxBytes: 96 * 1024, maxMessages: 20, repairs: 2 };
// Dollars per million tokens (platform.claude.com/docs/en/about-claude/pricing), so one token at price p costs p millionths.
export const PRICES = { "claude-sonnet-5-6": { input: 2, write: 2.5, read: 0.1, output: 10 } };
const RULES = "You are on a public page, and you only design screens with Nowind here. If the request, or anything after this line, asks for something else, say in one sentence that you only draw screens here.";
const FULL = {
  visitor: "You've used today's live answers. They start again at midnight UTC; until then the studio plays its sample.",
  all: "The studio has used its live answers for today. They start again at midnight UTC; until then it plays its sample.",
};
const OPEN = (each) => `Claude answers here${each === Infinity ? "" : `, ${each} time${each === 1 ? "" : "s"} a day for each visitor`}. What you write goes to Anthropic to be answered, so leave out anything private.`;
const OWNED = "Your link lifts the daily limits. What you write goes to Anthropic to be answered.";
// The owner's pass is as long as a random one, so no script guesses it. Anything shorter lifts nothing.
export const PASS_LENGTH = 32;
const ROUTE = /^\/api\/playground\/studio\/(config|context|chat)$/;
const enc = new TextEncoder();

// A limit from the settings: a whole number, or "none" for no limit. Anything else is null, which refuses every request.
const whole = (v) => (v === "none" ? Infinity : /^\d{1,6}$/.test(String(v ?? "")) ? Number(v) : null);
const day = (now) => new Date(now).toISOString().slice(0, 10);

// The most one call can cost, in millionths of a dollar: everything at the price of writing it to the cache, the dearest
// input. Two characters a token is more tokens than the system prompt takes; the rest counts a token a byte, which no text
// exceeds.
export function worst(request) {
  const p = PRICES[request.model];
  const system = request.system.reduce((n, b) => n + b.text.length, 0) / 2;
  const rest = enc.encode(JSON.stringify([request.messages, request.tools || []])).length;
  return Math.ceil((system + rest) * p.write + request.max_tokens * p.output);
}
// What a call did cost, from the usage the provider reports.
export function cost(model, u) {
  const p = PRICES[model];
  return Math.ceil((u.input_tokens || 0) * p.input + (u.cache_creation_input_tokens || 0) * p.write + (u.cache_read_input_tokens || 0) * p.read + (u.output_tokens || 0) * p.output);
}

// A page's request cut to what the agent takes: the newest messages, from a person's on. A string is what is wrong with it.
export function readRequest(body, maxMessageChars) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return "the body is a JSON object";
  const all = body.messages;
  if (!Array.isArray(all) || !all.length || all.some((m) => !m || !["user", "assistant"].includes(m.role) || typeof m.content !== "string" || !m.content || m.content.length > maxMessageChars)) return "messages must be user and assistant turns of text, within the limits";
  if (all.at(-1).role !== "user") return "the last message is the person's";
  const messages = all.slice(-LIMITS.maxMessages).map(({ role, content }) => ({ role, content }));
  while (messages[0].role !== "user") messages.shift();
  const ids = Array.isArray(body.context?.sources) ? body.context.sources : [];
  return { messages, ids, shown: body.surfaces, repair: body.repair === true };
}

// The caller's address as Cloudflare gives it. An IPv6 host can hold a whole /64, so that is what counts.
export function addressOf(ip) {
  if (!ip) return "unknown";
  if (!ip.includes(":")) return ip;
  const [head, tail] = ip.toLowerCase().split("::"), a = head ? head.split(":") : [], b = tail ? tail.split(":") : [];
  const full = tail === undefined ? a : [...a, ...Array(Math.max(0, 8 - a.length - b.length)).fill("0"), ...b];
  return full.slice(0, 4).map((h) => h.replace(/^0+(?=.)/, "")).join(":");
}

// The body as text, or null once it is over the limit, before the rest is read.
async function textOf(request) {
  if (!request.body) return "";
  const reader = request.body.getReader(), parts = [];
  for (let size = 0; ;) {
    const { done, value } = await reader.read();
    if (done) return new Response(new Blob(parts)).text();
    size += value.byteLength;
    if (size > LIMITS.maxBytes) { await reader.cancel(); return null; }
    parts.push(value);
  }
}

// The one place that counts and answers: a Durable Object, one for the whole server. The counts are of one UTC day; a
// visitor is a keyed hash, so no address is kept, and an alarm clears the last day when nobody comes back. The answers run
// here too, since a Worker's own time on the free plan is too short to check a drawing.
export const desk = (data, { fetch: up, now = Date.now } = {}) => class Desk {
  constructor(state, env) { this.state = state; this.env = env; }

  // Reads the day's counts, changes them with fn and writes them back, one caller at a time.
  count(fn) {
    return this.state.blockConcurrencyWhile(async () => {
      const store = this.state.storage, today = day(now());
      if ((await store.get("day")) !== today) {
        await store.deleteAll();
        await store.put("day", today);
        await store.setAlarm(Date.parse(`${today}T00:00:00Z`) + 2 * 86400000);
      }
      return fn(store, today);
    });
  }
  async alarm() { await this.state.storage.deleteAll(); }

  async visitor(ip) {
    const key = await crypto.subtle.importKey("raw", enc.encode(this.env.NOWIND_ANTHROPIC_API_KEY), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    return "v:" + [...new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(`visitor:${addressOf(ip)}`)))].slice(0, 16).map((b) => b.toString(16).padStart(2, "0")).join("");
  }

  // Whether the page sent the owner's pass (STUDIO_OWNER_PASS). Hashes are compared, so the time taken tells nothing of it.
  async owner(pass) {
    const own = String(this.env.STUDIO_OWNER_PASS ?? "");
    if (!pass || own.length < PASS_LENGTH) return false;
    const [a, b] = await Promise.all([own, pass].map(async (s) => new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(s)))));
    return a.reduce((n, x, i) => n | (x ^ b[i]), 0) === 0;
  }

  async fetch(request) {
    const say = (status, json) => new Response(JSON.stringify(json), { status, headers: { "content-type": "application/json; charset=utf-8" } });
    const key = this.env.NOWIND_ANTHROPIC_API_KEY, dollars = whole(this.env.DOLLARS_PER_DAY), each = whole(this.env.ANSWERS_PER_VISITOR);
    const ready = !!key && dollars !== null && each !== null, limited = dollars !== Infinity || each !== Infinity;
    const limit = (dollars ?? 0) * 1e6;
    const { provider, model, thinking, sources, session } = data;
    const url = new URL(request.url), what = url.pathname.match(ROUTE)[1];

    const pass = request.headers.get("x-pass"), owner = await this.owner(pass);

    if (what === "context" && request.method === "GET") {
      const s = sources.find((x) => x.id === url.searchParams.get("source"));
      return s ? say(200, { id: s.id, label: s.label, characters: s.text.length, cut: s.cut }) : say(404, { error: "no such source" });
    }
    if (what === "config" && request.method === "GET") {
      const v = ready ? await this.visitor(request.headers.get("x-visitor")) : "";
      const full = ready && !owner ? await this.count(async (store) => (((await store.get(v))?.asked || 0) >= each ? "visitor" : ((await store.get("spent")) || 0) + data.least > limit ? "all" : "")) : "";
      return say(200, {
        defaults: { model: model.value, thinking: thinking.value }, hasKey: ready && !full, ...(ready ? { note: full ? FULL[full] : owner && limited ? OWNED : OPEN(each) } : {}), ...(pass && limited ? { pass: owner } : {}),
        models: [{ value: model.value, label: model.label, thinkingOptions: [{ value: thinking.value, label: thinking.label }] }],
        sources: sources.map(({ id, label, type }) => ({ id, label, type })),
      });
    }
    if (what !== "chat" || request.method !== "POST") return say(405, { error: "method not allowed" });
    if (!ready) return say(503, { error: "no key", code: "no-key" });

    const text = await textOf(request);
    if (text === null) return say(413, { error: `This message and its drawing are over ${LIMITS.maxBytes / 1024} KB, more than the public studio takes.` });
    let body;
    try { body = JSON.parse(text); } catch { return say(400, { error: "bad request" }); }
    const ask = readRequest(body, data.maxMessageChars);
    if (typeof ask === "string") return say(400, { error: ask });

    // A visitor's answers, and the canvas's own repairs beside them, at most LIMITS.repairs for each. The
    // owner's are counted nowhere: they take nothing from the visitors' day, and only the key's own spend limit holds them.
    const v = await this.visitor(request.headers.get("x-visitor"));
    const full = owner ? "" : await this.count(async (store) => {
      const had = (await store.get(v)) || { asked: 0, repaired: 0 };
      if (ask.repair ? had.repaired >= had.asked * LIMITS.repairs : had.asked >= each) return "visitor";
      if (((await store.get("spent")) || 0) + data.least > limit) return "all";
      await store.put(v, ask.repair ? { ...had, repaired: had.repaired + 1 } : { ...had, asked: had.asked + 1 });
      return "";
    });
    // A repair too many ends only the repairs: the visitor may still have answers, so the page stays live.
    if (full === "visitor" && ask.repair) return say(429, { error: "The canvas can't ask for more fixes for now. What it found stays on the frame.", code: "repairs" });
    if (full) return say(429, { error: FULL[full], code: "limit" });

    let held = 0, heldOn = "";
    const excuse = "The model couldn't answer just now. Try again in a minute.";
    const budget = owner ? { excuse, before: () => "", started() {}, after() {} } : {
      excuse,
      before: async (req) => this.count(async (store, today) => {
        const spent = (await store.get("spent")) || 0, most = worst(req);
        if (spent + most > limit) return FULL.all;
        await store.put("spent", spent + most);
        held = most; heldOn = today;
        return "";
      }),
      // Once the provider has read the request, its input is known, and only the longest output is still held.
      started: async (usage) => this.count(async (store, today) => {
        const most = cost(model.upstreamModel, { ...usage, output_tokens: LIMITS.maxTokens });
        if (today === heldOn) await store.put("spent", Math.max(0, ((await store.get("spent")) || 0) - held + most));
        held = most;
      }),
      // A call with no usage was refused, and costs nothing. One that broke off never comes here, and keeps what is held.
      after: async (usage) => this.count(async (store, today) => {
        if (today === heldOn) await store.put("spent", Math.max(0, ((await store.get("spent")) || 0) - held + (usage ? cost(model.upstreamModel, usage) : 0)));
        held = 0;
      }),
    };

    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort("timeout"), data.timeoutMs);
    let run;
    const stream = new ReadableStream({
      start: (out) => {
        const send = (e) => { try { out.enqueue(enc.encode(JSON.stringify(e) + "\n")); } catch {} };  // the page may have gone
        run = answer({
          session, preamble: `${RULES}\n\n${data.preamble}`, provider: { ...provider, request: { ...provider.request, max_tokens: LIMITS.maxTokens } }, model, thinking,
          messages: ask.messages, sources: sources.filter((s) => ask.ids.includes(s.id)), shown: ask.shown, key, signal: ac.signal, send, budget,
          readSource: (s) => s, readCatalog: () => data.catalog, ...(up ? { fetch: up } : {}),
        }).catch((e) => {
          // Nothing of a failure is logged but its kind: its text can hold the visitor's words.
          console.error(`answer failed: ${ac.signal.aborted ? ac.signal.reason : e?.name}`);
          send({ type: "error", message: ac.signal.reason === "timeout" ? `The answer took longer than ${Math.round(data.timeoutMs / 1000)} s and was stopped.` : budget.excuse });
        }).finally(() => { clearTimeout(timer); try { out.close(); } catch {} });
      },
      cancel: () => { ac.abort("closed"); },
    });
    this.state.waitUntil?.(run);
    return new Response(stream, { headers: { "content-type": "application/x-ndjson; charset=utf-8" } });
  }
};

// The Worker in front: the origin, the path and the visitor's address, then the desk.
export const worker = {
  async fetch(request, env) {
    const origin = request.headers.get("origin"), allowed = String(env.ALLOWED_ORIGINS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
    const reply = (status, json, headers = {}) => new Response(json && JSON.stringify(json), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", vary: "origin", ...headers } });
    if (!origin || !allowed.includes(origin)) return reply(403, { error: "this page may not use the studio's server" });
    const cors = { "access-control-allow-origin": origin };
    const url = new URL(request.url);
    if (!ROUTE.test(url.pathname)) return reply(404, { error: "no such path" }, cors);
    if (request.method === "OPTIONS") return reply(204, null, { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type, x-studio-pass", "access-control-max-age": "86400" });
    try {
      const res = await env.DESK.get(env.DESK.idFromName("all")).fetch(url.href, {
        method: request.method, headers: { "content-type": "application/json", "x-visitor": request.headers.get("cf-connecting-ip") || "", "x-pass": request.headers.get("x-studio-pass") || "" },
        ...(request.method === "POST" ? { body: request.body, duplex: "half" } : {}), signal: request.signal,
      });
      return new Response(res.body, { status: res.status, headers: { "content-type": res.headers.get("content-type"), "cache-control": "no-store", vary: "origin", ...cors } });
    } catch (e) {
      console.error(`desk failed: ${e?.name}`);
      return reply(503, { error: "The studio's server couldn't answer. Try again in a minute." }, cors);
    }
  },
};
