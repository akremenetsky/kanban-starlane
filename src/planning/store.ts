import { App, FuzzySuggestModal, Notice, TFile, normalizePath } from 'obsidian';
import { toggleCardDone } from 'src/components/Item/cardActions';
import { PLANNING_VIEW, WEEK_VIEW } from 'src/constants';
import { getTaskStatusDone } from 'src/integrations/tasks';
import { t } from 'src/lang/helpers';
import { hasFrontmatterKey } from 'src/parsers/boardDetection';
import type KanbanPlugin from 'src/plugin/KanbanPlugin';
import { moment } from 'src/shared/moment';
import { StateManager } from 'src/state/StateManager';
import { getBoardModifiers } from 'src/state/boardModifiers';
import { boardEpics, epicOfMember } from 'src/state/cardEpics';
import { placements, withBlockIds } from 'src/state/cardHistory';
import type { TransferContext } from 'src/state/transferRecovery';

import {
  type Activity,
  type CardRef,
  type PlannedCard,
  type PlanningData,
  type TimingHistory,
  type WeeklyOutcome,
  emptyPlanning,
  followRename,
  followTransfers,
  inactiveSince,
  liveCard,
  period,
  readPlanning,
  unfinishedCards,
  writePlanning,
} from '../../packages/core/src/planning';
import { type PlanCardAccess } from './cardAccess';
import { type LocationUpdate, RecoveryJournal } from './recovery';

class Select<T> extends FuzzySuggestModal<T> {
  constructor(
    app: App,
    private items: T[],
    private label: (item: T) => string,
    private pick: (item: T) => void
  ) {
    super(app);
  }
  getItems() {
    return this.items;
  }
  getItemText(item: T) {
    return this.label(item);
  }
  onChooseItem(item: T) {
    this.pick(item);
  }
}

export function same(a: CardRef, b: CardRef) {
  return a.board === b.board && a.blockId === b.blockId;
}

function applyLocation(data: PlanningData, change: LocationUpdate) {
  return 'moves' in change
    ? followTransfers(data, change.moves, change.week, change.day)
    : followRename(data, change.oldPath, change.path);
}

export class PlanningStore implements PlanCardAccess {
  data = emptyPlanning();
  folder = '';
  private source = '';
  private observers = new Set<() => void>();
  private boards = new Map<string, StateManager>();
  private awaitingIndex = new Set<string>();
  private pending = new Map<string, Promise<void>>();
  private stopped = false;
  private writing?: Promise<void>;
  private journal = new RecoveryJournal(this.plugin.app);
  private failedMoves = new Map<string, LocationUpdate[]>();
  retrying = false;
  private locationUpdate = Promise.resolve();

  // A second move must see the result of the first, including a failed write.
  private queueUpdate(operation: (folder: string) => Promise<void>) {
    const folder = this.folder;
    const result = this.locationUpdate.then(() => operation(folder));
    this.locationUpdate = result.catch(() => {});
    return result;
  }

  private checkpoint(folder: string, updates: LocationUpdate[]) {
    try {
      this.journal.save(folder, updates);
    } catch {
      new Notice(
        t('Recovery storage is unavailable. Check planning links before closing Obsidian.')
      );
    }
  }

  get pendingMoves() {
    return this.failedMoves.get(this.folder) ?? [];
  }

  private applyPending(data: PlanningData) {
    return this.pendingMoves.reduce(applyLocation, data);
  }

  /** Retry only the planning write, against the latest note for this folder. */
  retryMoves() {
    return this.queueUpdate((folder) => this.retryFolder(folder));
  }

