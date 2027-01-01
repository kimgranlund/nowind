// Nowind Signals: values, the values worked out from them, and effects that run when they change. Optional, and it imports
// nothing; Nowind's CSS never needs it. A computed value is worked out when it is read, and only when something it read
// has changed. An effect runs first where it is made, then after each change to what it read, once the outermost batch is
// done, and never in the middle of another effect. One made inside another belongs to it, and stops when that one runs again.
// Usage: import { signal, computed, effect, batch, adapt, createStore, each, hydrate } from "@nowind-ui/core/signals"
let reader = null, depth = 0, flushing = false, epoch = 0, pulls = 0, pass = 0;
const queue = new Set();

// An error with nobody left to throw it to: its caller already gets another one.
const report = (error) => { console.error(error); };
// Runs every step, whatever the others throw, then throws what they threw.
const all = (steps) => {
  const errors = [];
  for (const step of steps) try { step(); } catch (error) { errors.push(error); }
  if (errors.length) throw errors.length === 1 ? errors[0] : new AggregateError(errors, `${errors.length} effects or cleanups failed.`);
};
const runAs = (observer, fn) => {
  const previous = reader;
  reader = observer;
  try { return fn(); } finally { reader = previous; }
};
// One read from outside and all it leads to. Within it each source is looked at once, and effects wait for its end.
const pull = (fn) => {
  if (!pulls++) pass++;
  try { return fn(); }
  finally { if (!--pulls && queue.size) try { flush(); } catch (error) { report(error); } }
};

// A source: subscribers to tell of a change, and a version that goes up when its value does. An observer keeps the version
// of each source it read, in the order it read them.
const subscribe = (source, observer) => {
  if (source.subscribers.has(observer)) return;
  source.subscribers.add(observer);
  if (source.subscribers.size === 1) source.connect?.();
};
const unsubscribe = (source, observer) => {
  if (source.subscribers.delete(observer) && !source.subscribers.size) source.disconnect?.();
};
const invalidate = (source) => { for (const observer of [...source.subscribers]) observer.invalidate(); };
// Before a read: subscribed first, so a change from then on is told.
const watch = (source) => {
  if (reader?.live && !reader.stopped) subscribe(source, reader);
};
// After a read. The reader may have been stopped or let go of during it.
const track = (source) => {
  if (!reader) return;
  if (reader.stopped || !reader.live) unsubscribe(source, reader);
  if (reader.stopped) return;
  reader.volatile ||= source.volatile;
  reader.waiting ||= source.waiting;
  // The version of the first read counts: an effect that reads a signal, then sets it, has to run again.
  if (reader.inputs.has(source)) return;
  reader.inputs.set(source, source.version);
};
// Runs fn for an observer, replacing what it read last time. What it still reads stays subscribed throughout, so a computed
// value both runs share isn't let go and taken up again.
const reread = (observer, fn) => {
  const before = observer.inputs;
  observer.inputs = new Map();
  observer.volatile = observer.waiting = false;
  try { return runAs(observer, fn); }
  finally { for (const source of before.keys()) if (observer.stopped || !observer.live || !observer.inputs.has(source)) unsubscribe(source, observer); }
};
// Whether anything it read has changed. A source that can't say (it throws) counts as changed, so the reader runs and meets
// the error itself.
const changed = (observer) => pull(() => {
  let volatile = false, waiting = false;
  for (const [source, version] of observer.inputs) {
    try { source.refresh?.(); } catch { return true; }
    if (source.version !== version) return true;
    volatile ||= source.volatile;
    waiting ||= source.waiting;
  }
  observer.volatile = volatile;
  observer.waiting = waiting;
  return false;
});

// Whether it, or an effect it is in, has stopped or is about to: its signal is aborted, and its turn to hear so is still to come.
const over = (task) => {
  for (let outer = task; outer; outer = outer.parent) if (outer.stopped || outer.owner?.aborted) return true;
  return false;
};

function flush() {
  if (depth || flushing || pulls) return;
  flushing = true;
  const runs = new Map(), looks = new Map(), errors = [];
  const settle = (task) => {
    queue.delete(task);
    try {
      // An adapted value that calls back at every read would have it look again for ever, with no effect running in between.
      looks.set(task, (looks.get(task) || 0) + 1);
      if (looks.get(task) > 10000) { all([task.stop, () => { throw new Error("An adapted value calls back each time it is read, so the effect that reads it was stopped. Fix: call back only on a change."); }]); }
      if (task.ran && !changed(task)) return;
      runs.set(task, (runs.get(task) || 0) + 1);
      // Each row of a long list may change it once, so more effects at work may run more often.
      if (runs.get(task) > Math.max(100, runs.size * 2)) { all([task.stop, () => { throw new Error(`An effect keeps changing what it reads, so it was stopped after ${runs.get(task) - 1} runs.`); }]); }
      looks.clear();
      task.run();
    } catch (error) { errors.push(error); }
  };
  try {
    for (const task of queue) {
      // An outer effect goes before the ones inside it, since its run may stop them.
      while (queue.has(task)) {
        if (over(task)) { queue.delete(task); break; }
        let next = task;
        for (let outer = task.parent; outer; outer = outer.parent) if (queue.has(outer)) next = outer;
        settle(next);
        if (next === task) break;
      }
    }
  } finally { flushing = false; }
  if (errors.length) throw errors.length === 1 ? errors[0] : new AggregateError(errors, `${errors.length} effects failed.`);
}

