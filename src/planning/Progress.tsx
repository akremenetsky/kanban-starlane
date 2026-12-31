import { c } from 'src/components/helpers';
import { t } from 'src/lang/helpers';
import { moment } from 'src/shared/moment';

import { type Area, type PlannedCard, workload } from '../../packages/core/src/planning';

export function dateRange(start: string, end: string) {
  const from = moment(start),
    to = moment(end);
  return (
    from.format(from.isSame(to, 'month') ? 'D' : from.isSame(to, 'year') ? 'D MMM' : 'D MMM YYYY') +
    ' – ' +
    to.format('D MMM YYYY')
  );
}

export function areaColor(area?: Area) {
  return area && /^#[0-9a-f]{6}$/i.test(area.color) ? area.color : 'var(--interactive-accent)';
}

export function AreaTag({ area, label }: { area?: Area; label?: string }) {
  return (
    <span className={c('area-tag')} title={area?.icon}>
      <svg width="9" height="9" aria-hidden="true">
        <circle cx="4.5" cy="4.5" r="4.5" fill={areaColor(area)} />
      </svg>
      {area?.name ?? label}
    </span>
  );
}

export function Progress({ entries, capacity }: { entries: PlannedCard[]; capacity?: number }) {
  const summary = workload(entries);
  const points = summary.totals.filter((q) => q.unit === 'points');
  const minutes = summary.totals.find((q) => q.unit === 'minutes');
  const parts = [
    ...(points.length
      ? [t('Points by scale') + ' · ' + points.map((q) => q.amount).join(' / ')]
      : []),
    ...(minutes ? [t('Estimated minutes') + ' · ' + minutes.amount] : []),
    t('Unestimated') + ' · ' + summary.missing,
  ];
  const count = capacity === undefined ? summary.cards : summary.cards + ' / ' + capacity;
  return (
    <div className={c('planning-load')}>
      <h3>
        {t('Workload')} · {t('Cards')} · {count}
      </h3>
      {capacity !== undefined && capacity > 0 && (
        <progress
          aria-label={t('Workload')}
          max={capacity}
          value={Math.min(capacity, summary.cards)}
        />
      )}
      <small>{parts.join('  •  ')}</small>
    </div>
  );
}
