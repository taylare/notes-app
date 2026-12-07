/** A unique id for notes and folders. */
export function createId() {
  if (window.crypto?.randomUUID) return window.crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** A short buzz on phones that support it, used when something gets checked off. */
export function buzz(milliseconds = 12) {
  try {
    window.navigator.vibrate?.(milliseconds);
  } catch {
    // Not every browser allows vibration
  }
}