export function signal(value) {
  const source = { subscribers: new Set(), version: 0, volatile: false, waiting: false };
  return {
    get() { watch(source); track(source); return value; },
    set(next) {
      if (reader?.computing) throw new Error("A computed value can't set a signal. Fix: set it in an effect or a handler.");
      if (Object.is(next, value)) return;
      value = next;
      source.version++;
      epoch++;
      invalidate(source);
      flush();
    },
  };
}

export function computed(fn) {
  let value, error, failed = false, ran = false, dirty = true, seen = -1, seenPass = -1;
  const node = {
    subscribers: new Set(), inputs: new Map(), version: 0, volatile: false, waiting: false, computing: false, live: false,
    // Subscribed to what it reads only while something watches it, so one nobody watches holds nothing.
    connect() {
      node.live = dirty = true;
      for (const source of node.inputs.keys()) subscribe(source, node);
    },
    disconnect() { node.live = false; for (const source of node.inputs.keys()) unsubscribe(source, node); },
    invalidate() { if (dirty) return; dirty = true; invalidate(node); },
    // Watched, it is told of changes. Unwatched, it looks for them: when any signal changed, and at each read from outside
    // when it leads to an adapted value (volatile), which tells nobody. So does a watched one while such a value couldn't be
    // subscribed to (waiting).
    refresh() {
      if (node.computing) throw new Error("A computed value reads itself. Fix: take the circle out of its reads.");
      const looked = seen === epoch && seenPass === pass;
      if (ran && (node.live ? !dirty && (!node.waiting || looked) : seen === epoch && (!node.volatile || looked))) return;
      const at = epoch;
      node.computing = true;
      dirty = false; // A change that comes during the work makes it dirty again.
      try {
        if (!ran || changed(node)) {
          const [lastValue, lastError, lastFailed] = [value, error, failed];
          failed = false;
          try { value = reread(node, fn); error = undefined; }
          catch (caught) { error = caught; failed = true; }
          if (!ran || failed !== lastFailed || !Object.is(failed ? error : value, lastFailed ? lastError : lastValue)) node.version++;
          ran = true;
        }
      } finally { node.computing = false; }
      seen = at;
      seenPass = pass;
    },
  };
  return {
    get: () => pull(() => {
      try { watch(node); node.refresh(); } finally { track(node); }
      if (failed) throw error;
      return value;
    }),
  };
}

/** @param {Parameters<typeof import("./signals.js").effect>[0]} fn @param {Parameters<typeof import("./signals.js").effect>[1]} [options] */
export function effect(fn, { signal: owner } = {}) {
  if (reader?.computing) throw new Error("A computed value can't start an effect. Fix: start it beside the computed value.");
  // One made for an aborted signal, or inside an effect that has stopped, never runs.
  if (owner?.aborted || over(reader)) return () => {};
  const parent = reader;
  let cleanup;
  // The inner effects stop first, then the cleanup runs.
  const clean = () => {
    const last = cleanup;
    cleanup = undefined;
    all([...task.inner, () => { if (typeof last === "function") runAs(null, last); }]);
  };
  const task = {
    parent, owner, inputs: new Map(), inner: new Set(), live: true, stopped: false, ran: false, volatile: false, waiting: false,
    invalidate() { if (!task.stopped) queue.add(task); },
    run() {
      all([
        clean,
        () => { if (!task.stopped) { task.ran = true; cleanup = reread(task, fn); } },
        () => { if (task.stopped) clean(); },
      ]);
    },
    stop() {
      if (task.stopped) return;
      task.stopped = true;
      owner?.removeEventListener("abort", quit);
      parent?.inner.delete(task.stop);
      queue.delete(task);
      for (const source of task.inputs.keys()) unsubscribe(source, task);
      batch(clean); // What a cleanup sets waits until every inner effect has stopped too.
    },
  };
  // For a stop with no caller to throw to: an abort, or a first run that already has an error.
  const quit = () => { try { task.stop(); } catch (error) { report(error); } };
  owner?.addEventListener("abort", quit, { once: true });
  parent?.inner.add(task.stop);
  // Runs here and now, in a batch or another effect too, so its error is its maker's. What it set waits, as in a batch, and
  // by then an effect that threw has stopped.
  try { batch(() => { try { task.run(); } catch (error) { quit(); throw error; } }); }
  catch (error) { quit(); throw error; }
  return task.stop;
}

export function batch(fn) {
  const late = "batch() takes a function that finishes at once. Fix: await first, then set the signals in a batch.";
  if (fn.constructor?.name === "AsyncFunction") throw new TypeError(late);
  let result, error, failed = false;
  depth++;
  try {
    result = /** @type {any} */ (fn());
    if (typeof result?.then === "function") throw new TypeError(late);
  } catch (caught) { error = caught; failed = true; }
  depth--;
  // fn's own error is the caller's, so an effect's that comes after it is only reported.
  try { flush(); } catch (caught) { if (!failed) throw caught; report(caught); }
  if (failed) throw error;
  return result;
}

