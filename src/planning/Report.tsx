import { Notice } from 'obsidian';
import { useEffect, useRef, useState } from 'preact/compat';
import { c } from 'src/components/helpers';
import { t } from 'src/lang/helpers';
import { moment } from 'src/shared/moment';

import {
  type MeasurementChange,
  type PlanningData,
  type ReportGroup,
  elapsedClock,
  measurementChanges,
  periodReport,
  reviewCards,
  reviewTimers,
  reviewTiming,
} from '../../packages/core/src/planning';
import type { PlanningStore } from './store';

function plain(text: string) {
  return text.replace(/[\r\n]+/g, ' ').replace(/[\\`*_{}[\]()<>#+.!|~-]/g, '\\$&');
}

function measurementText(row: MeasurementChange) {
  const { before, after, delta, unit } = row;
  const reading = (value: number) => [String(value), unit].filter(Boolean).join(' ');
  if (!after) return t('No measurement in this period');
  const current = reading(after.value) + ' (' + after.day + ')';
  if (!before || delta === undefined) return current + ' · ' + t('No earlier measurement');
  const previous =
    (row.baseline ? t('Baseline') + ' ' : '') + reading(before.value) + ' (' + before.day + ')';
  return previous + ' → ' + current + ' · Δ ' + (delta > 0 ? '+' : '') + reading(delta);
}

export function Report({
  store,
  data,
  start,
  end,
  today,
}: {
  store: PlanningStore;
  data: PlanningData;
  start: string;
  end: string;
  today: string;
}) {
  const field = useRef<HTMLTextAreaElement>(null);
  async function copy() {
    const input = field.current;
    if (!input) return;
    try {
      await input.win.navigator.clipboard.writeText(input.value);
      new Notice(t('Copied'));
    } catch {
      input.select();
      new Notice(t('Copy the selected text manually.'));
    }
  }
  const [group, setGroup] = useState<ReportGroup>('goalId');
  const [excluded, setExcluded] = useState<string[]>([]);
  const boards = [
    ...new Set(
      data.days
        .filter((d) => d.day >= start && d.day <= end)
        .flatMap((d) => [
          ...d.cards.map((i) => i.card.board),
          ...d.changes.flatMap((ch) => (ch.type === 'add' ? [ch.item.card.board] : [])),
        ])
    ),
  ].sort();
  const selected = boards.filter((b) => !excluded.includes(b));
  const { days, groups, missingDays } = periodReport(data.days, { start, end }, group, selected);
  const cards = reviewCards(data.days, { start, end: end < today ? end : today }, selected);
  const paths = JSON.stringify([...new Set(cards.map((item) => item.card.board))]);
  const [, refresh] = useState(0);
  useEffect(() => {
    let active = true;
    const load = async () => {
      for (const path of JSON.parse(paths) as string[]) {
        if (!active) return;
        try {
          await store.load(path);
        } catch {
          /* Missing evidence is counted below. */
        }
      }
      if (active) refresh((v) => v + 1);
    };
    void load();
    return () => {
      active = false;
    };
  }, [paths, store]);
  const timing = reviewTiming(cards, { start, end }, today, (card) => store.timing(card));
  // Local midnights can be 23 or 25 hours apart.
  const timers = reviewTimers(
    cards.map((item) => store.timerEvents(item.card)),
    {
      start: moment(start, 'YYYY-MM-DD').valueOf(),
      end: moment(end < today ? end : today, 'YYYY-MM-DD')
        .add(1, 'day')
        .valueOf(),
    }
  );
  const summary = [
    t('Median lead time in calendar days') + ' · ' + (timing.median ?? '—'),
    t('Completed cards with history') + ' · ' + timing.completed.length,
    t('Open cards without recorded activity for at least 7 days') + ' · ' + timing.inactive.length,
    t('Insufficient history') + ' · ' + timing.missing,
  ];
  const timerSummary = [
    t('Tracked time') +
      ' · ' +
      (timers.minutes === undefined ? '—' : elapsedClock(Math.round(timers.minutes * 60000))),
    t('Cards without recorded intervals') + ' · ' + timers.missing,
    t('Unfinished timers') + ' · ' + timers.unfinished,
    ...(timers.invalid ? [t('Cards with invalid timer events') + ' · ' + timers.invalid] : []),
  ];
  const timerNote = t(
    'Only finished intervals on planned and added cards count. Overlaps count once.'
  );
  const review = data.reviews.find((r) => r.period.start === start && r.period.end === end);
  const options = { goalId: t('Card goal'), tags: t('Tags'), lane: t('List') };
  const name = (value?: string) =>
    value
      ? group === 'goalId'
        ? (data.goals.find((g) => g.id === value)?.outcome ?? t('Unavailable'))
        : value
      : t('No recorded group');
  const counts = (row: (typeof groups)[number]) =>
    [
      t('Morning plan') + ' ' + row.plannedDone + '/' + row.planned,
      t('Added later') + ' ' + row.addedDone + '/' + row.added,
      t('Total completed') + ' ' + (row.plannedDone + row.addedDone),
    ].join(' · ');
  const measurements =
    selected.length === boards.length ? measurementChanges(data.goals, { start, end }, today) : [];
  if (!days.length && !boards.length && !measurements.length) return null;
  const markdown = [
    '# ' + t('Review') + ' · ' + start + ' — ' + end,
    '',
    ...selected.map((b) => '- ' + plain(b)),
    '',
    t('Days without a snapshot') + ' · ' + missingDays,
    '',
    ...days.map(
      (d) =>
        '- ' +
        d.day +
        ' · ' +
        counts(d) +
        ' · ' +
        t('Carried over') +
        ' ' +
        d.carried +
        ' · ' +
        t('Withdrawn') +
        ' ' +
        d.withdrawn +
        ' · ' +
        t('Reopened') +
        ' ' +
        d.reopened
    ),
    ...(groups.length
      ? [
          '',
          '## ' + options[group],
          '',
          t('Counts refer to daily plans. Tag groups can overlap.'),
          '',
          ...groups.map((g) => '- ' + plain(name(g.name)) + ' · ' + counts(g)),
        ]
      : []),
    ...(cards.length
      ? ['', ...[...summary, ...timerSummary, timerNote].map((line) => '- ' + line)]
      : []),
    ...(measurements.length
      ? [
          '',
          '## ' + t('Goal measurements'),
          '',
          ...measurements.map(
            (row) => '- ' + plain(row.outcome) + ' · ' + plain(measurementText(row))
          ),
        ]
      : []),
    ...(review && selected.length === boards.length
      ? [
          '',
          '## ' + t('What changed?'),
          '',
          plain(review.conclusion),
          '',
          '## ' + t('Next adjustment'),
          '',
          plain(review.next),
        ]
      : []),
  ].join('\n');
  return (
    <>
      {cards.length > 0 && (
        <article className={c('planning-timing')}>
          <h3>{summary[0]}</h3>
          <p>{summary.slice(1).join(' · ')}</p>
          {timing.inactive.length > 0 && (
            <details className={c('planning-inactive')}>
              <summary>{t('Last recorded activity')}</summary>
              <ul>
                {timing.inactive.map((row, i) => (
                  <li key={i}>
                    {row.last} · {row.title}
                  </li>
                ))}
              </ul>
            </details>
          )}
          <p>{t('From creation to completion. Each planned card counts once.')}</p>
          <h3>{timerSummary[0]}</h3>
          <p>{timerSummary.slice(1).join(' · ')}</p>
          <p>{timerNote}</p>
        </article>
      )}
      {measurements.length > 0 && (
        <article className={c('planning-measurements')}>
          <h3>{t('Goal measurements')}</h3>
          {measurements.map((row) => (
            <p key={row.goalId}>
              <b>{row.outcome}</b>
              <br />
              {measurementText(row)}
            </p>
          ))}
        </article>
      )}
      <details className={c('planning-report')}>
        <summary>{t('Markdown report')}</summary>
        {boards.length > 0 && (
          <label>
            {t('Group by')}
            <select value={group} onChange={(e) => setGroup(e.currentTarget.value as ReportGroup)}>
              {Object.entries(options).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        )}
        {boards.map((b) => (
          <label key={b}>
            <input
              type="checkbox"
              checked={selected.includes(b)}
              onChange={() =>
                setExcluded(
                  selected.includes(b) ? [...excluded, b] : excluded.filter((v) => v !== b)
                )
              }
            />
            {b}
          </label>
        ))}
        {(selected.length > 0 || measurements.length > 0) && (
          <>
            <textarea
              ref={field}
              aria-label={t('Markdown report')}
              readOnly
              value={markdown}
              rows={10}
            />
            <button type="button" onClick={() => void copy()}>
              {t('Copy report')}
            </button>
          </>
        )}
      </details>
    </>
  );
}
