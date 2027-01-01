import {
  App,
  EmbeddableMarkdownEditorClass,
  Plugin,
  TFile,
  TFolder,
  ViewState,
  WorkspaceLeaf,
  addIcon,
  removeIcon,
} from 'obsidian';
import { render, unmountComponentAtNode, useEffect, useState } from 'preact/compat';
import { DateSuggest, TimeSuggest } from 'src/components/Editor/suggest';
import { starIcon } from 'src/components/StarlaneArt';
import { FRONTMATTER_KEY, PLANNING_ICON, VIEW_ICON, VIEW_TYPE } from 'src/constants';
import { watchTaskStatuses } from 'src/integrations/tasks';
import { t } from 'src/lang/helpers';
import { basicFrontmatter } from 'src/parsers/markers';
import { registerPlanning } from 'src/planning/register';
import type { PlanningStore } from 'src/planning/store';
import { KanbanSettingsTab } from 'src/settings/SettingsTab';
import { applyDefaultTags } from 'src/settings/defaults';
import { showPlanningNews } from 'src/settings/planningNews';
import { inviteToTour } from 'src/settings/secretary';
import { KanbanSettings } from 'src/settings/types';
import { StateManager } from 'src/state/StateManager';
import { renameLinkedSourceLane } from 'src/state/linkedLanes';
import { TransferJournal } from 'src/state/transferRecovery';
import { createApp } from 'src/view/DragDropApp';
import { KanbanView } from 'src/view/KanbanView';

import { CardLinks } from './cardLinks';
import { registerCommands } from './commands';
import { registerFileMenu } from './fileMenu';
import { updateBoardsLinkingTo } from './linkedBoards';
import { registerSession } from './session';
import { registerTransferRecovery } from './transferRecovery';
import { registerVaultEvents } from './vaultEvents';
import { registerWorkspacePatches } from './workspacePatches';

interface WindowRegistry {
  viewMap: Map<string, KanbanView>;
  viewStateReceivers: Array<(views: KanbanView[]) => void>;
  appRoot: HTMLElement;
}

function getEditorClass(app: App): EmbeddableMarkdownEditorClass {
  const md = app.embedRegistry.embedByExtension.md(
    { app: app, containerEl: createDiv(), state: {} },
    null,
    ''
  );

  md.load();
  md.editable = true;
  md.showEditor();

  // The embed's editor is a subclass of the reusable editor class two prototypes up.
  const editorProto = Object.getPrototypeOf(Object.getPrototypeOf(md.editMode) as object) as {
    constructor: EmbeddableMarkdownEditorClass;
  };
  const MarkdownEditor = editorProto.constructor;

  md.unload();

  return MarkdownEditor;
}

export default class KanbanPlugin extends Plugin {
  planning: PlanningStore;
  cardLinks: CardLinks;
  transfers: TransferJournal;
  trackSessionWrite?: (write: Promise<unknown>) => void;
  settingsTab: KanbanSettingsTab;
  settings: KanbanSettings = {};

  // leafid => view mode
  kanbanFileModes: Record<string, string> = {};
  stateManagers: Map<TFile, StateManager> = new Map();

  windowRegistry: Map<Window, WindowRegistry> = new Map();

  _loaded: boolean = false;

  isShiftPressed: boolean = false;

  async loadSettings() {
    const saved = (await this.loadData()) as KanbanSettings | null;
    this.settings = applyDefaultTags(saved ?? {}) ?? saved ?? {};
    const introduce = !this.settings['planning-intro-seen'];
    if (introduce) this.settings = { ...this.settings, 'planning-intro-seen': true };
    if (this.settings !== saved) await this.saveSettings();
    return introduce ? (saved ? 'update' : 'welcome') : null;
  }

  async saveSettings() {
    await this.saveData(this.settings);
  }

  /** Replace the global settings, persist them and re-render every open board. */
  async updateSettings(newSettings: KanbanSettings) {
    this.settings = newSettings;
    // Keep the settings tab editing the current object (e.g. after an import).
    if (this.settingsTab) this.settingsTab.settingsManager.settings = newSettings;
    await this.saveSettings();
    this.planning?.notify();

    this.stateManagers.forEach((stateManager) => {
      stateManager.forceRefresh();
    });
  }

  unload(): void {
    super.unload();
    const closing = Promise.all(
      this.app.workspace.getLeavesOfType(VIEW_TYPE).map((leaf) => {
        this.kanbanFileModes[leaf.id] = 'markdown';
        return this.setMarkdownView(leaf);
      })
    );
    this.trackSessionWrite?.(closing);
  }

  onunload() {
    this.MarkdownEditor = null;
    this.windowRegistry.forEach((reg, win) => {
      reg.viewStateReceivers.forEach((fn) => fn([]));
      this.unmount(win);
    });

    this.unmount(window);

    this.stateManagers.clear();
    this.windowRegistry.clear();
    this.kanbanFileModes = {};

    this.app.workspace.unregisterHoverLinkSource(FRONTMATTER_KEY);
  }

