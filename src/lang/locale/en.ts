// English

const en = {
  'Add to weekly focus': 'Add to weekly focus',
  'Remove from weekly focus': 'Remove from weekly focus',
  'Choose a goal': 'Choose a goal',
  'Goal from epic': 'Goal from epic',
  'Card goal': 'Card goal',
  'Toggle weekly focus': 'Toggle weekly focus',
  'Cannot identify this card': 'Cannot identify this card',
  'Could not update the plan': 'Could not update the plan',
  'Weekly focus only': 'Weekly focus only',
  'All goals': 'All goals',
  'All epics': 'All epics',
  'More card details': 'More card details',
  // main.ts
  'Open as kanban board': 'Open as kanban board',
  'Create new board': 'Create new board',
  'Archive completed cards in active board': 'Archive completed cards in active board',
  'Error: current file is not a Kanban board': 'Error: current file is not a Kanban board',
  'Convert empty note to Kanban': 'Convert empty note to Kanban',
  'Error: cannot create Kanban, the current note is not empty':
    'Error: cannot create Kanban, the current note is not empty',
  'New kanban board': 'New kanban board',
  'Untitled Kanban': 'Untitled Kanban',
  'Toggle between Kanban and markdown mode': 'Toggle between Kanban and markdown mode',

  'View as board': 'View as board',
  'View as list': 'View as list',
  'View as table': 'View as table',
  'Board view': 'Board view',

  // KanbanView.tsx
  'Open as markdown': 'Open as markdown',
  'Open board settings': 'Open board settings',
  'Archive completed cards': 'Archive completed cards',
  'Something went wrong': 'Something went wrong',
  'You may wish to open as markdown and inspect or edit the file.':
    'You may wish to open as markdown and inspect or edit the file.',
  'Are you sure you want to archive all completed cards on this board?':
    'Are you sure you want to archive all completed cards on this board?',

  // parser.ts
  Complete: 'Complete',
  Archive: 'Archive',
  'Invalid Kanban file: problems parsing frontmatter':
    'Invalid Kanban file: problems parsing frontmatter',
  "I don't know how to interpret this line:": "I don't know how to interpret this line:",
  Untitled: 'Untitled', // auto-created column

  // settingHelpers.ts
  'Note: No template plugins are currently enabled.':
    'Note: No template plugins are currently enabled.',
  default: 'default',
  'Search...': 'Search...',

  // Settings.ts
  'New line trigger': 'New line trigger',
  'Select whether Enter or Shift+Enter creates a new line. The opposite of what you choose will create and complete editing of cards and lists.':
    'Select whether Enter or Shift+Enter creates a new line. The opposite of what you choose will create and complete editing of cards and lists.',
  'Shift + Enter': 'Shift + Enter',
  Enter: 'Enter',
  'Prepend / append new cards': 'Prepend / append new cards',
  'This setting controls whether new cards are added to the beginning or end of the list.':
    'This setting controls whether new cards are added to the beginning or end of the list.',
  Prepend: 'Prepend',
  'Prepend (compact)': 'Prepend (compact)',
  Append: 'Append',
  'These settings will take precedence over the default Kanban board settings.':
    'These settings will take precedence over the default Kanban board settings.',
  'Set the default Kanban board settings. Settings can be overridden on a board-by-board basis.':
    'Set the default Kanban board settings. Settings can be overridden on a board-by-board basis.',
  'Note template': 'Note template',
  'This template will be used when creating new notes from Kanban cards.':
    'This template will be used when creating new notes from Kanban cards.',
  'No template': 'No template',
  'Note folder': 'Note folder',
  'Notes created from Kanban cards will be placed in this folder. If blank, they will be placed in the default location for this vault.':
    'Notes created from Kanban cards will be placed in this folder. If blank, they will be placed in the default location for this vault.',
  'Default folder': 'Default folder',
  'List width': 'List width',
  'Board color': 'Board color',
  'Linked list not found': 'Linked list not found',
  'Card history': 'Card history',
  'Record when cards are created, edited, moved, checked and archived. The history is kept in the board file; cards get a block id (^id) when their history starts.':
    'Record when cards are created, edited, moved, checked and archived. The history is kept in the board file; cards get a block id (^id) when their history starts.',
  History: 'History',
  'Created in list': 'Created in list',
  Edited: 'Edited',
  Moved: 'Moved',
  'Moved from board': 'Moved from board',
  'Marked as done': 'Marked as done',
  'Status changed': 'Status changed',
  'Marked as not done': 'Marked as not done',
  'Archived from list': 'Archived from list',
  'Restored from archive to list': 'Restored from archive to list',
  since: 'since',
  'since an unknown time': 'since an unknown time',
  'No history has been recorded for this card yet.':
    'No history has been recorded for this card yet.',
  'From board': 'From board',
  'The board changed on disk, so the last change to it was not saved.':
    'The board changed on disk, so the last change to it was not saved.',
  'Show cards from other boards': 'Show cards from other boards',
  'Cards of the chosen lists appear in this list. They stay in their own board: moving them here moves them there.':
    'Cards of the chosen lists appear in this list. They stay in their own board: moving them here moves them there.',
  'No linked lists yet.': 'No linked lists yet.',
  Board: 'Board',
  Remove: 'Remove',
  'Cards of this board are marked with this color when other boards show them.':
    'Cards of this board are marked with this color when other boards show them.',
  'Expand lists to full width in list view': 'Expand lists to full width in list view',
  'Enter a number to set the list width in pixels.':
    'Enter a number to set the list width in pixels.',
  'Maximum number of archived cards': 'Maximum number of archived cards',
  "Archived cards can be viewed in markdown mode. This setting will begin removing old cards once the limit is reached. Setting this value to -1 will allow a board's archive to grow infinitely.":
    "Archived cards can be viewed in markdown mode. This setting will begin removing old cards once the limit is reached. Setting this value to -1 will allow a board's archive to grow infinitely.",
  'Display card checkbox': 'Display card checkbox',
  'When toggled, a checkbox will be displayed with each card':
    'When toggled, a checkbox will be displayed with each card',
  'Reset to default': 'Reset to default',
  'Date & Time': 'Date & Time',
  'Date syntax': 'Date syntax',
  'How card dates are written. Tags look like #26-10-14 or, with a time, #26-10-14-13-25-20. Dates written the other way stop being recognised; files are not changed. Tag dates do not link to daily notes.':
    'How card dates are written. Tags look like #26-10-14 or, with a time, #26-10-14-13-25-20. Dates written the other way stop being recognised; files are not changed. Tag dates do not link to daily notes.',
  '@{date} @@{time}': '@{date} @@{time}',
  'Tag: #YY-MM-DD-HH-mm-ss': 'Tag: #YY-MM-DD-HH-mm-ss',
  'Show date tags as written': 'Show date tags as written',
  'Tag date syntax only. Shows the card date as its tag, such as #26-10-14-13-25-20, instead of using the display formats. It stays a tag, so CSS for tags applies to it.':
    'Tag date syntax only. Shows the card date as its tag, such as #26-10-14-13-25-20, instead of using the display formats. It stays a tag, so CSS for tags applies to it.',
  'Date trigger': 'Date trigger',
  'When this is typed, it will trigger the date selector':
    'When this is typed, it will trigger the date selector',
  'Time trigger': 'Time trigger',
  'When this is typed, it will trigger the time selector':
    'When this is typed, it will trigger the time selector',
  'Date format': 'Date format',
  'This format will be used when saving dates in markdown.':
    'This format will be used when saving dates in markdown.',
  'For more syntax, refer to': 'For more syntax, refer to',
  'format reference': 'format reference',
  'Your current syntax looks like this': 'Your current syntax looks like this',
  'Time format': 'Time format',
  'Date display format': 'Date display format',
  'This format will be used when displaying dates in Kanban cards.':
    'This format will be used when displaying dates in Kanban cards.',
  'Show relative date': 'Show relative date',
  "When toggled, cards will display the distance between today and the card's date. eg. 'In 3 days', 'A month ago'. Relative dates will not be shown for dates from the Tasks and Dataview plugins.":
    "When toggled, cards will display the distance between today and the card's date. eg. 'In 3 days', 'A month ago'. Relative dates will not be shown for dates from the Tasks and Dataview plugins.",

  'Date position': 'Date position',
  "Where a card's date is shown: in the card text, in the card footer, or in both.":
    "Where a card's date is shown: in the card text, in the card footer, or in both.",
  'In the card text': 'In the card text',
  'In the card text and footer': 'In the card text and footer',
  'In the card footer': 'In the card footer',
  'Show tags below the card text': 'Show tags below the card text',
  'When toggled, tags are shown below the card text instead of inside it.':
    'When toggled, tags are shown below the card text instead of inside it.',
  'Show task data below the card text': 'Show task data below the card text',
  'When toggled, task data (from the Tasks plugin) is shown below the card text instead of inside it.':
    'When toggled, task data (from the Tasks plugin) is shown below the card text instead of inside it.',
  'Inline metadata position': 'Inline metadata position',
  'Controls where the inline metadata (from the Dataview plugin) will be displayed.':
    'Controls where the inline metadata (from the Dataview plugin) will be displayed.',
  'Below the card text': 'Below the card text',
  'Merge with linked page metadata': 'Merge with linked page metadata',

  'Hide card counts in list titles': 'Hide card counts in list titles',
  'When toggled, card counts are hidden from the list title':
    'When toggled, card counts are hidden from the list title',
  'Link dates to daily notes': 'Link dates to daily notes',
  'When toggled, dates will link to daily notes. Eg. [[2021-04-26]]':
    'When toggled, dates will link to daily notes. Eg. [[2021-04-26]]',
  'Add date and time to archived cards': 'Add date and time to archived cards',
  'When toggled, the current date and time will be added to the card title when it is archived. Eg. - [ ] 2021-05-14 10:00am My card title':
    'When toggled, the current date and time will be added to the card title when it is archived. Eg. - [ ] 2021-05-14 10:00am My card title',
  'Add archive date/time after card title': 'Add archive date/time after card title',
  'When toggled, the archived date/time will be added after the card title, e.g.- [ ] My card title 2021-05-14 10:00am. By default, it is inserted before the title.':
    'When toggled, the archived date/time will be added after the card title, e.g.- [ ] My card title 2021-05-14 10:00am. By default, it is inserted before the title.',
  'Archive date/time separator': 'Archive date/time separator',
  'This will be used to separate the archived date/time from the title':
    'This will be used to separate the archived date/time from the title',
  'Archive date/time format': 'Archive date/time format',
  'Tag click action': 'Tag click action',
  'Search Kanban Board': 'Search Kanban Board',
  'Search Obsidian Vault': 'Search Obsidian Vault',
  'This setting controls whether clicking the tags displayed below the card title opens the Obsidian search or the Kanban board search.':
    'This setting controls whether clicking the tags displayed below the card title opens the Obsidian search or the Kanban board search.',
  'Tag colors': 'Tag colors',
  'Linked Page Metadata': 'Linked Page Metadata',
  'Inline Metadata': 'Inline Metadata',
  'Display metadata for the first note linked within a card. Specify which metadata keys to display below. An optional label can be provided, and labels can be hidden altogether.':
    'Display metadata for the first note linked within a card. Specify which metadata keys to display below. An optional label can be provided, and labels can be hidden altogether.',
  'Board Header Buttons': 'Board Header Buttons',
  'Calendar: first day of week': 'Calendar: first day of week',
  'Override which day is used as the start of the week':
    'Override which day is used as the start of the week',
  Sunday: 'Sunday',
  Monday: 'Monday',
  Tuesday: 'Tuesday',
  Wednesday: 'Wednesday',
  Thursday: 'Thursday',
  Friday: 'Friday',
  Saturday: 'Saturday',
  'Background color': 'Background color',
  Tag: 'Tag',
  'Text color': 'Text color',
  'Date is': 'Date is',
  Today: 'Today',
  'After now': 'After now',
  'Before now': 'Before now',
  'Between now and': 'Between now and',
  'Display date colors': 'Display date colors',
  'Set colors for dates displayed in cards based on the rules below.':
    'Set colors for dates displayed in cards based on the rules below.',
  'Add date color': 'Add date color',

  // MetadataSettings.tsx
  'Metadata key': 'Metadata key',
  'Display label': 'Display label',
  'Hide label': 'Hide label',
  'Drag to rearrange': 'Drag to rearrange',
  Delete: 'Delete',
  'Add key': 'Add key',
  'Add tag': 'Add tag',
  'Field contains markdown': 'Field contains markdown',
  'Tag sort order': 'Tag sort order',
  'Set an explicit sort order for the specified tags.':
    'Set an explicit sort order for the specified tags.',

  // TagColorSettings.tsx
  'Highlight card': 'Highlight card',
  'Mark as': 'Mark as',
  'Set colors for tags displayed in cards. Highlight card colors the whole card and adds the tag to the card menu.':
    'Set colors for tags displayed in cards. Highlight card colors the whole card and adds the tag to the card menu.',
  'Add tag color': 'Add tag color',

  // components/Table.tsx
  List: 'List',
  Card: 'Card',
  Date: 'Date',
  Tags: 'Tags',

  Priority: 'Priority',
  Start: 'Start',
  Created: 'Created',
  Scheduled: 'Scheduled',
  Due: 'Due',
  Cancelled: 'Cancelled',
  Recurrence: 'Recurrence',
  'Depends on': 'Depends on',
  ID: 'ID',

  // components/Item/Item.tsx
  'More options': 'More options',
  Cancel: 'Cancel',
  Done: 'Done',
  Save: 'Save',

  // components/Item/ItemContent.tsx
  today: 'today',
  yesterday: 'yesterday',
  tomorrow: 'tomorrow',
  'Change date': 'Change date',
  'Change time': 'Change time',

  // components/Item/ItemForm.tsx
  'Card title...': 'Card title...',
  'Add card': 'Add card',
  'Add a card': 'Add a card',

  // components/Item/ItemMenu.ts
  'Edit card': 'Edit card',
  'New note from card': 'New note from card',
  'Archive card': 'Archive card',
  'Delete card': 'Delete card',
  'Edit date': 'Edit date',
  'Add date': 'Add date',
  'Remove date': 'Remove date',
  'Edit time': 'Edit time',
  'Add time': 'Add time',
  'Remove time': 'Remove time',
  'Duplicate card': 'Duplicate card',
  'Split card': 'Split card',
  'Copy link to card': 'Copy link to card',
  'Insert card before': 'Insert card before',
  'Insert card after': 'Insert card after',
  'Add label': 'Add label',
  'Move to top': 'Move to top',
  'Move to bottom': 'Move to bottom',
  'Move to list': 'Move to list',
  'Card size': 'Card size',
  'Card sizes': 'Card sizes',
  'Read tags such as #size/M as card sizes: XS, S, M, L or XL. A card shows its size in the footer, and each list shows the total of its sizes.':
    'Read tags such as #size/M as card sizes: XS, S, M, L or XL. A card shows its size in the footer, and each list shows the total of its sizes.',
  'Size tag': 'Size tag',
  'The word of size tags: with "size", a card of size M has the tag #size/M. Changing it does not change your files.':
    'The word of size tags: with "size", a card of size M has the tag #size/M. Changing it does not change your files.',
  'Size weights': 'Size weights',
  'What each size counts for in list totals.': 'What each size counts for in list totals.',
  Size: 'Size',
  'Set size': 'Set size',
  'Remove size': 'Remove size',
  'Total size': 'Total size',
  'Mark as done': 'Mark as done',
  'Mark as not done': 'Mark as not done',
  'Move to next list': 'Move to next list',
  'Open note': 'Open note',
  'Add or change date': 'Add or change date',
  'Open or create note': 'Open or create note',
  'Quick actions': 'Quick actions',
  'Buttons shown on a card under the mouse pointer, up to 5. The card menu is always the last button. Phones and tablets keep only the menu button.':
    'Buttons shown on a card under the mouse pointer, up to 5. The card menu is always the last button. Phones and tablets keep only the menu button.',
  'Move to board': 'Move to board',
  'Could not move the card: the list was not found in the other board':
    'Could not move the card: the list was not found in the other board',

  // components/Lane/LaneForm.tsx
  'Enter list title...': 'Enter list title...',
  'Mark cards in this list as complete': 'Mark cards in this list as complete',
  'Add list': 'Add list',
  'Add a list': 'Add a list',

  // components/Lane/LaneHeader.tsx
  'Move list': 'Move list',
  Close: 'Close',

  // components/Lane/LaneMenu.tsx
  'Are you sure you want to delete this list and all its cards?':
    'Are you sure you want to delete this list and all its cards?',
  'Yes, delete list': 'Yes, delete list',
  'Are you sure you want to archive this list and all its cards?':
    'Are you sure you want to archive this list and all its cards?',
  'Yes, archive list': 'Yes, archive list',
  'Are you sure you want to archive all cards in this list?':
    'Are you sure you want to archive all cards in this list?',
  'Yes, archive cards': 'Yes, archive cards',
  'Edit list': 'Edit list',
  'Add description': 'Add description',
  'Edit description': 'Edit description',
  'Description (optional)': 'Description (optional)',
  'Archive cards': 'Archive cards',
  'Archive list': 'Archive list',
  'Delete list': 'Delete list',
  'Insert list before': 'Insert list before',
  'Insert list after': 'Insert list after',
  'Sort by card text': 'Sort by card text',
  'Sort by date': 'Sort by date',
  'Sort by tags': 'Sort by tags',
  'Sort by': 'Sort by',

  // components/helpers/renderMarkdown.ts
  'Unable to find': 'Unable to find',
  'Open in default app': 'Open in default app',

  // components/Editor/MarkdownEditor.tsx
  Submit: 'Submit',

  // plugin/migration.ts
  'Convert board from the Kanban plugin': 'Convert board from the Kanban plugin',
  'Convert all boards from the Kanban plugin': 'Convert all boards from the Kanban plugin',
  'Import settings from the Kanban plugin': 'Import settings from the Kanban plugin',
  'Boards from the Kanban plugin found:': 'Boards from the Kanban plugin found:',
  'They will be converted to Kanban Starlane boards. The original Kanban plugin will no longer open them.':
    'They will be converted to Kanban Starlane boards. The original Kanban plugin will no longer open them.',
  Convert: 'Convert',
  'Boards converted:': 'Boards converted:',
  'No boards from the Kanban plugin found.': 'No boards from the Kanban plugin found.',
  'Settings imported from the Kanban plugin.': 'Settings imported from the Kanban plugin.',
  'Kanban plugin settings not found.': 'Kanban plugin settings not found.',

  // FilterBar.tsx
  Filter: 'Filter',
  'Filter cards by tag': 'Filter cards by tag',
  'Filter by tag...': 'Filter by tag...',
  'Filter by board...': 'Filter by board...',
  'Clear filter': 'Clear filter',
  'Card relations': 'Card relations',
  'Show relations between cards: a blocked card is marked in its header, and the footer shows how many relations a card has. Turning it off does not change your files.':
    'Show relations between cards: a blocked card is marked in its header, and the footer shows how many relations a card has. Turning it off does not change your files.',
  Relations: 'Relations',
  'Add relation': 'Add relation',
  'Remove relation': 'Remove relation',
  Blocked: 'Blocked',
  Blocks: 'Blocks',
  'Blocked by': 'Blocked by',
  'Relates to': 'Relates to',
  Duplicates: 'Duplicates',
  'Duplicated by': 'Duplicated by',
  Causes: 'Causes',
  'Caused by': 'Caused by',
  'Required for': 'Required for',
  'in archive': 'in archive',
  'Choose a card': 'Choose a card',
  'No other cards on this board': 'No other cards on this board',
  'The card is not shown on the board right now': 'The card is not shown on the board right now',
  'The relations of this board cannot be read. Fix the relations block in the file.':
    'The relations of this board cannot be read. Fix the relations block in the file.',
  'This board': 'This board',
  Epics: 'Epics',
  "Group cards into epics: a card of an epic shows the epic's name in its header, and the epic card shows the progress of its cards. Turning it off does not change your files.":
    "Group cards into epics: a card of an epic shows the epic's name in its header, and the epic card shows the progress of its cards. Turning it off does not change your files.",
  Epic: 'Epic',
  'Make epic': 'Make epic',
  'Remove epic': 'Remove epic',
  'Add to epic': 'Add to epic',
  'Add cards to epic': 'Add cards to epic',
  'Remove from epic': 'Remove from epic',
  'Move to another epic': 'Move to another epic',
  'Choose an epic': 'Choose an epic',
  'No other epics on this board': 'No other epics on this board',
  'Cards done': 'Cards done',
  'Weight done': 'Weight done',
  'Epic colour': 'Epic colour',
  Blue: 'Blue',
  Green: 'Green',
  Orange: 'Orange',
  Purple: 'Purple',
  Red: 'Red',
  Cyan: 'Cyan',
  Yellow: 'Yellow',
  Pink: 'Pink',
  'The epics of this board cannot be read. Fix the epics block in the file.':
    'The epics of this board cannot be read. Fix the epics block in the file.',
};

export type Lang = typeof en;
export default en;
