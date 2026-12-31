import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { api } from './pwa/api.ts';
import { recipeShas, serviceWorker } from './pwa/plugin.ts';
import vercel from './vercel.json' with { type: 'json' };

const headers = Object.fromEntries(vercel.headers.find(h => h.source === '/(.*)')!.headers.map(h => [h.key, h.value]));

export default defineConfig({
  plugins: [react(), recipeShas(), serviceWorker(), api()],
  // The built app is tested under the same rules it is published with.
  preview: { headers },
  // Some tests build thousands of improvised recipes, and a busy computer may take its time.
  test: { include: ['src/**/*.test.ts'], testTimeout: 30_000 },
});
