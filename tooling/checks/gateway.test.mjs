#!/usr/bin/env node
// How a chat answer ends (apps/playground/playground-gateway.mjs), one named case each, with the provider's stream played
// back: nothing is sent to a provider. Beside them, a name the studio's check (playground-agent.mjs) refuses. Usage:
//   node tooling/checks/gateway.test.mjs   (tooling/checks/apps.mjs runs it)
import test from "node:test";
import assert from "node:assert/strict";
import { Readable } from "node:stream";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { createPlaygroundGateway } from "../../apps/playground/playground-gateway.mjs";
import { checkSurface } from "../../apps/playground/playground-agent.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const gateway = JSON.parse(readFileSync(join(root, "apps/playground/agent-chat/gateway.json"), "utf8"));
for (const p of gateway.providers) process.env[p.keyVariable] = "test";
const [model] = gateway.models;

// The provider's stream events for a block of text or a tool call (its JSON as given, whole or cut), and for the stop.
const start = { type: "message_start", message: { usage: { input_tokens: 1 } } };
const text = (t, index = 0) => [{ type: "content_block_start", index, content_block: { type: "text", text: "" } }, { type: "content_block_delta", index, delta: { type: "text_delta", text: t } }];
const call = (json, index = 1, id = "t1") => [{ type: "content_block_start", index, content_block: { type: "tool_use", id, name: "render_ui", input: {} } }, { type: "content_block_delta", index, delta: { type: "input_json_delta", partial_json: json } }];
const thought = [{ type: "content_block_start", index: 0, content_block: { type: "thinking", thinking: "" } }, { type: "content_block_delta", index: 0, delta: { type: "thinking_delta", thinking: "Hm" } }];
const stop = (stop_reason) => ({ type: "message_delta", delta: { stop_reason }, usage: { output_tokens: 9 } });

// What the page gets for an answer the provider streams as these events; turns, for one that takes several calls, and the
// requests it made.
const answer = (...events) => turns([events]);
async function turns(rounds, sent = []) {
  const real = globalThis.fetch;
  globalThis.fetch = async (url, init) => new Response(rounds[sent.push(JSON.parse(init.body)) - 1].flat().map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join(""));
  try {
    const body = JSON.stringify({ model: model.value, thinking: model.thinkingOptions[0].value, messages: [{ role: "user", content: "Hi" }], context: { sources: ["a2ui"] } });
    let out = "";
    await createPlaygroundGateway(root)(Object.assign(Readable.from([Buffer.from(body)]), { method: "POST", url: "/api/playground/agent-chat/chat" }),
      { writeHead() {}, on() {}, write(s) { out += s; }, end(s = "") { out += s; } });
    return out.trim().split("\n").map((l) => JSON.parse(l));
  } finally { globalThis.fetch = real; }
}
const ending = (events) => events.filter((e) => e.type === "complete" || e.type === "error").map((e) => (e.type === "error" ? e.message : e.type));
const step = (events) => events.filter((e) => e.type === "step").at(-1).status;

test("the studio's check refuses a component named after an object's own workings", () => {
  const catalog = JSON.parse(readFileSync(join(root, "packages/catalogs/dist/a2ui.catalog.json"), "utf8"));
  for (const name of ["constructor", "__proto__", "toString"]) {
    const problems = checkSurface({ surfaceId: "s", components: [{ id: "root", component: name }] }, catalog);
    assert.equal(problems.filter((p) => p.startsWith(`root: ${name} isn't in the catalog`)).length, 1);
  }
});

test("a finished answer ends as complete", async () => {
  const got = await answer(start, text("Hello"), stop("end_turn"));
  assert.deepEqual([ending(got), step(got)], [["complete"], "done"]);
});

test("an error partway through an answer is its only ending", async () => {
  const got = await answer(start, text("Hel"), { type: "error", error: { type: "overloaded_error", message: "Overloaded" } });
  assert.deepEqual([ending(got), step(got), got.find((e) => e.type === "delta").text], [["Overloaded"], "failed", "Hel"]);
  assert.equal(got.at(-1).code, "provider");
});

test("a drawing cut off at the length limit says so", async () => {
  const got = await answer(start, text("Here it is."), call('{"surfaceId":"a","compon'), stop("max_tokens"));
  assert.deepEqual([ending(got), step(got)], [["The answer reached its length limit before its drawing was finished, so the drawing isn't shown."], "failed"]);
});

test("finished drawings are kept at the length limit, and the rest are drawn next", async () => {
  const card = (id) => JSON.stringify({ surfaceId: id, components: [{ id: "root", component: "Text", text: "Hi" }] }), sent = [];
  const got = await turns([
    [start, text("Three screens."), call(card("a"), 1, "t1"), call(card("b"), 2, "t2"), call('{"surfaceId":"c","compon', 3, "t3"), stop("max_tokens")],
    [start, call(card("c"), 0, "t4"), { type: "content_block_start", index: 1, content_block: { type: "thinking", thinking: "" } }, { type: "content_block_start", index: 2, content_block: { type: "text", text: "" } }, stop("max_tokens")],
    [start, text("Done."), stop("end_turn")],
  ], sent);
  assert.deepEqual([ending(got), got.filter((e) => e.type === "ui").map((e) => e.surfaceId)], [["complete"], ["a", "b", "c"]]);
  // The provider takes a call back only with its result, so the one cut off is in neither.
  const [said, results] = sent[1].messages.slice(-2);
  assert.deepEqual([said.content.filter((b) => b.type === "tool_use").map((b) => b.id), results.content.map((b) => b.tool_use_id || b.type)], [["t1", "t2"], ["t1", "t2", "text"]]);
  assert.deepEqual(sent[2].messages.at(-2).content.map((b) => b.type), ["tool_use"], "a thought with no signature and words with no letter aren't sent back");
  assert.match(results.content.at(-1).text, /Draw what is still missing/);
});

test("an answer that only thought before the length limit says so", async () => {
  const got = await answer(start, thought, stop("max_tokens"));
  assert.deepEqual([ending(got), step(got)], [["The answer reached its length limit while it was still thinking."], "failed"]);
});

test("words cut off at the length limit stay an answer, and complete says it was cut", async () => {
  const got = await answer(start, text("A long answ"), stop("max_tokens"));
  assert.deepEqual([ending(got), got.at(-1).cut], [["complete"], true]);
  assert.equal((await answer(start, text("Whole"), stop("end_turn"))).at(-1).cut, undefined);
  assert.match(got.filter((e) => e.type === "step").at(-1).detail, /Stopped at the token limit/);
});
