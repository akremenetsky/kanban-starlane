/**
 * Characterization tests for markdown -> Board parsing.
 * They pin the behaviour inherited from obsidian-kanban 2.0.51; change them only on purpose.
 */
import { describe, expect, it } from 'vitest';

import { board, readFixture } from '../../setup/fixtures';
import { loadBoard, summarize } from '../../setup/harness';

it('keeps the planning shortcut independent of planning data', async () => {
  const { stateManager } = await loadBoard(readFixture('boards/planning-button.md'));
  expect(stateManager.getSetting('show-planning')).toBe(false);
});

it('reads optional completion policies on the owning board', async () => {
  const { board: b } = await loadBoard(readFixture('boards/completion-rules.md'));
  expect(b.data.settings).toMatchObject({
    'completion-destination': 'Done',
    'separate-archive': true,
  });
  expect(b.data.archive[0].data.checked).toBe(false);
});

describe('lanes', () => {
  it('parses lane titles, WIP limits and <br> line breaks', async () => {
    const { board: b } = await loadBoard(
      board('kanban-starlane: board', '## Todo (3)\n\n## Two<br>lines\n\n## Plain (x)')
    );

    expect(summarize(b).lanes.map(({ title, maxItems }) => ({ title, maxItems }))).toEqual([
      { title: 'Todo', maxItems: 3 },
      { title: 'Two\nlines', maxItems: 0 },
      { title: 'Plain (x)', maxItems: 0 },
    ]);
  });

  it('marks a lane complete when it starts with **Complete**', async () => {
    const { board: b } = await loadBoard(
      board('kanban-starlane: board', '## Done\n\n**Complete**\n- [x] a\n\n## Open\n\n- [ ] b')
    );

    expect(summarize(b).lanes.map((l) => l.complete)).toEqual([true, false]);
  });

  it('ignores content that is not under a heading', async () => {
    const { board: b } = await loadBoard(
      board(
        'kanban-starlane: board',
        'stray paragraph\n\n- [ ] stray item\n\n## Lane\n\n- [ ] kept'
      )
    );

    expect(summarize(b).lanes).toEqual([
      { title: 'Lane', maxItems: 0, complete: false, items: ['kept'] },
    ]);
  });

  it('treats "## Archive" after a thematic break as the archive', async () => {
    const { board: b } = await loadBoard(
      board('kanban-starlane: board', '## Lane\n\n- [ ] a\n\n***\n\n## Archive\n\n- [x] old')
    );

    expect(summarize(b).lanes.map((l) => l.title)).toEqual(['Lane']);
    expect(summarize(b).archive).toEqual(['old']);
  });

  it('treats "## Archive" without a thematic break as a normal lane', async () => {
    const { board: b } = await loadBoard(board('kanban-starlane: board', '## Archive\n\n- [x] a'));

    expect(summarize(b).lanes.map((l) => l.title)).toEqual(['Archive']);
    expect(summarize(b).archive).toEqual([]);
  });
});

