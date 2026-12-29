import console from 'node:console';
import { readFileSync } from 'node:fs';
import process from 'node:process';

import { inspectSetup } from './verify.mjs';

try {
  const report = inspectSetup(JSON.parse(readFileSync(0, 'utf8')));
  console.log(JSON.stringify(report, null, 2));
  if (report.issues.length) process.exitCode = 1;
} catch {
  // Never echo malformed data or provider diagnostics into a terminal log.
  console.error('Invalid setup snapshot. Compare the input with agent-kit/example-setup.json.');
  process.exitCode = 2;
}
