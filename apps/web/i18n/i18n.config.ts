/**
 * vue-i18n instance configuration.
 *
 * @nuxtjs/i18n v10 keeps module options in nuxt.config.ts and the *instance*
 * options here. `i18n.vueI18n` is left unset, so the module auto-discovers this
 * file — and it must live inside `i18nDir` (i.e. `apps/web/i18n/`), not at the
 * project root. It scans `findPath('i18n.config', { cwd: layer.i18nDir })`; a
 * root-level copy is silently ignored, which leaves `useI18n()` without messages
 * and renders raw key paths such as `login.title`.
 *
 * `legacy: false` is required: `useI18n()` inside `<script setup>` throws in
 * Composition API legacy mode.
 *
 * The point of `missingWarn` is that a gap in uk.json must be visible during
 * development rather than shipping a blank label to an operator.
 */
export default defineI18nConfig(() => ({
  legacy: false,

  // English is the fallback for both directions: a missing key in any locale
  // resolves to English rather than rendering blank.
  fallbackLocale: 'en',

  // Log when a key is missing or falls back, so translation gaps are caught in
  // dev instead of by an operator.
  missingWarn: true,
  fallbackWarn: true,
}));
