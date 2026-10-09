import { expect, type BrowserContext, type Page } from '@playwright/test';

/** Seeded admin from drizzle/seed.ts. */
export const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL || 'admin@flarepush.internal';
export const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD || 'AdminPass123!';

export const API_BASE = `http://127.0.0.1:${process.env.E2E_API_PORT || 3101}`;

/**
 * Structurally valid service account that is never used to sign anything.
 * The push worker is disabled under NODE_ENV=test, so firebase-admin is never
 * asked to authenticate and this key material is inert.
 */
export const MOCK_SERVICE_ACCOUNT = {
  type: 'service_account',
  project_id: 'e2e-placeholder-project',
  private_key_id: 'e2e0000000000000000000000000000000000',
  private_key:
    '-----BEGIN PRIVATE KEY-----\ne2eplaceholderkeymaterialnotusedbye2e\n-----END PRIVATE KEY-----\n',
  client_email: 'e2e@e2e-placeholder-project.iam.gserviceaccount.com',
  client_id: '000000000000000000000',
  auth_uri: 'https://accounts.google.com/o/oauth2/auth',
  token_uri: 'https://oauth2.googleapis.com/token',
};

/**
 * Navigates and waits for the Nuxt app to actually hydrate.
 *
 * Without this, Playwright can click SSR markup before Vue attaches listeners,
 * so a form submit silently does nothing. `networkidle` alone is not enough in
 * general, so this also waits for the client app instance to exist and for the
 * page's own fetches to settle.
 */
export async function gotoHydrated(page: Page, path: string): Promise<void> {
  await page.goto(path);
  await page.waitForLoadState('networkidle');
  await page
    .waitForFunction(() => typeof (window as any).useNuxtApp === 'function')
    .catch(() => {
      // A page that does not expose the Nuxt runtime still renders; proceed
      // rather than hanging the suite.
    });
  await page.waitForLoadState('networkidle');
}

/**
 * Cookie the web app reads to restore the operator's language choice.
 * See apps/web/src/shared/lib/locale-preference.ts — the app owns this
 * round-trip because `detectBrowserLanguage` is deliberately off.
 */
export const LOCALE_COOKIE = 'flare_locale';

/** Seeds the locale cookie, so the app restores that language on first paint. */
export async function setLocaleCookie(
  context: BrowserContext,
  value: 'en' | 'uk'
): Promise<void> {
  await context.addCookies([
    { name: LOCALE_COOKIE, value, url: `http://127.0.0.1:${process.env.E2E_WEB_PORT || 3100}` },
  ]);
}

export async function login(page: Page): Promise<void> {
  await gotoHydrated(page, '/login');
  // testids, not labels: the UI is translated and these run in both locales.
  await page.getByTestId('login-email').fill(ADMIN_EMAIL);
  await page.getByTestId('login-password').fill(ADMIN_PASSWORD);
  await page.getByTestId('login-submit').click();

  // The auth cookie is the contract; assert it rather than a URL shape.
  await page.waitForFunction(
    () => document.cookie.split('; ').some((c) => c.startsWith('auth_token=')),
    undefined,
    { timeout: 20_000 }
  );
  // Authenticated layout renders the top navigation. Selected by href, which is
  // locale-independent, rather than by the translated label.
  await expect(page.locator('a[href="/notifications"]').first()).toBeVisible();
}

/** Creates a Firebase app through the API and returns its id. */
export async function createAppViaApi(page: Page, name: string): Promise<string> {
  const projectId = `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const serviceAccount = { ...MOCK_SERVICE_ACCOUNT, project_id: projectId };

  const result = await page.evaluate(
    async ({ apiBase, name, serviceAccountJson }) => {
      const token = document.cookie
        .split('; ')
        .find((c) => c.startsWith('auth_token='))
        ?.split('=')[1];
      const res = await fetch(`${apiBase}/api/v1/apps`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${decodeURIComponent(token)}` } : {}),
        },
        // The API derives firebaseProjectId from the service account's
        // project_id; `name` is still required by CreateAppRequestSchema.
        body: JSON.stringify({ name, serviceAccountJson }),
      });
      return { status: res.status, body: await res.json().catch(() => ({})) };
    },
    { apiBase: API_BASE, name, serviceAccountJson: JSON.stringify(serviceAccount) }
  );

  if (result.status >= 400) {
    throw new Error(
      `createAppViaApi("${name}") failed (${result.status}): ${JSON.stringify(result.body)}`
    );
  }

  const app = result.body?.app ?? result.body;
  if (!app?.id) {
    throw new Error(`createAppViaApi returned no id: ${JSON.stringify(result.body)}`);
  }
  return app.id as string;
}

