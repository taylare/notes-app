import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { loadState, requestPersistentStorage, saveState } from '../utils/db.js';
import { createId } from '../utils/ids.js';
import { DEFAULT_LIST } from '../utils/lists.js';
import { buildReminder, completionPatch } from '../utils/reminders.js';

// Wait for a short pause before writing to the database, so it is not hit on every keystroke
const SAVE_DELAY_MS = 400;

const initialState = { reminders: [], lists: [], isLoaded: false };

function reducer(state, action) {
  switch (action.type) {
    case 'loaded':
      return { ...action.state, isLoaded: true };

    case 'add':
      return { ...state, reminders: [...state.reminders, ...action.reminders] };

    case 'patch': {
      const ids = new Set(action.ids);
      return {
        ...state,
        reminders: state.reminders.map((reminder) =>
          ids.has(reminder.id) ? { ...reminder, ...action.patch, updatedAt: action.now } : reminder,
        ),
      };
    }

    case 'remove': {
      // Taking a reminder away takes its subtasks with it
      const doomed = new Set(action.ids);
      return { ...state, reminders: state.reminders.filter((reminder) => !doomed.has(reminder.id) && !doomed.has(reminder.parentId)) };
    }

    case 'clearCompleted':
      return {
        ...state,
        reminders: state.reminders.filter((reminder) => !(reminder.completedAt && (!action.listId || reminder.listId === action.listId))),
      };

    case 'addList':
      return { ...state, lists: [...state.lists, action.list] };

    case 'editList':
      return {
        ...state,
        lists: state.lists.map((list) => (list.id === action.id ? { ...list, name: action.name, color: action.color, icon: action.icon } : list)),
      };

    case 'deleteList':
      return {
        ...state,
        lists: state.lists.filter((list) => list.id !== action.id),
        reminders: state.reminders.filter((reminder) => reminder.listId !== action.id),
      };

    case 'import': {
      // Merging keeps whichever copy of a reminder was changed last
      const byId = new Map(state.reminders.map((reminder) => [reminder.id, reminder]));
      action.reminders.forEach((incoming) => {
        const existing = byId.get(incoming.id);
        if (!existing || existing.updatedAt < incoming.updatedAt) byId.set(incoming.id, incoming);
      });
      const knownLists = new Set(state.lists.map((list) => list.id));
      const newLists = action.lists.filter((list) => !knownLists.has(list.id));
      return { ...state, reminders: [...byId.values()], lists: [...state.lists, ...newLists] };
    }

    default:
      return state;
  }
}

/**
 * Every reminder and list, saved to the browser as they change. Each action is a stable
 * function, so children can depend on them without re-rendering.
 */
export default function useRemindersStore() {
  const [state, dispatch] = useReducer(reducer, initialState);
  const [saveFailed, setSaveFailed] = useState(false);
  const saveTimerRef = useRef(0);

  // The newest state, for actions that need to look before they change something
  const latestRef = useRef(state);
  latestRef.current = state;

  useEffect(() => {
    let isCancelled = false;
    // Ask the browser to protect the saved reminders from being cleared when space runs low
    requestPersistentStorage();
    loadState().then((saved) => {
      if (isCancelled) return;
      dispatch({
        type: 'loaded',
        state: { reminders: saved?.reminders ?? [], lists: saved?.lists ?? [] },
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
      const didSave = await saveState({ reminders: state.reminders, lists: state.lists });
      setSaveFailed(!didSave);
    }, SAVE_DELAY_MS);
    return () => clearTimeout(saveTimerRef.current);
  }, [state.reminders, state.lists, state.isLoaded]);

  // Closing the app straight after a change should not lose it
  useEffect(() => {
    const flush = () => {
      const { reminders, lists, isLoaded } = latestRef.current;
      if (isLoaded) saveState({ reminders, lists });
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
      addReminder(fields) {
        const reminder = buildReminder(fields);
        dispatch({ type: 'add', reminders: [reminder] });
        return reminder.id;
      },
      updateReminder: (id, patch) => dispatch({ type: 'patch', ids: [id], patch, now: Date.now() }),
      updateReminders: (ids, patch) => dispatch({ type: 'patch', ids, patch, now: Date.now() }),
      removeReminders: (ids) => dispatch({ type: 'remove', ids }),

      /** Adds a heading to a list. A heading is stored like a reminder, flagged isHeading. */
      addHeading(listId, title) {
        const heading = buildReminder({ title: title.trim(), listId, isHeading: true });
        dispatch({ type: 'add', reminders: [heading] });
        return heading.id;
      },

      /** Removes a heading but keeps its reminders, which drop back to the loose part of the list */
      removeHeading(id) {
        const members = latestRef.current.reminders.filter((reminder) => reminder.headingId === id).map((reminder) => reminder.id);
        if (members.length > 0) dispatch({ type: 'patch', ids: members, patch: { headingId: null }, now: Date.now() });
        dispatch({ type: 'remove', ids: [id] });
      },

      /**
       * Ticks or unticks a reminder. Says what happened so the screen can react: a repeating
       * reminder moves to its next date instead of finishing.
       */
      toggleComplete(id) {
        const reminder = latestRef.current.reminders.find((entry) => entry.id === id);
        if (!reminder) return null;
        const patch = completionPatch(reminder);
        dispatch({ type: 'patch', ids: [id], patch, now: Date.now() });
        return {
          isNowDone: Boolean(patch.completedAt),
          isUndone: Boolean(reminder.completedAt) && !patch.completedAt,
          nextDate: patch.dueDate ?? null,
        };
      },

      clearCompleted: (listId = null) => dispatch({ type: 'clearCompleted', listId }),

      createList(name, color, icon) {
        const list = { id: createId(), name: name.trim(), color, icon, createdAt: Date.now() };
        dispatch({ type: 'addList', list });
        return list.id;
      },
      editList: (id, name, color, icon) => dispatch({ type: 'editList', id, name: name.trim(), color, icon }),
      deleteList: (id) => dispatch({ type: 'deleteList', id }),
      importData: (reminders, lists) => dispatch({ type: 'import', reminders, lists }),
    }),
    [],
  );

  const exportData = useCallback(
    () => ({ app: 'cute-reminders', version: 1, exportedAt: Date.now(), reminders: state.reminders, lists: state.lists }),
    [state.reminders, state.lists],
  );

  return {
    reminders: state.reminders,
    lists: state.lists,
    isLoaded: state.isLoaded,
    saveFailed,
    exportData,
    actions,
    defaultListId: DEFAULT_LIST,
  };
}
