import type { App } from 'obsidian';
import type { Board, Item } from 'src/model/types';
import { epicOfCard, epicOfMember } from 'src/state/cardEpics';

/** Scoped to one vault. Linked cards always use their owning board's file path. */
export interface PlanCardAccess {
  enabled?: boolean;
  get(board: string, blockId: string): { focus: boolean; goal?: string; inherited?: boolean };
  toggle(board: string, blockId: string): Promise<void>;
  assign(board: string, blockId: string): Promise<void>;
  subscribe(cb: () => void): () => void;
}

export const planningAccess = new WeakMap<App, PlanCardAccess>();

/** A direct link wins. Epic membership doesn't put all of the work into this week. */
export function resolvePlan(board: Board, item: Item, file: string, get: PlanCardAccess['get']) {
  const id = item.data.blockId;
  const own = id ? get(file, id) : { focus: false, goal: undefined };
  const parent = epicOfMember(board, item);
  const epic = parent ?? epicOfCard(board, item);
  const inherited = !own.goal && parent ? get(parent.board ?? file, parent.id).goal : undefined;
  return {
    focus: own.focus,
    goal: own.goal ?? inherited,
    inherited: own.inherited === true || !!inherited,
    epic: epic ? JSON.stringify([epic.board ?? file, epic.id]) : undefined,
    epicTitle: epic?.item.data.titleRaw.split('\n')[0],
  };
}
