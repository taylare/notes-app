// Quick add: type "Call mum tomorrow 5pm #family !!" and the date, time, tag and priority
// are picked out of the sentence, leaving "Call mum" as the title.

import { addDays, pad, toDateKey, todayKey } from './dates.js';

const WEEKDAY_WORDS = {
  sun: 0, sunday: 0,
  mon: 1, monday: 1,
  tue: 2, tues: 2, tuesday: 2,
  wed: 3, weds: 3, wednesday: 3,
  thu: 4, thur: 4, thurs: 4, thursday: 4,
  fri: 5, friday: 5,
  sat: 6, saturday: 6,
};

const TONIGHT_TIME = '19:00';
const NOON_TIME = '12:00';

/** The next date that falls on a weekday. Today does not count, so "monday" on a Monday means next week. */
function nextWeekday(targetDay, now) {
  const today = todayKey(now);
  for (let offset = 1; offset <= 7; offset += 1) {
    const candidate = addDays(today, offset);
    const [year, month, day] = candidate.split('-').map(Number);
    if (new Date(year, month - 1, day).getDay() === targetDay) return candidate;
  }
  return today;
}

/** Turns "5", "pm" or "17", "30" into 'HH:MM'. Returns null for impossible times. */
function toTime(hourText, minuteText, meridiem) {
  let hours = Number(hourText);
  const minutes = minuteText ? Number(minuteText) : 0;
  if (meridiem) {
    if (hours < 1 || hours > 12) return null;
    if (meridiem === 'pm' && hours < 12) hours += 12;
    if (meridiem === 'am' && hours === 12) hours = 0;
  }
  if (hours > 23 || minutes > 59) return null;
  return `${pad(hours)}:${pad(minutes)}`;
}

/**
 * Reads a sentence. Only words that clearly mean a date, time, tag or priority are taken out,
 * so "Buy 2 apples" stays exactly as typed.
 */
export function parseQuickAdd(input, now = new Date()) {
  const original = input.trim();
  const result = { title: original, dueDate: null, dueTime: null, priority: 0, tags: [] };
  if (!original) return result;

  // Padding with spaces lets every pattern require a space on both sides
  let text = ` ${original} `;

  text = text.replace(/\s#([\p{L}\p{N}_-]+)(?=\s)/gu, (match, tag) => {
    result.tags.push(tag.toLowerCase());
    return ' ';
  });

  text = text.replace(/\s(!{1,3})(?=\s)/g, (match, bangs) => {
    result.priority = bangs.length;
    return ' ';
  });

  // Times: "5pm", "5:30 pm", "at 17:30", "noon"
  text = text.replace(/\s(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s?(am|pm)(?=\s)/i, (match, hours, minutes, meridiem) => {
    const time = toTime(hours, minutes, meridiem.toLowerCase());
    if (!time) return match;
    result.dueTime = time;
    return ' ';
  });
  if (!result.dueTime) {
    text = text.replace(/\s(?:at\s+)?(\d{1,2}):(\d{2})(?=\s)/, (match, hours, minutes) => {
      const time = toTime(hours, minutes, null);
      if (!time) return match;
      result.dueTime = time;
      return ' ';
    });
  }
  if (!result.dueTime) {
    text = text.replace(/\s(?:at\s+)?noon(?=\s)/i, () => {
      result.dueTime = NOON_TIME;
      return ' ';
    });
  }

  // Dates: "today", "tonight", "tomorrow", "monday", "next friday"
  text = text.replace(/\s(?:on\s+|this\s+|next\s+)?([a-z]+)(?=\s)/gi, (match, word) => {
    if (result.dueDate) return match;
    const lower = word.toLowerCase();

    if (lower === 'today') {
      result.dueDate = todayKey(now);
    } else if (lower === 'tonight') {
      result.dueDate = todayKey(now);
      result.dueTime ??= TONIGHT_TIME;
    } else if (lower === 'tomorrow' || lower === 'tmrw') {
      result.dueDate = addDays(todayKey(now), 1);
    } else if (lower in WEEKDAY_WORDS) {
      result.dueDate = nextWeekday(WEEKDAY_WORDS[lower], now);
    } else {
      return match;
    }
    return ' ';
  });

  // A time with no day means the next time that clock shows: later today, or tomorrow
  if (result.dueTime && !result.dueDate) {
    const [hours, minutes] = result.dueTime.split(':').map(Number);
    const moment = new Date(now);
    moment.setHours(hours, minutes, 0, 0);
    result.dueDate = moment > now ? todayKey(now) : toDateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
  }

  const title = text.replace(/\s+/g, ' ').trim();
  if (!title) {
    // Something like just "tomorrow" is the title, not a date with nothing to remind about
    return { title: original, dueDate: null, dueTime: null, priority: 0, tags: [] };
  }

  result.title = title;
  return result;
}

// Bullets, checkboxes and numbering that Notes (or any app) puts in front of each copied line
const LIST_MARKER = /^\s*(?:[-*•◦▪‣☐☑✓✔○●]|\[[ xX]?\]|\d+[.)])\s+(?:\[[ xX]?\]\s+)?/;

/**
 * Splits pasted text into one parsed reminder per line, so a checklist copied from the Notes app
 * becomes a list of reminders. Returns an empty array when the text is a single line, so the
 * caller can let a normal paste through. Each line still understands "tomorrow 5pm #tag !!".
 */
export function parsePastedList(text, now = new Date()) {
  const lines = String(text)
    .split(/\r?\n/)
    .map((line) => line.replace(LIST_MARKER, '').trim())
    .filter(Boolean);
  if (lines.length < 2) return [];
  return lines.map((line) => parseQuickAdd(line.slice(0, 200), now)).filter((parsed) => parsed.title);
}
