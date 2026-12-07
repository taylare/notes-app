// Alerts for due reminders. A web app cannot be woken once it is closed (that needs a push
// server), so these fire while the app is open or running in the background.

export const canNotify = () => typeof window !== 'undefined' && 'Notification' in window;

export const notificationPermission = () => (canNotify() ? Notification.permission : 'denied');

/** Asks the browser for permission. Resolves with 'granted', 'denied' or 'default'. */
export async function requestNotificationPermission() {
  if (!canNotify()) return 'denied';
  try {
    return await Notification.requestPermission();
  } catch {
    return 'denied';
  }
}

/** Shows a notification through the service worker (needed on Android), or directly as a fallback. */
export async function showNotification(title, body, tag) {
  if (notificationPermission() !== 'granted') return;
  const options = { body, tag, icon: './icon-192.png', badge: './icon-192.png' };
  try {
    const registration = await navigator.serviceWorker?.getRegistration();
    if (registration?.showNotification) {
      await registration.showNotification(title, options);
      return;
    }
    new Notification(title, options);
  } catch {
    // Some browsers refuse. The in app toast still shows.
  }
}

/** The number on the home screen icon, where the browser supports it. */
export function setBadge(count) {
  try {
    if (count > 0) navigator.setAppBadge?.(count);
    else navigator.clearAppBadge?.();
  } catch {
    // Not supported here, and nothing depends on it
  }
}
