# Architecture

Kanban Starlane is an Obsidian plugin that shows specially marked markdown notes as Kanban
boards. **The markdown file is the source of truth.** The plugin parses it into an
in-memory `Board`, renders the board with Preact, and writes the whole file back after
every change.

```
 markdown file ──parse──▶ Board (immutable tree) ──render──▶ Preact UI
      ▲                        │   ▲                             │
      └──────serialize─────────┘   └──── boardModifiers ◀────────┘ user actions
```

## Layers

Dependencies point downwards. A module must not import from a layer above it.

| Layer | Directory | Responsibility |
|---|---|---|
| Entry | `src/main.ts` | Re-exports the plugin class (esbuild entry point) |
| Plugin | `src/plugin/` | Lifecycle, view/state registries, commands, menus, vault events, workspace monkey patches, migration |
| View | `src/view/` | `KanbanView` (Obsidian `TextFileView`), the Preact root per window (`DragDropApp`), markdown link/hover events |
| UI | `src/components/`, `src/settings/*.tsx` | Preact components for board, lanes, cards, table/list views, editors |
| Drag & drop | `src/dnd/` | Self-contained DnD engine (hitboxes, sorting, auto-scroll, overlay) |
| State | `src/state/` | `StateManager` (one per open file), `boardModifiers` (all board edits), settings resolution |
| Settings | `src/settings/` | Setting keys/types, defaults, settings UI (tab + board modal) |
| Format | `src/parsers/` | markdown ⇄ `Board`, markers, legacy migration, linked-note metadata, search text |
| Integrations | `src/integrations/` | Everything that reads other plugins or Obsidian internals: Tasks, Dataview, Daily notes, Templates/Templater, vault config |
| Model | `src/model/` | `Board`/`Lane`/`Item` types, value formatting |
| Shared | `src/shared/`, `src/constants.ts`, `src/lang/` | Pure helpers, ids, diff/patch, identifiers, i18n |

Parsers take the `StateManager` as their context (for settings, `app` and the file). This
is the one intentional upward reference; do not add new ones.

## Data model (`src/model/types.ts`)

Everything the DnD engine can move is a `Nestable`: `{ id, type, accepts, data, children }`.

- `Board` — `data`: settings, frontmatter, archive (`Item[]`), errors. `children`: lanes.
- `Lane` — `data`: `title`, `maxItems` (WIP limit), `shouldMarkItemsComplete`, sort. `children`: items.
- `Item` (card) — `data`: `titleRaw` (markdown as in the file), `title` (preprocessed for
  rendering), `checked`/`checkChar`, `blockId`, and `metadata` (dates, tags, linked file and
  its metadata, inline fields).

Ids are generated at parse time and **are not stored in the file**. A re-parse keeps the
ids of unchanged entities (see *Re-parsing* below) so Preact keeps DOM and editor state.

Boards are immutable: every edit builds a new tree (`immutability-helper`, `dnd/util/data.ts`).

## Lifecycle of an open board

1. **Opening.** `plugin/workspacePatches.ts` patches `WorkspaceLeaf.setViewState`: a markdown
   file whose frontmatter has `kanban-starlane:` opens as view type `kanban-starlane` unless
   the user switched that leaf to markdown (`plugin.kanbanFileModes`).
2. **Loading.** Obsidian calls `KanbanView.setViewData(md)` → `plugin.addView()`.
   There is **one `StateManager` per file**, shared by every view of that file
   (split panes, pop-out windows). The first view parses; later views reuse the state.
3. **Parsing** (`parsers/ListFormat.mdToBoard`):
   `parseMarkdown` (frontmatter + settings footer + mdast with custom micromark extensions
   for dates, times, tags, wikilinks, block ids) → `astToUnhydratedBoard` (headings → lanes,
   lists → cards) → `hydrate` (moment dates, resolved files, search text).
4. **Pre-rendering.** `KanbanView.prerender` renders each card's markdown with Obsidian's
   renderer off-screen (`BasicMarkdownRenderer`, queued in batches) before the board is shown.
5. **Rendering.** Each window has one Preact root (`view/DragDropApp.tsx`) mounted on
   `document.body`; every `KanbanView` is rendered into its `contentEl` through a portal.
   One root per window lets cards be dragged between boards.
