import { fileURLToPath } from 'node:url';
import vue from '@vitejs/plugin-vue';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

const inRepository = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig(({ mode }) => {
  // The API's own settings decide its port, so changing it in backend/.env is enough.
  const { PORT = '4100' } = loadEnv(mode, inRepository('../backend'), 'PORT');

  return {
    plugins: [vue()],
    // `@shared` needs no alias here: those files hold only types, which are gone before Vite looks.
    resolve: { alias: { '@': inRepository('./src') } },
    // Inlined fonts would be refused by the API's content security policy, which allows only files.
    build: { assetsInlineLimit: 0 },
    server: { proxy: { '/api': `http://localhost:${PORT}` } },
    test: {
      environment: 'jsdom',
      include: ['tests/**/*.test.ts'],
      restoreMocks: true,
      coverage: { include: ['src/**/*.{ts,vue}'], reporter: ['text'] },
    },
  };
});
