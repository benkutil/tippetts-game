import { defineConfig } from 'vite';

export default defineConfig(({ mode }) => ({
  // Browser tests can run while the interactive dev server is open.
  cacheDir: mode === 'browser-test' ? 'node_modules/.vite-browser-test' : undefined,
}));
