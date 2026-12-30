import { fromMarkdown } from 'mdast-util-from-markdown';

import { type CrossLinks, validatedCrossLinks } from './crossBoardCards.js';

const language = 'kanban-starlane-card-links';
const marker = '```' + language;

// Parse real top-level fences only. A sample inside a larger code block is not our data.
function locate(markdown: string) {
  const bom = markdown.startsWith('\uFEFF') ? 1 : 0;
  const blocks = fromMarkdown(markdown.slice(bom)).children.filter(
    (node) => node.type === 'code' && node.lang?.toLowerCase().startsWith(language)
  );
  if (blocks.length !== 1) return;
  const position = blocks[0].position;
  if (position?.start.offset === undefined || position.end.offset === undefined) return;
  const offset = bom + position.start.offset;
  const section = markdown.slice(offset, bom + position.end.offset);
  const opening = section.indexOf('\n');
  const closing = section.lastIndexOf('\n');
  if (
    opening < 0 ||
    closing <= opening ||
    section.slice(0, opening).trimEnd() !== marker ||
    section.slice(closing + 1).trimEnd() !== '```'
  )
    return;

  let data: unknown;
  try {
    data = JSON.parse(section.slice(opening + 1, closing));
  } catch {
    return;
  }
  if (!data || typeof data !== 'object' || !('version' in data)) return;
  const { version, ...raw } = data;
  if (version !== 1) return;
  const links = validatedCrossLinks(raw);
  if (!links) return;
  return {
    links,
    start: offset + opening + 1,
    end: offset + closing + 1,
    newline: section[opening - 1] === '\r' ? '\r\n' : '\n',
  };
}

export function readCrossNote(markdown: string): CrossLinks | undefined {
  return locate(markdown)?.links;
}

/** Only an absent file may be initialized. Keep an existing document outside the payload intact. */
export function writeCrossNote(links: CrossLinks, previous?: string): string {
  if (!validatedCrossLinks(links)) throw Error('Invalid card links');
  const block = previous === undefined ? undefined : locate(previous);
  if (previous !== undefined && !block)
    throw Error('Cannot update an unrecognized card links note');
  const data = { ...block?.links, ...links };
  if (block && JSON.stringify(block.links) === JSON.stringify(data)) return previous!;
  const newline = block?.newline ?? '\n';
  const json = JSON.stringify({ ...data, version: 1 }, null, 2).replace(/\n/g, newline);
  if (block) return previous!.slice(0, block.start) + json + newline + previous!.slice(block.end);
  return ['# Card links', '', marker, json, '```', ''].join(newline);
}
