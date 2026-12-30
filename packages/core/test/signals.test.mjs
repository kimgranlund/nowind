// Nowind Signals: what each function promises. Run: node --test packages/core/test/signals.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { signal, computed, effect, batch, adapt } from "../src/signals.js";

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
test("a value set and set back runs nothing", () => { const a = signal(0), c = computed(() => a.get()), [seen] = watch(() => c.get()); batch(() => { a.set(1); a.set(0); }); same(seen, [0]); });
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
