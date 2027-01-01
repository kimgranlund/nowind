#!/usr/bin/env node
// How the playground's chat treats a person's words (apps/playground/agent-chat/chat.js and talk.js), one named case each:
// the page's own script runs on a small stand-in for a page, and the server's answers are played. Nothing is sent. Usage:
//   node tooling/checks/chat.test.mjs   (tooling/checks/apps.mjs runs it)
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join } from "node:path";
import * as talk from "../../apps/playground/agent-chat/talk.js";
import { LIMITS } from "../../apps/playground/server/server.mjs";
import { markdown } from "../../apps/playground/agent-chat/markdown.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const chatFile = join(root, "apps/playground/agent-chat/chat.js");

// A page's elements, as far as chat.js uses them: HTML read into a tree, simple selectors, events that rise.
const VOID = new Set(["input", "br"]);
const text = (s) => s.replace(/&(amp|lt|gt|quot);/g, (_, n) => ({ amp: "&", lt: "<", gt: ">", quot: '"' })[n]);
const PART = /^([a-z]+)|\.([\w-]+)|\[([\w-]+)(?:="?([^"\]]*)"?)?\]|:([\w-]+)|#([\w-]+)/g;
class El {
  constructor(tag, page) {
    Object.assign(this, { tag, page, attrs: {}, kids: [], parent: null, on: {}, style: {}, value: "", scrollTop: 0, scrollHeight: 0, clientHeight: 0 });
    this.dataset = new Proxy({}, { get: (_, k) => this.attrs[data(k)], set: (_, k, v) => ((this.attrs[data(k)] = String(v)), true), deleteProperty: (_, k) => delete this.attrs[data(k)] });
    this.classList = { toggle() {} };
  }
  get children() { return this.kids.filter((k) => k instanceof El); }
  get lastElementChild() { return this.children.at(-1); }
  get className() { return this.attrs.class || ""; } set className(v) { this.attrs.class = v; }
  get hidden() { return "hidden" in this.attrs; } set hidden(v) { if (v) this.attrs.hidden = ""; else delete this.attrs.hidden; }
  get content() { return this; }
  get textContent() { return this.kids.map((k) => (k instanceof El ? k.textContent : k)).join(""); } set textContent(v) { this.kids = [String(v)]; }
  set innerHTML(html) { this.kids = read(html, this); }
  getAttribute(k) { return this.attrs[k] ?? null; }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  removeAttribute(k) { delete this.attrs[k]; }
  append(...more) { for (const m of more) this.insertBefore(m, null); }
  prepend(m) { this.insertBefore(m, this.kids[0]); }
  insertBefore(m, at) { m.remove?.(); if (m instanceof El) m.parent = this; const i = this.kids.indexOf(at); this.kids.splice(i < 0 ? this.kids.length : i, 0, m); }
  before(m) { this.parent.insertBefore(m, this); }
  remove() { if (this.parent) this.parent.kids = this.parent.kids.filter((k) => k !== this); this.parent = null; }
  replaceWith(m) { this.before(m); this.remove(); }
  insertAdjacentHTML(_, html) { this.kids.push(...read(html, this)); }
  matches(list) {
    return list.split(/,\s*/).some((one) => {
      const steps = one.trim().split(/\s+(?![^[]*\])/), fits = (el, step) => [...step.matchAll(PART)].every(([, tag, cls, attr, value, state, id]) =>
        id ? el.attrs.id === id : tag ? el.tag === tag : cls ? el.className.split(" ").includes(cls) : attr ? attr in el.attrs && (value === undefined || el.attrs[attr] === value) : state === "checked" && "checked" in el.attrs);
      if (!fits(this, steps.pop())) return false;
      for (let el = this.parent; steps.length && el; el = el.parent) if (fits(el, steps.at(-1))) steps.pop();
      return !steps.length;
    });
  }
  closest(s) { return this.matches(s) ? this : this.parent?.closest(s) ?? null; }
  querySelectorAll(s) { return this.children.flatMap((k) => [...(k.matches(s) ? [k] : []), ...k.querySelectorAll(s)]); }
  querySelector(s) { return this.querySelectorAll(s)[0] ?? null; }
  addEventListener(type, f) { (this.on[type] ||= []).push(f); }
  dispatchEvent(e) { e.target ||= this; for (let el = this; el; el = e.bubbles ? el.parent : null) for (const f of el.on[e.type] || []) f(e); return true; }
  fire(type, more = {}) { this.dispatchEvent({ type, bubbles: true, preventDefault() {}, ...more }); }
  click() { this.fire("click"); }
  focus() { this.page.activeElement = this; }
  select() {} hidePopover() {}
  requestSubmit() { this.fire("submit"); }
}
const data = (k) => `data-${k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`;
function read(html, into) {
  const kids = [], open = [];
  for (const [, words, end, tag, attrs] of html.matchAll(/([^<]+)|<(\/?)([a-z][\w-]*)((?:\s+[\w-]+(?:="[^"]*")?)*)\s*\/?>/g)) {
    const at = open.at(-1);
    if (words) (at ? at.kids : kids).push(text(words));
    else if (end) open.pop();
    else {
      const el = Object.assign(new El(tag, into.page), { parent: at || into });
      for (const [, k, v = ""] of attrs.matchAll(/([\w-]+)(?:="([^"]*)")?/g)) el.attrs[k] = text(v);
      (at ? at.kids : kids).push(el);
      if (!VOID.has(tag)) open.push(el);
    }
  }
  return kids;
}

const json = (x, status = 200) => new Response(JSON.stringify(x), { status });
const lines = (...events) => new Response(events.map((e) => `${JSON.stringify(e)}\n`).join(""));
const said = (t) => ({ type: "delta", text: t });
const done = { type: "complete", tokens: 9, duration: 1 };
const settle = () => new Promise((r) => setTimeout(r, 20));

// The chat on its page (far: no local gateway, so the public server), with a tab's storage; answers are played in order, each a function that gives a Response or throws.
async function chat({ store = new Map(), project = "agent-chat", answers = [], far = false } = {}) {
  const page = {}, body = new El("body", page), on = {}, sent = [];
  body.innerHTML = `<div data-agent-chat data-session="session.json"><div data-feed></div><div data-composer-slot></div></div><p data-note hidden></p>${project === "studio" ? "<div data-canvas></div>" : ""}`;
  Object.assign(page, { currentScript: { src: pathToFileURL(join(root, `apps/playground/${project}/chat.js`)).href }, activeElement: body, createElement: (tag) => new El(tag, page), querySelector: (s) => body.querySelector(s) });
  const local = (url) => new Response(readFileSync(new URL(url)));
  const fetch = async (url, init) => {
    if (!String(url).includes("/api/playground/")) return local(url);
    if (far && String(url).startsWith("/api")) return new Response("", { status: 404 });
    if (/config$/.test(url)) return json({ hasKey: true, models: [{ value: "sonnet-5.6", label: "Sonnet", thinkingOptions: [{ value: "low", label: "Low" }] }] });
    sent.push(JSON.parse(init.body).messages);
    return answers.shift()(init);
  };
  const names = { document: page, location: { href: "http://x/", hash: "", pathname: "/", search: "" }, history: {}, fetch, load: async (url) => (/markdown/.test(url) ? { markdown } : /talk/.test(url) ? talk : { loadCatalog: async () => ({}), render: () => "", Surface: class { constructor(el) { this.el = el; } apply(m) { if (m.updateComponents) this.el.textContent = m.updateComponents.components[0].text; } } }),
    window: { addEventListener() {} }, addEventListener: (type, f) => (on[type] = f), localStorage: { getItem: () => null }, CSS: { escape: (s) => s }, CustomEvent: class { constructor(type, init) { Object.assign(this, { type }, init); } }, Event: class { constructor(type) { this.type = type; } }, console: { warn() {} },
    sessionStorage: { getItem: (k) => store.get(k) ?? null, setItem(k, v) { if (v.length > (store.room ?? Infinity)) throw new Error("full"); store.set(k, v); }, removeItem: (k) => store.delete(k) } };
  new Function(...Object.keys(names), readFileSync(chatFile, "utf8").replaceAll("import(", "load("))(...Object.values(names));
  const el = body.querySelector("[data-agent-chat]");
  await el.chatReady;
  const box = body.querySelector("[data-input]"), type = (words) => { box.value = words; box.fire("input"); };
  const enter = async (more = {}) => { box.fire("keydown", { key: "Enter", ...more }); await settle(); };
  return { el, box, type, enter, sent, store, answers, say: async (words) => { type(words); await enter(); }, feed: () => body.querySelector("[data-feed]").textContent.replace(/\s+/g, " "), note: () => body.querySelector("[data-note]").textContent,
    find: (s) => body.querySelector(s), leave: () => on.pagehide(), again: (more) => chat({ store, project, ...more }) };
}
const lost = () => { throw new TypeError("Failed to fetch"); };

test("a message that wasn't answered goes back in the box, in the page's words", async () => {
  const c = await chat({ answers: [lost, () => new Response("oops", { status: 500 }), () => lines({ type: "error", code: "provider", message: "Overloaded" }), () => lines(said("Hi"), done)] });
  for (const [words, why] of [["one", /couldn't be reached\. Check your connection, then send/], ["two", /The server had a problem \(500\)\. Wait a minute/], ["three", /The model service had a problem and said "Overloaded"\. Wait/]]) {
    await c.say(words); assert.equal(c.box.value, words); assert.match(c.feed(), why);
  }
  assert.doesNotMatch(c.feed(), /Failed to fetch/); await c.enter(); assert.equal(c.box.value, "");
  assert.deepEqual(c.sent.at(-1), [{ role: "user", content: "three" }]);
});
test("words typed since a message failed stay in the box", async () => {
  let fail; const c = await chat({ answers: [() => new Promise((_, no) => (fail = no))] });
  await c.say("one"); c.type("something else"); fail(new TypeError()); await settle(); assert.equal(c.box.value, "something else");
});
test("a failed message of a thread that isn't shown waits for it", async () => {
  let fail; const c = await chat({ project: "studio", answers: [() => new Promise((_, no) => (fail = no))] });
  await c.say("one"); c.el.chat.use("other"); fail(new TypeError()); await settle(); assert.equal(c.box.value, "");
  c.el.chat.use("main"); assert.equal(c.box.value, "one");
});
test("an answer cut at the length limit says so, and Continue goes on with it", async () => {
  const c = await chat({ answers: [() => lines(said("Half"), { ...done, cut: true }), () => lines(said("the rest"), done)] });
  await c.say("one"); assert.match(c.feed(), /reached its length limit/); c.find("[data-go-on] button").click(); await settle();
  assert.deepEqual(c.sent[1], [{ role: "user", content: "one" }, { role: "assistant", content: "Half" }, { role: "user", content: talk.GO_ON }]); assert.equal(c.find("[data-go-on]"), null);
});
test("Continue stays while an answer can still go on", async () => {
  const c = await chat({ answers: [() => lines(said("Half"), { ...done, cut: true }), lost, lost, () => lines(), () => lines(said("the rest"), done)] }), on = () => c.find("[data-go-on] button"), offered = () => !c.find("[data-go-on]").hidden;
  await c.say("one"); c.type("a draft"); on().click(); await settle(); assert.ok(offered()); assert.equal(c.box.value, "a draft"); assert.match(c.feed(), /then press Continue again/);
  c.type(""); on().click(); assert.ok(!offered()); await settle(); assert.ok(offered()); assert.equal(c.box.value, ""); await c.say("two"); assert.ok(offered()); assert.equal(c.box.value, "two"); assert.match(c.feed(), /server stopped before it answered.*sent again/);
  c.type(""); on().click(); await settle(); assert.equal(c.find("[data-go-on]"), null); assert.deepEqual(c.sent.at(-1).map((m) => m.content), ["one", "Half", talk.GO_ON]);
});
test("a Continue that was stopped can be pressed again", async () => {
  const wait = (init) => new Promise((_, no) => init.signal.addEventListener("abort", () => no(new Error("stopped")))), c = await chat({ answers: [() => lines(said("Half"), { ...done, cut: true }), wait] });
  await c.say("one"); c.find("[data-go-on] button").click(); await settle(); c.find("[data-stop]").click(); await settle(); assert.ok(!c.find("[data-go-on]").hidden); assert.equal(c.el.chat.history("main").length, 2);
});
test("a reload shows a pressed button and a cut answer as they were", async () => {
  const history = [{ role: "user", content: 'Pressed "cancel" on surface a. Context: {}', shown: "Pressed cancel" }, { role: "assistant", content: "Half", cut: "limit" }], c = await chat({ store: new Map([["nowind-talk-agent-chat", JSON.stringify({ history, draft: "" })]]) });
  assert.match(c.feed(), /Pressed cancel.*length limit/); assert.doesNotMatch(c.feed(), /Context/);
});
test("an answer that ends without its last word was broken off", async () => {
  const c = await chat({ answers: [() => lines(said("Half"))] }); await c.say("one"); assert.match(c.feed(), /connection was lost partway/); assert.equal(c.box.value, "");
  c.leave(); assert.ok((await c.again()).find("[data-go-on] button"));
});
test("a reload keeps the talk, its drawings and the words in the box", async () => {
  const card = { type: "ui", surfaceId: "card", messages: [{ updateComponents: { components: [{ id: "root", component: "Text", text: "Drawn" }] } }] };
  const c = await chat({ answers: [() => lines(said("Here"), card, { ...done, cut: true })] }); await c.say("one"); c.type("next"); c.leave();
  const d = await c.again({ answers: [() => lines(said("ok"), done)] }); await settle(); assert.match(d.feed(), /one.*Here.*length limit|one.*Here/); assert.equal(d.find("[data-surface]").textContent, "Drawn"); assert.equal(d.box.value, "next"); assert.ok(d.find("[data-go-on]"));
  await d.enter(); assert.deepEqual(d.sent[0].map((m) => Object.keys(m).join()), ["role,content", "role,content", "role,content"]);
});
test("a page left during an answer keeps what came, or the message", async () => {
  const slow = (...events) => () => new Response(new ReadableStream({ start(s) { for (const e of events) s.enqueue(new TextEncoder().encode(`${JSON.stringify(e)}\n`)); } }));
  const c = await chat({ answers: [slow(said("Half"))] }); await c.say("one"); c.leave(); const d = await c.again(); assert.match(d.feed(), /one.*Half/); assert.ok(d.find("[data-go-on]"));
  const e = await chat({ answers: [slow()] }); await e.say("one"); e.leave(); const f = await e.again(); assert.equal(f.box.value, "one"); assert.ok(f.find("[data-empty]"));
});
test("a talk too long to keep says so before a reload", async () => {
  const store = new Map(); store.room = 60; const c = await chat({ store, answers: [() => lines(said("x".repeat(99)), done)] }); await c.say("one"); assert.match(c.note(), /too long for the browser to keep/); assert.equal(store.size, 0);
});
test("Start over clears the talk for a reload too", async () => {
  const c = await chat({ answers: [() => lines(said("Hi"), done)] }); assert.ok(c.find("[data-over]").hidden); await c.say("one"); assert.ok(!c.find("[data-over]").hidden); c.find("[data-over]").click(); await settle(); assert.ok(c.find("[data-empty]")); c.leave(); assert.equal(c.store.size, 0);
});
test("the Enter that ends a composed word doesn't send", async () => {
  for (const project of ["agent-chat", "studio"]) {
    const c = await chat({ project, answers: [() => lines(said("Hi"), done)] }); c.type("日本"); await c.enter({ isComposing: true }); await c.enter({ keyCode: 229 }); await c.enter({ shiftKey: true }); assert.equal(c.sent.length, 0); await c.enter({ keyCode: 13 }); assert.equal(c.sent.length, 1);
  }
});
test("a kept talk that isn't one is left alone", () => {
  const store = (v) => ({ getItem: () => v }); for (const v of [null, "{", "{}", '{"history":[{"role":"system","content":"x"}]}', '{"history":[{"role":"user"}]}']) assert.equal(talk.kept("a", store(v)), null);
});
test("a long talk sends its newest messages, from a person's on", () => {
  const m = (role, i) => ({ role, content: String(i), cut: true }), all = [m("user", 0), m("assistant", 1), m("user", 2), m("assistant", 3), m("user", 4)]; assert.deepEqual(talk.sent(all, { most: 4 }).map((x) => x.content), ["2", "3", "4"]);
});
test("a very long answer goes with its end, and what doesn't fit stays behind", () => {
  const m = (role, content) => ({ role, content }), long = `start${"é".repeat(30000)}end`;
  const [, answer] = talk.sent([m("user", "a"), m("assistant", long), m("user", "b")], { chars: 20000 }); assert.equal(answer.content.length, 20000); assert.match(answer.content, /^\[The start of this answer is left out\.\]\né+end$/);
  const all = Array.from({ length: 31 }, (_, i) => m(i % 2 ? "assistant" : "user", `${i} ${"é".repeat(2000)}`)), got = talk.sent(all, { most: 20, room: 48 * 1024 });
  assert.equal(got[0].role, "user"); assert.equal(got.at(-1), got.find((x) => x.content.startsWith("30 "))); assert.ok(got.length >= 9 && new TextEncoder().encode(JSON.stringify(got)).length <= 48 * 1024);
  assert.deepEqual(talk.sent([m("user", "a"), m("assistant", "b"), m("user", long)], { chars: 20000, room: 10 }), [m("user", long)]);
});
test("a talk fits in what each server takes, with what goes beside it", () => {
  const m = (role, content) => ({ role, content }), gateways = ["agent-chat", "studio"].map((name) => JSON.parse(readFileSync(join(root, `apps/playground/${name}/gateway.json`), "utf8")).limits);
  for (const { maxMessages: most, maxMessageChars: chars, maxRequestBytes: bytes } of gateways) assert.deepEqual(talk.HERE, { most, chars, bytes });
  assert.deepEqual([talk.PUBLIC.most, talk.PUBLIC.bytes, talk.PUBLIC.chars], [LIMITS.maxMessages, LIMITS.maxBytes, gateways[1].maxMessageChars]);
  for (const limits of [talk.HERE, talk.PUBLIC]) for (const drawing of [0, 50000]) for (const letter of ["x", "é", "あ", "\n", "😀"]) for (const long of [3000, 15000, 30000]) {
    const beside = { model: "m", surfaces: { a: "x".repeat(drawing) } }, all = Array.from({ length: 99 }, (_, i) => m(i % 2 ? "assistant" : "user", i % 2 ? letter.repeat(long / letter.length) : `${i}`)), got = talk.sent(all, limits, beside);
    const size = Buffer.byteLength(JSON.stringify({ ...beside, messages: got })); assert.ok(size <= limits.bytes, `${letter} ${long}: ${size}`); assert.ok(got.length > 2, `${letter} ${long}: ${got.length}`); assert.equal(got[0].role, "user"); assert.equal(got.at(-1).content, "98"); assert.ok(got.every((x) => x.content.length <= limits.chars));
  }
});
test("the end of an answer goes along when its question is too long", () => {
  const m = (role, content) => ({ role, content }), long = (n) => `${"あ".repeat(n)}end`;
  for (const [asked, answered] of [[6000, 11000], [10, 16500]]) { const got = talk.sent([m("user", long(asked)), m("assistant", long(answered)), m("user", talk.GO_ON)], talk.PUBLIC); assert.deepEqual(got.map((x) => x.role), ["user", "assistant", "user"]); assert.match(got[1].content, /あend$/); assert.ok(Buffer.byteLength(JSON.stringify(got)) <= talk.PUBLIC.room); }
});
test("a long talk still gets its answer", async () => {
  for (const far of [false, true]) {
    const c = await chat({ project: "studio", far, answers: Array.from({ length: 6 }, () => () => lines(said("x".repeat(25000)), done)) }); for (const words of ["1", "2", "3", "4", "5", "6"]) await c.say(words);
    const last = c.sent.at(-1); assert.ok(last.every((x) => x.content.length <= 20000)); assert.deepEqual([last.length, last[0].role, last.at(-1).content], [far ? 5 : 11, "user", "6"]);
  }
});
