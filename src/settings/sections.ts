/**
 * The settings screen, section by section. Shared by the plugin settings tab (global
 * defaults) and the board settings modal (per-board overrides).
 *
 * To add a setting: add its key to settings/types.ts (KanbanSettings + settingKeyLookup),
 * give it a default in state/compileSettings.ts if needed, then add a control here.
 */
import { Setting, ToggleComponent } from 'obsidian';
import { c } from 'src/components/helpers';
import { getParentWindow } from 'src/dnd/util/getWindow';
import { getDefaultDateFormat, getDefaultTimeFormat } from 'src/integrations/dateFormats';
import { t } from 'src/lang/helpers';
import {
  CARD_SIZES,
  DataKey,
  DateColor,
  DateColorSettingTemplate,
  MetadataSettingTemplate,
  TagColor,
  TagColorSettingTemplate,
  TagSort,
  TagSortSettingTemplate,
} from 'src/model/types';
import { generateInstanceId } from 'src/shared/ids';
import { archiveImpact } from 'src/state/archiveImpact';

import { cleanUpDateSettings, renderDateSettings } from './DateColorSettings';
import { cleanupMetadataSettings, renderMetadataSettings } from './MetadataSettings';
import { cleanUpTagSettings, renderTagSettings } from './TagColorSettings';
import { cleanUpTagSortSettings, renderTagSortSettings } from './TagSortSettings';
import {
  SettingsContext,
  colorSetting,
  dropdownSetting,
  heading,
  momentFormatSetting,
  numberSetting,
  overrideTextSetting,
  textSetting,
  toggleSetting,
} from './controls';
import {
  MAX_QUICK_ACTIONS,
  defaultDatePosition,
  defaultDateSyntax,
  defaultDateTrigger,
  defaultMetadataPosition,
  defaultQuickActions,
  defaultSizeTag,
  defaultTimeTrigger,
  sanitizeQuickActions,
  sanitizeSizeWeights,
  storedDatePosition,
} from './defaults';
import { createSearchSelect, getListOptions } from './searchSelect';
import { secretarySettings } from './secretary';
import { KanbanSettings, QUICK_ACTIONS, QuickAction } from './types';

export function renderSettings(ctx: SettingsContext, title: string) {
  const { containerEl, local } = ctx;

  containerEl.createEl('h3', { text: title });
  containerEl.createEl('p', {
    text: local
      ? t('These settings will take precedence over the default Kanban board settings.')
      : t(
          'Set the default Kanban board settings. Settings can be overridden on a board-by-board basis.'
        ),
  });

  if (!local) {
    containerEl.createEl('small', {
      text: ctx.manager.plugin.manifest.version + ' · ' + t('Build') + ' ' + 'SLBUILDID0',
    });
    heading(ctx, t('Planning'));
    secretarySettings(
      containerEl,
      ctx.manager.app,
      () => void ctx.manager.plugin.planning.open(false)
    );
    toggleSetting(ctx, 'planning-enabled', {
      name: t('Show planning on cards'),
      desc: t('Hiding planning controls keeps goals, weekly focus and daily tracking active.'),
      defaultValue: true,
    });
    dropdownSetting(ctx, 'planning-week-start', {
      name: t('First day of planning week'),
      defaultValue: '1',
      parse: Number,
      options: [
        ['1', t('Monday')],
        ['0', t('Sunday')],
        ['6', t('Saturday')],
      ],
    });
    dropdownSetting(ctx, 'planning-period', {
      name: t('Default goal period'),
      defaultValue: 'quarter',
      options: [
        ['week', t('Week')],
        ['month', t('Month')],
        ['quarter', t('Quarter')],
        ['half-year', t('Half-year')],
        ['year', t('Year')],
        ['custom', t('Custom dates')],
        ['open', t('Open ended')],
      ],
    });
  }
  renderGeneral(ctx);
  renderQuickActions(ctx);
  renderCardSize(ctx);
  renderCardRelations(ctx);
  renderCardEpics(ctx);
  renderTags(ctx);
  renderDates(ctx);
  renderArchive(ctx);
  renderInlineMetadata(ctx);
  renderLinkedMetadata(ctx);
  renderHeaderButtons(ctx);
}

