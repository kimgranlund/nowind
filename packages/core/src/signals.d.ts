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
 * Runs fn now, and again after what it read changes. What fn returns, when it is a function, runs before the next run and
 * when the effect stops. Aborting the signal stops it. An effect that throws on its first run is stopped, and the error is yours.
 */
export declare function effect(fn: () => void | (() => void), options?: { signal?: AbortSignal }): Stop;
/** Effects wait until fn is done, so several sets run each effect once. It is no transaction: a set before an error stays. */
export declare function batch<T>(fn: () => T extends PromiseLike<unknown> ? never : T): T;
/**
 * Another library's value as a signal: get reads it, and subscribe calls back on a change and returns how to stop. It is
 * subscribed only while an effect watches it.
 */
export declare function adapt<T>(source: { get(): T; subscribe(changed: () => void): () => void }): ReadonlySignal<T>;
