import { defineConfig } from '@playwright/test';

// ENGINE=webkit runs everything in the engine of Safari, which is what every browser on an iPhone or an iPad uses (npx playwright install webkit).
export default defineConfig({
  testDir: 'e2e',
  outputDir: 'test-results',
  fullyParallel: true,
  workers: process.env.CI ? 2 : 7,
  timeout: 60_000,
  reporter: 'list',
  // Seven browsers that open together hold each other up for more than five seconds, before the app has done anything.
  use: { baseURL: 'http://localhost:4174', serviceWorkers: 'block', actionTimeout: 15_000, locale: 'he-IL', ...(process.env.ENGINE === 'webkit' ? { browserName: 'webkit' } : { channel: 'msedge' }) },
  webServer: { command: 'npx vite build --mode test && npx vite preview --port 4174 --strictPort', url: 'http://localhost:4174', reuseExistingServer: false },
});
