import type { TFile } from 'obsidian';
import type { Board } from 'src/model/types';
import { hasFrontmatterKey } from 'src/parsers/boardDetection';
import { sanitizeSizeWeights } from 'src/settings/defaults';
import type { StateManager } from 'src/state/StateManager';
import { projectCardLinks } from 'src/state/crossBoardIndex';

import type { CrossLinks } from '../../packages/core/src/crossBoardCards';
import type KanbanPlugin from './KanbanPlugin';

export function linkedPaths(links: CrossLinks) {
  return new Set([
    ...links.relations.flatMap((r) => [r.from.board, r.to.board]),
    ...links.memberships.flatMap((r) => [r.epic.board, r.member.board]),
  ]);
}

/** Hold one reference per participating board regardless of edge count or direction. */
export class CardLinkBoards {
  private readonly held = new Map<string, StateManager>();
  private readonly seen = new WeakMap<StateManager, Board>();
  private stopped = false;
  private links: CrossLinks = { relations: [], memberships: [] };
  constructor(private plugin: KanbanPlugin) {}

  private paths = new Set<string>();

  indexChanged(file: TFile) {
    return (
      this.paths.has(file.path) &&
      this.held.has(file.path) !== hasFrontmatterKey(this.plugin.app, file)
    );
  }

  private changed = () => {
    for (const manager of this.held.values()) {
      if (this.seen.get(manager) !== manager.state) {
        this.refresh(manager);
        break;
      }
    }
  };

  private refresh(origin?: StateManager) {
    const states = new Map<string, Board>();
    for (const [path, manager] of this.held) {
      this.seen.set(manager, manager.state);
      if (!manager.hasError() && manager.file.path === path) states.set(path, manager.state);
    }
    const weights = new Map<string, ReturnType<typeof sanitizeSizeWeights>>();
    projectCardLinks(this.links, states, (path) => {
      if (!weights.has(path))
        weights.set(path, sanitizeSizeWeights(this.held.get(path).getSetting('size-weights')));
      return weights.get(path);
    });
    // No new board snapshot or save: a remote change only affects derived presentation.
    for (const manager of this.held.values()) {
      if (manager !== origin) manager.stateReceivers.forEach((fn) => fn(manager.state));
    }
    this.plugin.planning?.notify();
  }

  private release(path: string, manager: StateManager) {
    this.held.delete(path);
    manager.stateReceivers.remove(this.changed);
    if (manager.state) {
      projectCardLinks({ relations: [], memberships: [] }, new Map([[path, manager.state]]));
      manager.stateReceivers.forEach((fn) => fn(manager.state));
    }
    manager.release();
  }

  async sync(links: CrossLinks) {
    const { app } = this.plugin;
    const paths = linkedPaths(links);
    this.paths = paths;
    let changed = links !== this.links;
    this.links = links;
    for (const [path, manager] of this.held) {
      if (
        paths.has(path) &&
        app.vault.getFileByPath(path) === manager.file &&
        hasFrontmatterKey(app, manager.file)
      )
        continue;
      this.release(path, manager);
      changed = true;
    }
    for (const path of paths) {
      if (this.stopped || this.held.has(path)) continue;
      const file = app.vault.getFileByPath(path);
      if (!file || !hasFrontmatterKey(app, file)) continue;
      const manager = await this.plugin.retainBoard(file);
      if (this.stopped || app.vault.getFileByPath(path) !== file) {
        manager.release();
        continue;
      }
      this.held.set(path, manager);
      manager.stateReceivers.unshift(this.changed);
      changed = true;
    }
    if (changed && !this.stopped) this.refresh();
  }

  stop() {
    this.stopped = true;
    for (const [path, manager] of this.held) this.release(path, manager);
  }
}
