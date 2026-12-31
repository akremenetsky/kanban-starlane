# Card relations and blockers

Use a relation to explain how two tasks affect each other. For a visible warning
about unfinished work, choose **Blocks** or **Blocked by**.

## Add a blocker

1. On *Atlas launch*, right-click *Invite the first 50 hikers* and choose
   **Add relation → Blocked by**.
2. Select the card that must finish first. For a task in another project, select
   **Choose another board**, then *Release checks* and *Approve the beta build*.
3. Open the other card's relations. It now shows **Blocks** with the invitation
   as its target.

![The invitation waits on Test airplane mode and Approve the beta build from Release checks](../assets/card-blockers.png)

## Choose the direction

| On this card | On the other card |
|---|---|
| Blocks | Blocked by |
| Relates to | Relates to |
| Duplicates | Duplicated by |
| Causes | Caused by |
| Depends on | Required for |

A card blocked by a card that is not done yet shows a red **Blocked** mark above its text and a
dashed checkbox. Completing the blocker clears the mark. By default, archiving
it also clears the mark. [Keep archived tasks open](../guide/archive.md#completion-and-archiving)
keeps an unfinished dependency active. You can still move or check a blocked card.

If someone archives or replaces a card while you are choosing a relation, the board
skips that choice. Reopen the picker to see the current cards.

## Inspect or remove a link

The footer shows how many relations a card has. Click the number or **Blocked** to see them.
Cards on other boards show their board path. Click a card to jump to it, **×** to remove the
relation or **Add relation** to add another. Archived cards stay in the list, marked *in archive*.
Deleting a card removes its relations. A duplicate starts without relations.

## Where links live

Starlane saves relations made on one board in a hidden block in its file. It saves relations
created across boards in `Starlane/Card links.md`. Sync this note with your boards. Linking a
card that has no block ID adds one to its text.

See [Card relations](../settings/card-relations.md) to switch them off, and add **Add relation**
to the [quick actions](../settings/quick-actions.md) to relate cards in one click.

Before transferring a card, check [which links move with it](moving-cards.md#before-you-move).
