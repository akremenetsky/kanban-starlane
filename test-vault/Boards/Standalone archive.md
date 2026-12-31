---

kanban-starlane: board

---

## Ideas

Anything worth trying later. Double-click this description to edit it.

- [ ] Drag me to another list
- [ ] Double-click a card to edit it
- [ ] Cards can have
    several lines
- [ ] Right-click a card for its menu


## In progress (2)

What we are working on **right now**.
Descriptions can have several lines and [[Website|links]].

- [ ] Review the travel budget ^review-1
- [ ] This list has a WIP limit of 2 — see the counter in the header
- [ ] Add a third card here and watch the counter


## Done

**Complete**
- [x] Cards moved here are checked automatically
- [x] Try "Archive completed cards" from the board header


***

## Archive

- [x] An archived card (visible in markdown mode)

%% kanban-starlane:history
```
{
"review-1":[{"at":"2026-12-30T12:12:53+00:00","type":"created","lane":"Ideas","actor":"Test secretary","operationId":"create-1"},{"at":"2026-12-30T13:28:59+00:00","type":"edited","actor":"Test secretary","operationId":"edit-1"},{"at":"2026-12-30T16:46:16+00:00","type":"archived","lane":"Ideas","actor":"Test secretary","operationId":"archive-1"},{"at":"2026-12-30T16:46:16+00:00","type":"restored","lane":"In progress","actor":"Test secretary","operationId":"restore-1"}]
}
```
%%

%% kanban-starlane:settings
```
{"kanban-starlane":"board","show-checkboxes":true}
```
%%
