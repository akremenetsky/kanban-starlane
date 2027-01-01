# Set up Hermes Agent, OpenClaw or OpenCode

Use the four-step wizard to prepare a prompt for an external AI assistant.
Have a private chat ready with the provider you already use. You can complete
all four steps offline and decide later whether to share the instructions.

Open the command palette and choose **Set up a secretary**. You can also start
from **Settings → Kanban Starlane → Planning → AI secretary** or the last step of the
[tour](../getting-started/tour.md).

## 1. Choose your agent and scope

- Under **External agent**, choose **Hermes** for Hermes Agent, **OpenClaw**, **OpenCode**
  or **Other agent** for a general prompt.
- Each provider uses the current agent by default. Turn on **Use a separate agent**
  to propose a new or existing agent by name. Keep `starlane-bot` or enter another
  identifier. The wizard accepts Latin letters, digits, hyphens and underscores,
  starting with a letter or digit. The name `default` is reserved for the current
  setup path. The provider checks whether the name is available and supported.
  The wizard remembers your choice and name separately for Hermes, OpenClaw,
  OpenCode and Other agent until you close it.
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

The selected agent determines where the skill and reminders belong. The
access profile describes what that agent should ask you to approve. Separate
agent state alone cannot restrict file access. Review actual tool permissions.

![OpenClaw with a separate agent named weekly-coach](../assets/secretary-openclaw.png)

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

Check the agent, access profile, sources, private destination, time zone and
proposed reminders in the summary. **No reminders** means manual planning.
Use **Previous step** to correct a choice. Expand **View instructions** to inspect
the full English prompt.

![Review of a read-only setup with three proposed reminders](../assets/secretary-summary.png)

Choose **Copy instructions** even if the details are collapsed. This opens the
last step. If clipboard access fails, copy the selected text manually and choose
**Next step**. The wizard sends nothing and creates no agent or scheduled jobs.

## 4. First conversation with your secretary

Paste the setup instructions before copying another message. **Previous step**
takes you back to the same instructions. **Close** discards the form entries.

After the agent verifies installation, choose whether to start planning now or
later. A skill check in a background session cannot start a conversation you
can reply to. If you choose to start now, the provider should open or continue
a chat with the intended agent when it can. Otherwise, follow its instructions
to select that agent and open a private session.

Choose **Copy first message** and send it in that session if the conversation
has not started. The message asks to resume an existing plan or start with a
goal, a project or today. It includes no aliases or schedule. Hermes uses
`/starlane-secretary` and OpenCode uses `@starlane-secretary`. For OpenClaw and
other agents the message asks for the skill by name. If your client cannot
use a shortcut, ask it to load `starlane-secretary` by name.

## Verify the installation

For a separate agent, confirm
whether to create the proposed agent or reuse an existing one. Check its model
and tools before approving changes. If the provider cannot switch to the target,
open that agent's session yourself and verify the skill there. If separate agents
are unsupported or the provider cannot verify the target, the instructions ask
it to stop. You can choose manual planning or explicitly approve the current
agent instead. OpenClaw setup must leave Gateway configuration and services alone.

The prompt asks the agent to reuse a matching skill, review differences before
updates and preserve local changes. Verify the skill loads in a fresh session.
You can also decline installation and plan manually. Approve reminders separately.
Check for matching jobs, including paused ones, before adding any.

In the target session, start with a goal, an existing project or just today.
For a goal, agree on what success looks like and how to measure it. Choose one
weekly outcome and a concrete action for today. You can do this from your own
summary without giving the agent access to boards.

## Use OpenCode

Start in a trusted project and confirm the active agent before pasting the
instructions. For a separate secretary, choose a [primary agent](https://opencode.ai/docs/agents/)
that you can select directly. Keep your default agent unchanged.

If you approve a project installation, check that the [skill](https://opencode.ai/docs/skills/)
is available at `.opencode/skills/starlane-secretary/SKILL.md`. Other agents in
the project may also discover it. Verify the intended agent's permissions in a
new session. A project does not need to contain your vault.

### Start a conversation in OpenCode 2.x

Select the intended agent in the project and open a new session. To load the
skill explicitly, send this message:

> @starlane-secretary Start our first planning conversation.

If you already have a plan, ask to resume it instead. If the mention fails,
check the skill ID, its source path and the selected agent's `skill` permission.
In OpenCode 2.x, agent-specific rules in `opencode.json` use
`agents.<id>.permissions`. Avoid mixing [V1 and V2 fields](https://opencode.ai/docs/migrate-v1/)
in the same agent definition. Check inherited file and shell access separately.
A skill rule alone does not restrict either one.

## Check your agent's capabilities

| Choice | What to verify before relying on it |
| --- | --- |
| Hermes Agent | If you approve saving the skill, open a new session and check that it loads. For reminders, check that the scheduled session can load it and use the approved tools. |
| OpenClaw | Confirm the selected agent, Gateway and scheduler are available. Check the isolated run's access and private delivery target separately from the interactive chat. |
| OpenCode | Confirm the skill loads in the selected project and agent. Check automation support, scheduled tool permissions and private delivery separately. Use manual planning if any are unavailable. |
| Other agent | Ask whether it can retain instructions or schedule private messages. If either feature is unavailable, reuse the prompt manually. |

These are checks to make on your installation. Starlane cannot test a provider
connection or verify delivery. The [secretary kit](https://github.com/akremenetsky/kanban-starlane/tree/main/agent-kit)
contains the shared planning instructions and the provider-specific text.
