import { useState } from 'react';
import { useEditorState } from '@tiptap/react';
import Sheet from './Sheet.jsx';
import Icon from './Icon.jsx';
import { HIGHLIGHT_COLORS } from './editorExtensions.js';

/** Reads which formats are on at the cursor, so the buttons light up. */
function useFormatState(editor) {
  return useEditorState({
    editor,
    selector: ({ editor: current }) => ({
      isTitle: current.isActive('heading', { level: 1 }),
      isHeading: current.isActive('heading', { level: 2 }),
      isSubheading: current.isActive('heading', { level: 3 }),
      isMonospaced: current.isActive('codeBlock'),
      isBody: current.isActive('paragraph'),
      isBold: current.isActive('bold'),
      isItalic: current.isActive('italic'),
      isUnderline: current.isActive('underline'),
      isStrike: current.isActive('strike'),
      isBullets: current.isActive('bulletList'),
      isNumbers: current.isActive('orderedList'),
      isChecklist: current.isActive('taskList'),
      isQuote: current.isActive('blockquote'),
      isInList: current.isActive('taskItem') || current.isActive('listItem'),
      highlight: current.getAttributes('highlight').color ?? null,
      hasLink: current.isActive('link'),
    }),
  });
}

function ToggleButton({ label, icon, text, isOn, onClick }) {
  return (
    <button
      type="button"
      className={`format-button ${isOn ? 'is-on' : ''}`}
      onClick={onClick}
      aria-pressed={isOn}
      aria-label={label}
      title={label}
    >
      {icon ? <Icon name={icon} /> : <span className={`format-letter format-letter-${text.key}`}>{text.char}</span>}
    </button>
  );
}

/** The "Aa" panel: text styles, bold and friends, lists, quote, indent and highlights. */
export function FormatSheet({ editor, onClose, onAddLink }) {
  const state = useFormatState(editor);
  const run = () => editor.chain().focus();
  const listType = editor.isActive('taskItem') ? 'taskItem' : 'listItem';

  const styles = [
    { key: 'title', label: 'Title', isOn: state.isTitle, apply: () => run().setHeading({ level: 1 }).run() },
    { key: 'heading', label: 'Heading', isOn: state.isHeading, apply: () => run().setHeading({ level: 2 }).run() },
    { key: 'subheading', label: 'Subheading', isOn: state.isSubheading, apply: () => run().setHeading({ level: 3 }).run() },
    { key: 'body', label: 'Body', isOn: state.isBody, apply: () => run().setParagraph().run() },
    { key: 'mono', label: 'Monospaced', isOn: state.isMonospaced, apply: () => run().setCodeBlock().run() },
  ];

  return (
    <Sheet title="Format" onClose={onClose}>
      <div className="format-styles" role="group" aria-label="Text style">
        {styles.map((style) => (
          <button
            key={style.key}
            type="button"
            className={`style-button style-${style.key} ${style.isOn ? 'is-on' : ''}`}
            onClick={style.apply}
            aria-pressed={style.isOn}
          >
            {style.label}
          </button>
        ))}
      </div>

      <div className="format-row" role="group" aria-label="Text formatting">
        <ToggleButton label="Bold" text={{ key: 'bold', char: 'B' }} isOn={state.isBold} onClick={() => run().toggleBold().run()} />
        <ToggleButton label="Italic" text={{ key: 'italic', char: 'I' }} isOn={state.isItalic} onClick={() => run().toggleItalic().run()} />
        <ToggleButton label="Underline" text={{ key: 'underline', char: 'U' }} isOn={state.isUnderline} onClick={() => run().toggleUnderline().run()} />
        <ToggleButton label="Strikethrough" text={{ key: 'strike', char: 'S' }} isOn={state.isStrike} onClick={() => run().toggleStrike().run()} />
        <ToggleButton label="Link" icon="link" isOn={state.hasLink} onClick={onAddLink} />
      </div>

      <div className="format-row" role="group" aria-label="Lists">
        <ToggleButton label="Bulleted list" icon="bullets" isOn={state.isBullets} onClick={() => run().toggleBulletList().run()} />
        <ToggleButton label="Numbered list" icon="numbers" isOn={state.isNumbers} onClick={() => run().toggleOrderedList().run()} />
        <ToggleButton label="Checklist" icon="checklist" isOn={state.isChecklist} onClick={() => run().toggleTaskList().run()} />
        <ToggleButton label="Block quote" icon="quote" isOn={state.isQuote} onClick={() => run().toggleBlockquote().run()} />
      </div>

      <div className="format-row" role="group" aria-label="Indent">
        <button type="button" className="format-button wide" disabled={!state.isInList} onClick={() => run().liftListItem(listType).run()}>
          <Icon name="outdent" /> Outdent
        </button>
        <button type="button" className="format-button wide" disabled={!state.isInList} onClick={() => run().sinkListItem(listType).run()}>
          <Icon name="indent" /> Indent
        </button>
      </div>

      <p className="format-label">Highlight</p>
      <div className="format-row swatches" role="group" aria-label="Highlight colour">
        {HIGHLIGHT_COLORS.map((color) => (
          <button
            key={color.value}
            type="button"
            className={`swatch ${state.highlight === color.value ? 'is-on' : ''}`}
            style={{ background: color.value }}
            aria-label={`${color.label} highlight`}
            aria-pressed={state.highlight === color.value}
            onClick={() => (state.highlight === color.value ? run().unsetHighlight().run() : run().setHighlight({ color: color.value }).run())}
          />
        ))}
        <button type="button" className="swatch is-clear" aria-label="Remove highlight" onClick={() => run().unsetHighlight().run()}>
          <Icon name="close" />
        </button>
      </div>
    </Sheet>
  );
}

