import { EditorView } from '@codemirror/view';
import { Notice } from 'obsidian';
import { Dispatch, StateUpdater, useContext, useEffect, useRef } from 'preact/hooks';
import { MarkdownEditor, allowNewLine } from 'src/components/Editor/MarkdownEditor';
import { KanbanContext } from 'src/components/context';
import { c } from 'src/components/helpers';
import { t } from 'src/lang/helpers';
import { EditState, EditingState } from 'src/model/types';

export interface LaneEditProps {
  editState: EditState;
  setEditState: Dispatch<StateUpdater<EditState>>;
  onChange: (text: string) => boolean;
}

const ignoreOutsideClicks = `.${c('ignore-click-outside')}, .mobile-toolbar, .suggestion-container`;

export function LaneEditor({
  value,
  editState,
  setEditState,
  onChange,
  description = false,
}: LaneEditProps & { value: string; description?: boolean }) {
  const { stateManager } = useContext(KanbanContext);
  // The callback captures the original lane, position and values for every submit path.
  const original = useRef({ value, onChange }).current;
  const editor = useRef<EditorView>();
  const wrapper = useRef<HTMLDivElement>();

  const submit = (cm: EditorView) => {
    const text = cm.state.doc.toString();
    if (text !== original.value && !original.onChange(text.trim())) {
      new Notice(t('This list was changed elsewhere. Your changes were not saved.'));
      cm.focus();
      return;
    }
    setEditState(EditingState.complete);
  };

  // Only descriptions save on an outside click. Capture it before cards stop propagation.
  useEffect(() => {
    const el = wrapper.current;
    if (!description || !el) return;
    const doc = el.ownerDocument;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Element | null;
      if (!target || el.contains(target) || target.closest(ignoreOutsideClicks)) return;
      if (editor.current) submit(editor.current);
    };
    doc.addEventListener('pointerdown', onPointerDown, true);
    return () => doc.removeEventListener('pointerdown', onPointerDown, true);
  }, [description]);

  return (
    <div ref={wrapper} className={c(description ? 'lane-description' : 'lane-title')}>
      <MarkdownEditor
        editorRef={editor}
        editState={editState}
        className={c('lane-input')}
        onEnter={(cm, mod, shift) => {
          if (allowNewLine(stateManager, mod, shift)) return false;
          submit(cm);
          return true;
        }}
        onEscape={() => setEditState(EditingState.cancel)}
        onSubmit={submit}
        placeholder={description ? t('Description (optional)') : undefined}
        value={original.value}
      />
    </div>
  );
}
