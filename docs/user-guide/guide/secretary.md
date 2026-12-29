# Optional planning secretary

On a fresh install, choose **Start tour** in the welcome dialog to explore four steps.
Skip it or close the dialog to keep working. The examples live in memory and create
no notes. Replay the tour or choose **Set up a secretary** from the command palette or
the global Kanban Starlane settings. You can use the board without either feature.

## Connect an external assistant

1. Choose Hermes, OpenClaw or another agent. Start with a manual summary or list board
   aliases that you will resolve with your agent. Never paste passwords or personal paths.
2. Choose a permission profile. Advisor asks before ordinary edits and cannot change goals or
   delete anything. Assistant can perform requested ordinary edits. Autonomous can also plan
   proactively. Goal edits and deletion require confirmation if allowed. **Forbid all edits**
   requests a stricter read-only workflow for any profile.
3. Select any reminders and check the time zone and private delivery channel. Clear all
   reminders to work manually.
4. Review the English instructions and paste them into a private chat. The agent should ask
   one question at a time in your language. Start with an existing project or just today's work.
5. Independently grant only the tools and boards you want to share. Ask the agent to name
   one permitted card and verify a harmless test notification, time zone and next run.
   If any step fails, stay in manual mode.

Starlane bundles all prompt text. The wizard does not send data, grant permissions, verify
connectivity, start jobs or store what you typed. Instructions cannot restrict an agent with
direct file access. Configure permissions in the trusted tools. To disconnect, stop the
scheduled jobs and revoke access separately in your agent and tools.

## Check reminders

When repeating setup, inspect all jobs for the workspace, including paused reminders.
Reuse the existing job for each routine and leave paused jobs paused. If a duplicate,
unexpected recipient or missing permission appears, use manual planning while you review it.

The optional [offline setup check](https://github.com/akremenetsky/kanban-starlane/blob/main/agent-kit/verification.md)
compares a redacted snapshot with your choices. It cannot contact the provider or confirm
live delivery. Check the actual private test message and next run with your provider.

## Local recommendations

With a separate grant, your assistant can maintain one plain-text recommendation in
`Assistant/Recommendations.md` under the planning folder (default `Starlane`). For example,
replace the sample times with the actual publication and expiry times in UTC.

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

Use the exact board path including `.md` instead of `planning` for a board-only summary.
The plugin ignores expired, future-dated, invalid or differently scoped notes. Dismissal
hides the current recommendation in that view and leaves the note intact. A different
source can publish at the same time without inheriting that dismissal. For a new message
from the same source, change `updated`.

You can read local advice and generate instructions offline. Choosing another provider
in the wizard leaves your plan and the existing note unchanged. Stop any old external
jobs separately before granting another provider write access.
