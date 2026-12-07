// Small preferences live in localStorage, which can be blocked (private browsing,
// strict settings), so every call is guarded. The notes themselves live in db.js.

export function readStored(key, fallbackValue) {
  try {
    const rawValue = window.localStorage.getItem(key);
    return rawValue ? JSON.parse(rawValue) : fallbackValue;
  } catch {
    return fallbackValue;
  }
}

export function writeStored(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Nothing to do: preferences simply will not persist
  }
}
