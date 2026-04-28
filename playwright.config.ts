import { defineConfig } from '@playwright/test';
import { BASE_URL, REQUEST_TIMEOUT, AUTH_STATE_PATH } from './utils/env';

export default defineConfig({
  testDir: './tests',
  timeout: REQUEST_TIMEOUT,
  fullyParallel: true,
  forbidOnly: !!process.env['CI'],
  retries: process.env['CI'] ? 1 : 0,
  workers: process.env['CI'] ? 4 : undefined,

  reporter: [
    ['list'],
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
  ],

  projects: [
    {
      name: 'setup',
      testDir: './fixtures',
      testMatch: /auth\.setup\.ts/,
    },
    {
      name: 'api-tests',
      testDir: './tests',
      dependencies: ['setup'],
      use: {
        baseURL: BASE_URL,
        storageState: AUTH_STATE_PATH,
      },
    },
  ],
});
