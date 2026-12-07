import { useState } from 'react';
import useSwipeReveal from '../hooks/useSwipeReveal.js';
import Icon from './Icon.jsx';
import CritterStage from './CritterStage.jsx';
import ListSprite from './ListSprite.jsx';
import ReminderRow from './ReminderRow.jsx';
import SearchField from './SearchField.jsx';
import { useCheckBursts } from './CheckFx.jsx';
import { SMART_IDS, SMART_LISTS, accentOf, isTagScope, tagOf } from '../utils/lists.js';

/** One of the five smart list tiles: its sprite, its name and how many reminders are in it. */
function SmartTile({ list, count, isActive, onSelect }) {
  return (
    <button type="button" className={`smart-tile ${isActive ? 'is-active' : ''}`} onClick={() => onSelect(list.id)} aria-current={isActive ? 'true' : undefined}>
      <span className="smart-tile-top">
        <ListSprite color={list.color} />
        <span className="smart-tile-count">{count}</span>
      </span>
      <span className="smart-tile-name">{list.name}</span>
    </button>
  );
}

const SWIPE_OPEN_PX = 92; // how far a row slides to show its Delete button

/**
 * One list. Swipe it to the left to reveal a Delete button, like in Apple's Reminders. The built in
 * list cannot be deleted, so it does not swipe. In Edit mode the buttons show on the row instead.
 */
function ListRow({ list, count, isActive, isEditing, onSelect, onEdit, onDelete }) {
  const canChange = isEditing && !list.isSystem;
  const canSwipe = !isEditing && !list.isSystem;
  const swipe = useSwipeReveal({ isEnabled: canSwipe, openPx: SWIPE_OPEN_PX });
  const { offset } = swipe;

  const handleOpen = () => {
    // A swipe that ends on the row is not a tap, and a tap on an open row just closes it
    if (swipe.wasSwipe()) return;
    if (offset !== 0) {
      swipe.close();
      return;
    }
    onSelect(list.id);
  };

  return (
    <li className={`list-row ${isActive ? 'is-active' : ''}`}>
      {canSwipe && (
        <button
          type="button"
          className="list-swipe-delete"
          style={{ opacity: Math.min(1, -offset / 40) }}
          tabIndex={offset === 0 ? -1 : 0}
          aria-label={`Delete ${list.name}`}
          onClick={() => {
            onDelete(list);
            swipe.close();
          }}
        >
          <Icon name="trash" />
          <span>Delete</span>
        </button>
      )}

      <div
        className={`list-row-front ${swipe.isDragging ? 'is-dragging' : ''}`}
        style={{ transform: `translateX(${offset}px)` }}
        {...swipe.bind}
      >
        <button type="button" className="list-main" onClick={handleOpen} aria-current={isActive ? 'true' : undefined}>
          <ListSprite color={list.color} icon={list.icon} />
          <span className="list-name">{list.name}</span>
          {!canChange && <span className="list-row-count">{count}</span>}
          {!isEditing && <Icon name="chevron" className="list-chevron" />}
        </button>

        {canChange && (
          <span className="list-tools">
            <button type="button" className="round-button small" onClick={() => onEdit(list)} aria-label={`Edit ${list.name}`}>
              <Icon name="edit" />
            </button>
            <button type="button" className="round-button small is-danger" onClick={() => onDelete(list)} aria-label={`Delete ${list.name}`}>
              <Icon name="trash" />
            </button>
          </span>
        )}
      </div>
    </li>
  );
}

/**
 * The home screen: the five smart lists as tiles, then My Lists and tags. The search looks
 * through every reminder. The critters stand on the tiles.
 */
export default function HomePane({
  lists,
  counts,
  scope,
  tags,
  query,
  onQuery,
  results,
  onSelectScope,
  onNewList,
  onEditList,
  onDeleteList,
  onOpenSettings,
  onNewReminder,
  onToggle,
  onOpen,
  onRename,
  onMenu,
  onDelete,
  listNameOf,
  listColorOf,
  cast,
  cheerSignal,
}) {
  const [isEditing, setIsEditing] = useState(false);
  const { columnRef, fire, layer } = useCheckBursts();
  const isSearching = query.trim().length > 0;

  const handleToggle = (reminder, checkbox) => {
    const result = onToggle(reminder);
    if (result && !result.isUndone) fire(checkbox);
    return result;
  };

  return (
    <section className="pane pane-home">
      <div className="pane-scroll">
        <div className="pane-column" ref={columnRef}>
          <header className="pane-header">
            <button type="button" className="text-button" onClick={() => setIsEditing((current) => !current)}>
              {isEditing ? 'Done' : 'Edit'}
            </button>
            <div className="header-actions">
              <button type="button" className="round-button" onClick={onOpenSettings} aria-label="Settings">
                <Icon name="gear" />
              </button>
            </div>
          </header>

          <h1 className="app-title">Reminders</h1>
          <SearchField value={query} onChange={onQuery} placeholder="Search all reminders" />

          {isSearching ? (
            <div className="note-group">
              <div className="card reminder-card" data-platform>
                <h2 className="card-title">
                  {results.length} {results.length === 1 ? 'result' : 'results'}
                </h2>
                {results.length === 0 && <p className="empty-hint inline">Nothing found. Try another word.</p>}
                {results.map((reminder) => (
                  <ReminderRow
                    key={reminder.id}
                    reminder={reminder}
                    accent={accentOf(listColorOf(reminder))}
                    listName={listNameOf(reminder)}
                    onToggle={handleToggle}
                    onOpen={onOpen}
                    onRename={onRename}
                    onMenu={onMenu}
                    onDelete={onDelete}
                  />
                ))}
              </div>
            </div>
          ) : (
            <>
              <div className="card smart-card" data-platform>
                <div className="smart-grid">
                  {SMART_IDS.map((id) => (
                    <SmartTile key={id} list={SMART_LISTS[id]} count={counts[id]} isActive={scope === id} onSelect={onSelectScope} />
                  ))}
                </div>
              </div>

              <div className="note-group">
                <ul className="card list-card">
                  <li className="list-card-title">My Lists</li>
                  {lists.map((list) => (
                    <ListRow
                      key={list.id}
                      list={list}
                      count={counts.byList[list.id] ?? 0}
                      isActive={scope === list.id}
                      isEditing={isEditing}
                      onSelect={onSelectScope}
                      onEdit={onEditList}
                      onDelete={onDeleteList}
                    />
                  ))}
                </ul>
              </div>

              {tags.length > 0 && (
                <div className="note-group">
                  <div className="card tag-card" data-platform>
                    <h2 className="card-title">Tags</h2>
                    {tags.map(({ tag, count }) => (
                      <button
                        key={tag}
                        type="button"
                        className={`tag-chip ${isTagScope(scope) && tagOf(scope) === tag ? 'is-active' : ''}`}
                        onClick={() => onSelectScope(`tag:${tag}`)}
                      >
                        #{tag}
                        <span>{count}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {layer}
          <CritterStage cast={cast} cheerSignal={cheerSignal} />
        </div>
      </div>

      <footer className="pane-bar">
        <button type="button" className="bar-pill bar-action" onClick={onNewList}>
          <Icon name="listPlus" />
          New list
        </button>
        <button type="button" className="compose-button" onClick={onNewReminder} aria-label="New reminder">
          <Icon name="plus" />
        </button>
      </footer>
    </section>
  );
}