export function adapt(outside) {
  let value, error, failed = false, off, connected = false, connecting = false, told = false, seen = -1, seenPass = -1;
  const source = {
    subscribers: new Set(), version: 0, volatile: true, waiting: false,
    // Connected, its value stands until it tells of a change. Otherwise it is read once in each read from outside, which
    // tries to connect when somebody watches, and tells everyone who waited once that works.
    refresh() {
      if (connected ? !told : seen === epoch && seenPass === pass) return;
      const at = epoch, waited = source.waiting;
      try {
        if (source.subscribers.size && !connected && !connecting) open();
        told = false;
        const next = runAs(null, () => outside.get());
        if (failed || !Object.is(next, value)) source.version++;
        value = next;
        failed = false;
      } catch (caught) { error = caught; failed = true; source.version++; }
      source.waiting = source.subscribers.size > 0 && !connected;
      seen = at;
      seenPass = pass;
      if (waited && !source.waiting) invalidate(source);
    },
    connect() { seen = -1; },
    disconnect() {
      const stop = off;
      off = undefined;
      connected = source.waiting = false;
      seen = -1;
      try { stop?.(); } catch (caught) { report(caught); }
    },
  };
  // Not before it is connected: get is read right after that, and who waited is told then.
  const changed = () => { if (connected) { told = true; epoch++; invalidate(source); flush(); } };
  const open = () => {
    let stop;
    connecting = true;
    try { stop = runAs(null, () => outside.subscribe(changed)); }
    finally { connecting = false; }
    off = stop;
    connected = true;
    if (!source.subscribers.size) source.disconnect(); // Let go of while it was subscribing.
  };
  return { get: () => pull(() => { watch(source); source.refresh(); track(source); if (failed) throw error; return value; }) };
}

// What the store holds can't be changed in place: a change nobody was told of, or half of a refused one. Plain objects and
// lists only; anything else in the state is left as it is.
const plain = (value) => { const kind = Object.getPrototypeOf(value); return kind === null || (Object.getPrototypeOf(kind) === null && Object.hasOwn(kind, "isPrototypeOf")); };
const held = new WeakSet();
const hold = (value) => {
  const open = [value], found = new Set();
  while (open.length) {
    const next = open.pop();
    if (typeof next !== "object" || !next || held.has(next) || found.has(next)) continue;
    if (!Array.isArray(next) && !plain(next)) continue;
    found.add(next);
    for (const inner of Object.values(next)) open.push(inner); // Not spread into one call: a long list has too many.
  }
  // Marked only once all of it is found and frozen, so after an error on the way the next try starts again.
  for (const one of found) Object.freeze(one);
  for (const one of found) held.add(one);
  return value;
};

/** @param {any} options */
export function createStore(options = {}) {
  options ??= {};
  const { key = "id" } = options, parts = [options.get, options.subscribe, options.commit].filter((part) => typeof part === "function").length, outside = parts === 3;
  const check = (next, now) => {
    const problems = options.check ? runAs(null, () => options.check(next, now)) : [];
    if (!Array.isArray(problems)) throw new TypeError("check returns a list of problems at once, an empty one when there are none.");
    return problems;
  };
  if (!outside) {
    if (parts || typeof options.value !== "object" || !options.value) throw new TypeError("A store takes a value to hold, or a session with get, subscribe and commit.");
    const problems = check(hold(options.value), undefined);
    if (problems.length) throw new Error(`The store's first value isn't valid: ${problems.join("; ")}`);
  }
  const own = signal(options.value), state = outside ? adapt(options) : own, drafts = signal(new Map());
  let changing = false;
  // A write builds on what a session holds, not on what it last told.
  const now = () => runAs(null, () => (outside ? options.get() : own.get()));
  const rows = (from, list) => {
    // A row is written into a new plain object, which a list or a class of its own would silently become.
    if (from && !plain(from)) throw new TypeError("update and draft work on a state that is a plain object with lists in it. Fix: hold { rows: [...] }, or write the whole state with set.");
    return from && Object.hasOwn(from, list) && Array.isArray(from[list]) ? from[list] : null;
  };
  // The one row of that ID. None, when two have it: a write must not have to guess.
  const row = (from, list, id) => {
    const found = rows(from, list)?.filter((r) => r?.[key] === id);
    return found?.length === 1 ? found[0] : undefined;
  };
  const refuse = () => {
    if (reader?.computing) throw new Error("A computed value can't change a store. Fix: change it in an effect or a handler.");
    if (changing) throw new Error("A store can't change while a change to it is worked out or saved. Fix: return the whole next state from the one function, or write once it is saved.");
  };
  const named = (id) => { if (typeof id !== "string" && typeof id !== "number") throw new TypeError(`A row's ${key} is a text or a number, not ${id === null ? "null" : typeof id}.`); };
  // A symbol has no place in a draft's name, and a store doesn't freeze what it names.
  const texts = (names) => { if (names.some((name) => typeof name === "symbol")) throw new TypeError("A store's lists and fields have a text for a name, not a symbol."); };
  const write = (before, change) => {
    let next, problems;
    changing = true;
    try {
      next = change(before); // An effect around it watches what it reads, but not the state it is given.
      if (typeof next !== "object" || !next || typeof next.then === "function") throw new TypeError("set() takes a function that returns the whole next state at once.");
      if (Object.is(next, before)) return [];
      if (!outside) hold(next);
      problems = check(next, before);
    } finally { changing = false; }
    if (problems.length) return [...problems];
    // In a batch, so an effect's error reaches the caller and not the session, in the middle of telling its listeners.
    return batch(() => {
      if (!outside) { own.set(next); return []; }
      changing = true;
      let said;
      try { said = runAs(null, () => options.commit(next, before)); } finally { changing = false; }
      if (said !== undefined && !Array.isArray(said)) throw new TypeError("commit saves at once and returns a list of problems, or nothing.");
      return [...(said || [])];
    });
  };
  const set = (change) => { refuse(); return write(now(), change); };
  const update = (list, id, fields) => {
    refuse();
    named(id);
    if (typeof fields !== "object" || !fields) throw new TypeError("update takes the fields to change, by their names.");
    texts([list]);
    texts(Reflect.ownKeys(fields));
    const from = now(), old = row(from, list, id);
    if (!rows(from, list)) return [`There is no list ${String(list)}.`];
    if (!old) return [`${String(list)} has ${rows(from, list).some((r) => r?.[key] === id) ? "more than one row" : "no row"} with the ${key} ${String(id)}.`];
    if (Object.hasOwn(fields, key) && fields[key] !== id) return [`A row keeps its ${key}: ${String(id)} can't become ${String(fields[key])}.`];
    if (Object.keys(fields).every((name) => Object.hasOwn(old, name) && Object.is(old[name], fields[name]))) return [];
    return write(from, () => ({ ...from, [list]: from[list].map((r) => (r === old ? { ...r, ...fields } : r)) }));
  };
  const draft = (list, id, field) => {
    named(id);
    texts([list, field]);
    const name = JSON.stringify([String(list), typeof id, String(id), String(field)]);
    const saved = () => { const r = row(state.get(), list, id); return r && Object.hasOwn(r, field) ? r[field] : undefined; };
    const text = computed(() => { const all = drafts.get(); return all.has(name) ? all.get(name) : saved(); });
    const keep = (edit) => { const all = new Map(runAs(null, drafts.get)); edit(all); drafts.set(all); };
    const kept = () => { const r = row(now(), list, id); return r && Object.hasOwn(r, field) ? r[field] : undefined; };
    const discard = () => { if (runAs(null, drafts.get).has(name)) keep((all) => { all.delete(name); }); };
    return {
      get: text.get,
      // Back at what is saved, there is nothing left to save.
      set(value) { if (Object.is(value, kept())) discard(); else keep((all) => { all.set(name, value); }); },
      save() {
        const all = runAs(null, drafts.get);
        if (!all.has(name)) return [];
        // Together, so nobody sees the old text between the two.
        return batch(() => { const problems = update(list, id, { [field]: all.get(name) }); if (!problems.length) discard(); return problems; });
      },
      discard,
    };
  };
  return { get: state.get, set, update, draft };
}

