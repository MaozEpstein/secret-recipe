import { defineConfig } from '@playwright/test';

// ENGINE=webkit runs everything in the engine of Safari, which is what every browser on an iPhone or an iPad uses (npx playwright install webkit).
export default defineConfig({
  testDir: 'e2e',
  outputDir: 'test-results',
  fullyParallel: true,
  workers: process.env.CI ? 2 : 7,
  timeout: 60_000,
  reporter: 'list',
  use: { baseURL: 'http://localhost:4174', serviceWorkers: 'block', actionTimeout: 5000, locale: 'he-IL', ...(process.env.ENGINE === 'webkit' ? { browserName: 'webkit' } : { channel: 'msedge' }) },
  webServer: { command: 'npx vite build --mode test && npx vite preview --port 4174 --strictPort', url: 'http://localhost:4174', reuseExistingServer: false },
});
