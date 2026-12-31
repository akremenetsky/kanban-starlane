import { Menu, Notice } from 'obsidian';
import { useContext } from 'preact/compat';
import { Icon } from 'src/components/Icon/Icon';
import { KanbanContext } from 'src/components/context';
import { c } from 'src/components/helpers';
import { PLANNING_ICON } from 'src/constants';
import { t } from 'src/lang/helpers';
import type { Item } from 'src/model/types';
import { planningAccess } from 'src/planning/cardAccess';
import type { StateManager } from 'src/state/StateManager';
import type { BoardModifiers } from 'src/state/boardModifiers';

export function focusLabel(focused: boolean) {
  return focused ? t('Remove from weekly focus') : t('Add to weekly focus');
}

export async function planAction(
  action: 'toggle' | 'assign',
  sm: StateManager,
  mods: BoardModifiers,
  item: Item
) {
  const access = planningAccess.get(sm.app);
  if (!access || access.enabled === false) return;
  const id = mods.ensureCardId(item);
  if (!id) {
    new Notice(t('Cannot identify this card'));
    return;
  }
  try {
    await access[action](sm.file.path, id);
  } catch {
    new Notice(t('Could not update the plan'));
  }
}

export function addPlanningActions(menu: Menu, sm: StateManager, mods: BoardModifiers, item: Item) {
  const access = planningAccess.get(sm.app);
  if (!access || access.enabled === false) return;
  const focus = item.data.blockId && access.get(sm.file.path, item.data.blockId).focus;
  menu.addItem((entry) =>
    entry
      .setIcon(PLANNING_ICON)
      .setTitle(focusLabel(!!focus))
      .onClick(() => planAction('toggle', sm, mods, item))
  );
  menu.addItem((entry) =>
    entry
      .setIcon('lucide-target')
      .setTitle(t('Choose a goal'))
      .onClick(() => planAction('assign', sm, mods, item))
  );
  menu.addSeparator();
}

export function FocusStar({ item }: { item: Item }) {
  const { stateManager, boardModifiers, plan } = useContext(KanbanContext);
  if (!plan?.get(item)?.focus) return null;
  return (
    <button
      type="button"
      className={c('item-focus') + ' clickable-icon'}
      aria-label={focusLabel(true)}
      data-ignore-drag={true}
      onDblClick={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        void planAction('toggle', stateManager, boardModifiers, item);
      }}
    >
      <Icon name={PLANNING_ICON} />
    </button>
  );
}
