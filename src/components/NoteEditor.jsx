import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { EditorContent, useEditor, useEditorState } from '@tiptap/react';
import Icon from './Icon.jsx';
import ContextMenu from './ContextMenu.jsx';
import CritterStage from './CritterStage.jsx';
import { CheckBurst, Confetti } from './CheckFx.jsx';
import { FormatSheet, LinkSheet, TableSheet } from './EditorSheets.jsx';
import { buildExtensions, findKey, shrinkPhoto } from './editorExtensions.js';
import { longStamp } from '../utils/dates.js';
import { docToMarkdown, downloadText, safeFileName } from '../utils/markdown.js';
import { buzz } from '../utils/ids.js';
import { listTaskItems } from '../utils/noteText.js';

const FX_LIFETIME_MS = 1500;
const CONFETTI_MS = 3600;
const SORT_AFTER_CHECK_MS = 800; // lets the check animation play before the item drops to the bottom
const BUDDY_COLORWAYS = ['spritePink', 'spriteMint', 'spriteSun', 'spriteBlue', 'spriteLilac', 'spritePeach', 'spriteAqua'];
const MIN_ITEMS_FOR_CELEBRATION = 2;

// -------------------------------------------------------------- checklists --
/**
 * Reads where a checklist item sits in the document. Must run while the element is still attached,
 * because Tiptap swaps the item's DOM node when its checked attribute changes.
 */
function positionOfItem(editor, itemElement) {
  // The item's own element is not mapped to a position, but its text area is
  const textArea = itemElement.querySelector(':scope > div');
  if (!textArea) return null;
  const position = editor.view.posAtDOM(textArea, 0);
  if (position < 0 || position > editor.state.doc.content.size) return null;
  return position;
}

/** Finds the checklist that contains a document position, with where the list starts. */
function findParentList(editor, position) {
  if (position === null || position > editor.state.doc.content.size) return null;
  const resolved = editor.state.doc.resolve(position);
  for (let depth = resolved.depth; depth > 0; depth -= 1) {
    if (resolved.node(depth).type.name === 'taskList') {
      return { list: resolved.node(depth), start: resolved.before(depth) };
    }
  }
  return null;
}

/** Moves ticked items to the bottom of their checklist, keeping the order inside each half. */
function sortCheckedToBottom(editor, itemPosition) {
  const parent = findParentList(editor, itemPosition);
  if (!parent) return;

  const children = [];
  parent.list.forEach((child) => children.push(child));
  const sorted = [...children.filter((child) => !child.attrs.checked), ...children.filter((child) => child.attrs.checked)];
  if (sorted.every((child, index) => child === children[index])) return;

  const { state, view } = editor;
  view.dispatch(state.tr.replaceWith(parent.start + 1, parent.start + parent.list.nodeSize - 1, sorted));
}

function isListFinished(editor, itemPosition) {
  const parent = findParentList(editor, itemPosition);
  if (!parent || parent.list.childCount < MIN_ITEMS_FOR_CELEBRATION) return false;
  let allDone = true;
  parent.list.forEach((child) => {
    if (!child.attrs.checked) allDone = false;
  });
  return allDone;
}

function setEveryItemChecked(editor, isChecked) {
  const { state, view } = editor;
  const transaction = state.tr;
  state.doc.descendants((node, position) => {
    if (node.type.name === 'taskItem' && node.attrs.checked !== isChecked) {
      transaction.setNodeMarkup(position, undefined, { ...node.attrs, checked: isChecked });
    }
  });
  view.dispatch(transaction);
}

/** Removes ticked items, and the whole list when nothing would be left in it. */
function deleteCheckedItems(editor) {
  const MAX_PASSES = 500;
  for (let pass = 0; pass < MAX_PASSES; pass += 1) {
    const { state, view } = editor;
    let target = null;
    // The last match wins, so inner items go before the items that contain them
    state.doc.descendants((node, position) => {
      if (node.type.name === 'taskItem' && node.attrs.checked) target = { node, position };
    });
    if (!target) return;

    const resolved = state.doc.resolve(target.position);
    const isOnlyChild = resolved.parent.childCount === 1;
    const from = isOnlyChild ? resolved.before() : target.position;
    const to = isOnlyChild ? resolved.after() : target.position + target.node.nodeSize;

    const transaction = state.tr.delete(from, to);
    // If the note would be left empty the delete does nothing, so stop instead of looping
    if (!transaction.docChanged) return;
    view.dispatch(transaction);
  }
}

