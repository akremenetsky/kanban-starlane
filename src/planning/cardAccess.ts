import type { App } from 'obsidian';

/** Scoped to one vault. Linked cards always use their owning board's file path. */
export interface PlanCardAccess {
  enabled?: boolean;
  get(board: string, blockId: string): { focus: boolean; goal?: string };
  toggle(board: string, blockId: string): Promise<void>;
  assign(board: string, blockId: string): Promise<void>;
  subscribe(cb: () => void): () => void;
}

export const planningAccess = new WeakMap<App, PlanCardAccess>();
