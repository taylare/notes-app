import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/bricolage-grotesque/wght.css';
import App from './App.jsx';
import '../styles/base.css';
import '../styles/backdrop.css';
import '../styles/effects.css';
import '../styles/cards.css';
import '../styles/stage.css';
import '../styles/panes.css';
import '../styles/reminders.css';
import '../styles/sheets.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Offline support, only in the real build so the dev server never serves stale files
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  // If a new version takes over while the app is open, reload once so the new look shows straight away
  // (not on the very first visit, when there was no older version to replace)
  const hadController = Boolean(navigator.serviceWorker.controller);
  let isReloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || isReloading) return;
    isReloading = true;
    window.location.reload();
  });

  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('./sw.js')
      .then((registration) => registration.update()) // look for a new version every time the app opens
      .catch(() => {
        // The app works fine without it, just not offline
      });
  });
}
