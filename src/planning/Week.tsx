import { useState } from 'preact/compat';
import { Horizon, Star } from 'src/components/StarlaneArt';
import { c } from 'src/components/helpers';
import { t } from 'src/lang/helpers';
import { moment } from 'src/shared/moment';

import { type CardRef, cardKey, carryOutcome, weekGaps } from '../../packages/core/src/planning';
import { AreaTag, Progress, areaColor, dateRange } from './Progress';
import { type PlanningStore, same } from './store';

export function Task({
  store,
  card,
  title,
}: {
  store: PlanningStore;
  card: CardRef;
  title?: string;
}) {
  const live = store.describe(card);
  return (
    <label className={c('planning-task')}>
      <input
        type="checkbox"
        checked={live?.done ?? false}
        disabled={!live || live.archived}
        onChange={() => store.complete(card)}
      />
      <span>
        {live?.entry.title ?? title ?? card.blockId}
        <small>
          {card.board} {live?.archived ? t('Archive') : live ? '' : t('Unavailable')}
        </small>
      </span>
    </label>
  );
}
function Attention({ store }: { store: PlanningStore }) {
  const { unplanned, stale } = weekGaps(
    store.data.goals,
    store.week.outcomes,
    store.today,
    (card) => {
      const live = store.describe(card);
      return live?.archived ? undefined : live?.entry;
    }
  );
  const epics = store.inactiveEpics();
  if (!unplanned.length && !stale.length && !epics.length) return null;
  return (
    <details className={c('week-attention')}>
      <summary>{t('Check this week')}</summary>
      {unplanned.length > 0 && (
        <section>
          <h4>{t('Goals without weekly cards')}</h4>
          <ul>
            {unplanned.map((goal) => (
              <li key={goal.id}>{goal.outcome}</li>
            ))}
          </ul>
        </section>
      )}
      {stale.length > 0 && (
        <section>
          <h4>{t('No measurement for 7 days or more')}</h4>
          <ul>
            {stale.map(({ goal, last }) => (
              <li key={goal.id}>
                {goal.outcome} · {last ?? t('No measurement yet')}
              </li>
            ))}
          </ul>
        </section>
      )}
      {epics.length > 0 && (
        <section>
          <h4>{t('Epics without recorded activity for 7 days or more')}</h4>
          <ul>
            {epics.map(({ board, title, last }, i) => (
              <li key={i}>
                {title} · {last}
                <small>{board}</small>
              </li>
            ))}
          </ul>
        </section>
      )}
    </details>
  );
}

