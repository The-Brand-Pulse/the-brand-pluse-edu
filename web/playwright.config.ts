import { defineConfig } from '@playwright/test';

/** Runs the built website with its API, a fresh local database and a pretend Ollama. Build first with NEXT_PUBLIC_RESUME_INTELLIGENCE=on. */
export default defineConfig({
  testDir: 'tests/e2e', fullyParallel: true, workers: 2, timeout: 60_000, retries: 0, reporter: 'list',
  use: { baseURL: 'http://localhost:8790', actionTimeout: 10_000 },
  webServer: [
    { command: 'node tests/fake-ollama.mjs 11999', url: 'http://127.0.0.1:11999/api/tags', reuseExistingServer: false },
    { command: 'node tests/e2e/server.mjs', url: 'http://localhost:8790/api/session', timeout: 90_000, reuseExistingServer: false },
  ],
});
