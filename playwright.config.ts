import { existsSync } from 'node:fs';
import { defineConfig, devices } from '@playwright/test';

// The test account (E2E_EMAIL, E2E_PASSWORD) lives only in .env.local, never in the code.
// Node's built-in loader is used, so no extra package is needed.
// These names must NOT start with VITE_, or Vite would put them into the browser bundle.
if (existsSync('.env.local')) process.loadEnvFile('.env.local');

const BASE_URL = 'http://localhost:5175';

/**
 * End-to-end tests against the app running locally.
 * Files are named *.e2e.ts so Vitest (`npm test`) does not pick them up.
 * See https://playwright.dev/docs/test-configuration.
 */
export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.e2e.ts',
  // The tests change the same account's sign-up, so they must not run at the same time.
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: 'html',
  use: {
    baseURL: BASE_URL,
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  // Uses the app if it is already running on port 5175, otherwise starts it.
  webServer: {
    command: 'npm run dev -- --port 5175 --strictPort',
    url: BASE_URL,
    reuseExistingServer: true,
  },
});
