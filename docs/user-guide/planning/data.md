# Planning data and recovery

Planning stores goals, weekly outcomes, daily snapshots and reviews in
`Planning.md` in the folder you chose during setup. The default location is
`Starlane/Planning.md`. Your cards stay in their original board notes.

## Keep your plan and boards together

Back up the planning note with your vault and keep its structured block intact.
Avoid simultaneous edits from another device or a standalone tool. If a
concurrent change prevents saving, reopen the current note and check it before
retrying.

Planning uses the original board path and a Markdown block ID to identify each
card. Choosing a card can add an ID to its board. Two cards on different boards
can share an ID. On the same board the ID must identify exactly one card.

Use board view to [link cards to goals](goals.md#link-cards-and-epics).
If planning actions are hidden, check [Planning settings](../settings/planning.md).
Hiding these actions leaves your plan and the Planning tab available.

## A card is unavailable

An archived or unavailable card has a disabled checkbox in Planning. Check its
board for an archive entry, a missing card or a duplicate block ID. Starlane
cannot identify a moved card by title alone. History left behind without a
unique matching card contributes no goal activity.

Renaming a loaded board in Obsidian updates planning references. If a board
disappears, restoring it at the same path with the same card block ID reconnects
the task. Avoid reusing both identifiers for unrelated work.

If you renamed the board while Starlane was off, the plan keeps the old path.
Check that the old path is free before restoring the original name. Once
Planning reconnects, rename the loaded board again with Starlane running.

## Repair links after moving a card

A move or rename can succeed while the planning note fails to save.
**Retry planning links** updates the plan only. It does not move cards again.

1. Check the source and destination boards. If the card appears twice, use
   [Recover interrupted transfer](../guide/linked-lists.md#recover-an-interrupted-transfer)
   first. A missing or replaced board can prevent recovery.
2. Open **Planning** on the device where you moved the card. Check the source
   and destination in the notice. If another file occupies a rename path,
   inspect both files and repair ambiguous links manually.
3. Check `Planning.md`. If the note is damaged, restore its planning block
   from a backup before retrying.
4. Select **Retry planning links**. Starlane rereads the current note and
   applies renames and moves in order, keeping changes to your text and
   weekly outcomes. If you already fixed the note manually, retry to clear
   completed entries.

The retry list belongs to this device, vault and planning folder. It survives
a restart. Clearing local app data can erase it. If Obsidian reports that
recovery storage is unavailable, retry before closing the plugin. A crash
during the board move itself may leave no entry. In that case, check both
board files and the plan manually.

## A checkbox changes more than expected

Check these options on the board that owns the card. Both are off by default
and leave existing timestamps and WIP limits unchanged.

- **Move completed cards to** offers uniquely named lists marked complete.
  Reopening the card keeps it in place.
- **Keep archived tasks open** counts unfinished archived members as unfinished
  and keeps their dependencies active. See [Archive](../guide/archive.md#completion-and-archiving).

For a repeating task, the completed card keeps its links and moves to the
configured list on its own board. The next occurrence stays in the original
list. If another action changes the board while Tasks processes the checkbox,
check the updated card before trying again.

When you save custom statuses in Tasks, Starlane updates open boards and
today's plan. A mark newly classified as DONE can unblock other cards and
make an existing qualifying event count. Switching it back can reopen today's
work. The board file and recorded event times stay unchanged.
