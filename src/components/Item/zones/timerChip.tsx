import { useContext, useEffect, useState } from 'preact/compat';
import { KanbanContext } from 'src/components/context';
import { t } from 'src/lang/helpers';

import {
  elapsedClock,
  lastTimerEvent,
  timerState,
  trackedMinutes,
} from '../../../../packages/core/src/planning';
import type { ChipSource } from './chips';
import { useBoardSelector } from './useBoardSelector';

function Clock({ elapsed, start }: { elapsed: number; start?: number }) {
  const { view } = useContext(KanbanContext);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (start === undefined) return;
    const win = view.getWindow();
    const id = win.setInterval(() => setNow(Date.now()), 1000);
    return () => win.clearInterval(id);
  }, [start, view]);
  return (
    <span>{elapsedClock(elapsed + (start === undefined ? 0 : Math.max(0, now - start)))}</span>
  );
}

export const useTimerChip: ChipSource = (item, manager) => {
  const { boardModifiers } = useContext(KanbanContext);
  const enabled = manager.useSetting('card-history');
  const events = useBoardSelector(
    manager,
    (b) => (item.data.blockId ? b.data.history?.[item.data.blockId] : undefined),
    (a, b) => a === b
  );
  if (!Array.isArray(events) || enabled === false) return [];
  const { running, intervals } = timerState(events);
  const active = running !== undefined;
  if (!active && !intervals.length) return [];
  const elapsed = Math.round(trackedMinutes(intervals) * 60000);
  return [
    {
      id: 'timer',
      zone: 'footer',
      order: 50,
      icon: active ? 'lucide-square' : 'lucide-play',
      tone: active ? 'accent' : undefined,
      tooltip: active ? t('Stop timer') : t('Start timer'),
      content: <Clock elapsed={elapsed} start={running} />,
      activate: () => boardModifiers.setTimer(item, !active, lastTimerEvent(events)),
    },
  ];
};
