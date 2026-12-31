## opencode

Check the installed OpenCode version, active project and selected agent. Ask
before saving the skill. Prefer the confirmed project location
`.opencode/skills/starlane-secretary/SKILL.md`. Never assume the project is an
Obsidian vault. A global installation affects other projects and needs separate
approval. Check for conflicting skills and verify discovery and actual loading
in a fresh session of the intended agent.

For a separate agent, check for an existing primary agent by ID. If supported
and approved, use a project agent definition under `.opencode/agents/`. Keep
the default agent unchanged. Do not substitute a temporary subagent. Project
skills may be visible to other agents. Verify effective skill permissions and
stop if the requested scope cannot be enforced. Check the selected agent's
Starlane MCP permissions. Do not enable unrestricted shell or file access.

On OpenCode 2.x, check the effective skill ID and source path for conflicts.
Use agents.<id>.permissions for agent-specific rules in opencode.json. Check
the skill action for starlane-secretary. Do not mix V1 permission or tools
fields with V2 permissions in one agent definition. Check inherited wildcard
permissions too. A skill rule alone does not restrict shell or file access.

After installation, if interactive handoff is unavailable, ask the user to
select the intended agent in the confirmed project and send this message
in a new session (translate the words after the mention):
“@starlane-secretary Start our first planning conversation.”
For an existing plan, offer to resume instead. Do not promise an automatic greeting.

For reminders, check whether this installation supports automations, a running
scheduler, the approved agent and tools, and verified private delivery. Inspect
existing automations before requesting changes. If any requirement is missing,
offer manual mode. Never substitute shell jobs or treat a local session result
as proof of delivery. Verify the next run and how to pause or remove the job.