  private async retryFolder(folder: string) {
    if (this.folder !== folder || this.stopped || !this.pendingMoves.length) return;
    this.retrying = true;
    this.notify();
    try {
      while (this.writing !== undefined) await this.writing;
      if (this.stopped || this.folder !== folder) return;
      const { vault } = this.plugin.app;
      const file = vault.getFileByPath(this.path);
      if (!file) throw Error('Missing planning note');
      const source = await vault.read(file);
      if (this.stopped || this.folder !== folder || this.writing !== undefined) return;
      const latest = readPlanning(source, true);
      const next = this.applyPending(latest);
      if (next !== latest) {
        for (const update of this.pendingMoves) {
          if (
            update.owner &&
            (!update.file || vault.getFileByPath(update.file.path) !== update.file)
          ) {
            new Notice(t('Cannot verify the board. Check the files before retrying.'));
            return;
          }
          if ('moves' in update) continue;
          const reused = [update.oldPath, update.path].some((name) => {
            const occupant = vault.getFileByPath(name);
            return occupant && occupant !== update.file;
          });
          if (reused || !update.file) {
            new Notice(t('Cannot verify the board. Check the files before retrying.'));
            return;
          }
        }
        if (!(await this.save(next, source))) return;
      } else {
        this.source = source;
        this.data = latest;
      }
      this.checkpoint(folder, []);
      this.failedMoves.set(folder, []);
      await this.hydrate();
    } catch {
      new Notice(t('Cannot read the planning note. Check its format.'));
    } finally {
      this.retrying = false;
      this.notify();
    }
  }
  constructor(readonly plugin: KanbanPlugin) {}
  get configured() {
    return Boolean(this.folder);
  }
  get enabled() {
    return this.configured && this.plugin.settings['planning-enabled'] !== false;
  }
  async open(pinned: boolean) {
    const workspace = this.plugin.app.workspace;
    const type = pinned ? WEEK_VIEW : PLANNING_VIEW;
    const leaf =
      workspace.getLeavesOfType(type)[0] ??
      (pinned ? workspace.getRightLeaf(false) : workspace.getLeaf('tab'));
    if (!leaf) return;
    await leaf.setViewState({ type, active: true });
    await workspace.revealLeaf(leaf);
  }
  transfer(
    source: string,
    destination: string,
    ids: Map<string, string>,
    period?: TransferContext
  ) {
    return this.queueUpdate((folder) =>
      this.transferInFolder(folder, source, destination, ids, period)
    );
  }

  private async transferInFolder(
    folder: string,
    source: string,
    destination: string,
    ids: Map<string, string>,
    period?: TransferContext
  ) {
    while (this.writing !== undefined) await this.writing;
    if (period && (this.stopped || period.folder !== this.folder || folder !== this.folder))
      throw Error('Planning folder changed');
    if (!this.configured || this.stopped || folder !== this.folder) return;
    const moves = Array.from(ids, ([from, to]) => ({
      from: { board: source, blockId: from },
      to: { board: destination, blockId: to },
    }));
    await this.persistLocation(folder, {
      moves,
      week: period?.week ?? this.start,
      day: period?.day ?? this.today,
      file: this.plugin.app.vault.getFileByPath(destination) ?? undefined,
    });
  }

  private async persistLocation(folder: string, update: LocationUpdate) {
    const base = this.applyPending(this.data);
    const next = applyLocation(base, update);
    if (next === base) return;
    const batches = [...this.pendingMoves, update];
    this.checkpoint(folder, batches);
    if (!this.pendingMoves.length && (await this.save(next))) {
      this.checkpoint(folder, []);
      await this.hydrate();
      return;
    }
    this.failedMoves.set(folder, batches);
    this.notify();
    new Notice(t('Open Planning to review and retry the links.'));
  }
  boardRemoved(path: string) {
    const manager = this.boards.get(path);
    if (!manager) return;
    this.boards.delete(path);
    manager.stateReceivers.remove(this.boardChanged);
    manager.release();
    if (this.referencedBoards().has(path)) this.awaitingIndex.add(path);
    this.notify();
  }

  rename(oldPath: string, path: string) {
    return this.queueUpdate((folder) => this.renameInFolder(folder, oldPath, path));
  }

