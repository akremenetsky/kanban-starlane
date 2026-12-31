# Epics and progress

An epic groups cards from one or more boards, for example a feature and its tasks.

## Create a group

For example, start with an *Offline maps* card and add *Cache map tiles* and
*Save routes offline* as members.

Right-click a card → **Epic** → **Make epic**. To add a card to it, right-click that card →
**Epic** → **Add to epic** and pick the epic, or right-click the epic → **Epic** → **Add cards
to epic** and pick the card. To pick a card or epic on a different board, select
**Choose another board** first. See [Cards on other boards](../settings/epics.md#cards-on-other-boards).

If another edit moves the card to a different epic while the picker is open,
the newer assignment stays in place. Reopen the picker to change it.

## Read the progress

Each card of an epic shows the epic's name and colour above its text. The epic card has a band
of its colour at the top, **Epic** above its text, and its progress at the bottom: a bar, how
many of its cards are done (`3 / 5`) and, for cards with a [size](../settings/card-size.md), how
much of the total weight is done (`8 / 13`). By default, archived members count toward completion.
[Keep archived tasks open](../guide/archive.md#completion-and-archiving) counts only completed
members. Hover the progress for the breakdown by size.

![Offline maps has two completed cards out of six and includes Check GPS accuracy from Release checks](../assets/epic-progress.png)

In this example, *Check GPS accuracy* from *Release checks* is the sixth member.
Two cards are complete. Their combined weight is five out of fifteen.

Use the [size weights](../settings/card-size.md#size-weights) on the epic's board
to interpret the second number. With default weights, completing an M and an S
adds five points. Each member's own board decides how to count archived work.

## Change the group

Click the progress or **Epic** to see the epic's cards. Click a card to jump to it, **×** to
take it out of the epic or **Add cards to epic** to add more. Here you can also pick the epic's
colour or choose **Remove epic** to disband the group and keep all its cards.

A card can belong to one epic. Click the epic's name on the card to jump to the epic or
choose **Remove from epic**. On the same board, **Move to another epic** changes the group
directly. When switching across boards, remove the card from its current epic first.

Making a card an epic removes its size. The list's size total excludes epic cards.
Deleting an epic card removes the epic. A duplicate starts outside any epic.

Starlane saves epics and their local members in the board file. Memberships created across
boards share the same `Starlane/Card links.md` note as [card relations](relations.md).
See [Epics](../settings/epics.md) to switch them off, and add **Epic** to the
[quick actions](../settings/quick-actions.md) to reach these actions in one click.
