import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';

const rootEl = document.getElementById('root');
if (!rootEl) throw new Error('Missing #root element');
createRoot(rootEl).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);

// Offline shell: cache the app so it still opens with no network.
// Never register on a dev host — a cache-first worker there serves stale JS
// after edits. Registration failures are non-fatal.
const isDevHost = ['localhost', '127.0.0.1', '::1'].includes(window.location.hostname) && window.location.port !== '8787';
if ('serviceWorker' in navigator && !isDevHost) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      /* offline cache unavailable — app still works online */
    });
  });
}
