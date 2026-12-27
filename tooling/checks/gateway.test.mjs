#!/usr/bin/env node
// How a chat answer ends (apps/playground/playground-gateway.mjs), one named case each, with the provider's stream played
// back: nothing is sent to a provider. Usage:
//   node tooling/checks/gateway.test.mjs   (tooling/checks/apps.mjs runs it)
import test from "node:test";
import assert from "node:assert/strict";
import { Readable } from "node:stream";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { createPlaygroundGateway } from "../../apps/playground/playground-gateway.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const gateway = JSON.parse(readFileSync(join(root, "apps/playground/agent-chat/gateway.json"), "utf8"));
for (const p of gateway.providers) process.env[p.keyVariable] = "test";
const [model] = gateway.models;

// The provider's stream events for a block of text or a tool call (its JSON as given, whole or cut), and for the stop.
const start = { type: "message_start", message: { usage: { input_tokens: 1 } } };
const text = (t, index = 0) => [{ type: "content_block_start", index, content_block: { type: "text", text: "" } }, { type: "content_block_delta", index, delta: { type: "text_delta", text: t } }];
const call = (json, index = 1) => [{ type: "content_block_start", index, content_block: { type: "tool_use", id: "t1", name: "render_ui", input: {} } }, { type: "content_block_delta", index, delta: { type: "input_json_delta", partial_json: json } }];
const thought = [{ type: "content_block_start", index: 0, content_block: { type: "thinking", thinking: "" } }, { type: "content_block_delta", index: 0, delta: { type: "thinking_delta", thinking: "Hm" } }];
const stop = (stop_reason) => ({ type: "message_delta", delta: { stop_reason }, usage: { output_tokens: 9 } });

// What the page gets for an answer the provider streams as these events.
async function answer(...events) {
  const real = globalThis.fetch;
  globalThis.fetch = async () => new Response(events.flat().map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join(""));
  try {
    const body = JSON.stringify({ model: model.value, thinking: model.thinkingOptions[0].value, messages: [{ role: "user", content: "Hi" }] });
    let out = "";
    await createPlaygroundGateway(root)(Object.assign(Readable.from([Buffer.from(body)]), { method: "POST", url: "/api/playground/agent-chat/chat" }),
      { writeHead() {}, on() {}, write(s) { out += s; }, end(s = "") { out += s; } });
    return out.trim().split("\n").map((l) => JSON.parse(l));
  } finally { globalThis.fetch = real; }
}
const ending = (events) => events.filter((e) => e.type === "complete" || e.type === "error").map((e) => (e.type === "error" ? e.message : e.type));
const step = (events) => events.filter((e) => e.type === "step").at(-1).status;

test("a finished answer ends as complete", async () => {
  const got = await answer(start, text("Hello"), stop("end_turn"));
  assert.deepEqual([ending(got), step(got)], [["complete"], "done"]);
});

test("an error partway through an answer is its only ending", async () => {
  const got = await answer(start, text("Hel"), { type: "error", error: { type: "overloaded_error", message: "Overloaded" } });
  assert.deepEqual([ending(got), step(got), got.find((e) => e.type === "delta").text], [["Overloaded"], "failed", "Hel"]);
});

test("a drawing cut off at the length limit says so", async () => {
  const got = await answer(start, text("Here it is."), call('{"surfaceId":"a","compon'), stop("max_tokens"));
  assert.deepEqual([ending(got), step(got)], [["The answer reached its length limit before its drawing was finished, so the drawing isn't shown."], "failed"]);
});

test("an answer that only thought before the length limit says so", async () => {
  const got = await answer(start, thought, stop("max_tokens"));
  assert.deepEqual([ending(got), step(got)], [["The answer reached its length limit while it was still thinking."], "failed"]);
});

test("words cut off at the length limit stay an answer", async () => {
  const got = await answer(start, text("A long answ"), stop("max_tokens"));
  assert.deepEqual(ending(got), ["complete"]);
  assert.match(got.filter((e) => e.type === "step").at(-1).detail, /Stopped at the token limit/);
});
