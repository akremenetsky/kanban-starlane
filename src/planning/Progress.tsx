import { t } from 'src/lang/helpers';

import { type PlannedCard, workload } from '../../packages/core/src/planning';

export function Progress({ entries }: { entries: PlannedCard[] }) {
  const summary = workload(entries);
  const points = summary.totals.filter((q) => q.unit === 'points');
  const minutes = summary.totals.find((q) => q.unit === 'minutes');
  const parts = [
    t('Cards') + ' · ' + summary.cards,
    ...(points.length
      ? [t('Points by scale') + ' · ' + points.map((q) => q.amount).join(' / ')]
      : []),
    ...(minutes ? [t('Estimated minutes') + ' · ' + minutes.amount] : []),
    t('Unestimated') + ' · ' + summary.missing,
  ];
  return <small>{parts.join('  •  ')}</small>;
}