// ------------------------------------------------------------------ editor --
/**
 * One open note: the header, the paper the text sits on, the toolbar, and the critters
 * standing on the paper. It is keyed by note id, so each note gets a fresh editor and its own undo history.
 */
export default function NoteEditor({
  note,
  isReadOnly,
  canGoBack,
  backLabel,
  onBack,
  initialFind,
  prefs,
  castFor,
  cheerSignal,
  onCheer,
  onToast,
  onChange,
  onTagClick,
  onTogglePin,
  onMove,
  onDuplicate,
  onDelete,
  onRecover,
  onDeleteForever,
}) {
  const columnRef = useRef(null);
  const editorRef = useRef(null);
  // The editor is created once, so it reads the newest callbacks through refs
  const tagClickRef = useRef(onTagClick);
  tagClickRef.current = onTagClick;
  const changeRef = useRef(onChange);
  changeRef.current = onChange;

  const [isFocused, setIsFocused] = useState(false);
  const [sheet, setSheet] = useState(null); // 'format' | 'table' | 'link'
  const [menuPoint, setMenuPoint] = useState(null);
  const [effects, setEffects] = useState([]);
  const [confettiKey, setConfettiKey] = useState(0);
  const [find, setFind] = useState({ isOpen: Boolean(initialFind), query: initialFind ?? '', index: 0, count: 0 });
  const effectCounter = useRef(0);

  const extensions = useMemo(() => buildExtensions({ onTagClick: (tag) => tagClickRef.current(tag) }), []);

  const insertPhoto = useCallback(async (file) => {
    try {
      const source = await shrinkPhoto(file);
      editorRef.current?.chain().focus().setImage({ src: source }).run();
    } catch {
      onToast('That photo could not be added');
    }
  }, [onToast]);

  const editor = useEditor(
    {
      extensions,
      content: note.content,
      editable: !isReadOnly,
      // A brand new note opens ready to type in, like Apple Notes
      autofocus: note.meta.isEmpty && !isReadOnly ? 'start' : false,
      editorProps: {
        attributes: { class: 'note-editor', 'aria-label': 'Note text', spellcheck: 'true' },
        handlePaste: (view, event) => {
          const image = [...(event.clipboardData?.files ?? [])].find((file) => file.type.startsWith('image/'));
          if (!image) return false;
          insertPhoto(image);
          return true;
        },
        handleDrop: (view, event) => {
          const image = [...(event.dataTransfer?.files ?? [])].find((file) => file.type.startsWith('image/'));
          if (!image) return false;
          event.preventDefault();
          insertPhoto(image);
          return true;
        },
      },
      onUpdate: ({ editor: current }) => changeRef.current(current.getJSON()),
      onFocus: () => setIsFocused(true),
      onBlur: () => setIsFocused(false),
    },
    [],
  );
  editorRef.current = editor;

  // Recovering a deleted note makes it editable again without opening a new editor
  useEffect(() => {
    editor?.setEditable(!isReadOnly);
  }, [editor, isReadOnly]);

  const history = useEditorState({
    editor,
    selector: ({ editor: current }) => ({
      canUndo: current ? current.can().undo() : false,
      canRedo: current ? current.can().redo() : false,
      hasTasks: current ? listTaskItems(current.state.doc).length > 0 : false,
      isInTable: current ? current.isActive('table') : false,
    }),
  });

  // ------------------------------------------------------- check effects --
  const removeEffectLater = useCallback((id) => {
    setTimeout(() => setEffects((current) => current.filter((effect) => effect.id !== id)), FX_LIFETIME_MS);
  }, []);

  useEffect(() => {
    if (!editor || isReadOnly) return undefined;
    const editorElement = editor.view.dom;

    // Tiptap's own handler saves the tick. This one only adds the show.
    const handleChange = (event) => {
      const checkbox = event.target;
      if (!(checkbox instanceof HTMLInputElement) || checkbox.type !== 'checkbox') return;
      const item = checkbox.closest('li[data-checked]');
      if (!item) return;

      if (!checkbox.checked) {
        item.classList.add('just-unchecked');
        setTimeout(() => item.classList.remove('just-unchecked'), 500);
        return;
      }

      // Captured now: the item's element is replaced shortly after the tick is stored
      const itemPosition = positionOfItem(editor, item);
      item.classList.add('just-checked');
      setTimeout(() => item.classList.remove('just-checked'), 1000);
      buzz();
      onCheer();

      const columnBox = columnRef.current.getBoundingClientRect();
      const boxBounds = item.querySelector('label').getBoundingClientRect();
      effectCounter.current += 1;
      const id = effectCounter.current;
      setEffects((current) => [
        ...current,
        {
          id,
          x: boxBounds.left - columnBox.left + boxBounds.width / 2,
          y: boxBounds.top - columnBox.top + boxBounds.height / 2,
          colorway: BUDDY_COLORWAYS[id % BUDDY_COLORWAYS.length],
        },
      ]);
      removeEffectLater(id);

      // Wait a beat so Tiptap has stored the tick before looking at the list
      setTimeout(() => {
        if (editor.isDestroyed) return;
        if (isListFinished(editor, itemPosition)) {
          setConfettiKey((key) => key + 1);
          onToast('All done! You did it ✨');
          setTimeout(() => setConfettiKey(0), CONFETTI_MS);
        }
        if (prefs.sortChecked) {
          setTimeout(() => {
            if (!editor.isDestroyed) sortCheckedToBottom(editor, itemPosition);
          }, SORT_AFTER_CHECK_MS);
        }
      }, 0);
    };

    editorElement.addEventListener('change', handleChange);
    return () => editorElement.removeEventListener('change', handleChange);
  }, [editor, isReadOnly, onCheer, onToast, prefs.sortChecked, removeEffectLater]);

  // ------------------------------------------------------- find in note --
  useEffect(() => {
    if (!editor) return;
    const query = find.isOpen ? find.query : '';
    editor.view.dispatch(editor.state.tr.setMeta(findKey, { query, activeIndex: find.index }));

    const { matches, activeIndex } = findKey.getState(editor.state);
    if (matches.length !== find.count) setFind((current) => ({ ...current, count: matches.length }));

    const active = matches[activeIndex];
    if (!active) return;
    const location = editor.view.domAtPos(active.from);
    const element = location.node.nodeType === Node.TEXT_NODE ? location.node.parentElement : location.node;
    element?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    // The count is derived from the editor, so it is left out on purpose to avoid a loop
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor, find.isOpen, find.query, find.index]);

  const stepFind = (direction) =>
    setFind((current) => ({
      ...current,
      index: current.count ? (current.index + direction + current.count) % current.count : 0,
    }));

  // ----------------------------------------------------------- sharing --
  const shareNote = async () => {
    const markdown = docToMarkdown(editor.getJSON());
    if (navigator.share) {
      try {
        await navigator.share({ title: note.meta.title, text: markdown });
      } catch {
        // Closing the share sheet counts as an error, and is fine
      }
      return;
    }
    downloadText(`${safeFileName(note.meta.title)}.md`, markdown);
    onToast('Saved as a Markdown file');
  };

  const downloadMarkdown = () => {
    downloadText(`${safeFileName(note.meta.title)}.md`, docToMarkdown(editor.getJSON()));
    onToast('Saved as a Markdown file');
  };

  const openMenu = (event) => {
    const box = event.currentTarget.getBoundingClientRect();
    setMenuPoint({ x: box.right - 220, y: box.bottom + 6 });
  };

  const menuItems = isReadOnly
    ? [
        { label: 'Recover', icon: 'recover', onSelect: onRecover },
        { label: 'Delete permanently', icon: 'trash', isDanger: true, onSelect: onDeleteForever },
      ]
    : [
        { label: note.pinned ? 'Unpin note' : 'Pin note', icon: 'pin', onSelect: onTogglePin },
        { label: 'Find in note', icon: 'find', onSelect: () => setFind((current) => ({ ...current, isOpen: true })) },
        { label: 'Move to folder', icon: 'move', onSelect: onMove },
        { label: 'Duplicate', icon: 'duplicate', onSelect: onDuplicate },
        { divider: true, isHidden: !history.hasTasks },
        { label: 'Check all', icon: 'checklist', isHidden: !history.hasTasks, onSelect: () => setEveryItemChecked(editor, true) },
        { label: 'Uncheck all', icon: 'checklist', isHidden: !history.hasTasks, onSelect: () => setEveryItemChecked(editor, false) },
        { label: 'Delete checked items', icon: 'trash', isHidden: !history.hasTasks, onSelect: () => deleteCheckedItems(editor) },
        { divider: true },
        { label: 'Share', icon: 'share', onSelect: shareNote },
        { label: 'Download Markdown', icon: 'download', onSelect: downloadMarkdown },
        { divider: true },
        { label: 'Delete', icon: 'trash', isDanger: true, onSelect: onDelete },
      ];

  const photoInputRef = useRef(null);
  const cast = castFor(note.meta.isEmpty);

  return (
    <section className={`pane pane-editor ${isFocused ? 'is-typing' : ''}`}>
      <div className="pane-scroll">
        <div className="pane-column editor-column" ref={columnRef}>
          <header className="pane-header editor-header">
            {canGoBack ? (
              <button type="button" className="back-button" onClick={onBack}>
                <Icon name="back" />
                <span>{backLabel}</span>
              </button>
            ) : (
              <span />
            )}

            <div className="header-actions">
              {!isReadOnly && (
                <>
                  <button type="button" className="round-button" onClick={() => editor.chain().focus().undo().run()} disabled={!history.canUndo} aria-label="Undo">
                    <Icon name="undo" />
                  </button>
                  <button type="button" className="round-button" onClick={() => editor.chain().focus().redo().run()} disabled={!history.canRedo} aria-label="Redo">
                    <Icon name="redo" />
                  </button>
                </>
              )}
              {isFocused && !isReadOnly ? (
                <button type="button" className="text-button" onClick={() => editor.commands.blur()}>
                  Done
                </button>
              ) : (
                <button type="button" className="round-button" onClick={openMenu} aria-label="Note options" aria-haspopup="menu">
                  <Icon name="more" />
                </button>
              )}
            </div>
          </header>

          {find.isOpen && (
            <div className="find-bar" role="search">
              <Icon name="search" />
              <input
                className="find-input"
                value={find.query}
                onChange={(event) => setFind({ ...find, query: event.target.value, index: 0 })}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') stepFind(event.shiftKey ? -1 : 1);
                  if (event.key === 'Escape') setFind({ ...find, isOpen: false });
                }}
                placeholder="Find in note"
                aria-label="Find in note"
                autoFocus
              />
              <span className="find-count">{find.count ? `${find.index + 1} of ${find.count}` : find.query ? 'None' : ''}</span>
              <button type="button" className="round-button small" onClick={() => stepFind(-1)} disabled={!find.count} aria-label="Previous match">
                <Icon name="up" />
              </button>
              <button type="button" className="round-button small" onClick={() => stepFind(1)} disabled={!find.count} aria-label="Next match">
                <Icon name="down" />
              </button>
              <button type="button" className="text-button" onClick={() => setFind({ ...find, isOpen: false })}>
                Done
              </button>
            </div>
          )}

          <article className="card paper" data-platform>
            <p className="note-stamp">{longStamp(note.updatedAt)}</p>

            {isReadOnly && (
              <div className="trash-banner">
                <span>This note is in Recently Deleted.</span>
                <button type="button" className="pill-button is-primary small" onClick={onRecover}>
                  Recover
                </button>
              </div>
            )}

            <EditorContent editor={editor} />
          </article>

          <CritterStage cast={cast} isCalm={isFocused} cheerSignal={cheerSignal} />

          {effects.map((effect) => (
            <CheckBurst key={effect.id} x={effect.x} y={effect.y} colorway={effect.colorway} />
          ))}

          {!isReadOnly && (
            <nav className="editor-toolbar" aria-label="Formatting">
              <button type="button" className="tool-button" onClick={() => setSheet('format')} aria-label="Format">
                <Icon name="text" />
              </button>
              <button type="button" className="tool-button" onClick={() => editor.chain().focus().toggleTaskList().run()} aria-label="Checklist">
                <Icon name="checklist" />
              </button>
              <button type="button" className={`tool-button ${history.isInTable ? 'is-on' : ''}`} onClick={() => setSheet('table')} aria-label="Table">
                <Icon name="table" />
              </button>
              <button type="button" className="tool-button" onClick={() => photoInputRef.current?.click()} aria-label="Add photo">
                <Icon name="photo" />
              </button>
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                hidden
                onChange={(event) => {
                  const [file] = event.target.files;
                  if (file) insertPhoto(file);
                  event.target.value = '';
                }}
              />
            </nav>
          )}
        </div>
      </div>

      {confettiKey > 0 && <Confetti key={confettiKey} />}

      {sheet === 'format' && <FormatSheet editor={editor} onClose={() => setSheet(null)} onAddLink={() => setSheet('link')} />}
      {sheet === 'table' && <TableSheet editor={editor} onClose={() => setSheet(null)} />}
      {sheet === 'link' && <LinkSheet editor={editor} onClose={() => setSheet(null)} />}
      {menuPoint && <ContextMenu x={menuPoint.x} y={menuPoint.y} items={menuItems} onClose={() => setMenuPoint(null)} />}
    </section>
  );
}