  private async renameInFolder(folder: string, oldPath: string, path: string) {
    // A preceding rename may still be moving the manager to oldPath.
    if (!this.configured || this.stopped || folder !== this.folder) return;
    while (this.writing !== undefined) await this.writing;
    const manager = this.boards.get(oldPath);
    if (this.stopped || folder !== this.folder) return;
    // Renaming an already indexed board back to a missing path may emit no metadata change.
    if (!manager) return this.indexed(path).catch(() => this.notify());
    this.boards.set(path, manager);
    this.boards.delete(oldPath);
    this.notify();
    await this.persistLocation(folder, { oldPath, path, file: manager.file });
  }
  get today() {
    return moment().format('YYYY-MM-DD');
  }
  get start() {
    return period('week', this.today, {
      weekStart: this.plugin.settings['planning-week-start'] ?? 1,
    }).start;
  }
  get week() {
    return (
      this.data.weeks.find((w) => w.start === this.start) ?? { start: this.start, outcomes: [] }
    );
  }
  get path() {
    return this.folder + '/Planning.md';
  }
  subscribe(cb: () => void) {
    this.observers.add(cb);
    return () => {
      this.observers.delete(cb);
    };
  }
  notify = () => {
    this.observers.forEach((cb) => cb());
  };
  private dirtyDay = false;
  private boardChanged = () => {
    this.notify();
    this.dirtyDay = true;
    void this.syncDay();
  };
  private async syncDay() {
    if (this.writing !== undefined || this.stopped || !this.configured || !this.dirtyDay) return;
    this.dirtyDay = false;
    const day = this.data.days.find((d) => d.day === this.today);
    if (!day) return;
    const changes = [...day.changes];
    for (const { card } of [
      ...day.cards,
      ...day.changes.flatMap((ch) => (ch.type === 'add' ? [ch.item] : [])),
    ]) {
      const current = this.describe(liveCard(day, card));
      if (!current) continue;
      let done = false;
      for (const ch of changes)
        if (ch.type !== 'add' && same(card, ch.card)) {
          if (ch.type === 'complete') done = true;
          if (ch.type === 'reopen') done = false;
        }
      if (current.done !== done) changes.push({ type: current.done ? 'complete' : 'reopen', card });
    }
    if (changes.length !== day.changes.length)
      await this.save({
        ...this.data,
        days: this.data.days.map((d) => (d === day ? { ...d, changes } : d)),
      });
  }

  unload() {
    this.stopped = true;
    for (const manager of this.boards.values()) {
      manager.stateReceivers.remove(this.boardChanged);
      manager.release();
    }
    this.boards.clear();
    this.awaitingIndex.clear();
    this.observers.clear();
  }

  async setup(name: string, create: boolean) {
    const { vault } = this.plugin.app;
    const folder = normalizePath(name.trim());
    if (!folder || folder.split('/').some((s) => !s || s.startsWith('.')) || /[\\:]/.test(name))
      throw Error('Invalid folder');
    const path = folder + '/Planning.md';
    let file = vault.getFileByPath(path);
    if (create && !file) {
      if (!vault.getFolderByPath(folder)) await vault.createFolder(folder);
      file = await vault.create(path, writePlanning('', emptyPlanning()));
    }
    if (!file) return;
    const source = await vault.read(file);
    const data = readPlanning(source, true);
    if (create)
      await this.plugin.updateSettings({
        ...this.plugin.settings,
        'planning-folder': folder,
      });
    if (!this.failedMoves.has(folder)) {
      try {
        this.failedMoves.set(folder, this.journal.load(folder));
      } catch {
        this.failedMoves.set(folder, []);
        new Notice(
          t('Recovery storage is unavailable. Check planning links before closing Obsidian.')
        );
      }
    }
    this.folder = folder;
    this.data = data;
    this.source = source;
    this.notify();
    await this.hydrate();
  }

