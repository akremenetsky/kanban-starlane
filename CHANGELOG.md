# Changelog

All notable changes to Kanban Starlane. Kanban Starlane is a modified version of the
[Kanban plugin](https://github.com/mgmeyers/obsidian-kanban) by Matthew Meyers (2.0.51).

## Unreleased

### Added
- Review weekly outcomes and goals in color-coded cards. Expand **Edit outcome** to change the result or linked goal. See daily capacity beside the morning plan and a chart of later additions in weekly reviews.
- Start or resume planning from a fourth secretary wizard step. Copy a first message for the selected agent if the provider cannot open the conversation.
- Select OpenCode in the secretary wizard or generate its instructions with `node agent-kit/compose.mjs opencode`. The OpenCode 2.x instructions cover agent permissions and how to start planning with `@starlane-secretary`. Check the setup offline with a redacted snapshot.
- Review secretary preferences before copying instructions. Request a separate agent with any provider. The current agent remains the default. Secretary kit 1.1.0 separates installation from planning, checks for existing skills and reminders, and guides a goal into a weekly outcome and today's action.
- Use the filled Starlane star for planning and weekly focus. The welcome, update, planning setup, empty weekly sidebar and review screens now include illustrations in light and dark colors.
- Discover goals and the optional AI secretary in a one-time update dialog and at the top of plugin settings. Open Planning from the four-point star beside the new board button or in a board header.
- Group cards from several boards under one epic. Track their combined progress with the epic's size weights. Sync `Starlane/Card links.md` with the boards to keep these connections.
- Link cards on different boards and open either card from the relation. Blocked indicators follow completion on the blocking card's board.
- Archive or restore a single card through CLI and MCP. Restoration keeps its checkbox and links, even in a completing list. The tools refuse changes that would trim other archived cards.
- Edit an ordinary card's text through CLI or MCP. The command checks the original title and board revision, keeps the checkbox and records the author in History when enabled.
- Create an open card at the top of a list through CLI or MCP and see the recorded author in History.
- Move ordinary cards between lists on one board through CLI and MCP without changing their status.
- Inspect interrupted standalone writes and release verified leftovers locally without rewriting a board.
- CLI and MCP distinguish a saved status change, an already matching status and a replay of a recorded operation.
- Review tracked time in Planning and Markdown reports. Count overlaps once and identify missing or unfinished intervals.
- Start independent card timers from the menu or Quick actions. Stop or resume from the footer and see each event in History.
- Check weekly goals without cards, missing measurements and inactive epics separately.
- Carry individual cards or an unfinished weekly outcome across boards. Choose an optional goal for each outcome.
- See child goals and their statuses separately. The parent picker excludes all descendants.
- Preview goal dates before saving and identify shared areas by color, icon and name.
- List goal measurements newest first with units and explain when the target equals the baseline.
- See numeric goal progress beyond 100% or below zero, with text and theme colors for linear pace.
- Show the minimum, maximum and missing measurements for range goals, and the recorded achievement date for milestones.
- See weekly outcomes and card counts in a compact sidebar. Check off original cards or switch to the week editor in place.
- Explain where to find linked cards in table view and what stays active when planning controls are hidden.
- Preview affected epics and additional blocked cards before changing the archive policy.
- Refresh open boards and daily plans when Tasks completion statuses change.
- Defer unrelated metadata refreshes during board transfers so they do not interrupt a move.
- Wait for the local desktop recovery record before writing either board. Recover interrupted transfers between board files without inserting the destination card again. Restore the next Tasks occurrence when only dates in the title changed.
- Compare dated goal measurements in Review and Markdown reports, even without daily plans.
- An optional [session guard](docs/dev/standalone.md) blocks standalone writes while Starlane is open on the same local copy.
- Card history shows who made a change when the event includes an actor.
- Review median calendar days to completion, missing history and planned cards with at least seven days of inactivity.
- Reconcile today after offline edits, reconsider unfinished tasks and see carried work separately in reviews.
- Review daily plans by week, month, quarter, half-year or year and copy a Markdown report filtered by board and grouped by goal, list or tag.
- Open Planning for goals, weekly focus, a daily snapshot and weekly reviews. Pin the week in a sidebar or link cards directly from their board.
- Board settings can move newly completed cards to one completing list and keep unfinished archived cards open in epic counts and blockers. Both options default to off.
- A skippable tour and a local secretary setup wizard in English and Russian.
- Optional [secretary prompts](agent-kit/README.md) for Hermes, OpenClaw and other agents.
- Compare a [secretary setup snapshot](agent-kit/verification.md) offline to spot missing grants, duplicate reminders or mismatched delivery details.
  Plan a day or review a week from a summary without granting access to boards.
- Narrow cards now group extra header and footer details under **+N**. Open the counter to use the hidden actions.

### Fixed
- The AI secretary wizard now explains the selected access profile immediately and shows when read-only mode overrides it.
- Inserting a list works after Obsidian restores a board tab without its list collapse settings.
- The offline secretary checker flags missing access evidence for selected boards, invalid schedules and ambiguous job names. It checks the recipient, permissions and next run of every active duplicate.
- Standalone writes keep history in its original position when a hand-edited board stores relations before it.
- If the source board starts loading a newer file while a transfer saves the destination, Starlane leaves the source intact for recovery.
- A move from an old card menu or an interrupted list drag now stops if the selection has changed. Reordering lists keeps the correct lists collapsed in each pane.
- **Move to board** works for your own cards even when linked cards appear above them.
- Text dragged into a board no longer takes an existing card's block ID, even with history off. Dropping onto a collapsed list uses the board's insertion preference.
- Checking a card or moving it into a completing list now preserves edits made while Tasks is processing the change. A repeated task keeps its links on the completed occurrence even when history is off.
- A drag that loses its card during a board refresh now stops before moving the neighboring card. Linked lists also avoid assigning IDs already used by archived cards, history, relations or epics.
- Moving a list between boards now gives its cards distinct block IDs even with history off. If a card shares history with another card on the source board, the move stops with a warning before either file changes.
- An old timer menu can no longer stop a restarted timer or start a new session after another pane already finished it. The plugin ignores timer actions while it loads a new version of the board.
- Recurring tasks keep separate histories when Tasks rebuilds a card and the next occurrence needs a new ID.
- Cards with a Markdown ID such as `^constructor` can display, record and carry their own history when other cards already have events.
- An open picker can no longer link a card to a replacement or an archived card. An old epic menu preserves a newer assignment.
- A failed attempt to make an epic keeps the card's size tag.
- Sorting from an open list menu now includes cards added while the menu was open.
- Renaming a list or editing its description keeps newer cards and unrelated changes. Conflicting text stays available to copy.
- Inserting a list opens its title editor in the pane that requested it. Pressing Enter in the new list form honors the completion toggle.
- If another edit changes a card's text, the editor warns you and keeps your unsaved text available to copy. Press `Esc` to see the latest version.
- A stale card editor or menu can no longer overwrite a newer title or a neighboring card after a move. Text changes keep the current checkbox and timer.
- Keep distinct history entries when edits come from different authors, carry operation IDs or have timestamps that run backwards.
- Standalone commands respect the board's YAML history setting and recognize duplicate list names with heading IDs.
- An open delete menu can no longer remove a different card after a move. Editing a board preserves history left by earlier Markdown edits.
- Splitting a card keeps its status, history, block ID, relations and epic membership on the first part.
- Repeated clicks on Duplicate no longer copy the new card before the board refreshes.
- Accepting a time suggestion immediately after typing no longer leaves duplicate digits on the card.
- Pasting cards into a list keeps existing block IDs unique even with card history disabled.
- Repeating an archive action before the board refreshes leaves neighboring cards and lists in place.
- Moving a card from the menu, quick actions or table now respects list completion rules. A repeated quick action leaves the next card in place.
- Dragging a recurring card between lists calls Tasks once. Reordering within a list preserves its status.
- Stop a standalone write when its temporary file or lock has been replaced and preserve the external changes.
- Restore the board header buttons in Obsidian 1.16.2, including search, filtering and adding lists.
- Reject malformed CLI and MCP permission overrides instead of inheriting default access.
- Ignore a repeated checkbox or quick action after a card moves so the next card stays intact.
- Refuse standalone edits when a multiline card has conflicting block IDs or duplicates another card’s ID.
- Match localized completion markers and preserve descriptions when moving cards with standalone commands.
- Protect archived cards on localized boards from standalone status changes.
- Show advice from another source even if you dismissed a recommendation with the same timestamp.
- Hide expired recommendations in open views even when the note uses ISO week or ordinal dates.
- Open a blank goal form even when an existing goal has the ID `new`.
- Preserve unsaved goal edits when changing status. Keep unset confidence blank and ask for a reason before saving a score, including zero.
- Keep range goals without a unit when editing a measurement or review.
- Label weekly progress in weeks meeting the target. Require positive whole numbers for weekly and cumulative event targets in the goal form.
- Keep the original first day of the week when editing a weekly goal after changing planning defaults.
- Reconnect Planning when a board is renamed back to its expected path. Ignore leftover history for missing or ambiguous cards in goal activity.
- Exclude saved events from goal totals and last activity while card history is disabled on their board.
- Restore pending planning link repairs on the same device after restarting Obsidian.
- Retry planning links after a board rename conflicts with an external edit of the plan.
- Follow consecutive board renames while a planning edit is being saved.
- Keep guarded CLI and MCP writes blocked while the plugin finishes saving boards on unload.
- Disable planning checkboxes when the owning board disappears and reload restored tasks.
- Cards in linked lanes correctly label goals inherited from their epic.
- Retry planning links after a card moves but the plan fails to save, without moving the card again.
- Keep a board visible when Obsidian reloads the same file and release listeners when a tab closes.
- Direct goals, weekly focus and today’s tasks follow a moved card even when it needs a new block ID. Daily reports retain the original plan.
- Moving cards between boards by menu or drag now waits for the destination file before removing the original. Check both files if a transfer is interrupted.
- Show a long goal with an ellipsis when it has the card header to itself. Tap to read the full goal.
- Review median calendar days to completion, missing history and planned cards with at least seven days of inactivity.
- Reconcile today when a referenced board finishes indexing after the planning note.

## 0.4.0 — 2026-11-21

### Added
- **Epics**: group cards of a board under an epic card. Right-click a card → *Epic* → *Make
  epic*, then add cards to it (*Epic* → *Add to epic* on a card, or *Add cards to epic* on the
  epic). Each card of an epic shows the epic's name and colour above its text. The epic card
  gets a coloured band at the top and shows its progress at the bottom: a bar, how many of its
  cards are done and, for cards with a size, how much of the total weight is done. Hover it for
  the breakdown by size, click it to see the cards, jump to one, add or remove cards, change the
  colour or remove the epic. A card belongs to one epic at most; checked and archived cards count
  as done. An epic has no size of its own (making a sized card an epic removes its size) and is
  left out of the list's size total. Epics are kept in a hidden block at the end of the board
  file, so card text does not change. New *Epic* quick action; switch epics off in the new
  *Epics* settings.

### Fixed
- A list description starting with the first line of one of the plugin's hidden blocks (for
  example `%% kanban-starlane:settings` followed by other text) no longer hides the cards after
  it, which were then lost when the board was saved. Only a line that is exactly the block's
  first line is taken for a block now.
