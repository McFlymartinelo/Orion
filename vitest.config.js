import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// Configuration de test isolée : pas de PWA ni de HTTPS local (inutiles et
// lents en CI), mais le plugin React pour transformer les fichiers JSX.
export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.js'],
    restoreMocks: true,
    clearMocks: true,
  },
});
