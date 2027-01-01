import { useState } from 'preact/compat';
import { Horizon } from 'src/components/StarlaneArt';
import { c } from 'src/components/helpers';
import { t } from 'src/lang/helpers';

import { goalHierarchy, goalProgress } from '../../packages/core/src/planning';
import { GoalEditor, confidence, statuses } from './GoalEditor';
import { AreaTag, areaColor } from './Progress';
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
      <header className={c('plan-heading')}>
        <h2>{t('Goals')}</h2>
        <button className={c('planning-new') + ' mod-cta'} onClick={() => setEditing({})}>
          {t('New goal')}
        </button>
      </header>
      {!data.goals.length && (
        <article className={c('plan-empty')}>
          <h3>{t('What would you like to achieve?')}</h3>
          <Horizon />
        </article>
      )}
      <div className={c('planning-grid')}>
        {data.goals.map((goal) => {
          const p = goalProgress(goal, today, activities),
            area = data.areas.find((a) => a.id === goal.areaId),
            m = goal.metric;
          const results = store.week.outcomes.filter((item) => item.goalId === goal.id);
          return (
            <article key={goal.id} style={{ '--plan-color': areaColor(area) }}>
              <div className={c('plan-meta')}>
                <AreaTag area={area} label={t('Goals')} />
                <small>{statuses()[goal.status]}</small>
              </div>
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
              {results.length > 0 && (
                <div className={c('goal-results')}>
                  <small>{t('Weekly focus')}</small>
                  {results.map((r, i) => (
                    <p key={i}>{r.result}</p>
                  ))}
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
