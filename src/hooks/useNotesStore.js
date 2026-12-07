import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { loadState, saveState } from '../utils/db.js';
import { createId } from '../utils/ids.js';
import { describeNote, emptyDoc, sameContent } from '../utils/noteText.js';
import { DEFAULT_FOLDER, TRASH_RETENTION_DAYS } from '../utils/folders.js';

// Wait for a pause in typing before writing to the database, so it is not hit on every key
const SAVE_DELAY_MS = 600;
const DAY_MS = 24 * 60 * 60 * 1000;

const initialState = { notes: [], folders: [], isLoaded: false };

function buildNote({ folderId, content, now }) {
  return {
    id: createId(),
    folderId,
    content,
    meta: describeNote(content),
    pinned: false,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    // Remembered so "Recover" puts a deleted note back where it came from
    previousFolderId: null,
  };
}

/** Deleted notes older than the retention period are removed for good when the app opens. */
function purgeExpired(notes, now) {
  const cutoff = now - TRASH_RETENTION_DAYS * DAY_MS;
  return notes.filter((note) => !note.deletedAt || note.deletedAt > cutoff);
}

function mapNotes(state, ids, change) {
  const idSet = new Set(ids);
  return { ...state, notes: state.notes.map((note) => (idSet.has(note.id) ? change(note) : note)) };
}

function reducer(state, action) {
  switch (action.type) {
    case 'loaded':
      return { ...action.state, isLoaded: true };

    case 'addNote':
      return { ...state, notes: [action.note, ...state.notes] };

    case 'updateContent':
      return {
        ...state,
        notes: state.notes.map((note) => {
          if (note.id !== action.id || note.deletedAt || sameContent(note.content, action.content)) return note;
          return { ...note, content: action.content, meta: describeNote(action.content), updatedAt: action.now };
        }),
      };

    case 'togglePin':
      return mapNotes(state, [action.id], (note) => ({ ...note, pinned: !note.pinned }));

    case 'moveNotes':
      return mapNotes(state, action.ids, (note) => ({ ...note, folderId: action.folderId }));

    case 'trashNotes':
      return mapNotes(state, action.ids, (note) => ({
        ...note,
        deletedAt: action.now,
        previousFolderId: note.folderId,
        pinned: false,
      }));

    case 'restoreNote': {
      const folderExists = (id) => id === DEFAULT_FOLDER || state.folders.some((folder) => folder.id === id);
      return mapNotes(state, action.ids, (note) => ({
        ...note,
        deletedAt: null,
        folderId: folderExists(note.previousFolderId) ? note.previousFolderId : DEFAULT_FOLDER,
        updatedAt: action.now,
      }));
    }

    case 'deleteForever': {
      const idSet = new Set(action.ids);
      return { ...state, notes: state.notes.filter((note) => !idSet.has(note.id)) };
    }

    case 'emptyTrash':
      return { ...state, notes: state.notes.filter((note) => !note.deletedAt) };

    case 'addFolder':
      return { ...state, folders: [...state.folders, action.folder] };

    case 'editFolder':
      return {
        ...state,
        folders: state.folders.map((folder) =>
          folder.id === action.id ? { ...folder, name: action.name, color: action.color } : folder,
        ),
      };

    case 'deleteFolder':
      // Like Apple Notes, the notes inside go to Recently Deleted along with their folder
      return {
        folders: state.folders.filter((folder) => folder.id !== action.id),
        notes: state.notes.map((note) =>
          note.folderId === action.id && !note.deletedAt
            ? { ...note, deletedAt: action.now, previousFolderId: DEFAULT_FOLDER, folderId: DEFAULT_FOLDER, pinned: false }
            : note,
        ),
        isLoaded: true,
      };

    case 'import': {
      // Merging keeps whichever copy of a note was edited last
      const notesById = new Map(state.notes.map((note) => [note.id, note]));
      action.notes.forEach((incoming) => {
        const existing = notesById.get(incoming.id);
        if (!existing || existing.updatedAt < incoming.updatedAt) notesById.set(incoming.id, incoming);
      });
      const knownFolders = new Set(state.folders.map((folder) => folder.id));
      const newFolders = action.folders.filter((folder) => !knownFolders.has(folder.id));
      return { ...state, notes: [...notesById.values()], folders: [...state.folders, ...newFolders] };
    }

    default:
      return state;
  }
}