function renderGeneral(ctx: SettingsContext) {
  if (ctx.local) {
    const board = ctx.manager.board;
    if (board) {
      const lanes = board.children.map((l) => l.data);
      const targets = lanes.filter(
        (l) => l.shouldMarkItemsComplete && lanes.filter((x) => x.title === l.title).length === 1
      );
      dropdownSetting(ctx, 'completion-destination', {
        name: t('Move completed cards to'),
        options: [
          ['', t('Keep in current list')],
          ...targets.map((l): [string, string] => [l.title, l.title]),
        ],
        defaultValue: '',
      });
      const impact = archiveImpact(board);
      toggleSetting(ctx, 'separate-archive', {
        name: t('Keep archived tasks open'),
        desc: [
          t('Unfinished archived cards will no longer advance epics and may block tasks again.'),
          t('Unchecked in archive') + ' · ' + impact.unfinished,
          t('Epics with lower progress') + ' · ' + impact.epics,
          t('Additional blocked cards') + ' · ' + impact.blocked,
        ].join('  '),
        defaultValue: false,
      });
    }
    colorSetting(ctx, 'board-color', {
      name: t('Board color'),
      desc: t('Cards of this board are marked with this color when other boards show them.'),
    });
  }

  toggleSetting(ctx, 'card-history', {
    name: t('Card history'),
    desc: t(
      'Record when cards are created, edited, moved, checked and archived. The history is kept in the board file; cards get a block id (^id) when their history starts.'
    ),
    defaultValue: true,
  });

  toggleSetting(ctx, 'show-checkboxes', {
    name: t('Display card checkbox'),
    desc: t('When toggled, a checkbox will be displayed with each card'),
  });

  dropdownSetting(ctx, 'new-line-trigger', {
    name: t('New line trigger'),
    desc: t(
      'Select whether Enter or Shift+Enter creates a new line. The opposite of what you choose will create and complete editing of cards and lists.'
    ),
    options: [
      ['shift-enter', t('Shift + Enter')],
      ['enter', t('Enter')],
    ],
    defaultValue: 'shift-enter',
  });

  dropdownSetting(ctx, 'new-card-insertion-method', {
    name: t('Prepend / append new cards'),
    desc: t(
      'This setting controls whether new cards are added to the beginning or end of the list.'
    ),
    options: [
      ['prepend', t('Prepend')],
      ['prepend-compact', t('Prepend (compact)')],
      ['append', t('Append')],
    ],
    defaultValue: 'append',
  });

  toggleSetting(ctx, 'hide-card-count', {
    name: t('Hide card counts in list titles'),
    desc: t('When toggled, card counts are hidden from the list title'),
  });

  numberSetting(ctx, 'lane-width', {
    name: t('List width'),
    desc: t('Enter a number to set the list width in pixels.'),
    defaultValue: 272,
    min: 1,
  });

  toggleSetting(ctx, 'full-list-lane-width', {
    name: t('Expand lists to full width in list view'),
  });

  numberSetting(ctx, 'max-archive-size', {
    name: t('Maximum number of archived cards'),
    desc: t(
      "Archived cards can be viewed in markdown mode. This setting will begin removing old cards once the limit is reached. Setting this value to -1 will allow a board's archive to grow infinitely."
    ),
    defaultValue: -1,
    min: -1,
  });

  const { templateFiles, vaultFolders, templateWarning } = getListOptions(ctx.manager.app);

  new Setting(ctx.containerEl)
    .setName(t('Note template'))
    .setDesc(t('This template will be used when creating new notes from Kanban cards.'))
    .then(
      createSearchSelect({
        choices: templateFiles,
        key: 'new-note-template',
        warningText: templateWarning,
        local: ctx.local,
        placeHolderStr: t('No template'),
        manager: ctx.manager,
      })
    );

  new Setting(ctx.containerEl)
    .setName(t('Note folder'))
    .setDesc(
      t(
        'Notes created from Kanban cards will be placed in this folder. If blank, they will be placed in the default location for this vault.'
      )
    )
    .then(
      createSearchSelect({
        choices: vaultFolders,
        key: 'new-note-folder',
        local: ctx.local,
        placeHolderStr: t('Default folder'),
        manager: ctx.manager,
      })
    );
}