// The most rows that can stay where they are: the longest run of old places that goes up. places holds each row's old place
// in the new order, or -1 for one that isn't there yet; the answer holds positions in the new order.
const staying = (places) => {
  const ends = [], before = [];
  for (let i = 0; i < places.length; i++) {
    if (places[i] < 0) continue;
    let low = 0, high = ends.length;
    while (low < high) { const middle = (low + high) >> 1; if (places[ends[middle]] < places[i]) low = middle + 1; else high = middle; }
    before[i] = low ? ends[low - 1] : -1;
    ends[low] = i;
  }
  const stay = new Set();
  for (let i = ends.length ? ends[ends.length - 1] : -1; i >= 0; i = before[i]) stay.add(i);
  return stay;
};
// By walking up, and rows are taken out by their parent: a control named "remove" or "contains" hides a form's own method.
const holds = (el, node) => { for (; node; node = node.parentNode) if (node === el) return true; return false; };
const takeOut = (el) => { el.parentNode?.removeChild(el); };
// The rows and the templates a list has at work, each with an effect of it, so another list leaves them alone until that
// stops.
const running = new WeakMap(), busy = (node) => { const task = running.get(node); return !!task && !over(task); };
// What a move by insertBefore takes from a row: the focus, a popover and a modal dialog.
const inUse = (el, active) => {
  if (holds(el, active)) return true;
  try { return !!el.querySelector(":popover-open, :modal") || el.matches(":popover-open, :modal"); } catch { return false; } // An older browser has neither.
};
const FOCUSABLE = "a[href], button, input, select, textarea, summary, [tabindex], [contenteditable]";
// The focus of a row that leaves, looked at before anything of the row stops, and passed on: in the first of the rows given that takes it,
// the same kind of control or that row's first; else the list. Only the same control may be one the Tab key passes by, such
// as an option of a listbox.
const spotOf = (from, active) => ({ tag: active.tagName, nth: active === from ? -1 : [...from.querySelectorAll(active.tagName)].indexOf(active) });
// Called while the row is there, so the page hears where the focus goes, and once more when it is gone: until then a modal
// dialog in it lets nothing else take the focus.
const passFocus = (from, { tag, nth }, to, parent, ended = () => false) => {
  const root = parent.getRootNode(), now = root.activeElement, { body } = parent.ownerDocument;
  // Whether the page has put it somewhere itself, in a root around the list's shadow root too, or on a host: nothing inside has it then.
  const moved = () => {
    const at = root.activeElement;
    if (at) return at !== body && at !== now;
    for (let { host } = root, out; host; { host } = out) { out = host.getRootNode(); const el = out.activeElement; if (el) return el !== body; }
    return false;
  };
  if (moved() || (now && now !== body && !holds(from, now))) return; // It has gone on already.
  for (const el of new Set(to.flatMap((row) => [nth < 0 ? row : row.querySelectorAll(tag)[nth], ...[...row.querySelectorAll(FOCUSABLE), row].filter((el) => !el.matches('[tabindex^="-"]'))]))) {
    if (!el) continue;
    el.focus({ preventScroll: true });
    if (ended() || moved()) return; // Perhaps to where the page put it as it heard of this.
  }
  // A host that hands its focus on would leave it in the row.
  if (parent.nodeType === 11 && from.parentNode === parent) return;
  const list = parent.nodeType === 11 ? parent.host : parent, had = list.hasAttribute("tabindex");
  if (!had) list.setAttribute("tabindex", "-1");
  list.focus({ preventScroll: true });
  if (had) return;
  const bare = () => list.removeAttribute("tabindex");
  // One that can't take the focus, as behind a modal dialog, never blurs.
  if (parent.ownerDocument.activeElement === list || list.getRootNode().activeElement === list) list.addEventListener("blur", bare, { once: true }); else bare();
};

