import { describe, expect, it } from 'vitest';

import { changeStatus, readBoard } from '../../../packages/core/src/board';
import { readFixture } from '../../setup/fixtures';
import { loadBoard } from '../../setup/harness';

const fixture = readFixture('boards/card-history.md');
const command = { blockId: 'k3f9a2', done: true, actor: 'test', operationId: 'one' };
const clock = () => new Date(0);

describe('standalone block identity', () => {
  it('never targets the first line when a second ID changes plugin identity', async () => {
    const source = fixture.replace('report ^k3f9a2', 'report ^k3f9a2\n    detail ^other');
    const { board } = await loadBoard(source);
    expect(board.children[0].children[0].data.blockId).toBe('other');
    expect(() => changeStatus(source, command, clock)).toThrow();
    expect(readBoard(source).cards[0].id).toBeUndefined();
  });
  it('rejects a duplicate on the continuation of another card', async () => {
    const source = fixture.replace('No history yet', 'No history yet\n    detail ^k3f9a2');
    const { board } = await loadBoard(source);
    expect(board.children[0].children.map((i) => i.data.blockId)).toEqual(['k3f9a2', 'k3f9a2']);
    expect(() => changeStatus(source, command, clock)).toThrow();
  });
  it('keeps literal IDs inside fenced code out of the identity check', async () => {
    const source = fixture.replace(
      'No history yet',
      'No history yet\n    ```\n    detail ^k3f9a2\n    ```'
    );
    const { board } = await loadBoard(source);
    expect(board.children[0].children[1].data.blockId).toBeUndefined();
    expect(changeStatus(source, command, clock)).toContain('[x] Write report');
  });
  it('leaves a custom Tasks mark to the host', async () => {
    const source = fixture.replace('[ ] Write', '[/] Write');
    const { board } = await loadBoard(source);
    expect(readBoard(source).cards[0].mark).toBe(board.children[0].children[0].data.checkChar);
    expect(() => changeStatus(source, command, clock)).toThrow('Requires host integration');
  });
});
