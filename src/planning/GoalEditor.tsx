import { Notice } from 'obsidian';
import { useState } from 'preact/compat';
import { c } from 'src/components/helpers';
import { t } from 'src/lang/helpers';
import { generateInstanceId } from 'src/shared/ids';

import {
  type Goal,
  type Metric,
  type PeriodKind,
  goalHierarchy,
  period,
  validateGoals,
} from '../../packages/core/src/planning';
import type { PlanningStore } from './store';

export const periods = () => ({
  week: t('Week'),
  month: t('Month'),
  quarter: t('Quarter'),
  'half-year': t('Half-year'),
  year: t('Year'),
  custom: t('Custom dates'),
  open: t('Open ended'),
});
const kinds = () => ({
  numeric: t('Number'),
  maintenance: t('Maintain a range'),
  weekly: t('Events per week'),
  cumulative: t('Total events'),
  milestone: t('Milestone'),
});
export const statuses = () => ({
  active: t('Active'),
  maintenance: t('Maintenance'),
  paused: t('Paused'),
  achieved: t('Achieved'),
  dropped: t('Dropped'),
});
export const confidence = () => ({ high: t('High'), medium: t('Medium'), low: t('Low') });
function options(map: Record<string, string>) {
  return Object.entries(map).map(([id, label]) => (
    <option key={id} value={id}>
      {label}
    </option>
  ));
}

