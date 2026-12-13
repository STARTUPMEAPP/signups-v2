/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    // Two real pages, so /organizer works on Vercel without extra settings.
    rollupOptions: {
      input: {
        main: 'index.html',
        organizer: 'organizer/index.html',
      },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
  },
});
