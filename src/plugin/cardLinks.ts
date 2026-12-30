import { Notice, TFile } from 'obsidian';
import { CARD_LINKS_PATH } from 'src/constants';
import { t } from 'src/lang/helpers';
import type { Board, Item } from 'src/model/types';
import { hasFrontmatterKey } from 'src/parsers/boardDetection';
import type { StateManager } from 'src/state/StateManager';
import { epicOfCard, epicOfMember } from 'src/state/cardEpics';
import { currentCard, placements, usedBlockIds, withBlockIds } from 'src/state/cardHistory';
import type { RelationKind } from 'src/state/cardRelations';
import { crossView } from 'src/state/crossBoardIndex';

import {
  type CardRef,
  type CrossLinks,
  type CrossMembership,
  type CrossRelation,
  addCrossRelation,
  assignCrossEpic,
  moveCrossCard,
  removeCrossCard,
  removeCrossEpic,
  removeCrossRelation,
  renameCrossBoard,
  sameRef,
} from '../../packages/core/src/crossBoardCards';
import type KanbanPlugin from './KanbanPlugin';
import { CardLinkBoards, linkedPaths } from './cardLinkBoards';
import { CardLinkStore } from './cardLinkStore';

function empty(): CrossLinks {
  return { relations: [], memberships: [] };
}

function endpoints(links: CrossLinks) {
  return [
    ...links.relations.flatMap((r) => [r.from, r.to]),
    ...links.memberships.flatMap((r) => [r.epic, r.member]),
  ];
}

function endpoint(manager: StateManager, item: Item) {
  if (
    manager.hasError() ||
    manager.loadingBoard ||
    !manager.state ||
    !currentCard(manager.state, item) ||
    manager.app.vault.getFileByPath(manager.file.path) !== manager.file ||
    !hasFrontmatterKey(manager.app, manager.file)
  )
    throw Error('Board or card no longer available');
  const before = manager.state;
  const revision = manager.data;
  const {
    board,
    ids: [id],
  } = withBlockIds(before, [item]);
  if (!id) throw Error('Ambiguous card');
  const ref = { board: manager.file.path, id };
  return {
    ref,
    async checkRevision() {
      // Existing IDs require no board rewrite. Hand-formatted Markdown can differ
      // from the serializer even when the exact bytes we parsed are still current.
      const current = await manager.app.vault.read(manager.file);
      if (
        current !== revision &&
        !(manager.getAView() && manager.data === revision && (await manager.confirmSaved()))
      )
        throw Error('Board changed on disk');
    },
    async save() {
      if (
        manager.state !== before ||
        manager.data !== revision ||
        manager.loadingBoard ||
        manager.file.path !== ref.board
      )
        throw Error('Card changed');
      if (board === before) return;
      manager.setState(board);
      if (!(await manager.confirmSaved())) throw Error('Card was not saved');
    },
    valid() {
      return (
        !manager.hasError() &&
        !manager.loadingBoard &&
        manager.file.path === ref.board &&
        manager.app.vault.getFileByPath(ref.board) === manager.file &&
        currentCard(manager.state, item)?.data.blockId === id
      );
    },
  };
}

/** Serialize note edits, vault events and the last checkpoint of a board transfer. */
export class CardLinks {
  private store: CardLinkStore;
  private boards: CardLinkBoards;
  private queue = Promise.resolve();
  private stopped = false;
  private warned = false;
  constructor(private plugin: KanbanPlugin) {
    this.store = new CardLinkStore(plugin.app);
    this.boards = new CardLinkBoards(plugin);
  }

  start() {
    const { app } = this.plugin;
    const refresh = () => {
      void this.run();
    };
    this.plugin.register(() => {
      this.stopped = true;
      this.boards.stop();
    });
    app.workspace.onLayoutReady(refresh);
    const onFile = (file: { path: string }) => {
      if (file.path === CARD_LINKS_PATH || linkedPaths(this.store.links).has(file.path)) refresh();
    };
    this.plugin.registerEvent(app.vault.on('create', onFile));
    this.plugin.registerEvent(app.vault.on('delete', onFile));
    this.plugin.registerEvent(
      app.vault.on('modify', (file) => {
        if (file.path === CARD_LINKS_PATH) refresh();
      })
    );
    this.plugin.registerEvent(
      app.metadataCache.on('changed', (file) => {
        if (this.boards.indexChanged(file)) refresh();
      })
    );
    this.plugin.registerEvent(
      app.vault.on('rename', (file, old) => {
        if (file.path === CARD_LINKS_PATH || old === CARD_LINKS_PATH) return refresh();
        if (!(file instanceof TFile)) return;
        const path = file.path;
        if (!linkedPaths(this.store.links).has(old)) {
          if (linkedPaths(this.store.links).has(path)) refresh();
          return;
        }
        void this.run((links) => {
          const next = renameCrossBoard(links, old, path);
          if (next === links && linkedPaths(links).has(old)) throw Error('Ambiguous board rename');
          return next;
        });
      })
    );
  }