  get precedingWeek() {
    return this.data.weeks
      .filter((w) => w.start < this.start)
      .sort((a, b) => b.start.localeCompare(a.start))[0];
  }
  get previousOpen() {
    const last = this.data.days
      .filter((d) => d.day < this.today)
      .sort((a, b) => b.day.localeCompare(a.day))[0];
    return last ? unfinishedCards(last).map((i) => ({ ...i, card: liveCard(last, i.card) })) : [];
  }
  private referencedBoards() {
    return new Set([
      ...this.data.links.map((l) => l.card.board),
      ...this.previousOpen.map((i) => i.card.board),
      ...(this.precedingWeek?.outcomes.flatMap((o) => o.cards.map((c) => c.board)) ?? []),
      ...this.week.outcomes.flatMap((o) => o.cards.map((c) => c.board)),
      ...this.data.days
        .filter((d) => d.day === this.today)
        .flatMap((d) => [
          ...d.cards.map((i) => liveCard(d, i.card).board),
          ...d.changes.flatMap((ch) =>
            ch.type === 'add' ? [liveCard(d, ch.item.card).board] : []
          ),
        ]),
    ]);
  }

  // A synced note can arrive before its boards or before their frontmatter is indexed.
  async indexed(path: string) {
    if (!this.awaitingIndex.has(path) || this.pending.has(path) || this.stopped) return;
    if (!this.referencedBoards().has(path)) {
      this.awaitingIndex.delete(path);
      return;
    }
    await this.load(path);
    if (this.boards.has(path)) this.boardChanged();
  }

  private async hydrate() {
    const paths = this.referencedBoards();
    this.awaitingIndex = new Set([...paths].filter((path) => !this.boards.has(path)));
    for (const path of paths) await this.load(path);
    this.dirtyDay = true;
    await this.syncDay();
    // A metadata event may already have started the same reconciliation.
    while (this.writing !== undefined) await this.writing;
    this.notify();
  }

  async load(path: string) {
    if (this.stopped || this.boards.has(path)) return;
    const file = this.plugin.app.vault.getFileByPath(path);
    if (!file || !hasFrontmatterKey(this.plugin.app, file)) return;
    if (!this.pending.has(path))
      this.pending.set(
        path,
        this.plugin
          .retainBoard(file)
          .then((manager) => {
            if (
              this.stopped ||
              manager.hasError() ||
              this.plugin.app.vault.getFileByPath(path) !== file
            ) {
              manager.release();
              return;
            }
            this.awaitingIndex.delete(path);
            this.boards.set(path, manager);
            manager.stateReceivers.push(this.boardChanged);
          })
          .finally(() => this.pending.delete(path))
      );
    await this.pending.get(path);
  }

  async refresh() {
    if (!this.folder || this.writing !== undefined) return;
    try {
      await this.setup(this.folder, false);
    } catch {
      new Notice(t('Cannot read the planning note. Check its format.'));
    }
  }

  async save(next: PlanningData, expected = this.source) {
    if (!this.configured || this.writing !== undefined) {
      new Notice(t('Planning is unavailable. Retry after refreshing.'));
      return false;
    }
    let finish: () => void;
    this.writing = new Promise<void>((resolve) => {
      finish = resolve;
    });
    try {
      const vault = this.plugin.app.vault,
        file = vault.getFileByPath(this.path);
      if (!file) throw Error('Missing planning note');
      const updated = writePlanning(expected, next);
      await vault.process(file, (current) => {
        if (current !== expected) throw Error('Stale planning note');
        return updated;
      });
      if (this.stopped || file.path !== this.path) return false;
      this.source = updated;
      this.data = next;
      this.notify();
      return true;
    } catch {
      new Notice(t('Could not save. Check the values and reload if the note changed.'));
      return false;
    } finally {
      this.writing = undefined;
      finish();
      void this.syncDay();
    }
  }

  private readonly byBoard = new WeakMap<
    StateManager['state'],
    Map<string, ReturnType<typeof placements>[number] | null>
  >();
  private locate(card: CardRef) {
    const manager = this.boards.get(card.board);
    if (
      !manager ||
      manager.file.path !== card.board ||
      manager.hasError() ||
      this.plugin.app.vault.getFileByPath(card.board) !== manager.file
    )
      return;
    let index = this.byBoard.get(manager.state);
    if (!index) {
      index = new Map();
      for (const placement of placements(manager.state)) {
        const id = placement.item.data.blockId;
        if (id) index.set(id, index.has(id) ? null : placement);
      }
      this.byBoard.set(manager.state, index);
    }
    const location = index.get(card.blockId);
    if (location) return { manager, ...location };
  }

