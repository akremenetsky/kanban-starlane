import classcat from 'classcat';
import { useContext } from 'preact/hooks';
import { MarkdownRenderer } from 'src/components/MarkdownRenderer/MarkdownRenderer';
import { KanbanContext } from 'src/components/context';
import { c } from 'src/components/helpers';
import { EditState, isEditing } from 'src/model/types';
import { laneTitleWithMaxItems } from 'src/parsers/helpers/strings';

import { LaneEditProps, LaneEditor } from './LaneEditor';

export function LaneLimitCounter({
  maxItems,
  itemCount,
  editState,
}: {
  maxItems: number;
  itemCount: number;
  editState: EditState;
}) {
  const { stateManager } = useContext(KanbanContext);
  const hideCount = stateManager.getSetting('hide-card-count');

  if (hideCount || isEditing(editState)) return null;

  return (
    <div
      className={classcat([
        c('lane-title-count'),
        {
          'wip-exceeded': maxItems && maxItems < itemCount,
        },
      ])}
    >
      {itemCount}
      {maxItems > 0 && (
        <>
          <span className={c('lane-title-count-separator')}>/</span>
          <span className={c('lane-title-count-limit')}>{maxItems}</span>
        </>
      )}
    </div>
  );
}

export function LaneTitle({
  title,
  maxItems,
  ...editor
}: LaneEditProps & { title: string; maxItems?: number }) {
  if (isEditing(editor.editState))
    return <LaneEditor {...editor} value={laneTitleWithMaxItems(title, maxItems)} />;

  return (
    <div className={c('lane-title')}>
      <div className={c('lane-title-text')}>
        <MarkdownRenderer markdownString={title} />
      </div>
    </div>
  );
}
