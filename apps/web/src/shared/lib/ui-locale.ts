import { en, uk } from '@nuxt/ui/locale';
import type { Locale } from '@nuxt/ui';

/**
 * Bridges the active @nuxtjs/i18n locale to Nuxt UI's own locale.
 *
 * Nuxt UI renders its own English strings — "No data", "Close", "Search…",
 * the dark-mode labels, calendar months, file-upload remove text. Those are not
 * in our translation files, so without this bridge the panel would be half
 * Ukrainian and half English: our labels translated, the component chrome not.
 *
 * @nuxt/ui ships 136 locales including `uk`, so this is a lookup rather than a
 * hand-written translation. Adding a language means adding it to UI_LOCALES
 * here too.
 */
const UI_LOCALES: Record<string, Locale<any>> = {
  en,
  uk,
};

/** Normalises a BCP-47 tag ('uk-UA') to the key our map uses ('uk'). */
function toUiLocaleCode(locale: string): string {
  return locale.toLowerCase().split('-')[0] || 'en';
}

export function resolveUiLocale(locale: string): Locale<any> {
  const code = toUiLocaleCode(locale);
  return UI_LOCALES[code] ?? UI_LOCALES.en!;
}

/**
 * Locale-aware date formatting for the UI.
 *
 * `sendAt` is deliberately NOT routed through here: it is stored and rendered in
 * UTC, and formatting it with a local zone would silently shift the delivery
 * instant (see formatUtcDate in HistoryTable). Every other timestamp is a plain
 * "when did this happen" display and may follow the active locale.
 */
export function formatLocaleDateTime(value: string | Date, locale: string): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString(locale, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatLocaleDate(value: string | Date, locale: string): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}
