import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  outputDir: 'test-results',
  fullyParallel: true,
  workers: process.env.CI ? 2 : 7,
  timeout: 30_000,
  reporter: 'list',
  use: { baseURL: 'http://localhost:4174', serviceWorkers: 'block', actionTimeout: 5000, channel: 'msedge', locale: 'he-IL' },
  webServer: { command: 'npx vite build && npx vite preview --port 4174 --strictPort', url: 'http://localhost:4174', reuseExistingServer: false },
});