6. **Editing.** Components call `boardModifiers` (`state/boardModifiers.ts`) →
   `stateManager.setState(newBoard)` → `boardToMd` → `view.requestSaveToDisk` → Obsidian saves.
   Only the *primary* view of a file writes to disk (boards loaded without a view save
   themselves — see *Linked lanes and background boards* below).
7. **External changes.** When the file changes on disk, Obsidian calls `setViewData` again and
   the board is re-parsed. When a note that cards link to changes, `plugin/vaultEvents.ts`
   re-parses boards so linked metadata stays current.

### Re-parsing

`mdToBoard` with an existing state diffs the old and the new tree (`shared/patch.ts`),
ignoring generated keys (`id`, parsed dates, ...), applies the patch to the old state and
re-hydrates only the entities whose content changed. This keeps ids stable.

## Linked lanes and background boards

A lane can show the cards of lanes on other boards (`linked-lanes` setting, see
`board-format.md`). The pieces:

- **Background boards.** `plugin.retainBoard(file)` returns the file's `StateManager`
  whether or not a view has it open, loading it from the vault if needed; `release()` ends
  the use. Without a view a manager saves with `vault.process`, and only if the file still
  holds what it last read or wrote (otherwise the change on disk wins and a notice says the
  edit was not saved). It re-parses on the vault `modify` event (`applyExternalChange`),
  ignoring events of its own pending writes. When a view opens the file
  it attaches to the same manager, re-parses the view's data and takes over saving. One
  manager per file still holds, so a board edited from two places cannot diverge.
- **Order.** `state/linkedLanes.ts` takes a snapshot of each available source for
  the requested lanes. Core `linkedLanes.ts` resolves file and heading pairs, merges
  own slots and linked references in file order, and follows renames. It also
  removes a departing own card's slot during a transfer or its recovery.
- **Drops.** Core `linkedDrop.ts` converts visible positions to owning file paths.
  It simulates the move and checks that the proposed order can reproduce the drop.
  The host supplies reserved IDs and an allocator per file. An unavailable source
  leaves the saved order intact. `state/linkedDrop.ts` applies IDs by runtime
  identity after Tasks has resolved any new occurrence.
- **Drag lifetime.** `view/linkedDrop.ts` limits targets to lanes showing the card's
  board. It captures the card object, owner path and link settings at drag start.
  Each drop consumes this selection once and rechecks it after the animation,
  before any completion rules, order changes or writes.
