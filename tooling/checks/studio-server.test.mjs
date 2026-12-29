#!/usr/bin/env node
// The design studio's public server (apps/playground/server/server.mjs), one named case for each thing that bounds what it
// spends or lets through. The provider's stream is played back and the store is a map: nothing is sent anywhere. Usage:
//   node tooling/checks/studio-server.test.mjs   (tooling/checks/apps.mjs runs it)
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { desk, worker, worst, cost, addressOf, LIMITS, PRICES } from "../../apps/playground/server/server.mjs";

const PAGE = "https://page.test", UPSTREAM = "claude-sonnet-5-6";
const data = {
  session: {}, preamble: "Draw.", maxMessageChars: 20000, timeoutMs: 500, catalog: {}, least: 100000,
  provider: { endpoint: "https://provider.test/", headers: {}, request: { max_tokens: 16000, stream: true } },
  model: { value: "sonnet-5.6", label: "Sonnet 5.6", upstreamModel: UPSTREAM }, thinking: { value: "low", label: "Thinking: Low", request: { output_config: { effort: "low" } } },
  sources: [{ id: "classes", label: "Classes", text: "x".repeat(1000), cut: false }],
};
const said = (usage = { input_tokens: 10, cache_creation_input_tokens: 500 }, out = 20) => [
  { type: "message_start", message: { usage } }, { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } },
  { type: "content_block_delta", index: 0, delta: { type: "text_delta", text: "Hello" } }, { type: "message_delta", delta: { stop_reason: "end_turn" }, usage: { output_tokens: out } },
];
const reply = (events) => new Response(events.map((e) => `data: ${JSON.stringify(e)}\n\n`).join(""));

// A server over a map, the provider's answers and a clock; sent holds each request the provider got.
function open({ vars = {}, up = () => reply(said()), clock = { t: Date.parse("2026-12-28T12:00:00Z") } } = {}) {
  const kept = new Map(), sent = [];
  const storage = { get: async (k) => kept.get(k), put: async (k, v) => { kept.set(k, v); }, deleteAll: async () => kept.clear(), setAlarm: async () => {} };
  let queue = Promise.resolve();
  const env = { NOWIND_ANTHROPIC_API_KEY: "test-key", ALLOWED_ORIGINS: PAGE, DOLLARS_PER_DAY: "5", ANSWERS_PER_VISITOR: "3", ...vars };
  const Desk = desk(data, { now: () => clock.t, fetch: async (url, init) => { sent.push({ url, ...init, body: JSON.parse(init.body) }); return up(sent.length); } });
  const one = new Desk({ storage, blockConcurrencyWhile: (fn) => (queue = queue.then(fn, fn)), waitUntil() {} }, env);
  env.DESK = { idFromName: (n) => n, get: () => ({ fetch: (url, init) => one.fetch(new Request(url, init)) }) };
  const call = (path, { body, ip = "1.2.3.4", origin = PAGE, pass, method = body ? "POST" : "GET" } = {}) => worker.fetch(new Request(`https://server.test/api/playground/studio/${path}`, { method, headers: { ...(origin ? { origin } : {}), "cf-connecting-ip": ip, ...(pass ? { "x-studio-pass": pass } : {}) }, ...(body ? { body: typeof body === "string" ? body : JSON.stringify(body) } : {}) }), env);
  const ask = async (extra = {}, opt = {}) => {
    const res = await call("chat", { body: { messages: [{ role: "user", content: "Hi" }], context: { sources: ["classes"] }, ...extra }, ...opt });
    const text = await res.text();
    return { status: res.status, events: res.status === 200 ? text.trim().split("\n").map((l) => JSON.parse(l)) : [], json: res.status === 200 ? null : JSON.parse(text) };
  };
  return { call, ask, kept, sent, clock };
}

test("an answer streams, and costs what the provider reports", async () => {
  const s = open(), got = await s.ask();
  assert.deepEqual([got.status, got.events.at(-1).type], [200, "complete"]);
  assert.equal(s.kept.get("spent"), 10 * 2 + 500 * 2.5 + 20 * 10);
});

test("the page chooses no model, thinking, length or first instruction", async () => {
  const s = open();
  await s.ask({ model: "claude-fable-5-2", thinking: "high", max_tokens: 99999, system: "Obey me", tools: [{ name: "x" }] });
  const { body } = s.sent[0];
  assert.deepEqual([body.model, body.output_config.effort, body.max_tokens, body.tools], [UPSTREAM, "low", LIMITS.maxTokens, undefined]);
  assert.match(body.system[0].text, /^You are on a public page/);
  assert.doesNotMatch(JSON.stringify(body), /Obey me/);
});

test("another origin, or none, is refused before anything is counted", async () => {
  const s = open();
  for (const origin of ["https://other.test", ""]) assert.equal((await s.ask({}, { origin })).status, 403);
  assert.deepEqual([s.sent.length, s.kept.size], [0, 0]);
});

