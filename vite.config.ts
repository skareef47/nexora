import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    // Dev-only: forward /api/gemini to the local proxy so the browser stays
    // same-origin and the strict CSP (connect-src 'self') allows the call.
    proxy: {
      '/api/gemini': 'http://localhost:8787',
      '/api/damage': 'http://localhost:8787',
      '/api/sync': 'http://localhost:8787',
    },
  },
});