// Each row's data by its ID. A list no page can show is refused here, before anything is drawn. With text, an ID counts by its
// text, as an attribute holds it.
const identify = (items, key, text) => {
  if (!Array.isArray(items)) throw new TypeError("A list on the page takes a signal that holds an array.");
  const rows = new Map();
  for (const [i, data] of items.entries()) {
    let id = data?.[key];
    if (typeof id !== "string" && (typeof id !== "number" || Number.isNaN(id))) throw new TypeError(`Row ${i} has no ${String(key)} that is a text or a number.`);
    if (text) id = String(id);
    if (rows.has(id)) throw new TypeError(`Two rows have the ${String(key)} ${id}. Fix: give each row one of its own.`);
    rows.set(id, data);
  }
  return rows;
};
const listed = (list) => { if (typeof list?.get !== "function") throw new TypeError("A list on the page takes a signal that holds an array. Fix: signal([...])."); };
// The one renderer. Its rows go before end, a node of hydrate's or one of its own. With keep, a stop
// leaves the rows on the page.
/** @param {any} parent @param {any} list @param {any} row @param {{ key?: string, signal?: AbortSignal, end?: any, text?: boolean, keep?: boolean }} options */
const keyed = (parent, list, row, { key = "id", signal: owner, end: given, text = false, keep = false }) => {
  listed(list);
  if (!parent?.ownerDocument) throw new TypeError("A list on the page takes the element its rows go in. Fix: each(document.querySelector(…), list, row).");
  if (typeof row !== "function") throw new TypeError("A list on the page takes a function that builds a row. Fix: each(parent, list, (item) => …).");
  const root = () => parent.getRootNode(), again = signal(0);
  // waiting: the rows in use that would have to cross, while they are. ended: stopped, perhaps in the middle of a draw.
  let rows = new Map(), waiting = null, ended = false;
  // Once a row is let go: after the focus has settled, not in the middle of its change.
  const letGo = () => { if (waiting) setTimeout(() => { if (waiting && !ended) again.set(runAs(null, again.get) + 1); }); };
  // WebKit, and Firefox without moveBefore, fire nothing when what has the focus is removed.
  const watcher = typeof MutationObserver === "function" ? new MutationObserver(() => { if (waiting?.some((el) => !inUse(el, root().activeElement))) letGo(); }) : null;
  const clearOut = (made) => { for (const { el } of made) if (el.parentNode === parent && !busy(el)) takeOut(el); };

  const build = (data, task) => {
    const item = signal(data), life = new AbortController();
    // Effects made while the row is built are its own. What the row reads then isn't watched: its effects do that.
    const scope = { parent: task, inner: new Set(), inputs: { has: () => true }, live: false, stopped: false };
    const made = { item, el: null, stop: () => { scope.stopped = true; batch(() => all([...scope.inner, () => life.abort()])); } };
    try {
      made.el = runAs(scope, () => row({ get: item.get }, life.signal));
      if (made.el?.nodeType !== 1) throw new TypeError("A row is one element. Fix: return the element the row is built in.");
      running.set(made.el, scope);
    } catch (error) { try { made.stop(); } catch (caught) { report(caught); } throw error; }
    return made;
  };

  const draw = (items, end, task) => {
    // Stopped: by what this list's effect is in too, which counts before its own cleanup has run.
    const halted = () => ended || over(task);
    // This draw does what was put off, or is refused: then the next list does.
    waiting = null;
    watcher?.disconnect();
    // Every key first, then every new row, so a list that can't be drawn changes nothing.
    const next = identify(items, key, text), fresh = [];
    try {
      for (const [id, data] of next) {
        const made = rows.get(id) || build(data, task);
        if (!rows.has(id)) fresh.push(made);
        next.set(id, made);
        if (halted()) break;
      }
      const old = new Set([...rows.values()].map((made) => made.el));
      for (const { el } of fresh) {
        if (old.has(el)) throw new TypeError("Two rows are the same element. Fix: build a new one for each row.");
        old.add(el);
        for (let node = parent; node; node = node.parentNode || node.host) if (node === el) throw new TypeError("A row can't be the element its list is in. Fix: build a new one for each row.");
      }
    } catch (error) { all([...fresh.map((made) => made.stop), () => { throw error; }]); }

    // Whatever an author's code runs in may stop the list. Then this draw goes no further.
    if (halted()) return all(fresh.map((made) => made.stop));

    const left = [...rows].filter(([id]) => !next.has(id)).map(([, made]) => made), last = rows;
    rows = next;
    const errors = [], safely = (step) => { try { step(); } catch (error) { errors.push(error); } };
    const leave = () => { clearOut(left); if (!keep) { clearOut(next.values()); end.remove(); } if (errors.length) all(errors.map((error) => () => { throw error; })); };
    // A row that leaves stops before anything moves, so nothing of it hears its focus go. A list in it goes with that, so
    // where the focus was is looked at first.
    const focused = root().activeElement, from = focused && left.find(({ el }) => holds(el, focused))?.el, spot = from && spotOf(from, focused);
    for (const made of left) safely(made.stop);
    let i = 0;
    for (const [id, made] of next) { if (last.has(id)) made.item.set(items[i]); i++; }

    if (end.parentNode !== parent) parent.insertBefore(end, null);
    const place = new Map();
    for (let node = parent.firstChild; node !== end; node = node.nextSibling) place.set(node, place.size);
    let order = [...next.values()].map((made) => made.el);
    const active = root().activeElement, native = typeof parent.moveBefore === "function", was = (el) => place.get(el) ?? -1;
    // Firefox takes the focus from a textarea that moveBefore moves, and tells the page of no change to its text.
    let deep = active;
    while (deep?.shadowRoot?.activeElement) deep = deep.shadowRoot.activeElement;
    const held = order.filter((el) => place.has(el) && (native ? deep?.localName === "textarea" && holds(el, active) : inUse(el, active)));
    waiting = held.some((el, n) => n && was(el) < was(held[n - 1])) ? held : null;
    if (waiting) {
      // Two rows in use would have to cross. Until one is let go the old order stays, with each new row behind the one it follows.
      const now = order.filter((el) => place.has(el)).sort((a, b) => was(a) - was(b));
      order.forEach((el, n) => { if (!place.has(el)) now.splice(n ? now.indexOf(order[n - 1]) + 1 : 0, 0, el); });
      order = now;
    }
    // A row in use stays put, so no row may stay that would be on its wrong side.
    const places = order.map(was);
    if (held.length && !waiting) {
      let low = -1;
      for (let n = 0; n < order.length; n++) { if (held.includes(order[n])) low = places[n]; else if (places[n] < low) places[n] = -1; }
      let high = Infinity;
      for (let n = order.length - 1; n >= 0; n--) { if (held.includes(order[n])) high = places[n]; else if (places[n] > high) places[n] = -1; }
    }
    const stay = staying(places), goes = [];
    for (let n = order.length - 1, before = end; n >= 0; n--) if (stay.has(n)) before = order[n]; else goes.push([order[n], before]);
    // From the first on: an empty choice list takes the first option that comes.
    for (const [el, before] of goes.reverse()) {
      if (halted()) return leave();
      if (native && el.parentNode === parent) parent.moveBefore(el, before); else parent.insertBefore(el, before);
    }
    const old = spot && [...place.keys()].filter((node) => order.includes(node)), at = spot && was(from);
    const pass = () => { if (spot) passFocus(from, spot, [old.find((node) => was(node) > at), old.findLast((node) => was(node) < at), order[0]].filter(Boolean), parent, halted); };
    pass();
    if (halted()) return leave();
    clearOut(left);
    if (halted()) return leave();
    pass();
    if (halted()) return leave();
    if (waiting) watcher?.observe(parent, { childList: true, subtree: true });
    if (errors.length) all(errors.map((error) => () => { throw error; }));
  };

  return effect(() => {
    const end = given || parent.ownerDocument.createComment(""), life = new AbortController();
    const clear = () => {
      ended = true;
      life.abort();
      watcher?.disconnect();
      const last = [...rows.values()];
      rows = new Map();
      all([...last.map((made) => made.stop), () => { if (keep) return; clearOut(last); end.remove(); }]);
    };
    if (!given) parent.insertBefore(end, null);
    for (const type of ["focusout", "toggle", "close"]) parent.addEventListener(type, letGo, { capture: true, signal: life.signal });
    try {
      effect(() => {
        const task = reader, items = list.get();
        again.get();
        runAs(null, () => draw(items, end, task));
      });
    } catch (error) { all([clear, () => { throw error; }]); }
    return clear;
  }, { signal: owner });
};

