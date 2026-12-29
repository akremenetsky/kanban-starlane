import update from 'immutability-helper';
import { Menu, Platform, TFile } from 'obsidian';
import { Dispatch, StateUpdater, useCallback } from 'preact/hooks';
import { VIEW_ICON } from 'src/constants';
import { Path } from 'src/dnd/types';
import { t } from 'src/lang/helpers';
import { EditState, Item } from 'src/model/types';
import { addTag, hasTag, removeTag } from 'src/parsers/cardTags';
import { removeTagDate, removeTagTime } from 'src/parsers/tagDate';
import { generateInstanceId } from 'src/shared/ids';
import { escapeRegExpStr } from 'src/shared/util';
import { StateManager } from 'src/state/StateManager';
import { BoardModifiers } from 'src/state/boardModifiers';
import { isEpic } from 'src/state/cardEpics';
import { LinkedMoveTarget, linkedMoveLabel } from 'src/state/linkedMove';

import { timerState } from '../../../packages/core/src/planning';
import { CardHistoryModal } from './CardHistoryModal';
import { addMoveToLaneItems, addSizeItems, createNoteFromCard } from './cardActions';
import { addEpicItems } from './epicActions';
import {
  constructDatePicker,
  constructMenuDatePickerOnChange,
  constructMenuTimePickerOnChange,
  constructTimePicker,
} from './pickers';
import { addPlanningActions } from './planActions';
import { addRelationItems } from './relationActions';

interface UseItemMenuParams {
  setEditState: Dispatch<StateUpdater<EditState>>;
  item: Item;
  path: Path;
  boardModifiers: BoardModifiers;
  stateManager: StateManager;
  /** Set when the card belongs to another board shown in a linked lane. */
  linkedFrom?: TFile | null;
  /** Set for an own card in a lane that shows linked lanes: where it can be sent. */
  linkedMove?: {
    getTargets: () => LinkedMoveTarget[];
    send: (target: LinkedMoveTarget) => void;
  };
}

