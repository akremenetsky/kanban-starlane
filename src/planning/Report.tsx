import { Notice } from 'obsidian';
import { useRef, useState } from 'preact/compat';
import { c } from 'src/components/helpers';
import { t } from 'src/lang/helpers';

import {
  type MeasurementChange,
  type PlanningData,
  type ReportGroup,
  measurementChanges,
  periodReport,
} from '../../packages/core/src/planning';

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
  data,
  start,
  end,
  today,
}: {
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