/** @param {any} parent @param {any} list @param {any} row @param {any} [options] */
export const each = (parent, list, row, options) => keyed(parent, list, row, { key: options?.key, signal: options?.signal });

const EACH = "data-nw-each", KEY = "data-nw-key", VALUE = "data-nw-value";
const own = (el) => el.localName.includes("-"); // A custom element.
// Whether a person changed a field: since a list last wrote it, or since the page came. What it came with is what the browser
// makes of the same element anew: a copy of a choice list (one of an input keeps what is typed), a new input with the same
// attributes (a color is written small, a range has a middle). An element without a default can't tell.
// One that was kept as a person left it is theirs until its own data changes, also when they put the first value back.
const written = new WeakMap(), named = new WeakMap(); // What it shows since, and what the data names: null while a person's counts.
const filling = new WeakSet(), typedSince = new WeakSet(); // Pages the browser is still to fill in, and the fields a person typed in there.
const came = new WeakMap(), settling = new WeakSet(); // How each page came; roots that wait for the browser's turn.
const start = (el) => {
  if (el.localName === "select") return el.cloneNode(true).value;
  if (el.localName !== "input") return el.localName === "textarea" ? el.defaultValue.replace(/\r\n?/g, "\n") : el.defaultValue;
  const plain = el.ownerDocument.createElement("input", { is: el.getAttribute("is") ?? undefined }); // The type comes last: it reads the others.
  for (const name of ["min", "max", "step", "multiple", "alpha", "colorspace", "value", "type"]) if (el.hasAttribute(name)) plain.setAttribute(name, el.getAttribute(name));
  return plain.value;
};
// refilled: the page came by Back or a reload, where the browser fills fields in by their place, so perhaps with another row's.
// Until it has had its turn, only what was heard counts.
const typedIn = (el, bind, refilled) => {
  if (el.matches(":focus-within")) return true;
  if (bind === VALUE && filling.has(el.ownerDocument) && (typedSince.has(el) || own(el))) return typedSince.has(el);
  if (bind !== VALUE || (own(el) && !("defaultValue" in el))) return false;
  if (el.validity?.badInput) return true; // Half a number or a date: its value is empty.
  if (filling.has(el.ownerDocument)) return typedSince.has(el);
  if (written.has(el)) return String(el.value) !== written.get(el);
  const first = refilled ? undefined : start(el);
  return first !== undefined && String(el.value) !== String(first);
};
// What a row's attributes can bind: a field of its data, to the text, the value or the pressed state of an element.
const BINDS = {
  "data-nw-text": (el, value, typed) => { if (typed && el.isContentEditable) return; const text = String(value ?? ""); if (el.textContent !== text) el.textContent = text; },
  [VALUE]: (el, value, typed) => {
    if (typed) return void [written, named].forEach((map) => map.set(el, null));
    const text = String(value ?? "");
    named.set(el, text); // First, since an element may throw as it is told.
    // An option without a value of its own follows its text, and half a number looks empty, also to the page that keeps a draft
    // of it as a person types.
    if (el.value !== text || own(el) || (el.validity?.badInput && !el.matches(":focus")) || (el.localName === "option" && !el.hasAttribute("value"))) el.value = text;
    written.set(el, String(el.value));
  },
  "data-nw-pressed": (el, value) => { const text = String(!!value); if (el.getAttribute("aria-pressed") !== text) el.setAttribute("aria-pressed", text); },
};
// Whether it is in a row that is inside from: another list's.
const inner = (el, from) => { for (let node = el; node && node !== from; node = node.parentNode) if (node.hasAttribute?.(KEY)) return true; return false; };
const bindings = (row) => Object.keys(BINDS).flatMap((name) => [row, ...row.querySelectorAll(`[${name}]`)].filter((el) => el.hasAttribute(name) && !inner(el, row)).map((el) => ({ el, name, field: el.getAttribute(name) })));
const shape = (row) => [row.localName, ...bindings(row).map(({ name, field }) => `${name}=${field}`)].join(" ");
// A field of a row's data, but not what every object has, such as "constructor".
const at = (data, field) => (Object.hasOwn(data, field) || !(field in Object.prototype) ? data[field] : undefined);
// A new list or object with the same text shows the same.
const same = (a, b) => Object.is(a, b) || (typeof a === "object" && typeof b === "object" && !!a && !!b && String(a) === String(b));
// A choice list can't take a value before it has the option, which mount may make, now or as the row's data changes. So its
// effect comes after mount's. chosen: what a person chose before.
const follow = (el, read, write, chosen) => {
  const has = (text) => [...el.options].some((option) => option.value === text);
  let last, option, first = true, theirs = chosen !== null;
  effect(() => {
    const value = read(), begins = first, news = !first && !same(value, last);
    theirs &&= !news;
    named.set(el, theirs ? null : String(value ?? ""));
    last = value;
    first = false;
    runAs(null, () => {
      if (begins && chosen !== null) { if (el.value !== chosen && has(chosen)) el.value = chosen; }
      else if (news || ((begins || (option && !holds(el, option))) && has(String(value ?? "")))) write(value);
      option = el.selectedOptions?.[0];
    });
  });
};

