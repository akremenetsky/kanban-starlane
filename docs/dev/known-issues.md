# Known issues and quirks

Behaviour inherited from obsidian-kanban 2.0.51 that is pinned by tests but probably not
what users expect. Each item is a candidate task; fixing one means updating its test.

| Area | Behaviour | Pinned by |
|---|---|---|
| Card links | A card with several links/embeds keeps only the **last** one as "the card's file" (used for linked metadata and the card menu). | `parse.test.ts` › keeps only the last link/embed |
| Frontmatter | Setting keys written in frontmatter (e.g. `lane-width: 300`) are moved into the settings JSON on the first save. | `parse.test.ts` › moves setting keys found in frontmatter |
| Settings | Board metadata keys are merged with global ones, never replaced. | `stateManager.test.ts` › merges global and board metadata keys |
| Diff/patch | `diffApply` mutates non-plain objects (class instances) on the old state in place. | not yet |
| Drag & drop | Real pointer drags cover card moves, linked lists, list reordering and transfers. External text uses HTML drag events. The edge auto-scroll loop is unit-tested on `ScrollManager` with a fake scroll box. | `scrollManager.test.ts` |
| Drag & drop | Auto-scroll near a board edge is fast (up to 8 px a frame), so on wide boards it is hard to stop one or two lists over. Inherited (upstream #1110, #1166). | — |
| Offline board renames | A rename back to a missing path can omit a metadata change notification. Planning now checks the indexed destination on rename. Another file reusing the path and ID remains indistinguishable from a restore. | `goalOffline.e2e.ts` |
| Secretary handoff | An agent could verify a skill in a background session and leave the user waiting for a greeting. Setup now asks for an interactive handoff or manual steps. The wizard provides a first message but cannot observe external sessions. | `agentKit.test.ts`, `secretary.e2e.ts` |
| Secretary setup | The profile selector updated the prompt but left the same description for every profile. The hint now follows the selected profile and read-only override, including after returning to step one. | `secretary.e2e.ts`, `upgrade.e2e.ts` |
| Planning discovery | Existing installations skipped the welcome tour and had no announcement. A one-time dialog now links to planning and the AI secretary. Obsidian can retain a manually customized ribbon order. | `upgrade.e2e.ts`, `secretary.e2e.ts` |
| Goal review | A change of status could reset the draft to saved values. A score without a reason was silently discarded. Keep draft fields intact, validate the reason and display a zero score explicitly. | `goalReview.e2e.ts` |
| Range goals | The editor filled an absent unit with a translated placeholder. Saving a range without a unit now keeps it absent. | `goalOutcomes.e2e.ts` |
| Weekly goals | Editing a goal could silently replace its week start with the current default. Existing goals now keep their own weeks, including Sunday (0). | `weeklyGoals.e2e.ts` |
| Goal activity | Disabled card history used to contribute old events. Re-enabling history restores the saved evidence without filling gaps. | `goalHistory.e2e.ts` |
| Weekly focus | Obsidian reads the view type during base construction. The weekly view now provides it through a prototype getter so that sidebar styles apply from first render. | `weeklyPane.e2e.ts` |
| Opening | Closing a board right after an edit and reopening it at once can read the file while Obsidian writes it; the empty data makes `setViewData` switch the leaf to markdown. Inherited. | — (seen in `linkedLanes.e2e.ts`, which now waits for the save) |
| Linked lanes | New own cards in a combined lane follow the `self` slots: with *prepend*, a new card takes the first own slot and the other own cards shift one slot. | — |
| Linked lanes | Positions among own cards are stored by count; editing the own lane in markdown can shift linked cards relative to own ones. | — |
| Linked lanes | A linked board edited in a markdown view keeps its unsaved typing only once Obsidian has saved it (≈2 s); a change made from another board before that is dropped with a notice. | `backgroundBoard.test.ts` › keeps a change made on disk |
| Linked lanes | If a linked board or lane is missing, moving cards in that combined lane does not update its stored order (so positions of the missing board's cards are kept for when it comes back). | `linkedDrop.test.ts` › keeps stored positions … not available |
| Linked lanes | Board and list views show linked cards. The table shows own cards. While a whole lane is dragged, its preview shows own cards only. | — |
| Linked lanes | Remembering some positions gives linked cards block ids (`^id`) in their file, even if only this board's order changed. Block ids are not shown on boards. | `linkedDrop.test.ts` › keeps an interleaving … in D1 only |
| Card history | The plugin and standalone commands record changes. Direct Markdown edits produce no events. Cutting and pasting a card to another board loses its history. | `cardHistory.test.ts` › does not record changes read from the file |
| Card history | A history block that cannot be read (bad JSON, wrong shape) is kept as is, and that board records nothing new until it is fixed; a card dragged onto such a board loses its history. | `parse.test.ts` › keeps an unreadable history block |
| Code review | The review scanner is at zero findings except one accepted in `scripts/scanner/accepted.json`: the settings tab does not implement `getSettingDefinitions()` (Obsidian 1.13 settings search), because a non-empty result replaces `display()` and would need the tab rebuilt on the declarative API; the product owner chose to keep the current tab (2026-10-03). The scanner lints with its own tool versions and the newest TypeScript they accept (6.x, where `esModuleInterop` and `strict` default to on), so 0.1.2 shipped 185 findings that the project's TypeScript 5.9 did not show; `lint:scanner` now uses the same versions (`scripts/scanner/package.json`) and `tsconfig.json` sets `strict: false` explicitly. The manual review may still mention `fs` (copying files pasted from the OS clipboard in `dropAndPaste.ts`), vault enumeration (finding boards for linked lanes and migration) and `new Function` (a bundled dependency). | `npm run lint:scanner` |
| Lane description | Lines that start like a list, heading or thematic break are written escaped (`\- one`); the editor shows the backslash the next time the description is edited. A description paragraph that is exactly the Complete marker word (`Complete`, `Выполнено`, …) is read as the marker and turns the list into a Complete list. | `laneDescription.test.ts` |
| Dates | With `@{…}` dates, removing a date or time by editing the file of an open board keeps the old value on the card until the board is reopened: `date`/`time` are generated keys that `diffApply` keeps, and `hydrateItem` only sets them. Tag dates (`date-syntax: tag`) always reassign them. | — (tag dates: `parse.test.ts` › drops the date and time when the file loses them) |
| Dates | Tag dates: the editor triggers edit the tag date of the card around the cursor; in a board open as markdown a card is the unindented list item, so a card whose text contains its own unindented `- ` list is split there. A tag date that touches a code span (`` `x`#26-10-14 ``) is not found by the edit helpers, matching Obsidian, which does not see it as a tag. | `tagDate.test.ts` › findTagDateInCard |
| Card menu | *New note from card* turns the whole text of the first line into one link; dates, times and tags from the middle of the line are moved after the link. Other links in that line are replaced by their text. | `noteFromCard.test.ts` |

Fixed during the fork setup (see `CHANGELOG.md`): lost settings edits within one second,
stale inline metadata after editing an open board, reset buttons showing the wrong state,
duplicated mobile menu item, archive/complete markers depending on the UI language, a board
failing to open when it embeds a missing note with markdown link syntax.
| Card highlight | The table view does not show the *Highlight card* stripe and tint. If *Tag colors* has two entries for one tag, the tag takes the last one's colors and the highlight the first one's. | — |

## Shared card references

A folder or file renamed outside Obsidian while the plugin is closed may leave
an unresolved path. A different file reusing the path and block ID cannot be
distinguished from a restore. A missing or ambiguous card is omitted from
cross-board progress and blocker calculations. Keep the shared note with the
boards when moving or syncing a vault. Interrupted ID assignment can leave
a harmless block ID on one card before a link is committed.

## Resolved recommendation issues

Open views now use the validated ISO expiry instant even for week and ordinal dates.
Dismissing advice no longer hides another source with the same publication time.
Covered by `recommendation.test.ts` and `recommendations.e2e.ts`.

## Resolved duplicate completion

A synchronous change during a Tasks callback could replace a neighboring card
with the completed original. The owning board now checks the revision again before
writing. A malformed repeat used to insert partial results and leave a selected
checkbox. Both cases are covered in `specs/statusRouting.e2e.ts`. With history
disabled, a copied ID could also link the next occurrence to the original card's
dependencies. `statusRouting.test.ts` checks both recurrence orders and manual moves.

Two clicks before the next render could replace the neighboring card after a completion
move. The handler checks the live card identity and mark before invoking Tasks and uses
the current text. Covered by `quickActions.e2e.ts` and `completionRules.test.ts`.

## Stale relation and epic selections

Rereading a board can reuse a runtime card ID when its title stays the same and its
block ID changes. A picker could then link a replacement card. Commands now check both
IDs, reject ambiguous endpoints and skip saves on failure. A rejected promotion keeps
the original size. A card that had no block ID when selected can still receive its
first ID from a timer or edit. A replacement reusing both identities is indistinguishable.
See `metadataTargets.test.ts`, `cardRelations.e2e.ts` and `cardEpics.e2e.ts`.

## Stale list actions

After closing a split, Obsidian can restore a board leaf with just the file path.
The same file can stay loaded, skipping the registration that initializes collapse
flags. Inserting a list then tried to copy a null value. Reapply missing view
settings from the loaded board after restoring the leaf. The insertion test in
`listEditing.e2e.ts` reproduces this with a file-only view state.

An open sort menu could drop a newly added card. A stale title or description
could replace an incoming change. See `listEditing.e2e.ts` for both conflicts,
sorting, insertion and focus across two panes. `laneDescription.e2e.ts` checks
the completion toggle when creating a list with Enter.

A Markdown reorder can leave the same instance ID at a position. The original
heading provides an additional check (`tests/unit/state/lanes.test.ts`). Lists
have no persistent identity. Replacing a list externally with another at the
same position and with the same heading can still be indistinguishable.

## Resolved stale card edits

Removing a date from a menu left open across a move could overwrite the next
card with a copy of the first. A delayed size change could undo a checkbox.
The inline editor used to close before it learned that the board rejected a
stale draft. It now keeps the text available to copy until the editor closes.
See `cardEditing.e2e.ts` for the menu, repeated submissions after a concurrent
Markdown edit, Escape, a fresh edit and history after reload. When Tasks suggestions
are visible, Escape closes the menu first. The next Escape cancels the edit.
`cardEditing.test.ts` covers newer marks, overlapping loads,
callbacks during parsing and block IDs reserved by earlier relations.

## Standalone text edit retries

The board records the actor and operation ID but omits the previous and current
titles. Matching any old edit on the card could misattribute a later replacement
to the earlier request. Check the latest recorded text edit and the live title
together. See `tests/core/edit.test.mjs`. A direct Markdown change leaves no event.

## Resolved standalone creation discrepancies

A block ID at the end of a heading could hide a duplicate list title from the standalone
reader. See `standaloneCreate.test.ts`. A subsequent move or status change could ignore
`card-history: false` in frontmatter. The sequence in `tests/core/create.test.mjs` checks
that all three operations leave the history block untouched.

## Resolved header conflict in Obsidian 1.16.2

The host view now has a `headerButtons` property that shadowed the plugin method.
The plugin uses a distinct method to build its actions. The settings suite verifies
that all seven enabled actions appear once and follow the current board across navigation.

## Resolved duplicate Tasks calls on drop

Same-board drops used separate Tasks calls for the moved card and the next occurrence.
The pointer test in `cardMovement.e2e.ts` numbers responses to detect a mixed pair.

## Resolved manual moves bypassing completion

The card menu, quick actions and table used to skip list completion rules. A repeated
quick action could move a second card. See `moveActions.e2e.ts` in specs and integrations.

## Resolved repeated archive actions

Two deliveries before the next render could archive a neighbor at the same position.
Archive actions now check the captured item or lane ID before saving. The linked case
in `archiveTargets.e2e.ts` also checks the viewing file stays unchanged.

## Resolved stale timer actions

A menu left open through a stop and restart could stop the newer session.
`cardTimers.e2e.ts` reproduces that case and checks linked cards and reloads.
`cardTimer.test.ts` also covers restarts within one second, stale starts,
actions during a pending file load and invalid timestamps. Existing malformed
history entries remain visible to reporting as incomplete evidence.

## Resolved linked drags

Deleting the selected card in Markdown during a drag could move its neighbor when
the pointer was released. A reload can reuse a runtime ID at the old position.
`linkedLanes.e2e.ts` reproduces this on both desktop versions and checks both files.
`linkedDrag.test.ts` also covers a changed target link and a repeated drop.
When a refresh invalidates the selection, start a fresh drag.

A generated position ID could belong to an archived card or a stored reference.
`linkedDrop.test.ts` forces these collisions and checks the assignment when a
recurring task adds a successor during a move.

## Resolved history ID collisions

A list moved to another board could keep duplicate IDs with recording disabled or
with unreadable destination history. A generated ID could also take the ID of a
later arrival. The transfer now reserves all incoming IDs together. If two source
cards share recorded events, moving either one could duplicate a running timer.
The plugin now warns and stops before either write. See `transferHistory.test.ts`
for the archive case and `transferLane.e2e.ts` for both files after closing the views.

When Tasks rebuilt a card without its ID, a new occurrence could claim the same ID
before the original regained it. Core reserves recovered IDs up front, even for cards
that had no previous events. `historyIdentity.test.ts` forces a collision, then
checks the separate creation and completion events.

A card named by `^constructor` could read an inherited JavaScript property as its
event list. History now treats these IDs as ordinary keys and reads only event arrays.
`cardHistory.e2e.ts` checks the empty history and first completion after a reload.

## Resolved duplicate IDs on insertion

With history off, pasted cards could reuse an active or archived ID. The insertion test
in `cardHistory.test.ts` checks collisions within a batch and after reloading.

## Resolved duplicate quick action delivery

The new copy takes the original position. A repeated handler could immediately duplicate
that copy. Check the captured ID before copying or inserting next to a selected card.

## Resolved trailing digits after accepting a time

Obsidian can deliver Enter before updating the suggestion range. The editor now
includes newly typed characters when they continue the selected time. Unrelated
text stays in the card. See the pending input cases in `tagDates.e2e.ts`.

## Resolved lost references after splitting a card

Splitting formerly replaced every item and dropped the original identity.
See `cardCreation.e2e.ts`, `cardHistory.test.ts` and `completionRules.test.ts` for the
saved ID, custom status, history and epic and relation checks.

## Resolved stale deletions and history loss

An open card menu used to delete the card at the old position after another move.
The rendered ID now accompanies card and list deletions. See `deleteTargets.e2e.ts`.
Cleanup also used to discard history for cards already absent after a Markdown edit.
See `deletion.test.ts` for reload and list collapse checks.

## Resolved menu moves, list drops and external text

An open menu could move a neighbor after a reorder. In a combined list the menu
also interpreted the owner position a second time, sometimes hiding the send
action. See `menuMoves.e2e.ts` and `linkedMove.test.ts`.

Replacing a list in Markdown mid-drag used to move the replacement. A short
collapse array could also acquire a JSON null on reorder. See `laneMovement.e2e.ts`.
External text could claim another card's block ID with history disabled. See
`externalDrop.e2e.ts` and `externalDrop.test.ts`.

A transfer could remove the source during prerender of a newer revision. The
destination copy can already be on disk. Keep the original and follow the
existing interrupted transfer checks. See `linkedPersistence.test.ts`.

## Archive cap

A zero limit historically kept the full archive. Keep that behavior for existing
boards. A positive whole number keeps the last entries in file order, which can
discard newly archived whole lists because those are prepended. See
`tests/core/archive.test.mjs` and `archiveTargets.e2e.ts`.

## Standalone footer order

Writing an event on a hand-edited board with a relations block before history
could join two comment markers. Replace history in its original position and
reject repeated settings blocks before an edit. See `standaloneArchive.test.mjs`.
