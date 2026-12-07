// Date helpers for reminders. A due date is stored as a plain calendar string ('2026-12-07')
// and a due time as 'HH:MM', both in local time, so they never shift when the phone changes
// time zone or the clocks go back.

const DAY_MS = 24 * 60 * 60 * 1000;
const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MAX_REPEAT_STEPS = 400; // stops a mistake from looping forever when catching a repeat up to today

export const pad = (value) => String(value).padStart(2, '0');

/** 'YYYY-MM-DD' for a Date, using the local calendar. */
export function toDateKey(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Local midnight for a 'YYYY-MM-DD' key. */
export function fromDateKey(key) {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export const todayKey = (now = new Date()) => toDateKey(now);

export function addDays(key, days) {
  const date = fromDateKey(key);
  date.setDate(date.getDate() + days);
  return toDateKey(date);
}

/** Whole days from one key to another. Rounding keeps daylight saving shifts from breaking it. */
export function daysBetween(fromKey, toKey) {
  return Math.round((fromDateKey(toKey) - fromDateKey(fromKey)) / DAY_MS);
}

/** '17:30' becomes '5:30 PM'. */
export function formatTime(time) {
  const [hours, minutes] = time.split(':').map(Number);
  const suffix = hours >= 12 ? 'PM' : 'AM';
  const twelveHour = hours % 12 === 0 ? 12 : hours % 12;
  return `${twelveHour}:${pad(minutes)} ${suffix}`;
}

/** The moment a reminder is due. A reminder with no time counts as due at the end of its day. */
export function dueMoment(dueDate, dueTime) {
  const date = fromDateKey(dueDate);
  if (dueTime) {
    const [hours, minutes] = dueTime.split(':').map(Number);
    date.setHours(hours, minutes, 0, 0);
  } else {
    date.setHours(23, 59, 59, 999);
  }
  return date;
}

/** True once the due date has passed, or the due time has passed today. */
export function isOverdue(reminder, now = new Date()) {
  if (reminder.completedAt || !reminder.dueDate) return false;
  return dueMoment(reminder.dueDate, reminder.dueTime) < now;
}

/** "Today, 5:00 PM", "Tomorrow", "Fri 9:00 AM", "Mon 14 Dec" and so on. */
export function formatDue(dueDate, dueTime, now = new Date()) {
  const today = todayKey(now);
  const offset = daysBetween(today, dueDate);
  let dayText;

  if (offset === 0) dayText = 'Today';
  else if (offset === 1) dayText = 'Tomorrow';
  else if (offset === -1) dayText = 'Yesterday';
  else if (offset > 1 && offset < 7) dayText = WEEKDAY_NAMES[fromDateKey(dueDate).getDay()].slice(0, 3);
  else {
    const date = fromDateKey(dueDate);
    const showYear = date.getFullYear() !== now.getFullYear();
    dayText = date.toLocaleDateString('en-AU', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      ...(showYear ? { year: 'numeric' } : {}),
    });
  }

  return dueTime ? `${dayText}, ${formatTime(dueTime)}` : dayText;
}

/** The heading a reminder sits under in the Scheduled list. */
export function scheduledGroupLabel(dueDate, now = new Date()) {
  const offset = daysBetween(todayKey(now), dueDate);
  if (offset < 0) return 'Overdue';
  if (offset === 0) return 'Today';
  if (offset === 1) return 'Tomorrow';
  if (offset < 7) return WEEKDAY_NAMES[fromDateKey(dueDate).getDay()];
  const date = fromDateKey(dueDate);
  const showYear = date.getFullYear() !== now.getFullYear();
  return date.toLocaleDateString('en-AU', { month: 'long', ...(showYear ? { year: 'numeric' } : {}) });
}

/** "Today", "Yesterday" or the date, for the Completed list. */
export function dayLabelOf(timestamp, now = new Date()) {
  const key = toDateKey(new Date(timestamp));
  const offset = daysBetween(todayKey(now), key);
  if (offset === 0) return 'Today';
  if (offset === -1) return 'Yesterday';
  return fromDateKey(key).toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short' });
}

// ------------------------------------------------------------------ repeats --
export const REPEATS = [
  { value: 'none', label: 'Never' },
  { value: 'daily', label: 'Every day' },
  { value: 'weekdays', label: 'Weekdays' },
  { value: 'weekly', label: 'Every week' },
  { value: 'biweekly', label: 'Every 2 weeks' },
  { value: 'monthly', label: 'Every month' },
  { value: 'quarterly', label: 'Every 3 months' },
  { value: 'biannual', label: 'Every 6 months' },
  { value: 'yearly', label: 'Every year' },
];

const MONTHS_PER_REPEAT = { monthly: 1, quarterly: 3, biannual: 6, yearly: 12 };

/** Adds whole months, clamping to the last day so 31 Jan plus a month is 28 Feb (not 3 Mar). */
function addMonths(key, months) {
  const date = fromDateKey(key);
  const dayOfMonth = date.getDate();
  date.setDate(1);
  date.setMonth(date.getMonth() + months);
  const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  date.setDate(Math.min(dayOfMonth, lastDay));
  return toDateKey(date);
}

/** The next date after this one for a repeat rule. */
export function nextDueDate(dueDate, repeat) {
  switch (repeat) {
    case 'daily':
      return addDays(dueDate, 1);
    case 'weekdays': {
      let next = addDays(dueDate, 1);
      // Saturday is 6 and Sunday is 0, so skip those
      while ([0, 6].includes(fromDateKey(next).getDay())) next = addDays(next, 1);
      return next;
    }
    case 'weekly':
      return addDays(dueDate, 7);
    case 'biweekly':
      return addDays(dueDate, 14);
    default:
      return addMonths(dueDate, MONTHS_PER_REPEAT[repeat] ?? 0);
  }
}

/** One step forward, then more steps if needed so a long overdue repeat lands on today or later. */
export function nextOccurrence(dueDate, repeat, now = new Date()) {
  const today = todayKey(now);
  let next = nextDueDate(dueDate, repeat);
  for (let step = 0; step < MAX_REPEAT_STEPS && next < today; step += 1) {
    next = nextDueDate(next, repeat);
  }
  return next;
}

export const repeatLabel = (repeat) => REPEATS.find((entry) => entry.value === repeat)?.label ?? '';
