import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import useRemindersStore from './hooks/useRemindersStore.js';
import usePrefs from './hooks/usePrefs.js';
import useSky from './hooks/useSky.js';
import { useIsWide, useVisibleHeight } from './hooks/useViewport.js';
import Backdrop from './components/Backdrop.jsx';
import LoadingScreen from './components/LoadingScreen.jsx';
import HomePane from './components/HomePane.jsx';
import ListPane from './components/ListPane.jsx';
import ReminderSheet from './components/ReminderSheet.jsx';
import ContextMenu from './components/ContextMenu.jsx';
import Toast from './components/Toast.jsx';
import VirtualKeyboard from './components/VirtualKeyboard.jsx';
import { ConfirmSheet } from './components/Sheet.jsx';
import { ExportListSheet, HeadingSheet, ListFormSheet, ListPickSheet, SettingsSheet } from './components/AppSheets.jsx';
import { CASTS } from './components/critterCasts.js';
import { REPEATS, addDays, dueMoment, formatDue, repeatLabel, todayKey } from './utils/dates.js';
import { buzz } from './utils/ids.js';
import { downloadText } from './utils/download.js';
import {
  BUILT_IN_LIST,
  DEFAULT_ICON,
  DEFAULT_LIST,
  LIST_COLORS,
  LIST_ICONS,
  SMART_LISTS,
  isSmartScope,
  isTagScope,
  tagOf,
} from './utils/lists.js';
import {
  MAX_TITLE_LENGTH,
  sectionsToText,
  buildReminder,
  belongsInScope,
  buildSections,
  countReminders,
  sortReminders,
  wouldFinishScope,
} from './utils/reminders.js';
import {
  canNotify,
  notificationPermission,
  requestNotificationPermission,
  setBadge,
  showNotification,
} from './utils/alerts.js';

// The dancing loading screen shows every time the app opens
const MIN_LOADING_SCREEN_MS = 1200;
const TOAST_MS = 2600;
const MAX_SEARCH_RESULTS = 200;
const LINGER_MS = 1500; // a ticked reminder stays put this long so its animation can finish
const CONFETTI_MS = 3600;
const ALERT_CHECK_MS = 15 * 1000;
const ALERT_WINDOW_MS = 60 * 60 * 1000; // alerts older than this are stale and skipped
const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;
const TIME_KEY = /^([01]\d|2[0-3]):[0-5]\d$/;

// On a phone only one screen shows at a time
const SCREEN_ORDER = { home: 0, list: 1 };

function matchesQuery(reminder, query) {
  if (reminder.isHeading) return false; // headings come from the list itself, not from search
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const haystack = `${reminder.title}\n${reminder.notes}\n${reminder.tags.map((tag) => `#${tag}`).join(' ')}`.toLowerCase();
  return words.every((word) => haystack.includes(word));
}

/** A backup file is untrusted, so everything is rebuilt with only the fields the app understands. */
function readBackup(text) {
  const data = JSON.parse(text);
  if (data?.app !== 'cute-reminders' || !Array.isArray(data.reminders)) throw new Error('Not a reminders backup');

  const colorKeys = LIST_COLORS.map((color) => color.key);
  const lists = (data.lists ?? [])
    .filter((list) => typeof list?.id === 'string' && typeof list?.name === 'string')
    .map((list) => ({
      id: list.id,
      name: list.name,
      color: colorKeys.includes(list.color) ? list.color : colorKeys[0],
      icon: LIST_ICONS.includes(list.icon) ? list.icon : DEFAULT_ICON,
      createdAt: Number(list.createdAt) || Date.now(),
    }));
  const listIds = new Set([DEFAULT_LIST, ...lists.map((list) => list.id)]);
  const repeatValues = REPEATS.map((entry) => entry.value);

  const reminders = data.reminders
    .filter((reminder) => typeof reminder?.id === 'string' && typeof reminder?.title === 'string')
    .map((reminder) => {
      const dueDate = DATE_KEY.test(reminder.dueDate) ? reminder.dueDate : null;
      return {
        ...buildReminder(),
        id: reminder.id,
        listId: listIds.has(reminder.listId) ? reminder.listId : DEFAULT_LIST,
        parentId: typeof reminder.parentId === 'string' ? reminder.parentId : null,
        title: reminder.title.slice(0, MAX_TITLE_LENGTH),
        notes: String(reminder.notes ?? '').slice(0, 5000),
        url: String(reminder.url ?? '').slice(0, 500),
        dueDate,
        dueTime: dueDate && TIME_KEY.test(reminder.dueTime) ? reminder.dueTime : null,
        repeat: dueDate && repeatValues.includes(reminder.repeat) ? reminder.repeat : 'none',
        flagged: Boolean(reminder.flagged),
        isHeading: Boolean(reminder.isHeading),
        headingId: typeof reminder.headingId === 'string' ? reminder.headingId : null,
        pinOn: DATE_KEY.test(reminder.pinOn) ? reminder.pinOn : null,
        priority: [0, 1, 2, 3].includes(Number(reminder.priority)) ? Number(reminder.priority) : 0,
        tags: Array.isArray(reminder.tags) ? reminder.tags.filter((tag) => typeof tag === 'string').map((tag) => tag.slice(0, 40)) : [],
        completedAt: reminder.completedAt ? Number(reminder.completedAt) : null,
        createdAt: Number(reminder.createdAt) || Date.now(),
        updatedAt: Number(reminder.updatedAt) || Date.now(),
      };
    });

  return { reminders, lists };
}

