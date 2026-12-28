import console from 'node:console';
import { readFileSync } from 'node:fs';
import process from 'node:process';
import { URL } from 'node:url';

const provider = process.argv[2];
if (!['hermes', 'openclaw', 'generic'].includes(provider)) {
  console.error('Unknown provider. Choose hermes, openclaw or generic.');
  process.exit(1);
}

const read = (file) => readFileSync(new URL(file, import.meta.url), 'utf8').trimEnd();

console.log(
  [
    'Use the enclosed skill for our planning conversation. Begin with First conversation now. ' +
      'Before saving anything, ask permission. If approved, save the full skill including the ' +
      'provider section as SKILL.md and verify it is available to subsequent sessions.',
    '--- BEGIN SKILL.md ---',
    read('starlane-secretary/SKILL.md'),
    read(`providers/${provider}.md`),
    '--- END SKILL.md ---',
  ].join('\n\n')
);
