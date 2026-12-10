// Everything that decides which reminders show where: the smart lists, sorting, grouping
// and the counts. These are plain functions so they are easy to reason about and test.

import { createId } from './ids.js';
import { dayLabelOf, dueMoment, nextOccurrence, todayKey } from './dates.js';
import { DEFAULT_LIST, isSmartScope, isTagScope, tagOf } from './lists.js';

export const MAX_TITLE_LENGTH = 2000; // a safety net only, long titles simply wrap

/** A fresh reminder with every field filled in, so the rest of the app never checks for missing ones. */
export function buildReminder(fields = {}) {
  const now = Date.now();
  return {
    id: createId(),
    listId: DEFAULT_LIST,
    parentId: null, // set when this is a subtask of another reminder
    title: '',
    notes: '',
    url: '',
    dueDate: null, // 'YYYY-MM-DD'
    dueTime: null, // 'HH:MM', only with a dueDate
    repeat: 'none',
    flagged: false,
    isHeading: false, // a heading is a title that groups the reminders under it, not a reminder
    headingId: null, // the heading this reminder sits under, inside its list
    pinOn: null, // 'YYYY-MM-DD': hidden until this day, then pinned to the top until done
    priority: 0, // 0 none, 1 low, 2 medium, 3 high
    tags: [],
    completedAt: null,
    alertedFor: null, // the due moment already announced, so each alert fires once
    createdAt: now,
    updatedAt: now,
    ...fields,
  };
}

