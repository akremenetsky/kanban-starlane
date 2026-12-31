# Check reminders and disconnect

The wizard describes a schedule to your external assistant. Your provider runs
the jobs. If you prefer to start each conversation yourself, turn off all four
reminders and follow [Plan in a private chat](manual.md).

## Choose a routine

These are the initial choices each time you open the [wizard](setup.md). You
can change each time and switch each reminder on or off.

| Routine | Suggested time in your selected time zone | Initial choice |
| --- | --- | --- |
| Morning plan | Weekdays at 09:00 | On |
| Weekly focus | Monday at 08:30 | On |
| Weekly review | Friday at 17:00 | On |
| Period review | Last day of each agreed period at 17:00 | Off |

For example, to try a Friday review alone, keep **Weekly review** on and turn
the other three off. Check **Time zone** and enter a **Private channel alias**
such as `My private chat`. Agree with the assistant on the actual recipient.
For period reviews, agree on the period boundaries too.

## Verify one reminder

1. In the provider, inspect all jobs for this workspace, including paused ones.
   Reuse the existing job for each routine and recipient. Leave paused jobs paused.
2. Review the proposed routine, schedule, time zone, private recipient and
   [permissions](permissions.md). Verify the scheduled session has the approved
   instructions and tools. A tool available in chat may be missing from a job.
3. If you agree to a private test, use a harmless message such as *Friday review
   test*. Check that you actually received it at the intended destination.
4. Approve a schedule only when ready. Check the saved job's ID, next run and
   time zone in the provider. Keep the instructions for pausing or removing it.

## Troubleshoot a reminder

| What you see | What to do |
| --- | --- |
| The wizard won't advance | Enter a valid time zone such as `Europe/Paris` and a time for every enabled routine. |
| No job after copying the prompt | Check that the provider supports scheduling and that you approved a job there. |
| A run succeeded but no message arrived | Check the private recipient and delivery history. Confirm actual receipt before relying on it. |
| Missing access or the wrong recipient | Pause the affected job. Review its own permissions and destination before another test. |
| Two reminders for the same routine | Compare job IDs, workspace and recipient, including paused jobs. Keep only the intended schedule active. |

Use manual planning while you investigate. The optional
[offline setup check](https://github.com/akremenetsky/kanban-starlane/blob/main/agent-kit/verification.md)
compares a redacted snapshot with your choices. It cannot contact the provider,
verify that the snapshot is current or prove live delivery.

## Disconnect or switch providers

1. In the provider, pause or remove the jobs. Check that no active copies remain.
2. Revoke tool and board grants separately, including any permission to write
   recommendations. Remove the saved skill if you no longer want it.
3. If switching, verify the old provider has stopped before granting the new one
   access. Repeat the private test with the new provider.

Choosing another provider, clearing reminders in the wizard or disabling the
plugin leaves external jobs in place. Your plan and existing recommendation
note stay in your vault.
