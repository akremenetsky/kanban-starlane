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

## Archive settings

By default the archive grows without limit. You can cap its size, and control whether archived
cards get a timestamp — see [Archive settings](../settings/archive.md).
