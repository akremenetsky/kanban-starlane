import { App, Modal, setIcon } from 'obsidian';
import { addLandscape } from 'src/components/StarlaneArt';
import { c } from 'src/components/helpers';
import { PLANNING_ICON } from 'src/constants';
import { t } from 'src/lang/helpers';

import { openSecretary } from './secretary';

export function showPlanningNews(app: App, openPlanning: () => void) {
  const modal = new Modal(app);
  modal.titleEl.setText(t('What’s new in Kanban Starlane'));
  const body = modal.contentEl;
  body.addClass(c('planning-news'));
  addLandscape(body);

  function feature(
    icon: string,
    title: string,
    description: string,
    action: string,
    open: () => void
  ) {
    const row = body.createEl('section');
    const heading = row.createEl('h3');
    setIcon(heading.createSpan(), icon);
    heading.createSpan({ text: title });
    row.createEl('p', { text: description });
    row.createEl('button', { text: action }).onclick = () => {
      modal.close();
      open();
    };
  }
  feature(
    PLANNING_ICON,
    t('Goals and weekly focus'),
    t(
      'Set a goal and plan your week with cards from several boards. Look for the four-point star beside the new board button.'
    ),
    t('Open planning'),
    openPlanning
  );
  feature(
    'lucide-messages-square',
    t('AI secretary'),
    t(
      'Prepare instructions for an optional assistant. Nothing is sent and no access is granted during setup.'
    ),
    t('Set up a secretary'),
    () => openSecretary(app)
  );
  modal.contentEl.createEl('button', { text: t('Dismiss') }).onclick = () => modal.close();
  modal.open();
  return () => modal.close();
}
