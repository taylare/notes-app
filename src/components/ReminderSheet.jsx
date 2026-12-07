import { useState } from 'react';
import Sheet from './Sheet.jsx';
import Icon from './Icon.jsx';
import { vkField } from '../utils/virtualKeyboard.js';
import ListSprite from './ListSprite.jsx';
import { REPEATS, addDays, todayKey } from '../utils/dates.js';
import { MAX_TITLE_LENGTH, parseTagText } from '../utils/reminders.js';

const DEFAULT_TIME = '09:00';
const PRIORITIES = [
  { value: 0, label: 'None' },
  { value: 1, label: '!' },
  { value: 2, label: '!!' },
  { value: 3, label: '!!!' },
];

/** Only web links are opened, so a pasted "javascript:" address can never run. */
function safeLink(text) {
  try {
    const url = new URL(text.trim());
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null;
  } catch {
    return null;
  }
}

/** A tappable on/off row with a little coloured icon, like the rows in iOS settings. */
function Switch({ label, icon, isOn, onChange }) {
  return (
    <button type="button" role="switch" aria-checked={isOn} className="form-row switch-row" onClick={() => onChange(!isOn)}>
      <span className="row-bubble" aria-hidden="true">
        <Icon name={icon} />
      </span>
      <span className="row-label">{label}</span>
      <span className={`switch ${isOn ? 'is-on' : ''}`} aria-hidden="true" />
    </button>
  );
}

/**
 * Everything about one reminder: title, notes, date and time, repeat, flag, priority, list, tags
 * and subtasks. It works as the "new reminder" form too (reminder is null then, and defaults
 * says where the reminder starts out, for example due today when opened from Today).
 */
