import { useState } from 'preact/compat';
import { Horizon, Star } from 'src/components/StarlaneArt';
import { c } from 'src/components/helpers';
import { t } from 'src/lang/helpers';

import { type CardRef, cardKey, carryOutcome, weekGaps } from '../../packages/core/src/planning';
import { Progress } from './Progress';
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

export function Week({ store }: { store: PlanningStore }) {
  const { week } = store;
  const list = week.outcomes.flatMap((o) => o.cards);
  const entries = list.map((card) => store.describe(card)?.entry).filter(Boolean);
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
      <h3>
        {t('Weekly focus')} · {week.start}
      </h3>
      {!week.outcomes.length && <p>{t('Start with one to three outcomes.')}</p>}
      <Progress entries={entries} />
      <div className={c('planning-grid')}>
        {week.outcomes.map((group, i) => (
          <article key={week.start + i}>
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
              <button onClick={() => void store.setWeek(week.outcomes.filter((o) => o !== group))}>
                {t('Remove')}
              </button>
            )}
          </article>
        ))}
      </div>
      <button
        onClick={() => void store.setWeek([...week.outcomes, { result: t('Outcome'), cards: [] }])}
      >
        {t('Add outcome')}
      </button>
      <button
        onClick={() =>
          store.pick((card) => {
            if (!store.get(card.board, card.blockId).focus)
              void store.toggle(card.board, card.blockId);
          })
        }
      >
        {t('Choose card')}
      </button>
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
        <Week store={store} />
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
