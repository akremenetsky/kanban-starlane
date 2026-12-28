import type { Plugin } from 'obsidian';
import { registerSession } from 'src/plugin/session';
import { afterEach, expect, it, vi } from 'vitest';

function host(enabled = true) {
  const adapter = {
    stat: vi.fn(async () => (enabled ? { type: 'folder' } : null)),
    write: vi.fn(async (_file: string, _text: string) => {}),
    remove: vi.fn(async (_file: string) => {}),
    exists: vi.fn(async (_file: string) => true),
  };
  const register = vi.fn<(cleanup: () => void) => void>();
  const start = () =>
    registerSession({ app: { vault: { adapter } }, register } as unknown as Plugin);
  return { start, adapter, register };
}

afterEach(() => {
  vi.useRealTimers();
});

it('does not create guard files in an ordinary vault', async () => {
  const { start, adapter, register } = host(false);
  await start();
  expect(adapter.write).not.toHaveBeenCalled();
  expect(register).not.toHaveBeenCalled();
});

it('publishes before waiting for a pending writer and removes only its own marker', async () => {
  vi.useFakeTimers();
  const { start, adapter, register } = host();
  const ready = vi.fn();
  const loaded = start().then(ready);
  await vi.advanceTimersByTimeAsync(150);
  expect(ready).not.toHaveBeenCalled();
  expect(adapter.write).toHaveBeenCalledBefore(adapter.exists);
  expect(adapter.exists).toHaveBeenCalledWith('.starlane-session/writer.lock');
  adapter.exists.mockResolvedValue(false);
  await vi.advanceTimersByTimeAsync(100);
  await loaded;
  expect(ready).toHaveBeenCalledOnce();
  expect(adapter.remove).not.toHaveBeenCalled();
  register.mock.calls[0][0]();
  await Promise.resolve();
  expect(adapter.remove).toHaveBeenCalledExactlyOnceWith(adapter.write.mock.calls[0][0]);
});

it('never clears a stalled writer or opens views behind its back', async () => {
  vi.useFakeTimers();
  const { start, adapter } = host();
  const refused = expect(start()).rejects.toThrow('writer.lock');
  await vi.advanceTimersByTimeAsync(5100);
  await refused;
  expect(adapter.remove).not.toHaveBeenCalled();
});

it('keeps the marker through view teardown and overlapping background saves', async () => {
  const { start, adapter, register } = host();
  adapter.exists.mockResolvedValue(false);
  const track = await start();
  let release!: () => void;
  track(
    new Promise<void>((resolve) => {
      release = resolve;
    })
  );
  register.mock.calls[0][0]();
  let finish!: () => void;
  track(
    new Promise<void>((resolve) => {
      finish = resolve;
    })
  );
  release();
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(adapter.remove).not.toHaveBeenCalled();
  finish();
  await vi.waitFor(() => expect(adapter.remove).toHaveBeenCalledOnce());
});

it('leaves the marker for recovery if a pending save fails during shutdown', async () => {
  const { start, adapter, register } = host();
  adapter.exists.mockResolvedValue(false);
  const track = await start();
  track(Promise.reject(Error('write failed')));
  register.mock.calls[0][0]();
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(adapter.remove).not.toHaveBeenCalled();
});
