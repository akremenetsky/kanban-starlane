import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { inspectSetup } from '../../agent-kit/verify.mjs';

function example(provider = 'hermes') {
  const record = JSON.parse(readFileSync('agent-kit/example-setup.json', 'utf8'));
  record.expected.provider = provider;
  record.observed.provider = provider;
  if (provider === 'openclaw') record.observed.gateway = true;
  return record;
}

describe.each(['hermes', 'openclaw', 'generic'])('%s offline setup inspection', (provider) => {
  it('accepts the same job twice without changing it or creating a new one', () => {
    const record = example(provider);
    const before = JSON.stringify(record);
    for (let i = 0; i < 2; i++) {
      expect(inspectSetup(record)).toEqual({
        asOf: record.observed.at,
        mode: 'consistent',
        issues: [],
      });
    }
    expect(JSON.stringify(record)).toBe(before);
  });

  it('keeps paused jobs and catches duplicates even with a different ID', () => {
    const record = example(provider);
    const jobs = record.observed.jobs;
    jobs[0].enabled = false;
    expect(inspectSetup(record).issues).toContain('Morning: paused');
    jobs.push({ ...jobs[0], id: 'second', enabled: true });
    expect(inspectSetup(record)).toMatchObject({
      mode: 'manual',
      issues: ['Morning: duplicate jobs'],
    });
  });
  it('distinguishes revoking the grant from stopping a job', () => {
    const record = example(provider);
    record.observed.access = 'revoked';
    expect(inspectSetup(record).issues).toContain('access revoked');
    record.expected.routines = [];
    expect(inspectSetup(record).issues).toContain('Morning: still enabled');
    record.expected.disconnect = true;
    expect(inspectSetup(record).issues).toEqual(['Morning: still enabled']);
    record.observed.jobs[0].enabled = false;
    expect(inspectSetup(record)).toMatchObject({ mode: 'manual', issues: [] });
    record.observed.access = 'verified';
    expect(inspectSetup(record).issues).toEqual(['verify revocation']);
    record.expected.disconnect = false;
    record.observed.access = 'revoked';
    expect(inspectSetup(record)).toMatchObject({ mode: 'manual', issues: ['access revoked'] });
    record.observed.access = 'verified';
    expect(inspectSetup(record)).toMatchObject({ mode: 'manual', issues: [] });
  });

  it('checks the actual scheduled session and recipient, independent of scheduler availability', () => {
    const record = example(provider);
    const { observed } = record;
    for (const changes of [
      { scheduler: false },
      { inventoryComplete: false },
      { provider: 'unrelated' },
      { access: 'unknown' },
      { jobs: [] as unknown[] },
      { delivery: { ...observed.delivery, recipient: 'different' } },
      { delivery: { ...observed.delivery, private: false } },
      { delivery: { ...observed.delivery, confirmed: false } },
      { delivery: { ...observed.delivery, testId: 'other' } },
      { delivery: null },
    ])
      expect(inspectSetup({ ...record, observed: { ...observed, ...changes } }).mode).toBe(
        'manual'
      );
    for (const changes of [
      { sources: ['project', 'unapproved'] },
      { sources: [] as string[] },
      { profile: 'Autonomous' },
      { readOnly: false },
      { verifiedInJob: false },
      { recipient: 'other' },
      { workspace: 'unknown' },
      { private: false },
      { timeZone: 'UTC' },
      { nextRun: observed.at },
      { nextRun: '2027-01-06T09:00:00Z' },
      { nextRun: '2027-01-06T09:00:00' },
      { id: '' },
    ])
      expect(
        inspectSetup({
          ...record,
          observed: { ...observed, jobs: [{ ...observed.jobs[0], ...changes }] },
        }).mode
      ).toBe('manual');
  });
});

it('compares separate workspace inventories and rejects unscoped jobs', () => {
  const record = example();
  const [job] = record.observed.jobs;
  record.observed.jobs.push({ ...job, workspace: 'unrelated' });
  expect(inspectSetup(record).mode).toBe('consistent');
  delete record.observed.jobs[1].workspace;
  expect(inspectSetup(record).mode).toBe('manual');
});

it('requires Gateway evidence specifically for OpenClaw', () => {
  const record = example('openclaw');
  delete record.observed.gateway;
  expect(inspectSetup(record).issues).toContain('Gateway unavailable');
});

it('checks all four routines and resolves the agreed local time across DST', () => {
  const record = example('generic');
  const routines = ['Morning', 'Weekly focus', 'Weekly review', 'Period close'];
  record.expected.routines = routines.map((key) => ({ key, nextLocal: '2027-03-15T09:00' }));
  record.expected.timeZone = 'America/New_York';
  record.observed.at = '2027-03-13T18:00:00Z';
  record.observed.jobs = routines.map((key, i) => ({
    ...record.observed.jobs[0],
    id: String(i),
    key,
    timeZone: 'America/New_York',
    nextRun: '2027-03-15T13:00:00Z',
  }));
  expect(inspectSetup(record).mode).toBe('consistent');
  record.observed.jobs[3].nextRun = '2027-03-15T14:00:00Z';
  expect(inspectSetup(record).issues).toEqual(['Period close: wrong next run']);
});

it('reports separate CLI exit codes and never echoes the submitted data', () => {
  const run = (input: string) =>
    spawnSync(process.execPath, ['agent-kit/check-setup.mjs'], {
      input,
      encoding: 'utf8',
      stdio: 'pipe',
    });
  const record = example();
  const ok = run(JSON.stringify(record));
  expect(ok.status).toBe(0);
  expect(JSON.parse(ok.stdout).mode).toBe('consistent');
  record.observed.delivery.recipient = 'secret@example.invalid';
  const mismatch = run(JSON.stringify(record));
  expect(mismatch.status).toBe(1);
  expect(JSON.parse(mismatch.stdout).issues).toEqual(['verify test receipt']);
  expect(mismatch.stdout + mismatch.stderr).not.toContain('secret');
  for (const input of [
    'secret@example.invalid',
    '{}',
    JSON.stringify({
      ...record,
      expected: { ...record.expected, timeZone: 'secret@example.invalid' },
      observed: {
        ...record.observed,
        jobs: [{ ...record.observed.jobs[0], timeZone: 'secret@example.invalid' }],
      },
    }),
  ]) {
    const invalid = run(input);
    expect(invalid.status).toBe(2);
    expect(invalid.stderr).toMatch(/Invalid setup snapshot/);
    expect(invalid.stdout + invalid.stderr).not.toContain('secret@');
  }
});