/**
 * All notes and folders, saved to the browser as they change.
 * Every action is a stable function, so children can depend on them without re-rendering.
 */
export default function useNotesStore() {
  const [state, dispatch] = useReducer(reducer, initialState);
  const [saveFailed, setSaveFailed] = useState(false);
  const saveTimerRef = useRef(0);

  // Load once, tidy up expired deleted notes, then show the app
  useEffect(() => {
    let isCancelled = false;
    loadState().then((saved) => {
      if (isCancelled) return;
      const now = Date.now();
      dispatch({
        type: 'loaded',
        state: {
          notes: purgeExpired(saved?.notes ?? [], now),
          folders: saved?.folders ?? [],
        },
      });
    });
    return () => {
      isCancelled = true;
    };
  }, []);

  // Save shortly after the last change
  useEffect(() => {
    if (!state.isLoaded) return undefined;
    clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(async () => {
      const didSave = await saveState({ notes: state.notes, folders: state.folders });
      setSaveFailed(!didSave);
    }, SAVE_DELAY_MS);
    return () => clearTimeout(saveTimerRef.current);
  }, [state.notes, state.folders, state.isLoaded]);

  // Closing the tab straight after typing should not lose the last few seconds
  const latestRef = useRef(state);
  latestRef.current = state;
  useEffect(() => {
    const flush = () => {
      const { notes, folders, isLoaded } = latestRef.current;
      if (isLoaded) saveState({ notes, folders });
    };
    const flushWhenHidden = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    document.addEventListener('visibilitychange', flushWhenHidden);
    window.addEventListener('pagehide', flush);
    return () => {
      document.removeEventListener('visibilitychange', flushWhenHidden);
      window.removeEventListener('pagehide', flush);
    };
  }, []);

  const actions = useMemo(
    () => ({
      createNote(folderId = DEFAULT_FOLDER, startStyle = 'title') {
        const note = buildNote({ folderId, content: emptyDoc(startStyle), now: Date.now() });
        dispatch({ type: 'addNote', note });
        return note.id;
      },
      duplicateNote(note) {
        const now = Date.now();
        const copy = buildNote({ folderId: note.folderId, content: note.content, now });
        dispatch({ type: 'addNote', note: copy });
        return copy.id;
      },
      updateContent: (id, content) => dispatch({ type: 'updateContent', id, content, now: Date.now() }),
      togglePin: (id) => dispatch({ type: 'togglePin', id }),
      moveNotes: (ids, folderId) => dispatch({ type: 'moveNotes', ids, folderId }),
      trashNotes: (ids) => dispatch({ type: 'trashNotes', ids, now: Date.now() }),
      restoreNotes: (ids) => dispatch({ type: 'restoreNote', ids, now: Date.now() }),
      deleteForever: (ids) => dispatch({ type: 'deleteForever', ids }),
      emptyTrash: () => dispatch({ type: 'emptyTrash' }),
      createFolder(name, color) {
        const folder = { id: createId(), name: name.trim(), color, createdAt: Date.now() };
        dispatch({ type: 'addFolder', folder });
        return folder.id;
      },
      editFolder: (id, name, color) => dispatch({ type: 'editFolder', id, name: name.trim(), color }),
      deleteFolder: (id) => dispatch({ type: 'deleteFolder', id, now: Date.now() }),
      importData: (notes, folders) => dispatch({ type: 'import', notes, folders }),
    }),
    [],
  );

  // Shown as a count next to Recently Deleted
  const trashedCount = useMemo(() => state.notes.filter((note) => note.deletedAt).length, [state.notes]);

  const exportData = useCallback(
    () => ({ app: 'cute-notes', version: 1, exportedAt: Date.now(), notes: state.notes, folders: state.folders }),
    [state.notes, state.folders],
  );

  return {
    notes: state.notes,
    folders: state.folders,
    isLoaded: state.isLoaded,
    saveFailed,
    trashedCount,
    exportData,
    actions,
  };
}
