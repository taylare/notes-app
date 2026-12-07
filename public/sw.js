// Offline support. The app has no server, so once the files are saved it works completely offline.
// The build fills in BUILD_ID and PRECACHE_FILES (every file of the app), so the whole app is saved
// the first time it opens, and a new deploy gets a fresh cache.
const CACHE_NAME = 'reminders-__BUILD_ID__';
const PRECACHE_FILES = "__PRECACHE_FILES__";
// In dev the placeholders are not replaced, so the list is a string and nothing is saved
const SHELL_FILES = Array.isArray(PRECACHE_FILES) ? PRECACHE_FILES : [];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_FILES)));
  self.skipWaiting();
});

// Old caches from earlier versions are removed so they never serve stale files
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((name) => name !== CACHE_NAME).map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  // Pages go to the network first so a new deploy shows up straight away,
  // and fall back to the saved copy when there is no connection
  if (request.mode === 'navigate') {
    event.respondWith(
      // no-cache skips the browser's own saved copy, so a fresh deploy is never hidden for minutes
      fetch(request, { cache: 'no-cache' })
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put('./', copy));
          return response;
        })
        // Offline: any address of the app (including ?new=1) opens the saved page
        .catch(() => caches.match('./', { ignoreSearch: true, ignoreVary: true })),
    );
    return;
  }

  // Everything else (the build gives each file a unique hashed name) is safe to serve from the cache
  event.respondWith(
    // ignoreVary: a saved copy still counts even if the server's Vary header differs between requests
    caches.match(request, { ignoreVary: true }).then(
      (saved) =>
        saved ||
        fetch(request).then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        }),
    ),
  );
});

// Tapping an alert brings the app to the front, or opens it if it was closed
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      const open = windows[0];
      if (open) return open.focus();
      return self.clients.openWindow('./');
    }),
  );
});
