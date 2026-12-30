// Nowind Signals: values, the values worked out from them, and effects that run when they change. Optional, and it imports
// nothing; Nowind's CSS never needs it. A computed value is worked out when it is read, and only when something it read
// has changed. Effects run at once, after the outermost batch, and never while another effect runs.
// Usage: import { signal, computed, effect, batch, adapt } from "@nowind-ui/core/signals"
let reader = null, depth = 0, flushing = false, epoch = 0;
const queue = new Set();

// A source: subscribers to tell of a change, and a version that goes up when its value does. An observer keeps the version
// of each source it read, in the order it read them.
const subscribe = (source, observer) => {
  if (!source.subscribers.size) source.connect?.();
  source.subscribers.add(observer);
};
const unsubscribe = (source, observer) => {
  if (source.subscribers.delete(observer) && !source.subscribers.size) source.disconnect?.();
};
const track = (source) => {
  if (!reader || reader.stopped) return;
  if (!reader.inputs.has(source) && reader.live) subscribe(source, reader);
  reader.inputs.set(source, source.version);
  reader.volatile ||= source.volatile;
};
const invalidate = (source) => { for (const observer of [...source.subscribers]) observer.invalidate(); };
const runAs = (observer, fn) => {
  const previous = reader;
  reader = observer;
  try { return fn(); } finally { reader = previous; }
};
// Runs fn for an observer, replacing what it read last time. What it still reads stays subscribed throughout, so a computed
// value both runs share isn't let go and taken up again.
const reread = (observer, fn) => {
  const before = observer.inputs;
  observer.inputs = new Map();
  observer.volatile = false;
  try { return runAs(observer, fn); }
  finally { for (const source of before.keys()) if (!observer.inputs.has(source) || observer.stopped) unsubscribe(source, observer); }
};
// Whether anything it read has changed. A source that can't say (it throws) counts as changed, so the reader runs and meets
// the error itself.
const changed = (observer) => {
  for (const [source, version] of observer.inputs) {
    try { source.refresh?.(); } catch { return true; }
    if (source.version !== version) return true;
  }
  return false;
};

function flush() {
  if (depth || flushing) return;
  flushing = true;
  const runs = new Map(), errors = [];
  try {
    while (queue.size) {
      const task = queue.values().next().value;
      queue.delete(task);
      try {
        if (task.ran && !changed(task)) continue;
        runs.set(task, (runs.get(task) || 0) + 1);
        if (runs.get(task) > 100) { task.stop(); throw new Error("An effect keeps changing what it reads, so it was stopped after 100 runs."); }
        task.run();
      } catch (error) { errors.push(error); }
    }
  } finally { flushing = false; }
  if (errors.length) throw errors.length === 1 ? errors[0] : new AggregateError(errors, `${errors.length} effects failed.`);
}

export function signal(value) {
  const source = { subscribers: new Set(), version: 0, volatile: false };
  return {
    get() { track(source); return value; },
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
  let value, error, failed = false, ran = false, dirty = true, seen = -1;
  const node = {
    subscribers: new Set(), inputs: new Map(), version: 0, volatile: false, computing: false, live: false,
    // Subscribed to what it reads only while something watches it, so one nobody watches holds nothing.
    connect() { node.live = true; dirty = true; for (const source of node.inputs.keys()) subscribe(source, node); },
    disconnect() { node.live = false; for (const source of node.inputs.keys()) unsubscribe(source, node); },
    invalidate() { if (dirty) return; dirty = true; invalidate(node); },
    refresh() {
      if (node.computing) throw new Error("A computed value reads itself. Fix: take the circle out of its reads.");
      if (ran && (node.live ? !dirty : seen === epoch && !node.volatile)) return;
      node.computing = true;
      if (!ran || changed(node)) {
        const [lastValue, lastError, lastFailed] = [value, error, failed];
        failed = false;
        try { value = reread(node, fn); error = undefined; }
        catch (caught) { error = caught; failed = true; }
        if (!ran || failed !== lastFailed || !Object.is(failed ? error : value, lastFailed ? lastError : lastValue)) node.version++;
        ran = true;
      }
      node.computing = dirty = false;
      seen = epoch;
    },
  };
  return {
    get() {
      // Subscribed before it is worked out, so what it reads is watched from the first run.
      if (reader && !reader.stopped && reader.live && !reader.inputs.has(node)) { subscribe(node, reader); reader.inputs.set(node, node.version); }
      try { node.refresh(); } finally { track(node); }
      if (failed) throw error;
      return value;
    },
  };
}

/** @param {() => void | (() => void)} fn @param {{ signal?: AbortSignal }} [options] */
export function effect(fn, { signal: owner } = {}) {
  let cleanup;
  const clean = () => {
    const last = cleanup;
    cleanup = undefined;
    if (typeof last === "function") runAs(null, last);
  };
  const task = {
    inputs: new Map(), live: true, stopped: false, ran: false, volatile: false,
    invalidate() { if (!task.stopped) queue.add(task); },
    run() {
      clean();
      if (task.stopped) return;
      task.ran = true;
      const next = reread(task, fn);
      cleanup = next;
      if (task.stopped) clean();
    },
    stop() {
      if (task.stopped) return;
      task.stopped = true;
      owner?.removeEventListener("abort", task.stop);
      queue.delete(task);
      for (const source of task.inputs.keys()) unsubscribe(source, task);
      clean();
    },
  };
  if (owner?.aborted) return task.stop;
  owner?.addEventListener("abort", task.stop, { once: true });
  queue.add(task);
  try { flush(); } catch (error) { task.stop(); throw error; }
  return task.stop;
}

export function batch(fn) {
  const late = "batch() takes a function that finishes at once. Fix: await first, then set the signals in a batch.";
  if (fn.constructor?.name === "AsyncFunction") throw new TypeError(late);
  depth++;
  try {
    const result = /** @type {any} */ (fn());
    if (typeof result?.then === "function") throw new TypeError(late);
    return result;
  } finally {
    depth--;
    flush();
  }
}

export function adapt({ get, subscribe: watch }) {
  let value, off;
  const source = {
    subscribers: new Set(), version: 0, volatile: true,
    refresh() {
      let next;
      // After an error whatever comes next is new, the value from before it included.
      try { next = runAs(null, get); } catch (error) { value = source; source.version++; throw error; }
      if (!Object.is(next, value)) { value = next; source.version++; }
    },
    connect() { off = watch(() => { epoch++; invalidate(source); flush(); }); },
    disconnect() { const stop = off; off = undefined; stop?.(); },
  };
  return { get() { try { source.refresh(); } finally { track(source); } return value; } };
}