function renderQuickActions(ctx: SettingsContext) {
  const { manager, local, containerEl } = ctx;
  heading(ctx, t('Quick actions'));

  const names: Record<QuickAction, string> = {
    done: t('Mark as done'),
    date: t('Add or change date'),
    size: t('Set size'),
    relate: t('Add relation'),
    epic: t('Epic'),
    timer: t('Timer'),
    focus: t('Toggle weekly focus'),
    'next-lane': t('Move to next list'),
    'move-to-lane': t('Move to list'),
    note: t('Open or create note'),
    archive: t('Archive card'),
    duplicate: t('Duplicate card'),
  };
  const current = () =>
    sanitizeQuickActions(manager.settings['quick-actions']) ??
    (local ? sanitizeQuickActions(manager.plugin.settings['quick-actions']) : undefined) ??
    defaultQuickActions;

  const toggles = new Map<QuickAction, ToggleComponent>();
  let resetting = false;
  // Past the limit, the switches that are off are disabled.
  const sync = () => {
    const actions = current();
    for (const [action, toggle] of toggles) {
      if (resetting) toggle.setValue(actions.includes(action));
      toggle.setDisabled(!actions.includes(action) && actions.length >= MAX_QUICK_ACTIONS);
    }
  };

  const intro = new Setting(containerEl).setDesc(
    t(
      'Buttons shown on a card under the mouse pointer, up to 5. The card menu is always the last button. Phones and tablets keep only the menu button.'
    )
  );
  if (local) {
    intro.addExtraButton((b) =>
      b
        .setIcon('lucide-rotate-ccw')
        .setTooltip(t('Reset to default'))
        .onClick(() => {
          manager.applySettingsUpdate({ $unset: ['quick-actions'] });
          resetting = true;
          sync();
          resetting = false;
        })
    );
  }

  for (const action of QUICK_ACTIONS) {
    new Setting(containerEl).setName(names[action]).addToggle((toggle) => {
      toggles.set(action, toggle);
      toggle.setValue(current().includes(action));
      toggle.onChange((on) => {
        if (resetting) return;
        const actions = current();
        const next = QUICK_ACTIONS.filter((a) => (a === action ? on : actions.includes(a)));
        manager.applySettingsUpdate({ 'quick-actions': { $set: next } });
        sync();
      });
    });
  }
  sync();
}

function renderCardSize(ctx: SettingsContext) {
  const { manager, local, containerEl } = ctx;
  heading(ctx, t('Card size'));

  toggleSetting(ctx, 'show-card-size', {
    name: t('Card sizes'),
    desc: t(
      'Read tags such as #size/M as card sizes: XS, S, M, L or XL. A card shows its size in the footer, and each list shows the total of its sizes.'
    ),
    defaultValue: true,
  });

  textSetting(ctx, 'size-tag', {
    name: t('Size tag'),
    desc: t(
      'The word of size tags: with "size", a card of size M has the tag #size/M. Changing it does not change your files.'
    ),
    defaultValue: defaultSizeTag,
  });

  // One row of five number inputs; an empty input falls back to the global or default weight.
  const setting = new Setting(containerEl)
    .setName(t('Size weights'))
    .setDesc(t('What each size counts for in list totals.'));
  setting.controlEl.addClass(c('size-weights'));
  for (const size of CARD_SIZES) {
    const fallback = sanitizeSizeWeights(local ? manager.plugin.settings['size-weights'] : {})[
      size
    ];
    setting.controlEl.createEl('label', { cls: c('size-weight') }, (label) => {
      label.createSpan({ text: size });
      const input = label.createEl('input', { type: 'number' });
      input.min = '0';
      input.placeholder = String(fallback);
      const stored = manager.settings['size-weights']?.[size];
      if (typeof stored === 'number') input.value = String(stored);
      input.addEventListener('input', () => {
        const value = input.value === '' ? undefined : Number(input.value);
        const valid = value === undefined || (Number.isFinite(value) && value >= 0);
        input.toggleClass('error', !valid);
        if (!valid) return;
        const next = { ...manager.settings['size-weights'] };
        if (value === undefined) delete next[size];
        else next[size] = value;
        if (Object.keys(next).length) {
          manager.applySettingsUpdate({ 'size-weights': { $set: next } });
        } else {
          manager.applySettingsUpdate({ $unset: ['size-weights'] });
        }
      });
    });
  }
}