export function Week({ store, pinned = false }: { store: PlanningStore; pinned?: boolean }) {
  const { week } = store;
  const list = week.outcomes.flatMap((o) => o.cards);
  const resolved = new Map(list.map((card) => [cardKey(card), store.describe(card)]));
  const entries = [...resolved.values()].map((item) => item?.entry).filter(Boolean);
  const completed = [...resolved.values()].filter((item) => item?.done).length;
  const earlier = store.precedingWeek;
  const planned = new Set(list.map(cardKey));
  const carry = (earlier?.outcomes ?? [])
    .map((group) => ({
      ...group,
      cards: group.cards.filter((card) => {
        if (planned.has(cardKey(card))) return false;
        const live = store.describe(card);
        return live && !live.done && !live.archived;
      }),
    }))
    .filter((group) => group.cards.length);
  return (
    <>
      <header className={c('plan-heading')}>
        <div>
          <small>
            {dateRange(week.start, moment(week.start).add(6, 'days').format('YYYY-MM-DD'))}
          </small>
          <h2>{t('Weekly focus')}</h2>
        </div>
        <div>
          {' '}
          <button
            onClick={() =>
              void store.setWeek([...week.outcomes, { result: t('Outcome'), cards: [] }])
            }
          >
            {t('Add outcome')}
          </button>
          <button
            className="mod-cta"
            onClick={() =>
              store.pick((card) => {
                if (!store.get(card.board, card.blockId).focus)
                  void store.toggle(card.board, card.blockId);
              })
            }
          >
            {t('Choose card')}
          </button>
        </div>
      </header>
      {!week.outcomes.length && (
        <article className={c('plan-empty')}>
          <h3>{t('Start with one to three outcomes.')}</h3>
          <Horizon />
        </article>
      )}
      <div className={c('planning-grid')}>
        {week.outcomes.map((group, i) => {
          const goal = store.data.goals.find((g) => g.id === group.goalId);
          const area = store.data.areas.find((a) => a.id === goal?.areaId);
          const done = group.cards.filter((card) => resolved.get(cardKey(card))?.done).length;
          return (
            <article key={week.start + i} style={{ '--plan-color': areaColor(area) }}>
              <div className={c('plan-meta')}>
                <AreaTag area={area} label={goal?.outcome ?? t('Weekly focus')} />
                <small>
                  {done} / {group.cards.length} · {t('Cards')}
                </small>
              </div>
              <h3>{group.result}</h3>
              <progress aria-label={group.result} value={done} max={group.cards.length || 1} />
              {group.cards.map((card) => (
                <div key={cardKey(card)} className={c('planning-row')}>
                  <Task store={store} card={card} />
                  <button
                    title={t('Remove from week')}
                    onClick={() =>
                      void store.setWeek(
                        week.outcomes.map((o) =>
                          o === group ? { ...o, cards: o.cards.filter((x) => !same(x, card)) } : o
                        )
                      )
                    }
                  >
                    ×
                  </button>
                </div>
              ))}
              <div className={c('outcome-actions')}>
                <button
                  onClick={() =>
                    store.pick((card) => {
                      const current = store.week;
                      if (current.start !== week.start || !current.outcomes.includes(group)) return;
                      void store.setWeek(
                        current.outcomes.map((o) => ({
                          ...o,
                          cards: [
                            ...o.cards.filter((x) => !same(x, card)),
                            ...(group === o ? [card] : []),
                          ],
                        }))
                      );
                    })
                  }
                >
                  {t('Choose card')}
                </button>
                {!group.cards.length && (
                  <button
                    onClick={() => void store.setWeek(week.outcomes.filter((o) => o !== group))}
                  >
                    {t('Remove')}
                  </button>
                )}
              </div>
              <details
                className={c('outcome-edit')}
                open={pinned || (group.result === t('Outcome') && !group.cards.length) || undefined}
              >
                <summary>{t('Edit outcome')}</summary>
                <input
                  aria-label={t('Outcome')}
                  value={group.result}
                  onChange={(e) => {
                    const result = e.currentTarget.value.trim();
                    if (result)
                      void store.setWeek(
                        week.outcomes.map((o) => (o === group ? { ...o, result } : o))
                      );
                  }}
                />
                {store.data.goals.length > 0 && (
                  <label>
                    {t('Outcome goal')}
                    <select
                      className={c('week-goal')}
                      value={group.goalId ?? ''}
                      onChange={(e) => {
                        const goalId = e.currentTarget.value || undefined;
                        void store.setWeek(
                          week.outcomes.map((o) => (o === group ? { ...o, goalId } : o))
                        );
                      }}
                    >
                      <option value="">{t('None')}</option>
                      {store.data.goals.map((goal) => (
                        <option key={goal.id} value={goal.id}>
                          {goal.outcome}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </details>
            </article>
          );
        })}
      </div>
      {week.outcomes.length > 0 && (
        <article>
          <Progress entries={entries} />
          {resolved.size > 0 && (
            <>
              <small>
                {t('Total completed')} · {completed} / {resolved.size}
              </small>
              <progress aria-label={t('Total completed')} max={resolved.size} value={completed} />
            </>
          )}
        </article>
      )}
      <Attention store={store} />
      {carry.length > 0 && (
        <details className={c('week-rollover')}>
          <summary>
            {t('Reconsider last week')} · {earlier.start}
          </summary>
          {carry.map((group, i) => (
            <article key={i}>
              <h4>{group.result}</h4>
              <button onClick={() => void store.setWeek(carryOutcome(week.outcomes, group))}>
                {t('Carry unfinished cards')}
              </button>
              {group.cards.map((card, j) => (
                <div className={c('planning-row')} key={j}>
                  <button
                    onClick={() =>
                      void store.setWeek(carryOutcome(week.outcomes, { ...group, cards: [card] }))
                    }
                  >
                    ＋ {store.describe(card)?.entry.title}
                  </button>
                  <small>{card.board}</small>
                </div>
              ))}
            </article>
          ))}
        </details>
      )}
    </>
  );
}

export function WeeklyPane({ store }: { store: PlanningStore }) {
  const [editing, setEditing] = useState(false);
  const { week } = store;
  return (
    <>
      <div className={c('week-toolbar')}>
        <span>
          <Star /> {week.start}
        </span>
        <button
          className={c('week-edit')}
          aria-pressed={editing}
          onClick={() => setEditing(!editing)}
        >
          {editing ? t('Show summary') : t('Edit week')}
        </button>
      </div>
      {editing ? (
        <Week store={store} pinned />
      ) : (
        <div className={c('week-summary')}>
          {!week.outcomes.length && (
            <>
              <Horizon />
              <p>{t('Add your first outcome in Edit week.')}</p>
            </>
          )}
          {week.outcomes.map((group, i) => {
            const done = group.cards.filter((card) => store.describe(card)?.done).length;
            return (
              <article key={i}>
                <h4>{group.result}</h4>
                {group.goalId && (
                  <small>
                    {store.data.goals.find((g) => g.id === group.goalId)?.outcome ??
                      t('Unavailable')}
                  </small>
                )}
                {group.cards.length ? (
                  <div className={c('week-count')}>
                    <progress aria-label={group.result} value={done} max={group.cards.length} />
                    <span>
                      {done} / {group.cards.length}
                    </span>
                  </div>
                ) : (
                  <small>{t('No cards yet')}</small>
                )}
                {group.cards.map((card) => (
                  <Task key={cardKey(card)} store={store} card={card} />
                ))}
              </article>
            );
          })}
        </div>
      )}
    </>
  );
}
