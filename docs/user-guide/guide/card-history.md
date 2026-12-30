# Card history

Kanban Starlane keeps a history of what happened to each card: when it was created, edited,
moved between lists, checked or unchecked, archived or restored. This also works for cards
shown through [linked lists](linked-lists.md) — their history stays with the card's own board.

## Viewing a card's history

Right-click a card, or open its `⋮` menu, and choose **History**.

![The card history window](../assets/card-history-modal.png)

The window opens with a summary — how long the card has been in its current list — followed by
every recorded event, newest first:

- Starts and stops of [card timers](timers.md)
- **Created in list "…"**
- **Edited**
- **Moved: "From" → "To"** (or **Moved from board "…": "From" → "To"** for a card that came from
  another board through a linked list)
- **Marked as done** / **Marked as not done**
- **Archived from list "…"** / **Restored from archive to list "…"**

Changes made with the optional [CLI or MCP tools](../automation/tools.md) show the name configured for
the tool. After a card returns from the archive, you can see who archived it,
who restored it and which lists they used. Retrying a recorded command leaves
its entry unchanged.

An edit appears as **Edited**. History omits the text of the change. If you
edit a card several times with less than two minutes between edits, History shows
one entry with the latest time. A different author or an intervening action, such
as starting a timer, begins a new entry.

## What's not recorded

- Editing the board's **Markdown** directly leaves no event. The plugin can't tell who
  made a text edit or when.
- Deleting a card while recording is on deletes its history along with it.

## Moving cards between boards

A card's history, including a running timer, moves with it when the receiving
board has history enabled and can read its history block. Check the receiving
board before moving cards. If recording is off or the block is damaged, the
receiving board won't save the incoming history.

If two cards on the source board share a block ID and its history, the plugin
stops the entire move and leaves both files unchanged. Open the source board
as Markdown and look for the repeated ID, such as `^write1`. Check the archive
too. Keep the ID on the card that owns the history and remove the duplicate
ID from the other card. Save the board and try the move again.

## Turning it off

History is on by default. Turn it off in [settings](../settings/general.md#card-history) if you
don't want cards tracked — this stops recording new events but keeps whatever history a card
already has.