  private run(
    change?: (links: CrossLinks) => CrossLinks | Promise<CrossLinks>,
    valid: () => boolean = () => true,
    propagate = false
  ) {
    const job = this.queue.then(async () => {
      if (this.stopped) throw Error('Plugin unloaded');
      try {
        await this.store.read();
      } catch (e) {
        await this.boards.sync(empty());
        throw e;
      }
      const links = this.store.links;
      if (change) {
        const next = await change(links);
        if (next !== links) await this.store.write(next, () => !this.stopped && valid());
      }
      await this.boards.sync(this.store.links);
      this.warned = false;
    });
    this.queue = job.catch(() => {
      if (!this.stopped && (change || (!this.warned && linkedPaths(this.store.links).size))) {
        new Notice(
          t('Cannot update card links. Check the selected cards and the shared note.') +
            ' ' +
            CARD_LINKS_PATH
        );
        this.warned = true;
      }
    });
    if (change) this.plugin.trackSessionWrite?.(this.queue);
    return propagate ? job : this.queue;
  }

  connect(first: StateManager, one: Item, second: StateManager, two: Item, kind?: RelationKind) {
    let check = () => false;
    return this.run(
      async (links) => {
        if (first === second) return links;
        const a = endpoint(first, one);
        const b = endpoint(second, two);
        const allowed = () =>
          kind
            ? [first, second].every(
                (m) =>
                  m.state.data.relationsRaw === undefined &&
                  m.getSetting('show-card-relations') !== false
              )
            : [first, second].every(
                (m) =>
                  m.state.data.epicsRaw === undefined && m.getSetting('show-card-epics') !== false
              ) &&
              !!epicOfCard(first.state, one) &&
              !epicOfCard(second.state, two) &&
              !epicOfMember(second.state, two) &&
              !links.memberships.some((m) => sameRef(m.member, b.ref));
        if (!allowed()) throw Error('Card metadata changed');
        const next = kind
          ? addCrossRelation(links, {
              type: kind.type,
              from: kind.outgoing ? a.ref : b.ref,
              to: kind.outgoing ? b.ref : a.ref,
            })
          : assignCrossEpic(links, { epic: a.ref, member: b.ref });
        if (next === links) return links;
        await Promise.all([a.checkRevision(), b.checkRevision()]);
        await a.save();
        await b.save();
        check = () => a.valid() && b.valid() && allowed();
        return next;
      },
      () => check()
    );
  }

  disconnect(manager: StateManager, item: Item, edge: CrossRelation) {
    return this.run((links) => {
      const id = currentCard(manager.state, item)?.data.blockId;
      if (
        !id ||
        !links.relations.includes(edge) ||
        ![edge.from, edge.to].some((ref) => sameRef(ref, { board: manager.file.path, id }))
      )
        return links;
      return removeCrossRelation(links, edge);
    });
  }

  leave(edge: CrossMembership) {
    return this.run((links) =>
      links.memberships.includes(edge) ? removeCrossEpic(links, edge) : links
    );
  }

  /** Only confirmed plugin edits can prune links. Hand edits can be temporary. */
  prune(manager: StateManager, before: Board, after: Board) {
    const view = crossView(before);
    if (!view?.reserved.size) return;
    const board = manager.file.path;
    const kept = usedBlockIds(after);
    const gone = [...view.reserved].filter(
      (id) =>
        !kept.has(id) && placements(before).filter((p) => p.item.data.blockId === id).length === 1
    );
    const demoted = [...view.owners].filter(
      (id) =>
        Object.prototype.hasOwnProperty.call(before.data.epics ?? {}, id) &&
        !Object.prototype.hasOwnProperty.call(after.data.epics ?? {}, id)
    );
    if (!gone.length && !demoted.length) return;
    void this.run(async (links) => {
      if (!(await manager.confirmSaved()) || manager.file.path !== board)
        throw Error('Deletion not confirmed');
      let next = links;
      const live = usedBlockIds(manager.state);
      for (const id of gone) if (!live.has(id)) next = removeCrossCard(next, { board, id });
      for (const { epic, member } of next.memberships) {
        if (
          epic.board === board &&
          demoted.includes(epic.id) &&
          !Object.prototype.hasOwnProperty.call(manager.state.data.epics ?? {}, epic.id)
        )
          next = removeCrossEpic(next, { epic, member });
      }
      return next;
    });
  }

  /** Idempotent for journal replay, including a new block ID assigned by the destination. */
  async transfer(source: string, destination: string, ids: Map<string, string>) {
    await this.queue;
    // A different document at our optional path must not block an unrelated move.
    if (!linkedPaths(this.store.links).has(source)) return;
    return this.run(
      (links) => {
        let next = links;
        for (const [id, newId] of ids) {
          const from: CardRef = { board: source, id };
          if (!endpoints(next).some((ref) => sameRef(from, ref))) continue;
          const moved = moveCrossCard(next, from, { board: destination, id: newId });
          if (moved === next) throw Error('Cannot retarget card links');
          next = moved;
        }
        return next;
      },
      undefined,
      true
    );
  }
}
