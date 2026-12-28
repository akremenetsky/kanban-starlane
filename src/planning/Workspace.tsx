import { Notice } from 'obsidian';
import { useEffect, useState } from 'preact/compat';
import { Recommendation } from 'src/components/Recommendation';
import { c } from 'src/components/helpers';
import { t } from 'src/lang/helpers';

import {
  type CardRef,
  type DayChange,
  type PlannedCard,
  cardKey,
  period,
  reserve,
  reviewDay,
  startDay,
  workload,
} from '../../packages/core/src/planning';
import { Goals, periods } from './Goals';
import { Report } from './Report';
import { PlanningStore, same } from './store';

function Progress({ entries }: { entries: PlannedCard[] }) {
  const summary = workload(entries);
  return (
    <small>
      {t('Cards')} · {summary.cards} · {summary.totals.map((q) => q.amount).join(' + ')}{' '}
      {summary.totals.length ? t('Points by scale') : ''} · {t('Unestimated')} · {summary.missing}
    </small>
  );
}
function Task({ store, card, title }: { store: PlanningStore; card: CardRef; title?: string }) {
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
function Week({ store }: { store: PlanningStore }) {
  const { week } = store;
  const list = week.outcomes.flatMap((o) => o.cards);
  const entries = list.map((card) => store.describe(card)?.entry).filter(Boolean);
  const earlier = store.data.weeks
    .filter((w) => w.start < week.start)
    .sort((a, b) => b.start.localeCompare(a.start))[0];
  const carry =
    earlier?.outcomes
      .flatMap((o) => o.cards)
      .filter(
        (item) =>
          !list.some((card) => same(card, item)) &&
          !store.describe(item)?.done &&
          !store.describe(item)?.archived
      ) ?? [];
  return (
    <>
      <h3>
        {t('Weekly focus')} · {week.start}
      </h3>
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
      {carry.length > 0 && (
        <details>
          <summary>{t('Reconsider last week')}</summary>
          {carry.map((item) => (
            <button key={cardKey(item)} onClick={() => void store.toggle(item.board, item.blockId)}>
              ＋ {store.describe(item)?.entry.title ?? item.board + ' ^' + item.blockId}
            </button>
          ))}
        </details>
      )}
    </>
  );
}

function Day({ store }: { store: PlanningStore }) {
  const { data, today, week } = store;
  const day = data.days.find((d) => d.day === today);
  const [capacity, setCapacity] = useState(5);
  const [selected, setSelected] = useState<CardRef[]>(() =>
    week.outcomes
      .flatMap((o) => o.cards)
      .filter((card) => {
        const v = store.describe(card);
        return v && !v.archived && !v.done;
      })
  );
  const baseline =
    day?.cards ?? selected.map((card) => store.describe(card)?.entry).filter(Boolean);
  const added = day?.changes.flatMap((ch) => (ch.type === 'add' ? [ch.item] : [])) ?? [];
  const visible = [...baseline, ...added];
  const update = (change: DayChange) =>
    store.save({
      ...data,
      days: data.days.map((d) => (d === day ? { ...d, changes: [...d.changes, change] } : d)),
    });
  const suggestion = reserve(
    { unit: 'cards', amount: day?.capacity?.amount ?? capacity },
    data.days
      .filter((d) => d.day < today)
      .map((d) => ({ unit: 'cards', amount: reviewDay(d, d.changes).added }))
  );
  return (
    <>
      <h3>{today}</h3>
      <Progress entries={visible} />
      <article>
        <h3>{t('Morning plan')}</h3>
        {baseline.map((item) => (
          <div key={cardKey(item.card)} className={c('planning-row')}>
            <Task store={store} card={item.card} title={item.title} />
            {!day ? (
              <button
                title={t('Remove')}
                onClick={() => setSelected((prev) => prev.filter((card) => !same(card, item.card)))}
              >
                ×
              </button>
            ) : day.changes.some((ch) => ch.type === 'withdraw' && same(ch.card, item.card)) ? (
              <small>{t('Withdrawn')}</small>
            ) : (
              <button onClick={() => void update({ type: 'withdraw', card: item.card })}>
                {t('Withdraw')}
              </button>
            )}
          </div>
        ))}
        {day && (
          <>
            <h3>{t('Added later')}</h3>
            {added.map((item) => (
              <Task key={cardKey(item.card)} store={store} card={item.card} title={item.title} />
            ))}
          </>
        )}
        <button
          className={c('planning-choose')}
          onClick={() =>
            store.pick((card) => {
              const value = store.describe(card);
              if (!value || value.done || visible.some((i) => same(i.card, card))) return;
              if (day) void update({ type: 'add', item: value.entry });
              else setSelected((prev) => [...prev, card]);
            })
          }
        >
          {t('Choose card')}
        </button>
      </article>
      {!day && (
        <>
          <label>
            {t('Available capacity in cards')}
            <input
              type="number"
              value={capacity}
              min={0}
              onChange={(e) => setCapacity(Math.max(0, Math.floor(Number(e.currentTarget.value))))}
            />
          </label>
          <button
            className={c('planning-start-day')}
            onClick={() =>
              void store.save({
                ...data,
                days: [
                  ...data.days,
                  {
                    ...startDay(today, baseline, { amount: capacity, unit: 'cards' }),
                    changes: [],
                  },
                ],
              })
            }
          >
            {t('Start day')}
          </button>
        </>
      )}
      {suggestion && (
        <p>
          {t('Suggested reserve')} · {suggestion.amount} / {day?.capacity?.amount ?? capacity}
        </p>
      )}
    </>
  );
}

function Review({ store }: { store: PlanningStore }) {
  const { data, today } = store;
  const [date, setDate] = useState(today);
  const [span, setSpan] = useState<'week' | 'month' | 'quarter' | 'half-year' | 'year'>('week');
  const selected = period(span, date, {
    weekStart: store.plugin.settings['planning-week-start'] ?? 1,
  });
  const existing = data.reviews.find(
    (r) => r.period.start === selected.start && r.period.end === selected.end
  );
  const days = data.days.filter((day) => day.day >= selected.start && day.day <= selected.end);
  return (
    <>
      <label>
        {t('Period')}
        <select
          className={c('planning-review-period')}
          value={span}
          onChange={(e) => setSpan(e.currentTarget.value as typeof span)}
        >
          {Object.entries(periods())
            .filter(([key]) => key !== 'open' && key !== 'custom')
            .map(([key, name]) => (
              <option key={key} value={key}>
                {name}
              </option>
            ))}
        </select>
        <input
          type="date"
          value={date}
          onChange={(e) => {
            if (e.currentTarget.value) setDate(e.currentTarget.value);
          }}
        />
      </label>
      <h3>
        {selected.start} — {selected.end}
      </h3>
      {days.length === 0 ? (
        <p>{t('No snapshots for this period.')}</p>
      ) : (
        <Report
          key={selected.start + selected.end}
          data={data}
          start={selected.start}
          end={selected.end}
        />
      )}
      {days.map((day) => {
        const v = reviewDay(day, day.changes);
        return (
          <article key={day.day}>
            <b>{day.day}</b>
            <p>
              {t('Morning plan')} · {v.plannedDone} / {v.planned} · {t('Added later')} ·{' '}
              {v.addedDone} / {v.added} · {t('Total completed')} · {v.totalDone}
            </p>
            <small>
              {t('Withdrawn')} · {v.withdrawn} · {t('Reopened')} · {v.reopened}
            </small>
          </article>
        );
      })}
      <form
        key={selected.start + selected.end}
        onSubmit={(e) => {
          e.preventDefault();
          const fields = new FormData(e.currentTarget);
          void store.save({
            ...data,
            reviews: [
              ...data.reviews.filter((r) => r !== existing),
              {
                period: selected,
                conclusion: fields.get('conclusion') as string,
                next: fields.get('next') as string,
              },
            ],
          });
        }}
      >
        <label>
          {t('What changed?')}
          <textarea
            name="conclusion"
            className={c('planning-reflect')}
            value={existing?.conclusion}
          />
        </label>
        <label>
          {t('Next adjustment')}
          <textarea name="next" value={existing?.next} />
        </label>
        <button className={c('planning-review-save')} type="submit">
          {t('Save review')}
        </button>
      </form>
    </>
  );
}

export function Workspace({ store, pinned }: { store: PlanningStore; pinned: boolean }) {
  const [tab, setTab] = useState('week');
  const [, update] = useState(0);
  useEffect(() => store.subscribe(() => update((v) => v + 1)), [store]);
  if (!store.configured)
    return (
      <div className={c('planning')}>
        <h2>{t('Planning')}</h2>
        <p>{t('Choose a folder for Planning.md. Goals and plans work without an agent.')}</p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void store
              .setup(new FormData(e.currentTarget).get('folder') as string, true)
              .catch(() => new Notice(t('Cannot read the planning note. Check its format.')));
          }}
        >
          <label>
            {t('Folder')}
            <input
              name="folder"
              value={store.plugin.settings['planning-folder'] ?? 'Starlane'}
              required
            />
          </label>
          <button className={c('planning-start')} type="submit">
            {t('Set up planning')}
          </button>
        </form>
      </div>
    );
  const tabs = { day: t('Today'), week: t('Week'), goals: t('Goals'), review: t('Review') };
  return (
    <section className={c('planning')}>
      {!pinned && (
        <nav>
          {Object.entries(tabs).map(([k, label]) => (
            <button
              key={k}
              className={c('planning-tab-' + k)}
              aria-pressed={k === tab}
              onClick={() => setTab(k)}
            >
              {label}
            </button>
          ))}
          <button onClick={() => void store.open(true)}>{t('Pin week')}</button>
        </nav>
      )}
      {!pinned && <Recommendation app={store.plugin.app} scope="planning" root={store.folder} />}
      {tab === 'goals' ? (
        <Goals store={store} />
      ) : tab === 'day' ? (
        <Day store={store} />
      ) : tab === 'review' ? (
        <Review store={store} />
      ) : (
        <Week store={store} />
      )}
    </section>
  );
}