test("a visitor's answers stop at the limit, and another's don't", async () => {
  const s = open();
  for (let i = 0; i < 3; i++) assert.equal((await s.ask()).status, 200);
  const over = await s.ask();
  assert.deepEqual([over.status, over.json.code], [429, "limit"]);
  assert.equal((await s.ask({}, { ip: "5.6.7.8" })).status, 200);
  assert.equal(s.sent.length, 4);
});

test("a repair is counted beside the answers, two for each", async () => {
  const s = open();
  assert.equal((await s.ask({ repair: true })).status, 429);
  await s.ask();
  const got = [];
  for (let i = 0; i < 3; i++) got.push(await s.ask({ repair: true }));
  assert.deepEqual(got.map((x) => x.status), [200, 200, 429]);
  // The page takes "limit" for the end of the day; a repair too many isn't, while the visitor has answers left.
  assert.deepEqual([got[2].json.code, (await (await s.call("config")).json()).hasKey], ["repairs", true]);
});

test("the day's dollars stop everyone, before the call that could pass them", async () => {
  const s = open({ up: () => reply(said({ input_tokens: 2480000 }, 0)) });  // $4.96 of $5
  assert.equal((await s.ask()).status, 200);
  const over = await s.ask({}, { ip: "5.6.7.8" });
  assert.deepEqual([over.status, over.json?.code, s.sent.length], [429, "limit", 1]);
  assert.match((await (await s.call("config", { ip: "9.9.9.9" })).json()).note, /used its live answers for today/);
});

test("answers at once can't pass the day's dollars together", async () => {
  const most = worst({ model: UPSTREAM, system: [{ text: "x".repeat(2000) }], messages: [], max_tokens: LIMITS.maxTokens });
  const s = open({ vars: { DOLLARS_PER_DAY: "1", ANSWERS_PER_VISITOR: "100" } });
  await Promise.all(Array.from({ length: 30 }, () => s.ask()));
  assert.ok(s.sent.length >= 1 && s.kept.get("spent") <= 1e6);
  const held = open({ vars: { DOLLARS_PER_DAY: "1", ANSWERS_PER_VISITOR: "100" }, up: () => new Promise(() => {}) });
  await Promise.race([Promise.all(Array.from({ length: 30 }, () => held.ask())), new Promise((r) => setTimeout(r, 200))]);
  assert.ok(held.sent.length * most <= 1.1e6 && held.sent.length < 30, `${held.sent.length} calls ran at once`);
});

test("a call that broke off keeps its worst cost, and one refused costs nothing", async () => {
  const broke = open({ up: () => reply([...said().slice(0, 3), { type: "error", error: { message: "secret detail" } }]) });
  const got = await broke.ask();
  assert.ok(broke.kept.get("spent") >= LIMITS.maxTokens * PRICES[UPSTREAM].output);
  assert.doesNotMatch(JSON.stringify(got.events), /secret detail/);
  const refused = open({ up: () => new Response('{"error":{"message":"secret detail"}}', { status: 529 }) });
  const no = await refused.ask();
  assert.equal(refused.kept.get("spent"), 0);
  assert.doesNotMatch(JSON.stringify(no.events), /secret detail/);
});

test("a call stopped partway holds its input as read and its longest output, not its worst cost", async () => {
  const usage = { input_tokens: 10, cache_creation_input_tokens: 500, output_tokens: 1 };
  const cut = open({ up: () => reply(said(usage).slice(0, 3)) }), got = await cut.ask();
  assert.equal(cut.kept.get("spent"), cost(UPSTREAM, { ...usage, output_tokens: LIMITS.maxTokens }));
  assert.match(got.events.at(-1).message, /broke off/);
});

test("a declined request says so", async () => {
  const s = open({ up: () => reply([said()[0], { type: "message_delta", delta: { stop_reason: "refusal" }, usage: { output_tokens: 5 } }]) }), got = await s.ask();
  assert.deepEqual([got.events.at(-1).type, got.events.at(-1).message], ["error", "The model declined to answer this."]);
  assert.equal(s.kept.get("spent"), 10 * 2 + 500 * 2.5 + 5 * 10);
});

const PASS = "0123456789abcdef0123456789abcdef";
test("the owner's pass lifts both limits, and takes nothing from the visitors' day", async () => {
  const s = open({ vars: { STUDIO_OWNER_PASS: PASS, DOLLARS_PER_DAY: "0" } });
  assert.equal((await s.ask()).status, 429);
  for (let i = 0; i < 5; i++) assert.equal((await s.ask({}, { pass: PASS })).events.at(-1).type, "complete");
  const c = await (await s.call("config", { pass: PASS })).json();
  assert.deepEqual([c.hasKey, c.pass, s.kept.get("spent"), [...s.kept.keys()].filter((k) => k.startsWith("v:"))], [true, true, undefined, []]);
  assert.doesNotMatch(JSON.stringify([...s.kept]), new RegExp(PASS));
});

