import { useCallback, useState } from 'react';
import { readStored, writeStored } from '../utils/storage.js';

const STORAGE_KEY = 'notes:prefs';

const DEFAULT_PREFS = {
  sky: 'auto', // auto follows the clock, or pick one of SKIES
  sort: 'edited', // edited | created | title
  startStyle: 'title', // what a new note's first line looks like
  sortChecked: false, // move ticked items to the bottom of their list
  critters: true,
  view: 'list', // list | gallery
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
