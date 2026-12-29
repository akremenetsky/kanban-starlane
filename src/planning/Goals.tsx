import { useState } from 'preact/compat';
import { c } from 'src/components/helpers';
import { t } from 'src/lang/helpers';

import { goalHierarchy, goalProgress } from '../../packages/core/src/planning';
import { GoalEditor, confidence, statuses } from './GoalEditor';
import type { PlanningStore } from './store';

const percent = new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 1 });
export function Goals({ store }: { store: PlanningStore }) {
  const [editing, setEditing] = useState<{ id?: string }>();
  const { data, today } = store;
  if (editing)
    return (
      <GoalEditor
        store={store}
        goal={data.goals.find((g) => g.id === editing.id)}
        close={() => setEditing(undefined)}
      />
    );
  const { children } = goalHierarchy(data.goals);
  const byId = new Map(data.goals.map((g) => [g.id, g]));
  const activities = store.activities();
  return (
    <>
      <button className={c('planning-new')} onClick={() => setEditing({})}>
        {t('New goal')}
      </button>
      <div className={c('planning-grid')}>
        {data.goals.map((goal) => {
          const p = goalProgress(goal, today, activities),
            area = data.areas.find((a) => a.id === goal.areaId),
            m = goal.metric;
          return (
            <article key={goal.id}>
              <small>
                {area && /^#[0-9a-f]{6}$/i.test(area.color) && (
                  <svg width="10" height="10" aria-hidden="true">
                    <circle cx="5" cy="5" r="5" fill={area.color} />
                  </svg>
                )}{' '}
                {area?.icon} {area?.name} · {statuses()[goal.status]}
              </small>
              <h3>{goal.outcome}</h3>
              {goal.parentId && (
                <p>
                  {t('Parent goal')} · {byId.get(goal.parentId)?.outcome}
                </p>
              )}
              <p>
                {goal.period.start} — {goal.period.end ?? t('Open ended')}
              </p>
              {m.kind === 'weekly' && (
                <b>
                  {t('Weeks meeting target')} · {p.value} / {p.weeks}
                </b>
              )}
              {m.kind === 'cumulative' && (
                <b>
                  {p.value} / {m.target} {t('Total events')}
                </b>
              )}
              {(m.kind === 'numeric' || m.kind === 'maintenance') && p.value !== undefined && (
                <b>
                  {p.value} {m.unit}
                  {m.kind === 'numeric' && ' · ' + percent.format(p.progress)}
                </b>
              )}
              {m.kind === 'numeric' && (
                <small>
                  {t('Baseline')} {m.start} → {t('Target')} {m.target}
                </small>
              )}
              {m.kind === 'maintenance' && (
                <small>
                  {t('Minimum')} {m.min} · {t('Maximum')} {m.max} {m.unit}
                </small>
              )}
              {m.kind === 'maintenance' && p.value === undefined && (
                <p>{t('No measurement in this period')}</p>
              )}
              {m.kind === 'milestone' && m.achievedOn && (
                <p>
                  {t('Achieved on')} · {m.achievedOn}
                </p>
              )}
              {p.bar !== undefined && <progress aria-label={goal.outcome} max={1} value={p.bar} />}
              {p.thisWeek !== undefined && m.kind === 'weekly' && (
                <p>
                  {t('This week')} · {p.thisWeek} / {m.threshold}
                </p>
              )}
              {p.pace && (
                <p className={c('goal-pace')} data-pace={p.pace}>
                  {
                    { 'on-track': t('On track'), near: t('Slightly behind'), behind: t('Behind') }[
                      p.pace
                    ]
                  }
                </p>
              )}
              {p.inRange !== undefined && <p>{p.inRange ? t('In range') : t('Outside range')}</p>}
              {goal.confidence && (
                <p>
                  {t('Confidence')} · {confidence()[goal.confidence]}
                </p>
              )}
              <p>
                {t('Last activity')} · {p.lastActivity ?? '—'}
              </p>
              {goal.measurements.length > 0 && (
                <details>
                  <summary>
                    {t('Measurements')} · {p.lastMeasurement ?? '—'}
                  </summary>
                  {/* The last reading entered on a date determines that day's result. */}
                  {goal.measurements
                    .slice()
                    .reverse()
                    .sort((a, b) => b.day.localeCompare(a.day))
                    .map(({ day, value }, i) => (
                      <p key={day + i}>
                        {day} · {value} {'unit' in m && m.unit}
                      </p>
                    ))}
                </details>
              )}
              {p.needsReview && <p>{t('Review overdue')}</p>}
              {goal.review && (
                <div>
                  <p>{goal.review.reason}</p>
                  {goal.review.score !== undefined && (
                    <p>
                      {t('Score (0–1)')} · {goal.review.score}
                    </p>
                  )}
                </div>
              )}
              {children.has(goal.id) && (
                <div>
                  <small>{t('Child goals')}</small>
                  <ul>
                    {children.get(goal.id).map((child) => (
                      <li key={child.id}>
                        {child.outcome} · {statuses()[child.status]}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <button onClick={() => setEditing({ id: goal.id })}>{t('Edit goal')}</button>
            </article>
          );
        })}
      </div>
    </>
  );
}