/** Splits "#errands home" into ['errands', 'home'], lowercased and without repeats. */
export function parseTagText(text) {
  const tags = text
    .split(/[\s,]+/)
    .map((word) => word.replace(/^#+/, '').toLowerCase())
    .filter(Boolean);
  return [...new Set(tags)];
}

/**
 * What changes when a reminder is ticked. A repeating reminder jumps to its next date and stays
 * open, like Apple Reminders. Anything else is marked done.
 */
export function completionPatch(reminder, now = new Date()) {
  if (reminder.completedAt) return { completedAt: null };
  if (reminder.repeat !== 'none' && reminder.dueDate) {
    return { dueDate: nextOccurrence(reminder.dueDate, reminder.repeat, now), alertedFor: null };
  }
  return { completedAt: now.getTime() };
}

// ------------------------------------------------------------------ pinning --
/** A pinned reminder that is waiting for its day: it stays out of every list and count until then. */
export const isPinnedLater = (reminder, today) => Boolean(reminder.pinOn) && !reminder.completedAt && reminder.pinOn > today;

/** A pinned reminder whose day has come: it floats to the top until it is done. */
export const isPinnedNow = (reminder, today) => Boolean(reminder.pinOn) && !reminder.completedAt && reminder.pinOn <= today;

/** Moves pinned reminders to the front without disturbing the order inside either group. */
const pinnedFirst = (reminders, today) => [
  ...reminders.filter((reminder) => isPinnedNow(reminder, today)),
  ...reminders.filter((reminder) => !isPinnedNow(reminder, today)),
];

// ------------------------------------------------------------------ sorting --
function dueSortValue(reminder) {
  return reminder.dueDate ? dueMoment(reminder.dueDate, reminder.dueTime).getTime() : Number.POSITIVE_INFINITY;
}

export function sortReminders(reminders, sort) {
  const copy = [...reminders];
  const byCreated = (first, second) => first.createdAt - second.createdAt;

  switch (sort) {
    case 'due':
      return copy.sort((first, second) => dueSortValue(first) - dueSortValue(second) || byCreated(first, second));
    case 'priority':
      return copy.sort((first, second) => second.priority - first.priority || dueSortValue(first) - dueSortValue(second) || byCreated(first, second));
    case 'title':
      return copy.sort((first, second) => first.title.localeCompare(second.title) || byCreated(first, second));
    default:
      return copy.sort(byCreated);
  }
}

// ------------------------------------------------------------ smart lists --
/** Does an open reminder belong in this view? Completed ones are handled separately. */
export function belongsInScope(reminder, scope, today) {
  if (reminder.isHeading) return false; // headings only group a list, they are never reminders themselves
  if (isPinnedLater(reminder, today)) return false; // waiting for its day
  if (scope === 'all') return true;
  if (scope === 'today') return (Boolean(reminder.dueDate) && reminder.dueDate <= today) || isPinnedNow(reminder, today);
  if (scope === 'flagged') return reminder.flagged;
  if (isTagScope(scope)) return reminder.tags.includes(tagOf(scope));
  return reminder.listId === scope;
}

/** Counts shown next to each list: what is still to do, and how many are done. */
export function countReminders(reminders, now = new Date()) {
  const today = todayKey(now);
  const counts = { today: 0, all: 0, flagged: 0, completed: 0, byList: {}, byTag: {} };

  reminders.forEach((reminder) => {
    if (reminder.isHeading) return;
    if (reminder.completedAt) {
      counts.completed += 1;
      return;
    }
    if (isPinnedLater(reminder, today)) return; // not counted until its day
    counts.all += 1;
    counts.byList[reminder.listId] = (counts.byList[reminder.listId] ?? 0) + 1;
    if ((reminder.dueDate && reminder.dueDate <= today) || isPinnedNow(reminder, today)) counts.today += 1;
    if (reminder.flagged) counts.flagged += 1;
    reminder.tags.forEach((tag) => {
      counts.byTag[tag] = (counts.byTag[tag] ?? 0) + 1;
    });
  });

  return counts;
}

/**
 * The sections a list screen shows. Each section is { key, label, accent, rows } where a row is
 * { reminder, depth } and depth 1 means a subtask drawn under its parent.
 *
 * lingering holds ids that were just ticked: they stay in place for a moment so their
 * check off animation can finish before they slip away into Completed.
 */
/**
 * Turns the sections shown on screen into plain text, one item per line:
 *   item1
 *   item2
 * A heading becomes its own line with a blank line before it, and subtasks are indented two spaces.
 * @param {Array} sections  Result of buildSections
 * @param {boolean} includeCrossedOff  Keep ticked items (written with an "x" in front)
 * @returns {string}
 */
export function sectionsToText(sections, includeCrossedOff = false) {
  const blocks = sections.map((section) => {
    const lines = [];
    section.rows.forEach(({ reminder, depth }) => {
      if (reminder.completedAt && !includeCrossedOff) return;
      const mark = reminder.completedAt ? 'x ' : '';
      lines.push(`${'  '.repeat(depth ?? 0)}${mark}${reminder.title}`);
    });
    // Only user made headings get a title line, date groups in smart views do not
    if (section.headingId && lines.length > 0) lines.unshift(section.label);
    return lines.join('\n');
  });
  return blocks.filter(Boolean).join('\n\n');
}

export function buildSections({ reminders, headings = [], isSearching = false, scope, lists, sort, showCompleted, lingering, now = new Date() }) {
  const today = todayKey(now);
  const listById = new Map(lists.map((list) => [list.id, list]));
  // Crossed off reminders stay where they are, struck through, unless they are set to hide
  // showCompleted may be a boolean or a per-reminder check (each list decides for itself)
  const showsCrossedOff = typeof showCompleted === 'function' ? showCompleted : () => showCompleted;
  const stays = (reminder) => !reminder.completedAt || lingering.has(reminder.id) || showsCrossedOff(reminder);

  const row = (reminder) => ({ reminder, depth: 0 });

  // Completed: newest first, grouped by the day it was finished
  if (scope === 'completed') {
    const done = reminders.filter((reminder) => reminder.completedAt).sort((first, second) => second.completedAt - first.completedAt);
    const sections = [];
    done.forEach((reminder) => {
      const label = dayLabelOf(reminder.completedAt, now);
      const last = sections[sections.length - 1];
      if (last?.label === label) last.rows.push(row(reminder));
      else sections.push({ key: label, label, accent: null, rows: [row(reminder)] });
    });
    return sections;
  }

  const isRegularList = !isSmartScope(scope) && !isTagScope(scope);
  const open = reminders.filter((reminder) => stays(reminder) && belongsInScope(reminder, scope, today));

  if (isRegularList) {
    const visible = open;
    const visibleIds = new Set(visible.map((reminder) => reminder.id));
    const sorted = pinnedFirst(sortReminders(visible, sort), today);

    // A subtask sits under its parent. If the parent is hidden it stands on its own.
    const childrenOf = new Map();
    sorted.forEach((reminder) => {
      if (reminder.parentId && visibleIds.has(reminder.parentId)) {
        childrenOf.set(reminder.parentId, [...(childrenOf.get(reminder.parentId) ?? []), reminder]);
      }
    });
    const rows = [];
    sorted
      .filter((reminder) => !(reminder.parentId && visibleIds.has(reminder.parentId)))
      .forEach((reminder) => {
        rows.push(row(reminder));
        (childrenOf.get(reminder.id) ?? []).forEach((child) => rows.push({ reminder: child, depth: 1 }));
      });

    // Headings split the list: loose reminders first, then one section per heading in the order made
    const listHeadings = headings.filter((heading) => heading.listId === scope).sort((first, second) => first.createdAt - second.createdAt);
    const headingIds = new Set(listHeadings.map((heading) => heading.id));
    const isLoose = ({ reminder }) => !reminder.headingId || !headingIds.has(reminder.headingId);
    const sections = [{ key: 'open', label: '', accent: null, rows: rows.filter(isLoose) }];
    listHeadings.forEach((heading) => {
      sections.push({
        key: `heading-${heading.id}`,
        label: heading.title,
        accent: null,
        headingId: heading.id,
        rows: rows.filter(({ reminder }) => reminder.headingId === heading.id),
      });
    });

    // An empty heading stays so reminders can be added under it, except while searching
    const hasHeadings = listHeadings.length > 0;
    return sections.filter((section) => section.rows.length > 0 || (!isSearching && hasHeadings && (section.key === 'open' || section.headingId)));
  }

  // Smart lists and tags show everything flat, in due order
  const ordered = [...open].sort((first, second) => dueSortValue(first) - dueSortValue(second) || first.createdAt - second.createdAt);
  const sections = [];
  const push = (key, label, accent, reminder, icon = null) => {
    const last = sections[sections.length - 1];
    if (last?.key === key) last.rows.push(row(reminder));
    else sections.push({ key, label, accent, icon, rows: [row(reminder)] });
  };

  // Pinned reminders whose day has come sit in their own section at the very top
  ordered.filter((reminder) => isPinnedNow(reminder, today)).forEach((reminder) => push('pinned', 'Pinned', null, reminder));
  const unpinned = ordered.filter((reminder) => !isPinnedNow(reminder, today));

  if (scope === 'today') {
    unpinned.forEach((reminder) => (reminder.dueDate < today && !reminder.completedAt ? push('overdue', 'Overdue', null, reminder) : push('today', 'Today', null, reminder)));
  } else {
    // All, Flagged and tags are grouped by the list each reminder lives in
    const listOrder = lists.map((list) => list.id);
    const byList = [...unpinned].sort((first, second) => listOrder.indexOf(first.listId) - listOrder.indexOf(second.listId));
    byList.forEach((reminder) => {
      const list = listById.get(reminder.listId);
      push(reminder.listId, list?.name ?? 'Reminders', list?.color ?? null, reminder, list?.icon ?? null);
    });
  }

  // The All list also shows what is still waiting for its day, so nothing is ever out of reach
  if (scope === 'all') {
    const waiting = reminders
      .filter((reminder) => isPinnedLater(reminder, today))
      .sort((first, second) => first.pinOn.localeCompare(second.pinOn) || first.createdAt - second.createdAt);
    if (waiting.length > 0) {
      sections.push({ key: 'waiting', label: `Waiting for their day (${waiting.length})`, accent: null, icon: null, rows: waiting.map(row) });
    }
  }

  return sections;
}

/**
 * Would ticking this reminder clear everything left in the view? Used to decide when to throw
 * confetti. A lone reminder does not count: the party is for finishing a real list.
 */
export function wouldFinishScope(reminders, scope, id, now = new Date()) {
  if (scope === 'completed') return false;
  const today = todayKey(now);
  const stillOpen = reminders.filter((reminder) => !reminder.completedAt && belongsInScope(reminder, scope, today));
  if (!stillOpen.some((reminder) => reminder.id === id) || stillOpen.length > 1) return false;

  const isRegularList = !isSmartScope(scope) && !isTagScope(scope);
  if (isRegularList) return reminders.filter((reminder) => reminder.listId === scope).length >= 2;

  // For smart lists, finishing the last one counts once something else was ticked off today too
  const doneToday = reminders.filter((reminder) => reminder.completedAt && dayLabelOf(reminder.completedAt, now) === 'Today').length;
  return doneToday >= 1;
}
