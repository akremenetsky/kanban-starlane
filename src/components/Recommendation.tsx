import type { App, TAbstractFile } from 'obsidian';
import { useEffect, useRef, useState } from 'preact/compat';
import { RECOMMENDATION_PATH } from 'src/constants';
import { t } from 'src/lang/helpers';
import { type RecommendationData, readRecommendation } from 'src/shared/recommendation';

import { Star } from './StarlaneArt';
import { c } from './helpers';

export interface RecommendationProps {
  app: App;
  scope: string;
  root?: string;
}

export function Recommendation({ app, scope, root = 'Starlane' }: RecommendationProps) {
  const path = root.replace(/\/+$/, '') + '/' + RECOMMENDATION_PATH;
  const [current, setCurrent] = useState<RecommendationData>();
  const [dismissed, setDismissed] = useState<{
    path: string;
    scope: string;
    source: string;
    updated: string;
  }>();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const { vault } = app;
    let generation = 0;
    async function refresh() {
      const request = ++generation;
      const file = vault.getFileByPath(path);
      if (!file || file.stat.size > 64000) {
        setCurrent(undefined);
        return;
      }
      try {
        const source = await vault.cachedRead(file);
        if (request === generation) setCurrent(readRecommendation(source, scope));
      } catch {
        if (request === generation) setCurrent(undefined);
      }
    }
    function changed(file: TAbstractFile, previous?: string) {
      if (file.path === path || previous === path) void refresh();
    }
    const refs = [
      vault.on('create', changed),
      vault.on('modify', changed),
      vault.on('delete', changed),
      vault.on('rename', changed),
    ];
    setCurrent(undefined);
    void refresh();
    return () => {
      generation++;
      refs.forEach((r) => vault.offref(r));
    };
  }, [app, path, scope]);
  useEffect(() => {
    const win = ref.current?.win;
    if (!current || !win) return;
    let timer: number;
    function schedule() {
      const remaining = current.expiresAt - Date.now();
      if (remaining <= 0) {
        setCurrent(undefined);
        return;
      }
      timer = win.setTimeout(schedule, Math.min(remaining, 2147483647));
    }
    schedule();
    return () => win.clearTimeout(timer);
  }, [current]);
  if (
    !current ||
    current.scope !== scope ||
    (dismissed?.path === path &&
      dismissed.scope === scope &&
      dismissed.source === current.source &&
      dismissed.updated === current.updated) ||
    current.expiresAt <= Date.now()
  )
    return null;
  const [headline, ...lines] = current.body.split('\n');
  return (
    <div className={c('recommendation')} ref={ref}>
      <details open={scope === 'planning'}>
        <summary>
          <Star /> {headline}
        </summary>
        <small>
          {current.source} · {scope} · {current.updated} → {current.expires}
        </small>
        {lines.length > 0 && <p>{lines.join('\n')}</p>}
      </details>
      <button
        type="button"
        className="clickable-icon"
        aria-label={t('Dismiss recommendation')}
        onClick={() =>
          setDismissed({ path, scope, source: current.source, updated: current.updated })
        }
      >
        ×
      </button>
    </div>
  );
}
