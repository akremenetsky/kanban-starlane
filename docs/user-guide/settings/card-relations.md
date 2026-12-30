# Card relations

You can [link cards](../guide/cards-and-lists.md#card-relations) on the same board or on
different boards in your vault. The available relations are *blocks*, *relates to*,
*duplicates*, *causes* and *depends on*.

## Card relations

On by default. Shows the *Blocked* mark and the number of relations on cards, and the actions
that add relations (card menu, quick action).

Switching this off hides relations and their actions. Switch it back on to see the links again.

## Cards on other boards

Right-click a card and choose **Add relation**. Pick the relation, then **Choose another board**,
the board and the card. For example, if publishing a release requires a build, choose
**Blocked by** on the release card and select the build card on the development board.
The *Blocked* mark disappears once the build is complete, unless another card still blocks
the release.

Click the relation count on either card to see the other board's path and the card title.
Click the title to open that board in a new tab or **×** to remove the link from both cards.

Starlane saves links created on one board in that board's file. It saves links created across
boards in `Starlane/Card links.md`. Sync this note along with the boards. A card without a
block ID gets one when you link it.
