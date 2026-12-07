import { useMemo, useState } from 'react';
import Icon from './Icon.jsx';
import { formatDue } from '../utils/dates.js';
import { parsePastedList, parseQuickAdd } from '../utils/quickAdd.js';
import { MAX_TITLE_LENGTH } from '../utils/reminders.js';
import { vkSubmitField } from '../utils/virtualKeyboard.js';

/**
 * The "New Reminder" line at the bottom of a list. Typing "Call mum tomorrow 5pm #family !!"
 * shows what was understood under the box, and Enter adds it and stays ready for the next one.
 */
export default function QuickAdd({ onAdd, noun = 'Reminder' }) {
  const [text, setText] = useState('');
  const parsed = useMemo(() => parseQuickAdd(text), [text]);

  const understood = [
    parsed.dueDate ? formatDue(parsed.dueDate, parsed.dueTime) : null,
    parsed.priority ? '!'.repeat(parsed.priority) : null,
    ...parsed.tags.map((tag) => `#${tag}`),
  ].filter(Boolean);

  const addCurrent = () => {
    if (!text.trim()) return;
    onAdd(parsed);
    setText('');
  };

  const submit = (event) => {
    event.preventDefault();
    addCurrent();
  };

  /** A multi-line paste (a checklist from Notes, say) becomes one reminder per line */
  const handlePaste = (event) => {
    const pastedItems = parsePastedList(event.clipboardData.getData('text'));
    if (pastedItems.length === 0) return;
    event.preventDefault();
    pastedItems.forEach((item) => onAdd(item));
    setText('');
  };

  return (
    <form className="quick-add" onSubmit={submit}>
      <span className="quick-add-plus" aria-hidden="true">
        <Icon name="plus" />
      </span>
      <div className="quick-add-field">
        <input
          className="quick-add-input"
          value={text}
          maxLength={MAX_TITLE_LENGTH}
          onChange={(event) => setText(event.target.value)}
          onPaste={handlePaste}
          onBlur={addCurrent} // moving out of the field adds what was typed, nothing is lost
          placeholder={`New ${noun}`}
          aria-label={`New ${noun.toLowerCase()}`}
          enterKeyHint="done"
          autoComplete="off"
          {...vkSubmitField}
        />
        {understood.length > 0 && (
          <span className="quick-add-hint" aria-live="polite">
            {understood.map((item) => (
              <span key={item} className="reminder-chip">
                {item}
              </span>
            ))}
          </span>
        )}
      </div>
    </form>
  );
}
