import type { App, TFile } from 'obsidian';
import { CARD_LINKS_PATH } from 'src/constants';
import { CardLinkStore } from 'src/plugin/cardLinkStore';
import { expect, it } from 'vitest';

import { addCrossRelation, moveCrossCard } from '../../../packages/core/src/crossBoardCards';
import { createFakeApp, makeFile } from '../../setup/harness';

const edge = {
  from: { board: 'A.md', id: 'one' },
  to: { board: 'B.md', id: 'two' },
  type: 'blocks' as const,
};
function harness(text?: string) {
  const app: App = createFakeApp({
    contents: text === undefined ? {} : { [CARD_LINKS_PATH]: text },
  });
  const file = makeFile(CARD_LINKS_PATH);
  const mock = app.vault as typeof app.vault & { contents: Map<string, string> };
  mock.getFileByPath = (path) => (mock.contents.has(path) ? file : null);
  mock.getFolderByPath = () => ({}) as ReturnType<typeof mock.getFolderByPath>;
  mock.create = async (_path: string, md: string): Promise<TFile> => {
    mock.contents.set(CARD_LINKS_PATH, md);
    return file;
  };
  return { store: new CardLinkStore(app), contents: mock.contents };
}

it('creates the note only on demand and rejects an external change during the operation', async () => {
  const { store, contents } = harness();
  await store.read();
  expect(contents.size).toBe(0);
  await store.write(addCrossRelation(store.links, edge));
  const next = moveCrossCard(store.links, edge.from, { board: 'C.md', id: 'other' });
  const edited = 'My notes\n' + contents.get(CARD_LINKS_PATH);
  contents.set(CARD_LINKS_PATH, edited);
  await expect(store.write(next)).rejects.toThrow();
  expect(contents.get(CARD_LINKS_PATH)).toBe(edited);
  await store.read();
  await store.write(moveCrossCard(store.links, edge.from, { board: 'C.md', id: 'other' }));
  expect(contents.get(CARD_LINKS_PATH)).toMatch(/^My notes/);
  expect(store.links.relations[0].from.board).toBe('C.md');
});

it.each(['', 'A private note', '```kanban-starlane-card-links\nbroken\n```'])(
  'never replaces an unrecognized note (%s)',
  async (text) => {
    const { store, contents } = harness(text);
    await expect(store.read()).rejects.toThrow();
    await expect(store.write({ relations: [edge], memberships: [] })).rejects.toThrow();
    expect(contents.get(CARD_LINKS_PATH)).toBe(text);
  }
);
