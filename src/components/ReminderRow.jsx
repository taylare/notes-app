import { useEffect, useRef, useState } from 'react';
import Icon from './Icon.jsx';
import JellySprite from './JellySprite.jsx';
import PixelItem from './PixelItem.jsx';
import { DANCER_COLORWAYS } from './critterCasts.js';
import useSwipeReveal from '../hooks/useSwipeReveal.js';
import { formatDue, isOverdue, todayKey } from '../utils/dates.js';
import { isPinnedLater } from '../utils/reminders.js';
import { accentOf } from '../utils/lists.js';

const CHECK_SHOW_MS = 1150; // long enough for the little sprite to draw the line and hop away
const UNCHECK_SHOW_MS = 500;
const LONG_PRESS_MS = 520;
const SWIPE_OPEN_PX = 92; // how far the row slides to show its Delete button

/** Only the first line of the notes shows under the title. */
const firstLine = (text) => text.split('\n').find((line) => line.trim()) ?? '';

/**
 * One reminder: a pastel circle to tick, the title, a line of notes, and small chips for the
 * date, repeat, flag, tags and subtasks. Tapping the words opens the details.
 */
export default function ReminderRow({
  reminder,
  depth = 0,
  accent,
  listName,
  subtaskProgress,
  isActive,
  onToggle,
  onOpen,
  onMenu,
  onDelete,
}) {
  const swipe = useSwipeReveal({ isEnabled: Boolean(onDelete), openPx: SWIPE_OPEN_PX });
  const [show, setShow] = useState(null); // 'checked' or 'unchecked' while an animation plays
  const longPressRef = useRef(0);
  const showTimerRef = useRef(0);

  useEffect(() => () => {
    clearTimeout(longPressRef.current);
    clearTimeout(showTimerRef.current);
  }, []);

  const isDone = Boolean(reminder.completedAt) || show === 'checked';
  // Each reminder gets its own colour of sprite, picked from its id so it is the same every time
  const strikeColorway = DANCER_COLORWAYS[[...reminder.id].reduce((sum, character) => sum + character.charCodeAt(0), 0) % DANCER_COLORWAYS.length];
  const overdue = isOverdue(reminder);

  const handleToggle = (event) => {
    const result = onToggle(reminder, event.currentTarget.parentElement);
    if (!result) return;
    // A repeating reminder never becomes "done", but it still gets its moment
    const nextShow = result.isUndone ? 'unchecked' : 'checked';
    setShow(nextShow);
    clearTimeout(showTimerRef.current);
    showTimerRef.current = setTimeout(() => setShow(null), nextShow === 'checked' ? CHECK_SHOW_MS : UNCHECK_SHOW_MS);
  };

  // Right click or a long press opens the menu, like holding a reminder in Apple Reminders
  const openMenuAt = (x, y) => onMenu(reminder, x, y);
  const startLongPress = (event) => {
    const { clientX, clientY } = event;
    clearTimeout(longPressRef.current);
    longPressRef.current = setTimeout(() => openMenuAt(clientX, clientY), LONG_PRESS_MS);
  };
  const cancelLongPress = () => clearTimeout(longPressRef.current);

  const notes = firstLine(reminder.notes);
  const isWaiting = isPinnedLater(reminder, todayKey()); // pinned for a day that has not come yet
  const classes = [
    'reminder-row',
    depth > 0 ? 'is-subtask' : '',
    isDone ? 'is-done' : '',
    show === 'checked' ? 'just-checked' : '',
    show === 'unchecked' ? 'just-unchecked' : '',
    isActive ? 'is-active' : '',
    isWaiting ? 'is-waiting' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const row = (
    <div
      className={classes}
      data-reminder-id={reminder.id}
      onContextMenu={(event) => {
        event.preventDefault();
        openMenuAt(event.clientX, event.clientY);
      }}
      style={{ '--box-color': accent ?? accentOf('spritePink'), transform: `translateX(${swipe.offset}px)` }}
      onPointerDown={(event) => {
        swipe.bind.onPointerDown(event);
        startLongPress(event);
      }}
      onPointerUp={(event) => {
        swipe.bind.onPointerUp(event);
        cancelLongPress();
      }}
      onPointerLeave={cancelLongPress}
      onPointerCancel={(event) => {
        swipe.bind.onPointerCancel(event);
        cancelLongPress();
      }}
      onPointerMove={(event) => {
        swipe.bind.onPointerMove(event);
        cancelLongPress();
      }}
      onTouchStart={swipe.bind.onTouchStart}
      onTouchMove={(event) => {
        swipe.bind.onTouchMove(event);
        cancelLongPress();
      }}
      onTouchEnd={swipe.bind.onTouchEnd}
      onTouchCancel={swipe.bind.onTouchCancel}
    >
      <label className="reminder-check">
        <input
          type="checkbox"
          checked={isDone}
          onChange={handleToggle}
          aria-label={`${isDone ? 'Mark not done' : 'Mark done'}: ${reminder.title}`}
        />
      </label>

      <button type="button" className="reminder-body" onClick={() => {
          // A swipe that ends on the row is not a tap, and a tap on an open row just closes it
          if (swipe.wasSwipe()) return;
          if (swipe.offset !== 0) swipe.close();
          else onOpen(reminder);
        }}>
        <span className="reminder-title">
          {reminder.priority > 0 && <span className="reminder-priority">{'!'.repeat(reminder.priority)} </span>}
          {reminder.title}
          {/* A tiny sprite rides the line as it is drawn across the words, pencil in hand */}
          {show === 'checked' && (
            <span className="strike-sprite" aria-hidden="true">
              <span className="strike-sprite-body">
                <JellySprite colorway={strikeColorway} eyes="happy" accessories={[]} label="" />
                <span className="strike-pencil">
                  <PixelItem item="✏️" />
                </span>
              </span>
            </span>
          )}
        </span>
        {notes && <span className="reminder-notes">{notes}</span>}

        <span className="reminder-chips">
          {reminder.dueDate && (
            <span className={`reminder-chip ${overdue ? 'is-overdue' : ''}`}>
              {formatDue(reminder.dueDate, reminder.dueTime)}
              {reminder.repeat !== 'none' && <Icon name="repeat" />}
            </span>
          )}
          {reminder.pinOn && !reminder.completedAt && (
            <span className="reminder-chip is-pin">
              <Icon name="pin" />
              {isWaiting ? `Shows ${formatDue(reminder.pinOn, null)}` : 'Pinned'}
            </span>
          )}
          {reminder.flagged && (
            <span className="reminder-chip is-flag" aria-label="Flagged">
              <Icon name="flag" />
            </span>
          )}
          {subtaskProgress && (
            <span className="reminder-chip is-progress">
              <Icon name="subtask" />
              {subtaskProgress.done}/{subtaskProgress.total}
            </span>
          )}
          {reminder.tags.map((tag) => (
            <span key={tag} className="reminder-chip is-tag">
              #{tag}
            </span>
          ))}
          {listName && <span className="reminder-chip is-list">{listName}</span>}
        </span>
      </button>
    </div>
  );

  if (!onDelete) return row;

  return (
    <div className={`reminder-swipe ${swipe.isDragging ? 'is-dragging' : ''}`}>
      <button
        type="button"
        className="reminder-swipe-delete"
        style={{ opacity: Math.min(1, -swipe.offset / 40) }}
        tabIndex={swipe.offset === 0 ? -1 : 0}
        aria-label={`Delete ${reminder.title}`}
        onClick={() => onDelete(reminder)}
      >
        <Icon name="trash" />
        <span>Delete</span>
      </button>
      {row}
    </div>
  );
}
