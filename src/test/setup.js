import { afterEach, beforeEach, vi } from 'vitest';
import { cleanup } from '@testing-library/react';

// Aucun test ne doit toucher le vrai proxy domotique : on simule un serveur
// absent. Les services testés en mode simulé retombent sur leurs valeurs locales.
beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve({ ok: false, status: 503, json: async () => ({}) }))
  );
  // Les synchros « fire-and-forget » échouent volontairement en mode simulé.
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
