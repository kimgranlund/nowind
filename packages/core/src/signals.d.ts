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
 * One made in a cleanup belongs to nobody: stop it yourself.
 * When the first run throws, this effect is stopped and the error is yours; so is the error of another effect it sets off,
 * unless a batch or an effect is around it. Later errors, a cleanup's too, reach whoever set the signal, after every other
 * effect has run. With nobody to reach, as when an abort stops the effect, an error goes to console.error. Two or more come
 * as an AggregateError. An effect that keeps changing what it reads is stopped with an error after 100 runs, or more when
 * more effects are at work.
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
 * every effect that waited is told. An effect is stopped, with an error, when get calls back at every read.
 */
export declare function adapt<T>(source: { get(): T; subscribe(changed: () => void): () => void }): ReadonlySignal<T>;

/** The names of the lists in a state: its arrays of rows. A list or a field has a text for a name, not a symbol. A
 * state that is a list itself has none. */
export type ListName<T> = [T] extends [readonly unknown[]] ? never : { [K in Exclude<keyof T, symbol>]-?: NonNullable<T[K]> extends readonly object[] ? K : never }[Exclude<keyof T, symbol>];
export type Row<T, L extends keyof T> = NonNullable<T[L]> extends readonly (infer R)[] ? R : never;
/** Some of the fields of a row. */
export type Fields<R> = { [F in keyof R as Exclude<F, symbol>]?: R[F] };
/** What tells a row from the others in its list. 1 and "1" are two IDs. */
export type RowId = string | number;
/** What a person typed and hasn't saved, apart from the state. Everyone who asks for the same row and field shares it. */
export interface Draft<V> {
  /** The unsaved value, or the saved one when there is none. Undefined when there is neither. */
  get(): V | undefined;
  /** Setting it to the value that is saved now discards it, also when a session hasn't told of that value yet. */
  set(value: V): void;
  /** Writes it to its row. Returns the problems: with none, the draft is gone; otherwise it stays and nothing is saved. */
  save(): string[];
  discard(): void;
}
export interface Store<T> extends ReadonlySignal<T> {
  /**
   * Takes the whole next state from change, checks it, then saves all of it or nothing. Returns the problems, none when it
   * is saved. Change what you return, not what you are given: a store of its own value freezes the plain objects and lists
   * of a state, those of a refused one too. It leaves a Map, a Date or an object of your own class as it is, and a session's
   * whole state. An effect that calls set watches what change reads, but not the state it is given.
   */
  set(change: (now: T) => T): string[];
  /** Changes some fields of the one row with that ID, wherever a filtered or sorted view shows it. The row becomes a new
   * plain object. Returns the problems. It throws, as a draft does, when the whole state is a list or an object of your own
   * class: writing a row would make a plain object of it. Hold a plain object with lists in it, or use set. */
  update<L extends ListName<T>>(list: L, id: RowId, fields: Fields<Row<T, L>>): string[];
  draft<L extends ListName<T>, F extends Exclude<keyof Row<T, L>, symbol>>(list: L, id: RowId, field: F): Draft<Row<T, L>[F]>;
}
export interface StoreRules<T> {
  /** What is wrong with a whole candidate, a sentence each, or an empty list. It only looks: it can't change the store. */
  check?: (next: T, now: T | undefined) => readonly string[];
  /** The field that holds a row's ID, "id" unless set: a text or a number, one of its own for each row. */
  key?: string;
}
/**
 * A session that keeps the state itself, its history too. commit takes a checked candidate, saves it at once and returns the
 * problems as a list, or nothing: on any other answer, a promise too, the write throws, and the session may have saved.
 * After a change get gives another object, not the same one changed in place. An effect sees a change once the session has
 * called changed, for a commit too; a write builds on what get gives at that moment.
 */
export interface StoreSession<T> { get(): T; subscribe(changed: () => void): () => void; commit(next: T, now: T): readonly string[] | void }
/**
 * A page's data, changed as a whole or not at all: its own, from value, or a session's. A first value that isn't valid
 * throws. A filtered or sorted view is a computed value over get, so it can only be read; write to its rows with update.
 */
export declare function createStore<T extends object>(options: StoreRules<T> & StoreSession<T>): Store<T>;
export declare function createStore<T extends object>(options: StoreRules<T> & { value: T }): Store<T>;

