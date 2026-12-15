import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// Configuration de test isolée : pas de PWA ni de HTTPS local (inutiles et
// lents en CI), mais le plugin React pour transformer les fichiers JSX.
export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    // Les parcours Playwright (e2e/) ont leur propre lanceur (`npm run test:e2e`).
    include: ['src/**/*.{test,spec}.{js,jsx}', 'server/**/*.test.js'],
    setupFiles: ['./src/test/setup.js'],
    restoreMocks: true,
    clearMocks: true,
  },
});
