import { Notice } from 'obsidian';
import { useEffect, useState } from 'preact/compat';
import { Recommendation } from 'src/components/Recommendation';
import { Horizon, Landscape } from 'src/components/StarlaneArt';
import { c } from 'src/components/helpers';
import { t } from 'src/lang/helpers';
import { openSecretary } from 'src/settings/secretary';
import { moment } from 'src/shared/moment';

import {
  type CardRef,
  type DayChange,
  cardKey,
  liveCard,
  period,
  reserve,
  reviewDay,
  startDay,
} from '../../packages/core/src/planning';
import { periods } from './GoalEditor';
import { Goals } from './Goals';
import { Progress, dateRange } from './Progress';
import { Report } from './Report';
import { Task, Week, WeeklyPane } from './Week';
import { PlanningStore, same } from './store';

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
  const previous = store.previousOpen;
  const entry = (card: CardRef) => {
    const current = store.describe(card);
    if (!current || current.done || current.archived) return;
    return previous.some((i) => same(i.card, card))
      ? { ...current.entry, carryOver: true }
      : current.entry;
  };
  const baseline = day?.cards ?? selected.map(entry).filter(Boolean);
  const candidates = previous.filter(
    (i) => entry(i.card) && !selected.some((c) => same(c, i.card))
  );
  const added = day?.changes.flatMap((ch) => (ch.type === 'add' ? [ch.item] : [])) ?? [];
  const visible = [...baseline, ...added];
  const update = (change: DayChange) =>
    store.save({
      ...data,
      days: data.days.map((d) => (d === day ? { ...d, changes: [...d.changes, change] } : d)),
    });
  const withdrawal = (card: CardRef) =>
    day.changes.some((ch) => ch.type === 'withdraw' && same(ch.card, card)) ? (
      <small>{t('Withdrawn')}</small>
    ) : (
      <button
        className={c('planning-withdraw')}
        onClick={() => void update({ type: 'withdraw', card })}
      >
        {t('Withdraw')}
      </button>
    );
  const suggestion = reserve(
    { unit: 'cards', amount: day?.capacity?.amount ?? capacity },
    data.days
      .filter((d) => d.day < today)
      .map((d) => ({ unit: 'cards', amount: reviewDay(d, d.changes).added }))
  );
  return (
    <>
      <header className={c('plan-heading')}>
        <div>
          <small>{moment(today).format('dddd · LL')}</small>
          <h2>{t('Today')}</h2>
        </div>{' '}
        <button
          className={c('planning-choose') + ' mod-cta'}
          onClick={() =>
            store.pick((card) => {
              const value = entry(card);
              if (
                !value ||
                visible.some((i) => same(i.card, card) || same(liveCard(day, i.card), card))
              )
                return;
              if (day) void update({ type: 'add', item: value });
              else setSelected((prev) => [...prev, card]);
            })
          }
        >
          {t('Choose card')}
        </button>
      </header>
      <div className={c('plan-split')}>
        <article>
          <h3>{t('Morning plan')}</h3>
          {!baseline.length && <small>{t('No cards yet')}</small>}
          {baseline.map((item) => (
            <div key={cardKey(item.card)} className={c('planning-row')}>
              <Task store={store} card={liveCard(day, item.card)} title={item.title} />
              {item.carryOver && <small>{t('Carried over')}</small>}
              {!day ? (
                <button
                  title={t('Remove')}
                  onClick={() =>
                    setSelected((prev) => prev.filter((card) => !same(card, item.card)))
                  }
                >
                  ×
                </button>
              ) : (
                withdrawal(item.card)
              )}
            </div>
          ))}
          {!day && candidates.length > 0 && (
            <details className={c('planning-carry')}>
              <summary>{t('Reconsider unfinished work')}</summary>
              {candidates.map(({ card }) => (
                <button key={cardKey(card)} onClick={() => setSelected((prev) => [...prev, card])}>
                  ＋ {entry(card).title} · {card.board}
                </button>
              ))}
            </details>
          )}
          {day && (
            <>
              <h3>{t('Added later')}</h3>
              {!added.length && <small>{t('No cards yet')}</small>}
              {added.map((item) => (
                <div key={cardKey(item.card)} className={c('planning-row')}>
                  <Task store={store} card={liveCard(day, item.card)} title={item.title} />
                  {item.carryOver && <small>{t('Carried over')}</small>}
                  {withdrawal(item.card)}
                </div>
              ))}
            </>
          )}
        </article>
        <article>
          <Progress
            entries={visible}
            capacity={
              day ? (day.capacity?.unit === 'cards' ? day.capacity.amount : undefined) : capacity
            }
          />

          {!day && (
            <>
              <label>
                {t('Available capacity in cards')}
                <input
                  type="number"
                  value={capacity}
                  min={0}
                  onChange={(e) =>
                    setCapacity(Math.max(0, Math.floor(Number(e.currentTarget.value))))
                  }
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
        </article>
      </div>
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
  const counts = days
    .map((day) => ({ date: day.day, ...reviewDay(day, day.changes) }))
    .sort((a, b) => a.date.localeCompare(b.date));
  const peak = Math.max(1, ...counts.map((row) => row.added));
  const bars =
    span === 'week'
      ? Array.from({ length: 7 }, (_, i) => {
          const date = moment(selected.start).add(i, 'days').format('YYYY-MM-DD');
          return { date, added: counts.find((row) => row.date === date)?.added };
        })
      : [];
  return (
    <>
      <header className={c('plan-heading')}>
        <div>
          <small>{dateRange(selected.start, selected.end)}</small>
          <h2>{span === 'week' ? t('Weekly review') : t('Review')}</h2>
        </div>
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
      </header>
      <div className={c('review-heading')}>
        <div>
          {days.length ? (
            <>
              <h3>
                {t('Total completed')} · {counts.reduce((sum, row) => sum + row.totalDone, 0)}
              </h3>
              <p>
                {t('Morning plan')} · {counts.reduce((sum, row) => sum + row.plannedDone, 0)} /{' '}
                {counts.reduce((sum, row) => sum + row.planned, 0)} · {t('Added later')} ·{' '}
                {counts.reduce((sum, row) => sum + row.addedDone, 0)} /{' '}
                {counts.reduce((sum, row) => sum + row.added, 0)}
              </p>
            </>
          ) : (
            <h3>{t('No snapshots for this period.')}</h3>
          )}
        </div>
        <Horizon />
      </div>
      <div className={c('plan-split')}>
        <div>
          <Report
            store={store}
            key={selected.start + selected.end}
            data={data}
            start={selected.start}
            end={selected.end}
            today={today}
          />
        </div>
        {span === 'week' && counts.length > 0 && (
          <article>
            <h3>{t('Added later')}</h3>
            <div className={c('review-bars')}>
              {bars.map((row) => (
                <div key={row.date} title={row.date}>
                  {row.added ?? '—'}
                  {row.added !== undefined && (
                    <span style={{ height: (row.added / peak) * 80 + 'px' }} />
                  )}
                  <small>{moment(row.date).format('dd')}</small>
                </div>
              ))}
            </div>
          </article>
        )}
      </div>
      <div className={c('review-days')}>
        {counts.map((v) => {
          return (
            <article key={v.date}>
              <b>{v.date}</b>
              <p>
                {t('Morning plan')} · {v.plannedDone} / {v.planned} · {t('Added later')} ·{' '}
                {v.addedDone} / {v.added} · {t('Total completed')} · {v.totalDone}
              </p>
              <small>
                {t('Carried over')} · {v.carried} · {t('Withdrawn')} · {v.withdrawn} ·{' '}
                {t('Reopened')} · {v.reopened}
              </small>
            </article>
          );
        })}
      </div>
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
        <button className={c('planning-review-save') + ' mod-cta'} type="submit">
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
  const secretary = (
    <button className={c('planning-secretary')} onClick={() => openSecretary(store.plugin.app)}>
      {t('Set up a secretary')}
    </button>
  );
  if (!store.configured)
    return (
      <div className={c('planning') + ' ' + c('planning-setup')}>
        <Landscape />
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
          <button className={c('planning-start') + ' mod-cta'} type="submit">
            {t('Set up planning')}
          </button>
        </form>
        {secretary}
      </div>
    );
  const tabs = { day: t('Today'), week: t('Week'), goals: t('Goals'), review: t('Review') };
  return (
    <section className={c('planning') + (pinned ? '' : ' ' + c('plan-page'))}>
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
          <button className={c('plan-pin')} onClick={() => void store.open(true)}>
            {t('Pin week')}
          </button>
          {secretary}
        </nav>
      )}
      {store.pendingMoves.length > 0 && (
        <article role="status">
          <p>{t('Check the paths before updating planning links.')}</p>
          {store.pendingMoves.map((update, i) => (
            <div key={i}>
              {'moves' in update ? update.moves[0].from.board : update.oldPath} →{' '}
              {'moves' in update ? update.moves[0].to.board : update.path}
            </div>
          ))}
          <button
            disabled={store.retrying}
            className={c('planning-retry-links')}
            onClick={() => void store.retryMoves()}
          >
            {t('Retry planning links')}
          </button>
        </article>
      )}
      {!pinned && <Recommendation app={store.plugin.app} scope="planning" root={store.folder} />}
      {pinned ? (
        <WeeklyPane store={store} />
      ) : tab === 'goals' ? (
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