export interface EachOptions<T extends object = any> {
  /** The field that tells a row from the others, "id" unless set: a text or a number, one of its own for each row. */
  key?: keyof T & string;
  /** Aborting it stops the list, as calling what each returns does. */
  signal?: AbortSignal;
}
/**
 * Keeps one element in parent for each row of a list, in its order, after what parent held. row builds an element once, when
 * its key first comes, and its item always gives that row's data as it is now: read it in an effect inside row, and only the
 * effects of a row that changed run. Those effects stop when the row leaves the list, and gone, an AbortSignal, aborts then.
 * What row reads while it builds isn't watched.
 *
 * An element whose key stays is moved, never built again, and the fewest elements move. Where the browser has moveBefore, a
 * move keeps the focus, typed text, open details, popovers and dialogs, but not a selection of text on the page. Elsewhere the
 * rows that hold the focus, an open popover or a modal dialog stay put and the others move around them. Would two of those
 * have to cross, the old order stays until one is let go; their data comes at once. A popover or a dialog inside a custom
 * element's own shadow root isn't seen, so a move may close it, in Firefox with moveBefore too. A row whose textarea has the
 * focus stays put everywhere.
 * The focus of a row that leaves goes to the row after it, to the same control or else the first, then to the one
 * before, then to the list's first row, and to parent when none can take it, if parent can. The
 * page hears of it before the row goes, unless the focus was in a list or a modal dialog of the row.
 *
 * A list with a missing or a repeated key, or a row that can't be built, throws and leaves the page as it was. The next list
 * is drawn again. Stopping, by the function each returns, the signal or the effect it was made in, takes its rows out,
 * also in the middle of an update.
 */
export declare function each<T extends object>(parent: Element | ShadowRoot, list: ReadonlySignal<readonly T[]>, row: (item: ReadonlySignal<T>, gone: AbortSignal) => Element, options?: EachOptions<T>): Stop;

/** The lists of a page by the names its templates use. */
export type PageLists<L = Record<string, unknown>> = { [K in keyof L]: ReadonlySignal<readonly object[]> };
export interface HydrateOptions<L extends PageLists<L> = PageLists> {
  /** A signal for each name a data-nw-each asks for. A name that isn't here is refused. */
  lists: L;
  /** Runs once for each row, one that was on the page already or a new one: put its listeners and effects here. gone aborts
   * when the row leaves or the page is stopped, and list is the name of its list. */
  mount?: (row: Element, item: ReadonlySignal<{ [K in keyof L]: L[K] extends ReadonlySignal<readonly (infer T)[]> ? T : never }[keyof L]>, gone: AbortSignal, list: string) => void;
  /** Aborting it stops every list, as calling what hydrate returns does. */
  signal?: AbortSignal;
}
/**
 * Runs the lists written in a page's HTML: <template data-nw-each="tickets" data-nw-key="id"> in root holds one element, the
 * row, and the rows stand before it, kept as each keeps them. Without data-nw-key the ID is in the field "id". In a row
 * data-nw-text, data-nw-value and data-nw-pressed name the field that gives an element its text, its value and its
 * aria-pressed. They only name a field: no path, no expression, and what data holds is never read as HTML. An ID counts by
 * its text, so 1 and "1" are the same row here. A template inside a row on the page belongs to that row and is left alone:
 * run it in mount.
 *
 * A row the server wrote carries data-nw-key with its ID and is taken over, not built again. Its fields are set from the
 * data, but not one a person has changed or is in. After Back or a reload the data is shown, except in the field a person is
 * in: the browser fills fields in again by their place, perhaps with another row's text. A select without an option for its
 * data may keep what the browser chose. A row whose ID isn't in the list or comes twice, or whose element or bound fields
 * aren't the template's, is taken out, with a warning in the console; that the rest of it is the same is up to the page.
 * Other children stay. A field that a row's data doesn't have is shown as empty.
 *
 * What a person typed can't be told in an editable element with data-nw-text once they have left it, nor in a custom element
 * without a defaultValue property: there the data is shown. A form's reset goes to what the server wrote, and to empty in a
 * new row.
 *
 * While a page comes by Back or a reload, until its pageshow event, only what fires input counts as typed. So a custom
 * element fires it for what a person does there, and not as it is told a value. What a script puts in a bound field in that
 * time gives way to the data, also when the lists have stopped. Until pageshow a field may show what the browser filled in.
 * A custom element is told its value once more then. A page the browser kept whole and shows again stays as it was left when
 * hydrate ran before it was left and its lists still run. Lists that start on it only then may take it for one that came by
 * Back, where what a person typed before isn't known.
 *
 * data-nw-value sets an element's value property, to text, and to "" for null. A custom element's too: define yours before
 * this runs. An effect it starts by itself is its own to stop, when it leaves the page. A select whose options mount makes
 * gets its value after mount, now and as the row's data changes. Options that come later need it set again by the page.
 *
 * A bound value is written when its own field changes, over what is typed then: keep what isn't saved in a
 * store's draft. Only half a number or half a date isn't emptied while the person is in it.
 *
 * root is a page, an element or a shadow root, of a page that is shown: a fragment goes on the page first. Every template, list
 * and ID is looked at before the first row is drawn, so a mistake in one changes nothing. An error in mount while hydrate
 * starts stops all lists, with what was drawn until then on the page; later it reaches whoever set the list, the page stays
 * as it was and the next list is drawn. An error from an element told its value does the same while hydrate starts and in
 * a new row. In a row that is on the page already it reaches whoever set the list too, but the list is drawn in full, and
 * only that value is left out.
 *
 * Calling it again takes up only templates that have come since. Stopping, by the function hydrate returns, the signal or the
 * effect it was called in, leaves the rows on the page.
 */
export declare function hydrate<L extends PageLists<L>>(root: Document | Element | ShadowRoot, options: HydrateOptions<L>): Stop;