/** Registers a device token for an app through the API. */
export async function registerDeviceViaApi(
  page: Page,
  appId: string,
  token: string
): Promise<void> {
  const result = await page.evaluate(
    async ({ apiBase, appId, token }) => {
      const cookie = document.cookie
        .split('; ')
        .find((c) => c.startsWith('auth_token='))
        ?.split('=')[1];
      const res = await fetch(`${apiBase}/api/v1/devices/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(cookie ? { Authorization: `Bearer ${decodeURIComponent(cookie)}` } : {}),
        },
        body: JSON.stringify({ appId, token, platform: 'android' }),
      });
      return { status: res.status, body: await res.json().catch(() => ({})) };
    },
    { apiBase: API_BASE, appId, token }
  );

  if (result.status >= 400) {
    throw new Error(
      `registerDeviceViaApi failed (${result.status}): ${JSON.stringify(result.body)}`
    );
  }
}

/** Fills the composer's title/body fields by their visible labels. */
export async function fillComposer(
  page: Page,
  opts: { title: string; body: string }
): Promise<void> {
  await page.getByTestId('composer-title').fill(opts.title);
  await page.getByTestId('composer-body').fill(opts.body);
}

/**
 * Ticks one app in the composer AppSelector.
 *
 * Scoped by app id, never by position: the dev database accumulates apps from
 * earlier runs, so "the first checkbox" is not a stable selector.
 *
 * Fails loudly if the app is inactive rather than silently waiting: an inactive
 * app renders a `disabled` checkbox, and a bare `waitFor()` would just time out
 * with a confusing "element not enabled" message.
 */
export async function selectApp(page: Page, appId: string): Promise<void> {
  const box = page.getByTestId(`app-selector-${appId}`);
  await box.waitFor();

  const name = await box.getAttribute('data-app-name');
  const disabled = await box.getAttribute('disabled');
  if (disabled !== null) {
    throw new Error(
      `App "${name ?? appId}" is inactive, so it cannot be selected. ` +
        `A previous run's send deactivated it (credential error). Create a fresh ` +
        `app instead of reusing this id.`
    );
  }

  await box.click();
}

/**
 * Switches one app's delivery mode between All devices and Topic.
 *
 * Positional, not by label: the two URadioGroup options are fixed in order and
 * their labels are translated, so index is the only locale-stable handle.
 */
export async function setTargetMode(
  page: Page,
  appId: string,
  mode: 'tokens' | 'topic'
): Promise<void> {
  const group = page.locator(`[data-testid="composer-target-mode-${appId}"]`);
  await group.waitFor();
  await group.getByRole('radio').nth(mode === 'topic' ? 1 : 0).click();
}

/**
 * Switches an app to topic mode and sets the topic by free text.
 *
 * The composer defaults its topic dropdown to "Other", which is what reveals
 * this field, so no dropdown interaction is needed. Use selectTopicPreset to
 * exercise the preset list instead.
 */
export async function setTopic(page: Page, appId: string, topic: string): Promise<void> {
  await setTargetMode(page, appId, 'topic');
  const input = page.locator(`[data-testid="composer-topic-input-${appId}"]`);
  await input.waitFor();
  await input.fill(topic);
}

/**
 * Picks a topic from the composer's preset dropdown.
 *
 * Asserts the free-text field is hidden afterwards: a preset and a typed topic
 * are mutually exclusive, and if both stayed live the operator could send to a
 * topic they did not choose.
 */
export async function selectTopicPreset(page: Page, appId: string, preset: string): Promise<void> {
  await setTargetMode(page, appId, 'topic');
  const select = page.getByTestId(`composer-topic-preset-${appId}`);
  await select.waitFor();
  await select.click();
  await page.getByRole('option', { name: preset, exact: true }).click();

  await expect(page.getByTestId(`composer-topic-input-${appId}`)).toBeHidden();
}

/** Picks "Other" on the topic dropdown, then types a custom topic name. */
export async function setCustomTopic(page: Page, appId: string, topic: string): Promise<void> {
  await setTargetMode(page, appId, 'topic');
  const select = page.getByTestId(`composer-topic-preset-${appId}`);
  await select.waitFor();
  await select.click();
  await page.getByRole('option', { name: 'Other', exact: true }).click();

  const input = page.getByTestId(`composer-topic-input-${appId}`);
  await expect(input).toBeVisible();
  await input.fill(topic);
}

/** Picks a data payload key from its preset dropdown (index is the entry row). */
export async function selectDataKeyPreset(
  page: Page,
  index: number,
  preset: string
): Promise<void> {
  const select = page.getByTestId(`composer-data-key-preset-${index}`);
  await select.waitFor();
  await select.click();
  await page.getByRole('option', { name: preset, exact: true }).click();
  // A preset replaces the key outright, so the free-text field must disappear.
  await expect(page.getByTestId(`composer-data-key-${index}`)).toBeHidden();
}

/** Picks "Other" on the data key dropdown, then types a custom key. */
export async function setCustomDataKey(page: Page, index: number, key: string): Promise<void> {
  const select = page.getByTestId(`composer-data-key-preset-${index}`);
  await select.waitFor();
  await select.click();
  await page.getByRole('option', { name: 'Other', exact: true }).click();

  const input = page.getByTestId(`composer-data-key-${index}`);
  await expect(input).toBeVisible();
  await input.fill(key);
}

/** Zoneless UTC datetime-local value, exactly what the composer field expects. */
export function utcLocalInputValue(date: Date): string {
  return date.toISOString().slice(0, 16);
}

/**
 * What HistoryTable must render for a sendAt instant: formatUtcDate() emits
 * "YYYY-MM-DD HH:MM UTC". Derived from the same ISO instant the composer sent,
 * so this fails if the UI shifts into browser-local time.
 */
export function expectedUtcLabel(date: Date): string {
  return `${date.toISOString().slice(0, 16).replace('T', ' ')} UTC`;
}

/** A raw FCM-style token that must never reach the DOM. */
export function rawToken(): string {
  return `e2e-raw-token-${Date.now()}-abcdefghijklmnop`;
}

/** Chooses an app in the Devices page "Selected Application" picker. */
export async function selectAppOnDevicesPage(page: Page, appName: string): Promise<void> {
  const select = page.getByTestId('devices-app-select');
  await select.waitFor();
  await select.click();
  // USelectMenu renders options in a listbox popup.
  await page.getByRole('option', { name: appName, exact: false }).first().click();
}

/**
 * Per-process nonce so every notification title is unique to this run.
 *
 * History is append-only and shared across runs. Without a nonce, a repeated
 * title matches several rows and strict-mode locators become ambiguous.
 */
let runNonce: string | null = null;

export function uniqueTitle(base: string): string {
  if (!runNonce) {
    runNonce = Math.random().toString(36).slice(2, 8);
  }
  return `${base} [${runNonce}]`;
}

import { db, images } from '../apps/api/src/db';

/**
 * Inserts an `images` row straight into the e2e database.
 *
 * There is no "create image" endpoint — rows come from an upload or from Sync,
 * and an upload would require a live MinIO. The thumbnail will 404 in the
 * browser, which is itself the broken-thumbnail state the manager must survive.
 */
export async function seedImage(key: string): Promise<string> {
  const [row] = await db
    .insert(images)
    .values({
      key,
      url: `https://cdn.example.com/flarepush/${key}`,
      contentType: 'image/png',
      sizeBytes: 12,
      pinned: false,
    })
    .returning({ id: images.id });
  return row.id;
}
