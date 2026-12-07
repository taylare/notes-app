import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import useNotesStore from './hooks/useNotesStore.js';
import usePrefs from './hooks/usePrefs.js';
import useSky from './hooks/useSky.js';
import { useIsWide, useVisibleHeight } from './hooks/useViewport.js';
import Backdrop from './components/Backdrop.jsx';
import LoadingScreen from './components/LoadingScreen.jsx';
import FolderPane from './components/FolderPane.jsx';
import NoteListPane from './components/NoteListPane.jsx';
import NoteEditor from './components/NoteEditor.jsx';
import EmptyEditor from './components/EmptyEditor.jsx';
import ContextMenu from './components/ContextMenu.jsx';
import Toast from './components/Toast.jsx';
import { ConfirmSheet } from './components/Sheet.jsx';
import { FolderFormSheet, MoveSheet, SettingsSheet } from './components/AppSheets.jsx';
import { CASTS, SOLO_CASTS } from './components/critterCasts.js';
import { groupNotes, sortNotes } from './utils/dates.js';
import { downloadText } from './utils/markdown.js';
import { describeNote } from './utils/noteText.js';
import {
  ALL_NOTES,
  DEFAULT_FOLDER,
  FOLDER_COLORS,
  RECENTLY_DELETED,
  SYSTEM_FOLDERS,
  isTagScope,
  tagOf,
} from './utils/folders.js';

// The dancing loading screen shows every time the app opens
const MIN_LOADING_SCREEN_MS = 1200;
const TOAST_MS = 2600;
const MAX_SEARCH_RESULTS = 200;

// On a phone only one screen shows at a time, in this order
const SCREEN_ORDER = { folders: 0, list: 1, editor: 2 };
const PARENT_SCREEN = { editor: 'list', list: 'folders', folders: 'folders' };

function matchesQuery(note, query) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const haystack = `${note.meta.title}\n${note.meta.text}\n${note.meta.tags.map((tag) => `#${tag}`).join(' ')}`.toLowerCase();
  return words.every((word) => haystack.includes(word));
}

/** The cat takes a nap when there is nothing to look at yet. */
function sleepyCast(cast) {
  return cast.map((member) =>
    member.creature === 'cat' ? { ...member, id: `${member.id}-zzz`, eyes: 'sleepy', idleMotion: 'sleep' } : member,
  );
}

/** A backup file is untrusted, so each note is rebuilt with only the fields the app understands. */
function readBackup(text) {
  const data = JSON.parse(text);
  if (data?.app !== 'cute-notes' || !Array.isArray(data.notes)) throw new Error('Not a notes backup');

  const colorKeys = FOLDER_COLORS.map((color) => color.key);
  const folders = (data.folders ?? [])
    .filter((folder) => typeof folder?.id === 'string' && typeof folder?.name === 'string')
    .map((folder) => ({
      id: folder.id,
      name: folder.name.slice(0, 40),
      color: colorKeys.includes(folder.color) ? folder.color : colorKeys[0],
      createdAt: Number(folder.createdAt) || Date.now(),
    }));
  const folderIds = new Set([DEFAULT_FOLDER, ...folders.map((folder) => folder.id)]);

  const notes = data.notes
    .filter((note) => typeof note?.id === 'string' && note.content?.type === 'doc')
    .map((note) => ({
      id: note.id,
      folderId: folderIds.has(note.folderId) ? note.folderId : DEFAULT_FOLDER,
      content: note.content,
      meta: describeNote(note.content),
      pinned: Boolean(note.pinned),
      createdAt: Number(note.createdAt) || Date.now(),
      updatedAt: Number(note.updatedAt) || Date.now(),
      deletedAt: note.deletedAt ? Number(note.deletedAt) : null,
      previousFolderId: note.previousFolderId ?? null,
    }));

  return { notes, folders };
}