function renderCardRelations(ctx: SettingsContext) {
  heading(ctx, t('Card relations'));

  toggleSetting(ctx, 'show-card-relations', {
    name: t('Card relations'),
    desc: t(
      'Show relations between cards: a blocked card is marked in its header, and the footer shows how many relations a card has. Turning it off does not change your files.'
    ),
    defaultValue: true,
  });
}

function renderCardEpics(ctx: SettingsContext) {
  heading(ctx, t('Epics'));

  toggleSetting(ctx, 'show-card-epics', {
    name: t('Epics'),
    desc: t(
      "Group cards into epics: a card of an epic shows the epic's name in its header, and the epic card shows the progress of its cards. Turning it off does not change your files."
    ),
    defaultValue: true,
  });
}

function renderTags(ctx: SettingsContext) {
  heading(ctx, t('Tags'));

  toggleSetting(ctx, 'move-tags', {
    name: t('Show tags below the card text'),
    desc: t('When toggled, tags are shown below the card text instead of inside it.'),
  });

  dropdownSetting(ctx, 'tag-action', {
    name: t('Tag click action'),
    desc: t(
      'This setting controls whether clicking the tags displayed below the card title opens the Obsidian search or the Kanban board search.'
    ),
    options: [
      ['kanban', t('Search Kanban Board')],
      ['obsidian', t('Search Obsidian Vault')],
    ],
    defaultValue: 'obsidian',
  });

  listEditor(ctx, 'tag-sort', {
    useGlobalFallback: true,
    toEntity: (data: TagSort) => ({ ...TagSortSettingTemplate, id: generateInstanceId(), data }),
    render: (el, keys, onChange) => renderTagSortSettings(el, ctx.containerEl, keys, onChange),
    cleanup: cleanUpTagSortSettings,
  });

  listEditor(ctx, 'tag-colors', {
    toEntity: (data: TagColor) => ({ ...TagColorSettingTemplate, id: generateInstanceId(), data }),
    render: (el, keys, onChange) => renderTagSettings(el, keys, onChange),
    cleanup: cleanUpTagSettings,
  });
}