export default function ReminderSheet({
  reminder,
  defaults,
  lists,
  headings = [],
  noun = 'Reminder',
  allTags = [],
  subtasks,
  onSave,
  onDelete,
  onAddSubtask,
  onToggleSubtask,
  onRemoveSubtask,
  onClose,
}) {
  const start = reminder ?? defaults;
  const [title, setTitle] = useState(reminder?.title ?? '');
  const [notes, setNotes] = useState(start.notes ?? '');
  const [url, setUrl] = useState(start.url ?? '');
  const [hasDate, setHasDate] = useState(Boolean(start.dueDate));
  const [dueDate, setDueDate] = useState(start.dueDate ?? todayKey());
  const [hasTime, setHasTime] = useState(Boolean(start.dueTime));
  const [dueTime, setDueTime] = useState(start.dueTime ?? DEFAULT_TIME);
  const [repeat, setRepeat] = useState(start.repeat ?? 'none');
  const [flagged, setFlagged] = useState(Boolean(start.flagged));
  const [hasPin, setHasPin] = useState(Boolean(start.pinOn));
  const [pinOn, setPinOn] = useState(start.pinOn ?? addDays(todayKey(), 1)); // pinned reminders start out for tomorrow
  const [priority, setPriority] = useState(start.priority ?? 0);
  const [listId, setListId] = useState(start.listId);
  const [headingId, setHeadingId] = useState(start.headingId ?? null);
  // Only the headings of the chosen list can be picked
  const listHeadings = headings.filter((heading) => heading.listId === listId).sort((first, second) => first.createdAt - second.createdAt);
  const [tagText, setTagText] = useState((start.tags ?? []).map((tag) => `#${tag}`).join(' '));
  const [subtaskTitle, setSubtaskTitle] = useState('');

  const canSave = title.trim().length > 0;
  const link = url.trim() ? safeLink(url) : null;

  const chooseDay = (key) => {
    setHasDate(key !== null);
    if (key) setDueDate(key);
    if (key === null) {
      setHasTime(false);
      setRepeat('none');
    }
  };

  const submit = (event) => {
    event.preventDefault();
    if (!canSave) return;
    onSave({
      title: title.trim(),
      notes: notes.trim(),
      url: url.trim(),
      dueDate: hasDate ? dueDate : null,
      dueTime: hasDate && hasTime ? dueTime : null,
      repeat: hasDate ? repeat : 'none',
      flagged,
      pinOn: hasPin ? pinOn : null,
      priority,
      listId,
      headingId: listHeadings.some((heading) => heading.id === headingId) ? headingId : null,
      tags: parseTagText(tagText),
    });
    onClose();
  };

  const addSubtask = () => {
    if (!subtaskTitle.trim()) return;
    onAddSubtask(subtaskTitle.trim());
    setSubtaskTitle('');
  };

  const today = todayKey();
  const quickDays = [
    { label: 'Today', key: today },
    { label: 'Tomorrow', key: addDays(today, 1) },
    { label: 'Next week', key: addDays(today, 7) },
  ];

  return (
    <Sheet title={reminder ? 'Details' : `New ${noun.toLowerCase()}`} onClose={onClose} focusFirstField={false}>
      <form onSubmit={submit} className="reminder-form">
        {/* What it is */}
        <div className="form-card">
          <input
            className="title-input"
            value={title}
            maxLength={MAX_TITLE_LENGTH}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Title"
            aria-label="Title"
            enterKeyHint="done"
            {...vkField}
          />
          <textarea
            className="notes-input"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Notes"
            aria-label="Notes"
            rows={2}
            {...vkField}
          />
        </div>

        {/* When it is due */}
        <div className="form-card">
          <Switch label="Date" icon="calendar" isOn={hasDate} onChange={(isOn) => chooseDay(isOn ? dueDate : null)} />
          {hasDate && (
            <div className="form-extra">
              <div className="day-chips">
                {quickDays.map((day) => (
                  <button key={day.label} type="button" className={`day-chip ${dueDate === day.key ? 'is-on' : ''}`} onClick={() => chooseDay(day.key)}>
                    {day.label}
                  </button>
                ))}
              </div>
              <input className="text-field" type="date" value={dueDate} onChange={(event) => event.target.value && setDueDate(event.target.value)} aria-label="Date" />
            </div>
          )}
          {hasDate && <Switch label="Time" icon="bell" isOn={hasTime} onChange={setHasTime} />}
          {hasDate && hasTime && (
            <div className="form-extra">
              <input className="text-field" type="time" value={dueTime} onChange={(event) => event.target.value && setDueTime(event.target.value)} aria-label="Time" />
            </div>
          )}
          {hasDate && (
            <label className="form-row">
              <span className="row-bubble" aria-hidden="true">
                <Icon name="repeat" />
              </span>
              <span className="row-label">Repeat</span>
              <select className="row-select" value={repeat} onChange={(event) => setRepeat(event.target.value)} aria-label="Repeat">
                {REPEATS.map((entry) => (
                  <option key={entry.value} value={entry.value}>
                    {entry.label}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        {/* Where it lives: big tappable list chips instead of a drop down */}
        <div className="form-card">
          <p className="form-heading">List</p>
          <div className="list-chips" role="radiogroup" aria-label="List">
            {lists.map((list) => (
              <button
                key={list.id}
                type="button"
                role="radio"
                aria-checked={listId === list.id}
                className={`list-chip ${listId === list.id ? 'is-on' : ''}`}
                onClick={() => {
                  setListId(list.id);
                  setHeadingId(null); // a heading belongs to one list
                }}
              >
                <ListSprite color={list.color} icon={list.icon} />
                <span>{list.name}</span>
              </button>
            ))}
          </div>
          {listHeadings.length > 0 && (
            <>
              <p className="form-heading">Heading</p>
              <div className="list-chips" role="radiogroup" aria-label="Heading">
                {[{ id: null, title: 'None' }, ...listHeadings].map((heading) => (
                  <button
                    key={heading.id ?? 'none'}
                    type="button"
                    role="radio"
                    aria-checked={headingId === heading.id}
                    className={`list-chip ${headingId === heading.id ? 'is-on' : ''}`}
                    onClick={() => setHeadingId(heading.id)}
                  >
                    <span>{heading.title}</span>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Extras */}
        <div className="form-card">
          <Switch label="Flagged" icon="flag" isOn={flagged} onChange={setFlagged} />
          {/* Hidden until the chosen day, then pinned to the top of its list and Today */}
          <Switch label="Pin on a day" icon="pin" isOn={hasPin} onChange={setHasPin} />
          {hasPin && (
            <div className="form-extra">
              <div className="day-chips">
                {quickDays
                  .filter((day) => day.label !== 'Today')
                  .map((day) => (
                    <button key={day.label} type="button" className={`day-chip ${pinOn === day.key ? 'is-on' : ''}`} onClick={() => setPinOn(day.key)}>
                      {day.label}
                    </button>
                  ))}
              </div>
              <input className="text-field" type="date" min={today} value={pinOn} onChange={(event) => event.target.value && setPinOn(event.target.value)} aria-label="Pin on" />
              <p className="form-hint">Hidden until this day, then it sits at the top until it is done.</p>
            </div>
          )}
          <div className="form-row stacked">
            <span className="row-label">Priority</span>
            <div className="segmented" role="radiogroup" aria-label="Priority">
              {PRIORITIES.map((entry) => (
                <button
                  key={entry.value}
                  type="button"
                  role="radio"
                  aria-checked={priority === entry.value}
                  className={`segment ${priority === entry.value ? 'is-on' : ''}`}
                  onClick={() => setPriority(entry.value)}
                >
                  {entry.label}
                </button>
              ))}
            </div>
          </div>
          <label className="form-row">
            <span className="row-bubble" aria-hidden="true">
              <Icon name="tag" />
            </span>
            <input
              className="row-input"
              value={tagText}
              onChange={(event) => setTagText(event.target.value)}
              placeholder="Tags, like #errands #home"
              aria-label="Tags"
              autoCapitalize="none"
              autoCorrect="off"
              {...vkField}
              data-vk="lower"
            />
          </label>
          {/* Tags already used anywhere: tap to add or remove them here */}
          {allTags.length > 0 && (
            <div className="tag-picker" role="group" aria-label="Your tags">
              {allTags.map((tag) => {
                const isOn = parseTagText(tagText).includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    className={`tag-chip ${isOn ? 'is-active' : ''}`}
                    aria-pressed={isOn}
                    onClick={() => {
                      const current = parseTagText(tagText);
                      const next = isOn ? current.filter((entry) => entry !== tag) : [...current, tag];
                      setTagText(next.map((entry) => `#${entry}`).join(' '));
                    }}
                  >
                    #{tag}
                  </button>
                );
              })}
            </div>
          )}
          <label className="form-row">
            <span className="row-bubble" aria-hidden="true">
              <Icon name="link" />
            </span>
            <input
              className="row-input"
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              placeholder="URL"
              aria-label="URL"
              autoCapitalize="none"
              autoCorrect="off"
              {...vkField}
              data-vk="lower"
              data-vk-layer="numbers"
            />
          </label>
          {link && (
            <a className="link-open" href={link} target="_blank" rel="noopener noreferrer">
              <Icon name="link" /> Open link
            </a>
          )}
        </div>

        {reminder && (
          <div className="form-card">
            <p className="form-heading">Subtasks</p>
            {subtasks.map((subtask) => (
              <div key={subtask.id} className={`subtask-line ${subtask.completedAt ? 'is-done' : ''}`}>
                <button
                  type="button"
                  className="subtask-tick"
                  onClick={() => onToggleSubtask(subtask)}
                  aria-label={`${subtask.completedAt ? 'Mark not done' : 'Mark done'}: ${subtask.title}`}
                  aria-pressed={Boolean(subtask.completedAt)}
                >
                  {subtask.completedAt && <Icon name="check" />}
                </button>
                <span className="subtask-title">{subtask.title}</span>
                <button type="button" className="round-button small" onClick={() => onRemoveSubtask(subtask)} aria-label={`Remove ${subtask.title}`}>
                  <Icon name="close" />
                </button>
              </div>
            ))}
            <div className="subtask-add">
              <input
                className="row-input"
                {...vkField}
                value={subtaskTitle}
                maxLength={MAX_TITLE_LENGTH}
                onChange={(event) => setSubtaskTitle(event.target.value)}
                onKeyDown={(event) => {
                  // Enter adds the subtask without saving the whole reminder
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    addSubtask();
                  }
                }}
                placeholder="Add subtask"
                aria-label="Add subtask"
                enterKeyHint="done"
              />
              <button type="button" className="pill-button" onClick={addSubtask} disabled={!subtaskTitle.trim()}>
                Add
              </button>
            </div>
          </div>
        )}

        {/* Always in reach at the bottom, even when the form is long */}
        <div className="sheet-footer">
          {reminder && (
            <button
              type="button"
              className="pill-button is-danger"
              onClick={() => {
                onDelete();
                onClose();
              }}
            >
              Delete
            </button>
          )}
          <button type="submit" className="pill-button is-primary is-wide" disabled={!canSave}>
            {reminder ? 'Done' : 'Add reminder'}
          </button>
        </div>
      </form>
    </Sheet>
  );
}