export function useItemMenu({
  setEditState,
  item,
  path,
  boardModifiers,
  stateManager,
  linkedFrom,
  linkedMove,
}: UseItemMenuParams) {
  return useCallback(
    (e: MouseEvent) => {
      const coordinates = { x: e.clientX, y: e.clientY };
      const hasDate = !!item.data.metadata.date;
      const hasTime = !!item.data.metadata.time;

      const menu = new Menu();

      if (linkedFrom) {
        menu
          .addItem((i) => {
            i.setIcon(VIEW_ICON)
              .setTitle(`${t('From board')}: ${linkedFrom.basename}`)
              .onClick(() => stateManager.app.workspace.getLeaf('tab').openFile(linkedFrom));
          })
          .addSeparator();
      }

      menu.addItem((i) => {
        i.setIcon('lucide-edit')
          .setTitle(t('Edit card'))
          .onClick(() => setEditState(coordinates));
      });

      if (
        stateManager.getSetting('card-history') !== false &&
        stateManager.state.data.historyRaw === undefined
      ) {
        const events = stateManager.state.data.history?.[item.data.blockId];
        const running = Array.isArray(events) && timerState(events).running !== undefined;
        menu.addItem((i) =>
          i
            .setIcon('lucide-timer')
            .setTitle(running ? t('Stop timer') : t('Start timer'))
            .onClick(() => boardModifiers.setTimer(item, !running))
        );
      }

      menu.addItem((i) => {
        i.setIcon('lucide-history')
          .setTitle(t('History'))
          .onClick(() =>
            new CardHistoryModal(
              stateManager,
              item,
              stateManager.state.children[path[0]]?.data.title
            ).open()
          );
      });

      menu
        .addItem((i) => {
          i.setIcon('lucide-file-plus-2')
            .setTitle(t('New note from card'))
            .onClick(() => createNoteFromCard(stateManager, boardModifiers, item, path));
        })
        .addItem((i) => {
          i.setIcon('lucide-link')
            .setTitle(t('Copy link to card'))
            .onClick(() => {
              if (item.data.blockId) {
                void navigator.clipboard.writeText(
                  `${stateManager.app.fileManager.generateMarkdownLink(
                    stateManager.file,
                    '',
                    '#^' + item.data.blockId
                  )}`
                );
              } else {
                const id = generateInstanceId(6);

                void navigator.clipboard.writeText(
                  `${stateManager.app.fileManager.generateMarkdownLink(stateManager.file, '', '#^' + id)}`
                );

                boardModifiers.updateItem(
                  path,
                  stateManager.updateItemContent(
                    update(item, { data: { blockId: { $set: id } } }),
                    item.data.titleRaw
                  )
                );
              }
            });
        })
        .addSeparator();

      if (/\n/.test(item.data.titleRaw)) {
        menu.addItem((i) => {
          i.setIcon('lucide-wrap-text')
            .setTitle(t('Split card'))
            .onClick(async () => {
              const titles = item.data.titleRaw.split(/[\r\n]+/g).map((t) => t.trim());
              const newItems = titles.map((title) => stateManager.getNewItem(title, ' '));

              boardModifiers.splitItem(path, newItems);
            });
        });
      }

      menu
        .addItem((i) => {
          i.setIcon('lucide-copy')
            .setTitle(t('Duplicate card'))
            .onClick(() => boardModifiers.duplicateEntity(path));
        })
        .addItem((i) => {
          i.setIcon('lucide-list-start')
            .setTitle(t('Insert card before'))
            .onClick(() =>
              boardModifiers.insertItems(path, [stateManager.getNewItem('', ' ', true)])
            );
        })
        .addItem((i) => {
          i.setIcon('lucide-list-end')
            .setTitle(t('Insert card after'))
            .onClick(() => {
              const newPath = [...path];

              newPath[newPath.length - 1] = newPath[newPath.length - 1] + 1;

              boardModifiers.insertItems(newPath, [stateManager.getNewItem('', ' ', true)]);
            });
        })
        .addItem((i) => {
          i.setIcon('lucide-arrow-up')
            .setTitle(t('Move to top'))
            .onClick(() => boardModifiers.moveItemToTop(path));
        })
        .addItem((i) => {
          i.setIcon('lucide-arrow-down')
            .setTitle(t('Move to bottom'))
            .onClick(() => boardModifiers.moveItemToBottom(path));
        })
        .addItem((i) => {
          i.setIcon('lucide-archive')
            .setTitle(t('Archive card'))
            .onClick(() => boardModifiers.archiveItem(path, item.id));
        })
        .addItem((i) => {
          i.setIcon('lucide-trash-2')
            .setTitle(t('Delete card'))
            .onClick(() => boardModifiers.deleteEntity(path));
        })
        .addSeparator()
        .addItem((i) => {
          i.setIcon('lucide-calendar-check')
            .setTitle(hasDate ? t('Edit date') : t('Add date'))
            .onClick(() => {
              constructDatePicker(
                e.view,
                stateManager,
                coordinates,
                constructMenuDatePickerOnChange({
                  stateManager,
                  boardModifiers,
                  item,
                  hasDate,
                  path,
                }),
                item.data.metadata.date?.toDate()
              );
            });
        });

      if (hasDate) {
        menu.addItem((i) => {
          i.setIcon('lucide-x')
            .setTitle(t('Remove date'))
            .onClick(() => {
              if (stateManager.getSetting('date-syntax') === 'tag') {
                const titleRaw = removeTagDate(item.data.titleRaw);
                boardModifiers.updateItem(path, stateManager.updateItemContent(item, titleRaw));
                return;
              }

              const shouldLinkDates = stateManager.getSetting('link-date-to-daily-note');
              const dateTrigger = stateManager.getSetting('date-trigger');
              const contentMatch = shouldLinkDates
                ? '(?:\\[[^\\]]+\\]\\([^\\)]+\\)|\\[\\[[^\\]]+\\]\\])'
                : '{[^}]+}';
              const dateRegEx = new RegExp(`(^|\\s)${escapeRegExpStr(dateTrigger)}${contentMatch}`);

              const titleRaw = item.data.titleRaw.replace(dateRegEx, '').trim();

              boardModifiers.updateItem(path, stateManager.updateItemContent(item, titleRaw));
            });
        });

        menu.addItem((i) => {
          i.setIcon('lucide-clock')
            .setTitle(hasTime ? t('Edit time') : t('Add time'))
            .onClick(() => {
              constructTimePicker(
                e.view,
                stateManager,
                coordinates,
                constructMenuTimePickerOnChange({
                  stateManager,
                  boardModifiers,
                  item,
                  hasTime,
                  path,
                }),
                item.data.metadata.time
              );
            });
        });

        if (hasTime) {
          menu.addItem((i) => {
            i.setIcon('lucide-x')
              .setTitle(t('Remove time'))
              .onClick(() => {
                if (stateManager.getSetting('date-syntax') === 'tag') {
                  const titleRaw = removeTagTime(item.data.titleRaw);
                  boardModifiers.updateItem(path, stateManager.updateItemContent(item, titleRaw));
                  return;
                }

                const timeTrigger = stateManager.getSetting('time-trigger');
                const timeRegEx = new RegExp(`(^|\\s)${escapeRegExpStr(timeTrigger)}{([^}]+)}`);

                const titleRaw = item.data.titleRaw.replace(timeRegEx, '').trim();
                boardModifiers.updateItem(path, stateManager.updateItemContent(item, titleRaw));
              });
          });
        }
      }

      menu.addSeparator();

      // Highlighting tags (Tag colors → Highlight card): mark a card without remembering the
      // tag's name. A checked tag is on the card; picking it again takes it off.
      const highlightTags: string[] = [];
      for (const { tagKey, highlight } of stateManager.getSetting('tag-colors') ?? []) {
        if (!highlight || !tagKey) continue;
        if (!highlightTags.some((tag) => tag.toLowerCase() === tagKey.toLowerCase())) {
          highlightTags.push(tagKey);
        }
      }

      const addMarkOptions = (menu: Menu, prefix: string) => {
        for (const tagKey of highlightTags) {
          const has = hasTag(item.data.metadata.tags, tagKey);
          menu.addItem((i) =>
            i
              .setIcon('lucide-flag')
              .setChecked(has)
              .setTitle(prefix + tagKey)
              .onClick(() => {
                const titleRaw = has
                  ? removeTag(item.data.titleRaw, tagKey)
                  : addTag(item.data.titleRaw, tagKey);
                boardModifiers.updateItem(path, stateManager.updateItemContent(item, titleRaw));
              })
          );
        }
      };

      if (highlightTags.length) {
        if (Platform.isPhone) {
          addMarkOptions(menu, `${t('Mark as')} `);
        } else {
          menu.addItem((i) => {
            const submenu = i.setTitle(t('Mark as')).setIcon('lucide-flag').setSubmenu();
            addMarkOptions(submenu, '');
          });
        }
        menu.addSeparator();
      }

      addPlanningActions(menu, stateManager, boardModifiers, item);
      const epicHasNoSize =
        stateManager.getSetting('show-card-epics') && isEpic(stateManager.state, item);
      if (stateManager.getSetting('show-card-size') && !epicHasNoSize) {
        if (Platform.isPhone) {
          addSizeItems(menu, stateManager, boardModifiers, item, path);
        } else {
          menu.addItem((i) => {
            const submenu = i.setTitle(t('Size')).setIcon('lucide-gauge').setSubmenu();
            addSizeItems(submenu, stateManager, boardModifiers, item, path);
          });
        }
        menu.addSeparator();
      }

      if (stateManager.getSetting('show-card-relations')) {
        if (Platform.isPhone) {
          addRelationItems(menu, stateManager, boardModifiers, item);
        } else {
          menu.addItem((i) => {
            const submenu = i.setTitle(t('Add relation')).setIcon('lucide-link-2').setSubmenu();
            addRelationItems(submenu, stateManager, boardModifiers, item);
          });
        }
        menu.addSeparator();
      }

      if (stateManager.getSetting('show-card-epics')) {
        if (Platform.isPhone) {
          addEpicItems(menu, stateManager, boardModifiers, item, path);
        } else {
          menu.addItem((i) => {
            const submenu = i.setTitle(t('Epic')).setIcon('lucide-layers').setSubmenu();
            addEpicItems(submenu, stateManager, boardModifiers, item, path);
          });
        }
        menu.addSeparator();
      }

      const addMoveToOptions = (menu: Menu) =>
        addMoveToLaneItems(menu, stateManager, boardModifiers, item, path);

      if (Platform.isPhone) {
        addMoveToOptions(menu);
      } else {
        menu.addItem((item) => {
          const submenu = item
            .setTitle(t('Move to list'))
            .setIcon('lucide-square-kanban')
            .setSubmenu();

          addMoveToOptions(submenu);
        });
      }

      const addSendToBoardOptions = () => {
        const targets = linkedMove?.getTargets() ?? [];
        if (!targets.length) return;

        const label = (target: LinkedMoveTarget) => {
          const file = stateManager.app.vault.getAbstractFileByPath(target.file);
          const board = file instanceof TFile ? file.basename : target.file;
          return linkedMoveLabel(
            target,
            targets,
            stateManager.state.children[path[0]]?.data.title,
            board
          );
        };
        const add = (m: Menu, target: LinkedMoveTarget, title: string) =>
          m.addItem((i) =>
            i
              .setIcon('lucide-send')
              .setTitle(title)
              .onClick(() => linkedMove.send(target))
          );

        menu.addSeparator();
        if (targets.length === 1) {
          add(menu, targets[0], `${t('Move to board')}: ${label(targets[0])}`);
        } else if (Platform.isPhone) {
          targets.forEach((target) => add(menu, target, `${t('Move to board')}: ${label(target)}`));
        } else {
          menu.addItem((i) => {
            const submenu = i.setTitle(t('Move to board')).setIcon('lucide-send').setSubmenu();
            targets.forEach((target) => add(submenu, target, label(target)));
          });
        }
      };

      addSendToBoardOptions();

      menu.showAtPosition(coordinates);
    },
    [setEditState, item, path, boardModifiers, stateManager, linkedFrom, linkedMove]
  );
}
