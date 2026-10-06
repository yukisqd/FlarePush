import { expect, test, type Page } from '@playwright/test';
import {
  API_BASE,
  createAppViaApi,
  fillComposer,
  gotoHydrated,
  login,
  selectApp,
  selectDataKeyPreset,
  selectTopicPreset,
  setTargetMode,
  setCustomDataKey,
  setCustomTopic,
  uniqueTitle,
} from './helpers';

/**
 * Reads back the stored data payload for a notification by title.
 *
 * Asserted through the API rather than the detail modal because the modal
 * renders title, body, image and delivery targets but not the `data` payload,
 * so there is nothing on screen to assert against. This checks what was
 * actually stored and sent.
 */
async function storedDataByTitle(page: Page, title: string): Promise<Record<string, string>> {
  // The API accepts a Bearer header only; the auth cookie is browser-side state
  // the web app reads and forwards. page.request shares the cookie jar but not
  // the app's fetch wrapper, so the header is reconstructed here.
  const authHeaders = await page.evaluate(() => {
    const raw = document.cookie
      .split('; ')
      .find((c) => c.startsWith('auth_token='))
      ?.split('=')[1];
    return raw ? { Authorization: `Bearer ${decodeURIComponent(raw)}` } : {};
  });

  const res = await page.request.get(`${API_BASE}/api/v1/notifications?limit=50`, {
    headers: authHeaders,
  });
  expect(res.ok(), `history list should be readable: ${res.status()}`).toBe(true);
  const body = await res.json();
  const list = body?.data?.notifications ?? body?.notifications ?? [];
  const found = list.find((n: { title: string }) => n.title === title);
  expect(found, `notification "${title}" should be in history`).toBeTruthy();

  const detail = await page.request.get(`${API_BASE}/api/v1/notifications/${found.id}`, {
    headers: authHeaders,
  });
  expect(detail.ok(), `detail should be readable: ${detail.status()}`).toBe(true);
  const detailBody = await detail.json();
  // GET /:id returns { notification: {...} }. Resolved defensively so a shape
  // change fails on the value assertion rather than silently yielding {}.
  return (detailBody?.notification?.data ?? {}) as Record<string, string>;
}

/**
 * Composer dropdown presets.
 *
 * The topic and data-key fields became dropdowns of common values with an
 * "Other" escape hatch that reveals free text. These specs cover both halves:
 * that a preset reaches the payload as the exact topic/key chosen, and that
 * "Other" still accepts a value the preset list does not contain.
 *
 * Selecting a preset and typing are mutually exclusive by design — both inputs
 * live would let an operator send to a topic they did not choose — so the
 * helpers assert the other input disappears.
 */