- A card moved to another board no longer keeps a block id that blocks of that board still
  name (the history, relations or epic of a card that was removed by editing the file): it gets
  a new one, so it does not take over another card's data. This also applies with card history
  switched off.
- A long popover (the list of an epic's cards) that fits neither above nor below its chip now
  scrolls instead of being cut off by the window edge.

## 0.3.0 — 2026-11-14

### Added
- **Card relations**: link cards of the same board — *blocks*, *relates to*, *duplicates*,
  *causes*, *depends on* — from the card menu (*Add relation*), the new *Add relation* quick
  action, or the relations popover. Each relation shows on both cards: a card blocked by an
  open card gets a red *Blocked* mark in its header and a dashed checkbox, and the footer shows
  how many relations a card has. Click it to see them, jump to a related card or remove a
  relation. A blocker that is done or archived no longer blocks. Relations are kept in a hidden
  block at the end of the board file, so card text does not change. They can be switched off in
  the new *Card relations* settings.

## 0.2.0 — 2026-11-13

### Added
- **Card size**: give a card a size — XS, S, M, L or XL — from its menu (*Size*), the new *Set
  size* quick action, or by clicking the size in the card footer. Each list shows the total
  of its sizes next to the card count; hover or click it to see how it adds up. A size is a
  tag in the card text, `#size/M`, so it works in the tag filter and in search. New settings
  in *Card size*: switch sizes off, change the tag word, and set what each size weighs
  (XS 1, S 2, M 3, L 5, XL 8 by default).
- **Quick actions**: hover a card to show a small panel of buttons in its top-right corner —
  by default *Mark as done*, *Add or change date*, *Move to next list*, and `⋮` for the card
  menu. Choose up to five actions in the new *Quick actions* settings (also *Move to list*,
  *Open or create note*, *Archive card*, *Duplicate card*). The `⋮` button no longer takes
  room on every card; on phones and tablets it stays as before.

### Changed
- **Dates now sit in a footer at the bottom of the card** by default: a calendar icon, the date,
  the time and, with *Show relative date*, the relative date ("in 3 days"). Click the date or
  the time to change it. Cards without a date look as before.
- The *Move dates to card footer* switch is replaced by **Date position** (*Date & Time*):
  *In the card footer* (default), *In the card text*, or *In the card text and footer*. Boards
  and plugin settings where the switch was explicitly set keep their choice; where it was never
  changed (it was off by default), dates now move to the footer. To get the old look
  everywhere, set Date position to *In the card text* in the plugin settings.
- Settings that put tags, task data and inline fields on the line below the card text are now
  named *below the card text* instead of *card footer*: *Show tags below the card text*,
  *Show task data below the card text*, and *Below the card text* in *Inline metadata
  position*. They work as before.

### Fixed
- A multi-line card with a tag or date at the end of its first line was shown with that line
  run together with the next one (and a code block below could break) when moving tags or
  dates out of the text and the vault indents with spaces. Files were not affected.

## 0.1.9 — 2026-10-25

### Added
- **Show date tags as written** (*Date & Time*, tag date syntax only): the card shows its date
  tag as written, such as `#26-10-14-13-25-20`, instead of a formatted date and time. It is a
  real tag, so CSS snippets for tags style it; it keeps the date colours, and clicking it opens
  the calendar. Off by default.
- User guide: a CSS snippet that hides dates and tags on cards while they keep working.

### Fixed
- A board with many lists could start scrolling to the right on its own and keep pulling back
  there when scrolled left, until Obsidian was restarted. Drag auto-scroll now stops at the edge
  (also with zoom or display scaling, and with a vertical scrollbar), ends with the drag, and
  scrolls only the list or board the card is dragged against, not every list at once.

## 0.1.8 — 2026-10-21

### Added
- **Send a card to a linked board.** In a list that shows lists of other boards, the card menu
  has **Move to board: …**. It moves the card into the linked list of that board without
  opening it; the card stays visible in your list as a linked card with its board's stripe.
  With several linked lists the item opens a submenu. The item names the board; the list is
  named too only when it is not obvious (it is called differently from yours, or the board has
  several linked lists).

## 0.1.7 — 2026-10-17

### Added
- **Highlight important cards.** A new *Highlight card* switch in *Tag colors* makes cards
  with that tag stand out with a stripe on the left and a light tint of the tag's color. Every
  such tag also appears in the card menu under *Mark as*, to add or remove it in one click.
  `#urgent` and `#important` come ready, so no setup is needed: they are added to *Tag colors*
  once, and cards already tagged with them get highlighted. If you already colored one of these
  tags, your colors stay and the highlight is switched on. If a card has several highlighting
  tags, the first one in the list wins.

## 0.1.6 — 2026-10-14

### Added
- **Filter by tags and boards.** A funnel button in the board header opens a filter row:
  pick tags from those on the board (each with its number of cards) to show only the cards
  that have any of them, and — on boards with linked lists — pick the boards whose cards to
  show. Selected values show as chips with ×; clicking the funnel again resets the filter.
  The filter is not saved to the board file. It can be hidden in *Board header buttons*,
  and the command *Filter cards by tag* opens it from the command palette.
- **Dates as tags.** The new *Date syntax* setting (globally or per board) can write card
  dates as Obsidian tags — `#26-10-14`, or `#26-10-14-13-25-20` with a time — instead of
  `@{…}`. Such dates work like any other: the date picker, time picker, card menu, colours,
  sorting and search. Only one syntax is active at a time; switching does not change files.
  ([#16](https://github.com/akremenetsky/kanban-starlane/issues/16))

### Changed
- With *Tag click action* set to *Search Kanban Board*, clicking a tag adds it to the filter
  (it still searches the board's text when the filter button is turned off).

## 0.1.5 — 2026-10-09

### Changed
- New plugin description in the community plugin directory.

### Fixed
- Text typed into the *Add a card* field was lost when clicking elsewhere on the board. It is
  now saved as a card; an empty field just closes, and Escape still discards the text.

## 0.1.4 — 2026-10-05

### Added
- **List descriptions.** A list can have an optional description, shown under its title in a
  smaller, muted font. Add or edit it from the list menu (*Add description* / *Edit
  description*), by double-clicking it, or when creating a list. It is stored in the board
  file as text right under the list's heading, so it is readable without the plugin.
  Text that was already written under a list's heading is now shown as its description
  instead of being removed on save.

### Fixed
- Cards of several lines showed their service id (such as `^mmwuwm`) at the end of the first
  line; the id is hidden again.
- Tags at the start of a card's second (or later) line were not recognised: no tag badge, tag
  colour or *Move tags to footer*.

## 0.1.3 — 2026-10-04

### Changed
- Fixed the remaining review scanner findings (typing of dates and a sort helper). Nothing
  changes for boards or their files.

## 0.1.2 — 2026-10-03

Clean-up for the review scanner of the community directory (the plugin page listed 1698
issues). Nothing changes for boards or their files.

### Changed
- Requires Obsidian 1.8.7 or newer (was 1.6.2).
- The date picker no longer adds `flatpickr` to every element, list and date in Obsidian, nor
  CSS rules to Obsidian's stylesheet; keyboard navigation uses current browser APIs.
- The UI language is read with Obsidian's `getLanguage()`.
- *New note from card* opens the note with current Obsidian APIs; if the configured note folder
  does not exist, the note is created in the default location.
- An image pasted from the clipboard on desktop is saved through Obsidian's binary API with the
  expected data type.
- Removed unused parts of the bundled date picker and dependency updates past known advisories.

## 0.1.1 — 2026-10-03

Changes made for Obsidian's community plugin review. Nothing changes for boards or their files.

### Changed
- Date picker: built without `innerHTML`, uses Obsidian's `Platform` instead of browser sniffing.
- Styles are set through Obsidian's `setCssStyles` or CSS classes instead of inline assignments.
- Release assets (`main.js`, `manifest.json`, `styles.css`) carry GitHub build attestations.
- Removed unused dependencies and the unused `preact-shim.js`.

## 0.1.0 — 2026-10-02

First version of the fork.

### Changed
- New plugin identity: id `kanban-starlane`, name *Kanban Starlane*. Can be installed next to
  the original Kanban plugin.
- Boards are marked with `kanban-starlane: board` in frontmatter and store settings under
  `%% kanban-starlane:settings`.
- The `Archive` heading and the `**Complete**` marker are always written in English and are
  recognised in any language, so changing Obsidian's language no longer breaks boards.
- Requires Obsidian 1.6.2 or newer.

### Added
- **Linked lanes**: a list can also show the cards of lists on other boards (list menu →
  *Show cards from other boards*). Those cards keep a stripe in their board's color and stay
  in their own board: checking, editing, archiving and moving them changes that board, even
  when it is not open. They can be put in any order among this list's cards; they can only be
  moved to lists that show their board. The card menu names the card's board (*From board: …*) and
  opens it.
- **Card history**: the board records when each card was created, edited, moved to another
  list, checked or unchecked, archived — also for cards changed from another board through
  linked lists (the history is kept in the card's own board). Card menu → *History* lists the
  events and shows since when the card is in its list. Stored in a hidden block at the end of
  the board file; cards get a block id (`^id`) with their first event. Edits within 2 minutes
  count as one; deleting a card deletes its history; dragging it to another board takes the
  history along. Can be turned off (setting *Card history*).
- **Board color** (board settings): the color that marks this board's cards on other boards.
- Commands to migrate from the Kanban plugin: *Convert board from the Kanban plugin*,
  *Convert all boards from the Kanban plugin*, *Import settings from the Kanban plugin*.

### Fixed
- Duplicating a card or a list copied block ids, so two cards had the same `^id`.
- A component could miss a board setting read while the board was still loading.
- Changing two settings within a second saved only the last change.
- Inline metadata (`[key:: value]`) removed from a card in markdown stayed visible until the
  board was reopened.
- "Reset to default" in settings showed the wrong toggle state for header buttons and for
  "Move dates / task data to card footer".
- A board failed to open when a card embedded a missing note with `![alt](Note.md)`.
- The mobile board menu listed "Archive completed cards" twice.
- A second copy of moment.js and Luxon is no longer bundled (smaller `main.js`).
- *New note from card* put the card's date, time and tags into the note's name and replaced
  them with the link, so the card lost its date and tags and showed raw HTML. Now the note is
  named after the card's text only, and the date, time and tags stay on the card.
- The board icon was blank everywhere (tab, ribbon, *New kanban board* in the folder menu,
  *View as board*): the Lucide icon it used no longer exists in Obsidian.
- The global settings page was titled "Kanban Plugin" instead of "Kanban Starlane".
