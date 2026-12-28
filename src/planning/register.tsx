import { ItemView, WorkspaceLeaf } from 'obsidian';
import { render, unmountComponentAtNode } from 'preact/compat';
import { PLANNING_VIEW, WEEK_VIEW } from 'src/constants';
import { t } from 'src/lang/helpers';
import type KanbanPlugin from 'src/plugin/KanbanPlugin';

import { Workspace } from './Workspace';
import { planningAccess } from './cardAccess';
import { PlanningStore } from './store';

class PlanningView extends ItemView {
  constructor(
    leaf: WorkspaceLeaf,
    readonly store: PlanningStore
  ) {
    super(leaf);
  }
  // ItemView reads the type during super(), before constructor fields exist.
  get weekly(): boolean {
    return false;
  }
  getViewType() {
    return this.weekly ? WEEK_VIEW : PLANNING_VIEW;
  }
  getDisplayText() {
    return this.weekly ? t('Weekly focus') : t('Planning');
  }
  getIcon() {
    return 'lucide-star';
  }
  protected async onOpen() {
    render(<Workspace store={this.store} pinned={this.weekly} />, this.contentEl);
  }
  protected async onClose() {
    unmountComponentAtNode(this.contentEl);
  }
}

class WeeklyView extends PlanningView {
  override get weekly() {
    return true;
  }
}

export function registerPlanning(plugin: KanbanPlugin) {
  const { app } = plugin;
  const store = new PlanningStore(plugin);
  planningAccess.set(app, store);
  plugin.register(() => {
    planningAccess.delete(app);
    store.unload();
  });
  plugin.registerView(PLANNING_VIEW, (leaf) => new PlanningView(leaf, store));
  plugin.registerView(WEEK_VIEW, (leaf) => new WeeklyView(leaf, store));
  plugin.addRibbonIcon('lucide-star', t('Open planning'), () => void store.open(false));
  plugin.registerEvent(
    app.metadataCache.on('changed', (file) => {
      void store.indexed(file.path).catch(() => store.notify());
    })
  );
  plugin.registerEvent(
    app.vault.on('modify', (f) => {
      if (f.path === store.path) void store.refresh();
    })
  );
  plugin.registerEvent(app.vault.on('delete', (file) => store.boardRemoved(file.path)));
  plugin.registerEvent(
    app.vault.on('rename', (file, oldPath) => {
      void store.rename(oldPath, file.path);
    })
  );
  app.workspace.onLayoutReady(() => {
    const folder = plugin.settings['planning-folder'];
    if (folder) void store.setup(folder, false).catch(() => store.notify());
  });
  return store;
}
