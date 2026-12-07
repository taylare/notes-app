import { useState } from 'react';
import Icon from './Icon.jsx';
import CritterStage from './CritterStage.jsx';
import NoteItem from './NoteItem.jsx';
import PixelSprite from './PixelSprite.jsx';
import SearchField from './SearchField.jsx';
import { ALL_NOTES, DEFAULT_FOLDER, RECENTLY_DELETED, SYSTEM_FOLDERS, isTagScope, tagOf } from '../utils/folders.js';

/** A folder's little sprite, in the folder's own colour. */
export function FolderSprite({ color }) {
  return (
    <span className="folder-sprite" aria-hidden="true">
      <PixelSprite creature="sprite" colorway={color} eyes="normal" />
    </span>
  );
}

function FolderRow({ folder, count, isActive, isEditing, onSelect, onEdit, onDelete }) {
  const canChange = isEditing && !folder.isSystem;

  return (
    <li className={`folder-row ${isActive ? 'is-active' : ''}`}>
      <button type="button" className="folder-main" onClick={() => onSelect(folder.id)} aria-current={isActive ? 'true' : undefined}>
        <FolderSprite color={folder.color} />
        <span className="folder-name">{folder.name}</span>
        {!canChange && <span className="folder-count">{count}</span>}
        {!isEditing && <Icon name="chevron" className="folder-chevron" />}
      </button>

      {canChange && (
        <span className="folder-tools">
          <button type="button" className="round-button small" onClick={() => onEdit(folder)} aria-label={`Rename ${folder.name}`}>
            <Icon name="edit" />
          </button>
          <button type="button" className="round-button small is-danger" onClick={() => onDelete(folder)} aria-label={`Delete ${folder.name}`}>
            <Icon name="trash" />
          </button>
        </span>
      )}
    </li>
  );
}

/**
 * The list of folders and tags, with a search that looks through every note.
 * The critters stand on top of the folder card.
 */
export default function FolderPane({
  folders,
  counts,
  scope,
  tags,
  query,
  onQuery,
  results,
  activeNoteId,
  onSelectScope,
  onNewFolder,
  onEditFolder,
  onDeleteFolder,
  onOpenSettings,
  onCompose,
  onOpenNote,
  onNoteMenu,
  folderNameOf,
  cast,
  cheerSignal,
}) {
  const [isEditing, setIsEditing] = useState(false);

  const rows = [
    SYSTEM_FOLDERS[ALL_NOTES],
    SYSTEM_FOLDERS[DEFAULT_FOLDER],
    ...folders,
    SYSTEM_FOLDERS[RECENTLY_DELETED],
  ];
  const isSearching = query.trim().length > 0;

  return (
    <section className="pane pane-folders">
      <div className="pane-scroll">
        <div className="pane-column">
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

          <h1 className="app-title">Folders</h1>
          <SearchField value={query} onChange={onQuery} placeholder="Search all notes" />

          {isSearching ? (
            <div className="note-group">
              <div className="card note-card" data-platform>
                <h2 className="card-title">
                  {results.length} {results.length === 1 ? 'result' : 'results'}
                </h2>
                {results.length === 0 && <p className="empty-hint inline">Nothing found. Try another word.</p>}
                {results.map((note) => (
                  <NoteItem
                    key={note.id}
                    note={note}
                    variant="row"
                    query={query}
                    isActive={note.id === activeNoteId}
                    folderName={folderNameOf(note)}
                    onOpen={onOpenNote}
                    onMenu={onNoteMenu}
                  />
                ))}
              </div>
            </div>
          ) : (
            <>
              <ul className="card folder-card" data-platform>
                {rows.map((folder) => (
                  <FolderRow
                    key={folder.id}
                    folder={folder}
                    count={counts[folder.id] ?? 0}
                    isActive={scope === folder.id}
                    isEditing={isEditing}
                    onSelect={onSelectScope}
                    onEdit={onEditFolder}
                    onDelete={onDeleteFolder}
                  />
                ))}
              </ul>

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

          <CritterStage cast={cast} cheerSignal={cheerSignal} />
        </div>
      </div>

      <footer className="pane-bar">
        <button type="button" className="bar-pill bar-action" onClick={onNewFolder}>
          <Icon name="folderPlus" />
          New folder
        </button>
        <button type="button" className="compose-button" onClick={onCompose} aria-label="New note">
          <Icon name="compose" />
        </button>
      </footer>
    </section>
  );
}
