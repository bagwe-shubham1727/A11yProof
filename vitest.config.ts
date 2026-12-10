import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    setupFiles: ['test/setup.ts'],
    // Pure logic only: no browser, no network, no API key. Fail fast on hangs.
    testTimeout: 5_000,
  },
});
