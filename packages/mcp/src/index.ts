#!/usr/bin/env node
import { command } from '@starlane/cli';

const { createInterface } = process.getBuiltinModule('node:readline');

const config = process.argv[2];
if (!config) throw Error('Expected a local policy file');
const status =
  'Set an ordinary card status using its owning board, stable ID, current revision and unique request ID';
const tools = Object.entries({
  list: 'List lanes, owned cards and the revision of one authorized board',
  complete: status,
  reopen: status,
  move: 'Move one ordinary card to the top of another list on its owning board by exact destination title, preserving status',
  create:
    'Add one open card with a plain single-line title and a new block ID at the top of an ordinary non-completing list by exact destination title',
  edit: 'Replace the exact single-line title of one ordinary card by block ID, preserving the checkbox. Omit the checkbox and block ID from both titles.',
  archive:
    'Move one ordinary card to its owning board’s archive by block ID, preserving the checkbox.',
  restore:
    'Restore one archived card by block ID to a list on its owning board by exact destination title, preserving the checkbox.',
}).map(([action, description]) => {
  const names = action === 'list' ? ['board'] : ['board', 'blockId', 'revision', 'operationId'];
  if (action === 'move' || action === 'create' || action === 'restore') names.push('destination');
  if (action === 'edit') names.push('expectedTitle');
  if (action === 'create' || action === 'edit') names.push('title');
  return {
    name: action,
    description,
    inputSchema: {
      type: 'object',
      properties: Object.fromEntries(names.map((key) => [key, { type: 'string' }])),
      required: names,
      additionalProperties: false,
    },
  };
});
for await (const line of createInterface({ input: process.stdin })) {
  let id: unknown = null;
  const send = (body: object) =>
    process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, ...body }) + '\n');
  try {
    const msg = JSON.parse(line) as {
      jsonrpc?: string;
      id?: unknown;
      method?: string;
      params?: { name?: string; arguments?: Record<string, unknown> };
    };
    if (msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') throw Error('Invalid request');
    id = msg.id;
    if (id === undefined) continue;
    if (msg.method === 'initialize')
      send({
        result: {
          protocolVersion: '2025-06-18',
          capabilities: { tools: {} },
          serverInfo: { name: 'starlane', version: '0.0.0' },
        },
      });
    else if (msg.method === 'ping') send({ result: {} });
    else if (msg.method === 'tools/list') send({ result: { tools } });
    else if (msg.method === 'tools/call') {
      const { name, arguments: args } = msg.params ?? {};
      if (!tools.some((t) => t.name === name)) {
        send({ error: { code: -32602, message: 'Unknown tool' } });
        continue;
      }
      try {
        const result = await command(config, { ...args, action: name });
        send({ result: { content: [{ type: 'text', text: JSON.stringify(result) }] } });
      } catch {
        send({
          result: {
            isError: true,
            content: [
              {
                type: 'text',
                text: 'Request not applied. Check scope, approval, session locks, integration support and revision.',
              },
            ],
          },
        });
      }
    } else send({ error: { code: -32601, message: 'Method not found' } });
  } catch {
    send({ error: { code: -32700, message: 'Invalid request' } });
  }
}
