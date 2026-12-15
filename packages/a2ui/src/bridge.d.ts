import type { Surface, Action } from "./a2ui.js";

export interface BridgeTool {
  name: string;
  description: string;
  inputSchema: object;
  execute(input?: Record<string, unknown>): Promise<{ content: { type: "text"; text: string }[]; structuredContent: unknown }>;
}

export interface ModelContext {
  registerTool(tool: BridgeTool, options?: { signal?: AbortSignal }): unknown;
  unregisterTool?(name: string): void;
}

export type BridgeEvent =
  | { at: number; kind: "data"; data: Record<string, unknown> }
  | { at: number; kind: "action"; action: Action }
  | { at: number; kind: "error"; errors: string[] };

export interface BridgeOptions {
  /** The model context to register with; defaults to navigator.modelContext, then document.modelContext. */
  context?: ModelContext | null;
  /** Prefix for the four tool names (snapshot, query, act, subscribe); default "nowind_". */
  prefix?: string;
}

export interface Bridge {
  tools: BridgeTool[];
  events(since?: number): BridgeEvent[];
  dispose(): void;
}

/** Register a surface's snapshot, query, act and subscribe tools with WebMCP. Does nothing without a model context. */
export function bridge(surface: Surface, options?: BridgeOptions): Bridge;
