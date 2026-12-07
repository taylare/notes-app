// Date labels in the style of the Apple Notes list: Today, Yesterday, Previous 7 Days, then months and years.

const DAY_MS = 24 * 60 * 60 * 1000;

function startOfDay(timestamp) {
  const date = new Date(timestamp);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

/** The heading a note belongs under, relative to now. */
export function dateBucket(timestamp, now = Date.now()) {
  const dayStart = startOfDay(now);
  const age = dayStart - startOfDay(timestamp);

  if (age <= 0) return 'Today';
  if (age <= DAY_MS) return 'Yesterday';
  if (age <= 7 * DAY_MS) return 'Previous 7 Days';
  if (age <= 30 * DAY_MS) return 'Previous 30 Days';

  const date = new Date(timestamp);
  if (date.getFullYear() === new Date(now).getFullYear()) {
    return date.toLocaleDateString(undefined, { month: 'long' });
  }
  return String(date.getFullYear());
}

/** Splits already sorted notes into pinned plus date sections, keeping their order. */
export function groupNotes(notes, sortKey, now = Date.now()) {
  const groups = [];
  const pinned = notes.filter((note) => note.pinned);
  const others = notes.filter((note) => !note.pinned);

  if (pinned.length) groups.push({ label: 'Pinned', notes: pinned });

  // Sorting by title reads better as one alphabetical block than split by date
  if (sortKey === 'title') {
    if (others.length) groups.push({ label: pinned.length ? 'Notes' : '', notes: others });
    return groups;
  }

  const dateField = sortKey === 'created' ? 'createdAt' : 'updatedAt';
  others.forEach((note) => {
    const label = dateBucket(note[dateField], now);
    const current = groups[groups.length - 1];
    if (current && current.label === label) current.notes.push(note);
    else groups.push({ label, notes: [note] });
  });
  return groups;
}

export function sortNotes(notes, sortKey) {
  const sorted = [...notes];
  if (sortKey === 'title') {
    return sorted.sort((first, second) => first.meta.title.localeCompare(second.meta.title, undefined, { sensitivity: 'base' }));
  }
  const dateField = sortKey === 'created' ? 'createdAt' : 'updatedAt';
  return sorted.sort((first, second) => second[dateField] - first[dateField]);
}

/** Short stamp on a list row: the time today, the weekday this week, otherwise the date. */
export function shortStamp(timestamp, now = Date.now()) {
  const age = startOfDay(now) - startOfDay(timestamp);
  const date = new Date(timestamp);

  if (age <= 0) return date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  if (age <= DAY_MS) return 'Yesterday';
  if (age <= 6 * DAY_MS) return date.toLocaleDateString(undefined, { weekday: 'long' });
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: '2-digit' });
}

/** The line above a note: "7 December 2026 at 12:48 pm". */
export function longStamp(timestamp) {
  return new Date(timestamp).toLocaleString(undefined, { dateStyle: 'long', timeStyle: 'short' });
}

/** How many whole days are left before a deleted note is gone for good. */
export function daysUntilPurge(deletedAt, retentionDays, now = Date.now()) {
  const elapsedDays = Math.floor((now - deletedAt) / DAY_MS);
  return Math.max(0, retentionDays - elapsedDays);
}
