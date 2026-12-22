import { defineConfig, devices } from '@playwright/test';

const PORT = 4199;

/** Runs the production build in the Chrome that is already installed, on a fresh in-memory database. */
export default defineConfig({
  testDir: 'e2e',
  workers: 1, // The tests share one database, so they take turns.
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  use: {
    ...devices['Desktop Chrome'],
    channel: 'chrome',
    baseURL: `http://localhost:${PORT}`,
    locale: 'en-GB',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'npm run build && npm start',
    url: `http://localhost:${PORT}/api/health`,
    env: { PORT: String(PORT), DATABASE_FILE: ':memory:' },
  },
});
