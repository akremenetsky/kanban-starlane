# Epics

An [epic](../guide/cards-and-lists.md#epics) groups cards from one or more boards in your vault.

## Epics

On by default. Shows epics on cards (the epic's name on its cards, the progress on the epic
card) and the actions that edit them (card menu, quick action).

Switching this off hides epics and their actions. Switch it back on to see the same groups again.

## Cards on other boards

You can add a card from either board.

- On the card, right-click and choose **Epic → Add to epic → Choose another board**.
  Pick the board that contains the epic, then the epic.
- On the epic, right-click and choose **Epic → Add cards to epic → Choose another board**.
  Pick the board that contains the card, then the card.

Each card can belong to one epic. To change a membership across boards, first choose
**Epic → Remove from epic** on the card. The card stays on its board.

The card shows the board name next to the epic name. Click the name to see the full path
and progress, then click the epic title to open its board. From the epic, click its progress
to see the members and open their boards. Click **×** beside a member to remove it from the epic.

Each card's board determines whether it counts as done, including how to count archived cards.
The epic's board sets the [size weights](card-size.md) for the whole group, so both boards show
the same weighted progress.

Starlane saves memberships created across boards in `Starlane/Card links.md`. Sync this note
along with the boards. A card without a block ID gets one when you link it.
