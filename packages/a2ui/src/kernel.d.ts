import type { Catalog, Component } from "./a2ui.js";

export interface SurfaceDoc { surfaceId: string | null; components: Component[]; data: Record<string, unknown> }
export type Place = { parent?: string | null; at?: number };
export type Step = { why?: string } & (
  | { op: "add"; args: { component: Component } & Place }
  | { op: "set"; args: { id: string; props: Record<string, unknown> } }
  | { op: "move"; args: { id: string } & Place }
  | { op: "remove"; args: { id: string } }
  | { op: "put"; args: { component: Component; index?: number } }
  | { op: "data"; args: { path: string; value?: unknown } }
);
export interface Diff {
  added: string[];
  removed: string[];
  changed: { id: string; props: Record<string, [unknown, unknown]> }[];
  moved: { id: string; from: { parent: string; at: number } | null; to: { parent: string; at: number } | null }[];
  data: { path: string; before: unknown; after: unknown }[];
}
export interface Settings { proposeAbove?: number }
/** A lint step: true for the studio's composition rules, or a function from a surface to its problems. */
export type Lint = boolean | ((doc: SurfaceDoc) => string[]) | null;
export type Caller = "person" | "agent";
export interface Result {
  status: "applied" | "planned" | "proposed" | "refused";
  doc: SurfaceDoc;
  steps: Step[];
  inverse: Step[];
  diff: Diff;
  errors: string[];
  reason?: string;
  /** With plan: what the real run would do. */
  would?: "apply" | "propose";
  /** Applied or planned, and the surface ends as it began: a Session keeps no history of it. */
  unchanged?: boolean;
  /** From accept(): the surface changed after the proposal was made. Run its steps again for a new one. */
  stale?: boolean;
  /** On a Session, a proposal's number for accept(). */
  proposal?: number;
}

export const OPS: Record<Step["op"], { effect: string; inverse: string; spelling: string }>;
export const DEFAULTS: Required<Settings>;
export class KernelError extends Error {}
export function parse(line: string): Step;
export function print(step: Step): string;
/** The JSON pointer segment of one data key: ~ as ~0, / as ~1, so a path names it as one key. */
export function escapeKey(key: string): string;
export function applyStep(doc: SurfaceDoc, step: Step, catalog?: Catalog | null): { doc: SurfaceDoc; inverse: Step[]; touched: string[] };
export function checkDoc(doc: SurfaceDoc, catalog?: Catalog | null): string[];
export function schemaErrors(doc: SurfaceDoc, catalog: Catalog, ids?: string[]): string[];
export function diff(before: SurfaceDoc, after: SurfaceDoc): Diff;
export function size(diff: Diff): number;
export function decide(caller: Caller, diff: Diff, settings?: Settings): { verdict: "direct" | "propose"; reason: string };
export function run(doc: SurfaceDoc, input: string | Step | (string | Step)[], options?: { catalog?: Catalog | null; caller?: Caller; plan?: boolean; settings?: Settings; why?: string; lint?: Lint }): Result;
/** The studio's composition rules past the catalog (the shell, the page model, tables, the navbar, Stats, charts, titles, bound data): one sentence per problem. */
export function composition(doc: SurfaceDoc): string[];
export class Session {
  constructor(doc: SurfaceDoc, options?: { catalog?: Catalog | null; settings?: Settings; lint?: Lint });
  doc: SurfaceDoc;
  history: { why?: string; steps: Step[]; inverse: Step[] }[];
  undone: { why?: string; steps: Step[]; inverse: Step[] }[];
  /** How many changes the surface has had, undo and redo with them: it only goes up. */
  revision: number;
  proposals: ({ steps: Step[]; diff: Diff; reason: string; base: { revision: number; doc: SurfaceDoc } } | null)[];
  run(input: string | Step | (string | Step)[], options?: { caller?: Caller; plan?: boolean; why?: string }): Result;
  accept(proposal: number): Result;
  undo(): { why?: string; steps: Step[] } | null;
  redo(): { why?: string; steps: Step[] } | null;
  script(): string;
}
/** The steps (remove, put, data) that take one surface to another; each carries why when one is given. */
export function transition(before: SurfaceDoc, after: SurfaceDoc, why?: string): Step[];
export function fromMessages(messages: object[]): SurfaceDoc;
export function toMessages(doc: SurfaceDoc): object[];