  MarkdownEditor: EmbeddableMarkdownEditorClass;

  async onload() {
    this.trackSessionWrite = await registerSession(this);
    addIcon(PLANNING_ICON, starIcon);
    this.register(() => removeIcon(PLANNING_ICON));
    const intro = await this.loadSettings();

    this.MarkdownEditor = getEditorClass(this.app);

    this.registerEditorSuggest(new TimeSuggest(this.app, this));
    this.registerEditorSuggest(new DateSuggest(this.app, this));

    this.registerEvent(
      this.app.workspace.on('window-open', (_, win: Window) => {
        this.mount(win);
      })
    );

    this.registerEvent(
      this.app.workspace.on('window-close', (_, win: Window) => {
        this.unmount(win);
      })
    );

    this.settingsTab = new KanbanSettingsTab(this, {
      onSettingsChange: (newSettings) => void this.updateSettings(newSettings),
    });

    this.addSettingTab(this.settingsTab);

    this.registerView(VIEW_TYPE, (leaf) => new KanbanView(leaf, this));
    registerWorkspacePatches(this);
    this.transfers = new TransferJournal(this.app, () =>
      this.planning?.configured
        ? { folder: this.planning.folder, week: this.planning.start, day: this.planning.today }
        : undefined
    );
    await this.transfers.initialize();
    const statuses = watchTaskStatuses(this.app, () => {
      for (const manager of this.stateManagers.values()) {
        manager.refreshTaskStatuses();
      }
    });
    this.register(statuses.stop);
    this.app.workspace.onLayoutReady(statuses.check);
    // Tasks can be enabled or disabled without a Starlane reload.
    this.registerInterval(window.setInterval(statuses.check, 1500));
    this.cardLinks = new CardLinks(this);
    this.cardLinks.start();
    this.planning = registerPlanning(this);
    registerTransferRecovery(this);
    registerCommands(this);
    registerFileMenu(this);
    registerVaultEvents(this);

    // Mount an empty component to start; views will be added as we go
    this.mount(window);

    this.app.workspace.floatingSplit?.children?.forEach((c) => {
      this.mount(c.win);
    });

    this.registerDomEvent(window, 'keydown', this.handleShift);
    this.registerDomEvent(window, 'keyup', this.handleShift);

    this.addRibbonIcon(VIEW_ICON, t('Create new board'), () => {
      void this.newKanban();
    });
    this.addRibbonIcon(PLANNING_ICON, t('Open planning'), () => void this.planning.open(false));
    if (intro) {
      this.app.workspace.onLayoutReady(() => {
        if (!this._loaded) return;
        this.register(
          intro === 'welcome'
            ? inviteToTour(this.app)
            : showPlanningNews(this.app, () => void this.planning.open(false))
        );
      });
    }
  }

  handleShift = (e: KeyboardEvent) => {
    this.isShiftPressed = e.shiftKey;
  };

  getKanbanViews(win: Window) {
    const reg = this.windowRegistry.get(win);

    if (reg) {
      return Array.from(reg.viewMap.values());
    }

    return [];
  }

  getKanbanView(id: string, win: Window) {
    const reg = this.windowRegistry.get(win);

    if (reg?.viewMap.has(id)) {
      return reg.viewMap.get(id);
    }

    for (const reg of this.windowRegistry.values()) {
      if (reg.viewMap.has(id)) {
        return reg.viewMap.get(id);
      }
    }

    return null;
  }

  getStateManager(file: TFile) {
    return this.stateManagers.get(file);
  }

  getStateManagerFromViewID(id: string, win: Window) {
    const view = this.getKanbanView(id, win);

    if (!view) {
      return null;
    }

    return this.stateManagers.get(view.file);
  }

  useKanbanViews(win: Window): KanbanView[] {
    const [state, setState] = useState(this.getKanbanViews(win));

    useEffect(() => {
      const reg = this.windowRegistry.get(win);

      reg?.viewStateReceivers.push(setState);
      // A board may have opened since the first render, before this effect ran.
      setState(this.getKanbanViews(win));

      return () => {
        reg?.viewStateReceivers.remove(setState);
      };
    }, [win]);

    return state;
  }

  addView(view: KanbanView, data: string, shouldParseData: boolean) {
    const win = view.getWindow();
    const reg = this.windowRegistry.get(win);

    if (!reg) return;
    // A leaf can reopen the same file before the old view finishes unloading.
    const previous = reg.viewMap.get(view.id);
    reg.viewMap.set(view.id, view);

    const file = view.file;

    if (this.stateManagers.has(file)) {
      void this.stateManagers.get(file).registerView(view, data, shouldParseData);
    } else {
      void this.createStateManager(file).registerView(view, data, true);
    }

    if (previous && previous !== view)
      this.stateManagers.get(previous.file)?.unregisterView(previous);
    reg.viewStateReceivers.forEach((fn) => fn(this.getKanbanViews(win)));
  }

