import { defineConfig, devices } from '@playwright/test';
import { getReleaseConfig } from './release.config.mjs';

const { base } = getReleaseConfig();
const origin = 'http://127.0.0.1:4371';
const baseURL = new URL(base.replace(/\/$/, '') + '/', origin).href;

export default defineConfig({
  testDir: './tests',
  reporter: 'list',
  use: { baseURL, trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 4371 --strictPort',
    url: baseURL,
    reuseExistingServer: false,
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
    { name: 'mobile-webkit', use: { ...devices['iPhone 13'] } },
  ],
});
