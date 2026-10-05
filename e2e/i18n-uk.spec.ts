import { expect, test } from '@playwright/test';
import {
  createAppViaApi,
  expectedUtcLabel,
  fillComposer,
  gotoHydrated,
  login,
  rawToken,
  registerDeviceViaApi,
  selectApp,
  selectAppOnDevicesPage,
  setLocaleCookie,
  setTargetMode,
  setTopic,
  uniqueTitle,
  utcLocalInputValue,
} from './helpers';

/**
 * Ukrainian coverage.
 *
 * This whole file runs with the `uk` locale fixture (playwright.config.ts), so
 * it asserts the panel is actually translated rather than falling back to
 * English. Assertions deliberately avoid translated chrome wherever an
 * equivalent stable hook exists (data-status, data-testid, data-topic), and
 * use translated text only where that text IS the thing under test.
 */
test.describe('Ukrainian locale', () => {
  // The app restores its language from a cookie, so seed it before first paint.
  // Without this the panel renders English and every assertion below would
  // "pass" against the wrong locale.
  test.beforeEach(async ({ context }) => {
    await setLocaleCookie(context, 'uk');
  });

  test('login page is Ukrainian, not English', async ({ page }) => {
    await gotoHydrated(page, '/login');

    await expect(page.locator('html')).toHaveAttribute('lang', 'uk');
    await expect(
      page.getByRole('heading', { name: 'FlarePush Адмін' })
    ).toBeVisible();
    await expect(
      page.getByText('Увійдіть, щоб керувати Firebase-застосунками та сповіщеннями')
    ).toBeVisible();
    await expect(page.getByText('Електронна пошта')).toBeVisible();
    await expect(page.getByText('Пароль', { exact: true })).toBeVisible();
    await expect(page.getByTestId('login-submit')).toHaveText('Увійти');

    // No English fallback strings leaked through.
    const body = await page.locator('body').innerText();
    for (const english of ['Sign In', 'Password', 'Email', 'Sign in to manage']) {
      expect(body, `login must not show "${english}"`).not.toContain(english);
    }
  });

  test('navigation and logout are Ukrainian after login', async ({ page }) => {
    await login(page);

    await expect(page.getByTestId('logout-button')).toHaveText('Вийти');

    const nav = page.locator('header');
    for (const label of ['Головна', 'Застосунки', 'Надіслати', 'Шаблони', 'Історія', 'Пристрої']) {
      await expect(nav.getByText(label, { exact: true }).first()).toBeVisible();
    }

    const body = await page.locator('body').innerText();
    for (const english of ['Logout', 'Send Push', 'History', 'Devices', 'Templates']) {
      expect(body, `nav must not show "${english}"`).not.toContain(english);
    }
  });

  test('history status badges are translated and never say "completed"', async ({
    page,
  }) => {
    await login(page);
    const title = uniqueTitle('UA history badge');
    // Create the app before opening the composer: it fetches the app list once
    // on mount, so an app created afterwards never appears in the selector.
    const appId = await createAppViaApi(page, 'UA Badge App');

    await gotoHydrated(page, '/notifications/send');
    await fillComposer(page, { title, body: 'Перевірка перекладу статусів' });
    await selectApp(page, appId);
    await page.getByTestId('composer-submit').click();
    await expect(page.getByTestId('dispatch-success')).toBeVisible();

    await gotoHydrated(page, '/notifications');
    const row = page.getByRole('row').filter({ hasText: title });
    await expect(row).toBeVisible();

    // data-status is the canonical value; the label is what is translated.
    // The set mirrors the English spec: with the worker disabled a job stays
    // 'queued', but the status may advance if a worker is running, so assert
    // membership rather than one exact value.
    const badge = row.getByTestId('history-status-badge');
    await expect(badge).toBeVisible();
    const status = await badge.getAttribute('data-status');
    expect(['queued', 'sent', 'partial', 'failed']).toContain(status);

    // The label must be the Ukrainian rendering of whatever the status is.
    const expectedLabel: Record<string, string> = {
      queued: 'У черзі',
      scheduled: 'Заплановано',
      sent: 'Надіслано',
      partial: 'Ч частково',
      failed: 'Помилка',
      cancelled: 'Скасовано',
    };
    expect(expectedLabel[status!]).toBeTruthy();
    await expect(badge).toHaveText(expectedLabel[status!]!);

    const historyText = await page.locator('body').innerText();
    // "Completed" is retired and "Завершено" is not a translation of it.
    expect(historyText.toLowerCase()).not.toContain('completed');
    expect(historyText.toLowerCase()).not.toContain('завершено');
  });

  test('scheduled send shows UTC explicitly in Ukrainian, and cancel works', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await login(page);
    const appId = await createAppViaApi(page, 'UA Scheduled App');

    await gotoHydrated(page, '/notifications/send');
    await fillComposer(page, {
      title: uniqueTitle('UA scheduled'),
      body: 'Заплановане надсилання',
    });
    await selectApp(page, appId);

    const sendAt = new Date(Date.now() + 30 * 60 * 1000);
    sendAt.setUTCSeconds(0, 0);
    await page.getByTestId('composer-send-at').fill(utcLocalInputValue(sendAt));
    await page.getByTestId('composer-submit').click();
    await expect(page.getByTestId('dispatch-success')).toBeVisible();

    await gotoHydrated(page, '/notifications');
    const row = page.getByRole('row').filter({ hasText: uniqueTitle('UA scheduled') });
    await expect(row).toBeVisible();
    await expect(row.getByTestId('history-status-badge')).toHaveAttribute(
      'data-status',
      'scheduled'
    );
    await expect(row.getByTestId('history-status-badge')).toHaveText('Заплановано');

    // The UTC guarantee is locale-independent: still the same UTC instant,
    // still explicitly labelled UTC (not a browser-local shift, and not a
    // Ukrainian-formatted date that would hide the zone).
    const rendered = await row.getByTestId('history-send-at').innerText();
    expect(rendered).toContain('UTC');
    expect(rendered).toContain(expectedUtcLabel(sendAt));

    const cancelLabel = 'Скасувати';
    const cancel = row.getByTestId('history-cancel');
    await expect(cancel).toHaveText(cancelLabel);
    page.once('dialog', (dialog) => dialog.accept());
    await cancel.click();

    await expect(row.getByTestId('history-status-badge')).toHaveAttribute(
      'data-status',
      'cancelled'
    );
    await expect(row.getByTestId('history-status-badge')).toHaveText('Скасовано');
  });

  test('topic vs all-devices labels are translated in history and detail', async ({
    page,
  }) => {
    await login(page);
    // Unique per run: sending to a mock-credential app deactivates it, so a
    // fixed name would collide with a stale inactive row from an earlier run.
    const run = Math.random().toString(36).slice(2, 7);
    const topicAppName = `UA Topic ${run}`;
    const tokensAppName = `UA Tokens ${run}`;
    const topicAppId = await createAppViaApi(page, topicAppName);
    const tokensAppId = await createAppViaApi(page, tokensAppName);

    await gotoHydrated(page, '/notifications/send');
    await fillComposer(page, {
      title: uniqueTitle('UA mixed targets'),
      body: 'Один на тему, один на всі пристрої',
    });
    await selectApp(page, topicAppId);
    await selectApp(page, tokensAppId);
    await setTargetMode(page, topicAppId, 'topic');
    await setTopic(page, topicAppId, 'novyny.v2');
    await page.getByTestId('composer-submit').click();
    await expect(page.getByTestId('dispatch-success')).toBeVisible();

    await gotoHydrated(page, '/notifications');
    const row = page.getByRole('row').filter({ hasText: uniqueTitle('UA mixed targets') });
    await expect(row).toBeVisible();

    // Topic chip keeps the raw topic name; the surrounding label is translated.
    const topicChip = row.getByTestId('history-target-topic');
    await expect(topicChip).toHaveAttribute('data-topic', 'novyny.v2');
    await expect(row.getByTestId('history-target-tokens')).toContainText('Усі пристрої');

    await row.getByTestId('history-view-detail').click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByTestId('detail-target-topic')).toHaveAttribute(
      'data-topic',
      'novyny.v2'
    );
    await expect(dialog.getByTestId('detail-target-tokens')).toContainText('Усі пристрої');

    // The composer mode switch itself is Ukrainian.
    await gotoHydrated(page, '/notifications/send');
    await selectApp(page, topicAppId);
    const modeGroup = page.locator(`[data-testid="composer-target-mode-${topicAppId}"]`);
    await expect(modeGroup).toContainText('Усі пристрої');
    await expect(modeGroup).toContainText('Тема');
  });

  test('devices table is Ukrainian and still masks tokens', async ({ page }) => {
    await login(page);
    const appId = await createAppViaApi(page, 'UA Devices');
    const token = rawToken();
    await registerDeviceViaApi(page, appId, token);

    await gotoHydrated(page, '/devices');
    await expect(
      page.getByRole('heading', { name: 'Токени пристроїв' })
    ).toBeVisible();

    await selectAppOnDevicesPage(page, 'UA Devices');

    const cell = page.getByTestId('device-token-cell').first();
    await expect(cell).toBeVisible();
    const shown = (await cell.innerText()).trim();
    expect(shown).not.toBe(token);
    expect(shown).toContain('*');
    expect(shown.endsWith(token.slice(-6))).toBe(true);

    // Localisation must not leak the raw token into the DOM.
    expect(await page.content()).not.toContain(token);

    const body = await page.locator('body').innerText();
    expect(body).toContain('Усього токенів');
    expect(body).not.toContain('Total Tokens');
  });

  test('apps and templates pages are Ukrainian', async ({ page }) => {
    await login(page);

    await gotoHydrated(page, '/apps');
    await expect(page.getByRole('heading', { name: 'Firebase-застосунки' })).toBeVisible();
    await expect(page.getByTestId('language-switcher')).toBeVisible();

    await gotoHydrated(page, '/templates');
    await expect(
      page.getByRole('heading', { name: 'Шаблони сповіщень' })
    ).toBeVisible();
    // Two buttons carry this label (page header and empty-state call to
    // action), so assert on the role and take the first.
    await expect(
      page.getByRole('button', { name: 'Новий шаблон' }).first()
    ).toBeVisible();
  });

  test('switching back to English restores English chrome', async ({ page }) => {
    await login(page);
    await expect(page.getByTestId('logout-button')).toHaveText('Вийти');

    // The switcher offers both languages by endonym.
    const switcher = page.getByTestId('language-switcher');
    await switcher.click();
    await page.getByRole('option', { name: 'English' }).click();

    await expect(page.getByTestId('logout-button')).toHaveText('Logout');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    const body = await page.locator('body').innerText();
    expect(body).toContain('History');
    expect(body).not.toContain('Вийти');
  });
});
