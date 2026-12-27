// What the type check (tooling/checks/types.mjs) takes as given. Nothing ships from here.

// Node's own modules are untyped, so TypeScript is the only dependency.
declare module "node:*";
declare const process: any;
declare const Buffer: any;

// The browser APIs TypeScript's DOM library lacks.
interface Navigator {
  userAgentData?: { brands?: { brand: string; version: string }[] };
  modelContext?: any;
}
interface Document { modelContext?: any }
interface Window { nowindLens?: { refresh(): void } }

// A query answers with an Element and an event with an EventTarget; the scripts use nearly all of them as HTML elements,
// so those have an HTML element's members without a cast. An SVG element passes too, though it lacks some.
interface Element extends Pick<HTMLElement, "dataset" | "hidden" | "offsetWidth" | "offsetHeight" | "focus"> {}
interface EventTarget { closest?: Element["closest"] }