/** @param {any} root @param {any} options */
export function hydrate(root, options) {
  const { lists, mount, signal: owner } = options ?? {};
  // Not a fragment, which is empty once it is on the page, and nothing in a document that isn't shown: no custom element runs there.
  if (!([1, 9].includes(root?.nodeType) || (root?.nodeType === 11 && root.host)) || !(root.ownerDocument ?? root).defaultView) throw new TypeError("hydrate takes a page, an element or a shadow root of one. Fix: put a fragment on the page first, then hydrate(document, { lists }).");
  if (typeof lists !== "object" || !lists) throw new TypeError("hydrate takes the page's lists by name. Fix: hydrate(root, { lists: { tickets } }).");
  if (mount !== undefined && typeof mount !== "function") throw new TypeError("mount is a function. Fix: mount: (row, item, gone) => ….");
  const templates = [...root.querySelectorAll(`template[${EACH}]`)].filter((template) => !busy(template) && !inner(template.parentNode, root));
  // Asked once for each page: one that Firefox kept whole and shows again says Back from then on, and nothing is filled in there.
  const page = root.ownerDocument ?? root;
  if (!came.has(page)) came.set(page, page.defaultView.performance?.getEntriesByType("navigation")[0]?.type);
  const refilled = ["reload", "back_forward"].includes(came.get(page));
  // All templates, lists and IDs are looked at before the first is drawn.
  const plans = templates.map((template) => {
    const name = template.getAttribute(EACH), key = template.getAttribute(KEY) || "id", pattern = template.content?.firstElementChild;
    if (!Object.hasOwn(lists, name)) throw new Error(`The page has a template for the list ${name}, which lists doesn't have.`);
    if (!template.content) throw new Error(`The template of ${name} is in an svg or math, where a template holds nothing. Fix: draw that list with each.`);
    if (template.content.childElementCount !== 1) throw new Error(`The template of ${name} holds one element, the row.`);
    if ((pattern.localName === "template" && pattern.hasAttribute(EACH)) || pattern.querySelector(`template[${EACH}]`)) throw new Error(`The template of ${name} holds another list's. Fix: call each on the inner one, in mount.`);
    listed(lists[name]);
    identify(runAs(null, () => lists[name].get()), key, true);
    return { template, name, pattern, key };
  });
  const draw = ({ template, name, pattern, key }) => {
    const parent = template.parentNode, registry = parent.customElementRegistry, like = shape(pattern);
    const before = [], served = new Map(), stale = [], drawn = new Set();
    // Before another list's template stand that list's rows.
    for (let el = template.previousElementSibling; el && !(el.localName === "template" && el.hasAttribute(EACH)); el = el.previousElementSibling) if (el.hasAttribute(KEY) && !busy(el)) before.unshift(el);
    for (const el of before) { const id = el.getAttribute(KEY); if (served.has(id) || shape(el) !== like) stale.push(el); else served.set(id, el); }
    keyed(parent, lists[name], (item, gone) => {
      const id = String(item.get()[key]), found = served.get(id);
      // A template's document runs no custom elements: a row is made in the page's, where they are at work before a value is
      // written. What an element does then, and as it is told a value, is its own, so an effect it starts goes on.
      const el = found || runAs(null, () => parent.ownerDocument.importNode(pattern, registry && registry !== parent.ownerDocument.customElementRegistry ? { customElementRegistry: registry } : true));
      served.delete(id);
      drawn.add(el);
      const after = [];
      for (const { el: part, name: bind, field } of bindings(el)) {
        // What a person did to a field before this script came stays: typed text, and the field they are in.
        const typed = !!found && typedIn(part, bind, refilled), write = (value, keeps) => runAs(null, () => BINDS[bind](part, value, keeps));
        if (bind === VALUE && part.localName === "select") {
          const chosen = part.value;
          write(at(item.get(), field), typed);
          after.push(() => follow(part, () => at(item.get(), field), write, typed ? chosen : null));
          continue;
        }
        let last, first = true;
        effect(() => {
          const value = at(item.get(), field), begins = first, news = first || !same(value, last);
          last = value; // Before it is written, since an element may throw as it is told.
          first = false;
          if (news) write(value, begins && typed);
        });
      }
      runAs(null, () => el.setAttribute(KEY, id));
      mount?.(el, item, gone, name);
      for (const go of after) go();
      return el;
    }, { key, end: template, text: true, keep: true });
    if (over(reader)) return;
    // The list says what is there. A served row it doesn't have, or one built from another template, goes for good.
    const out = [...stale, ...served.values()], active = parent.getRootNode().activeElement, from = active && out.find((el) => holds(el, active)), spot = from && spotOf(from, active), near = [[], []];
    if (from) for (let el = template.previousElementSibling, side = 0; el; el = el.previousElementSibling) if (el === from) side = 1; else if (drawn.has(el)) near[side].push(el);
    served.clear();
    // An author's code that hears a row go isn't watched, or what it reads would start all the lists again.
    const pass = () => { if (spot) passFocus(from, spot, [near[0].at(-1), near[1][0], near[1].at(-1)].filter(Boolean), parent); };
    runAs(null, () => { pass(); for (const el of out) takeOut(el); pass(); });
    if (out.length) console.warn(`${name}: ${out.length} of the page's rows didn't match the list or its template and were taken out.`);
  };
  // In a part that isn't on the page yet a custom element may wait to be made one: a value set before that would hide its own.
  runAs(null, () => (root.ownerDocument ?? root).defaultView.customElements?.upgrade(root));
  // Chromium fills the fields in late, perhaps only after load, and an element of the page's own as it likes. What it put
  // there goes again, but not what a person types meanwhile. It goes on when the lists stop: they may start again before.
  const settle = () => {
    const doc = root.ownerDocument ?? root, view = doc.defaultView, life = new AbortController(), { signal } = life;
    if (!refilled || settling.has(root)) return;
    // Chromium tells an element of the page's own what it held by a microtask, which may be still to come: so this is one too.
    const put = () => queueMicrotask(() => {
      if (settling.delete(root)) filling.delete(doc);
      life.abort();
      for (const el of root.querySelectorAll(`[${VALUE}]`)) {
        const text = named.get(el);
        if (typeof text !== "string" || (!own(el) && el.value === text) || typedSince.has(el) || el.matches(":focus-within")) continue;
        if (el.localName === "select" && ![...el.options].some((option) => option.value === text)) continue;
        try { el.value = text; } catch (error) { setTimeout(() => { throw error; }); } // One that throws doesn't keep the others.
      }
    });
    // In a load listener the page is complete, and the browser's turn may be still to come; in a pageshow listener only that microtask.
    if (doc.readyState === "complete" && view.performance.getEntriesByType("navigation")[0].loadEventEnd) return void (view.event?.type === "pageshow" && !view.event.persisted && put());
    settling.add(root);
    filling.add(doc);
    root.addEventListener("input", (event) => { for (const el of event.composedPath()) typedSince.add(el); }, { capture: true, signal });
    view.addEventListener("pageshow", put, { capture: true, signal });
  };
  // One effect holds the lists, so they stop, and can be started again, together: by this function's answer, the signal or
  // the effect it is called in.
  settle();
  return effect(() => {
    const task = reader;
    for (const { template } of plans) running.set(template, task);
    batch(() => { for (const plan of plans) if (!over(reader)) draw(plan); });
  }, { signal: owner });
}