  private createStateManager(file: TFile) {
    const stateManager = new StateManager(
      this.app,
      file,
      () => {
        if (this.stateManagers.get(file) === stateManager) this.stateManagers.delete(file);
      },
      () => this.settings
    );
    stateManager.transferJournal = this.transfers;
    stateManager.trackSessionWrite = this.trackSessionWrite;
    stateManager.onLocalEdit = (before, after) =>
      this.cardLinks?.prune(stateManager, before, after);
    stateManager.onTransfer = async (destination, ids) => {
      const source = file.path;
      await this.cardLinks?.transfer(source, destination, ids);
      await this.planning?.transfer(source, destination, ids);
    };
    stateManager.onLaneRenamed = (from, to) => {
      const path = stateManager.file.path;
      updateBoardsLinkingTo(this, path, (linked) =>
        renameLinkedSourceLane(linked, path, from, to)
      ).catch((e) => console.error(e));
    };
    this.stateManagers.set(file, stateManager);
    return stateManager;
  }

  /**
   * The state of a board file whether or not a view has it open. It stays loaded (and
   * saves to the vault by itself) until `stateManager.release()` is called.
   */
  async retainBoard(file: TFile): Promise<StateManager> {
    let stateManager = this.stateManagers.get(file);
    const isNew = !stateManager;

    if (isNew) stateManager = this.createStateManager(file);
    stateManager.retain();

    try {
      if (isNew) await stateManager.loadFromDisk();
      await stateManager.ready;
    } catch (e) {
      stateManager.release();
      throw e;
    }

    return stateManager;
  }

  removeView(view: KanbanView) {
    const entry = Array.from(this.windowRegistry.entries()).find(([, reg]) => {
      return reg.viewMap.get(view.id) === view;
    }, []);

    if (!entry) return;

    const [win, reg] = entry;
    const file = view.file;

    if (reg.viewMap.has(view.id)) {
      reg.viewMap.delete(view.id);
    }

    if (this.stateManagers.has(file)) {
      this.stateManagers.get(file).unregisterView(view);
      reg.viewStateReceivers.forEach((fn) => fn(this.getKanbanViews(win)));
    }
  }

  handleViewFileRename(view: KanbanView, oldPath: string) {
    const win = view.getWindow();
    if (!this.windowRegistry.has(win)) {
      return;
    }

    const reg = this.windowRegistry.get(win);
    const oldId = `${view.leaf.id}:::${oldPath}`;

    if (reg.viewMap.has(oldId)) {
      reg.viewMap.delete(oldId);
    }

    if (!reg.viewMap.has(view.id)) {
      reg.viewMap.set(view.id, view);
    }

    if (view.isPrimary) {
      this.getStateManager(view.file).softRefresh();
    }
  }

  mount(win: Window) {
    if (this.windowRegistry.has(win)) {
      return;
    }

    const el = win.document.body.createDiv();

    this.windowRegistry.set(win, {
      viewMap: new Map(),
      viewStateReceivers: [],
      appRoot: el,
    });

    render(createApp(win, this), el);
  }

  unmount(win: Window) {
    if (!this.windowRegistry.has(win)) {
      return;
    }

    const reg = this.windowRegistry.get(win);

    for (const view of reg.viewMap.values()) {
      this.removeView(view);
    }

    unmountComponentAtNode(reg.appRoot);

    reg.appRoot.remove();
    reg.viewMap.clear();
    reg.viewStateReceivers.length = 0;
    reg.appRoot = null;

    this.windowRegistry.delete(win);
  }

  async setMarkdownView(leaf: WorkspaceLeaf, focus: boolean = true) {
    await leaf.setViewState(
      {
        type: 'markdown',
        state: leaf.view.getState(),
        popstate: true,
      } as ViewState,
      { focus }
    );
  }

  async setKanbanView(leaf: WorkspaceLeaf) {
    await leaf.setViewState({
      type: VIEW_TYPE,
      state: leaf.view.getState(),
      popstate: true,
    } as ViewState);
  }

  async newKanban(folder?: TFolder) {
    const targetFolder = folder
      ? folder
      : this.app.fileManager.getNewFileParent(this.app.workspace.getActiveFile()?.path || '');

    try {
      const kanban: TFile = await this.app.fileManager.createNewMarkdownFile(
        targetFolder,
        t('Untitled Kanban')
      );

      await this.app.vault.modify(kanban, basicFrontmatter);
      await this.app.workspace.getLeaf().setViewState({
        type: VIEW_TYPE,
        state: { file: kanban.path },
      });
    } catch (e) {
      console.error('Error creating kanban board:', e);
    }
  }
}
