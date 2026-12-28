import { archiveImpact } from 'src/state/archiveImpact';
import { expect, it } from 'vitest';

import { readFixture } from '../../setup/fixtures';
import { loadBoard } from '../../setup/harness';

it.each([true, false])(
  'compares both policies regardless of the current switch (%s)',
  async (separate) => {
    const { board: b } = await loadBoard(
      readFixture('boards/completion-rules.md').replace(
        '"separate-archive":true',
        '"separate-archive":' + String(separate)
      )
    );
    b.data.relations = {
      s9p1ke: [
        { type: 'blocks', card: 'k3f9a2' },
        { type: 'blocks', card: 'm7p2q1' },
      ],
      k3f9a2: [{ type: 'blocks', card: 'm7p2q1' }],
    };
    const before = JSON.stringify(b);
    expect(archiveImpact(b)).toEqual({ unfinished: 1, epics: 1, blocked: 1 });
    expect(JSON.stringify(b)).toBe(before);
    b.data.doneMarks = ['x', 'D'];
    b.data.archive[0].data.checkChar = 'D';
    expect(archiveImpact(b)).toEqual({ unfinished: 0, epics: 0, blocked: 0 });
  }
);