export default function App() {
  const store = useNotesStore();
  const { notes, folders, isLoaded, actions } = store;
  const [prefs, setPref] = usePrefs();
  const scene = useSky(prefs.sky);
  const isWide = useIsWide();
  const isKeyboardOpen = useVisibleHeight();

  const [scope, setScope] = useState(ALL_NOTES);
  const [noteId, setNoteId] = useState(null);
  const [screen, setScreen] = useState('folders');
  const [direction, setDirection] = useState('forward');
  const [folderQuery, setFolderQuery] = useState('');
  const [listQuery, setListQuery] = useState('');
  const [sheet, setSheet] = useState(null);
  const [menu, setMenu] = useState(null);
  const [toast, setToast] = useState(null);
  const [cheerSignal, setCheerSignal] = useState(0);
  const [findFor, setFindFor] = useState(null);
  const [hasWaitedForLoading, setHasWaitedForLoading] = useState(false);

  // Callbacks read the newest notes without needing to be rebuilt every keystroke
  const notesRef = useRef(notes);
  notesRef.current = notes;
  const screenRef = useRef(screen);
  screenRef.current = screen;

  // ------------------------------------------------------------ loading --
  useEffect(() => {
    const timerId = setTimeout(() => setHasWaitedForLoading(true), MIN_LOADING_SCREEN_MS);
    return () => clearTimeout(timerId);
  }, []);

  const showToast = useCallback((text) => {
    setToast({ text, key: Date.now() });
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timerId = setTimeout(() => setToast(null), TOAST_MS);
    return () => clearTimeout(timerId);
  }, [toast]);

  // -------------------------------------------------------- derived data --
  const liveNotes = useMemo(() => notes.filter((note) => !note.deletedAt), [notes]);
  const deletedNotes = useMemo(() => notes.filter((note) => note.deletedAt), [notes]);

  const counts = useMemo(() => {
    const result = { [ALL_NOTES]: liveNotes.length, [RECENTLY_DELETED]: deletedNotes.length, [DEFAULT_FOLDER]: 0 };
    liveNotes.forEach((note) => {
      result[note.folderId] = (result[note.folderId] ?? 0) + 1;
    });
    return result;
  }, [liveNotes, deletedNotes]);

  const tags = useMemo(() => {
    const tally = new Map();
    liveNotes.forEach((note) => note.meta.tags.forEach((tag) => tally.set(tag, (tally.get(tag) ?? 0) + 1)));
    return [...tally.entries()].sort(([first], [second]) => first.localeCompare(second)).map(([tag, count]) => ({ tag, count }));
  }, [liveNotes]);

  // A folder that was deleted, or a tag nothing uses any more, falls back to All Notes
  const effectiveScope = useMemo(() => {
    if (scope === ALL_NOTES || scope === DEFAULT_FOLDER || scope === RECENTLY_DELETED) return scope;
    if (isTagScope(scope)) return tags.some((entry) => entry.tag === tagOf(scope)) ? scope : ALL_NOTES;
    return folders.some((folder) => folder.id === scope) ? scope : ALL_NOTES;
  }, [scope, tags, folders]);

  const scopeTitle = isTagScope(effectiveScope)
    ? `#${tagOf(effectiveScope)}`
    : SYSTEM_FOLDERS[effectiveScope]?.name ?? folders.find((folder) => folder.id === effectiveScope)?.name ?? 'Notes';

  const scopedNotes = useMemo(() => {
    if (effectiveScope === RECENTLY_DELETED) return deletedNotes;
    if (effectiveScope === ALL_NOTES) return liveNotes;
    if (isTagScope(effectiveScope)) return liveNotes.filter((note) => note.meta.tags.includes(tagOf(effectiveScope)));
    return liveNotes.filter((note) => note.folderId === effectiveScope);
  }, [effectiveScope, liveNotes, deletedNotes]);

  const listNotes = useMemo(
    () => (listQuery.trim() ? scopedNotes.filter((note) => matchesQuery(note, listQuery)) : scopedNotes),
    [scopedNotes, listQuery],
  );

  // The same order the list shows, so "the first note" means the one at the top
  const orderedNotes = useMemo(
    () => groupNotes(sortNotes(listNotes, prefs.sort), prefs.sort).flatMap((group) => group.notes),
    [listNotes, prefs.sort],
  );

  const folderResults = useMemo(
    () =>
      sortNotes(
        liveNotes.filter((note) => matchesQuery(note, folderQuery)),
        'edited',
      ).slice(0, MAX_SEARCH_RESULTS),
    [liveNotes, folderQuery],
  );

  const folderNameOf = useCallback(
    (note) => folders.find((folder) => folder.id === note.folderId)?.name ?? SYSTEM_FOLDERS[DEFAULT_FOLDER].name,
    [folders],
  );

  const activeNote = useMemo(() => notes.find((note) => note.id === noteId) ?? null, [notes, noteId]);

  // -------------------------------------------------------- navigation --
  // On a phone the back button and swipe go through the browser history, so they behave as expected
  useEffect(() => {
    window.history.replaceState({ screen: 'folders', depth: 0 }, '');
    const handlePop = (event) => {
      const next = event.state?.screen ?? 'folders';
      setDirection(SCREEN_ORDER[next] >= SCREEN_ORDER[screenRef.current] ? 'forward' : 'back');
      setScreen(next);
    };
    window.addEventListener('popstate', handlePop);
    return () => window.removeEventListener('popstate', handlePop);
  }, []);

  const goTo = useCallback((next) => {
    const depth = (window.history.state?.depth ?? 0) + 1;
    window.history.pushState({ screen: next, depth }, '');
    setDirection('forward');
    setScreen(next);
  }, []);

  const goBack = useCallback(() => {
    if ((window.history.state?.depth ?? 0) > 0) {
      window.history.back();
      return;
    }
    setDirection('back');
    setScreen(PARENT_SCREEN[screenRef.current]);
  }, []);

  // Apple Notes throws away a note you opened and left empty
  const discardIfEmpty = useCallback(
    (id) => {
      const note = notesRef.current.find((entry) => entry.id === id);
      if (note && !note.deletedAt && note.meta.isEmpty) actions.deleteForever([id]);
    },
    [actions],
  );

  // Leaving the editor on a phone closes the note
  useEffect(() => {
    if (isWide || screen === 'editor' || !noteId) return;
    discardIfEmpty(noteId);
    setNoteId(null);
  }, [isWide, screen, noteId, discardIfEmpty]);

  // A note that disappears under the editor (deleted, or removed for good) sends a phone back to the list
  useEffect(() => {
    if (!isWide && screen === 'editor' && isLoaded && !activeNote) goBack();
  }, [isWide, screen, isLoaded, activeNote, goBack]);

  // On a wide screen something is always open, like the Mac app: the top note of the list
  useEffect(() => {
    if (!isWide || !isLoaded || listQuery.trim()) return;
    const isStillListed = orderedNotes.some((note) => note.id === noteId);
    if (!isStillListed) setNoteId(orderedNotes[0]?.id ?? null);
  }, [isWide, isLoaded, orderedNotes, noteId, listQuery]);

  const openNote = useCallback(
    (note, queryToFind = '') => {
      if (noteId && noteId !== note.id) discardIfEmpty(noteId);
      setFindFor(queryToFind.trim() ? { noteId: note.id, query: queryToFind.trim() } : null);
      setNoteId(note.id);
      if (!isWide) {
        if (screenRef.current === 'folders') {
          // Opened from a search on the folders screen: put the note's folder underneath it
          setScope(note.deletedAt ? RECENTLY_DELETED : ALL_NOTES);
          goTo('list');
        }
        goTo('editor');
      }
    },
    [noteId, isWide, discardIfEmpty, goTo],
  );

  const selectScope = useCallback(
    (next) => {
      if (noteId) discardIfEmpty(noteId);
      setScope(next);
      setListQuery('');
      setFolderQuery('');
      setNoteId(null);
      if (!isWide) goTo('list');
    },
    [noteId, isWide, discardIfEmpty, goTo],
  );

  const compose = useCallback(() => {
    if (noteId) discardIfEmpty(noteId);

    // New notes land in the open folder. The "all" views and Recently Deleted use the default folder.
    const isCustomFolder = effectiveScope !== ALL_NOTES && effectiveScope !== RECENTLY_DELETED && !isTagScope(effectiveScope);
    const targetFolder = isCustomFolder ? effectiveScope : DEFAULT_FOLDER;
    const id = actions.createNote(targetFolder, prefs.startStyle);

    if (effectiveScope === RECENTLY_DELETED || isTagScope(effectiveScope)) setScope(ALL_NOTES);
    setListQuery('');
    setFolderQuery('');
    setFindFor(null);
    setNoteId(id);

    if (!isWide) {
      if (screenRef.current === 'folders') {
        setScope(DEFAULT_FOLDER);
        goTo('list');
      }
      goTo('editor');
    }
  }, [noteId, effectiveScope, actions, prefs.startStyle, isWide, discardIfEmpty, goTo]);

  // The home screen shortcut "New note" opens the app straight into a fresh note
  const handledShortcutRef = useRef(false);
  useEffect(() => {
    if (!isLoaded || handledShortcutRef.current) return;
    handledShortcutRef.current = true;
    const params = new URLSearchParams(window.location.search);
    if (params.get('new') === '1') {
      compose();
      window.history.replaceState(window.history.state, '', window.location.pathname);
    }
  }, [isLoaded, compose]);

  // ------------------------------------------------------ note actions --
  const trashNotes = useCallback(
    (ids) => {
      actions.trashNotes(ids);
      showToast(ids.length === 1 ? 'Moved to Recently Deleted' : `${ids.length} notes moved to Recently Deleted`);
    },
    [actions, showToast],
  );

  const askDeleteForever = useCallback(
    (ids) => {
      setSheet({
        type: 'confirm',
        title: ids.length === 1 ? 'Delete this note?' : `Delete ${ids.length} notes?`,
        message: 'This cannot be undone.',
        confirmLabel: 'Delete',
        onConfirm: () => actions.deleteForever(ids),
      });
    },
    [actions],
  );

  const recover = useCallback(
    (ids) => {
      actions.restoreNotes(ids);
      showToast(ids.length === 1 ? 'Note recovered' : `${ids.length} notes recovered`);
    },
    [actions, showToast],
  );

  const handleBulk = useCallback(
    (kind, ids) => {
      if (kind === 'move') setSheet({ type: 'move', ids });
      if (kind === 'delete') trashNotes(ids);
      if (kind === 'recover') recover(ids);
      if (kind === 'forever') askDeleteForever(ids);
    },
    [trashNotes, recover, askDeleteForever],
  );

  const openNoteMenu = useCallback(
    (note, x, y) => {
      const items = note.deletedAt
        ? [
            { label: 'Recover', icon: 'recover', onSelect: () => recover([note.id]) },
            { label: 'Delete permanently', icon: 'trash', isDanger: true, onSelect: () => askDeleteForever([note.id]) },
          ]
        : [
            { label: note.pinned ? 'Unpin' : 'Pin', icon: 'pin', onSelect: () => actions.togglePin(note.id) },
            { label: 'Move to folder', icon: 'move', onSelect: () => setSheet({ type: 'move', ids: [note.id] }) },
            { label: 'Duplicate', icon: 'duplicate', onSelect: () => { actions.duplicateNote(note); showToast('Note duplicated'); } },
            { divider: true },
            { label: 'Delete', icon: 'trash', isDanger: true, onSelect: () => trashNotes([note.id]) },
          ];
      setMenu({ x, y, items });
    },
    [actions, recover, askDeleteForever, trashNotes, showToast],
  );

  // ----------------------------------------------------------- folders --
  const askDeleteFolder = (folder) => {
    setSheet({
      type: 'confirm',
      title: `Delete "${folder.name}"?`,
      message: 'The notes inside move to Recently Deleted, where you can recover them for 30 days.',
      confirmLabel: 'Delete folder',
      onConfirm: () => {
        actions.deleteFolder(folder.id);
        showToast('Folder deleted');
      },
    });
  };

  // ------------------------------------------------------------ backup --
  const exportBackup = () => {
    const stamp = new Date().toISOString().slice(0, 10);
    downloadText(`Notes backup ${stamp}.json`, JSON.stringify(store.exportData()), 'application/json');
    showToast('Backup saved');
  };

  const importBackup = async (file) => {
    try {
      const { notes: importedNotes, folders: importedFolders } = readBackup(await file.text());
      actions.importData(importedNotes, importedFolders);
      showToast(`Restored ${importedNotes.length} ${importedNotes.length === 1 ? 'note' : 'notes'}`);
    } catch {
      showToast('That file is not a notes backup');
    }
  };

  // ------------------------------------------------------------ critters --
  const castFor = (name) => (prefs.critters ? (isWide ? CASTS : SOLO_CASTS)[name] : []);
  const editorCast = (isEmpty) => (isEmpty ? sleepyCast(castFor('editor')) : castFor('editor'));
  const listCast = listNotes.length === 0 ? sleepyCast(castFor('list')) : castFor('list');
  const handleCheer = useCallback(() => setCheerSignal((signal) => signal + 1), []);

  // --------------------------------------------------------------- view --
  const showFolders = isWide || screen === 'folders';
  const showList = isWide || screen === 'list';
  const showEditor = isWide || screen === 'editor';

  return (
    <div
      className="app"
      data-screen={screen}
      data-direction={direction}
      data-keyboard={isKeyboardOpen ? 'open' : 'closed'}
    >
      <Backdrop scene={scene} />

      <main className="app-panes">
        {showFolders && (
          <FolderPane
            folders={folders}
            counts={counts}
            scope={effectiveScope}
            tags={tags}
            query={folderQuery}
            onQuery={setFolderQuery}
            results={folderResults}
            activeNoteId={noteId}
            onSelectScope={selectScope}
            onNewFolder={() => setSheet({ type: 'folder' })}
            onEditFolder={(folder) => setSheet({ type: 'folder', folder })}
            onDeleteFolder={askDeleteFolder}
            onOpenSettings={() => setSheet({ type: 'settings' })}
            onCompose={compose}
            onOpenNote={(note) => openNote(note, folderQuery)}
            onNoteMenu={openNoteMenu}
            folderNameOf={folderNameOf}
            cast={castFor('folders')}
            cheerSignal={cheerSignal}
          />
        )}

        {showList && (
          <NoteListPane
            title={scopeTitle}
            notes={listNotes}
            isTrash={effectiveScope === RECENTLY_DELETED}
            showFolderNames={effectiveScope === ALL_NOTES || isTagScope(effectiveScope)}
            folderNameOf={folderNameOf}
            query={listQuery}
            onQuery={setListQuery}
            prefs={prefs}
            onPref={setPref}
            activeId={noteId}
            canGoBack={!isWide}
            backLabel="Folders"
            onBack={goBack}
            onOpen={(note) => openNote(note, listQuery)}
            onCompose={compose}
            onMenu={openNoteMenu}
            onBulk={handleBulk}
            onEmptyTrash={() =>
              setSheet({
                type: 'confirm',
                title: 'Delete all?',
                message: 'Every note in Recently Deleted will be gone for good.',
                confirmLabel: 'Delete all',
                onConfirm: actions.emptyTrash,
              })
            }
            cast={listCast}
            cheerSignal={cheerSignal}
          />
        )}

        {showEditor &&
          (activeNote ? (
            <NoteEditor
              key={activeNote.id}
              note={activeNote}
              isReadOnly={Boolean(activeNote.deletedAt)}
              canGoBack={!isWide}
              backLabel={scopeTitle}
              onBack={goBack}
              initialFind={findFor?.noteId === activeNote.id ? findFor.query : ''}
              prefs={prefs}
              castFor={editorCast}
              cheerSignal={cheerSignal}
              onCheer={handleCheer}
              onToast={showToast}
              onChange={(content) => actions.updateContent(activeNote.id, content)}
              onTagClick={(tag) => selectScope(`tag:${tag}`)}
              onTogglePin={() => actions.togglePin(activeNote.id)}
              onMove={() => setSheet({ type: 'move', ids: [activeNote.id] })}
              onDuplicate={() => {
                actions.duplicateNote(activeNote);
                showToast('Note duplicated');
              }}
              onDelete={() => trashNotes([activeNote.id])}
              onRecover={() => recover([activeNote.id])}
              onDeleteForever={() => askDeleteForever([activeNote.id])}
            />
          ) : isWide ? (
            <EmptyEditor cast={sleepyCast(castFor('editor'))} onCompose={compose} />
          ) : null)}
      </main>

      {sheet?.type === 'folder' && (
        <FolderFormSheet
          folder={sheet.folder}
          onClose={() => setSheet(null)}
          onSave={(name, color) => (sheet.folder ? actions.editFolder(sheet.folder.id, name, color) : actions.createFolder(name, color))}
        />
      )}
      {sheet?.type === 'move' && (
        <MoveSheet
          folders={folders}
          currentFolderId={notes.find((note) => note.id === sheet.ids[0])?.folderId}
          onClose={() => setSheet(null)}
          onPick={(folderId) => {
            actions.moveNotes(sheet.ids, folderId);
            showToast('Moved');
          }}
        />
      )}
      {sheet?.type === 'settings' && (
        <SettingsSheet
          prefs={prefs}
          onPref={setPref}
          onExport={exportBackup}
          onImport={importBackup}
          saveFailed={store.saveFailed}
          onClose={() => setSheet(null)}
        />
      )}
      {sheet?.type === 'confirm' && (
        <ConfirmSheet
          title={sheet.title}
          message={sheet.message}
          confirmLabel={sheet.confirmLabel}
          onConfirm={sheet.onConfirm}
          onClose={() => setSheet(null)}
        />
      )}
      {menu && <ContextMenu x={menu.x} y={menu.y} items={menu.items} onClose={() => setMenu(null)} />}

      <Toast message={toast} />
      <LoadingScreen isVisible={!isLoaded || !hasWaitedForLoading} />
    </div>
  );
}
