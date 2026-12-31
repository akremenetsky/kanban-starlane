import { MarkdownRenderer } from 'src/components/MarkdownRenderer/MarkdownRenderer';
import { c } from 'src/components/helpers';
import { isEditing } from 'src/model/types';

import { LaneEditProps, LaneEditor } from './LaneEditor';

export function LaneDescription({
  description,
  ...editor
}: LaneEditProps & { description?: string }) {
  if (isEditing(editor.editState))
    return <LaneEditor {...editor} description value={description ?? ''} />;

  if (!description) return null;

  return (
    <div
      className={c('lane-description')}
      onDblClick={(e) => editor.setEditState({ x: e.clientX, y: e.clientY })}
    >
      <MarkdownRenderer className={c('lane-description-text')} markdownString={description} />
    </div>
  );
}