export function GoalEditor({
  store,
  goal,
  close,
}: {
  store: PlanningStore;
  goal?: Goal;
  close: () => void;
}) {
  const { data, today } = store;
  const [span, setSpan] = useState<PeriodKind>(
    goal
      ? goal.period.end
        ? 'custom'
        : 'open'
      : (store.plugin.settings['planning-period'] ?? 'quarter')
  );
  const [kind, setKind] = useState<Metric['kind']>(goal?.metric.kind ?? 'numeric');
  const [area, setArea] = useState(goal?.areaId ?? data.areas[0]?.id ?? '');
  const [status, setStatus] = useState<Goal['status']>(goal?.status ?? 'active');
  const m = goal?.metric;
  // Editing an outcome must not regroup past events when the global default changes.
  const weekStart =
    m?.kind === 'weekly' ? (m.weekStart ?? 1) : (store.plugin.settings['planning-week-start'] ?? 1);
  const [anchor, setAnchor] = useState(goal?.period.start ?? today);
  const [end, setEnd] = useState(goal?.period.end ?? '');
  let dates: Goal['period'] | undefined;
  try {
    dates = period(span, anchor, { weekStart, end });
  } catch {
    // A partially entered date or an out-of-range year has no preview.
  }
  const targetValue =
    m?.kind === 'weekly'
      ? m.threshold
      : m?.kind === 'maintenance'
        ? m.max
        : m && 'target' in m
          ? m.target
          : 1;
  const countsEvents = kind === 'weekly' || kind === 'cumulative';
  // FormData reads the live fields. Only control inputs that change the form layout,
  // otherwise a status change can reset unsaved edits to the original goal.
  const save = async (form: HTMLFormElement) => {
    const values = new FormData(form);
    const field = (key: string) => ((values.get(key) as string) ?? '').trim();
    const n = (key: string) => Number(field(key));
    if (kind === 'numeric' && n('start') === n('target')) {
      const target = form.querySelector<HTMLInputElement>('input[name="target"]');
      target.setCustomValidity(t('Target must differ from baseline.'));
      target.reportValidity();
      return;
    }
    if (!field('reason') && (field('score') || status === 'achieved' || status === 'dropped')) {
      const reason = form.querySelector<HTMLInputElement>('input[name="reason"]');
      reason.setCustomValidity(t('Explain the score or decision.'));
      reason.reportValidity();
      return;
    }
    try {
      const unit = field('unit');
      const metric: Metric =
        kind === 'numeric'
          ? { kind, unit, start: n('start'), target: n('target'), linear: values.has('linear') }
          : kind === 'maintenance'
            ? { kind, unit: unit || undefined, min: n('start'), max: n('target') }
            : kind === 'cumulative'
              ? { kind, target: n('target') }
              : kind === 'weekly'
                ? { kind, threshold: n('target'), weekStart }
                : {
                    kind,
                    achievedOn:
                      status === 'achieved'
                        ? (m?.kind === 'milestone' && m.achievedOn) || today
                        : undefined,
                  };
      const areas = area
        ? data.areas
        : [
            ...data.areas,
            {
              id: generateInstanceId(),
              name: field('area'),
              icon: field('icon'),
              color: field('color'),
            },
          ];
      const next: Goal = {
        id: goal?.id ?? generateInstanceId(),
        owner: goal?.owner,
        areaId: area || areas[areas.length - 1].id,
        parentId: field('parent') || undefined,
        outcome: field('outcome'),
        status,
        metric,
        period: period(span, field('anchor'), { weekStart, end: field('end') }),
        confidence: (field('confidence') || undefined) as Goal['confidence'],
        measurements: field('measurement')
          ? [...(goal?.measurements ?? []), { day: field('day'), value: n('measurement') }]
          : (goal?.measurements ?? []),
        review: field('reason')
          ? { score: field('score') ? n('score') : undefined, reason: field('reason') }
          : undefined,
      };
      const goals = goal
        ? data.goals.map((g) => (g.id === goal.id ? next : g))
        : [...data.goals, next];
      validateGoals(goals, areas);
      if (await store.save({ ...data, areas, goals })) close();
    } catch {
      new Notice(t('Check the goal, its dates and parent.'));
    }
  };
  return (
    <form
      className={c('planning-form')}
      onInput={(e) => {
        const form = e.currentTarget;
        form.querySelector<HTMLInputElement>('input[name="target"]')?.setCustomValidity('');
        form.querySelector<HTMLInputElement>('input[name="reason"]').setCustomValidity('');
      }}
      onSubmit={(e) => {
        e.preventDefault();
        void save(e.currentTarget);
      }}
    >
      <label>
        {t('Outcome')}
        <input
          className={c('planning-outcome')}
          name="outcome"
          defaultValue={goal?.outcome}
          required
        />
      </label>
      <label>
        {t('Area')}
        <select value={area} onChange={(e) => setArea(e.currentTarget.value)}>
          {data.areas.map((a) => (
            <option key={a.id} value={a.id}>
              {a.icon} {a.name}
            </option>
          ))}
          <option value="">{t('New area')}</option>
        </select>
      </label>
      {!area && (
        <>
          <label>
            {t('Area name')}
            <input name="area" required defaultValue={t('Personal')} />
          </label>
          <label>
            {t('Icon')}
            <input name="icon" defaultValue="✦" required />
          </label>
          <label>
            {t('Color')}
            <input name="color" type="color" defaultValue="#7260ba" />
          </label>
        </>
      )}
      <label>
        {t('Parent goal')}
        <select name="parent" defaultValue={goal?.parentId ?? ''}>
          <option value="">{t('None')}</option>
          {goalHierarchy(data.goals)
            .parentsFor(goal?.id)
            .map((g) => (
              <option key={g.id} value={g.id}>
                {g.outcome}
              </option>
            ))}
        </select>
      </label>
      <label>
        {t('Period')}
        <select value={span} onChange={(e) => setSpan(e.currentTarget.value as PeriodKind)}>
          {options(periods())}
        </select>
        <output>
          {dates && (
            <>
              {dates.start} — {dates.end ?? t('Open ended')}
            </>
          )}
        </output>
      </label>
      <label>
        {t('Reference date')}
        <input
          type="date"
          name="anchor"
          required
          value={anchor}
          onInput={(e) => setAnchor(e.currentTarget.value)}
        />
      </label>
      {span === 'custom' && (
        <label>
          {t('End date')}
          <input
            type="date"
            name="end"
            required
            min={anchor}
            value={end}
            onInput={(e) => setEnd(e.currentTarget.value)}
          />
        </label>
      )}
      <label>
        {t('Metric')}
        <select
          disabled={!!goal}
          value={kind}
          onChange={(e) => setKind(e.currentTarget.value as Metric['kind'])}
        >
          {options(kinds())}
        </select>
      </label>
      {(kind === 'numeric' || kind === 'maintenance') && (
        <>
          <label>
            {kind === 'numeric' ? t('Baseline') : t('Minimum')}
            <input
              type="number"
              step="any"
              required
              name="start"
              defaultValue={String(
                m?.kind === 'numeric' ? m.start : m?.kind === 'maintenance' ? m.min : 0
              )}
            />
          </label>
          <label>
            {t('Unit')}
            <input
              required={kind === 'numeric'}
              name="unit"
              defaultValue={m && 'unit' in m ? m.unit : kind === 'numeric' ? t('Units') : ''}
            />
          </label>
          <label>
            {t('Add measurement')}
            <input name="measurement" type="number" step="any" />
          </label>
          <label>
            {t('Measurement date')}
            <input type="date" required name="day" defaultValue={today} />
          </label>
        </>
      )}
      {kind !== 'milestone' && (
        <label>
          {kind === 'maintenance' ? t('Maximum') : t('Target')}
          <input
            type="number"
            min={countsEvents ? 1 : undefined}
            step={countsEvents ? 1 : 'any'}
            required
            name="target"
            defaultValue={String(targetValue)}
          />
        </label>
      )}
      {kind === 'numeric' && (
        <label>
          {t('Show linear pace')}
          <input type="checkbox" name="linear" defaultChecked={m?.kind === 'numeric' && m.linear} />
        </label>
      )}
      <label>
        {t('Status')}
        <select value={status} onChange={(e) => setStatus(e.currentTarget.value as Goal['status'])}>
          {options(statuses())}
        </select>
      </label>
      <label>
        {t('Confidence')}
        <select name="confidence" defaultValue={goal ? (goal.confidence ?? '') : 'medium'}>
          <option value="">{t('None')}</option>
          {options(confidence())}
        </select>
      </label>
      <label>
        {t('Review or reason for stopping')}
        <input
          name="reason"
          required={status === 'dropped' || status === 'achieved'}
          defaultValue={goal?.review?.reason}
        />
      </label>
      <label>
        {t('Score (0–1)')}
        <input
          type="number"
          name="score"
          min={0}
          max={1}
          step="any"
          defaultValue={goal?.review?.score?.toString()}
        />
      </label>
      <button type="submit" className={c('planning-save')}>
        {t('Save')}
      </button>
      <button type="button" onClick={close}>
        {t('Cancel')}
      </button>
    </form>
  );
}