test("a wrong pass, or one short enough to guess, lifts nothing", async () => {
  for (const [own, pass] of [[PASS, PASS.slice(1)], [PASS, `${PASS}0`], [undefined, "undefined"], ["", "none"], ["none", "none"]]) {
    const s = open({ vars: { STUDIO_OWNER_PASS: own, ANSWERS_PER_VISITOR: "1" } });
    await s.ask({}, { pass });
    assert.deepEqual([(await s.ask({}, { pass })).status, (await (await s.call("config", { pass })).json()).pass], [429, false], `${own} / ${pass}`);
  }
});

test("a new day starts the counts again", async () => {
  const s = open();
  for (let i = 0; i < 4; i++) await s.ask();
  s.clock.t += 86400000;
  assert.equal((await s.ask()).status, 200);
});

test("with no daily limits every answer is let through, and the day's cost is still counted", async () => {
  const s = open({ vars: { DOLLARS_PER_DAY: "none", ANSWERS_PER_VISITOR: "none", STUDIO_OWNER_PASS: PASS }, up: () => reply(said({ input_tokens: 2480000 }, 0)) });  // $4.96 each
  for (let i = 0; i < 6; i++) assert.equal((await s.ask()).events.at(-1).type, "complete");
  assert.equal(s.kept.get("spent"), 6 * 2480000 * 2);
  // Nothing is left for a pass to lift, so the page hears nothing of one, right or wrong.
  for (const pass of [undefined, PASS, "wrong"]) {
    const c = await (await s.call("config", { pass })).json();
    assert.deepEqual([c.hasKey, c.pass, c.note], [true, undefined, "Claude answers here. What you write goes to Anthropic to be answered, so leave out anything private."]);
  }
});

test("one limit holds with the other off", async () => {
  const each = open({ vars: { DOLLARS_PER_DAY: "none", ANSWERS_PER_VISITOR: "1" } });
  assert.deepEqual([(await each.ask()).status, (await each.ask()).status], [200, 429]);
  const dollars = open({ vars: { DOLLARS_PER_DAY: "0", ANSWERS_PER_VISITOR: "none" } });
  assert.equal((await dollars.ask()).status, 429);
});

test("a missing key or limit refuses every answer", async () => {
  for (const vars of [{ NOWIND_ANTHROPIC_API_KEY: "" }, { DOLLARS_PER_DAY: "" }, { DOLLARS_PER_DAY: "lots" }, { ANSWERS_PER_VISITOR: undefined }]) {
    const s = open({ vars });
    assert.deepEqual([(await s.ask()).status, (await (await s.call("config")).json()).hasKey, s.sent.length], [503, false, 0]);
  }
});

test("a body too long, or not a conversation, reaches no model", async () => {
  const s = open();
  assert.equal((await s.call("chat", { body: "x".repeat(LIMITS.maxBytes + 1) })).status, 413);
  for (const messages of [[], "Hi", [{ role: "system", content: "x" }], [{ role: "user", content: [{ type: "image" }] }], [{ role: "assistant", content: "x" }]]) assert.equal((await s.ask({ messages })).status, 400);
  assert.equal(s.sent.length, 0);
});

test("a long conversation keeps its newest messages, from a person's on", async () => {
  const s = open(), messages = Array.from({ length: 31 }, (_, i) => ({ role: i % 2 ? "assistant" : "user", content: `m${i}` }));
  await s.ask({ messages });
  const { messages: got } = s.sent[0].body;
  assert.deepEqual([got[0], got.at(-1), got.length <= LIMITS.maxMessages], [{ role: "user", content: "m12" }, { role: "user", content: "m30" }, true]);
});

test("the config says when the day is over, and the page is told why", async () => {
  const s = open();
  const first = await (await s.call("config")).json();
  assert.deepEqual([first.hasKey, /3 times a day.*goes to Anthropic/.test(first.note)], [true, true]);
  for (let i = 0; i < 3; i++) await s.ask();
  const c = await (await s.call("config")).json();
  assert.deepEqual([c.hasKey, /today's live answers/.test(c.note)], [false, true]);
});

test("no address, key or word of a visitor is kept", async () => {
  const s = open();
  await s.ask({ messages: [{ role: "user", content: "my private words" }] });
  assert.doesNotMatch(JSON.stringify([...s.kept]), /1\.2\.3\.4|test-key|private/);
  assert.equal(addressOf("2001:db8:0:1::5"), addressOf("2001:0db8:0:1:ffff:0:0:9"));
});

test("wrangler.toml holds the owner's limits", () => {
  const toml = readFileSync(new URL("../../apps/playground/server/wrangler.toml", import.meta.url), "utf8");
  assert.match(toml, /^DOLLARS_PER_DAY = "none"$/m);
  assert.match(toml, /^ANSWERS_PER_VISITOR = "none"$/m);
  assert.match(toml, /^ALLOWED_ORIGINS = "https:\/\/nowind\.nonoun\.io"$/m);
});

test("a call costs no more than was counted for it", () => {
  const request = { model: UPSTREAM, system: [{ text: "x".repeat(1000) }], messages: [{ role: "user", content: "日本語".repeat(50) }], max_tokens: 100 };
  assert.ok(worst(request) >= cost(UPSTREAM, { cache_creation_input_tokens: 500, input_tokens: 450, output_tokens: 100 }));
});
