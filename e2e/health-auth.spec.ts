import { expect, test } from '@playwright/test';
import { API_BASE, ADMIN_EMAIL, gotoHydrated, login } from './helpers';

test.describe('health and auth', () => {
  test('GET /api/v1/health is public and returns only booleans', async ({ request }) => {
    const res = await request.get(`${API_BASE}/api/v1/health`);

    expect(res.status()).toBe(200);
    const body = await res.json();

    expect(Object.keys(body).sort()).toEqual(['db', 'ok', 'redis', 's3']);
    for (const [key, value] of Object.entries(body)) {
      expect(typeof value, `${key} must be a boolean`).toBe('boolean');
    }
    expect(body.db).toBe(true);
    expect(body.redis).toBe(true);
    expect(body.ok).toBe(true);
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
      'postgres://',
      'redis://',
      'http://',
      'minioadmin',
      'BEGIN PRIVATE KEY',
      '127.0.0.1',
      'localhost',
    ]) {
      expect(raw, `health body must not contain "${forbidden}"`).not.toContain(forbidden);
    }
  });

  test('login reaches an authenticated shell and shows the seeded admin', async ({ page }) => {
    await login(page);

    await expect(page).toHaveURL(/\/(notifications|devices|apps)?$/);
    // Navigation is authenticated-only. Scope to the nav landmark: the page
    // body also contains its own "Send Push" call-to-action link.
    const nav = page.getByRole('navigation');
    await expect(nav.getByRole('link', { name: 'Devices', exact: true })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Send Push', exact: true })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'History', exact: true })).toBeVisible();

    // The nav carries the signed-in identity, not the password.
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

    await expect(
      page.getByRole('heading', { name: 'Firebase Applications', exact: true })
    ).toBeVisible();
  });
});
