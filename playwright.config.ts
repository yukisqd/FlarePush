import { defineConfig, devices } from '@playwright/test';

/**
 * E2E for the operator loops that unit/integration tests cannot observe:
 * what the browser actually renders (UTC sendAt, cancel, topic vs all-devices,
 * masked tokens).
 *
 * Ports are dedicated to E2E (3101 API / 3100 web) so a developer's running
 * `bun run dev:api` / `dev:web` on 3001/3000 is never depended on or clobbered.
 *
 * No real FCM. The API process is started with NODE_ENV=test, which makes
 * apps/api/src/index.ts skip startPushWorker(). That keeps jobs in the queue
 * (so a scheduled send stays 'scheduled' and stays cancellable) and means
 * firebase-admin never performs a network send. Assertions here are about UI
 * rendering; delivery status transitions are covered by bun test.
 */
const API_PORT = Number(process.env.E2E_API_PORT || 3101);
const WEB_PORT = Number(process.env.E2E_WEB_PORT || 3100);
const API_BASE = `http://127.0.0.1:${API_PORT}`;

/**
 * The e2e API gets its OWN Redis logical database.
 *
 * This is the second half of queue isolation (the BullMQ prefix is the first).
 * A dev API on :3001 and this API would otherwise share db 0, and BullMQ keys
 * are namespaced by prefix rather than by database — but two stacks writing the
 * same `bull:` namespace is still one queue, so both are varied. See
 * apps/api/src/config/queue-config.ts.
 *
 * Explicit rather than left to the db-1 default so a developer can see it in
 * `ps`, and so it can be overridden wholesale for CI.
 */
const REDIS_URL_TEST =
  process.env.REDIS_URL_TEST || 'redis://127.0.0.1:6379/1';

export default defineConfig({
  testDir: './e2e',
  // Notification history is shared state; run serially to keep rows attributable.
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list']],
  timeout: 60_000,
  expect: { timeout: 15_000 },

  use: {
    baseURL: `http://127.0.0.1:${WEB_PORT}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },

  projects: [
    {
      name: 'chromium-en',
      use: { ...devices['Desktop Chrome'] },
      // The English project must not inherit a locale cookie from a previous
      // test run or from the operator's browser.
      testIgnore: /i18n-uk\.spec\.ts/,
    },
    {
      name: 'chromium-uk',
      use: {
        ...devices['Desktop Chrome'],
        locale: 'uk-UA',
        timezoneId: 'Europe/Kyiv',
      },
      testMatch: /i18n-uk\.spec\.ts/,
    },
  ],

  webServer: [
    {
      // Migrations + seed must exist before the API answers.
      command: 'bun run db:migrate && bun run db:seed',
      cwd: '.',
      timeout: 120_000,
      reuseExistingServer: !process.env.CI,
      stdout: 'pipe',
    },
    {
      // `start` (not `dev`): no --watch, so the process stays put and the
      // NODE_ENV=test guard in apps/api/src/index.ts keeps the worker off.
      command: `NODE_ENV=test PORT=${API_PORT} bun --filter @flare/api start`,
      cwd: '.',
      url: `${API_BASE}/api/v1/health`,
      timeout: 120_000,
      reuseExistingServer: !process.env.CI,
      env: {
        NODE_ENV: 'test',
        PORT: String(API_PORT),
        // Isolated queue namespace. Without this the API would resolve the dev
        // Redis and the `bull:dev:` prefix, i.e. share a queue with dev:api.
        REDIS_URL_TEST,
        BULLMQ_PREFIX: 'bull:test:',
      },
      stdout: 'pipe',
    },
    {
      // Nuxt reads the API base from API_BASE_URL at build/dev time.
      // Nuxt reads the API base from API_BASE_URL at dev-server start.
      command: `API_BASE_URL=${API_BASE} bun --filter @flare/web dev --port ${WEB_PORT}`,
      cwd: '.',
      url: `http://127.0.0.1:${WEB_PORT}/login`,
      timeout: 180_000,
      reuseExistingServer: !process.env.CI,
      env: {
        API_BASE_URL: API_BASE,
        NUXT_PUBLIC_API_BASE: API_BASE,
      },
      stdout: 'pipe',
    },
  ],
});