/** Add a table, or when the cursor is already in one, change its rows and columns. */
export function TableSheet({ editor, onClose }) {
  const isInTable = useEditorState({ editor, selector: ({ editor: current }) => current.isActive('table') });
  const run = () => editor.chain().focus();

  if (!isInTable) {
    return (
      <Sheet title="Table" onClose={onClose} size="small">
        <p className="sheet-message">Add a table with three rows and three columns. You can add more after.</p>
        <div className="sheet-actions">
          <button type="button" className="pill-button" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="pill-button is-primary"
            onClick={() => {
              run().insertTable({ rows: 3, cols: 3, withHeaderRow: false }).run();
              onClose();
            }}
          >
            Add table
          </button>
        </div>
      </Sheet>
    );
  }

  const actions = [
    { label: 'Add row above', apply: () => run().addRowBefore().run() },
    { label: 'Add row below', apply: () => run().addRowAfter().run() },
    { label: 'Add column before', apply: () => run().addColumnBefore().run() },
    { label: 'Add column after', apply: () => run().addColumnAfter().run() },
    { label: 'Delete row', apply: () => run().deleteRow().run() },
    { label: 'Delete column', apply: () => run().deleteColumn().run() },
  ];

  return (
    <Sheet title="Table" onClose={onClose} size="small">
      <div className="sheet-list">
        {actions.map((action) => (
          <button
            key={action.label}
            type="button"
            className="sheet-row"
            onClick={() => {
              action.apply();
              onClose();
            }}
          >
            {action.label}
          </button>
        ))}
        <button
          type="button"
          className="sheet-row is-danger"
          onClick={() => {
            run().deleteTable().run();
            onClose();
          }}
        >
          Delete table
        </button>
      </div>
    </Sheet>
  );
}

/** Asks for a web address and attaches it to the selected words (or adds it as new text). */
export function LinkSheet({ editor, onClose }) {
  const existing = editor.getAttributes('link').href ?? '';
  const [address, setAddress] = useState(existing);

  const apply = (event) => {
    event.preventDefault();
    const trimmed = address.trim();
    const chain = editor.chain().focus();

    if (!trimmed) {
      chain.extendMarkRange('link').unsetLink().run();
    } else if (editor.state.selection.empty && !existing) {
      // No words selected, so the address becomes the visible text too
      chain.insertContent({ type: 'text', text: trimmed, marks: [{ type: 'link', attrs: { href: trimmed } }] }).run();
    } else {
      chain.extendMarkRange('link').setLink({ href: trimmed }).run();
    }
    onClose();
  };

  return (
    <Sheet title="Link" onClose={onClose} size="small">
      <form onSubmit={apply}>
        <input
          className="text-field"
          type="url"
          inputMode="url"
          placeholder="https://"
          value={address}
          onChange={(event) => setAddress(event.target.value)}
          aria-label="Web address"
        />
        <div className="sheet-actions">
          {existing && (
            <button
              type="button"
              className="pill-button is-danger"
              onClick={() => {
                editor.chain().focus().extendMarkRange('link').unsetLink().run();
                onClose();
              }}
            >
              Remove
            </button>
          )}
          <button type="submit" className="pill-button is-primary">
            Done
          </button>
        </div>
      </form>
    </Sheet>
  );
}
