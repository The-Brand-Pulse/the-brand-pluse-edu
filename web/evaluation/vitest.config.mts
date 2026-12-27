import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({ resolve: { alias: { '@': fileURLToPath(new URL('..', import.meta.url)) } }, test: { include: ['evaluation/evaluate.test.ts'], testTimeout: 3_600_000, disableConsoleIntercept: true, silent: false } });