describe('cards', () => {
  it('parses check state and custom status characters', async () => {
    const { board: b } = await loadBoard(
      board('kanban-starlane: board', '## L\n\n- [ ] open\n- [x] done\n- [/] doing\n- [-] dropped')
    );

    const items = b.children[0].children.map((i) => [i.data.checked, i.data.checkChar]);
    expect(items).toEqual([
      [false, ' '],
      [true, 'x'],
      [true, '/'],
      [true, '-'],
    ]);
  });

  it('strips the block id from the title and keeps it on the item', async () => {
    const { board: b } = await loadBoard(
      board('kanban-starlane: board', '## L\n\n- [ ] card ^a1b2')
    );
    const item = b.children[0].children[0];

    expect(item.data.titleRaw).toBe('card');
    expect(item.data.blockId).toBe('a1b2');
  });

  it('strips the block id of a multi-line card from the rendered title', async () => {
    const { board: b } = await loadBoard(
      board('kanban-starlane: board', '## L\n\n- [ ] card ^a1b2\n\tsecond line')
    );
    const item = b.children[0].children[0];

    expect(item.data.title).toBe('card\nsecond line');
    expect(item.data.titleRaw).toBe('card\nsecond line');
    expect(item.data.blockId).toBe('a1b2');
  });

  it('dedents multi-line cards (spaces and tabs)', async () => {
    const { board: b } = await loadBoard(
      board('kanban-starlane: board', '## L\n\n- [ ] one\n    two\n- [ ] three\n\tfour')
    );

    expect(summarize(b).lanes[0].items).toEqual(['one\ntwo', 'three\nfour']);
  });

  it('parses an empty task as an empty title', async () => {
    const { board: b } = await loadBoard(board('kanban-starlane: board', '## L\n\n- [ ] '));
    expect(summarize(b).lanes[0].items).toEqual(['']);
  });

  it('collects tags, sorted', async () => {
    const { board: b } = await loadBoard(
      board('kanban-starlane: board', '## L\n\n- [ ] a #zeta and #alpha/beta')
    );

    expect(b.children[0].children[0].data.metadata.tags).toEqual(['#alpha/beta', '#zeta']);
  });

  it('collects tags at the start of a continuation line', async () => {
    const { board: b } = await loadBoard(
      board('kanban-starlane: board', '## L\n\n- [ ] a\n\t#one\n- [ ] b\n    #two and#not')
    );

    expect(b.children[0].children.map((i) => i.data.metadata.tags)).toEqual([['#one'], ['#two']]);
  });

  it('renders a card with a block id and a tag on the next line', async () => {
    const md = board(
      'kanban-starlane: board',
      '## L\n\n- [ ] Легкое планирование ^mmwuwm\n\t#compute'
    );

    for (const moveTags of [false, true]) {
      const settings = `{"kanban-starlane":"board","move-tags":${moveTags}}`;
      const { board: b, view } = await loadBoard(
        md.replace('{"kanban-starlane":"board"}', settings)
      );
      const item = b.children[0].children[0];

      expect(item.data.title).toBe(
        moveTags ? 'Легкое планирование' : 'Легкое планирование\n#compute'
      );
      expect(item.data.metadata.tags).toEqual(['#compute']);
      expect(view.data).toContain('- [ ] Легкое планирование ^mmwuwm\n\t#compute\n');
    }
  });

  it('parses dates and times with the default triggers and formats', async () => {
    const { board: b } = await loadBoard(
      board(
        'kanban-starlane: board',
        '## L\n\n- [ ] a @{2024-03-05} @@{10:30}\n- [ ] b @[[2024-03-06]]'
      )
    );
    const [a, c] = b.children[0].children;

    expect(a.data.metadata.dateStr).toBe('2024-03-05');
    expect(a.data.metadata.timeStr).toBe('10:30');
    expect(a.data.metadata.time?.toISOString()).toBe('2024-03-05T10:30:00.000Z');
    expect(c.data.metadata.dateStr).toBe('2024-03-06');
  });

  it('honours custom date/time triggers and formats from board settings', async () => {
    const md = board(
      'kanban-starlane: board',
      '## L\n\n- [ ] a !{05.03.2024} !!{9pm}',
      '{"kanban-starlane":"board","date-trigger":"!","time-trigger":"!!","date-format":"DD.MM.YYYY","time-format":"ha"}'
    );
    const { board: b } = await loadBoard(md);
    const item = b.children[0].children[0];

    expect(item.data.metadata.dateStr).toBe('05.03.2024');
    expect(item.data.metadata.date?.format('YYYY-MM-DD')).toBe('2024-03-05');
    expect(item.data.metadata.time?.format('HH:mm')).toBe('21:00');
  });

  it('resolves wiki links against the vault', async () => {
    const { board: b } = await loadBoard(
      board('kanban-starlane: board', '## L\n\n- [ ] see [[Note]]'),
      {
        files: { 'Note.md': {} },
      }
    );

    expect(b.children[0].children[0].data.metadata.file?.path).toBe('Note.md');
  });

  it('does not fail on a markdown embed of a missing file', async () => {
    const { board: b } = await loadBoard(
      board('kanban-starlane: board', '## L\n\n- [ ] see ![img](Missing.md)')
    );

    expect(b.data.errors).toEqual([]);
    expect(summarize(b).lanes[0].items).toEqual(['see ![img](Missing.md)']);
  });

  it('keeps only the last link/embed as the card file (inherited quirk)', async () => {
    const { board: b } = await loadBoard(
      board('kanban-starlane: board', '## L\n\n- [ ] [[Note]] and ![[pic.png]]'),
      { files: { 'Note.md': {}, 'pic.png': {} } }
    );

    expect(b.children[0].children[0].data.metadata.fileAccessor).toMatchObject({
      target: 'pic.png',
      isEmbed: true,
    });
  });
});