  get(board: string, blockId: string) {
    const card = { board, blockId };
    const found = this.locate(card);
    const epic = found && epicOfMember(found.manager.state, found.item);
    const direct = this.data.links.find((l) => same(l.card, card));
    const link =
      direct ??
      (epic && this.data.links.find((l) => l.card.board === board && l.card.blockId === epic.id));
    return {
      focus: this.week.outcomes.some((o) => o.cards.some((c) => same(c, card))),
      goal: this.data.goals.find((g) => g.id === link?.goalId)?.outcome,
      goalId: link?.goalId,
      inherited: !!link && !direct,
    };
  }

  describe(card: CardRef) {
    const found = this.locate(card);
    if (!found) return;
    const { manager, item, laneIndex } = found;
    const size = item.data.metadata.size,
      weights = manager.getSetting('size-weights');
    const info = this.get(card.board, card.blockId);
    const entry: PlannedCard = {
      card,
      title: item.data.titleRaw.trim() || card.blockId,
      lane: found.laneTitle,
      tags: item.data.metadata.tags?.slice(),
      focus: info.focus,
      goalId: info.goalId,
    };
    if (size && weights?.[size] !== undefined)
      entry.estimate = { amount: weights[size], unit: 'points', scale: JSON.stringify(weights) };
    return {
      entry,
      done: (manager.state.data.doneMarks ?? [getTaskStatusDone(this.plugin.app)]).includes(
        item.data.checkChar
      ),
      archived: laneIndex < 0,
    };
  }

  complete(card: CardRef) {
    const found = this.locate(card);
    if (!found || found.laneIndex < 0) return;
    const { manager, laneIndex, item } = found;
    const index = manager.state.children[laneIndex].children.indexOf(item);
    if (index >= 0)
      toggleCardDone(manager, getBoardModifiers(manager.getAView(), manager), item, [
        laneIndex,
        index,
      ]);
  }

  timerEvents(card: CardRef) {
    const manager = this.locate(card)?.manager;
    if (!manager || manager.getSetting('card-history') === false) return;
    const events = manager.state.data.history?.[card.blockId];
    return Array.isArray(events) ? events : undefined;
  }

  timing(card: CardRef): TimingHistory | undefined {
    const found = this.locate(card);
    if (!found) return;
    const { manager, item, laneIndex } = found;
    const events = manager.state.data.history?.[card.blockId];
    if (!Array.isArray(events) || !events.length || manager.getSetting('card-history') === false)
      return;
    const doneMarks = manager.state.data.doneMarks ?? [getTaskStatusDone(this.plugin.app)];
    const rows = [];
    let previous = -Infinity;
    for (const event of events) {
      const at = moment(event.at);
      if (!at.isValid() || at.valueOf() < previous) return;
      previous = at.valueOf();
      rows.push({ type: event.type, mark: event.mark, day: at.format('YYYY-MM-DD') });
    }
    return {
      events: rows,
      doneMarks,
      done: doneMarks.includes(item.data.checkChar),
      archived: laneIndex < 0,
    };
  }

  inactiveEpics() {
    const rows: { board: string; title: string; last: string }[] = [];
    const today = this.today;
    for (const board of this.referencedBoards()) {
      const manager = this.boards.get(board);
      if (!manager || manager.getSetting('card-history') === false) continue;
      for (const epic of boardEpics(manager.state)) {
        const ids = manager.state.data.epics[epic.id].cards;
        if (epic.archived || ids.length !== epic.members.length) continue;
        const last = inactiveSince(
          today,
          this.timing({ board, blockId: epic.id }),
          ids.map((blockId) => this.timing({ board, blockId }))
        );
        if (last) rows.push({ board, title: epic.item.data.titleRaw, last });
      }
    }
    return rows.sort((a, b) => a.last.localeCompare(b.last));
  }