function renderDates(ctx: SettingsContext) {
  const { manager, local } = ctx;
  const app = manager.app;
  const resolved = (key: keyof KanbanSettings, fallback: () => string) => () => {
    const [value, globalValue] = manager.getSetting(key, local);
    return (value || globalValue || fallback()) as string;
  };

  heading(ctx, t('Date & Time'));

  dropdownSetting(ctx, 'date-position', {
    name: t('Date position'),
    desc: t("Where a card's date is shown: in the card text, in the card footer, or in both."),
    options: [
      ['body', t('In the card text')],
      ['both', t('In the card text and footer')],
      ['footer', t('In the card footer')],
    ],
    defaultValue: defaultDatePosition,
    read: storedDatePosition,
    replaces: ['move-dates'],
    resettable: true,
  });

  dropdownSetting(ctx, 'date-syntax', {
    name: t('Date syntax'),
    desc: t(
      'How card dates are written. Tags look like #26-10-14 or, with a time, #26-10-14-13-25-20. Dates written the other way stop being recognised; files are not changed. Tag dates do not link to daily notes.'
    ),
    options: [
      ['trigger', t('@{date} @@{time}')],
      ['tag', t('Tag: #YY-MM-DD-HH-mm-ss')],
    ],
    defaultValue: defaultDateSyntax,
  });

  toggleSetting(ctx, 'date-tags-as-written', {
    name: t('Show date tags as written'),
    desc: t(
      'Tag date syntax only. Shows the card date as its tag, such as #26-10-14-13-25-20, instead of using the display formats. It stays a tag, so CSS for tags applies to it.'
    ),
  });

  textSetting(ctx, 'date-trigger', {
    name: t('Date trigger'),
    desc: t('When this is typed, it will trigger the date selector'),
    defaultValue: defaultDateTrigger,
  });

  textSetting(ctx, 'time-trigger', {
    name: t('Time trigger'),
    desc: t('When this is typed, it will trigger the time selector'),
    defaultValue: defaultTimeTrigger,
  });

  momentFormatSetting(ctx, 'date-format', {
    name: t('Date format'),
    intro: t('This format will be used when saving dates in markdown.'),
    defaultFormat: () => getDefaultDateFormat(app),
  });

  momentFormatSetting(ctx, 'time-format', {
    name: t('Time format'),
    defaultFormat: () => getDefaultTimeFormat(app),
  });

  momentFormatSetting(ctx, 'date-display-format', {
    name: t('Date display format'),
    intro: t('This format will be used when displaying dates in Kanban cards.'),
    defaultFormat: () => getDefaultDateFormat(app),
  });

  toggleSetting(ctx, 'show-relative-date', {
    name: t('Show relative date'),
    desc: t(
      "When toggled, cards will display the distance between today and the card's date. eg. 'In 3 days', 'A month ago'. Relative dates will not be shown for dates from the Tasks and Dataview plugins."
    ),
  });

  toggleSetting(ctx, 'link-date-to-daily-note', {
    name: t('Link dates to daily notes'),
    desc: t('When toggled, dates will link to daily notes. Eg. [[2021-04-26]]'),
  });

  listEditor(ctx, 'date-colors', {
    toEntity: (data: DateColor) => ({
      ...DateColorSettingTemplate,
      id: generateInstanceId(),
      data,
    }),
    render: (el, keys, onChange) =>
      renderDateSettings(
        el,
        keys,
        onChange,
        resolved('date-display-format', () => getDefaultDateFormat(app)),
        resolved('time-format', () => getDefaultTimeFormat(app))
      ),
    cleanup: cleanUpDateSettings,
  });
}

function renderArchive(ctx: SettingsContext) {
  const { manager, local } = ctx;
  const app = manager.app;

  toggleSetting(ctx, 'archive-with-date', {
    name: t('Add date and time to archived cards'),
    desc: t(
      'When toggled, the current date and time will be added to the card title when it is archived. Eg. - [ ] 2021-05-14 10:00am My card title'
    ),
  });

  toggleSetting(ctx, 'append-archive-date', {
    name: t('Add archive date/time after card title'),
    desc: t(
      'When toggled, the archived date/time will be added after the card title, e.g.- [ ] My card title 2021-05-14 10:00am. By default, it is inserted before the title.'
    ),
  });

  overrideTextSetting(ctx, 'archive-date-separator', {
    name: t('Archive date/time separator'),
    desc: t('This will be used to separate the archived date/time from the title'),
  });

  momentFormatSetting(ctx, 'archive-date-format', {
    name: t('Archive date/time format'),
    defaultFormat: () => {
      const [dateFmt, globalDateFmt] = manager.getSetting('date-format', local);
      const [timeFmt, globalTimeFmt] = manager.getSetting('time-format', local);
      const date = dateFmt || globalDateFmt || getDefaultDateFormat(app);
      const time = timeFmt || globalTimeFmt || getDefaultTimeFormat(app);
      return `${date} ${time}`;
    },
  });

  dropdownSetting(ctx, 'date-picker-week-start', {
    name: t('Calendar: first day of week'),
    desc: t('Override which day is used as the start of the week'),
    options: [
      ['', t('default')],
      ['0', t('Sunday')],
      ['1', t('Monday')],
      ['2', t('Tuesday')],
      ['3', t('Wednesday')],
      ['4', t('Thursday')],
      ['5', t('Friday')],
      ['6', t('Saturday')],
    ],
    defaultValue: '',
    parse: Number,
  });
}

