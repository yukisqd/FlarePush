<script setup lang="ts">
import { computed, onMounted } from 'vue';
import { useAuth } from '../../src/features/auth/useAuth';
import { useLocalePreference } from '../../src/shared/lib/locale-preference';

const { user, logout, fetchProfile } = useAuth();
const colorMode = useColorMode();
// `select` (not the bare `setLocale`) so the choice is persisted; see
// locale-preference.ts for why the module's own cookie detection is off.
const { t } = useI18n();
const { locale, locales, select: selectLocale } = useLocalePreference();

const isDark = computed({
  get() {
    return colorMode.value === 'dark';
  },
  set() {
    colorMode.preference = colorMode.value === 'dark' ? 'light' : 'dark';
  },
});

onMounted(() => {
  if (!user.value) {
    fetchProfile();
  }
});

// Labels are resolved reactively so the nav follows a locale switch without a
// reload. `t()` is not locale-reactive on its own, so `locale.value` is read
// explicitly in the computed.
// `testid` keeps the Playwright suite locale-independent: labels change with
// the locale, the testid does not.
const links = computed(() => [
  { label: t('nav.dashboard'), icon: 'i-heroicons-home', to: '/', testid: 'nav-dashboard' },
  { label: t('nav.apps'), icon: 'i-heroicons-squares-2x2', to: '/apps', testid: 'nav-apps' },
  { label: t('nav.sendPush'), icon: 'i-heroicons-paper-airplane', to: '/notifications/send', testid: 'nav-send' },
  { label: t('nav.templates'), icon: 'i-heroicons-document-duplicate', to: '/templates', testid: 'nav-templates' },
  { label: t('nav.images'), icon: 'i-heroicons-photo', to: '/images', testid: 'nav-images' },
  { label: t('nav.history'), icon: 'i-heroicons-clock', to: '/notifications', testid: 'nav-history' },
  { label: t('nav.devices'), icon: 'i-heroicons-device-phone-mobile', to: '/devices', testid: 'nav-devices' },
]);

// Flag-free: the globe plus the endonym is readable in any locale.
const languageItems = computed(() =>
  locales.value.map((l) => ({
    label: typeof l === 'string' ? l : l.name,
    value: typeof l === 'string' ? l : l.code,
  }))
);

const activeLanguage = computed({
  get: () => locale.value,
  // Fire-and-forget is safe here: the switcher is disabled until the value is
  // applied, and `select` rejects only on an unsupported locale, which the
  // menu cannot produce.
  set: (value: string) => {
    void selectLocale(value);
  },
});

const handleLogout = async () => {
  if (window.confirm(t('logout.confirm'))) {
    await logout();
  }
};
</script>

<template>
  <div class="min-h-screen bg-gray-50/60 text-gray-900 dark:text-gray-950 dark:text-gray-100 flex flex-col font-sans">
    <header class="border-b border-gray-200/80 bg-white/90 dark:border-gray-800/80 dark:bg-gray-950/90 backdrop-blur-md sticky top-0 z-50 transition-colors">
      <div class="mx-auto flex h-16 max-w-7xl items-center justify-between px-6 sm:px-8">
        <div class="flex items-center space-x-8">
          <NuxtLink to="/" class="flex items-center space-x-2.5 text-xl font-bold tracking-tight text-primary-600 dark:text-primary-400 transition-opacity hover:opacity-90">
            <span class="text-2xl">🔥</span>
            <span class="font-extrabold tracking-tight">{{ t('common.appName') }}</span>
          </NuxtLink>

          <UNavigationMenu :items="links" class="hidden md:flex font-medium" />
        </div>

        <div class="flex items-center space-x-3">
          <USelectMenu
            v-model="activeLanguage"
            :items="languageItems"
            value-key="value"
            label-key="label"
            :search-input="false"
            :aria-label="t('common.language')"
            data-testid="language-switcher"
            icon="i-heroicons-globe-alt"
            size="sm"
            color="neutral"
            variant="ghost"
            class="w-28"
          />

          <ClientOnly>
            <UButton
              :icon="isDark ? 'i-heroicons-moon' : 'i-heroicons-sun'"
              color="neutral"
              variant="ghost"
              size="sm"
              :aria-label="t('common.toggleTheme')"
              @click="isDark = !isDark"
            />
            <template #fallback>
              <div class="w-8 h-8" />
            </template>
          </ClientOnly>

          <span
            v-if="user"
            class="text-xs font-mono text-gray-600 dark:text-gray-300 hidden sm:inline-block px-2.5 py-1 rounded-md bg-gray-100 dark:bg-gray-900 border border-gray-200 dark:border-gray-800"
          >
            {{ user.email }}
          </span>

          <UButton
            color="neutral"
            variant="ghost"
            icon="i-heroicons-arrow-right-on-rectangle"
            size="sm"
            data-testid="logout-button"
            @click="handleLogout"
          >
            {{ t('common.logout') }}
          </UButton>
        </div>
      </div>
    </header>

    <main class="flex-1 mx-auto w-full max-w-7xl px-6 py-8 sm:px-8 sm:py-10">
      <slot />
    </main>
  </div>
</template>
