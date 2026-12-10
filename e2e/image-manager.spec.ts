import { expect, test } from '@playwright/test';
import { gotoHydrated, login, seedImage } from './helpers';

test.describe('image manager', () => {
  test('manager renders a card, a pin toggles, and a broken thumbnail survives', async ({ page }) => {
    await login(page);
    const id = await seedImage(`notifications/e2e-${Date.now()}.png`);

    await gotoHydrated(page, '/images');
    const card = page.getByTestId(`image-card-${id}`);
    await expect(card).toBeVisible();
    // Adopting is how an image gets a row, and the URL is never reachable in
    // e2e — the card must still render its controls.
    await expect(card.getByTestId('image-card-pin')).toBeVisible();

    await card.getByTestId('image-card-pin').click();
    await expect(card.getByTestId('image-card-pinned')).toBeVisible();
  });

  test('library mode fills the composer preview', async ({ page }) => {
    await login(page);
    const id = await seedImage(`notifications/e2e-lib-${Date.now()}.png`);

    await gotoHydrated(page, '/notifications/send');
    await page.getByTestId('composer-image-mode-library').click();
    await page.getByTestId('image-picker-tile').first().click();

    const preview = page.getByTestId('composer-preview-image');
    await expect(preview).toBeVisible();
  });

  test('the cleanup interval dropdown offers exactly the shared presets', async ({ page }) => {
    await login(page);
    await gotoHydrated(page, '/notifications/send');
    await page.getByTestId('composer-image-expiry').click();
    // 6 options: Never + 1/6/24/72/168.
    await expect(page.getByRole('option')).toHaveCount(6);
  });
});