function renderInlineMetadata(ctx: SettingsContext) {
  ctx.containerEl.createEl('br');
  heading(ctx, t('Inline Metadata'));

  dropdownSetting(ctx, 'inline-metadata-position', {
    name: t('Inline metadata position'),
    desc: t('Controls where the inline metadata (from the Dataview plugin) will be displayed.'),
    options: [
      ['body', t('In the card text')],
      ['footer', t('Below the card text')],
      ['metadata-table', t('Merge with linked page metadata')],
    ],
    defaultValue: defaultMetadataPosition,
    resettable: true,
  });

  toggleSetting(ctx, 'move-task-metadata', {
    name: t('Show task data below the card text'),
    desc: t(
      'When toggled, task data (from the Tasks plugin) is shown below the card text instead of inside it.'
    ),
  });
}

function renderLinkedMetadata(ctx: SettingsContext) {
  const { containerEl } = ctx;

  containerEl.createEl('br');
  heading(ctx, t('Linked Page Metadata'));
  containerEl.createEl('p', {
    cls: c('metadata-setting-desc'),
    text: t(
      'Display metadata for the first note linked within a card. Specify which metadata keys to display below. An optional label can be provided, and labels can be hidden altogether.'
    ),
  });

  listEditor(ctx, 'metadata-keys', {
    className: c('draggable-setting-container'),
    toEntity: (data: DataKey) => ({
      ...MetadataSettingTemplate,
      id: generateInstanceId(),
      data,
      win: getParentWindow(containerEl),
    }),
    render: (el, keys, onChange) => renderMetadataSettings(el, containerEl, keys, onChange),
    cleanup: cleanupMetadataSettings,
  });
}

function renderHeaderButtons(ctx: SettingsContext) {
  heading(ctx, t('Board Header Buttons'));

  const buttons: Array<[keyof KanbanSettings, string]> = [
    ['show-add-list', t('Add a list')],
    ['show-archive-all', t('Archive completed cards')],
    ['show-view-as-markdown', t('Open as markdown')],
    ['show-board-settings', t('Open board settings')],
    ['show-search', t('Search...')],
    ['show-filter', t('Filter')],
    ['show-planning', t('Open planning')],
    ['show-set-view', t('Board view')],
  ];

  for (const [key, name] of buttons) {
    toggleSetting(ctx, key, { name, defaultValue: true });
  }
}

/**
 * A Setting row hosting one of the Preact list editors (tag colors, date colors, ...).
 * Items are wrapped as Nestable entities for drag-and-drop and unwrapped on save.
 */
function listEditor<T, E extends { data: T }>(
  ctx: SettingsContext,
  key: keyof KanbanSettings,
  opts: {
    toEntity: (data: T) => E;
    render: (el: HTMLElement, entities: E[], onChange: (entities: E[]) => void) => void;
    cleanup: (el: HTMLElement) => void;
    /** Board modal shows the global list when the board has none (tag-sort only). */
    useGlobalFallback?: boolean;
    className?: string;
  }
) {
  new Setting(ctx.containerEl).then((setting) => {
    if (opts.className) setting.settingEl.addClass(opts.className);

    const [value, globalValue] = ctx.manager.getSetting(key, ctx.local);
    const list = ((value || (opts.useGlobalFallback ? globalValue : null) || []) as T[]).map(
      opts.toEntity
    );

    opts.render(setting.settingEl, list, (entities) =>
      ctx.manager.applySettingsUpdate({ [key]: { $set: entities.map((e) => e.data) } })
    );

    ctx.manager.cleanupFns.push(() => {
      if (setting.settingEl) opts.cleanup(setting.settingEl);
    });
  });
}