test.describe('composer presets', () => {
  test('topic dropdown offers the presets plus Other', async ({ page }) => {
    await login(page);
    const appId = await createAppViaApi(page, 'E2E Preset List ' + Date.now());

    await gotoHydrated(page, '/notifications/send');
    await selectApp(page, appId);
    // The topic field only exists in topic mode.
    await setTargetMode(page, appId, 'topic');

    const select = page.getByTestId(`composer-topic-preset-${appId}`);
    await select.waitFor();

    // Defaults to "Other", so the free-text field is available immediately and
    // nothing is sent to a topic the operator never picked.
    await expect(page.getByTestId(`composer-topic-input-${appId}`)).toBeVisible();

    await select.click();
    const options = await page.getByRole('option').allInnerTexts();
    expect(options.map((o) => o.trim())).toEqual(['ios', 'android', 'news', 'Other']);
  });

  test('each required topic preset reaches the payload', async ({ page }) => {
    await login(page);
    const appId = await createAppViaApi(page, 'E2E Preset Send ' + Date.now());

    for (const preset of ['ios', 'android', 'news']) {
      const title = uniqueTitle(`E2E preset ${preset}`);
      await gotoHydrated(page, '/notifications/send');
      await fillComposer(page, { title, body: `sent to ${preset}` });
      await selectApp(page, appId);
      await selectTopicPreset(page, appId, preset);
      await page.getByTestId('composer-submit').click();
      await expect(page.getByTestId('dispatch-success')).toBeVisible();

      await gotoHydrated(page, '/notifications');
      const row = page.getByRole('row').filter({ hasText: title });
      await expect(row).toBeVisible();
      // data-topic is the raw value, so this asserts the preset was not
      // translated, prefixed, or replaced by the dropdown's label.
      await expect(row.getByTestId('history-target-topic')).toHaveAttribute('data-topic', preset);
    }
  });

  test('Other accepts a topic the preset list does not contain', async ({ page }) => {
    await login(page);
    const appId = await createAppViaApi(page, 'E2E Preset Other ' + Date.now());
    const title = uniqueTitle('E2E preset other');

    await gotoHydrated(page, '/notifications/send');
    await fillComposer(page, { title, body: 'custom topic' });
    await selectApp(page, appId);
    await setCustomTopic(page, appId, 'holiday.sale.v2');
    await page.getByTestId('composer-submit').click();
    await expect(page.getByTestId('dispatch-success')).toBeVisible();

    await gotoHydrated(page, '/notifications');
    const row = page.getByRole('row').filter({ hasText: title });
    await expect(row.getByTestId('history-target-topic')).toHaveAttribute(
      'data-topic',
      'holiday.sale.v2'
    );
  });

  test('switching between presets and Other keeps the value visible and editable', async ({
    page,
  }) => {
    await login(page);
    const appId = await createAppViaApi(page, 'E2E Preset Switch ' + Date.now());

    await gotoHydrated(page, '/notifications/send');
    await selectApp(page, appId);
    await selectTopicPreset(page, appId, 'news');

    const select = page.getByTestId(`composer-topic-preset-${appId}`);
    await select.click();
    await page.getByRole('option', { name: 'ios', exact: true }).click();

    // Back to "Other": the last chosen topic stays visible so it can be edited
    // or replaced, rather than being cleared from under the operator.
    await select.click();
    await page.getByRole('option', { name: 'Other', exact: true }).click();

    const input = page.getByTestId(`composer-topic-input-${appId}`);
    await expect(input).toBeVisible();
    await expect(input).toHaveValue('ios');

    // And typing takes over from the preset.
    await input.fill('hand.typed');
    await expect(input).toHaveValue('hand.typed');
  });

  test('data key dropdown offers link plus Other, and the key reaches the payload', async ({
    page,
  }) => {
    await login(page);
    const appId = await createAppViaApi(page, 'E2E Preset DataKey ' + Date.now());
    const title = uniqueTitle('E2E preset link');

    await gotoHydrated(page, '/notifications/send');
    await fillComposer(page, { title, body: 'with a link' });
    await selectApp(page, appId);

    const select = page.getByTestId('composer-data-key-preset-0');
    await select.click();
    const options = await page.getByRole('option').allInnerTexts();
    expect(options.map((o) => o.trim())).toEqual(['link', 'Other']);
    await page.keyboard.press('Escape');

    await selectDataKeyPreset(page, 0, 'link');
    await page.getByTestId('composer-data-value-0').fill('https://example.com/newsletter');
    await page.getByTestId('composer-submit').click();
    await expect(page.getByTestId('dispatch-success')).toBeVisible();

    // The key and value must both be stored exactly as chosen.
    const data = await storedDataByTitle(page, title);
    expect(data).toEqual({ link: 'https://example.com/newsletter' });
  });

  test('Other accepts a data key the preset list does not contain', async ({ page }) => {
    await login(page);
    const appId = await createAppViaApi(page, 'E2E Preset DataOther ' + Date.now());
    const title = uniqueTitle('E2E preset custom key');

    await gotoHydrated(page, '/notifications/send');
    await fillComposer(page, { title, body: 'custom key' });
    await selectApp(page, appId);
    await setCustomDataKey(page, 0, 'screen_id');
    await page.getByTestId('composer-data-value-0').fill('promo_99');
    await page.getByTestId('composer-submit').click();
    await expect(page.getByTestId('dispatch-success')).toBeVisible();

    const data = await storedDataByTitle(page, title);
    expect(data).toEqual({ screen_id: 'promo_99' });
  });
});
