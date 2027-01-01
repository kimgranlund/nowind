// Nowind Signals: what each function promises. Run: node --test packages/core/test/signals.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { runInNewContext } from "node:vm";
import { signal, computed, effect, batch, adapt, createStore, each, hydrate } from "../src/signals.js";

const same = assert.deepEqual;
const watch = (read, options) => { const seen = []; return [seen, effect(() => { seen.push(read()); }, options)]; };

test("a computed value waits to be read, and is kept", () => {
  let runs = 0; const a = signal(1), b = computed(() => { runs++; return a.get() * 2; });
  assert.equal(runs, 0); same([b.get(), b.get(), runs], [2, 2, 1]); a.set(2); assert.equal(runs, 1); same([b.get(), runs], [4, 2]);
});
test("a diamond runs its effect once, with both sides new", () => {
  const a = signal(1), left = computed(() => a.get() + 1), right = computed(() => a.get() * 2), [seen] = watch(() => [left.get(), right.get()]);
  a.set(5); same(seen, [[2, 2], [6, 10]]);
});
test("an effect whose computed value comes out the same doesn't run", () => {
  const n = signal(1), odd = computed(() => n.get() % 2), [seen] = watch(() => odd.get()); n.set(3); n.set(5); same(seen, [1]); n.set(6); same(seen, [1, 0]);
});
test("a branch not taken is let go", () => {
  let runs = 0; const on = signal(true), a = signal("a"), b = signal("b"); effect(() => { runs++; on.get() ? a.get() : b.get(); });
  on.set(false); assert.equal(runs, 2); a.set("x"); assert.equal(runs, 2); b.set("y"); assert.equal(runs, 3);
});
test("batches nest, and set twice runs once", () => {
  const a = signal(0), b = signal(0), [seen] = watch(() => a.get() + b.get());
  batch(() => { a.set(1); batch(() => { a.set(2); b.set(3); }); same(seen, [0]); assert.equal(a.get(), 2); }); same(seen, [0, 5]);
});
test("a batch is no transaction, and refuses a promise", () => {
  const a = signal(0), [seen] = watch(() => a.get());
  assert.throws(() => batch(() => { a.set(1); throw new Error("no"); }), /no/); same(seen, [0, 1]);
  assert.throws(() => batch(async () => a.set(9)), TypeError); assert.equal(a.get(), 1); assert.throws(() => batch(() => Promise.resolve()), TypeError); a.set(2); same(seen, [0, 1, 2]);
});
test("a computed value back where it was runs nothing", () => { const a = signal(0), c = computed(() => a.get()), [seen] = watch(() => c.get()); batch(() => { a.set(1); a.set(0); }); same(seen, [0]); });
test("cleanup runs before the next run and at the stop, once", () => {
  const log = [], a = signal(1), stop = effect(() => { const n = a.get(); log.push(n); return () => log.push(`-${n}`); });
  a.set(2); stop(); stop(); a.set(3); same(log, [1, "-1", 2, "-2"]);
});
test("an abort stops an effect, also one waiting to run", () => {
  const ac = new AbortController(), a = signal(0), [seen] = watch(() => a.get(), { signal: ac.signal });
  batch(() => { a.set(1); ac.abort(); }); a.set(2); same(seen, [0]); const [none] = watch(() => 1, { signal: ac.signal }); same(none, []);
});
test("an effect can stop itself, and its cleanup still runs", () => { const ac = new AbortController(), log = []; effect(() => { ac.abort(); return () => log.push("clean"); }, { signal: ac.signal }); same(log, ["clean"]); });
test("what a cleanup reads isn't watched", () => { let runs = 0; const a = signal(0), b = signal(0); effect(() => { runs++; a.get(); return () => { b.get(); }; }); a.set(1); b.set(1); assert.equal(runs, 2); });
test("an effect may set what another reads, and the first to finish goes first", () => {
  const a = signal(0), b = signal(0), log = []; effect(() => { b.set(a.get() * 10); log.push("a"); }); effect(() => { log.push(b.get()); }); a.set(1); same(log, ["a", 0, "a", 10]);
});
test("an effect that never settles is stopped, and the rest go on", () => {
  const a = signal(0), go = signal(false); effect(() => { if (go.get()) a.set(a.get() + 1); }); const [seen] = watch(() => go.get());
  assert.throws(() => go.set(true), /100 runs/); same(seen, [false, true]); const at = a.get(); a.set(-1); assert.equal(a.get(), -1); assert.ok(at >= 99);
});
test("a circle of computed values is refused, and mends", () => {
  const on = signal(true), a = computed(() => (on.get() ? b.get() : 1)), b = computed(() => a.get()); assert.throws(() => a.get(), /reads itself/); assert.throws(() => a.get(), /reads itself/); on.set(false); assert.equal(b.get(), 1);
  const [seen] = watch(() => { try { return b.get(); } catch (e) { return e.message.slice(0, 5); } }); on.set(true); on.set(false); same(seen, [1, "A com", 1]);
});
test("a source that throws reaches the reader, and mends", () => {
  const s = store(1), a = adapt({ get() { if (s.get() < 0) throw new Error("gone"); return s.get(); }, subscribe: s.subscribe }), c = computed(() => a.get()), seen = [];
  effect(() => { try { seen.push(c.get()); } catch (e) { seen.push(e.message); } }); s.set(-1); s.set(1); s.set(2); same(seen, [1, "gone", 1, 2]);
});
test("random graphs agree with working everything out from scratch", () => {
  let seed = 7; const rnd = (n) => (seed = (seed * 48271) % 2147483647) % n;
  for (let round = 0; round < 60; round++) {
    const roots = Array.from({ length: 4 }, (_, i) => signal(i)), nodes = [...roots], plain = [];
    for (let i = 0; i < 12; i++) {
      const [x, y, z] = [rnd(nodes.length), rnd(nodes.length), rnd(nodes.length)];
      nodes.push(computed(() => (nodes[x].get() % 2 ? nodes[y].get() : nodes[z].get() + 1) % 9)); plain.push([x, y, z]);
    }
    const truth = () => { const v = roots.map((r) => r.get()); for (const [x, y, z] of plain) v.push((v[x] % 2 ? v[y] : v[z] + 1) % 9); return v; };
    const stops = nodes.slice(4).filter(() => rnd(2)).map((n) => { const box = { n }; box.stop = effect(() => { box.last = n.get(); }); return box; });
    for (let step = 0; step < 25; step++) {
      batch(() => { for (let k = rnd(3); k >= 0; k--) roots[rnd(4)].set(rnd(6)); });
      const want = truth(); for (const box of stops) if (!box.off) assert.equal(box.last, want[nodes.indexOf(box.n)]);
      same(nodes.map((n) => n.get()), want); if (stops.length && !rnd(8)) { const box = stops[rnd(stops.length)]; box.stop(); box.off = true; }
    }
  }
});
test("a computed value can't set a signal", () => { const a = signal(0); assert.throws(() => computed(() => a.set(1)).get(), /can't set/); assert.equal(a.get(), 0); });
test("a computed error reaches its reader, and passes when its cause does", () => {
  let runs = 0; const a = signal(0), c = computed(() => { runs++; if (!a.get()) throw new Error("empty"); return a.get(); });
  assert.throws(() => c.get(), /empty/); assert.throws(() => c.get(), /empty/); assert.equal(runs, 1); a.set(1); assert.equal(c.get(), 1);
});
test("one effect's error doesn't stop another, and two come together", () => {
  const a = signal(0); effect(() => { if (a.get() === 1) throw new Error("one"); }); effect(() => { if (a.get()) throw new Error("two"); }); const [seen] = watch(() => a.get());
  assert.throws(() => a.set(1), (e) => e instanceof AggregateError && e.errors.length === 2); same(seen, [0, 1]); assert.throws(() => a.set(2), /two/); same(seen, [0, 1, 2]);
});
test("an effect that throws first time is stopped", () => { let runs = 0; const a = signal(0); assert.throws(() => effect(() => { runs++; a.get(); throw new Error("no"); }), /no/); a.set(1); assert.equal(runs, 1); });

test("an effect runs first where it is made, in a batch or another effect too", () => {
  const log = [], a = signal(0); batch(() => { a.set(1); effect(() => { log.push(a.get()); }); log.push("after"); a.set(2); }); same(log, [1, "after", 2]);
  const order = []; effect(() => { effect(() => { order.push("inner"); }); order.push("outer"); }); same(order, ["inner", "outer"]);
});
test("a first run that throws in a batch stops that effect alone", () => {
  let runs = 0; const a = signal(0), [seen] = watch(() => a.get());
  batch(() => { a.set(1); assert.throws(() => effect(() => { runs++; a.get(); throw new Error("no"); }), /no/); }); a.set(2); assert.equal(runs, 1); same(seen, [0, 1, 2]);
});
test("another effect's error doesn't stop one made in the same batch", () => {
  const a = signal(0); effect(() => { if (a.get() === 1) throw new Error("other"); }); let seen; assert.throws(() => batch(() => { a.set(1); [seen] = watch(() => a.get()); }), /other/); a.set(2); same(seen, [1, 2]);
});
test("an effect that reads, sets and reads again runs again", () => { const a = signal(0), log = []; effect(() => { const n = a.get(); if (n < 3) a.set(n + 1); log.push([n, a.get()]); }); same(log, [[0, 1], [1, 2], [2, 3], [3, 3]]); });
test("an inner effect stops when its outer one runs again or stops, before the outer cleanup", () => {
  const log = [], a = signal(0), b = signal(0);
  const stop = effect(() => { const n = a.get(); effect(() => { log.push(`${n}:${b.get()}`); return () => log.push(`-${n}`); }); return () => log.push("outer"); });
  a.set(1); b.set(1); stop(); b.set(2); same(log, ["0:0", "-0", "outer", "1:0", "-1", "1:1", "-1", "outer"]);
});
test("a computed value can't start an effect", () => { assert.throws(() => computed(() => effect(() => {})).get(), /can't start/); });
test("an effect stopped while a computed value it reads is worked out lets go of it", () => {
  const s = store(1), a = adapt(s), ac = new AbortController(), c = computed(() => { ac.abort(); return a.get(); }); effect(() => { c.get(); }, { signal: ac.signal }); assert.equal(s.on.size, 0);
});

// Another library's value: a store with listeners.
const store = (value) => { const on = new Set(); return { on, get: () => value, set(v) { value = v; for (const f of [...on]) f(); }, subscribe(f) { on.add(f); return () => on.delete(f); } }; };
test("an adapted value is watched only while an effect reads it", () => {
  const s = store(1), twice = computed(() => adapted.get() * 2), adapted = adapt(s); assert.equal(twice.get(), 2); assert.equal(s.on.size, 0); s.set(2); assert.equal(twice.get(), 4);
  const [seen, stop] = watch(() => twice.get()); assert.equal(s.on.size, 1); s.set(3); s.set(3); same(seen, [4, 6]); stop(); assert.equal(s.on.size, 0); s.set(4); assert.equal(twice.get(), 8);
});
test("a computed value nobody watches holds nothing", () => {
  const s = store(1), c = computed(() => adapt(s).get()), a = adapt(s), d = computed(() => a.get()), e = computed(() => d.get()); c.get(); e.get(); assert.equal(s.on.size, 0);
  const [, one] = watch(() => e.get()), [, two] = watch(() => d.get()); assert.equal(s.on.size, 1); one(); assert.equal(s.on.size, 1); two(); assert.equal(s.on.size, 0);
});
test("a shared computed value isn't worked out again for a second reader or a rerun", () => {
  let runs = 0; const a = signal(1), other = signal(0), c = computed(() => { runs++; return a.get(); }); effect(() => { other.get(); c.get(); }); effect(() => { c.get(); }); other.set(1); assert.equal(runs, 1); a.set(2); assert.equal(runs, 2);
});
test("fifty diamonds in a row stay quick", () => {
  let runs = 0; const a = signal(1); let c = computed(() => a.get()); for (let i = 0; i < 50; i++) { const p = c; const l = computed(() => p.get()), r = computed(() => p.get()); c = computed(() => { runs++; return Math.max(l.get(), r.get()); }); }
  assert.equal(c.get(), 1); a.set(2); assert.equal(c.get(), 2); assert.equal(runs, 100); const [seen] = watch(() => c.get()); a.set(3); same(seen, [2, 3]);
});

// Errors that have nobody left to reach go to the console: what fn reports there.
const reported = (fn) => { const seen = [], before = console.error; console.error = (e) => { seen.push(e.message); }; try { fn(); } finally { console.error = before; } return seen; };
test("a computed value sees an adapted one that was read later", () => {
  const s = store(1), a = adapt(s), on = signal(false), c = computed(() => (on.get() ? a.get() : 1)), d = computed(() => c.get());
  assert.equal(d.get(), 1); on.set(true); assert.equal(d.get(), 1); s.set(2); assert.equal(d.get(), 2);
});
test("an adapted value under many diamonds is looked at once a read", () => {
  let looks = 0; const s = store(1), a = adapt({ get() { looks++; return s.get(); }, subscribe: s.subscribe }); let c = a;
  for (let i = 0; i < 16; i++) { const p = c, l = computed(() => p.get()), r = computed(() => p.get()); c = computed(() => Math.max(l.get(), r.get())); }
  assert.equal(c.get(), 1); looks = 0; s.set(2); assert.equal(c.get(), 2); assert.equal(looks, 1);
});
test("random graphs with adapted values agree too, watched or not", () => {
  for (let round = 440; round < 1000; round++) {
    let seed = round * 7919 + 1; const rnd = (n) => (seed = (seed * 48271) % 2147483647) % n; for (let i = 0; i < 3; i++) rnd(9);
    const roots = Array.from({ length: 5 }, (_, i) => { const s = i < 2 ? signal(rnd(2)) : store(rnd(2)); return { set: s.set, raw: s.get, get: i < 2 ? s.get : adapt(s).get }; }), nodes = [...roots], seen = new Map();
    for (let i = 0; i < 6; i++) { const [x, y, z] = [0, 0, 0].map(() => nodes[rnd(nodes.length)]), by = (k) => () => (x[k]() ? y[k]() : z[k]()); nodes.push({ get: computed(by("get")).get, raw: by("raw") }); }
    const agree = (n) => assert.equal(n.get(), n.raw(), `round ${round}`);
    for (let step = 0; step < 20; step++) {
      const node = nodes[rnd(nodes.length)];
      if (!rnd(8)) { if (seen.has(node)) { seen.get(node).stop(); seen.delete(node); } else { const box = {}; box.stop = effect(() => { box.last = node.get(); }); seen.set(node, box); } }
      batch(() => { for (let k = rnd(2); k >= 0; k--) roots[rnd(5)].set(rnd(2)); if (rnd(2)) agree(node); });
      for (const [n, box] of seen) assert.equal(box.last, n.raw()); agree(nodes[5 + rnd(6)]);
    }
  }
});
test("an effect stopped while a computed value is worked out again lets go of what it reads then", () => {
  const s = store(1), a = adapt(s), x = signal(0), ac = new AbortController(), c = computed(() => { if (x.get()) ac.abort(); return x.get() + a.get(); });
  effect(() => { c.get(); }, { signal: ac.signal }); assert.equal(s.on.size, 1); x.set(1); assert.equal(s.on.size, 0);
});
test("a source's own methods keep their object", () => {
  class Box { #value = 1; #on = new Set(); get() { return this.#value; } set(v) { this.#value = v; for (const f of this.#on) f(); } subscribe(f) { this.#on.add(f); return () => { this.#on.delete(f); }; } }
  const box = new Box(), [seen] = watch(adapt(box).get); box.set(2); same(seen, [1, 2]);
});
test("a change told while subscribing is seen", () => { let v = 1; const a = adapt({ get: () => v, subscribe(f) { v = 2; f(); return () => {}; } }), [seen] = watch(() => a.get()); same(seen, [2]); });
test("a source that calls back as it is subscribed to, then fails, doesn't set its readers off", () => { let runs = 0; const a = adapt({ get: () => 1, subscribe(f) { f(); throw new Error("no sub"); } }); effect(() => { runs++; try { a.get(); } catch {} }); assert.equal(runs, 1); assert.throws(() => a.get(), /no sub/); assert.equal(runs, 1); });
test("a source that couldn't be subscribed to is tried again", () => {
  let broken = true; const s = store(1), a = adapt({ get: s.get, subscribe(f) { if (broken) throw new Error("no sub"); return s.subscribe(f); } }), c = computed(() => a.get());
  assert.throws(() => watch(() => c.get()), /no sub/); broken = false; assert.equal(c.get(), 1); const [seen] = watch(() => c.get()); s.set(2); same(seen, [1, 2]);
});
test("an outer effect runs before the ones inside it, whichever was told first", () => {
  const user = signal("Ann"), name = signal("a"), log = []; effect(() => { if (user.get()) effect(() => { log.push(name.get().toUpperCase()); }); });
  batch(() => { name.set(null); user.set(null); }); same(log, ["A"]);
});
test("an effect made in one that has stopped never runs", () => { const ac = new AbortController(), a = signal(0); let runs = 0; effect(() => { ac.abort(); effect(() => { a.get(); runs++; }); }, { signal: ac.signal }); a.set(1); assert.equal(runs, 0); });
test("a batch's own error comes before an effect's", () => {
  const a = signal(0); effect(() => { if (a.get()) throw new Error("effect"); });
  same(reported(() => { assert.throws(() => batch(() => { a.set(1); throw new Error("fn"); }), /^Error: fn$/); }), ["effect"]);
});
test("another effect's error stops the new one that set it off, but not in a batch", () => {
  const make = () => { const a = signal(0), b = signal(0), box = { runs: 0 }; effect(() => { if (a.get()) throw new Error("other"); }); return { b, box, start: () => effect(() => { box.runs++; b.get(); a.set(1); }) }; };
  const alone = make(); assert.throws(alone.start, /other/); alone.b.set(1); assert.equal(alone.box.runs, 1);
  const inside = make(); assert.throws(() => batch(() => { inside.start(); }), /other/); inside.b.set(1); assert.equal(inside.box.runs, 2);
});
test("a cleanup that throws doesn't skip the run after it", () => { const a = signal(0), log = []; effect(() => { const n = a.get(); log.push(n); return () => { if (!n) throw new Error("cleanup"); }; }); assert.throws(() => a.set(1), /cleanup/); a.set(2); same(log, [0, 1, 2]); });
test("a source that throws as it is let go doesn't keep the others", () => {
  const s = store(1), bad = adapt({ get: () => 1, subscribe: () => () => { throw new Error("off"); } }), good = adapt(s), log = [], stop = effect(() => { bad.get(); good.get(); return () => { log.push("clean"); }; });
  same(reported(stop), ["off"]); same(log, ["clean"]); assert.equal(s.on.size, 0);
});

// An effect holding others: one cleans up by setting what the next, and one inside that, read.
const family = (options) => {
  const user = signal("Ann"), log = [], stop = effect(() => { effect(() => () => { user.set(null); }); effect(() => { log.push(user.get().length); effect(() => { log.push(user.get()); }); }); }, options); return { log, stop, user };
};
test("no inner effect runs once its outer one is stopping, however it is stopped", () => {
  const plain = family(); plain.stop(); same(plain.log, [3, "Ann"]); const ac = new AbortController(), aborted = family({ signal: ac.signal }); ac.abort(); same(aborted.log, [3, "Ann"]);
  const user = signal("Ann"), log = []; assert.throws(() => effect(() => { effect(() => () => { user.set(null); }); effect(() => { log.push(user.get().length); }); throw new Error("no"); }), /no/); same(log, [3]);
});
test("one abort stops every effect it is given to before any runs again", () => {
  const ac = new AbortController(), { signal: owner } = ac, user = signal("Ann"), log = []; effect(() => () => { user.set(null); }, { signal: owner });
  effect(() => { log.push(user.get()?.length); effect(() => { log.push(user.get()); }); }, { signal: owner }); const [other] = watch(() => user.get()); ac.abort(); same(log, [3, "Ann"]); same(other, ["Ann", null]);
});
test("a source that couldn't be subscribed to is tried again from any height", () => {
  let broken = true, looks = 0; const s = store(1), a = adapt({ get() { looks++; return s.get(); }, subscribe(f) { if (broken) throw new Error("no sub"); return s.subscribe(f); } }); let top = a;
  for (let i = 0; i < 16; i++) { const p = top, l = computed(() => p.get()), r = computed(() => p.get()); top = computed(() => Math.max(l.get(), r.get())); }
  const [seen] = watch(() => { try { return top.get(); } catch (e) { return e.message; } }); same(seen, ["no sub"]); assert.throws(() => top.get(), /no sub/); same(seen, ["no sub"]);
  broken = false; looks = 0; assert.equal(top.get(), 1); assert.equal(looks, 1); assert.equal(s.on.size, 1); same(seen, ["no sub", 1]); s.set(2); same(seen, ["no sub", 1, 2]);
});
test("whoever connects to a source tells every effect that waited for it", () => {
  let broken = true; const s = store(1), a = adapt({ get: s.get, subscribe(f) { if (broken) throw new Error("no sub"); return s.subscribe(f); } }), one = computed(() => a.get()), ten = computed(() => a.get() * 10), caught = computed(() => { try { return a.get(); } catch { return -1; } });
  const [first] = watch(() => { try { return one.get(); } catch (e) { return e.message; } }), [early] = watch(() => caught.get()); same(early, [-1]); broken = false; const [second] = watch(() => ten.get()); same(first, ["no sub", 1]); same(early, [-1, 1]);
  s.set(2); same(first, ["no sub", 1, 2]); same(early, [-1, 1, 2]); same(second, [10, 20]); assert.equal(s.on.size, 1);
});
test("a connected source's value stands until it tells of a change", () => {
  let v = 1, tell; const a = adapt({ get: () => ({ v }), subscribe(f) { tell = f; return () => {}; } }), twice = computed(() => a.get().v * 2), go = signal(0), [seen] = watch(() => { go.get(); return [a.get().v, twice.get()]; });
  v = 2; go.set(1); same([a.get().v, twice.get()], [1, 2]); tell(); same(seen, [[1, 2], [1, 2], [2, 4]]);
});
test("an effect that sets a signal and throws in its first run is stopped before anything runs", () => {
  let runs = 0; const a = signal(0); assert.throws(() => effect(() => { runs++; a.set(a.get() + 1); throw new Error("no"); }), /no/); assert.equal(runs, 1); assert.equal(a.get(), 1);
  const user = signal("Ann"), log = []; assert.throws(() => effect(() => { effect(() => { log.push(user.get()?.length); }); user.set(null); throw new Error("no"); }), /no/); same(log, [3]);
});
test("what cleanups set reaches others once, when everything has stopped", () => { const a = signal(0), stop = effect(() => { for (const n of [1, 2, 3]) effect(() => () => { a.set(n); }); }), [seen] = watch(() => a.get()); stop(); assert.equal(seen.length, 2); });
test("a cleanup's error at an abort is reported, and the others still stop", () => {
  const ac = new AbortController(), log = []; effect(() => () => { throw new Error("cleanup"); }, { signal: ac.signal }); effect(() => () => { log.push("clean"); }, { signal: ac.signal }); same(reported(() => { ac.abort(); }), ["cleanup"]); same(log, ["clean"]);
});
test("the error of an effect that never settles comes with its cleanup's", () => { const go = signal(0), a = signal(0); effect(() => { if (go.get()) a.set(a.get() + 1); return () => { if (a.get() > 99) throw new Error("cleanup"); }; }); assert.throws(() => go.set(1), (e) => [e, ...e.errors].some((x) => /100 runs/.test(x.message)) || e.errors.some((x) => x.errors?.some((y) => /100 runs/.test(y.message)))); });

const TICKETS = () => ({ tickets: [{ id: "a", title: "Print", closed: false }, { id: "b", title: "Lights", closed: true }, { id: "c", title: "Passes", closed: false }], view: "All" });
const titled = (next) => next.tickets.filter((t) => !t.title.trim()).map((t) => `${t.id} needs a title.`);
const queue = (more) => createStore({ value: TICKETS(), check: titled, ...more });
// A session that keeps the state and its history itself, as methods on one object.
class Kept { #doc; #on = new Set(); history = []; locked = false; constructor(doc) { this.#doc = doc; } get listeners() { return this.#on.size; } get() { return this.#doc; } subscribe(f) { this.#on.add(f); return () => { this.#on.delete(f); }; }
  #tell(doc) { this.#doc = doc; for (const f of [...this.#on]) f(); } commit(next, now) { if (this.locked) return ["The session is locked."]; this.history.push(now); this.#tell(next); } undo() { this.#tell(this.history.pop()); } }
test("a source that calls back at every read with no change stops its effect", () => {
  let tell; const a = adapt({ get() { tell?.(); return 1; }, subscribe(f) { tell = f; return () => { tell = undefined; }; } }), go = signal(0);
  assert.throws(() => { effect(() => { a.get(); go.get(); }); go.set(1); }, /calls back each time it is read/);
});
test("a chain of effects may look at one many times", () => {
  const steps = Array.from({ length: 10500 }, () => signal(0)), done = signal(0), any = computed(() => done.get() > 0), [seen] = watch(() => any.get());
  steps.slice(1).forEach((next, i) => effect(() => { if (steps[i].get()) { done.set(i + 1); next.set(1); } }));
  steps[0].set(1); same([seen, steps.at(-1).get()], [[false, true], 1]);
});
test("a connected source is read once for each callback", () => {
  let v = 1, gets = 0, tell; const a = adapt({ get() { gets++; return v; }, subscribe(f) { tell = f; return () => {}; } }), [seen] = watch(() => a.get());
  v = 2; tell(); const at = gets; a.get(); a.get(); same([seen, gets], [[1, 2], at]);
});
test("effects wait for the end of a read whose source sets a signal", () => {
  const n = signal(0), log = []; watch(() => log.push(n.get())); let v = 0;
  const a = adapt({ get() { n.set(++v); return v; }, subscribe: () => () => {} }), c = computed(() => { a.get(); log.push("read"); });
  c.get(); same(log, [0, "read", 1]);
});
test("a source read unwatched and then watched in one read is subscribed to", () => {
  let v = 1, tell; const a = adapt({ get: () => v, subscribe(f) { tell = f; return () => {}; } }), b = adapt({ get: () => a.get(), subscribe: () => () => {} });
  const c = computed(() => { b.get(); return a.get(); }), [seen] = watch(() => c.get()); v = 2; tell?.(); same(seen, [1, 2]);
});
test("a wait for a source outlives a look that finds nothing new", () => {
  let broken = true; const n = signal(0), odd = computed(() => n.get() % 2), a = adapt({ get: () => 5, subscribe() { if (broken) throw new Error("no"); return () => {}; } });
  const safe = computed(() => { try { return a.get(); } catch { return 0; } }), c = computed(() => safe.get() + odd.get()), [seen] = watch(() => c.get());
  n.set(2); broken = false; c.get(); same(seen, [0, 5]);
});
test("a store saves a whole valid change, once for each effect", () => {
  const s = queue(), [seen] = watch(() => s.get().tickets.map((t) => t.title).join()); same(s.set((now) => ({ ...now, view: "Open", tickets: now.tickets.slice(1) })), []);
  same(seen, ["Print,Lights,Passes", "Lights,Passes"]); assert.equal(s.get().view, "Open");
});
test("a refused change alters nothing and says why", () => {
  const s = queue(), before = s.get(), copy = structuredClone(before), [seen] = watch(() => s.get());
  same(s.set((now) => ({ view: "Closed", tickets: now.tickets.map((t) => ({ ...t, title: "" })) })), ["a needs a title.", "b needs a title.", "c needs a title."]);
  assert.equal(s.get(), before); same(before, copy); assert.equal(seen.length, 1); assert.throws(() => s.set(() => { throw new Error("oops"); }), /oops/); assert.equal(s.get(), before); same(s.update("tickets", "a", { title: "x" }), []);
});
test("a state can't be changed in place", () => {
  const s = queue(); assert.throws(() => { s.get().tickets[0].title = "x"; }, TypeError); assert.throws(() => s.set((now) => { now.tickets.pop(); return now; }), TypeError); assert.equal(s.get().tickets.length, 3);
  const mine = { ...s.get(), extra: { deep: [1] } }; s.set(() => mine); assert.throws(() => { mine.extra.deep.push(2); }, TypeError); const day = new Date(0); s.set((now) => ({ ...now, day })); assert.equal(s.get().day, day); day.setTime(1);
  assert.throws(() => createStore({ value: { n: 1 }, check: (next) => { next.n = 2; return []; } }), TypeError);
});
test("set wants the whole next state, at once", () => { const s = queue(); assert.throws(() => s.set(() => {}), /whole next state/); assert.throws(() => s.set(async (now) => now), /whole next state/); same(s.set((now) => now), []); });
test("a first value that isn't valid throws", () => { assert.throws(() => createStore({ value: { tickets: [{ id: "a", title: "" }] }, check: titled }), /a needs a title/); });
test("a write through a filtered and sorted view reaches its own row", () => {
  const s = queue(), view = computed(() => s.get().tickets.filter((t) => !t.closed).sort((x, y) => x.title.localeCompare(y.title, "en"))); assert.equal(view.get()[0].id, "c"); assert.equal(view.set, undefined);
  const [a, b] = s.get().tickets; same(s.update("tickets", view.get()[0].id, { title: "Zebra" }), []); same(view.get().map((t) => t.id), ["a", "c"]); same(s.get().tickets.map((t) => t.title), ["Print", "Lights", "Zebra"]); assert.ok(s.get().tickets[0] === a && s.get().tickets[1] === b);
});
test("update refuses an ID it can't place, and never changes one", () => {
  const s = createStore({ value: { rows: [{ id: 1, n: 0 }, { id: 2, n: 0 }, { id: 2, n: 0 }], note: "x" } }), before = s.get();
  same(s.update("rows", 9, { n: 1 }), ["rows has no row with the id 9."]); same(s.update("rows", "1", { n: 1 }), ["rows has no row with the id 1."]); same(s.update("rows", 2, { n: 1 }), ["rows has more than one row with the id 2."]);
  same(s.update("rows", 1, { id: 3 }), ["A row keeps its id: 1 can't become 3."]); for (const list of ["note", "none", "constructor", "__proto__"]) same(s.update(list, 1, { n: 1 }), [`There is no list ${list}.`]); assert.equal(s.get(), before);
  same(s.update("rows", 1, { n: 0 }), []); assert.equal(s.get(), before); const other = createStore({ key: "no", value: { rows: [{ no: 7, n: 0 }] } }); same(other.update("rows", 7, { n: 1 }), []); assert.equal(other.get().rows[0].n, 1);
});
test("a draft is kept apart, shared, and survives other changes", () => {
  const s = queue(), d = s.draft("tickets", "a", "title"), [state] = watch(() => s.get()), [seen] = watch(() => d.get()), [other] = watch(() => s.draft("tickets", "b", "title").get());
  d.set("Pr"); assert.equal(s.draft("tickets", "a", "title").get(), "Pr"); assert.equal(state.length, 1); s.set((now) => ({ ...now, tickets: now.tickets.toReversed() })); s.update("tickets", "a", { closed: true }); same(seen, ["Print", "Pr"]); same(other, ["Lights"]);
  same(d.save(), []); same(seen, ["Print", "Pr"]); assert.equal(s.get().tickets[2].title, "Pr"); s.update("tickets", "a", { title: "New" }); assert.equal(d.get(), "New");
});
test("a draft that isn't valid stays, and saves nothing", () => {
  const s = queue(), before = s.get(), d = s.draft("tickets", "a", "title"); d.set(" "); same(d.save(), ["a needs a title."]); assert.equal(d.get(), " "); assert.equal(s.get(), before); d.discard(); assert.equal(d.get(), "Print"); d.discard(); same(d.save(), []); assert.equal(s.get(), before);
});
test("a draft set back to the saved value is gone", () => { const s = queue(), d = s.draft("tickets", "a", "title"); d.set("x"); d.set("Print"); s.update("tickets", "a", { title: "Other" }); assert.equal(d.get(), "Other"); });
test("a draft whose row has gone stays until it is back or discarded", () => {
  const s = queue(), before = s.get(), d = s.draft("tickets", "a", "title"); d.set("x"); s.set((now) => ({ ...now, tickets: now.tickets.slice(1) })); same(d.save(), ["tickets has no row with the id a."]); assert.equal(d.get(), "x"); s.set(() => before); same(d.save(), []); assert.equal(s.get().tickets[0].title, "x");
  const none = s.draft("tickets", "zz", "title"); assert.equal(none.get(), undefined);
});
test("a store on a session leaves the state and the history there", () => {
  const kept = new Kept(TICKETS()), s = createStore({ get: () => kept.get(), subscribe: (f) => kept.subscribe(f), commit: (next, now) => kept.commit(next, now), check: titled }), [seen, stop] = watch(() => s.get().tickets[0].title);
  same(s.update("tickets", "a", { title: "x" }), []); assert.equal(kept.get().tickets[0].title, "x"); assert.equal(kept.history.length, 1); kept.undo(); same(seen, ["Print", "x", "Print"]);
  same(s.update("tickets", "a", { title: "" }), ["a needs a title."]); assert.equal(kept.history.length, 0); kept.locked = true; const d = s.draft("tickets", "a", "title"); d.set("y"); same(d.save(), ["The session is locked."]); assert.equal(d.get(), "y"); stop(); assert.equal(kept.listeners, 0); kept.locked = false; same(d.save(), []); assert.equal(s.get().tickets[0].title, "y");
});
test("a session is called as its own object, and given nothing frozen", () => { const kept = new Kept(TICKETS()), s = createStore(kept); same(s.update("tickets", "a", { title: "x" }), []); assert.equal(s.get().tickets[0].title, "x"); assert.ok(!Object.isFrozen(kept.get())); });
test("an effect's error doesn't cut a session off in the middle", () => {
  const kept = new Kept(TICKETS()), s = createStore(kept); let told = 0; effect(() => { if (s.get().view === "bad") throw new Error("effect"); }); kept.subscribe(() => { told++; });
  assert.throws(() => s.set((now) => ({ ...now, view: "bad" })), /effect/); assert.equal(told, 1); assert.equal(kept.get().view, "bad");
});
test("a change inside a change, a check or a computed value is refused", () => {
  const s = queue(), before = s.get(); assert.throws(() => s.set((now) => { s.update("tickets", "a", { title: "x" }); return now; }), /while a change/); assert.throws(() => computed(() => s.set((now) => ({ ...now }))).get(), /computed value/);
  const kept = new Kept(TICKETS()), k = createStore(kept); assert.throws(() => computed(() => k.update("tickets", "a", { title: "x" })).get(), /computed value/); assert.equal(kept.history.length, 0);
  const t = createStore({ value: { n: 0 }, check: (next, now) => { if (now) t.set(() => ({ n: 9 })); return []; } }); assert.throws(() => t.set(() => ({ n: 1 })), /while a change/); assert.equal(t.get().n, 0); assert.equal(s.get(), before);
});
test("changing a store in an effect doesn't watch it", () => { let runs = 0; const go = signal(0), s = queue(); effect(() => { runs++; s.set((now) => ({ ...now, view: `v${go.get()}` })); }); s.update("tickets", "a", { title: "x" }); assert.equal(runs, 1); go.set(1); assert.equal(runs, 2); assert.equal(s.get().view, "v1"); });
test("random changes and drafts agree with a plain copy", () => {
  let seed = 5; const rnd = (n) => (seed = (seed * 48271) % 2147483647) % n;
  for (let round = 0; round < 200; round++) {
    const session = round % 2 && new Kept(TICKETS()), s = session ? createStore({ get: () => session.get(), subscribe: (f) => session.subscribe(f), commit: (n, o) => session.commit(n, o), check: titled }) : queue(); let plain = TICKETS(); const typed = new Map();
    const box = {}, stop = effect(() => { box.state = s.get(); box.text = ["a", "b", "c"].map((id) => s.draft("tickets", id, "title").get()); });
    const put = (id, fields) => { const next = structuredClone(plain), r = next.tickets.find((t) => t.id === id); if (!r) return 1; Object.assign(r, fields); const bad = titled(next).length; if (!bad) plain = next; return bad; };
    for (let step = 0; step < 30; step++) {
      const id = "abc"[rnd(3)], title = ["", "x", "y", "Print"][rnd(4)], d = s.draft("tickets", id, "title"), saved = plain.tickets.find((t) => t.id === id)?.title;
      const act = rnd(6);
      if (act === 0) assert.equal(s.update("tickets", id, { title }).length > 0, put(id, { title }) > 0);
      if (act === 1) { d.set(title); if (title === saved) typed.delete(id); else typed.set(id, title); }
      if (act === 2) { const had = typed.has(id), bad = had ? put(id, { title: typed.get(id) }) : 0; assert.equal(d.save().length > 0, bad > 0); if (!bad) typed.delete(id); }
      if (act === 3) { d.discard(); typed.delete(id); }
      if (act === 4) { s.set((now) => ({ ...now, tickets: now.tickets.toReversed() })); plain = { ...plain, tickets: plain.tickets.toReversed() }; }
      if (act === 5 && plain.tickets.length > 1) { s.set((now) => ({ ...now, tickets: now.tickets.filter((t) => t.id !== id) })); plain = { ...plain, tickets: plain.tickets.filter((t) => t.id !== id) }; }
      same(s.get(), plain); same(box.state, plain); same(box.text, ["a", "b", "c"].map((k) => (typed.has(k) ? typed.get(k) : plain.tickets.find((t) => t.id === k)?.title)));
    }
    stop();
  }
});
test("a write builds on what a session holds, also before it tells", () => {
  let doc = { a: 0, b: 0 }, tell; const s = createStore({ get: () => doc, subscribe(f) { tell = f; return () => {}; }, commit(next) { doc = next; } }), [seen] = watch(() => s.get());
  s.set((now) => ({ ...now, a: 1 })); s.set((now) => ({ ...now, b: 1 })); same(doc, { a: 1, b: 1 }); assert.equal(seen.length, 1); tell(); same(seen.at(-1), { a: 1, b: 1 }); assert.equal(seen.length, 2);
});
// A session that hands out a copy each time.
const copies = (doc) => { const on = new Set(), history = []; return { history, now: () => doc, get: () => structuredClone(doc), subscribe(f) { on.add(f); return () => { on.delete(f); }; }, commit(next, now) { history.push(now); doc = next; for (const f of [...on]) f(); } }; };
test("a session that hands out copies saves a row and a draft", () => {
  const kept = copies(TICKETS()), s = createStore(kept), d = s.draft("tickets", "b", "title"); same(s.update("tickets", "a", { title: "x" }), []); d.set("y"); same(d.save(), []);
  same(kept.now().tickets.map((t) => t.title), ["x", "y", "Passes"]); assert.equal(d.get(), "y"); assert.equal(kept.history.length, 2);
});
test("drafts tell 1 from \"1\", and an ID is a text or a number", () => {
  const s = createStore({ value: { rows: [{ id: 1, t: "A" }, { id: "1", t: "B" }, { t: "no ID" }] } }), before = s.get(); s.draft("rows", 1, "t").set("typed"); assert.equal(s.draft("rows", "1", "t").get(), "B");
  for (const id of [{}, Symbol("a"), undefined, null]) { assert.throws(() => s.draft("rows", id, "t"), /a text or a number/); assert.throws(() => s.update("rows", id, { t: "x" }), /a text or a number/); } assert.equal(s.get(), before);
});
test("a long list is held whole, and an error on the way holds nothing", () => {
  const rows = Array.from({ length: 300000 }, (_, i) => ({ id: i, n: 0 })), s = createStore({ value: { rows: [] } }); same(s.set(() => ({ rows })), []); assert.ok([0, 299999].every((i) => Object.isFrozen(s.get().rows[i])));
  let broken = true; const inner = { n: 0 }, odd = { inner, get now() { if (broken) throw new Error("no"); return 1; } }; assert.throws(() => s.set(() => ({ rows: [], odd })), /no/); assert.ok(!Object.isFrozen(odd)); broken = false; same(s.set(() => ({ rows: [], odd })), []); assert.ok(Object.isFrozen(inner));
  let stuck = true; const deep = { n: 0 }, next = { rows: [], a: { deep }, z: new Proxy({}, { preventExtensions(on) { return !stuck && Reflect.preventExtensions(on); } }) }; for (const _ of [1, 2]) assert.throws(() => s.set(() => next), TypeError); assert.notEqual(s.get(), next); stuck = false; same(s.set(() => next), []); assert.ok(Object.isFrozen(deep));
  const round = { rows: [], self: null }; round.self = round; same(s.set(() => round), []); assert.ok(Object.isFrozen(round));
});
test("a check that answers with anything but a list saves nothing", () => {
  for (const said of [undefined, true, 0, "no", {}, new Set(), Promise.resolve([])]) { let first = true; const s = createStore({ value: { n: 0 }, check: () => (first ? ((first = false), []) : said) }); assert.throws(() => s.set(() => ({ n: 1 })), /a list of problems/); assert.equal(s.get().n, 0); }
  assert.throws(() => createStore({ value: { n: 0 }, check: () => "no" }), /a list of problems/);
});
test("a store wants a value or a whole session, and a state is an object", () => {
  for (const options of [{}, { value: 1 }, { value: null }, { get: () => ({}), subscribe: () => () => {} }, { commit() {} }, { value: {}, commit() {} }, undefined, null]) assert.throws(() => createStore(options), /a value to hold, or a session/); const s = queue(); for (const next of [null, 1, "x"]) assert.throws(() => s.set(() => next), /whole next state/);
});
test("a commit returns a list or nothing", () => {
  let doc = { n: 0 }, said; const s = createStore({ get: () => doc, subscribe: () => () => {}, commit(next) { doc = next; return said; } }); for (said of [undefined, []]) same(s.set((now) => ({ n: now.n + 1 })), []); assert.equal(doc.n, 2); said = ["no"]; s.set(() => ({ n: 3 })).push("mine"); same(said, ["no"]); for (said of [3, true, false, null, "no", {}, Promise.resolve()]) assert.throws(() => s.set(() => ({ n: 9 })), /a list of problems, or nothing/);
});
test("a listener of the session can't write through the store while it saves", () => { const kept = new Kept(TICKETS()), s = createStore(kept), refused = []; kept.subscribe(() => { try { s.update("tickets", "b", { title: "x" }); } catch (error) { refused.push(error.message); } }); same(s.update("tickets", "a", { title: "y" }), []); assert.equal(refused.length, 1); assert.match(refused[0], /worked out or saved/); assert.equal(kept.history.length, 1); });
test("a saved draft and its state change together", () => {
  let doc = TICKETS(); const on = new Set(), s = createStore({ get: () => doc, subscribe(f) { on.add(f); return () => on.delete(f); }, commit(next) { doc = { ...next, tickets: next.tickets.map((t) => ({ ...t, title: t.title.trim() })) }; for (const f of [...on]) f(); } }), d = s.draft("tickets", "a", "title"); d.set(" x ");
  const [seen] = watch(() => [s.get().tickets[0].title, d.get()].join("|")); same(d.save(), []); same(seen, ["Print| x ", "x|x"]);
});
test("what a check reads isn't watched, its list isn't handed out, and the same state isn't saved again", () => {
  const limit = signal(1), problems = ["no"]; let runs = 0, bad = false; const s = createStore({ value: { n: 0 }, check: () => { limit.get(); return bad ? problems : []; } }); effect(() => { runs++; s.set(() => ({ n: 1 })); }); limit.set(2); assert.equal(runs, 1);
  bad = true; s.set(() => ({ n: 2 })).push("mine"); same(problems, ["no"]); const kept = new Kept(TICKETS()), k = createStore(kept); same(k.set((now) => now), []); assert.equal(kept.history.length, 0);
});
test("a list and a field have a text for a name", () => {
  const f = Symbol("a"), s = createStore({ value: { rows: [{ id: 1, 5: "five", [f]: "A" }], [f]: [] } }), before = s.get(); for (const write of [() => s.update("rows", 1, { [f]: "x" }), () => s.update(f, 1, {}), () => s.draft("rows", 1, f), () => s.draft(f, 1, "t")]) assert.throws(write, /not a symbol/);
  for (const fields of [null, undefined, "t"]) assert.throws(() => s.update("rows", 1, fields), /the fields to change/); assert.equal(s.get(), before); s.draft("rows", 1, 5).set("typed"); assert.equal(s.draft("rows", 1, "5").get(), "typed");
});
test("update and drafts want a plain object, and set takes any", () => {
  class Doc { constructor(rows) { this.rows = rows; } with(rows) { return new Doc(rows); } }
  const row = { id: "a", t: "A" }, list = Object.assign([1], { rows: [row] }), odd = Object.create({ mine: 1 }); odd.rows = [row];
  for (const value of [new Doc([row]), list, odd]) {
    const own = createStore({ value }), kept = new Kept(value), session = createStore(kept);
    for (const s of [own, session]) { const d = s.draft("rows", "a", "t"); for (const write of [() => s.update("rows", "a", { t: "B" }), () => s.update("rows", "a", {}), () => s.update("none", "a", {}), d.get, () => d.set("B")]) assert.throws(write, /plain object/); assert.equal(s.get(), value); }
    assert.equal(kept.history.length, 0);
  }
  const later = createStore({ value: { rows: [row] } }), typed = later.draft("rows", "a", "t"); typed.set("B"); later.set(() => new Doc([row])); assert.throws(typed.save, /plain object/); assert.equal(later.get().rows[0].t, "A"); later.set(() => ({ rows: [row] })); same(typed.save(), []);
  const s = createStore({ value: new Doc([row]) }); same(s.set((now) => now.with([])), []); assert.ok(s.get() instanceof Doc);
  for (const value of [Object.assign(Object.create(null), { rows: [row] }), runInNewContext("({ rows: [{ id: 'a', t: 'A' }] })")]) { const p = createStore({ value }); same(p.update("rows", "a", { t: "B" }), []); assert.equal(p.get().rows[0].t, "B"); }
});
test("update takes a row with very many fields", () => { const s = createStore({ value: { rows: [{ id: 1 }] } }), many = Object.fromEntries(Array.from({ length: 300000 }, (_, i) => [`f${i}`, i])); same(s.update("rows", 1, many), []); assert.equal(s.get().rows[0].f299999, 299999); });
test("a draft set back to what a session holds is gone, told or not", () => {
  let doc = TICKETS(), tell = () => {}; const s = createStore({ get: () => doc, subscribe(f) { tell = f; return () => {}; }, commit(next) { doc = next; } }), d = s.draft("tickets", "a", "title"), [seen] = watch(d.get);
  same(s.update("tickets", "a", { title: "new" }), []); d.set("new"); tell(); same(seen, ["Print", "new"]); same(s.update("tickets", "a", { title: "newer" }), []); tell(); assert.equal(d.get(), "newer");
});

// Enough of a page for each: a parent with children, what has the focus, and listeners. As in a browser, insertBefore takes the
// focus from what it moves and moveBefore doesn't. test/each.py runs each in browsers.
class Node {
  constructor(nodeType, doc, native) { Object.assign(this, { nodeType, doc, parentNode: null, kids: [], moves: 0, tagName: "LI", tabIndex: 0, on: {} }); if (native) this.moveBefore = (node, before) => this.put(node, before); }
  get ownerDocument() { return this.doc; } getRootNode() { return this.doc; }
  get firstChild() { return this.kids[0] || null; } get nextSibling() { const k = this.parentNode.kids; return k[k.indexOf(this) + 1] || null; } get previousElementSibling() { const k = this.parentNode.kids; return k[k.indexOf(this) - 1] || null; } removeChild(node) { node.remove(); }
  put(node, before) { const k = node.parentNode?.kids; if (k) k.splice(k.indexOf(node), 1); node.parentNode = this; this.kids.splice(before ? this.kids.indexOf(before) : this.kids.length, 0, node); node.moves++; }
  insertBefore(node, before) { node.remove(); this.put(node, before); } append(node) { this.insertBefore(node, null); }
  remove() { const p = this.parentNode; if (!p) return; p.kids.splice(p.kids.indexOf(this), 1); this.parentNode = null; if (this.doc.activeElement === this) { this.doc.activeElement = null; this.doc.lost = true; } }
  focus() { if (this.tabIndex >= 0 || this.has) this.doc.activeElement = this; } contains(node) { return node === this; } matches(what) { return what.startsWith('[tabindex') && this.tabIndex < 0; }
  hasAttribute() { return false; } setAttribute() { this.has = true; } removeAttribute() { this.has = false; }
  querySelector() { return null; } querySelectorAll() { return []; } addEventListener(type, fn) { this.on[type] = fn; }
}
const page = (list, options, more = () => {}, native = false) => {
  const doc = { activeElement: null, createComment: () => new Node(8, doc) }, parent = new Node(1, doc, native), log = [];
  let built = 0; const stop = each(parent, list, (item, gone) => { built++; const el = new Node(1, doc), { id } = item.get(); effect(() => { el.text = item.get().t; log.push(`run ${id}`); return () => log.push(`clean ${id}`); }); gone.addEventListener("abort", () => log.push(`gone ${id}`)); more(item, el); return el; }, options);
  return { doc, parent, log, stop, built: () => built, text: () => parent.kids.filter((k) => k.nodeType === 1).map((k) => k.text).join("") };
};
const R = (text) => [...text].map((id) => ({ id, t: id }));
test("each builds a row once and runs only what changed", () => {
  const list = signal(R("abc")), p = page(list), [a] = p.parent.kids; assert.equal(p.text(), "abc"); p.log.length = 0;
  const [, b, c] = list.get(); list.set([c, b, { id: "a", t: "A" }]); same([p.text(), p.built(), p.parent.kids[2] === a], ["cbA", 3, true]); same(p.log, ["clean a", "run a"]); list.set(R("bd")); same(p.log.filter((x) => x.startsWith("gone")).sort(), ["gone a", "gone c"]);
  p.log.length = 0; p.stop(); p.stop(); same(p.log.sort(), ["clean b", "clean d", "gone b", "gone d"]); assert.equal(p.parent.kids.length, 0); list.set(R("x")); assert.equal(p.built(), 4);
});
test("each moves the fewest rows", () => { const list = signal(R("abcdef")), p = page(list), start = p.parent.kids.map((k) => k.moves); list.set(R("fabcde")); same(p.parent.kids.slice(0, 6).map((k) => k.moves), [2, 1, 1, 1, 1, 1]); assert.equal(start.length, 7); });
test("each leaves a row in use where it is", () => { const list = signal(R("abcd")), p = page(list), b = p.parent.kids[1]; p.doc.activeElement = b; for (const next of ["badc", "dcba", "cabd", "bdac"]) { list.set(R(next)); assert.equal(p.text(), next); } assert.equal(b.moves, 1); });
test("each refuses a list it can't draw and changes nothing", () => {
  const list = signal(R("ab")), p = page(list, {}, (item) => { if (item.get().t === "!") throw new Error("no such row"); }), kids = [...p.parent.kids];
  for (const [next, why] of [[[...R("ab"), { id: "a", t: "x" }], /Two rows have the id a/], [[{ id: "a", t: "x" }, {}], /Row 1 has no id/], [[{ id: NaN }], /Row 0 has no id/], [[null], /Row 0 has no id/], ["ab", /holds an array/], [[{ id: "a", t: "x" }, { id: "z", t: "z" }, { id: "y", t: "!" }], /no such row/]]) { assert.throws(() => list.set(next), why); same(p.parent.kids, kids); assert.equal(p.text(), "ab"); }
  assert.equal(p.log.filter((x) => x === "gone z").length, 1); list.set(R("ba")); assert.equal(p.text(), "ba");
  const { parent } = p, held = parent.kids.length; assert.throws(() => each(parent, signal(R("q")), () => "text"), /one element/); assert.throws(() => each(parent, R("q"), () => null), /takes a signal/); assert.equal(parent.kids.length, held);
});
test("each takes 1 and \"1\" for two rows, another key, a signal and the effect around it", () => {
  const list = signal([{ n: 1, t: "x" }, { n: "1", t: "y" }]), life = new AbortController(), p = page(list, { key: "n", signal: life.signal }); assert.equal(p.text(), "xy"); life.abort(); assert.equal(p.parent.kids.length, 0);
  const on = signal(true); let q; effect(() => { if (on.get()) q = page(signal(R("ab"))); }); assert.equal(q.text(), "ab"); on.set(false); assert.equal(q.parent.kids.length, 0); assert.equal(q.log.filter((x) => x.startsWith("gone")).length, 2);
});
test("each doesn't watch what a row reads while it builds", () => { const other = signal(0), list = signal(R("a")), p = page(list, {}, () => other.get()); p.log.length = 0; other.set(1); same([p.built(), p.log], [1, []]); });
test("each moves a row in use with moveBefore, so it keeps the focus", () => { const list = signal(R("abcd")), p = page(list, {}, () => {}, true), [a, , , d] = p.parent.kids; for (const el of [a, d]) { p.doc.activeElement = el; for (const next of ["dbca", "abcd", "cadb", "bdac"]) { list.set(R(next)); same([p.text(), p.doc.activeElement === el, p.doc.lost], [next, true, undefined]); } } });
test("each moves the other rows around a textarea in use, from which moveBefore takes the focus in Firefox", () => { for (const inside of [false, true]) { const list = signal(R("abc")), p = page(list, {}, () => {}, true), [a] = p.parent.kids, at = a.moves; if (inside) a.shadowRoot = { activeElement: { localName: "textarea" } }; else a.localName = "textarea"; a.focus(); list.set(R("bca")); same([p.text(), a.moves], ["bca", at]); } });
test("two rows in use that would cross wait until one is let go", async () => {
  const list = signal(R("abc")), p = page(list), [a, , c] = p.parent.kids; p.doc.activeElement = a; c.matches = () => true;
  list.set([{ id: "c", t: "C" }, ...R("zba")]); same([p.text(), a.moves, c.moves, p.doc.activeElement === a], ["abCz", 1, 1, true]);
  p.doc.activeElement = null; p.parent.on.focusout(); assert.equal(p.text(), "abCz"); await new Promise((done) => setTimeout(done, 5)); assert.equal(p.text(), "Czba");
  p.doc.activeElement = p.parent.kids[3]; list.set(R("abzc")); p.stop(); p.parent.on.focusout(); await new Promise((done) => setTimeout(done, 5)); assert.equal(p.parent.kids.length, 0);
});
test("two rows in use that would cross go on when what has the focus is removed, which tells nobody in WebKit", async () => {
  let look; globalThis.MutationObserver = class { constructor(fn) { look = fn; } observe() {} disconnect() {} };
  try {
    const list = signal(R("abc")), p = page(list), [a, , c] = p.parent.kids; p.doc.activeElement = a; c.matches = () => true;
    list.set(R("cba")); look(); await new Promise((done) => setTimeout(done, 5)); assert.equal(p.text(), "abc"); p.doc.activeElement = null; look(); await new Promise((done) => setTimeout(done, 5)); assert.equal(p.text(), "cba");
  } finally { delete globalThis.MutationObserver; }
});
test("each stopped in the middle of an update leaves nothing on the page", () => {
  const stops = { "a leaving row's gone": (p) => p.at.a.gone.addEventListener("abort", p.end), "a leaving row's cleanup": (p) => { p.at.a.clean = p.end; }, "a new row": (p) => { p.fresh = p.end; }, "a move": (p) => { p.parent.put = function (...x) { Node.prototype.put.apply(this, x); p.end(); }; }, "a removal": (p) => { p.at.a.el.remove = function () { Node.prototype.remove.call(this); p.end(); }; } };
  for (const [when, set] of Object.entries(stops)) for (const abort of [true, false]) {
    const doc = { activeElement: null, createComment: () => new Node(8, doc) }, parent = new Node(1, doc), life = new AbortController(), list = signal(R("abc")), p = { parent, at: {}, fresh() {} }, gone = [], cleaned = [];
    const stop = each(parent, list, (item, over) => { const { id } = item.get(), at = p.at[id] = { el: new Node(1, doc), gone: over }; effect(() => () => { cleaned.push(id); at.clean?.(); }); over.addEventListener("abort", () => gone.push(id)); p.fresh(); return at.el; }, { signal: life.signal });
    p.end = () => abort ? life.abort() : stop(); set(p); list.set(R("bxc"));
    same([when, parent.kids.length, gone.sort().join(""), cleaned.sort().join("")], [when, 0, "abcx", "abcx"]); list.set(R("q")); assert.equal(parent.kids.length, 0);
  }
});
test("each refuses a row that is its list or another row, and changes nothing", () => {
  let give; const list = signal(R("ab")), doc = { activeElement: null, createComment: () => new Node(8, doc) }, top = new Node(1, doc), parent = new Node(1, doc), own = {}; top.append(parent);
  each(parent, list, (item) => give || (own[item.get().id] = new Node(1, doc)), null); const kids = [...parent.kids];
  for (const [el, why] of [[own.a, /the same element/], [own.b, /the same element/], [parent, /the element its list is in/], [top, /the element its list is in/]]) { give = el; assert.throws(() => list.set(R("xb")), why); same(parent.kids, kids); }
});
test("the focus of a row goes to the same control though the Tab key passes it by, and to a list that is a link", () => {
  const list = signal(R("abc")), p = page(list), [a, b, c] = p.parent.kids; p.parent.host = "nowind.nonoun.io"; b.focus(); c.tabIndex = -1; c.focus = () => { p.doc.activeElement = c; };
  list.set(R("ac")); assert.equal(p.doc.activeElement, c); list.set(R("a")); assert.equal(p.doc.activeElement, a); list.set([]); assert.equal(p.doc.activeElement, p.parent);
});
test("the focus of a row that leaves goes to the next, the one before, then the list", () => {
  const list = signal(R("abcd")), p = page(list), [a, b, c, d] = p.parent.kids, at = () => p.doc.activeElement; b.focus();
  list.set(R("acd")); assert.equal(at(), c); d.focus = () => {}; list.set(R("ad")); assert.equal(at(), a); delete d.focus; d.focus(); list.set(R("a")); assert.equal(at(), a); list.set([]); same([at() === p.parent, p.parent.has], [true, true]); p.parent.on.blur(); assert.equal(p.parent.has, false);
});

// For hydrate, elements with a tag, attributes and a value: h("li", { "data-nw-key": "a" }, child, "text").
class El extends Node {
  constructor(doc, tag, attrs, kids) { super(1, doc); Object.assign(this, { localName: tag, tagName: tag.toUpperCase(), tabIndex: -1, attrs: { ...attrs }, text: "" }); if (tag === "input") this.value = this.defaultValue = attrs.value || ""; for (const kid of kids) if (typeof kid === "string") this.text = kid; else this.append(kid); }
  get children() { return this.kids; } get firstElementChild() { return this.kids[0]; } get childElementCount() { return this.kids.length; }
  get textContent() { return this.text; } set textContent(text) { this.text = text; }
  hasAttribute(name) { return name in this.attrs; } getAttribute(name) { return this.attrs[name] ?? null; } setAttribute(name, value) { this.attrs[name] = String(value); } removeAttribute(name) { delete this.attrs[name]; }
  contains(node) { return node === this || this.kids.some((kid) => kid.contains(node)); } matches(what) { return (what === ":focus" && this.doc.activeElement === this) || (what === ":focus-within" && this.contains(this.doc.activeElement)); }
  querySelectorAll(what) { const [, tag, name] = /^(\w*)\[([\w-]+)\]$/.exec(what) || []; return name ? this.kids.flatMap((kid) => [...((!tag || kid.localName === tag) && kid.hasAttribute(name) ? [kid] : []), ...kid.querySelectorAll(what)]) : []; }
  querySelector(what) { return this.querySelectorAll(what)[0] || null; }
  cloneNode() { return new El(this.doc, this.localName, this.attrs, [this.text, ...this.kids.map((kid) => kid.cloneNode())]); }
}
const markup = () => {
  const doc = { nodeType: 9, defaultView: {}, activeElement: null, importNode: (node) => node.cloneNode(true), createElement: (tag) => Object.assign(new El(doc, tag, {}, []), { setAttribute(name, value) { if (name === "value") this.value = value.startsWith("#") ? value.toLowerCase() : value; } }) }, h = (tag, attrs = {}, ...kids) => new El(doc, tag, attrs, kids);
  const row = (id, title = "") => h("li", id ? { "data-nw-key": id } : {}, h("b", { "data-nw-text": "id" }, id || ""), h("input", { "data-nw-value": "title", value: title }), h("button", { "data-nw-pressed": "on" }));
  const template = (attrs, ...kids) => { const el = h("template", attrs); el.content = h("fragment", {}, ...kids); return el; };
  const shown = (ul) => ul.kids.filter((kid) => kid.localName === "li" && kid.hasAttribute("data-nw-key")).map((kid) => kid.kids.map((part) => part.value ?? (part.text || part.attrs["aria-pressed"])).join(":")).join(" ");
  return { doc, h, row, template, shown };
};
const quiet = (fn) => { const { warn } = console, said = []; console.warn = (text) => said.push(text); try { fn(); } finally { console.warn = warn; } return said; };
test("hydrate takes over the rows a server wrote, with what a person typed", () => {
  const { doc, h, row, template, shown } = markup(), a = row("a", "old"), b = row("b", "bravo"), c = row("c", "stale"), ul = h("ul", {}, h("li", { id: "head" }), c, b, a, row("gone"), row("b"), h("li", { "data-nw-key": "d" }), template({ "data-nw-each": "rows" }, row()));
  a.kids[1].value = "typed"; b.kids[1].focus = () => { doc.activeElement = b.kids[1]; }; b.kids[1].focus();
  const rows = signal([{ id: "a", title: "alpha", on: true }, { id: "b", title: "beta" }, { id: "c", title: "charlie" }, { id: "d", title: "<i>" }]), seen = [], life = new AbortController();
  const said = quiet(() => hydrate(ul, { lists: { rows }, signal: life.signal, mount: (el, item, gone, name) => { seen.push(name + item.get().id); gone.addEventListener("abort", () => seen.push(`-${item.get().id}`)); } }));
  assert.equal(shown(ul), "a:typed:true b:bravo:false c:charlie:false d:<i>:false"); same([ul.kids[1] === a, ul.kids[2] === b, ul.kids[3] === c, ul.kids.length], [true, true, true, 6]); same(seen, ["rowsa", "rowsb", "rowsc", "rowsd"]); same(said.length, 1); assert.match(said[0], /^rows: 3 of the page's rows/);
  rows.set(rows.get().map((r) => ({ ...r, on: r.id === "b" }))); assert.equal(shown(ul), "a:typed:false b:bravo:true c:charlie:false d:<i>:false"); rows.set([{ id: "b", title: "new" }, { id: "a", title: "set" }]); assert.equal(shown(ul), "b:new:false a:set:false"); same(seen.slice(4).sort(), ["-c", "-d"]);
  life.abort(); same(seen.slice(6).sort(), ["-a", "-b"]); rows.set([]); assert.equal(shown(ul), "b:new:false a:set:false"); hydrate(ul, { lists: { rows: signal([{ id: "a" }, { id: "b", title: "b" }]) } }); assert.equal(ul.kids[1], a);
});
test("hydrate draws nothing until every template is in order", () => {
  const { h, row, template } = markup(), ok = () => template({ "data-nw-each": "rows" }, row()), rows = signal([{ id: "a" }]);
  for (const [bad, why] of [[template({ "data-nw-each": "none" }, row()), /the list none/], [template({ "data-nw-each": "toString" }, row()), /the list toString/], [template({ "data-nw-each": "plain" }, row()), /takes a signal/], [template({ "data-nw-each": "text" }, row()), /holds an array/], [template({ "data-nw-each": "rows", "data-nw-key": "n" }, row()), /Row 0 has no n/], [template({ "data-nw-each": "rows" }), /one element/], [template({ "data-nw-each": "rows" }, row(), row()), /one element/], [template({ "data-nw-each": "rows" }, h("li", {}, ok())), /holds another list's/]]) { const root = h("div", {}, h("ul", {}, ok()), h("ul", {}, bad)); assert.throws(() => hydrate(root, { lists: { rows, plain: [], text: signal("ab") } }), why); assert.equal(root.kids[0].kids.length, 1); }
  const ul = h("ul", {}, row("1"), ok()), [served] = ul.kids; assert.throws(() => hydrate(ul, { lists: { rows: signal([{ id: 1 }, { id: "1" }]) } }), /Two rows have the id 1/); same([ul.kids.length, ul.kids[0] === served], [2, true]); assert.throws(() => hydrate(ul), /lists by name/);
  hydrate(ul, { lists: { rows: signal([{ id: 1 }]) } }); assert.equal(ul.kids[0], served);
});
test("hydrate stopped in the middle of an update leaves the rows and the template", () => {
  const { h, row, template } = markup(), rows = signal([{ id: "a" }, { id: "b" }]), ul = h("ul", {}, template({ "data-nw-each": "rows" }, row())); let stop;
  const start = () => { stop = hydrate(ul, { lists: { rows }, mount: (el, item, gone) => { if (item.get().id === "a") gone.addEventListener("abort", () => stop()); } }); };
  start(); const [, b] = ul.kids; rows.set([{ id: "b" }]); assert.ok(ul.kids.includes(b) && ul.kids.some((kid) => kid.localName === "template")); rows.set([{ id: "b" }, { id: "c" }]); assert.equal(ul.kids.length, 2); start(); same([ul.kids.length, ul.kids[0] === b], [3, true]);
});
test("hydrate keeps two lists in one parent apart", () => {
  const { h, row, template, shown } = markup(), a = signal([{ id: 1, title: "one" }]), b = signal([{ id: 1, title: "two" }]), ul = h("ul", {}, row("1", "one"), template({ "data-nw-each": "a", "data-nw-key": "id" }, row()), row("1", "two"), template({ "data-nw-each": "b", "data-nw-key": "id" }, row())), kids = [...ul.kids];
  same(quiet(() => hydrate(ul, { lists: { a, b } })), []); same(ul.kids.every((kid, i) => kid === kids[i]), true); a.set([{ id: 1, title: "ONE" }]); assert.equal(shown(ul), "1:ONE:false 1:two:false"); b.set([]); assert.equal(shown(ul), "1:ONE:false"); assert.equal(ul.kids.length, 3);
});
test("hydrate stops with its signal and its effect, and starts again", () => {
  const { h, row, template, shown } = markup(), page = () => h("div", {}, h("ul", {}, row("a", "A"), row("b", "B"), template({ "data-nw-each": "rows" }, row())), h("ul", {}, row("z", "Z"), template({ "data-nw-each": "more" }, row()))), more = signal([{ id: "z", title: "Z" }]);
  for (const how of ["signal", "effect"]) {
    const root = page(), rows = signal([{ id: "a", title: "A" }, { id: "b", title: "B" }, { id: "c", title: "C" }]), life = new AbortController(), on = signal(true), end = () => how === "signal" ? life.abort() : on.set(false); let stop = () => {};
    const start = (mount) => { if (how === "signal") stop = hydrate(root, { lists: { rows, more }, signal: life.signal, mount }); else stop = effect(() => { if (on.get()) hydrate(root, { lists: { rows, more }, mount }); }, { signal: life.signal }); };
    start((el, item) => { if (item.get().id === "b") life.abort(); }); same([how, shown(root.kids[0]), shown(root.kids[1])], [how, "a:A:false b:B:false", "z:Z:"]);
    rows.set([{ id: "a", title: "new" }]); assert.equal(shown(root.kids[0]), "a:A:false b:B:false"); stop();
    let mounted = 0; hydrate(root, { lists: { rows, more }, mount: () => { mounted++; } }); same([mounted, shown(root.kids[0])], [2, "a:new:false"]);
  }
  const root = page(), rows = signal([{ id: "a", title: "A" }]), on = signal(0); let mounted = 0; quiet(() => effect(() => { on.get(); hydrate(root, { lists: { rows, more }, mount: () => { mounted++; } }); })); on.set(1); assert.equal(mounted, 4); rows.set([{ id: "a", title: "on" }]); assert.equal(shown(root.kids[0]), "a:on:false");
});
test("hydrate writes what it wrote itself, and nothing a person typed", () => {
  const { h, row, template, shown } = markup(), rows = signal([{ id: "a", title: "A" }, { id: "b", title: "B" }, { id: "c", title: "C" }]), ul = h("ul", {}, row("a", "old"), template({ "data-nw-each": "rows" }, row())), start = () => hydrate(ul, { lists: { rows } });
  start()(); ul.kids[2].kids[1].value = "typed"; rows.set([{ id: "a", title: "A2" }, { id: "b", title: "B2" }, { id: "c", title: "C2" }]); start(); assert.equal(shown(ul), "a:A2:false b:B2:false c:typed:false");
});
test("hydrate takes a stale row out for good", () => { const { h, row, template } = markup(), rows = signal([]), old = row("a", "server"), ul = h("ul", {}, old, template({ "data-nw-each": "rows" }, row())); quiet(() => hydrate(ul, { lists: { rows } })); rows.set([{ id: "a", title: "new" }]); assert.ok(ul.kids[0] !== old); });
test("a list that can't take the focus stays bare", () => { const list = signal(R("a")), p = page(list), [a] = p.parent.kids; a.focus(); p.parent.focus = () => { p.doc.activeElement = null; }; list.set([]); assert.equal(p.parent.has, false); });
test("a list refused while an order waits is refused once", async () => {
  const list = signal(R("abc")), p = page(list), [a, , c] = p.parent.kids, uncaught = []; p.doc.activeElement = a; c.matches = () => true; list.set(R("cba")); assert.equal(p.text(), "abc"); assert.throws(() => list.set([{}]), /Row 0/);
  const hear = (error) => uncaught.push(error); process.on("uncaughtException", hear); p.doc.activeElement = null; p.parent.on.focusout(); await new Promise((done) => setTimeout(done, 5)); process.off("uncaughtException", hear); same(uncaught, []); list.set(R("cab")); assert.equal(p.text(), "cab");
});
test("each and hydrate say what they take", () => {
  const p = page(signal(R("a"))), { h } = markup(); for (const [fn, why] of [[() => each(null, signal([]), () => p.parent), /takes the element its rows go in/], [() => each(p.parent, signal([]), null), /takes a function that builds a row/], [() => hydrate(null, { lists: {} }), /takes a page, an element or a shadow root/], [() => hydrate(h("ul"), null), /lists by name/], [() => hydrate(h("ul"), { lists: {}, mount: "x" }), /mount is a function/]]) assert.throws(fn, why);
});
test("hydrate isn't started again by what is read as a stale row goes", () => {
  const { h, row, template } = markup(), theme = signal("light"), rows = signal([{ id: "a" }]), old = row("old"), ul = h("ul", {}, old, template({ "data-nw-each": "rows" }, row())); let mounted = 0;
  old.remove = function () { theme.get(); Node.prototype.remove.call(this); }; quiet(() => hydrate(ul, { lists: { rows }, mount: () => { mounted++; } })); theme.set("dark"); assert.equal(mounted, 1);
});
test("hydrate stopped or failed at its start leaves the rest and starts again", () => {
  for (const how of ["stop", "error"]) {
    const { h, row, template } = markup(), rows = signal([{ id: "a" }, { id: "b" }, { id: "c" }]), life = new AbortController(), ul = h("ul", {}, row("a"), row("b"), row("c"), row("old"), template({ "data-nw-each": "rows" }, row())), kids = [...ul.kids];
    const start = () => hydrate(ul, { lists: { rows }, signal: life.signal, mount: (el, item) => { if (item.get().id === "b") { if (how === "stop") life.abort(); else throw new Error("no mount"); } } });
    if (how === "stop") start(); else assert.throws(start, /no mount/); same([how, ul.kids.length, ul.kids.every((kid, i) => kid === kids[i])], [how, 5, true]);
    let mounted = 0; same(quiet(() => hydrate(ul, { lists: { rows }, mount: () => { mounted++; } })).length, 1); same([mounted, ul.kids.length], [3, 4]);
  }
});
test("a mount that throws in an update reaches the setter, and the page stays", () => { const { h, row, template } = markup(), rows = signal([{ id: "a" }]), ul = h("ul", {}, template({ "data-nw-each": "rows" }, row())); hydrate(ul, { lists: { rows }, mount: (el, item) => { if (item.get().id === "bad") throw new Error("no mount"); } }); const kids = [...ul.kids]; assert.throws(() => rows.set([{ id: "bad" }]), /no mount/); same(ul.kids, kids); rows.set([{ id: "a" }, { id: "b" }]); assert.equal(ul.kids.length, 3); });
test("hydrate writes a control that has no default", () => { const { h, template } = markup(), meter = (attrs) => { const el = h("li", attrs, h("meter", { "data-nw-value": "level" })); el.kids[0].value = "0.2"; return el; }, ul = h("ul", {}, meter({ "data-nw-key": "a" }), template({ "data-nw-each": "rows" }, meter({}))); hydrate(ul, { lists: { rows: signal([{ id: "a", level: 0.7 }]) } }); assert.equal(ul.kids[0].kids[0].value, "0.7"); });
test("hydrate in an effect isn't run again by its lists", () => { const { h, row, template } = markup(), rows = signal([{ id: "a" }]), ul = h("ul", {}, template({ "data-nw-each": "rows" }, row())); let runs = 0; effect(() => { runs++; hydrate(ul, { lists: { rows } }); }); rows.set([{ id: "b" }]); assert.equal(runs, 1); });
test("hydrate counts an ID by its text in an update too", () => { const { h, row, template } = markup(), rows = signal([{ id: 1 }]), ul = h("ul", {}, template({ "data-nw-each": "rows" }, row())); hydrate(ul, { lists: { rows } }); const [el] = ul.kids; rows.set([{ id: "1" }]); assert.equal(ul.kids[0], el); });
test("hydrate takes a page, an element or a shadow root", () => {
  const { doc, h, row, template } = markup(), rows = signal([{ id: "a" }]), root = (more) => Object.assign(h("ul", {}, template({ "data-nw-each": "rows" }, row())), more), { importNode } = doc;
  for (const wrong of [null, {}, "ul", root({ nodeType: 11 }), root({ doc: { importNode, defaultView: null } }), Object.assign(root({ nodeType: 9 }), { doc: null, defaultView: null })]) assert.throws(() => hydrate(wrong, { lists: { rows } }), /takes a page, an element or a shadow root/);
  for (const right of [root(), root({ nodeType: 11, host: h("div") })]) { hydrate(right, { lists: { rows } }); assert.equal(right.kids.length, 2); }
});
test("hydrate writes an element that has options of its own", () => {
  for (const options of [[{ value: "s" }, { value: "m" }], { min: 0 }]) { const { h, template } = markup(), make = (attrs) => h("li", attrs, h("x-n", { "data-nw-value": "size" })), served = make({ "data-nw-key": "a" }); Object.assign(served.kids[0], { options, value: "m", defaultValue: "m" }); hydrate(h("ul", {}, served, template({ "data-nw-each": "rows" }, make({}))), { lists: { rows: signal([{ id: "a", size: "l" }]) } }); assert.equal(served.kids[0].value, "l"); }
});
test("hydrate writes a choice list nobody touched", () => {
  for (const [now, then] of [["s", "l"], ["m", "m"]]) { const { h, template } = markup(), make = (attrs) => h("li", attrs, h("select", { "data-nw-value": "size" })), served = make({ "data-nw-key": "a" }), [field] = served.kids; Object.assign(field, { options: [{ value: "" }, { value: "s" }, { value: "m" }, { value: "l" }], value: now, cloneNode: () => ({ value: "s" }) }); hydrate(h("ul", {}, served, template({ "data-nw-each": "rows" }, make({}))), { lists: { rows: signal([{ id: "a", size: "l" }]) } }); assert.equal(field.value, then); }
});
test("a choice list whose options mount makes gets its value", () => {
  for (const [served, now, value] of [[false, "", "m"], [true, "", "m"], [true, "s", "s"]]) {
    const { h, template } = markup(), make = (attrs) => h("li", attrs, h("select", { "data-nw-value": "size" })), ul = h("ul", {}, ...(served ? [make({ "data-nw-key": "a" })] : []), template({ "data-nw-each": "rows" }, make({})));
    // As a browser's: a value it has no option for leaves it on none.
    const choice = (el, options, value) => { el.options = options; el.cloneNode = () => ({ value: "" }); Object.defineProperty(el, "value", { get: () => value, set(v) { value = el.options.some((o) => o.value === v) ? v : ""; } }); };
    if (served) choice(ul.kids[0].kids[0], now ? [{ value: "s" }] : [], now); else { const [row] = ul.kids[0].content.kids, copy = row.cloneNode.bind(row); row.cloneNode = () => { const el = copy(true); choice(el.kids[0], [], ""); return el; }; }
    hydrate(ul, { lists: { rows: signal([{ id: "a", size: "m" }]) }, mount(row) { row.kids[0].options = [{ value: "s" }, { value: "m" }]; } }); assert.equal(ul.kids[0].kids[0].value, value);
  }
});
test("a field a person set back to its first value is kept at the next start", () => {
  const { h, template } = markup(), make = (attrs) => h("li", attrs, h("input", { "data-nw-value": "title", value: "first" })), served = make({ "data-nw-key": "a" }), field = served.kids[0], options = { lists: { rows: signal([{ id: "a", title: "data" }]) } }, ul = h("ul", {}, served, template({ "data-nw-each": "rows" }, make({})));
  field.value = "typed"; const stop = hydrate(ul, options); field.value = "first"; stop(); hydrate(ul, options); assert.equal(field.value, "first");
});
test("an element of the page's own is told each new value", () => {
  const { h, template } = markup(), told = [], make = (attrs) => h("li", attrs, h("x-n", { "data-nw-value": "n" })), served = make({ "data-nw-key": "a" }), rows = signal([{ id: "a", n: 1 }]);
  Object.defineProperty(served.kids[0], "value", { get: () => "", set: (value) => told.push(value) }); hydrate(h("ul", {}, served, template({ "data-nw-each": "rows" }, make({}))), { lists: { rows } }); rows.set([{ id: "a", n: "" }]); same(told, ["1", ""]);
});
test("rows go in from the first on", () => { const { parent, stop } = page(signal(R("abc")), {}), seen = []; stop(); parent.insertBefore = function (node, before) { if (node.nodeType === 1) seen.push(node.text); this.put(node, before); }; each(parent, signal(R("abc")), (item) => { const el = new Node(1, parent.doc); el.text = item.get().id; return el; }); same(seen, ["a", "b", "c"]); });
test("one write per row of a long list settles", () => {
  const rows = signal(Array.from({ length: 150 }, (_, id) => ({ id, n: 0 }))), doc = { activeElement: null, createComment: () => new Node(8, doc) };
  each(new Node(1, doc), rows, (item) => { effect(() => { const { id, n } = item.get(), all = rows.get(); if (!n) rows.set(all.map((r) => (r.id === id ? { ...r, n: 1 } : r))); }); return new Node(1, doc); }); rows.set(rows.get().map((r) => ({ ...r, n: 0 }))); assert.ok(rows.get().every((r) => r.n === 1));
});
test("a row and a list that are forms with a control named as a method", () => {
  const doc = { activeElement: null, createComment: () => new Node(8, doc) }, parent = new Node(1, doc), rows = signal(R("ab")), put = Node.prototype.remove; parent.append = parent.children = {};
  parent.removeChild = (node) => put.call(node); each(parent, rows, (item) => { const el = new Node(1, doc); el.contains = {}; el.text = item.get().id; return el; });
  for (const el of parent.kids) if (el.nodeType === 1) el.remove = {};
  rows.set(R("b")); same(parent.kids.filter((k) => k.nodeType === 1).map((k) => k.text), ["b"]);
});
test("after Back or a reload the data is shown, but not over the field a person is in", async () => {
  for (const [type, want] of [["navigate", "typed"], ["reload", "data"], ["back_forward", "data"]]) for (const inside of [false, true]) for (const over of [false, true]) {
    const { doc, h, template } = markup(), heard = {}, make = (attrs) => h("li", attrs, h("input", { "data-nw-value": "title", value: "data" })), served = make({ "data-nw-key": "a" }), [field] = served.kids, rows = signal([{ id: "a", title: "data" }]);
    Object.assign(doc, { readyState: over ? "complete" : "interactive" }); Object.assign(doc.defaultView, { performance: { getEntriesByType: () => [{ type, loadEventEnd: +over }] }, addEventListener: (name, fn) => { heard[name] = fn; } });
    field.value = "typed"; if (inside) doc.activeElement = field; hydrate(h("ul", {}, served, template({ "data-nw-each": "rows" }, make({}))), { lists: { rows } }); assert.equal(field.value, inside ? "typed" : want);
    // Chromium fills it in after load. Once that is over, nothing is waited for.
    assert.equal(!!heard.pageshow, type !== "navigate" && !over); if (!heard.pageshow || inside) continue; field.value = "late"; heard.pageshow(); await null; assert.equal(field.value, "data");
  }
});
test("after Back a row built here is put right too, a choice list as well, but not what a person did", async () => {
  const clone = El.prototype.cloneNode;
  // v: the row's data. act: what happens before the browser fills the fields in. want: the text and the option shown at the end.
  const cases = {
    "another option": ["m", () => {}, 0, ["data", 1]], "a second option with the value": ["m", () => {}, 2, ["data", 2]], "no option for the data": ["none", () => {}, 0, ["data", 0]],
    "the data changed": ["m", ({ rows }) => rows.set([{ id: 1, t: "new", v: "s" }]), 1, ["new", 0]], "typed since": ["m", ({ type }) => type(), 0, ["late", 0]],
    "typed before a second start": ["m", ({ type, go }) => { type(); go(); }, 0, ["late", 0]], "in the field": ["m", ({ doc, field }) => { doc.activeElement = field; }, 0, ["late", 1]],
    "chosen before a new start": ["m", ({ type, stop, go, select }) => { stop(); select.selectedIndex = 0; type(); go(); }, 0, ["late", 0]],
    "stopped": ["m", ({ stop }) => stop(), 0, ["data", 1]], "a new start before": ["m", ({ stop, go, fill }) => { stop(); fill(); go(); }, 0, ["data", 1]], "a new start after": ["m", ({ stop }) => { stop(); return ({ rows, go }) => { rows.set([{ id: 1, t: "new", v: "s" }]); go(); }; }, 1, ["new", 0]],
  };
  try {
    for (const [name, [v, act, filled, want]] of Object.entries(cases)) {
      const { doc, h, template } = markup(), shown = [], hears = [], options = [{ value: "s" }, { value: "m" }, { value: "m" }], ul = h("ul", {}, template({ "data-nw-each": "rows" }, h("li", {}, h("input", { "data-nw-value": "t" }), h("select", { "data-nw-value": "v" }), h("x-n", { "data-nw-value": "t" })))), rows = signal([{ id: 1, t: "data", v }]);
      Object.assign(doc, { readyState: "interactive" }); Object.assign(doc.defaultView, { performance: { getEntriesByType: () => [{ type: "back_forward" }] }, addEventListener: (type, fn) => shown.push(fn) }); ul.addEventListener = (type, fn) => hears.push(fn);
      El.prototype.cloneNode = function () { const el = clone.call(this); if (el.localName === "select") { for (const o of options) o.parentNode = el; Object.assign(el, { options, selectedIndex: 0 }); Object.defineProperties(el, { value: { get: () => options[el.selectedIndex]?.value ?? "", set: (v) => { el.selectedIndex = options.findIndex((o) => o.value === v); } }, selectedOptions: { get: () => options.filter((o, i) => i === el.selectedIndex) } }); } return el; };
      const go = () => hydrate(ul, { lists: { rows } }), stop = go(), [field, select, own] = ul.kids[0].kids, fill = () => { field.value = own.value = "late"; select.selectedIndex = filled; };
      const after = act({ doc, rows, field, select, stop, go, fill, type: () => { for (const el of [field, select]) for (const fn of hears) fn({ composedPath: () => [el] }); } });
      fill(); assert.equal(shown.length, 1); for (const fn of shown) { fn(); own.value = "later"; await null; } after?.({ rows, go }); same([name, field.value, select.selectedIndex, own.value], [name, ...want, rows.get()[0].t]);
    }
  } finally { El.prototype.cloneNode = clone; }
});
test("after Back what a person did in an element of the page's own stays, and one that throws doesn't keep the others", async () => {
  const thrown = [], later = globalThis.setTimeout; globalThis.setTimeout = (fn) => { try { fn(); } catch (error) { thrown.push(error.message); } };
  try {
    for (const again of [false, true]) {
      const { doc, h, template } = markup(), shown = [], hears = [], make = (attrs) => h("li", attrs, h("x-n", { "data-nw-value": "v" })), rows = signal(["a", "b", "c"].map((id) => ({ id, v: id }))), ul = h("ul", {}, ...["a", "b", "c"].map((id) => make({ "data-nw-key": id })), template({ "data-nw-each": "rows" }, make({})));
      Object.assign(doc, { readyState: "interactive" }); Object.assign(doc.defaultView, { performance: { getEntriesByType: () => [{ type: "back_forward" }] }, addEventListener: (type, fn) => shown.push(fn) }); ul.addEventListener = (type, fn) => hears.push(fn);
      const go = () => hydrate(ul, { lists: { rows } }), stop = go(), [a, b, c] = ul.kids.map((row) => row.kids[0]); for (const el of [a, b, c]) el.value = "held";
      a.value = "typed"; for (const fn of hears) fn({ composedPath: () => [{}, a, ul] }); if (again) { stop(); go(); for (const el of [b, c]) el.value = "held"; }
      Object.defineProperty(b, "value", { get: () => "", set() { throw Error("no"); } }); for (const fn of shown) fn(); await null; same([a.value, c.value, thrown.splice(0)], ["typed", "c", ["no"]]);
    }
  } finally { globalThis.setTimeout = later; }
});
test("after Back an element of the page's own gets its data when the lists start at pageshow", async () => {
  for (const [type, want, persisted] of [["pageshow", "data", false], ["pageshow", "later", true], ["click", "later"]]) {
    const { doc, h, template } = markup(), make = (attrs) => h("li", attrs, h("x-n", { "data-nw-value": "v" })), ul = h("ul", {}, make({ "data-nw-key": "a" }), template({ "data-nw-each": "rows" }, make({}))), [el] = ul.kids[0].kids;
    Object.assign(doc, { readyState: "complete" }); Object.assign(doc.defaultView, { event: { type, persisted }, performance: { getEntriesByType: () => [{ type: "back_forward", loadEventEnd: 1 }] } });
    hydrate(ul, { lists: { rows: signal([{ id: "a", v: "data" }]) } }); el.value = "later"; await null; assert.equal(el.value, want);
  }
});
test("a page shown again as it was still keeps what a person typed", () => {
  const { doc, h, template } = markup(), make = (attrs) => h("li", attrs, h("input", { "data-nw-value": "v", value: "data" })), list = (name) => h("ul", {}, make({ "data-nw-key": "a" }), template({ "data-nw-each": name }, make({}))), rows = signal([{ id: "a", v: "data" }]), entry = { type: "navigate", loadEventEnd: 1 }, [one, two] = [list("one"), list("two")];
  Object.assign(doc, { readyState: "complete" }); Object.assign(doc.defaultView, { performance: { getEntriesByType: () => [entry] } });
  hydrate(one, { lists: { one: rows } }); entry.type = "back_forward"; const [el] = two.kids[0].kids; el.value = "typed"; hydrate(two, { lists: { two: rows } }); assert.equal(el.value, "typed");
});
test("the focus stays where the page puts it, also in a root around the list's", () => {
  for (const place of ["around", "page", "host"]) {
    const list = signal(R("abc")), p = page(list), [a, b, c] = p.parent.kids, roots = { page: {} }, top = { getRootNode: () => roots.page }; roots.around = { host: top };
    p.doc.host = { getRootNode: () => roots.around }; Object.assign(roots.around, { activeElement: p.doc.host }); roots.page.activeElement = top; Object.defineProperty(p.parent, "ownerDocument", { value: roots.page });
    b.focus(); c.focus = () => { p.doc.activeElement = null; roots.around.activeElement = { around: {}, page: null, host: p.doc.host }[place]; roots.page.activeElement = place === "page" ? {} : top; }; list.set(R("ac")); same([place, p.doc.activeElement, p.parent.has], [place, null, undefined]);
  }
});
test("a list that runs keeps its rows as a new template comes before its own", () => {
  const { h, row, template, shown } = markup(), mine = row("a"), ul = h("ul", {}, mine, template({ "data-nw-each": "rows" }, row())), lists = { rows: signal([{ id: "a", title: "A" }]), more: signal([{ id: "b", title: "B" }]) };
  hydrate(ul, { lists }); ul.insertBefore(template({ "data-nw-each": "more" }, row()), ul.kids.at(-1)); hydrate(ul, { lists }); assert.equal(mine.parentNode, ul); assert.equal(shown(ul), "a:A:false b:B:false");
});
test("a row in a row is another list's", () => {
  const { h, template } = markup(), make = (attrs, ...more) => h("li", attrs, h("input", { "data-nw-value": "v", value: "one" }), h("p", {}, ...more)), served = make({ "data-nw-key": "a" }, h("i", { "data-nw-key": "1", "data-nw-text": "t" }), template({ "data-nw-each": "none" }, h("i"))), ul = h("ul", {}, served, template({ "data-nw-each": "rows" }, make({})));
  hydrate(ul, { lists: { rows: signal([{ id: "a", v: "two" }]) } }); assert.equal(ul.kids[0], served); assert.equal(served.kids[0].value, "two");
});
test("a page starts again as it hears its signal abort", () => {
  const { h, row, template, shown } = markup(), ul = h("ul", {}, template({ "data-nw-each": "rows" }, row())), rows = signal([{ id: "a", title: "one" }]), life = new AbortController(), go = (options) => hydrate(ul, { lists: { rows }, ...options });
  life.signal.addEventListener("abort", () => go()); go({ signal: life.signal }); const [kept] = ul.kids; life.abort(); rows.set([{ id: "a", title: "two" }]); assert.equal(shown(ul), "a:two:false"); assert.equal(ul.kids[0], kept);
});
test("a template whose row is a list's template is refused", () => { const { h, template } = markup(); assert.throws(() => hydrate(h("ul", {}, template({ "data-nw-each": "a" }, template({ "data-nw-each": "b" }, h("li")))), { lists: { a: signal([{ id: 1 }]), b: signal([]) } }), /holds another list's/); });
test("a field reads a class's getter, but not what every object has", () => {
  class Person { id = "a"; get full() { return "Ann Lee"; } } const { h, template } = markup(), ul = h("ul", {}, template({ "data-nw-each": "rows" }, h("li", {}, h("b", { "data-nw-text": "full" }), h("b", { "data-nw-text": "constructor" }))));
  hydrate(ul, { lists: { rows: signal([new Person()]) } }); same(ul.kids[0].kids.map((k) => k.text), ["Ann Lee", ""]);
});
test("a value an element threw at counts as told, and half a number as typed", () => {
  const { h, template } = markup(), make = (attrs, name = "x-n") => h("li", attrs, h(name, { "data-nw-value": "n" })), told = [], served = make({ "data-nw-key": "a" }), rows = signal([{ id: "a", n: 1 }]);
  Object.defineProperty(served.kids[0], "value", { get: () => "", set(v) { told.push(v); if (v === "9") throw Error("nine"); } }); hydrate(h("ul", {}, served, template({ "data-nw-each": "rows" }, make({}))), { lists: { rows } });
  assert.throws(() => rows.set([{ id: "a", n: 9 }]), /nine/); rows.set([{ id: "a", n: 9, x: 1 }]); rows.set([{ id: "a", n: 1 }]); same(told, ["1", "9", "1"]);
  const half = make({ "data-nw-key": "a" }, "input"), [field] = half.kids, more = signal([{ id: "a", n: 7 }]); let text = "-"; Object.defineProperty(field, "value", { get: () => "", set(v) { text = v; } }); field.validity = { badInput: true };
  hydrate(h("ul", {}, half, template({ "data-nw-each": "more" }, make({}, "input"))), { lists: { more } }); assert.equal(text, "-"); half.doc.activeElement = field; more.set([{ id: "a", n: null }]); assert.equal(text, "-"); half.doc.activeElement = null; more.set([{ id: "a", n: 7 }]); text = "-"; more.set([{ id: "a", n: "" }]); assert.equal(text, "");
});
test("hydrate makes the custom elements of its root before it draws", () => {
  const { doc, h, row, template } = markup(), served = row("a"), ul = h("ul", {}, served, template({ "data-nw-each": "rows" }, row())), seen = []; doc.defaultView.customElements = { upgrade: (root) => seen.push(root === ul, served.kids[1].value) };
  hydrate(ul, { lists: { rows: signal([{ id: "a", title: "A" }]) } }); same([...seen, served.kids[1].value], [true, "", "A"]);
});
test("hydrate writes an input whose default the browser wrote otherwise", () => {
  for (const [now, then] of [["#ff0000", "#00ff00"], ["#0000ff", "#0000ff"]]) { const { h, template } = markup(), make = (attrs) => h("li", attrs, h("input", { "data-nw-value": "tint", value: "#FF0000" })), served = make({ "data-nw-key": "a" }), [field] = served.kids; field.value = now; hydrate(h("ul", {}, served, template({ "data-nw-each": "rows" }, make({}))), { lists: { rows: signal([{ id: "a", tint: "#00ff00" }]) } }); assert.equal(field.value, then); }
});
test("hydrate makes a row in the page's document", () => {
  const { h, row, template } = markup(), ul = h("ul", {}, template({ "data-nw-each": "rows" }, row())); let made = 0; const { importNode } = ul.ownerDocument;
  ul.ownerDocument.importNode = (node, deep) => { assert.ok(deep); made++; return importNode(node); }; hydrate(ul, { lists: { rows: signal([{ id: "a" }, { id: "b" }]) } }); assert.equal(made, 2);
});
test("an effect an element starts as it is told its value goes on", () => {
  const { h, template } = markup(), theme = signal("light"), rows = signal([{ id: "a", n: 1, note: "" }]), make = (attrs) => h("li", attrs, h("x-n", { "data-nw-value": "n" })), served = make({ "data-nw-key": "a" }), [el] = served.kids; let seen;
  Object.defineProperty(el, "value", { get: () => el.n ?? "", set(n) { el.n = n; effect(() => { seen = n + theme.get(); }); } });
  const ul = h("ul", {}, served, template({ "data-nw-each": "rows" }, make({}))), stop = hydrate(ul, { lists: { rows } }); assert.equal(seen, "1light");
  rows.set([{ id: "a", n: 1, note: "x" }]); theme.set("dark"); assert.equal(seen, "1dark"); stop(); theme.set("dim"); assert.equal(seen, "1dim");
});
test("hydrate again takes up only what is new", () => { const { h, row, template } = markup(), rows = signal([{ id: "a" }]), root = h("div", {}, h("ul", {}, template({ "data-nw-each": "rows" }, row()))); let mounted = 0; const start = () => hydrate(root, { lists: { rows }, mount: () => { mounted++; } }), first = start(); start(); assert.equal(mounted, 1); root.append(h("ul", {}, template({ "data-nw-each": "rows" }, row()))); start(); assert.equal(mounted, 2); first(); start(); assert.equal(mounted, 3); });
