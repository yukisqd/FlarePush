<script setup lang="ts">
import { resolveUiLocale } from '../src/shared/lib/ui-locale';
import { useLocalePreference } from '../src/shared/lib/locale-preference';

// The active @nuxtjs/i18n locale drives Nuxt UI's own component strings
// (noData, close, search, dark/light, calendar) so the whole panel switches
// together instead of leaving the component chrome in English.
const { locale, restore } = useLocalePreference();
const uiLocale = computed(() => resolveUiLocale(locale.value));

// Re-apply the operator's stored choice on every request. `detectBrowserLanguage`
// is off, so without this the panel would silently fall back to English on each
// full page load. Running during SSR means the markup and the cookie agree, so
// there is no hydration mismatch.
restore();

// Declare the document language. Screen readers use it to pick a voice, and it
// keeps the browser's own formatting hints aligned with the chosen locale.
useHead(computed(() => ({ htmlAttrs: { lang: locale.value } })));
</script>

<template>
  <UApp :locale="uiLocale">
    <div class="font-sans antialiased text-gray-900 dark:text-gray-100 selection:bg-primary-500/20 selection:text-primary-700 dark:selection:text-primary-300">
      <NuxtLayout>
        <NuxtPage />
      </NuxtLayout>
    </div>
  </UApp>
</template>
