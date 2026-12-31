# Experimental CLI and MCP

The command-line interface (CLI) and Model Context Protocol (MCP) server are
optional tools built separately from source. Both use the same board commands
and access policy. [Manual planning](manual.md) and the Obsidian plugin work
without either tool.

**Use an isolated test copy with Obsidian closed.** Avoid sync folders and
other editors. The tools cannot coordinate changes across independent copies
or guarantee safe writes alongside a live editor.

## List one test board

1. In an empty, disposable folder, create a file named `Example.md` with this
   fictional board. Keep the folder separate from your personal vault.

    ```markdown
    ---
    kanban-starlane: board
    ---

    ## To do

    - [ ] Invite three testers ^invite-1
    ```

2. Open a terminal in a trusted checkout of the repository. Use Node.js 22
   with the latest patch updates and npm. The commands below use a POSIX shell.

    ```sh
    npm install
    npm run build:tools
    ```

3. Save this sample as `policy.json` outside the test folder and outside the
   agent's control. Replace `/absolute/path/to/test-folder` with the absolute
   path to the disposable folder. Keep the configuration private.

    ```json
    {
      "vault": "/absolute/path/to/test-folder",
      "boards": ["Example.md"],
      "actor": "demo",
      "profile": "advisor",
      "overrides": {
        "complete": "deny",
        "reopen": "deny",
        "move": "deny",
        "create": "deny",
        "edit": "deny",
        "archive": "deny",
        "restore": "deny"
      }
    }
    ```

4. From the repository root, replace the policy path and run the read command.

    ```sh
    node packages/cli/dist/index.js /path/to/policy.json '{"action":"list","board":"Example.md"}'
    ```

The output should include the list *To do*, the card ID `invite-1` and a file
revision. The policy allows listing this board and denies all seven writes.

## Use the same policy with MCP

For an MCP client that supports local standard input and output, use `node` as
the command. Supply the absolute paths to the built server and policy as its two
arguments, in this order.

```sh
node /path/to/repository/packages/mcp/dist/index.js /path/to/policy.json
```

Call the `list` tool with `{"board":"Example.md"}`. Confirm the result matches
the CLI listing. Keep the command, policy and arguments fixed outside the
agent's control. A policy cannot protect files from an agent with unrestricted
shell or file access.

## Understand the limits before allowing writes

- The development build supports `create`, `edit`, `complete`, `reopen`, `move`,
  `archive` and `restore` for individual ordinary cards. Moves stay on the
  owning board. A linked view grants no access to another board.
- Keep recurring tasks, custom Tasks behavior and cross-board transfers in
  Obsidian. The tools cannot edit goals, manage epics or delete cards.
- Every write needs a unique block ID, the current revision and an operation
  ID. A protected policy controls approvals. With no overrides, **Advisor**
  denies creation and asks for other writes, **Assistant** requires approval
  for every write and **Autonomous** allows all seven.
- After a conflict, list the board again and review the current card. If a
  write was interrupted, inspect its state before retrying. With history off,
  the tools cannot recognize a retry across revisions.

See the [local commands reference](https://github.com/akremenetsky/kanban-starlane/blob/main/docs/dev/standalone.md)
for exact approval requests, write results, the optional session guard and
recovery. Use the reference from the same revision as your tools.
