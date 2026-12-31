import { FRONTMATTER_KEY } from 'src/constants';
import { CardSize, DataKey, DateColor, LinkedLanes, TagColor, TagSort } from 'src/model/types';

export type KanbanFormat = 'basic' | 'board' | 'table' | 'list';

/** How card dates are written: `@{…}`/`@@{…}` triggers, or tags like `#26-10-14-13-25-20`. */
export type DateSyntax = 'trigger' | 'tag';

/** Buttons of the card's quick action panel, shown in this order. */
export const QUICK_ACTIONS = [
  'done',
  'date',
  'size',
  'relate',
  'epic',
  'timer',
  'focus',
  'next-lane',
  'move-to-lane',
  'note',
  'archive',
  'duplicate',
] as const;
export type QuickAction = (typeof QUICK_ACTIONS)[number];

/** Where a card's date is shown: in its text, in the card footer, or both. */
export type DatePosition = 'body' | 'both' | 'footer';

export interface KanbanSettings {
  /** Planning preferences belong to the vault. Ignore board frontmatter for these. */
  'planning-intro-seen'?: boolean;
  'planning-enabled'?: boolean;
  'planning-folder'?: string;
  'planning-week-start'?: number;
  'planning-period'?: 'week' | 'month' | 'quarter' | 'half-year' | 'year' | 'custom' | 'open';
  [FRONTMATTER_KEY]?: KanbanFormat;
  'append-archive-date'?: boolean;
  'archive-date-format'?: string;
  'archive-date-separator'?: string;
  'archive-with-date'?: boolean;
  'board-color'?: string;
  'separate-archive'?: boolean;
  'completion-destination'?: string;
  'card-history'?: boolean;
  'date-colors'?: DateColor[];
  'date-display-format'?: string;
  'date-format'?: string;
  'date-position'?: DatePosition;
  'date-picker-week-start'?: number;
  'date-syntax'?: DateSyntax;
  /** Tag syntax only: show the card's date tag as written instead of formatted. */
  'date-tags-as-written'?: boolean;
  'date-time-display-format'?: string;
  'date-trigger'?: string;
  /** Global only: the last version of the ready-made tags (`applyDefaultTags`) added. */
  'defaults-version'?: number;
  'full-list-lane-width'?: boolean;
  'hide-card-count'?: boolean;
  'inline-metadata-position'?: 'body' | 'footer' | 'metadata-table';
  'lane-width'?: number;
  'link-date-to-daily-note'?: boolean;
  'linked-lanes'?: LinkedLanes;
  'list-collapse'?: boolean[];
  'max-archive-size'?: number;
  'metadata-keys'?: DataKey[];
  /** Legacy toggle, read as `date-position` (true → footer, false → body); never written. */
  'move-dates'?: boolean;
  'move-tags'?: boolean;
  'move-task-metadata'?: boolean;
  'quick-actions'?: QuickAction[];
  'new-card-insertion-method'?: 'prepend' | 'prepend-compact' | 'append';
  'new-line-trigger'?: 'enter' | 'shift-enter';
  'new-note-folder'?: string;
  'new-note-template'?: string;
  'show-add-list'?: boolean;
  'show-archive-all'?: boolean;
  'show-board-settings'?: boolean;
  'show-checkboxes'?: boolean;
  /** Show card relations (blocked state, relations chip) and the actions that add them. */
  'show-card-relations'?: boolean;
  /** Show epics (epic chips, epic progress) and the actions that edit them. */
  'show-card-epics'?: boolean;
  /** Read `#<size-tag>/XS` … `/XL` tags as card sizes. */
  'show-card-size'?: boolean;
  /** The word of size tags: `size` → `#size/M`. */
  'size-tag'?: string;
  'size-weights'?: Partial<Record<CardSize, number>>;
  'show-filter'?: boolean;
  'show-planning'?: boolean;
  'show-relative-date'?: boolean;
  'show-search'?: boolean;
  'show-set-view'?: boolean;
  'show-view-as-markdown'?: boolean;
  'table-sizing'?: Record<string, number>;
  'tag-action'?: 'kanban' | 'obsidian';
  'tag-colors'?: TagColor[];
  'tag-sort'?: TagSort[];
  'time-format'?: string;
  'time-trigger'?: string;
}

export interface KanbanViewSettings {
  [FRONTMATTER_KEY]?: KanbanFormat;
  'list-collapse'?: boolean[];
}

export const settingKeyLookup: Set<keyof KanbanSettings> = new Set([
  FRONTMATTER_KEY,
  'append-archive-date',
  'archive-date-format',
  'archive-date-separator',
  'archive-with-date',
  'card-history',
  'separate-archive',
  'completion-destination',
  'date-colors',
  'date-display-format',
  'date-format',
  'date-position',
  'date-picker-week-start',
  'date-syntax',
  'date-tags-as-written',
  'date-time-display-format',
  'date-trigger',
  'full-list-lane-width',
  'hide-card-count',
  'inline-metadata-position',
  'lane-width',
  'link-date-to-daily-note',
  'list-collapse',
  'max-archive-size',
  'metadata-keys',
  'move-dates',
  'move-tags',
  'move-task-metadata',
  'new-card-insertion-method',
  'quick-actions',
  'new-line-trigger',
  'new-note-folder',
  'new-note-template',
  'show-add-list',
  'show-archive-all',
  'show-board-settings',
  'show-checkboxes',
  'show-card-relations',
  'show-card-epics',
  'show-card-size',
  'size-tag',
  'size-weights',
  'show-filter',
  'show-planning',
  'show-relative-date',
  'show-search',
  'show-set-view',
  'show-view-as-markdown',
  'table-sizing',
  'tag-action',
  'tag-colors',
  'tag-sort',
  'time-format',
  'time-trigger',
]);

export type SettingRetriever = <K extends keyof KanbanSettings>(
  key: K,
  supplied?: KanbanSettings
) => KanbanSettings[K];

export interface SettingRetrievers {
  getGlobalSettings: () => KanbanSettings;
  getGlobalSetting: SettingRetriever;
  getSetting: SettingRetriever;
}

export function shouldRefreshBoard(oldSettings: KanbanSettings, newSettings: KanbanSettings) {
  if (!oldSettings && newSettings) {
    return true;
  }

  const toCompare: Array<keyof KanbanSettings> = [
    'metadata-keys',
    'date-syntax',
    'date-tags-as-written',
    'date-trigger',
    'time-trigger',
    'link-date-to-daily-note',
    'date-format',
    'time-format',
    'date-position',
    'move-dates',
    'move-tags',
    'inline-metadata-position',
    'move-task-metadata',
    'hide-card-count',
    'tag-colors',
    'date-colors',
    'show-card-size',
    'size-tag',
  ];

  return !toCompare.every((k) => {
    return oldSettings[k] === newSettings[k];
  });
}
