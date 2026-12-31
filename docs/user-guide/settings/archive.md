# Archive

See [Archive](../guide/archive.md) for how to archive and view cards.

## Add date and time to archived cards

Adds a timestamp to a card when it's archived, by default before the card's title:

![A timestamp added to an archived card](../assets/archive-date-time-added.png)

Combine with the settings below to control its position, separator and format.

## Add archive date/time after card title

Places the archive timestamp after the card's title instead of before it.

![Archive timestamp appended after the title](../assets/archive-date-time-position-append.png)

## Archive date/time separator

The text used to separate the archive timestamp from the card's title.

![Setting the separator](../assets/archive-date-time-separator-setting.png)
![Resulting archived card](../assets/archive-date-time-separator-result.png)

## Archive date/time format

The [moment.js format](https://momentjs.com/docs/#/displaying/format/) used for the archive
timestamp. Defaults to the board's [date format](dates-and-time.md#date-format) and [time
format](dates-and-time.md#time-format) combined.

![Setting the archive date/time format](../assets/archive-date-time-format-setting.png)
![The resulting timestamp](../assets/archive-date-time-format-result.png)

## Maximum number of archived cards

The default `-1` keeps every archived card. A value of `0` also leaves the archive unlimited.

A positive whole number keeps that many cards from the **end of the archive** in Markdown.
Opening a board over the limit removes the excess cards from the beginning.
Archiving a whole list puts its cards at the beginning, so those cards can be removed
immediately if the archive is already full.