export default function App() {
  const store = useRemindersStore();
  const { reminders, isLoaded, actions } = store;
  const [prefs, setPref] = usePrefs();
  const scene = useSky(prefs.sky);
  const isWide = useIsWide();
  const isKeyboardOpen = useVisibleHeight();

  const [scope, setScope] = useState('today');
  const [screen, setScreen] = useState('home');
  const [direction, setDirection] = useState('forward');
  const [homeQuery, setHomeQuery] = useState('');
  const [listQuery, setListQuery] = useState('');
  const [tagFilter, setTagFilter] = useState([]); // tags picked as a filter on the open list
  const [sheet, setSheet] = useState(null);
  const [menu, setMenu] = useState(null);
  const [toast, setToast] = useState(null);
  const [cheerSignal, setCheerSignal] = useState(0);
  const [confettiKey, setConfettiKey] = useState(0);
  const [lingering, setLingering] = useState(() => new Set());
  const [hasWaitedForLoading, setHasWaitedForLoading] = useState(false);

  // Callbacks read the newest data without being rebuilt on every change
  const remindersRef = useRef(reminders);
  remindersRef.current = reminders;
  const screenRef = useRef(screen);
  screenRef.current = screen;
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;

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
  const lists = useMemo(() => [BUILT_IN_LIST, ...store.lists], [store.lists]);
  const counts = useMemo(() => countReminders(reminders), [reminders]);

  const tags = useMemo(
    () =>
      Object.entries(counts.byTag)
        .sort(([first], [second]) => first.localeCompare(second))
        .map(([tag, count]) => ({ tag, count })),
    [counts],
  );

  // A list that was deleted, or a tag nothing uses any more, falls back to Today
  const effectiveScope = useMemo(() => {
    if (isSmartScope(scope)) return scope;
    if (isTagScope(scope)) return counts.byTag[tagOf(scope)] ? scope : 'today';
    return lists.some((list) => list.id === scope) ? scope : 'today';
  }, [scope, counts, lists]);

  const scopeInfo = useMemo(() => {
    if (isSmartScope(effectiveScope)) return SMART_LISTS[effectiveScope];
    if (isTagScope(effectiveScope)) return { name: `#${tagOf(effectiveScope)}`, color: 'spriteAqua', isSmart: true };
    return lists.find((list) => list.id === effectiveScope);
  }, [effectiveScope, lists]);
  const isSmartView = isSmartScope(effectiveScope) || isTagScope(effectiveScope);

  const totalCount = isTagScope(effectiveScope)
    ? counts.byTag[tagOf(effectiveScope)] ?? 0
    : isSmartScope(effectiveScope)
      ? counts[effectiveScope]
      : counts.byList[effectiveScope] ?? 0;

  // Every tag used anywhere, most used first, so a tag made in one list can be picked again in any other
  const allTags = useMemo(() => {
    const tally = new Map();
    reminders.forEach((reminder) => !reminder.isHeading && reminder.tags.forEach((tag) => tally.set(tag, (tally.get(tag) ?? 0) + 1)));
    return [...tally.entries()].sort((first, second) => second[1] - first[1] || first[0].localeCompare(second[0])).map(([tag]) => tag);
  }, [reminders]);

  // The tags that appear in the list being looked at, offered as filters
  const listTagOptions = useMemo(() => {
    const today = todayKey();
    const inList = new Set(reminders.filter((reminder) => !reminder.isHeading && belongsInScope(reminder, effectiveScope, today)).flatMap((reminder) => reminder.tags));
    return allTags.filter((tag) => inList.has(tag) || tagFilter.includes(tag));
  }, [reminders, effectiveScope, allTags, tagFilter]);

  const toggleTagFilter = useCallback((tag) => setTagFilter((current) => (current.includes(tag) ? current.filter((entry) => entry !== tag) : [...current, tag])), []);

  const visibleReminders = useMemo(() => {
    const hasQuery = Boolean(listQuery.trim());
    if (!hasQuery && tagFilter.length === 0) return reminders;
    // A reminder shows if it matches the search and carries at least one of the picked tags
    return reminders.filter((reminder) => (!hasQuery || matchesQuery(reminder, listQuery)) && (tagFilter.length === 0 || reminder.tags.some((tag) => tagFilter.includes(tag))));
  }, [reminders, listQuery, tagFilter]);

  // Headings are stored with the reminders, so they are pulled out once here
  const headings = useMemo(() => reminders.filter((reminder) => reminder.isHeading), [reminders]);

  // Each list remembers its own choice, falling back to the default in settings
  const showsCrossedOff = useCallback(
    (listId) => prefs.crossedOffByList?.[listId] ?? prefs.showCrossedOff,
    [prefs.crossedOffByList, prefs.showCrossedOff],
  );
  const toggleListCrossedOff = useCallback(
    (listId) => setPref('crossedOffByList', { ...prefs.crossedOffByList, [listId]: !showsCrossedOff(listId) }),
    [prefs.crossedOffByList, setPref, showsCrossedOff],
  );

  const sections = useMemo(
    () =>
      buildSections({
        reminders: visibleReminders,
        headings,
        isSearching: Boolean(listQuery.trim()) || tagFilter.length > 0,
        scope: effectiveScope,
        lists,
        sort: prefs.sort,
        showCompleted: (reminder) => showsCrossedOff(reminder.listId),
        lingering,
      }),
    [visibleReminders, headings, listQuery, tagFilter, effectiveScope, lists, prefs.sort, showsCrossedOff, lingering],
  );

  /** The current view as plain text, built fresh so the sheet can switch crossed off items on and off */
  const buildExportText = useCallback(
    (includeCrossedOff) =>
      sectionsToText(
        buildSections({
          reminders: visibleReminders,
          headings,
          isSearching: Boolean(listQuery.trim()) || tagFilter.length > 0,
          scope: effectiveScope,
          lists,
          sort: prefs.sort,
          showCompleted: includeCrossedOff,
          lingering: new Set(),
        }),
        includeCrossedOff,
      ),
    [visibleReminders, headings, listQuery, tagFilter, effectiveScope, lists, prefs.sort],
  );

  const homeResults = useMemo(
    () => sortReminders(reminders.filter((reminder) => !reminder.isHeading && matchesQuery(reminder, homeQuery)), 'due').slice(0, MAX_SEARCH_RESULTS),
    [reminders, homeQuery],
  );

  const listOf = useCallback((reminder) => lists.find((list) => list.id === reminder.listId), [lists]);
  const listNameOf = useCallback((reminder) => listOf(reminder)?.name ?? BUILT_IN_LIST.name, [listOf]);
  const listColorOf = useCallback((reminder) => listOf(reminder)?.color ?? BUILT_IN_LIST.color, [listOf]);

  // -------------------------------------------------------- navigation --
  // On a phone the back button and swipe go through the browser history, so they behave as expected
  useEffect(() => {
    window.history.replaceState({ screen: 'home', depth: 0 }, '');
    const handlePop = (event) => {
      const next = event.state?.screen ?? 'home';
      setDirection(SCREEN_ORDER[next] >= SCREEN_ORDER[screenRef.current] ? 'forward' : 'back');
      setScreen(next);
    };
    window.addEventListener('popstate', handlePop);
    return () => window.removeEventListener('popstate', handlePop);
  }, []);

  const goToList = useCallback(() => {
    const depth = (window.history.state?.depth ?? 0) + 1;
    window.history.pushState({ screen: 'list', depth }, '');
    setDirection('forward');
    setScreen('list');
  }, []);

  const goBack = useCallback(() => {
    if ((window.history.state?.depth ?? 0) > 0) {
      window.history.back();
      return;
    }
    setDirection('back');
    setScreen('home');
  }, []);

  const selectScope = useCallback(
    (next) => {
      setScope(next);
      setListQuery('');
      setTagFilter([]);
      setHomeQuery('');
      if (!isWide) goToList();
    },
    [isWide, goToList],
  );

  // ----------------------------------------------------- reminder actions --
  /** Where a new reminder starts out: the open list, due today in Today, flagged in Flagged. */
  const defaultsForScope = useCallback(() => {
    const isRegular = !isSmartScope(effectiveScope) && !isTagScope(effectiveScope);
    return {
      listId: isRegular ? effectiveScope : DEFAULT_LIST,
      dueDate: effectiveScope === 'today' ? todayKey() : null,
      flagged: effectiveScope === 'flagged',
      tags: isTagScope(effectiveScope) ? [tagOf(effectiveScope)] : [],
    };
  }, [effectiveScope]);

  const quickAdd = useCallback(
    (parsed, headingId = null) => {
      const defaults = defaultsForScope();
      actions.addReminder({
        title: parsed.title,
        listId: defaults.listId,
        headingId,
        // What was typed wins over what the open list would have chosen
        dueDate: parsed.dueDate ?? defaults.dueDate,
        dueTime: parsed.dueDate ? parsed.dueTime : null,
        priority: parsed.priority,
        flagged: defaults.flagged,
        tags: [...new Set([...defaults.tags, ...parsed.tags])],
      });
    },
    [actions, defaultsForScope],
  );

  const clearLingerSoon = useCallback((id) => {
    setTimeout(
      () =>
        setLingering((current) => {
          const next = new Set(current);
          next.delete(id);
          return next;
        }),
      LINGER_MS,
    );
  }, []);

  const handleToggle = useCallback(
    (reminder) => {
      // Decided before the tick lands, while the list still looks the way it did
      const isOnScreen = isWide || screenRef.current === 'list';
      const finishesList = isOnScreen && !reminder.completedAt && wouldFinishScope(remindersRef.current, effectiveScope, reminder.id);

      const result = actions.toggleComplete(reminder.id);
      if (!result) return null;

      if (result.isNowDone || result.nextDate) {
        buzz();
        setCheerSignal((signal) => signal + 1);
      }
      if (result.isNowDone) {
        // Stay in place for a moment so the check off show can finish
        setLingering((current) => new Set(current).add(reminder.id));
        clearLingerSoon(reminder.id);
      }
      if (result.nextDate) {
        showToast(`${repeatLabel(reminder.repeat)}. Next: ${formatDue(result.nextDate, reminder.dueTime)}`);
      }
      if (finishesList && result.isNowDone) {
        setConfettiKey((key) => key + 1);
        showToast(effectiveScope === 'today' ? 'All done for today! ✨' : 'All done! You did it ✨');
        setTimeout(() => setConfettiKey(0), CONFETTI_MS);
      }
      return result;
    },
    [actions, effectiveScope, isWide, clearLingerSoon, showToast],
  );

  const deleteReminder = useCallback(
    (reminder) => {
      actions.removeReminders([reminder.id]);
      showToast('Reminder deleted');
    },
    [actions, showToast],
  );

  /** Inline edit from a row: only the title changes */
  const renameReminder = useCallback((reminder, title) => actions.updateReminder(reminder.id, { title }), [actions]);

  const openReminder = useCallback((reminder) => setSheet({ type: 'reminder', id: reminder.id }), []);
  const newReminder = useCallback(() => setSheet({ type: 'reminder', id: null, defaults: defaultsForScope() }), [defaultsForScope]);

  const openReminderMenu = useCallback(
    (reminder, x, y) => {
      const today = todayKey();
      setMenu({
        x,
        y,
        items: [
          { label: 'Details', icon: 'edit', onSelect: () => openReminder(reminder) },
          { label: reminder.flagged ? 'Remove flag' : 'Flag', icon: 'flag', onSelect: () => actions.updateReminder(reminder.id, { flagged: !reminder.flagged }) },
          { label: 'Due today', icon: 'calendar', onSelect: () => actions.updateReminder(reminder.id, { dueDate: today, alertedFor: null }) },
          { label: 'Due tomorrow', icon: 'calendar', onSelect: () => actions.updateReminder(reminder.id, { dueDate: addDays(today, 1), alertedFor: null }) },
          { label: 'Remove date', icon: 'close', isHidden: !reminder.dueDate, onSelect: () => actions.updateReminder(reminder.id, { dueDate: null, dueTime: null, repeat: 'none' }) },
          { label: 'Move to list', icon: 'move', onSelect: () => setSheet({ type: 'pick', id: reminder.id }) },
          { divider: true },
          { label: 'Delete', icon: 'trash', isDanger: true, onSelect: () => deleteReminder(reminder) },
        ],
      });
    },
    [actions, openReminder, deleteReminder],
  );

  // Saving the details sheet, for both a new reminder and an edit
  const saveReminder = (existing, fields) => {
    if (!existing) {
      actions.addReminder(fields);
      return;
    }
    const dueChanged = existing.dueDate !== fields.dueDate || existing.dueTime !== fields.dueTime;
    actions.updateReminder(existing.id, { ...fields, ...(dueChanged ? { alertedFor: null } : {}) });
    // Subtasks always live in the same list as their parent
    if (existing.listId !== fields.listId) {
      const childIds = remindersRef.current.filter((entry) => entry.parentId === existing.id).map((entry) => entry.id);
      if (childIds.length) actions.updateReminders(childIds, { listId: fields.listId });
    }
  };

  // ------------------------------------------------------------- lists --
  const askDeleteList = useCallback(
    (list) => {
      setSheet({
        type: 'confirm',
        title: `Delete "${list.name}"?`,
        message: 'The reminders inside will be deleted too.',
        confirmLabel: 'Delete list',
        onConfirm: () => {
          actions.deleteList(list.id);
          showToast('List deleted');
        },
      });
    },
    [actions, showToast],
  );

  const askClearCompleted = useCallback(
    (listId) => {
      setSheet({
        type: 'confirm',
        title: 'Clear completed?',
        message: 'Finished reminders will be deleted for good.',
        confirmLabel: 'Clear',
        onConfirm: () => actions.clearCompleted(listId),
      });
    },
    [actions],
  );

  const listActions = useMemo(() => {
    const isRegular = !isSmartView;
    const hasCompletedHere = isRegular
      ? reminders.some((reminder) => reminder.completedAt && reminder.listId === effectiveScope)
      : effectiveScope === 'completed' && counts.completed > 0;
    const userList = isRegular ? store.lists.find((list) => list.id === effectiveScope) : null;

    return [
      ...(isRegular ? [{ label: 'Add heading', icon: 'heading', onSelect: () => setSheet({ type: 'heading', listId: effectiveScope }) }] : []),
      ...(userList ? [{ label: 'Edit list', icon: 'edit', onSelect: () => setSheet({ type: 'list', list: userList }) }] : []),
      ...(effectiveScope !== 'completed' ? [{ label: 'Copy as text', icon: 'duplicate', onSelect: () => setSheet({ type: 'export' }) }] : []),
      ...(hasCompletedHere
        ? [{ label: 'Clear completed', icon: 'trash', onSelect: () => askClearCompleted(isRegular ? effectiveScope : null) }]
        : []),
      ...(userList ? [{ label: 'Delete list', icon: 'trash', isDanger: true, onSelect: () => askDeleteList(userList) }] : []),
    ];
  }, [isSmartView, effectiveScope, reminders, counts.completed, store.lists, askClearCompleted, askDeleteList]);

  /** Rename or remove a heading, from the menu beside its title */
  const openHeadingMenu = useCallback(
    (headingId, x, y) => {
      const heading = headings.find((entry) => entry.id === headingId);
      if (!heading) return;
      setMenu({
        x,
        y,
        items: [
          { label: 'Rename heading', icon: 'edit', onSelect: () => setSheet({ type: 'heading', heading }) },
          { label: 'Remove heading', icon: 'trash', isDanger: true, onSelect: () => { actions.removeHeading(heading.id); showToast('Heading removed, reminders kept'); } },
        ],
      });
    },
    [headings, actions, showToast],
  );

  // ------------------------------------------------------------- alerts --
  // Every few seconds, announce reminders whose time has just arrived
  useEffect(() => {
    if (!isLoaded) return undefined;
    const check = () => {
      if (!prefsRef.current.alerts) return;
      const now = new Date();
      remindersRef.current.forEach((reminder) => {
        if (reminder.completedAt || !reminder.dueDate || !reminder.dueTime) return;
        const key = `${reminder.dueDate} ${reminder.dueTime}`;
        if (reminder.alertedFor === key) return;
        const lateBy = now - dueMoment(reminder.dueDate, reminder.dueTime);
        if (lateBy < 0 || lateBy > ALERT_WINDOW_MS) return;

        actions.updateReminder(reminder.id, { alertedFor: key });
        showNotification(reminder.title, reminder.notes || formatDue(reminder.dueDate, reminder.dueTime), reminder.id);
        if (document.visibilityState === 'visible') showToast(`⏰ ${reminder.title}`);
      });
    };
    check();
    const timerId = setInterval(check, ALERT_CHECK_MS);
    document.addEventListener('visibilitychange', check);
    return () => {
      clearInterval(timerId);
      document.removeEventListener('visibilitychange', check);
    };
  }, [isLoaded, actions, showToast]);

  // The number on the home screen icon is what is due today
  useEffect(() => {
    if (isLoaded) setBadge(counts.today);
  }, [isLoaded, counts.today]);

  const changeAlerts = async (isOn) => {
    if (!isOn) {
      setPref('alerts', false);
      return;
    }
    if (!canNotify()) {
      showToast('Add the app to your home screen to get alerts');
      return;
    }
    const permission = notificationPermission() === 'granted' ? 'granted' : await requestNotificationPermission();
    if (permission === 'granted') {
      setPref('alerts', true);
    } else {
      showToast('Notifications are blocked in your browser settings');
    }
  };

  const alertsHint = !canNotify()
    ? 'Not available in this browser. On an iPhone, add the app to your home screen first.'
    : notificationPermission() === 'denied'
      ? 'Notifications are blocked for this app in your browser settings.'
      : 'A ping at the due time while the app is open or in the background. A closed app cannot be woken.';

  // ------------------------------------------------------------ backup --
  const exportBackup = () => {
    const stamp = new Date().toISOString().slice(0, 10);
    downloadText(`Reminders backup ${stamp}.json`, JSON.stringify(store.exportData()), 'application/json');
    showToast('Backup saved');
  };

  const importBackup = async (file) => {
    try {
      const { reminders: importedReminders, lists: importedLists } = readBackup(await file.text());
      actions.importData(importedReminders, importedLists);
      showToast(`Restored ${importedReminders.length} ${importedReminders.length === 1 ? 'reminder' : 'reminders'}`);
    } catch {
      showToast('That file is not a reminders backup');
    }
  };

  // The home screen shortcut "New reminder" opens the app straight into the form
  const handledShortcutRef = useRef(false);
  useEffect(() => {
    if (!isLoaded || handledShortcutRef.current) return;
    handledShortcutRef.current = true;
    const params = new URLSearchParams(window.location.search);
    if (params.get('new') === '1') {
      setSheet({ type: 'reminder', id: null, defaults: { listId: DEFAULT_LIST, dueDate: null, flagged: false, tags: [] } });
      window.history.replaceState(window.history.state, '', window.location.pathname);
    }
  }, [isLoaded]);

  // ------------------------------------------------------------ critters --
  const castFor = (name) => (prefs.critters ? CASTS[name] : []);
  const listCast = castFor('list');

  // --------------------------------------------------------------- view --
  const showHome = isWide || screen === 'home';
  const showList = isWide || screen === 'list';
  const editing = sheet?.type === 'reminder' && sheet.id ? reminders.find((reminder) => reminder.id === sheet.id) : null;

  return (
    <div className="app" data-screen={screen} data-direction={direction} data-keyboard={isKeyboardOpen ? 'open' : 'closed'}>
      <Backdrop scene={scene} />

      <main className="app-panes">
        {showHome && (
          <HomePane
            lists={lists}
            counts={counts}
            scope={effectiveScope}
            tags={tags}
            query={homeQuery}
            onQuery={setHomeQuery}
            results={homeResults}
            onSelectScope={selectScope}
            onNewList={() => setSheet({ type: 'list' })}
            onEditList={(list) => setSheet({ type: 'list', list })}
            onDeleteList={askDeleteList}
            onOpenSettings={() => setSheet({ type: 'settings' })}
            onNewReminder={newReminder}
            onToggle={handleToggle}
            onOpen={openReminder}
            onRename={renameReminder}
            onMenu={openReminderMenu}
            onDelete={deleteReminder}
            listNameOf={listNameOf}
            listColorOf={listColorOf}
            cast={castFor('home')}
            cheerSignal={cheerSignal}
          />
        )}

        {showList && (
          <ListPane
            title={scopeInfo.name}
            color={scopeInfo.color}
            icon={scopeInfo.icon}
            sections={sections}
            allReminders={reminders}
            lists={lists}
            totalCount={totalCount}
            isSmart={isSmartView}
            isCompletedView={effectiveScope === 'completed'}
            canAdd={effectiveScope !== 'completed'}
            query={listQuery}
            tagOptions={listTagOptions}
            activeTags={tagFilter}
            onToggleTag={toggleTagFilter}
            onQuery={setListQuery}
            prefs={prefs}
            onPref={setPref}
            crossedOffShown={showsCrossedOff(effectiveScope)}
            onToggleCrossedOff={() => toggleListCrossedOff(effectiveScope)}
            canGoBack={!isWide}
            backLabel="Lists"
            onBack={goBack}
            onToggle={handleToggle}
            onOpen={openReminder}
            onMenu={openReminderMenu}
            onDelete={deleteReminder}
            onQuickAdd={quickAdd}
            onHeadingMenu={openHeadingMenu}
            noun={isSmartView || effectiveScope === DEFAULT_LIST ? 'Reminder' : 'Item'}
            onRename={renameReminder}
            onNewHeading={() => setSheet({ type: 'heading', listId: effectiveScope })}
            onNewReminder={newReminder}
            listActions={listActions}
            cast={listCast}
            cheerSignal={cheerSignal}
            confettiKey={confettiKey}
          />
        )}
      </main>

      {sheet?.type === 'reminder' && (sheet.id === null || editing) && (
        <ReminderSheet
          key={sheet.id ?? 'new'}
          reminder={editing}
          defaults={sheet.defaults}
          allTags={allTags}
          noun={sheet.defaults?.listId && sheet.defaults.listId !== DEFAULT_LIST ? 'Item' : 'Reminder'}
          lists={lists}
          headings={headings}
          subtasks={editing ? sortReminders(reminders.filter((reminder) => reminder.parentId === editing.id), 'created') : []}
          onSave={(fields) => saveReminder(editing, fields)}
          onDelete={() => deleteReminder(editing)}
          onAddSubtask={(title) => actions.addReminder({ title, parentId: editing.id, listId: editing.listId })}
          onToggleSubtask={(subtask) => actions.toggleComplete(subtask.id)}
          onRemoveSubtask={(subtask) => actions.removeReminders([subtask.id])}
          onClose={() => setSheet(null)}
        />
      )}
      {sheet?.type === 'heading' && (
        <HeadingSheet
          heading={sheet.heading}
          onClose={() => setSheet(null)}
          onSave={(title) => (sheet.heading ? actions.updateReminder(sheet.heading.id, { title }) : actions.addHeading(sheet.listId, title))}
        />
      )}
      {sheet?.type === 'export' && (
        <ExportListSheet
          title={scopeInfo.name}
          buildText={buildExportText}
          onCopied={() => showToast('Copied')}
          onClose={() => setSheet(null)}
        />
      )}
      {sheet?.type === 'list' && (
        <ListFormSheet
          list={sheet.list}
          onClose={() => setSheet(null)}
          onSave={(name, color, icon) => (sheet.list ? actions.editList(sheet.list.id, name, color, icon) : actions.createList(name, color, icon))}
        />
      )}
      {sheet?.type === 'pick' && (
        <ListPickSheet
          lists={lists}
          currentListId={reminders.find((reminder) => reminder.id === sheet.id)?.listId}
          onClose={() => setSheet(null)}
          onPick={(listId) => {
            const childIds = reminders.filter((reminder) => reminder.parentId === sheet.id).map((reminder) => reminder.id);
            actions.updateReminders([sheet.id, ...childIds], { listId, headingId: null });
            showToast('Moved');
          }}
        />
      )}
      {sheet?.type === 'settings' && (
        <SettingsSheet
          prefs={prefs}
          onPref={setPref}
          alertsHint={alertsHint}
          onAlertsChange={changeAlerts}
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
      <VirtualKeyboard />
      <LoadingScreen isVisible={!isLoaded || !hasWaitedForLoading} />
    </div>
  );
}