- **UI** (`components/linkedLanes.tsx`): `useLinkedBoards` retains the linked boards of the
  open board and provides `LinkedLanesContext`. A linked card is rendered inside
  `LinkedBoardProvider` (its board's `stateManager`/`boardModifiers`) and an
  `ExplicitPathContext` with its path in its board, so every card action edits its own
  file. Own cards in a combined lane also get an explicit path.
- **Renames** (`plugin/linkedBoards.ts`): renaming a board file or (through the plugin) a
  lane updates the `linked-lanes` of every board that links to it.

## Search and filter

Both only hide cards; nothing is written. `Kanban.tsx` keeps the text query and the
tag/board filter (`state/boardFilter.ts`) as view state, and `useSearchValue`
(`components/helpers.ts`) turns them into `SearchContext`: the visible `items` and `lanes`
and `isFiltering`. Hidden cards keep their real index, so drag and drop works while
filtering. The table filters its rows by the filter's tags itself. The header button
(`show-filter`) and tag clicks talk to the component through `view.emitter`
(`toggleFilter`, `openFilter`, `filterTag`).

## Card history

`StateManager.prepareEdit` compares the owning board before and after a plugin edit
when recording is enabled. File reloads skip this step. Menus, drag and drop, linked
lanes and background boards follow the same path. The adapter in `state/cardHistory.ts`
supplies placements from active lists and the archive, one timestamp and the ID allocator.
It applies the returned block ID changes and history in one board update. Reference cleanup
runs after this step so it can see restored IDs.

Core `matchHistoryCards` matches surviving instances first. Remaining cards can claim
an unused prior placement by block ID. An original card keeps its ID even when a copy
appears earlier or Tasks rebuilds the original without that ID. Core `recordCardHistory`
reserves all surviving IDs and stored references before allocating any new ones. It
returns no change for unreadable history or a comparison with no events or ID repairs.

For cross-board moves, `state/linkedMove.ts` calls core `hasSharedCardHistory`
before preparing either board. A selected ID with events must identify just one
source card across active lists and the archive. The menu and drag paths share
`transferBoardCard` for single cards, including Tasks recurrence. Core
`insertPreparedCards` keeps the IDs assigned during transfer. Both normal removal
and journal recovery call `deleteEntry` with the optional recurring successor. A list drag
sends the whole list to the same core `prepareCardTransfer` operation in one batch.
The host supplies destination reservations, recording preference, time and allocator.
The core reserves IDs of later arrivals before resolving collisions. When the
destination records history, previous events and one move event replace a creation
event for each arrival. The host coordinates both saves and recovery.
Check both managers again after staging the journal and after the destination
save. A pending Markdown load blocks removal even while the previous snapshot
is still visible.
`parsers/history.ts` owns the Markdown block. The card menu opens
`components/Item/CardHistoryModal.ts`.

## Card timers

Core `planning/timers.ts` accepts an explicit start or stop and the timestamp supplied
by the host. It checks the live card across active lists and the archive, the recording
preference and the readable history block. The same timestamp parser and interval
rules serve both writes and reports. A first start can reserve a new ID after
validation. Repeated commands and rejected changes leave the board untouched.

`state/cardTimer.ts` applies the ID and history together. The card menu captures
the latest timer event when opened. Quick actions share the footer control when it
exists. A changed timer event invalidates the old action, including a restart within
the same second. The footer clock runs in the board window and writes no events
on its ticks. Linked cards use their owning board's history.

## Card zones

Layout and order of features: [card-roadmap.md](card-roadmap.md). Code:
`components/Item/zones/`. A card has an optional header (above the title) and footer (below
the metadata table), each one line of **chips**. A feature adds a `ChipSource` to
`chipSources` in `zones/sources.ts`; `useCardChips` calls every source during render (so a
source may use hooks like `stateManager.useSetting`, and is named `use…` for the hook lint
rule; the list is static, keeping hook order fixed) and `layoutChips` splits the chips by
zone and sorts them by `order`. A chip shows an icon and a `label`, or `content` with its own
click targets (the date chip renders `DateAndTime` with its date and time pickers). A zone without
chips renders nothing, so a card without data has the same DOM as before. A chip with a
`popover` is a button (`data-ignore-drag`, so clicking it never starts a drag) that opens
`ChipPopover`: a portal into the body of the chip's own window (lanes do not clip it,
pop-outs work), positioned by `placePopover`, closed by Escape, an outside pointer down or
a scroll. It is placed once, when it opens. Being outside the board root, popover content
gets no board/card CSS variables and no styles nested under `.kanban-starlane`: style it with
top-level selectors. The table view renders its own cells and has no zones.

The row measures its intrinsic chip widths and the +N button with a ResizeObserver from its own window. Lower-priority chips stay measurable but hidden while the overflow popover exposes their actions. Blocking state, dates and timers take priority over counts.

## Card relations

Core `relations.ts` stores each relation once, indexes both directions, evaluates active
blockers and can test whether a proposed `blocks` edge closes a directed cycle. The plugin
keeps cycles editable. `state/cardRelations.ts` supplies the owning board's placements and
completion policy. `parsers/relations.ts` shares the JSON codec with history.

Relations and epics resolve selections through core `cardIdentity.ts`. Match the runtime
ID and any previously observed block ID. Include the archive when checking uniqueness.
`state/cardHistory.ts` reserves IDs named by cards and stored metadata, then assigns
missing IDs provisionally. A rejected operation discards the provisional board.

[Deletion cleanup](#deletion-and-reference-cleanup) covers both sides of a relation.
`resolveRelations` reads from an index built once per board state (a `WeakMap` cache).
UI: `zones/relationsChip.tsx`. A card's chips depend on other cards (a blocker checked, a
relation added from the other side), so the chip source subscribes to the board's state
(`stateReceivers`) and re-renders only when the card's resolved relations change. Every card
has `data-card-id` (its instance id), used to scroll to a related card.

## Epics