  activities(): Activity[] {
    const list: Activity[] = [];
    for (const [board, manager] of this.boards) {
      if (manager.getSetting('card-history') === false) continue;
      for (const [blockId, events] of Object.entries(manager.state.data.history ?? {})) {
        const card = { board, blockId };
        // A manual edit can leave history behind after the card ID disappears.
        const found = this.locate(card);
        if (!found) continue;
        const goalId = this.get(board, blockId).goalId;
        if (!goalId) continue;
        const doneMarks = manager.state.data.doneMarks ?? [getTaskStatusDone(this.plugin.app)];
        const eligible =
          doneMarks.includes(found.item.data.checkChar) &&
          this.data.links.some((l) => same(l.card, card) && l.qualifies);
        for (const event of events) {
          const when = moment(event.at);
          if (when.isValid())
            list.push({
              goalId,
              card,
              day: when.format('YYYY-MM-DD'),
              qualifies: Boolean(
                eligible && event.type === 'checked' && doneMarks.includes(event.mark)
              ),
            });
        }
      }
    }
    return list;
  }

  async setWeek(outcomes: readonly WeeklyOutcome[]) {
    await this.save({
      ...this.data,
      weeks: [
        ...this.data.weeks.filter((w) => w.start !== this.start),
        { start: this.start, outcomes },
      ],
    });
  }

  async toggle(board: string, blockId: string) {
    const card = { board, blockId };
    await this.load(board);
    const { focus, goalId, goal } = this.get(board, blockId);
    if (!this.locate(card)) return;
    const outcomes = this.week.outcomes.map((o) => ({
      ...o,
      cards: o.cards.filter((c) => !same(c, card)),
    }));
    if (!focus) {
      const group = outcomes.find((o) => o.goalId === goalId);
      if (group) group.cards.push(card);
      else outcomes.push({ result: goal ?? t('Weekly focus'), cards: [card], goalId });
    }
    await this.setWeek(outcomes);
  }

  async assign(board: string, blockId: string) {
    const card = { board, blockId };
    await this.load(board);
    if (!this.locate(card)) return;
    if (!this.data.goals.length) {
      new Notice(t('Create a goal in Planning first.'));
      return;
    }
    const choices = this.data.goals.flatMap((g) => [
      { goalId: g.id, title: g.outcome, qualifies: false },
      { goalId: g.id, title: g.outcome + ' · ' + t('Count as an event'), qualifies: true },
    ]);
    choices.push({ goalId: '', title: t('Remove direct link'), qualifies: false });
    new Select(
      this.plugin.app,
      choices,
      (c) => c.title,
      ({ goalId, qualifies }) => {
        const links = this.data.links.filter((l) => !same(l.card, card));
        if (goalId) links.push({ card, goalId, qualifies });
        void this.save({ ...this.data, links });
      }
    ).open();
  }

  pick(onPick: (card: CardRef) => void) {
    const app = this.plugin.app;
    const boards = app.vault.getMarkdownFiles().filter((file) => hasFrontmatterKey(app, file));
    new Select<TFile>(
      app,
      boards,
      (b) => b.path,
      (file) => {
        void this.load(file.path)
          .then(() => {
            const manager = this.boards.get(file.path);
            if (!manager) return;
            const items = placements(manager.state).filter((p) => p.laneIndex >= 0);
            new Select(
              app,
              items,
              (p) => p.laneTitle + ' · ' + p.item.data.titleRaw,
              (p) => {
                const { board, ids } = withBlockIds(manager.state, [p.item]);
                if (!ids[0]) return;
                if (manager.state !== board) manager.setState(board);
                onPick({ board: file.path, blockId: ids[0] });
              }
            ).open();
          })
          .catch(() => new Notice(t('Planning is unavailable. Retry after refreshing.')));
      }
    ).open();
  }
}
