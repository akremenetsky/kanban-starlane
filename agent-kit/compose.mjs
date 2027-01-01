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
    read('setup.md'),
    '--- BEGIN SKILL.md ---',
    read('starlane-secretary/SKILL.md'),
    read(`providers/${provider}.md`),
    '--- END SKILL.md ---',
  ].join('\n\n')
);
