# Card history

Kanban Starlane keeps a history of what happened to each card: when it was created, edited,
moved between lists, checked or unchecked, archived or restored. This also works for cards
shown through [linked lists](linked-lists.md) — their history stays with the card's own board.

## Viewing a card's history

Right-click a card, or open its `⋮` menu, and choose **History**.

![The card history window](../assets/card-history-modal.png)

The window opens with a summary — how long the card has been in its current list — followed by
every recorded event, newest first:

- **Created in list "…"**
- **Edited**
- **Moved: "From" → "To"** (or **Moved from board "…": "From" → "To"** for a card that came from
  another board through a linked list)
- **Marked as done** / **Marked as not done**
- **Archived from list "…"** / **Restored from archive to list "…"**

When the optional CLI or MCP tools create or edit a card, **Created in list** and
**Edited** show the name configured for the tool. Each saved command has its own
entry. Retrying the same command leaves that entry unchanged.

An edit appears as **Edited**. History omits the text of the change. If you
edit a card several times with less than two minutes between edits, History shows
one entry with the latest time. A different author or an intervening action, such
as starting a timer, begins a new entry.

## What's not recorded

- Editing the board's **Markdown** directly leaves no event. The plugin can't tell who
  made a text edit or when.
- Deleting a card deletes its history along with it. Dragging a card to another board keeps its
  history and moves it there too.

## Turning it off

History is on by default. Turn it off in [settings](../settings/general.md#card-history) if you
don't want cards tracked — this stops recording new events but keeps whatever history a card
already has.
