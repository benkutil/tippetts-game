import { defineConfig } from '@playwright/test';

const baseURL = 'http://127.0.0.1:5174';

export default defineConfig({
  testDir: './test',
  testMatch: '*.browser.js',
  use: {
    baseURL,
    launchOptions: { args: ['--enable-unsafe-swiftshader'] },
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'npm run dev -- --port 5174 --mode browser-test',
    url: baseURL,
    reuseExistingServer: false,
  },
});
