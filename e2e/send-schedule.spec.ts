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
  setTargetMode,
  setTopic,
  uniqueTitle,
  utcLocalInputValue,
} from './helpers';

/**
 * Operator loops that only a real browser can prove: what the DOM renders.
 *
 * The push worker is disabled for E2E (see playwright.config.ts), so a sent
 * notification stays 'queued' and a scheduled one stays 'scheduled'. That is
 * deliberate — no real FCM — and delivery-status transitions are covered by
 * `bun test`.
 */

test.describe('send: all devices', () => {
  test('immediate send lands in history and never renders the word completed', async ({
    page,
  }) => {
    await login(page);
    const appId = await createAppViaApi(page, 'E2E Immediate');

    await gotoHydrated(page, '/notifications/send');
    await fillComposer(page, {
      title: uniqueTitle('E2E immediate send'),
      body: 'Broadcast to every stored token',
    });
    await selectApp(page, appId);

    const submit = page.getByTestId('composer-submit');
    await expect(submit).toBeEnabled();
    await expect(submit).toHaveAttribute('data-mode', 'immediate');
    await submit.click();

    await expect(page.getByTestId('dispatch-success')).toBeVisible();

    await gotoHydrated(page, '/notifications');
    const row = page.getByRole('row').filter({ hasText: uniqueTitle('E2E immediate send') });
    await expect(row).toBeVisible();

    // Canonical vocabulary: the badge is never "Completed".
    // Asserted via data-status, not the label: labels are translated.
    const badge = row.getByTestId('history-status-badge');
    await expect(badge).toBeVisible();
    const status = await badge.getAttribute('data-status');
    expect(status).not.toBe('completed');
    expect(['queued', 'sent', 'partial', 'failed']).toContain(status);

    // The retired vocabulary must not appear in the UI in ANY locale.
    const historyText = await page.locator('body').innerText();
    expect(historyText.toLowerCase()).not.toContain('completed');
    expect(historyText.toLowerCase()).not.toContain('завершено');
  });
});

test.describe('schedule: UTC sendAt and cancel', () => {
  test('sendAt is interpreted as UTC and rendered as UTC, then cancel works', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await login(page);
    const appId = await createAppViaApi(page, 'E2E Scheduled');

    await gotoHydrated(page, '/notifications/send');
    await fillComposer(page, {
      title: uniqueTitle('E2E scheduled send'),
      body: 'Should be cancellable before it fires',
    });
    await selectApp(page, appId);

    // Pick a UTC instant ~30 minutes out and hand the composer the zoneless
    // UTC value, which it anchors with an explicit Z.
    const sendAt = new Date(Date.now() + 30 * 60 * 1000);
    sendAt.setUTCSeconds(0, 0);
    const utcValue = utcLocalInputValue(sendAt);

    await page.getByTestId('composer-send-at').fill(utcValue);

    const submit = page.getByTestId('composer-submit');
    await expect(submit).toHaveAttribute('data-mode', 'schedule');
    await expect(submit).toHaveAttribute('data-mode', 'schedule');
    await submit.click();

    await expect(page.getByTestId('dispatch-success')).toBeVisible();

    // --- the UTC assertion the unit tests cannot make -------------------
    await gotoHydrated(page, '/notifications');
    const row = page.getByRole('row').filter({ hasText: uniqueTitle('E2E scheduled send') });
    await expect(row).toBeVisible();

    const badge = row.getByTestId('history-status-badge');
    await expect(badge).toHaveAttribute('data-status', 'scheduled');

    const rendered = await row.getByTestId('history-send-at').innerText();
    // Rendered as the exact UTC instant, explicitly labelled UTC, never
    // shifted into the browser's local zone.
    expect(rendered).toContain('UTC');
    expect(rendered).toContain(expectedUtcLabel(sendAt));

    // A browser-local rendering would differ whenever TZ != UTC. Force a
    // non-UTC zone check by comparing against the ISO instant too.
    const expectedInstant = sendAt.toISOString().slice(0, 16).replace('T', ' ');
    expect(rendered).toContain(expectedInstant);

    // --- cancel ---------------------------------------------------------
    const cancel = row.getByTestId('history-cancel');
    await expect(cancel).toBeVisible();
    page.once('dialog', (dialog) => dialog.accept());
    await cancel.click();

    await expect(row.getByTestId('history-status-badge')).toHaveAttribute(
      'data-status',
      'cancelled'
    );
    // A cancelled send offers no further cancel affordance.
    await expect(row.getByTestId('history-cancel')).toHaveCount(0);

  });
});

