# Archive

Archiving a card removes it from the board without deleting it — `Ctrl`/`Cmd`-clicking a card's
checkbox archives it, as does the **Archive** entry in its `⋮` menu, or **Archive completed
cards** in the board's `⋮` menu (also available as a command palette command).

## Viewing the archive

The archive is only visible in markdown mode. Toggle to it with the command palette command
`Toggle between Kanban and markdown mode`:

![Toggling to markdown view](../assets/archive-toggle-markdown.png)

Archived cards are listed under an `## Archive` heading at the bottom of the file:

![The archive section in markdown](../assets/archive-markdown-view.png)

Run `Toggle between Kanban and markdown mode` again to return to the board.

## Completion and archiving

Open board settings and find **Keep archived tasks open**. Before changing it,
check how many archived cards are unfinished, how many epics would show less
progress and how many cards would gain a **Blocked** indicator. A card already
blocked by another open dependency does not add to this last number.

The option is off by default. Enable it on the owning board to keep unfinished
archived members in the epic total without counting them as done. For example,
four completed members out of ten still show **4 / 10** when three unfinished
members go into the archive. Their dependencies remain active. Switching back
restores the original counting rule.

Archiving by itself never records a completion in today's plan or a qualifying
goal event. Changing the switch leaves checkboxes and history intact.

## Restore with the optional local tools

Use the [experimental CLI or MCP tools](../automation/tools.md) on an isolated copy. Close Obsidian
before using `archive` or `restore`. Both work on one ordinary card with a
unique block ID. Choose the destination list on the same board when restoring.
The card goes to the top with its original checkbox, even in a list that
automatically completes incoming cards. [Card history](card-history.md)
shows both actions when recording is on.

## Archive settings

By default the archive grows without limit. You can cap its size, and control whether archived
cards get a timestamp — see [Archive settings](../settings/archive.md).
