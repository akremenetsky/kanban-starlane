import { Modal, Notice, Setting } from 'obsidian';
import { c } from 'src/components/helpers';
import { VIEW_TYPE } from 'src/constants';
import { t } from 'src/lang/helpers';
import { type TransferRecord, recoverSource } from 'src/state/transferRecovery';

import type KanbanPlugin from './KanbanPlugin';

async function finish(plugin: KanbanPlugin, record: TransferRecord) {
  const { app, planning, transfers } = plugin;
  const available = (copy?: string) => {
    let closed = true;
    app.workspace.iterateAllLeaves((leaf) => {
      const view = leaf.getViewState();
      if (view.type !== VIEW_TYPE && view.type !== 'markdown') return;
      const path = view.state?.file;
      if (path === record.source || path === record.destination) closed = false;
    });
    const destination = app.vault.getFileByPath(record.destination);
    const manager = destination && plugin.getStateManager(destination);
    return (
      !!destination &&
      (!manager || (!manager.hasError() && (copy === undefined || manager.data === copy))) &&
      closed &&
      (!record.planning || record.planning.folder === planning.folder) &&
      transfers.records().some((r) => r.id === record.id)
    );
  };
  const file = app.vault.getFileByPath(record.source);
  if (!file || !available()) throw Error('Unavailable board');
  const manager = await plugin.retainBoard(file);
  try {
    await recoverSource(manager, record, available);
    await manager.applyExternalChange();
    if (record.ids.length)
      await plugin.cardLinks?.transfer(record.source, record.destination, new Map(record.ids));
    if (record.planning && record.ids.length)
      await planning.transfer(
        record.source,
        record.destination,
        new Map(record.ids),
        record.planning
      );
    await transfers.clear(record.id);
  } finally {
    manager.release();
  }
}

export function registerTransferRecovery(plugin: KanbanPlugin) {
  const { app, transfers } = plugin;
  const read = () => {
    try {
      return transfers.records();
    } catch {
      new Notice(t('Cannot read the transfer log. Check both boards.'));
      return [];
    }
  };
  app.workspace.onLayoutReady(() => {
    if (read().length)
      new Notice(t('Run Recover interrupted transfer to check unfinished board moves.'), 10000);
  });
  plugin.addCommand({
    id: 'recover-transfer',
    name: t('Recover interrupted transfer'),
    callback: () => {
      const entries = read();
      if (!entries.length) {
        new Notice(t('No interrupted transfers.'));
        return;
      }
      const modal = new Modal(app);
      modal.titleEl.setText(t('Recover interrupted transfer'));
      modal.contentEl.createEl('p', {
        text: t(
          'Close both boards first. Finish removes the original only if the saved copy and both versions match. Dismiss only clears the recovery entry.'
        ),
      });
      for (const record of entries) {
        const row = new Setting(modal.contentEl).setName(
          record.source + ' → ' + record.destination
        );
        row
          .addButton((b) =>
            b.setButtonText(t('Dismiss')).onClick(async () => {
              try {
                await transfers.clear(record.id);
                modal.close();
              } catch {
                new Notice(t('Cannot read the transfer log. Check both boards.'));
              }
            })
          )
          .addButton((b) => {
            b.buttonEl.addClass(c('transfer-finish'));
            b.setButtonText(t('Finish transfer'))
              .setCta()
              .onClick(async () => {
                b.setDisabled(true);
                const pending = finish(plugin, record);
                plugin.trackSessionWrite?.(pending);
                try {
                  await pending;
                  modal.close();
                  new Notice(t('Transfer finished.'));
                } catch {
                  new Notice(
                    t(
                      'Cannot safely finish. Close both boards and check the files and planning folder.'
                    )
                  );
                  b.setDisabled(false);
                }
              });
          });
      }
      modal.open();
    },
  });
}
