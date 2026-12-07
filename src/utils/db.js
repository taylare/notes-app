// Reminders live in IndexedDB rather than localStorage, because it has far more room
// than localStorage's 5MB. If IndexedDB is blocked we fall back to
// localStorage so the app still works, just with less room.

const DATABASE_NAME = 'cute-reminders';
const STORE_NAME = 'keyval';
const STATE_KEY = 'state';
const FALLBACK_KEY = 'reminders:state';

function openDatabase() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) {
      reject(new Error('IndexedDB is not available'));
      return;
    }
    const request = window.indexedDB.open(DATABASE_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE_NAME);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function runRequest(mode, makeRequest) {
  return openDatabase().then(
    (database) =>
      new Promise((resolve, reject) => {
        const transaction = database.transaction(STORE_NAME, mode);
        const request = makeRequest(transaction.objectStore(STORE_NAME));
        transaction.oncomplete = () => {
          database.close();
          resolve(request.result);
        };
        transaction.onerror = () => reject(transaction.error);
        transaction.onabort = () => reject(transaction.error);
      }),
  );
}

/** Returns the saved state, or null when nothing has been saved yet. */
export async function loadState() {
  try {
    const saved = await runRequest('readonly', (store) => store.get(STATE_KEY));
    return saved ?? null;
  } catch {
    try {
      const raw = window.localStorage.getItem(FALLBACK_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }
}

/** Resolves true when the state was saved, false when the browser refused. */
export async function saveState(state) {
  try {
    await runRequest('readwrite', (store) => store.put(state, STATE_KEY));
    return true;
  } catch {
    try {
      window.localStorage.setItem(FALLBACK_KEY, JSON.stringify(state));
      return true;
    } catch {
      return false;
    }
  }
}

/**
 * Asks the browser to keep this app's data permanently, so it is not cleared when the device runs
 * low on space. Installed home screen apps are usually granted this straight away.
 * Resolves true when storage is now protected.
 */
export async function requestPersistentStorage() {
  try {
    if (!navigator.storage?.persist) return false;
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}