describe('move-* settings', () => {
  const body = '## L\n\n- [ ] Task #tag @{2024-03-05}';

  const titleWith = async (settings: Record<string, unknown>) => {
    const md = board(
      'kanban-starlane: board',
      body,
      JSON.stringify({ 'kanban-starlane': 'board', ...settings })
    );
    return (await loadBoard(md)).board.children[0].children[0].data.title;
  };

  it('keeps tags in the title and moves the date to the footer by default', async () => {
    const { board: b } = await loadBoard(board('kanban-starlane: board', body));
    const { title, metadata } = b.children[0].children[0].data;

    expect(title).toBe('Task #tag');
    expect(metadata.date?.format('YYYY-MM-DD')).toBe('2024-03-05');
  });

  it('keeps the date in the title when it is shown in the text or in both places', async () => {
    expect(await titleWith({ 'date-position': 'body' })).toContain('data-date=');
    expect(await titleWith({ 'date-position': 'both' })).toContain('data-date=');
    expect(await titleWith({ 'date-position': 'footer' })).toBe('Task #tag');
  });

  it('reads the legacy move-dates toggle of a board', async () => {
    expect(await titleWith({ 'move-dates': false })).toContain('data-date=');
    expect(await titleWith({ 'move-dates': true })).toBe('Task #tag');
  });

  it('removes tags and dates from the rendered title when moved to the footer', async () => {
    const { board: b } = await loadBoard(
      board(
        'kanban-starlane: board',
        body,
        '{"kanban-starlane":"board","move-tags":true,"move-dates":true}'
      )
    );
    const { title, titleRaw } = b.children[0].children[0].data;

    expect(title).toBe('Task');
    expect(titleRaw).toBe('Task #tag @{2024-03-05}');
  });
});

