/**
 * Cookie-backed locale preference.
 *
 * Why this exists instead of `i18n.detectBrowserLanguage`:
 *
 * The module only reads its locale cookie when detection is enabled
 * (`detection.enabled = !!detectBrowserLanguage`, see
 * @nuxtjs/i18n/dist/runtime/shared/utils.js). We deliberately set
 * `detectBrowserLanguage: false` so that:
 *   - an operator's browser language never silently switches the panel, and
 *   - SSR output is deterministic, which the Playwright suite depends on.
 *
 * The cost of that choice is that the module never *reads* a cookie, so a locale
 * chosen via `setLocale()` is lost on every full page reload — verified against
 * the running app before writing this.
 *
 * So we own the round-trip explicitly: write on switch, read on init. The cookie
 * is readable during SSR (the browser sends it), which keeps the server-rendered
 * markup in the operator's language and avoids a hydration mismatch.
 */
import { useI18n } from 'vue-i18n';
import { useCookie } from '#app';

const LOCALE_COOKIE = 'flare_locale';

/** A year. The choice is a durable preference, not a session flag. */
const ONE_YEAR = 60 * 60 * 24 * 365;

export function useLocalePreference() {
  const { locale, locales, setLocale } = useI18n();

  const cookie = useCookie<string | null>(LOCALE_COOKIE, {
    maxAge: ONE_YEAR,
    sameSite: 'lax',
    path: '/',
    default: () => null,
  });

  // Only accept a value we actually ship, so a hand-edited or stale cookie
  // cannot select a locale that has no messages.
  const supported = new Set<string>(
    locales.value.map((l) => (typeof l === 'string' ? l : l.code))
  );

  /**
   * Applies the stored preference. Safe to call on both server and client:
   * `useCookie` reads the request cookie during SSR.
   */
  function restore() {
    const stored = cookie.value;
    // Guard against a hand-edited or stale cookie selecting a locale that has no
    // messages; `supported` is derived from the module's own `locales` config.
    if (stored && supported.has(stored)) {
      locale.value = stored as typeof locale.value;
    }
    return locale.value;
  }

  /** Switches locale and persists it for the next request. */
  async function select(next: string) {
    if (!supported.has(next)) {
      throw new Error(`Unsupported locale: ${next}`);
    }
    // The supported set is derived from the module's own `locales` config, so a
    // locale can never be set that has no messages behind it.
    await setLocale(next as Parameters<typeof setLocale>[0]);
    cookie.value = next;
    return next;
  }

  return { locale, locales, cookie, restore, select };
}
