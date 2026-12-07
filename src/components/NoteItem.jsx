import { useRef } from 'react';
import Icon from './Icon.jsx';
import { shortStamp } from '../utils/dates.js';

const LONG_PRESS_MS = 520;
const LONG_PRESS_MOVE_LIMIT_PX = 10;
const TILE_LINES = 5;

/**
 * Right click on a computer, press and hold on a phone. Phones do not send a right click
 * for a long press on a plain element, so the hold is timed by hand.
 */
function useLongPress(onTrigger) {
  const timerRef = useRef(0);
  const startRef = useRef({ x: 0, y: 0 });
  const firedRef = useRef(false);

  const cancel = () => clearTimeout(timerRef.current);

  return {
    didFire: () => {
      const fired = firedRef.current;
      firedRef.current = false;
      return fired;
    },
    handlers: {
      onContextMenu: (event) => {
        event.preventDefault();
        onTrigger(event.clientX, event.clientY);
      },
      onTouchStart: (event) => {
        const touch = event.touches[0];
        startRef.current = { x: touch.clientX, y: touch.clientY };
        firedRef.current = false;
        timerRef.current = setTimeout(() => {
          firedRef.current = true;
          onTrigger(startRef.current.x, startRef.current.y);
        }, LONG_PRESS_MS);
      },
      onTouchMove: (event) => {
        const touch = event.touches[0];
        const moved = Math.hypot(touch.clientX - startRef.current.x, touch.clientY - startRef.current.y);
        if (moved > LONG_PRESS_MOVE_LIMIT_PX) cancel();
      },
      onTouchEnd: cancel,
      onTouchCancel: cancel,
    },
  };
}

/** Wraps the words that match the search in a soft highlight. */
export function Highlighted({ text, query }) {
  const words = query.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return text;

  const escaped = words.map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const pattern = new RegExp(`(${escaped.join('|')})`, 'gi');
  return text.split(pattern).map((part, index) =>
    index % 2 === 1 ? (
      <mark key={index} className="search-mark">
        {part}
      </mark>
    ) : (
      part
    ),
  );
}

function ProgressChip({ done, total }) {
  if (!total) return null;
  return (
    <span className={`progress-chip ${done === total ? 'is-complete' : ''}`} style={{ '--progress': `${(done / total) * 100}%` }}>
      <Icon name="check" />
      {done}/{total}
    </span>
  );
}

/**
 * One note in the list, or as a tile in gallery view.
 * It is a div with button behaviour rather than a button, because it holds other content.
 */
export default function NoteItem({
  note,
  variant,
  query,
  isActive,
  isSelecting,
  isChecked,
  folderName,
  onOpen,
  onToggleSelect,
  onMenu,
}) {
  const { meta } = note;
  const longPress = useLongPress((x, y) => onMenu(note, x, y));

  const activate = () => {
    // A long press already opened the menu, so the tap that ends it must not also open the note
    if (longPress.didFire()) return;
    if (isSelecting) onToggleSelect(note.id);
    else onOpen(note);
  };

  return (
    <div
      className={`note-item note-${variant} ${isActive ? 'is-active' : ''} ${isChecked ? 'is-checked' : ''}`}
      role="button"
      tabIndex={0}
      onClick={activate}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          activate();
        }
      }}
      {...longPress.handlers}
    >
      {isSelecting && (
        <span className={`select-dot ${isChecked ? 'is-on' : ''}`} aria-hidden="true">
          <Icon name="check" />
        </span>
      )}

      {variant === 'row' ? (
        <>
          <div className="note-item-text">
            <div className="note-item-title">
              {note.pinned && <Icon name="pin" className="pinned-mark" />}
              <Highlighted text={meta.title} query={query} />
            </div>
            <div className="note-item-meta">
              <span className="note-item-stamp">{shortStamp(note.deletedAt ?? note.updatedAt)}</span>
              <span className="note-item-snippet">
                <Highlighted text={meta.snippet || (meta.taskTotal ? 'Checklist' : 'No additional text')} query={query} />
              </span>
            </div>
            {(folderName || meta.taskTotal > 0) && (
              <div className="note-item-foot">
                {folderName && (
                  <span className="folder-label">
                    <Icon name="folder" />
                    {folderName}
                  </span>
                )}
                <ProgressChip done={meta.taskDone} total={meta.taskTotal} />
              </div>
            )}
          </div>
          {meta.thumb && <img className="note-item-thumb" src={meta.thumb} alt="" loading="lazy" />}
        </>
      ) : (
        <>
          {meta.thumb && <img className="tile-thumb" src={meta.thumb} alt="" loading="lazy" />}
          <div className="tile-title">
            {note.pinned && <Icon name="pin" className="pinned-mark" />}
            <Highlighted text={meta.title} query={query} />
          </div>
          <div className="tile-lines">
            {meta.galleryLines.slice(0, meta.thumb ? 2 : TILE_LINES).map((line, index) => (
              <p key={index}>
                <Highlighted text={line} query={query} />
              </p>
            ))}
          </div>
          <div className="tile-foot">
            <span>{shortStamp(note.deletedAt ?? note.updatedAt)}</span>
            <ProgressChip done={meta.taskDone} total={meta.taskTotal} />
          </div>
        </>
      )}
    </div>
  );
}
