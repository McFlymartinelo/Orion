import { defineConfig, devices } from '@playwright/test';

// Tests E2E des parcours tablette (1280×800, tactile) et téléphone (390×844).
// Le serveur API n'est pas lancé : l'application retombe sur son mode simulé.
export default defineConfig({
  testDir: './e2e',
  timeout: 45_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: [['list']],
  use: {
    baseURL: 'https://localhost:5199',
    ignoreHTTPSErrors: true,
    // Utilise le Chrome installé (le binaire headless-shell de Playwright peut
    // être bloqué par une stratégie de contrôle d'application Windows).
    channel: process.env.PLAYWRIGHT_CHANNEL || 'chrome',
    serviceWorkers: 'block',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'tablette',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1280, height: 800 },
        hasTouch: true,
      },
    },
    {
      name: 'telephone',
      use: {
        ...devices['Pixel 7'],
        viewport: { width: 390, height: 844 },
      },
    },
  ],
  webServer: {
    command: 'npm run dev:ui -- --port 5199 --strictPort',
    url: 'https://localhost:5199',
    ignoreHTTPSErrors: true,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
