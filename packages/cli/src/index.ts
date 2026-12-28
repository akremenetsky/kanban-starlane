#!/usr/bin/env node
import { command } from './commands.js';

try {
  const [, , config, request] = process.argv;
  if (!config || !request) throw Error('Expected a local policy path and a JSON request');
  process.stdout.write(JSON.stringify(await command(config, JSON.parse(request))) + '\n');
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Command failed');
  process.exitCode = 1;
}
