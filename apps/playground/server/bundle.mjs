#!/usr/bin/env node
// Gathers what the studio's public server needs into one file, since a Worker reads no files: the studio's session, model
// and preamble, its context sources as text and the A2UI catalog. Run after npm run build. Usage:
//   node apps/playground/server/bundle.mjs [out]      apps/playground/server/studio.json by default, which git ignores
import { readFileSync, realpathSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { projectSource } from "../playground-agent.mjs";
import { LIMITS, PRICES, worst } from "./server.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const studio = join(root, "apps", "playground", "studio");
const read = (path) => JSON.parse(readFileSync(path, "utf8"));

export function gather() {
  const session = read(join(studio, "session.json"));
  const gateway = read(join(studio, session.connection.gateway)), context = read(join(studio, session.connection.context));
  const model = gateway.models.find((m) => m.value === LIMITS.model);
  const thinking = model?.thinkingOptions.find((t) => t.value === LIMITS.thinking);
  if (!thinking) throw new Error(`bundle: apps/playground/studio/gateway.json has no ${LIMITS.model} with thinking ${LIMITS.thinking}. Fix: LIMITS in apps/playground/server/server.mjs.`);
  if (!PRICES[model.upstreamModel]) throw new Error(`bundle: no price for ${model.upstreamModel}, so the day's limit can't hold. Fix: PRICES in apps/playground/server/server.mjs.`);
  const sources = context.sources.filter((s) => session.context.sources.includes(s.id))
    .map((s) => ({ id: s.id, label: s.label, type: s.type, maxChars: s.maxChars, ...projectSource(s, s.files.map((f) => readFileSync(join(root, f), "utf8"))) }));
  const data = {
    session: { a2ui: session.a2ui }, preamble: context.preamble, provider: gateway.providers.find((p) => p.id === model.provider), model, thinking, sources,
    catalog: read(join(studio, session.a2ui.catalog)), timeoutMs: gateway.limits.timeoutMs, maxMessageChars: gateway.limits.maxMessageChars,
  };
  // The most a short first message can cost: with less than that left, the page is told the day is over.
  data.least = worst({ model: model.upstreamModel, system: [{ text: data.preamble }, ...sources], messages: [], max_tokens: LIMITS.maxTokens });
  return data;
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const out = process.argv[2] || join(root, "apps", "playground", "server", "studio.json");
  const text = JSON.stringify(gather());
  writeFileSync(out, text);
  console.log(`bundle: ${out}, ${Math.round(text.length / 1024)} KB`);
}
