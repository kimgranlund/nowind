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
  /** On a Session, a proposal's number for accept(). */
  proposal?: number;
}

export const OPS: Record<Step["op"], { effect: string; inverse: string; spelling: string }>;
export const DEFAULTS: Required<Settings>;
export class KernelError extends Error {}
export function parse(line: string): Step;
export function print(step: Step): string;
export function applyStep(doc: SurfaceDoc, step: Step, catalog?: Catalog | null): { doc: SurfaceDoc; inverse: Step[]; touched: string[] };
export function checkDoc(doc: SurfaceDoc, catalog?: Catalog | null): string[];
export function schemaErrors(doc: SurfaceDoc, catalog: Catalog, ids?: string[]): string[];
export function diff(before: SurfaceDoc, after: SurfaceDoc): Diff;
export function size(diff: Diff): number;
export function decide(caller: Caller, diff: Diff, settings?: Settings): { verdict: "direct" | "propose"; reason: string };
export function run(doc: SurfaceDoc, input: string | Step | (string | Step)[], options?: { catalog?: Catalog | null; caller?: Caller; plan?: boolean; settings?: Settings; why?: string }): Result;
export class Session {
  constructor(doc: SurfaceDoc, options?: { catalog?: Catalog | null; settings?: Settings });
  doc: SurfaceDoc;
  history: { why?: string; steps: Step[]; inverse: Step[] }[];
  proposals: ({ steps: Step[]; diff: Diff; reason: string } | null)[];
  run(input: string | Step | (string | Step)[], options?: { caller?: Caller; plan?: boolean; why?: string }): Result;
  accept(proposal: number): Result;
  undo(): { why?: string; steps: Step[] } | null;
  redo(): { why?: string; steps: Step[] } | null;
  script(): string;
}
export function fromMessages(messages: object[]): SurfaceDoc;
export function toMessages(doc: SurfaceDoc): object[];
