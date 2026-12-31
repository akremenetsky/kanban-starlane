# Optional planning secretary

A planning secretary is an external AI assistant you can ask to help choose today's
work, set a weekly focus or review a project. You can start with a short summary in
a private chat and keep your vault entirely out of the conversation.

**Preview.** The setup wizard and [four-step tour](../getting-started/tour.md) are in
the [development build](../getting-started/installation.md#release-and-preview-features). You can use your boards
and [Planning](planning.md) independently of any assistant.

## Connect an external assistant

Choose the smallest setup that fits your task.

| I want to… | Start here |
| --- | --- |
| Pick a first task for today | [Plan in a private chat](../automation/manual.md) |
| Prepare instructions for my agent | [Set up Hermes Agent, OpenClaw, OpenCode or another agent](../automation/setup.md) |
| Share only selected boards | [Choose permissions](../automation/permissions.md) |
| Try structured card commands on a test copy | [Experimental CLI and MCP](../automation/tools.md) |

Run **Set up a secretary** from the command palette or open **Settings → Kanban
Starlane → Planning → AI secretary**. Starlane assembles the English instructions locally.
You can review them offline. The wizard does not send data, save your entries,
grant access, test connectivity or schedule jobs. When you paste text into a chat,
you share it with that provider.

## Check reminders

To work manually, turn off all four reminders in the wizard. This leaves existing
jobs in your agent unchanged. Before you rely on a reminder, check the private
recipient, an actual test message, the time zone and the next run.

See [Check reminders and disconnect](../automation/reminders.md) to investigate
missing or duplicate messages, switch providers or stop the service.

## Local recommendations

You can display **one current recommendation** in Planning or on a specific board.
Try it yourself by creating `Assistant/Recommendations.md` under your planning
folder, which defaults to `Starlane`. An assistant needs separate permission to
write that file. The text is for display only.

Copy this example and **replace both timestamps**. Use the current time for
`updated` and a later time for `expires`, both in UTC.

```markdown
---
source: Hermes
scope: planning
updated: 2026-12-28T08:00:00Z
expires: 2026-12-29T08:00:00Z
---
Protect a morning for the prototype.
Two tests remain before the first team can try it.
```

Open Planning to see the headline and details. For a board, replace `planning` with
its exact vault-relative path, such as `Boards/Prototype.md`. Open that board and
expand the headline to read the details.

If nothing appears, check the folder, scope and times. Use exactly the four fields
above, a nonempty plain-text message and at most 16,000 characters in the entire
note. Starlane ignores invalid, future-dated, expired or differently scoped advice.

**Dismiss recommendation** hides it in that view and leaves the note intact.
Change `updated` for a new message from the same source. A different source can
use the same timestamp without inheriting the dismissal. Changing providers in
the wizard leaves your plan and the existing note unchanged.
