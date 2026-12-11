import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  timeout: 30000,
  globalTimeout: 150000,
  expect: {
    timeout: 8000,
  },
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:5055',
    channel: 'chrome',
    headless: true,
    actionTimeout: 8000,
    navigationTimeout: 10000,
    screenshot: 'only-on-failure',
    trace: 'off',
  },
});
