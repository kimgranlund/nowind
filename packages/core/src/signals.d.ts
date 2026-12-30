/** A value you can read. In a computed value or an effect, reading it means running again when it changes. */
export interface ReadonlySignal<T> { get(): T }
/** A value you can read and set. Setting the value it has (by Object.is) does nothing. */
export interface Signal<T> extends ReadonlySignal<T> { set(value: T): void }
/** Stops an effect and runs its cleanup. Calling it again does nothing. */
export type Stop = () => void;

export declare function signal<T>(value: T): Signal<T>;
/** Worked out when it is read, and again only after something it read changed. It can't set a signal. */
export declare function computed<T>(fn: () => T): ReadonlySignal<T>;
/**
 * Runs fn now, in a batch too, and again after what it read changes, once the outermost batch is done. What fn returns, when
 * it is a function, runs before the next run and when the effect stops. Aborting the signal stops it. An effect made inside
 * another stops when that one runs again or stops, runs after it when both are due, and never runs once that one has stopped.
 * When the first run throws, this effect is stopped and the error is yours; so is the error of another effect it sets off,
 * unless a batch or an effect is around it. Later errors, a cleanup's too, reach whoever set the signal, after every other
 * effect has run. With nobody to reach, as when an abort stops the effect, an error goes to console.error. Two or more come
 * as an AggregateError. An effect that keeps changing what it reads is stopped with an error after 100 runs.
 */
export declare function effect(fn: () => void | (() => void), options?: { signal?: AbortSignal }): Stop;
/** Effects wait until fn is done, so several sets run each effect once. It is no transaction: a set before an error stays.
 * When fn throws, its error is the one you get, and an effect's after it goes to console.error. */
export declare function batch<T>(fn: () => T extends PromiseLike<unknown> ? never : T): T;
/**
 * Another library's value as a signal: get reads it, and subscribe calls back on a change and returns how to stop. It is
 * subscribed only while an effect watches it. Then its value stands until changed is called, and nothing runs when get gives
 * the same one (by Object.is). While nobody watches, each read calls get. Effects run inside changed, or later when it is
 * called during a read, a batch or an effect, so call it when get may be read: a TC39 watcher's notify may not read, so there
 * call it from queueMicrotask. When subscribe throws, readers get the error; each later read tries again, and once one works
 * every effect that waited is told.
 */
export declare function adapt<T>(source: { get(): T; subscribe(changed: () => void): () => void }): ReadonlySignal<T>;
