import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/nunito/wght.css';
import '@fontsource/cinzel/600.css';
import '@fontsource/cinzel/700.css';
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
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // The app works fine without it, just not offline
    });
  });
}
