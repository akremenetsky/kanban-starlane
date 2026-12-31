# Creating a board

Create a small project called *Atlas launch*. You can follow this example
without setting up a planner or an assistant.

## Create the note

**Right-click a folder** in the file explorer and choose **New Kanban board**.

![Creating a board from the folder context menu](../assets/create-board-folder-menu.png)

Name the board *Atlas launch*. You can now [add your first cards](#try-a-workflow).

## Other ways to start

**Run the command palette command** `Create new board`. This creates a board at the root of
your vault.

![Creating a board from the command palette](../assets/create-board-command-palette.png)

**Convert an empty note** with the command palette command `Convert empty note to Kanban`.

![Converting an empty note to a board](../assets/create-board-convert-empty-note.png)

## Try a workflow

1. Choose **Add a list** and name it *Up next*. Add *In progress* and *Done*.
   When creating *Done*, turn on **Mark cards in this list as complete**.
2. In *Up next*, choose **Add a card**. Type `Cache map tiles` and press
   `Enter`. Add `Save routes offline` and `Test airplane mode` the same way.
3. Drag *Cache map tiles* into *In progress*, then into *Done*. Moving it
   into the completing list checks it. Drag it back to reopen it.
4. Double-click the *In progress* heading and rename it to `In progress (2)`.
   You now have a [work-in-progress limit](../guide/cards-and-lists.md#wip-limits).
   The counter warns you when you exceed it.

Next, [group these tasks into an epic](../projects/epics.md) or
[choose them for a weekly outcome](../guide/planning.md#start-with-one-outcome).

## What a board looks like on disk

A board is a plain markdown note. Each `##` heading is a list, and each task-list item under it
is a card. Here is a minimal example without history or settings.

```markdown
---
kanban-starlane: board
---

## Up next

- [ ] Save routes offline
- [ ] Test airplane mode

## In progress (2)

- [ ] Cache map tiles
```

You can edit this file directly — in Obsidian's editor or any other text editor — and the board
picks up the change. See [Views](../guide/views.md) for switching between the board, table, list
and markdown views.
