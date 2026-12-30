# Connect boards

Suppose you track development in *Atlas launch* and testing in *Release checks*.
You can see the work together while each team keeps its own lists.

| What do you need? | Use | What changes |
|---|---|---|
| See both teams' active tasks in one place | [Linked lists](../guide/linked-lists.md) | The overview displays cards from both lists. Edits reach the original boards. |
| Flag a launch task waiting on a test | [Card relations](relations.md) | Each card shows its side of a dependency. |
| Track a feature across both teams | [An epic](epics.md) | One card shows progress for the whole group. |
| Hand off a task to another board | [Move to board](moving-cards.md) | The destination file takes ownership of the card. |
| Pick just this week's work | [Weekly focus](../planning/week.md) | The selected cards appear in your plan and stay on their boards. |

## Make an overview

1. [Create a board](../getting-started/creating-a-board.md) called *Launch overview*.
   Add a list called *Active*.
2. In its **⋮** menu, choose **Show cards from other boards**. Add *In progress*
   from *Atlas launch*, then add *Testing* from *Release checks*.
3. Set a different [board color](../settings/board-color.md) on each source board.
   The stripe on a card tells you where an edit will be saved.

Want to see just the testing work? [Filter by board](../guide/search.md#filtering-by-tags-and-boards).
Switch to board or list view if the linked cards are missing in a table.

## What to sync

Linked lists save their configuration in the overview board. For individual
cards and epic membership across boards, use the [development build](../getting-started/installation.md#release-and-preview-features).

The first cross-board relation or membership creates `Starlane/Card links.md` in
your vault. Both boards read the same entry. **Sync this note with the boards.**
A linked card without a block ID gets one, such as `^k3f9a2`. Keep the ID when
editing Markdown. Relations and epic memberships made within a board stay in that file.

Rename boards in Obsidian with Starlane active so it can update the paths.
If a link stops resolving, [check the files and IDs](../help/troubleshooting.md#missing-links).
