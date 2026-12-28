/**
 * Integration with the Obsidian Tasks plugin (obsidian-tasks-plugin).
 * All access to Tasks internals goes through this module.
 */
import { around } from 'monkey-around';
import { App, Plugin, TFile } from 'obsidian';
import { Item } from 'src/model/types';

interface TasksPlugin extends Plugin {
  apiV1?: {
    executeToggleTaskDoneCommand?(line: string, path: string): string;
  };
}

interface TaskStatus {
  symbol: string;
  nextStatusSymbol: string;
  type: string;
}

interface TasksSettings {
  taskFormat?: unknown;
  recurrenceOnNextLine?: boolean;
  statusSettings?: { coreStatuses?: TaskStatus[]; customStatuses?: TaskStatus[] };
}

export function getTasksPlugin(app: App): TasksPlugin | null {
  if (!app.plugins.enabledPlugins.has('obsidian-tasks-plugin')) {
    return null;
  }

  return app.plugins.plugins['obsidian-tasks-plugin'] ?? null;
}

// Tasks replaces its settings object on save. The editor suggestion can still
// point to the startup version, so retain only the committed status definitions.
const savedStatuses = new WeakMap<TasksPlugin, TasksSettings['statusSettings']>();

function statusesFrom(data: unknown) {
  if (!data || typeof data !== 'object' || !('statusSettings' in data)) return;
  const statuses = data.statusSettings as TasksSettings['statusSettings'];
  if (!statuses || !Array.isArray(statuses.coreStatuses) || !Array.isArray(statuses.customStatuses))
    return;
  const copy = (list: TaskStatus[]) =>
    list.map(({ symbol, type, nextStatusSymbol }) => ({ symbol, type, nextStatusSymbol }));
  if (
    ![...statuses.coreStatuses, ...statuses.customStatuses].every(
      (s) => s && typeof s.symbol === 'string' && typeof s.type === 'string'
    )
  )
    return;
  return {
    coreStatuses: copy(statuses.coreStatuses),
    customStatuses: copy(statuses.customStatuses),
  };
}

export function watchTaskStatuses(app: App, refresh: () => void) {
  let current: TasksPlugin | null = null;
  let detach: (() => void) | undefined;
  let generation = 0;
  let stopped = false;
  let marks: string | undefined;
  function publish() {
    const next = JSON.stringify(taskDoneMarks(app));
    if (next === marks) return;
    marks = next;
    refresh();
  }
  function disconnect() {
    generation++;
    detach?.();
    detach = undefined;
    if (current) savedStatuses.delete(current);
    current = null;
  }
  function check() {
    if (stopped) return;
    const tasks = getTasksPlugin(app);
    if (tasks === current) return;
    disconnect();
    current = tasks;
    if (tasks) {
      const accept = (data: unknown, revision: number) => {
        if (revision !== generation || tasks !== getTasksPlugin(app)) return;
        const statuses = statusesFrom(data);
        if (!statuses) return;
        savedStatuses.set(tasks, statuses);
        publish();
      };
      const revision = generation;
      detach = around(tasks, {
        saveData(next) {
          return async function (this: TasksPlugin, data: unknown) {
            await next.call(this, data);
            if (current !== tasks) return;
            try {
              accept(data, ++generation);
            } catch (error) {
              // A Starlane observer must never turn a successful Tasks save into a rejection.
              console.error(error);
            }
          };
        },
      });
      void tasks
        .loadData()
        .then((data: unknown) => accept(data, revision))
        .catch(() => {
          /* Keep the editor suggestion fallback. */
        });
    }
    publish();
  }
  return {
    check,
    stop: () => {
      stopped = true;
      disconnect();
    },
  };
}

function getTasksPluginSettings(app: App): TasksSettings | undefined {
  const suggest = app.workspace.editorSuggest.suggests.find(
    (s) => (s.settings as TasksSettings | undefined)?.taskFormat
  );
  const saved = savedStatuses.get(getTasksPlugin(app));
  const original: TasksSettings | undefined = suggest?.settings;
  return saved ? { ...original, statusSettings: saved } : original;
}

function findStatus(settings: TasksSettings | undefined, test: (s: TaskStatus) => boolean) {
  const statuses = settings?.statusSettings;
  return statuses?.coreStatuses?.find(test) ?? statuses?.customStatuses?.find(test);
}

export function taskDoneMarks(app: App): readonly string[] | undefined {
  const settings = getTasksPluginSettings(app)?.statusSettings;
  if (!settings) return;
  const marks = [...(settings.coreStatuses ?? []), ...(settings.customStatuses ?? [])]
    .filter((s) => s.type === 'DONE')
    .map((s) => s.symbol);
  return marks.length ? marks : ['x'];
}

export function isTaskDone(app: App, mark: string) {
  return taskDoneMarks(app)?.includes(mark) ?? mark === 'x';
}

export function getTaskStatusDone(app: App): string {
  const settings = getTasksPluginSettings(app);
  if (!settings?.statusSettings) return 'x';
  return findStatus(settings, (s) => s.type === 'DONE')?.symbol ?? 'x';
}

export function getTaskStatusPreDone(app: App): string {
  const settings = getTasksPluginSettings(app);
  if (!settings?.statusSettings) return ' ';

  const done = getTaskStatusDone(app);
  return findStatus(settings, (s) => s.nextStatusSymbol === done)?.symbol ?? ' ';
}

export function toggleTaskString(app: App, item: string, file: TFile): string | null {
  const plugin = getTasksPlugin(app);
  if (!plugin) return null;
  return plugin.apiV1?.executeToggleTaskDoneCommand?.(item, file.path) ?? null;
}

export function toggleTask(app: App, item: Item, file: TFile): [string[], string[], number] | null {
  const plugin = getTasksPlugin(app);
  if (!plugin) {
    return null;
  }

  const prefix = `- [${item.data.checkChar}] `;
  const originalLines = item.data.titleRaw.split(/\n\r?/g);

  const taskSettings = getTasksPluginSettings(app);
  const recurrenceOnNextLine = !!taskSettings?.recurrenceOnNextLine;

  let which = 0;
  const result = plugin.apiV1?.executeToggleTaskDoneCommand?.(prefix + originalLines[0], file.path);
  if (!result) return null;

  const checkChars: string[] = [];
  const resultLines = result.split(/\n/g).map((line, index) => {
    if (recurrenceOnNextLine && index === 0) {
      which = index;
    } else if (!recurrenceOnNextLine && index > 0) {
      which = index;
    }

    const match = line.match(/^- \[([^\]]+)\]/);
    if (match?.[1]) checkChars.push(match[1]);

    return [line.replace(/^- \[[^\]]+\] */, ''), ...originalLines.slice(1)].join('\n');
  });

  return [resultLines, checkChars, which];
}
