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

// A query or an event answers with an HTML element here, never SVG or MathML, so its members need no cast.
interface Element extends Pick<HTMLElement, "dataset" | "hidden" | "offsetWidth" | "offsetHeight" | "focus"> {}
interface EventTarget { closest?: Element["closest"] }
