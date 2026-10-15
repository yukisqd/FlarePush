<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useAuth } from '../../src/features/auth/useAuth';
import { useLocalePreference } from '../../src/shared/lib/locale-preference';

const { user, logout, fetchProfile } = useAuth();
const colorMode = useColorMode();
// `select` (not the bare `setLocale`) so the choice is persisted; see
// locale-preference.ts for why the module's own cookie detection is off.
const { t } = useI18n();
const { locale, locales, select: selectLocale } = useLocalePreference();

const isMobileMenuOpen = ref(false);
const isLogoutModalOpen = ref(false);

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

const handleLogoutClick = () => {
  isLogoutModalOpen.value = true;
};

const confirmLogout = async () => {
  isLogoutModalOpen.value = false;
  await logout();
};
</script>

<template>
  <div class="min-h-screen bg-[#F7F7FF] text-[#10101C] dark:bg-[#0F1011] dark:text-[#F2F2F2] flex flex-col font-sans transition-colors">
    <!-- Accessible Skip Link -->
    <a
      href="#main-content"
      class="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:bg-[#0000F2] focus:text-white font-semibold outline-none"
    >
      {{ t('common.skipToContent') }}
    </a>

    <header class="border-b border-[#D4D4DB] bg-white/95 dark:border-[#2A2B2C] dark:bg-[#161718]/95 backdrop-blur-md sticky top-0 z-50 transition-colors hermes-shadow">
      <div class="mx-auto flex h-16 max-w-7xl items-center justify-between px-6 sm:px-8">
        <div class="flex items-center space-x-8">
          <NuxtLink to="/" class="flex items-center space-x-2.5 text-xl font-bold tracking-tight text-[#0000F2] dark:text-[#4545FF] transition-opacity hover:opacity-90">
            <span class="inline-flex items-center justify-center w-8 h-8 bg-[#0000F2] text-white text-base font-bold" aria-hidden="true">🔥</span>
            <span class="font-extrabold uppercase tracking-wider text-base sm:text-lg text-[#10101C] dark:text-[#F2F2F2]">
              {{ t('common.appName') }}
            </span>
          </NuxtLink>

          <UNavigationMenu :items="links" class="hidden md:flex uppercase text-xs tracking-wider font-semibold" />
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
            class="w-28 uppercase text-xs font-semibold"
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
            class="text-xs font-mono text-[#71717B] dark:text-[#A3A3A3] hidden sm:inline-block px-2.5 py-1 bg-[#EDEDF5] dark:bg-[#1F2022] border border-[#D4D4DB] dark:border-[#2A2B2C] max-w-48 truncate"
            :title="user.email"
          >
            {{ user.email }}
          </span>

          <UButton
            color="neutral"
            variant="ghost"
            icon="i-heroicons-arrow-right-on-rectangle"
            size="sm"
            data-testid="logout-button"
            class="uppercase text-xs font-semibold tracking-wider"
            @click="handleLogoutClick"
          >
            {{ t('common.logout') }}
          </UButton>

          <!-- Mobile Hamburger Toggle -->
          <UButton
            icon="i-heroicons-bars-3"
            color="neutral"
            variant="ghost"
            size="sm"
            class="md:hidden"
            :aria-label="t('common.view')"
            @click="isMobileMenuOpen = true"
          />
        </div>
      </div>
    </header>

    <!-- Mobile Navigation Modal -->
    <UModal v-model:open="isMobileMenuOpen" :title="t('common.appName')">
      <template #body>
        <nav class="flex flex-col space-y-1 py-2">
          <NuxtLink
            v-for="link in links"
            :key="link.to"
            :to="link.to"
            class="flex items-center gap-3 px-3 py-2 text-xs font-semibold uppercase tracking-wider rounded-md text-[#10101C] dark:text-[#F2F2F2] hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
            @click="isMobileMenuOpen = false"
          >
            <UIcon :name="link.icon" class="w-4 h-4 text-primary-600 dark:text-primary-400" aria-hidden="true" />
            <span>{{ link.label }}</span>
          </NuxtLink>
        </nav>
      </template>
    </UModal>

    <!-- Logout Confirmation Modal -->
    <UModal v-model:open="isLogoutModalOpen" :title="t('common.logout')">
      <template #body>
        <p class="text-sm text-gray-600 dark:text-gray-300">
          {{ t('logout.confirm') }}
        </p>
      </template>
      <template #footer>
        <div class="flex justify-end gap-2.5 w-full">
          <UButton color="neutral" variant="ghost" size="sm" @click="isLogoutModalOpen = false">
            {{ t('common.cancel') }}
          </UButton>
          <UButton color="error" size="sm" data-testid="logout-confirm-btn" @click="confirmLogout">
            {{ t('common.logout') }}
          </UButton>
        </div>
      </template>
    </UModal>

    <main id="main-content" class="flex-1 mx-auto w-full max-w-7xl px-6 py-8 sm:px-8 sm:py-10">
      <slot />
    </main>
  </div>
</template>
