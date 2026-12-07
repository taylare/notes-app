import { useMemo, useState } from 'react';
import Icon from './Icon.jsx';
import ContextMenu from './ContextMenu.jsx';
import CritterStage from './CritterStage.jsx';
import NoteItem from './NoteItem.jsx';
import SearchField from './SearchField.jsx';
import { groupNotes, sortNotes } from '../utils/dates.js';

/**
 * The notes in the chosen folder, grouped under Pinned, Today, Yesterday and so on.
 * Each group is a frosted card, and the critters stand on the first one.
 */
export default function NoteListPane({
  title,
  notes,
  isTrash,
  showFolderNames,
  folderNameOf,
  query,
  onQuery,
  prefs,
  onPref,
  activeId,
  canGoBack,
  backLabel,
  onBack,
  onOpen,
  onCompose,
  onMenu,
  onBulk,
  onEmptyTrash,
  cast,
  cheerSignal,
}) {
  const [isSelecting, setIsSelecting] = useState(false);
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [optionsPoint, setOptionsPoint] = useState(null);

  const groups = useMemo(() => groupNotes(sortNotes(notes, prefs.sort), prefs.sort), [notes, prefs.sort]);

  const toggleSelected = (id) =>
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const stopSelecting = () => {
    setIsSelecting(false);
    setSelectedIds(new Set());
  };

  const openOptions = (event) => {
    const box = event.currentTarget.getBoundingClientRect();
    setOptionsPoint({ x: box.right - 230, y: box.bottom + 6 });
  };

  const sortLabels = { edited: 'Date edited', created: 'Date created', title: 'Title' };
  const optionItems = [
    { label: 'Select notes', icon: 'select', onSelect: () => setIsSelecting(true), isHidden: notes.length === 0 },
    { label: prefs.view === 'list' ? 'View as gallery' : 'View as list', icon: prefs.view === 'list' ? 'grid' : 'list', onSelect: () => onPref('view', prefs.view === 'list' ? 'gallery' : 'list') },
    { divider: true },
    ...Object.entries(sortLabels).map(([key, label]) => ({
      label: `Sort by ${label.toLowerCase()}`,
      icon: prefs.sort === key ? 'check' : undefined,
      onSelect: () => onPref('sort', key),
    })),
    { divider: true, isHidden: !isTrash || notes.length === 0 },
    { label: 'Delete all', icon: 'trash', isDanger: true, isHidden: !isTrash || notes.length === 0, onSelect: onEmptyTrash },
  ];

  const selectedList = [...selectedIds];
  const hasSelection = selectedList.length > 0;
  const noteWord = notes.length === 1 ? 'Note' : 'Notes';

  return (
    <section className="pane pane-list">
      <div className="pane-scroll">
        <div className="pane-column">
          <header className="pane-header">
            {canGoBack ? (
              <button type="button" className="back-button" onClick={onBack}>
                <Icon name="back" />
                <span>{backLabel}</span>
              </button>
            ) : (
              <span />
            )}
            <div className="header-actions">
              {isSelecting ? (
                <button type="button" className="text-button" onClick={stopSelecting}>
                  Done
                </button>
              ) : (
                <button type="button" className="round-button" onClick={openOptions} aria-label="List options" aria-haspopup="menu">
                  <Icon name="more" />
                </button>
              )}
            </div>
          </header>

          <h1 className="app-title">{title}</h1>
          <SearchField value={query} onChange={onQuery} placeholder="Search notes" />

          {groups.length === 0 ? (
            <div className="card empty-card" data-platform>
              {query ? (
                <>
                  <p className="empty-title">Nothing found</p>
                  <p className="empty-hint">Try another word, or check the spelling.</p>
                </>
              ) : isTrash ? (
                <>
                  <p className="empty-title">Nothing deleted</p>
                  <p className="empty-hint">Deleted notes wait here for 30 days before they are gone for good.</p>
                </>
              ) : (
                <>
                  <p className="empty-title">No notes yet</p>
                  <p className="empty-hint">Tap the pencil to write your first one.</p>
                </>
              )}
            </div>
          ) : (
            groups.map((group, index) => (
              <div key={group.label || 'all'} className="note-group">
                <div className={`card note-card ${prefs.view === 'gallery' ? 'is-gallery' : ''}`} {...(index === 0 ? { 'data-platform': true } : {})}>
                  {group.label && <h2 className="card-title">{group.label}</h2>}
                  {group.notes.map((note) => (
                    <NoteItem
                      key={note.id}
                      note={note}
                      variant={prefs.view === 'gallery' ? 'tile' : 'row'}
                      query={query}
                      isActive={note.id === activeId && !isSelecting}
                      isSelecting={isSelecting}
                      isChecked={selectedIds.has(note.id)}
                      folderName={showFolderNames ? folderNameOf(note) : null}
                      onOpen={onOpen}
                      onToggleSelect={toggleSelected}
                      onMenu={onMenu}
                    />
                  ))}
                </div>
              </div>
            ))
          )}

          {isTrash && notes.length > 0 && <p className="list-footnote">Notes are deleted for good after 30 days.</p>}
          <CritterStage cast={cast} cheerSignal={cheerSignal} />
        </div>
      </div>

      <footer className="pane-bar">
        {isSelecting ? (
          <div className="bar-pill select-bar">
            {isTrash ? (
              <>
                <button type="button" className="text-button" disabled={!hasSelection} onClick={() => { onBulk('recover', selectedList); stopSelecting(); }}>
                  Recover
                </button>
                <button type="button" className="text-button is-danger" disabled={!hasSelection} onClick={() => { onBulk('forever', selectedList); stopSelecting(); }}>
                  Delete
                </button>
              </>
            ) : (
              <>
                <button type="button" className="text-button" disabled={!hasSelection} onClick={() => { onBulk('move', selectedList); stopSelecting(); }}>
                  Move
                </button>
                <button type="button" className="text-button is-danger" disabled={!hasSelection} onClick={() => { onBulk('delete', selectedList); stopSelecting(); }}>
                  Delete
                </button>
              </>
            )}
          </div>
        ) : (
          <>
            <span className="bar-pill count-pill">
              {notes.length} {noteWord}
            </span>
            {!isTrash && (
              <button type="button" className="compose-button" onClick={onCompose} aria-label="New note">
                <Icon name="compose" />
              </button>
            )}
          </>
        )}
      </footer>

      {optionsPoint && <ContextMenu x={optionsPoint.x} y={optionsPoint.y} items={optionItems} onClose={() => setOptionsPoint(null)} />}
    </section>
  );
}
