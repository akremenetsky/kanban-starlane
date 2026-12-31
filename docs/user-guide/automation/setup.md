# Set up Hermes Agent or OpenClaw

Use the three-step wizard to prepare a prompt for an external AI assistant.
Have a private chat ready with the provider you already use. You can complete
all three steps offline and decide later whether to share the instructions.

Open the command palette and choose **Set up a secretary**. You can also start
from **Settings → Kanban Starlane → Planning → AI secretary** or the last step of the
[tour](../getting-started/tour.md).

## 1. Choose your agent and scope

- Under **External agent**, choose **Hermes** for Hermes Agent, **OpenClaw**
  or **Other agent** for a general prompt.
- Change **Access profile** to see which actions require confirmation. With
  **Forbid all edits** on, the description explains the read-only rule for all
  profiles. Turn it off to see the selected profile's rules again.
- For a first conversation, change **Access profile** from **Assistant** to
  **Advisor** and turn on **Forbid all edits**. Review [permissions](permissions.md)
  before granting tools.
- Leave **Board aliases** blank to work from a summary. To discuss a specific
  board, enter a nickname such as `Prototype` and agree with your agent later
  which board it means. Keep personal paths, passwords and tokens out of the wizard.

![Hermes with the Advisor profile, Forbid all edits enabled and no board aliases](../assets/secretary-advisor.png)

Choose **Next step**.

## 2. Choose whether to schedule anything

For a [manual trial](manual.md), switch off **Morning plan**, **Weekly focus**,
**Weekly review** and **Period review**. Check **Time zone** even in manual mode.
A name such as `Europe/Paris` works. Leave **Private channel alias** blank to
have the agent ask you first.

For a recurring check-in, select the routine and time you want. Use a nickname
for the private destination. You'll [verify the recipient and schedule](reminders.md)
with the provider separately. Choose **Next step**.

## 3. Review and copy

Read **Agent instructions**. The first part lists your preferences. Check the
aliases, time zone and routines. An empty `routines` list means manual mode.
Use **Previous step** to correct a choice.

Choose **Copy instructions**. If clipboard access fails, copy the selected text
manually. Choose **Done** to close the wizard. Starlane discards the form entries
when you close it.

Paste the English instructions into the intended private chat. Ask the assistant
to reply in your preferred language. It should offer to choose a goal, review a
project or plan today, asking one question at a time. You can decline to save the
instructions as a reusable skill and keep working in this chat.

## Check your agent's capabilities

| Choice | What to verify before relying on it |
| --- | --- |
| Hermes Agent | If you approve saving the skill, open a new session and check that it loads. For reminders, check that the scheduled session can load it and use the approved tools. |
| OpenClaw | Confirm the selected agent, Gateway and scheduler are available. Check the isolated run's access and private delivery target separately from the interactive chat. |
| Other agent | Ask whether it can retain instructions or schedule private messages. If either feature is unavailable, reuse the prompt manually. |

These are checks to make on your installation. Starlane cannot test a provider
connection or verify delivery. The [secretary kit](https://github.com/akremenetsky/kanban-starlane/tree/main/agent-kit)
contains the shared planning instructions and the provider-specific text.