describe('tag dates', () => {
  const tagBoard = (body: string, settings: Record<string, unknown> = {}) =>
    board(
      'kanban-starlane: board',
      `## L\n\n${body}`,
      JSON.stringify({ 'kanban-starlane': 'board', 'date-syntax': 'tag', ...settings })
    );
  const firstItem = async (md: string) => (await loadBoard(md)).board.children[0].children[0];

  it('reads the date and time from a tag', async () => {
    const item = await firstItem(tagBoard('- [ ] Task #26-10-14-13-25-20 #work'));
    const { metadata } = item.data;

    expect(metadata.dateStr).toBe('#26-10-14-13-25-20');
    expect(metadata.date?.format('YYYY-MM-DD')).toBe('2026-10-14');
    expect(metadata.time?.format('YYYY-MM-DD HH:mm:ss')).toBe('2026-10-14 13:25:20');
    expect(metadata.tags).toEqual(['#work']);
  });

  it('reads a date without a time', async () => {
    const { metadata } = (await firstItem(tagBoard('- [ ] Task #26-10-14'))).data;

    expect(metadata.date?.format('YYYY-MM-DD')).toBe('2026-10-14');
    expect(metadata.time).toBeUndefined();
  });

  it('uses the first tag date and keeps later ones as tags', async () => {
    const { metadata } = (await firstItem(tagBoard('- [ ] Task #26-10-14 #26-10-15'))).data;

    expect(metadata.date?.format('YYYY-MM-DD')).toBe('2026-10-14');
    expect(metadata.tags).toEqual(['#26-10-15']);
  });

  it('keeps @{…} dates as plain text', async () => {
    const item = await firstItem(tagBoard('- [ ] Task @{2024-03-05} @@{10:30}'));

    expect(item.data.metadata.date).toBeUndefined();
    expect(item.data.metadata.time).toBeUndefined();
    expect(item.data.title).toBe('Task @{2024-03-05} @@{10:30}');
  });

  it('leaves tag dates as tags with the default syntax', async () => {
    const item = await firstItem(board('kanban-starlane: board', '## L\n\n- [ ] Task #26-10-14'));

    expect(item.data.metadata.date).toBeUndefined();
    expect(item.data.metadata.tags).toEqual(['#26-10-14']);
  });

  it('removes the tag date from the title when dates move to the footer', async () => {
    const item = await firstItem(
      tagBoard('- [ ] Task #26-10-14 #work', { 'move-dates': true, 'move-tags': false })
    );

    expect(item.data.title).toBe('Task #work');
    expect(item.data.titleRaw).toBe('Task #26-10-14 #work');
  });

  it('renders the tag date in the title when dates stay in the body', async () => {
    const md = tagBoard('- [ ] Task #26-10-14-13-25-20 #work', { 'date-position': 'body' });
    const { title } = (await firstItem(md)).data;

    expect(title).toContain('data-date="2026-10-14T13:25:20.000Z"');
    expect(title).toContain('kanban-starlane__item-metadata-date');
    expect(title).toContain('kanban-starlane__item-metadata-time');
    expect(title).not.toContain('#26-10-14');
    expect(title).toContain('#work');
  });

  it('keeps the tag date in the title when dates are shown in both places', async () => {
    const md = tagBoard('- [ ] Task #26-10-14 #work', { 'date-position': 'both' });
    const item = await firstItem(md);

    expect(item.data.title).toContain('data-date="2026-10-14');
    expect(item.data.metadata.date?.format('YYYY-MM-DD')).toBe('2026-10-14');
  });

  it('keeps the tag date as written when date tags are shown as written', async () => {
    const md = tagBoard('- [ ] Task #26-10-14-13-25-20 #work', {
      'date-position': 'body',
      'date-tags-as-written': true,
    });
    const { title } = (await firstItem(md)).data;

    // The tag text stays whole inside the date wrapper, so Obsidian renders it as a real tag.
    expect(title).toContain('data-date="2026-10-14T13:25:20.000Z"');
    expect(title).toContain('kanban-starlane__date-tag');
    expect(title).toMatch(/>#26-10-14-13-25-20<\/span> #work$/);
    expect(title).not.toContain('kanban-starlane__item-metadata-time');
  });

  it('keeps the date colour on a tag date shown as written', async () => {
    const md = tagBoard('- [ ] Task #20-01-01', {
      'date-position': 'body',
      'date-tags-as-written': true,
      'date-colors': [{ isBefore: true, color: 'red' }],
    });
    const { title } = (await firstItem(md)).data;

    expect(title).toContain('--date-color: red');
    expect(title).toMatch(/>#20-01-01<\/span>$/);
  });

  it('shows a later tag date as a tag when dates move to the footer', async () => {
    const item = await firstItem(
      tagBoard('- [ ] Task #26-10-14 #26-12-01', { 'move-dates': true, 'move-tags': false })
    );

    expect(item.data.metadata.date?.format('YYYY-MM-DD')).toBe('2026-10-14');
    expect(item.data.title).toBe('Task #26-12-01');
  });

  it('ignores tag dates inside code', async () => {
    const item = await firstItem(
      tagBoard('- [ ] Task `see #26-01-01` #26-10-14', { 'date-position': 'body' })
    );

    expect(item.data.metadata.date?.format('YYYY-MM-DD')).toBe('2026-10-14');
    expect(item.data.title).toContain('`see #26-01-01`');
    expect(item.data.title.match(/<span data-date/g)).toHaveLength(1);
  });

  it('drops the date and time when the file loses them', async () => {
    const md = tagBoard('- [ ] Task #26-10-14-09-30-00');
    const { stateManager, view } = await loadBoard(md);

    view.data = md.replace('#26-10-14-09-30-00', '#26-10-14');
    await stateManager.reparseBoardFromMd();
    let { metadata } = stateManager.state.children[0].children[0].data;
    expect(metadata.date?.format('YYYY-MM-DD')).toBe('2026-10-14');
    expect(metadata.time).toBeUndefined();

    view.data = md.replace(' #26-10-14-09-30-00', '');
    await stateManager.reparseBoardFromMd();
    ({ metadata } = stateManager.state.children[0].children[0].data);
    expect(metadata.date).toBeUndefined();
    expect(metadata.time).toBeUndefined();
  });

  it('finds the card by its date in search', async () => {
    const item = await firstItem(tagBoard('- [ ] Task #26-10-14'));

    expect(item.data.titleSearch).toContain('#26-10-14');
    expect(item.data.titleSearch).toContain('october 14, 2026');
  });
});

describe('settings and frontmatter', () => {
  it('reads settings from the footer code block', async () => {
    const { board: b } = await loadBoard(readFixture('boards/full-featured.md'), {
      files: { 'Some Note.md': {}, 'image.png': {} },
    });

    expect(b.data.settings).toMatchObject({
      'kanban-starlane': 'board',
      'lane-width': 300,
      'show-checkboxes': true,
    });
  });

  it('treats the legacy "basic" view as "board"', async () => {
    const { board: b } = await loadBoard(board('kanban-starlane: basic', '## L'));
    expect(b.data.settings['kanban-starlane']).toBe('board');
  });

  it('moves setting keys found in frontmatter into the settings footer on save', async () => {
    const md = '---\nkanban-starlane: board\nlane-width: 300\ncustom: kept\n---\n\n## L\n';
    const { toMarkdown } = await loadBoard(md);
    const out = toMarkdown();

    expect(out).toContain('custom: kept');
    expect(out).not.toMatch(/^lane-width:/m);
    expect(out).toContain('"lane-width":300');
  });

  it('reports malformed frontmatter as a board error', async () => {
    const { board: b } = await loadBoard('--\nkanban-starlane: board\n---\n\n## L\n');
    expect(b.data.errors.length).toBeGreaterThan(0);
  });

  it('reports malformed settings JSON as a board error', async () => {
    const { board: b } = await loadBoard(board('kanban-starlane: board', '## L', '{not json'));
    expect(b.data.errors.length).toBeGreaterThan(0);
  });
});

describe('serialization', () => {
  it('indents multi-line cards with tabs when the vault uses tabs', async () => {
    const md = board('kanban-starlane: board', '## L\n\n- [ ] one\n    two');
    const { toMarkdown } = await loadBoard(md, { vaultConfig: { useTab: true } });

    expect(toMarkdown()).toContain('- [ ] one\n\ttwo');
  });

  it('writes lane <br> breaks and WIP limits back', async () => {
    const { toMarkdown } = await loadBoard(board('kanban-starlane: board', '## A<br>B (2)'));
    expect(toMarkdown()).toContain('## A<br>B (2)');
  });
});

describe('service block markers in lane text', () => {
  // Only a real block ends a lane: text that merely starts like a marker is a description.
  for (const marker of [
    '%% kanban-starlane:epics',
    '%% kanban-starlane:relations',
    '%% kanban-starlane:history',
    '%% kanban-starlane:settings',
  ]) {
    it(`keeps the cards after a description starting with "${marker}"`, async () => {
      const md = board(
        'kanban-starlane: board',
        `## Todo\n\n${marker} notes for later\n\n- [ ] Keep me`
      );
      const { board: b, toMarkdown } = await loadBoard(md);

      expect(summarize(b).lanes[0].items).toEqual(['Keep me']);
      expect(b.children[0].data.description).toBe(`${marker} notes for later`);
      expect(toMarkdown()).toContain(`${marker} notes for later\n\n- [ ] Keep me\n`);
    });
  }
});

describe('card history block', () => {
  it('reads the history by block id and keeps lanes and archive intact', async () => {
    const { board: b } = await loadBoard(readFixture('boards/card-history.md'));

    expect(summarize(b).lanes.map((l) => l.items)).toEqual([
      ['Write report', 'No history yet'],
      [],
    ]);
    expect(summarize(b).archive).toEqual(['Old card']);
    expect(Object.keys(b.data.history)).toEqual(['k3f9a2', 'm1x2c3']);
    expect(b.data.history.k3f9a2[1]).toEqual({ at: '2026-09-25T18:10:00+03:00', type: 'edited' });
  });

  it('keeps an unreadable history block as it is', async () => {
    const md = readFixture('boards/card-history.md').replace('"k3f9a2":[', '"k3f9a2":[[');
    const { board: b, toMarkdown } = await loadBoard(md);

    expect(b.data.errors).toEqual([]);
    expect(b.data.history).toBeUndefined();
    expect(toMarkdown()).toBe(md);
  });

  it('keeps a history block of the wrong shape as it is', async () => {
    const md = readFixture('boards/card-history.md').replace(
      /"m1x2c3":\[.*\]\n/,
      '"m1x2c3":"not events"\n'
    );
    const { board: b, toMarkdown } = await loadBoard(md);

    expect(b.data.history).toBeUndefined();
    expect(b.data.historyRaw).toContain('"not events"');
    expect(toMarkdown()).toBe(md);
  });

  it('never reads the history block as settings', async () => {
    const md = readFixture('boards/card-history.md').replace(
      /\n\n%% kanban-starlane:settings[\s\S]*$/,
      ''
    );
    const { board: b, toMarkdown } = await loadBoard(md);

    expect(b.data.errors).toEqual([]);
    expect(Object.keys(b.data.settings)).toEqual(['kanban-starlane']);
    expect(toMarkdown()).toContain(
      '\n%% kanban-starlane:settings\n```\n{"kanban-starlane":"board"}\n```\n%%'
    );
  });

  it('keeps the history when the file is re-read', async () => {
    const md = readFixture('boards/card-history.md');
    const { stateManager, view } = await loadBoard(md);

    view.data = md.replace('"type":"edited"}', '"type":"edited"},{"at":"x","type":"edited"}');
    await stateManager.reparseBoardFromMd();

    expect(stateManager.state.data.history.k3f9a2).toHaveLength(3);
    expect(stateManager.state.data.history.m1x2c3).toHaveLength(3);
  });
});

it('keeps timer history on the owning card', async () => {
  const { board: b } = await loadBoard(readFixture('boards/timers.md'));
  expect(b.data.history.write1.map((e) => e.type)).toEqual(['timer-start', 'timer-stop']);
});