Core `epics.ts` resolves membership, applies changes, selects colours and totals member
counts and size weights. The picker and card menu pass the expected parent ID, or
`null` for a card without a parent. Core checks it before moving a member, removing
it or promoting it to an epic. `state/cardEpics.ts` supplies the owning board's Tasks and archive
classification. `boardModifiers.ts` commits size removal and promotion together.
`parsers/epics.ts` reads and writes the existing JSON block.
[Deletion cleanup](#deletion-and-reference-cleanup) covers epic cards and members. The epic index (epic by
id, member → epic) is built once per board state. UI: `zones/epicChip.tsx` (member chip
`epic`, epic card chips `epic-card` and `epic-progress`), menu items in
`components/Item/epicActions.ts`; the card picker shared with relations is
`components/Item/cardPicker.ts`. Chips that depend on other cards subscribe to the board with
`zones/useBoardSelector.ts`. The epic card's content wrapper gets `item-epic` and the
`--kanban-starlane__epic-color` variable (top band). `LaneSizeTotal` and the size chip skip epics.

### Cross-board links

The core modules `crossBoardCards.ts` and `crossBoardNote.ts` validate, update and
encode [shared references](board-format.md#links-between-boards). They have no
Obsidian dependency. The Obsidian adapter owns the following steps.

1. The card picker holds a temporary `retainBoard` reference until the selection
   completes or is cancelled. `boardModifiers` forwards both managers and the
   selected card instances to `plugin/cardLinks.ts`.
2. Check the exact current files, the selected instances and block IDs. Persist
   any missing IDs before creating the link. A failed later write can leave
   an assigned ID, never a link to an unconfirmed new ID. There is no atomic
   transaction across the three notes.
3. `CardLinkStore` compares the note identity and original Markdown in
   `Vault.process`. `CardLinks` serializes changes and vault notifications.
   `CardLinkBoards` retains one manager for each participating board, releasing
   it when the file or the last reference disappears or the plugin unloads.
   `state/crossBoardIndex.ts` projects both directions onto live board snapshots.
   Updates notify subscribers without serializing derived data into a board.
4. Classify a blocker or member using its own board's archive and Tasks rules.
   Weight members using the epic owner's settings. A direct planning goal wins
   over one inherited from the epic on another board.
5. After both transfer writes, retarget the shared links before clearing the
   transfer journal. Recovery repeats this step safely. Local references retain
   their existing cleanup rules. The CLI and MCP do not edit the shared note.

## Quick action panel

`components/Item/QuickActions.tsx`, setting `quick-actions` (fixed order `QUICK_ACTIONS` in
`settings/types.ts`). Actions shared with the card menu and checkbox live in
`components/Item/cardActions.ts`. The panel is the first child of the card's content wrapper
(absolutely positioned, so the title stays the last child when nothing follows it) and is
transparent until the card is hovered or focused; it stays clickable, which e2e tests rely
on. Its `⋮` keeps the `item-postfix-button` class. On `Platform.isMobile`, in static (drag
preview) cards and while editing, the card renders the old `ItemMenuButton` instead. For a
linked card the action set comes from the viewed board (`viewStateManager` on `KanbanContext`,
not overridden by `LinkedBoardProvider`). `laneCount` on the context re-renders the memoized
cards when lists are added or removed.

## Settings

Three layers, resolved per key in `state/compileSettings.ts`:

1. **Board** — JSON in the settings footer of the file, plus setting keys found in frontmatter.
2. **Global** — plugin `data.json` (settings tab).
3. **Defaults** — `compileSettings` and `settings/defaults.ts`.

`stateManager.getSetting(key)` reads the compiled value; `useSetting(key)` subscribes a
component. Changing a key listed in `shouldRefreshBoard` (`settings/types.ts`) re-parses every card.

## Drag and drop (`src/dnd/`)

A custom engine (not a library):

- `DndManager` (per window) owns the `DragManager` (pointer events, hit testing with
  `box-intersect`), and the maps of hitbox and scroll entities.
- `EntityManager` registers each `Droppable`/`Sortable` DOM node as an `Entity` with a
  path (`[laneIndex, itemIndex]`) and a scope id (`<leafId>:::<filePath>`).
- `SortManager` moves siblings out of the way and shows placeholders; `ScrollManager`
  auto-scrolls; `DragOverlay` renders the dragged clone.
- `view/DragDropApp.tsx` resolves the participating views and passes selections to
  the state adapters for cards, lists and external text. The drop path describes
  the slot **before** removal. Core `moveCard` and `moveLane` adjust same-parent
  positions and reject invalid slots. The engine does not edit the board.

## Obsidian specifics that bite

- **Pop-out windows.** Use `activeWindow`/`win.setTimeout`, `getParentWindow(el)`, never the
  global `window`/`document` for timers or DOM created for a board. esbuild rewrites timer
  calls inside `node_modules` for the same reason.
- **No global `app`.** Always use `plugin.app`, `view.app` or `stateManager.app`
  (enforced by ESLint).
- **Preact, not React.** `react`/`react-dom` are aliased to `preact/compat`.
- **Internal APIs** (`app.plugins`, `vault.getConfig`, `embedRegistry`, `commands`) are
  used in a few places and wrapped in `src/integrations/` or `plugin/workspacePatches.ts`.
  They can break on Obsidian updates — the e2e suite runs on the minimum and a pinned
  version, plus a daily run on the latest one (see `docs/dev/testing.md`).
- **CSS**: every class is prefixed `kanban-starlane__` via `c('name')`.

## Independent core

The private npm workspace `packages/core` builds as ESM with TypeScript's ES2022 library
and no host types. The plugin imports source modules so its esbuild bundle remains self-contained
even before a standalone build. The block ID tokenizer, card-size tags, estimates, completion-on-move policy and the
lossless JSON block codec are shared. Obsidian resolves Tasks statuses and supplies file access.
`npm run test:core` builds and runs the package in plain Node without the Vitest host shims.
It runs as part of `npm run check`. See the [roadmap](planning-roadmap.md).

### Card moves and history

Core `moveCard` takes positions before removal. Reordering keeps status intact. On a lane change,
the owning manager resolves Tasks once and supplies both the moved card and any successor.
Automatic routing passes the already resolved card. Core `menuMoveSlot` checks the
original text, status and identity before selecting a live edge. Combined lists supply
the owner path once. `linkedMenuLane` checks the current link and unique destination
against the selected file, heading and runtime ID.
Both adapters use `cardEvents` for matched snapshots. Core `recordCardHistory` uses
`appendCardEvent` to combine consecutive edits. The standalone adapter attaches
the actor and stores the operation ID on the event for the requested action.

### Editing card text

The editor keeps its original item while other views can update the board. Menus and
pickers pass the rendered item to `editItemText`. Core `editCardText` checks the position,
instance ID, prior text and any existing block ID before running a nested Tasks action
or invoking the host parser. Parse against the current card to retain status changes
and IDs assigned by a timer or relation. Copy only the affected list and card.

Both Enter and the mobile submit button check the result before closing CodeMirror.
An applied edit or an identical draft on the same card closes the editor. A conflict
leaves the editor focused with its original comparison text, so another attempt
cannot silently overwrite a newer edit. Escape discards the in-memory draft.

The owning manager rejects text edits while rendering an incoming file revision.
A change to the board or its Markdown during a host callback invalidates the result.
Only the latest pending load can publish its board. Background writes retain their
existing revision check in `vault.process`.

For an offline `edit`, `prepareTextEdit` checks both titles and resolves one
canonical single-line card by its block ID. It compares the exact original row,
replaces it in place and parses the result again. Verify that the new row still
belongs to the same list and that the other cards and their IDs are unchanged.
Use `cardEvents` for the edit and keep its operation ID separate from UI edits.
See [the request and retry rules](standalone.md#edit-one-card).

### Adding and editing lists

The core operations in `lanes.ts` append at the current end or insert relative to a
rendered list. Check the position, instance ID and original title before using a
menu action. The Markdown diff can reuse a position's ID across external changes.
`updateLane` applies only the edited fields to the live list. A heading and its
WIP limit form one edit. The adapter maintains each view's collapse positions,
updates the completion destination and linked sources, and announces a successful
rename once. The originating pane's ID is transient and never written to Markdown.

`LaneEditor` captures the opening value and callback for Enter, mobile submit and
outside clicks on descriptions. A conflicting submit leaves the draft open. Sort
comparators run on a copy of the current cards. The core accepts only permutations
of those cards. A direction-only change stays in memory.

For a list drag, `view/linkedDrop.ts` captures the immutable lane, including when
collapsed, and consumes it once after the animation. Core `moveLane` interprets
pre-removal slots. Cross-board transfers use `insertLaneAt` and `deleteEntry`.
The adapter in `state/laneMovement.ts` maps each pane's collapse flags by lane ID.
A missing flag means expanded. Preparing a journal entry leaves all panes untouched.

### Creation, duplication and splitting

Core `reservedBlockIds` combines the IDs in use with references from history, relations and
epics. Both readers use the same metadata validators. Core `insertCards` reserves IDs across
a batch. External text drops use `state/externalDrop.ts` to resolve the visible
slot, parse the batch and ask Tasks about completion before a single insertion.
The plugin can allocate fresh IDs. Standalone creation rejects collisions and
checks the saved Markdown layout against the expected insertion before staging a write.
`duplicateEntry` copies a card or list before the original
and clears copied block IDs. `splitCard` edits the first line through the host parser,
then inserts the remaining lines as open cards. History observes one edit and new cards.

### Deletion and reference cleanup

Core `deleteEntry` removes a card or a list by position and instance ID. The plugin
updates the collapse order. For every saved plugin edit, including a transfer,
`StateManager.prepareEdit` calls `pruneCardReferences` after assigning IDs and recording
events. The core removes references only to block IDs that disappeared during the edit.
It counts archived cards as present and retains references already missing after external
Markdown edits. Unreadable blocks are protected independently. Disabling history keeps
existing history intact while relation and epic cleanup continue.

### Archiving and restoration

Core `archiveCards` appends individual and completed cards and prepends whole lists.
The host supplies Tasks status classification, date formatting and list collapse state.
UI actions pass the rendered ID to protect neighbors against delayed delivery.
When an open board exceeds its positive archive limit, `limitArchive` keeps the
last entries in file order. Zero keeps the legacy unlimited behavior.

`restoreCard` accepts an owning board snapshot, a block ID or live instance ID, and a
destination lane ID and slot. It returns replacement collections only for an unambiguous
match. Keep archive dates as part of the text. Restoring into a completing lane preserves
the original mark. The caller owns history comparison and persistence.

For standalone `archive` and `restore`, `archiveLayout.ts` splices one original
Markdown row with its continuations, then compares the parsed result with
`archiveCards` or `restoreCard`. The owner, card, action and revision come from
the authorized command. Restore approval includes the exact destination.
`standaloneArchive.ts` rejects any resulting archive that `limitArchive` would
truncate on reopening. It compares placements with `cardEvents` and records
one attributed event when history is enabled. Both commands use the existing
single-file journal. The desktop has an archive action. Restoration is available
through the optional tools.

### Complete and reopen

Checkboxes, quick actions and Planning call the owning board's `toggleCardDone`
modifier. Core `applyCardStatus` validates the position, runtime ID, previously known
block ID and prior mark before asking the host to resolve the live text. The plugin
adapter in `state/completion.ts` calls Tasks once and parses its result. A nested
toggle of the same card is ignored. The adapter discards results if a participating
board changes during resolution.

Core `statusOccurrences` preserves the original card's identity and strips copied
block IDs from new occurrences, including on manual moves with recording disabled.
`statusTransition` selects a unique completing destination on entry into DONE.
Only the original moves there. A manual lane change uses its chosen destination.
The usual history comparison records all changes from one edit at the same time.
The plugin and standalone adapter share `statusMark`, `statusTransition` and
`statusEvent`. Only the standalone adapter adds agent attribution and retry IDs.

The CLI and MCP pass a trusted policy, board snapshot, typed command and clock to
`prepareWriteCommand` for creation, text edits, moves, archive operations and status changes.
Recurrence and custom marks require the host. The adapter checks the grant and revision again before replacing
a changed file. Only a matching recorded event can acknowledge a stale retry.
See [local commands](standalone.md) for the result contract and storage limits.

### Interrupted standalone writes

A single board lock also journals the before and after revisions. The CLI and MCP
use the same storage code. An optional session writer carries the journal token
while it excludes other cooperating writers across the vault. A cooperating
writer holds open handles and verifies ownership before cleanup.

Recovery runs in a separate local process. While the journal still excludes
ordinary writes, a second exclusive reservation serializes recovery attempts.
The operator inspects the current revision and passes the journal token to release
verified artifacts. Release never applies an edit. Replaying a pending command
uses the usual authorization and revision checks. A committed operation without
history still rejects the old revision. See the [operator procedure](standalone.md#inspect-an-interrupted-write).
