import { useCallback, useState } from 'react';
import { readStored, writeStored } from '../utils/storage.js';

const STORAGE_KEY = 'reminders:prefs';

const DEFAULT_PREFS = {
  sky: 'auto', // auto follows the clock, or pick one of SKIES
  sort: 'created', // created | due | priority | title
  showCrossedOff: true, // default for lists that have not chosen: crossed off items stay, struck through
  crossedOffByList: {}, // per-list override of showCrossedOff, keyed by list id
  critters: true,
  alerts: false, // ping at the due time while the app is open
};

/** Settings that stick between visits. Each change is saved straight away. */
export default function usePrefs() {
  const [prefs, setPrefs] = useState(() => ({ ...DEFAULT_PREFS, ...readStored(STORAGE_KEY, {}) }));

  const setPref = useCallback((key, value) => {
    setPrefs((current) => {
      const next = { ...current, [key]: value };
      writeStored(STORAGE_KEY, next);
      return next;
    });
  }, []);

  return [prefs, setPref];
}