test.describe('targets: topic vs all devices', () => {
  test('composer can set a topic and history shows the topic name, not All devices', async ({
    page,
  }) => {
    await login(page);
    const appId = await createAppViaApi(page, 'E2E Topic Target');

    await gotoHydrated(page, '/notifications/send');
    await fillComposer(page, {
      title: uniqueTitle('E2E topic send'),
      body: 'Delivered to one FCM topic',
    });
    await selectApp(page, appId);

    await setTargetMode(page, appId, 'topic');
    await setTopic(page, appId, 'news.e2e');
    // Send stays gated until the topic is valid.
    await expect(page.getByTestId('composer-submit')).toBeEnabled();

    await page.getByTestId('composer-submit').click();
    await expect(page.getByTestId('dispatch-success')).toBeVisible();

    await gotoHydrated(page, '/notifications');
    const row = page.getByRole('row').filter({ hasText: uniqueTitle('E2E topic send') });
    await expect(row).toBeVisible();

    // The topic is snapshotted on the target and rendered.
    const topicChip = row.getByTestId('history-target-topic');
    await expect(topicChip).toBeVisible();
    await expect(topicChip).toHaveAttribute('data-topic', 'news.e2e');
    await expect(topicChip).toContainText('news.e2e');

    // This target is a topic target, so it must NOT be labelled all-devices.
    await expect(row.getByTestId('history-target-tokens')).toHaveCount(0);
  });

  test('an all-devices target renders All devices and no topic name', async ({
    page,
  }) => {
    // This file runs in the English project; i18n-uk.spec.ts asserts the
    // Ukrainian rendering of the same chip.
    const allDevicesLabel = 'All devices';
    await login(page);
    const appId = await createAppViaApi(page, 'E2E Tokens Target');

    await gotoHydrated(page, '/notifications/send');
    await fillComposer(page, {
      title: uniqueTitle('E2E tokens send'),
      body: 'Multicast to all stored tokens',
    });
    await selectApp(page, appId);

    await page.getByTestId('composer-submit').click();
    await expect(page.getByTestId('dispatch-success')).toBeVisible();

    await gotoHydrated(page, '/notifications');
    const row = page.getByRole('row').filter({ hasText: uniqueTitle('E2E tokens send') });
    await expect(row).toBeVisible();

    const tokensChip = row.getByTestId('history-target-tokens');
    await expect(tokensChip).toBeVisible();
    await expect(tokensChip).toContainText(allDevicesLabel);
    await expect(row.getByTestId('history-target-topic')).toHaveCount(0);
  });

  test('notification detail breaks down topic vs all devices per app', async ({
    page,
  }) => {
    const allDevicesLabel = 'All devices';
    await login(page);
    const topicAppId = await createAppViaApi(page, 'E2E Detail Topic');
    const tokensAppId = await createAppViaApi(page, 'E2E Detail Tokens');

    await gotoHydrated(page, '/notifications/send');
    await fillComposer(page, {
      title: uniqueTitle('E2E mixed detail'),
      body: 'One topic target and one broadcast target',
    });

    // Select both apps, then give only the topic one a topic.
    await selectApp(page, topicAppId);
    await selectApp(page, tokensAppId);

    await setTargetMode(page, topicAppId, 'topic');
    await setTopic(page, topicAppId, 'mixed.e2e');

    await expect(page.getByTestId('composer-submit')).toBeEnabled();
    await page.getByTestId('composer-submit').click();
    await expect(page.getByTestId('dispatch-success')).toBeVisible();

    await gotoHydrated(page, '/notifications');
    const row = page.getByRole('row').filter({ hasText: uniqueTitle('E2E mixed detail') });
    await expect(row).toBeVisible();

    // Open the immutable detail modal and check both target kinds are shown.
    await row.getByTestId('history-view-detail').click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();

    await expect(dialog.getByTestId('detail-target-topic')).toHaveAttribute(
      'data-topic',
      'mixed.e2e'
    );
    await expect(dialog.getByTestId('detail-target-tokens')).toContainText(allDevicesLabel);

  });
});

test.describe('devices: tokens stay masked', () => {
  test('devices table shows a masked token and never the raw token', async ({ page }) => {
    await login(page);
    const appId = await createAppViaApi(page, 'E2E Devices');
    const token = rawToken();
    await registerDeviceViaApi(page, appId, token);

    await gotoHydrated(page, '/devices');

    // The app selector gates the list; pick the app that owns the token.
    await selectAppOnDevicesPage(page, 'E2E Devices');

    const cell = page.getByTestId('device-token-cell').first();
    await expect(cell).toBeVisible();

    const shown = (await cell.innerText()).trim();

    // Masked: the API/UI never render the whole token.
    expect(shown).not.toBe(token);
    expect(shown).toContain('*');
    expect(shown.length).toBeLessThan(token.length);
    // Masked form keeps only a short suffix for operator recognition.
    expect(shown.endsWith(token.slice(-6))).toBe(true);

    // And the raw token is nowhere in the served DOM.
    const dom = await page.content();
    expect(dom).not.toContain(token);
  });
});
