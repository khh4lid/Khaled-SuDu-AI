import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    // node:sqlite still prints an "experimental" warning on Node 22.
    execArgv: ['--disable-warning=ExperimentalWarning'],
    coverage: { include: ['src/**/*.ts'], reporter: ['text'] },
  },
});
