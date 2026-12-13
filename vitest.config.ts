import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test-setup.ts'],
    // Server-side proxy tests run in Node (no DOM needed).
    environmentMatchGlobs: [['api/**/*.test.mjs', 'node']],
    include: ['src/**/*.test.{ts,tsx}', 'api/**/*.test.mjs'],
  },
});
