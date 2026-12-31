# Move cards between boards

Use a transfer when a task changes owners. To work on the same card from two
places, [link its list](../guide/linked-lists.md) instead.

## Before you move

- **Check dependencies.** Moving a card out of its board removes its local
  relations and local epic membership. Moving an epic also disbands its local
  group. Note which connections you'll need to recreate.
- **Keep shared links together.** Links created across boards follow the card,
  even when both ends land on the same board. Keep
  [the shared note](index.md#what-to-sync) in sync.
- **Check the destination's history setting.** A running timer travels with the
  card's [history](../guide/card-history.md#moving-cards-between-boards).
  If the receiving board cannot record history, it cannot save those events.

## Hand off an Atlas task

1. On *Atlas launch*, open the menu of the list containing *Test airplane mode*.
   Choose **Show cards from other boards** and add the *Testing* list
   from *Release checks*.
2. Open the menu of *Test airplane mode* on its own board. Choose **Move to board:
   Release checks** and the destination list if prompted.
3. The task now belongs to *Release checks*. It can still appear in the original
   list as a linked card. Check **From board** in its menu.

The command is available for local cards. If the card already has another
board's color stripe, open its source board first. Dragging a linked card between
lists that show its board moves it within that board.

## If a transfer stops

A duplicate block ID can make two cards share history. Starlane stops the move
so you can [resolve the duplicate](../guide/card-history.md#moving-cards-between-boards).
If both files contain the task after an interruption, [recover the transfer](../help/transfers.md)
before trying another move. For a stale weekly entry, [check planning links](../planning/data.md).
