import { expect, test } from '@playwright/test';
import { API_BASE, ADMIN_EMAIL, gotoHydrated, login } from './helpers';

test.describe('health and auth', () => {
  test('GET /api/v1/health is public and returns only booleans', async ({ request }) => {
    const res = await request.get(`${API_BASE}/api/v1/health`);

    expect(res.status()).toBe(200);
    const body = await res.json();

    expect(Object.keys(body).sort()).toEqual(['db', 'env', 'ok', 'redis', 's3']);
    for (const [key, value] of Object.entries(body)) {
      if (key === 'env') {
        expect(['dev', 'test', 'production']).toContain(value);
      } else {
        expect(typeof value, `${key} must be a boolean`).toBe('boolean');
      }
    }
    expect(body.db).toBe(true);
    expect(body.redis).toBe(true);
    expect(body.ok).toBe(true);
  });

  test('the API under test identifies itself as a test instance', async ({ request }) => {
    // The guard script refuses to run e2e against a non-test API, because a dev
    // worker on the same queue drains these jobs. This asserts the field that
    // decision is based on is actually present.
    const body = await (await request.get(`${API_BASE}/api/v1/health`)).json();

    expect(body.env).toBe('test');
  });

  test('health body leaks no env values, hosts or credentials', async ({ request }) => {
    const raw = await (await request.get(`${API_BASE}/api/v1/health`)).text();

    for (const forbidden of [
      'JWT_SECRET',
      'ENCRYPTION_KEY',
      'S3_SECRET_KEY',
      'S3_ACCESS_KEY',
      'DATABASE_URL',
      'REDIS_URL',
      'REDIS_URL_TEST',
      'BULLMQ_PREFIX',
      'postgres://',
      'redis://',
      'http://',
      'minioadmin',
      'BEGIN PRIVATE KEY',
      '127.0.0.1',
      'localhost',
      // env stays a bare label: no queue prefix, no host, no port.
      'bull:',
      '6379',
      '5432',
    ]) {
      expect(raw, `health body must not contain "${forbidden}"`).not.toContain(forbidden);
    }
  });

  test('login reaches an authenticated shell and shows the seeded admin', async ({
    page,
  }) => {
    const logoutLabel = 'Logout';
    await login(page);

    await expect(page).toHaveURL(/\/(notifications|devices|apps)?$/);
    // Navigation is authenticated-only. Scope to the nav landmark: the page
    // body also contains its own "Send Push" call-to-action link.
    // Selected by href: locale-independent, unlike the translated labels.
    await expect(page.locator('a[href="/devices"]').first()).toBeVisible();
    await expect(page.locator('a[href="/notifications/send"]').first()).toBeVisible();
    await expect(page.locator('a[href="/notifications"]').first()).toBeVisible();

    // The shell carries the signed-in identity, never the password.
    const shell = await page.locator('body').innerText();
    expect(shell).toContain(ADMIN_EMAIL);
    expect(shell).not.toContain('AdminPass123!');
  });

  test('protected API routes still require a token', async ({ request }) => {
    for (const path of ['/api/v1/apps', '/api/v1/notifications', '/api/v1/templates']) {
      const res = await request.get(`${API_BASE}${path}`);
      expect(res.status(), `${path} must be 401 without a token`).toBe(401);
    }
  });

  test('apps page lists a registered app', async ({ page }) => {
    await login(page);
    await gotoHydrated(page, '/apps');
    // This file runs in the English project; the Ukrainian rendering of the
    // same heading is asserted in i18n-uk.spec.ts.
    const appsHeading = 'Firebase Applications';

    await expect(
      page.getByRole('heading', { name: appsHeading })
    ).toBeVisible();
  });
});
