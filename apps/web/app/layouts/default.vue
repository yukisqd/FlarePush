<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue';
import { useAuth } from '../../src/features/auth/useAuth';
import { useLocalePreference } from '../../src/shared/lib/locale-preference';
import { BrandMark } from '../../src/shared/ui';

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
// Two groups: the messaging loop first, then the resources it draws on.
const linkGroups = computed(() => [
  [
    { label: t('nav.dashboard'), icon: 'i-heroicons-home', to: '/', exact: true, testid: 'nav-dashboard' },
    { label: t('nav.sendPush'), icon: 'i-heroicons-paper-airplane', to: '/notifications/send', testid: 'nav-send' },
    { label: t('nav.history'), icon: 'i-heroicons-clock', to: '/notifications', exact: true, testid: 'nav-history' },
  ],
  [
    { label: t('nav.apps'), icon: 'i-heroicons-squares-2x2', to: '/apps', testid: 'nav-apps' },
    { label: t('nav.devices'), icon: 'i-heroicons-device-phone-mobile', to: '/devices', testid: 'nav-devices' },
    { label: t('nav.templates'), icon: 'i-heroicons-document-duplicate', to: '/templates', testid: 'nav-templates' },
    { label: t('nav.images'), icon: 'i-heroicons-photo', to: '/images', testid: 'nav-images' },
  ],
]);

// Close the mobile drawer whenever the route changes.
const route = useRoute();
watch(() => route.fullPath, () => {
  isMobileMenuOpen.value = false;
});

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
  <div class="min-h-screen bg-default text-default">
    <a
      href="#main-content"
      class="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-md focus:px-4 focus:py-2 focus:bg-primary focus:text-inverted font-medium"
    >
      {{ t('common.skipToContent') }}
    </a>

    <!-- One header landmark: top bar on mobile, fixed sidebar from lg up -->
    <header
      class="sticky top-0 z-40 flex h-14 items-center gap-3 border-b border-default bg-default/85 px-4 backdrop-blur lg:fixed lg:inset-y-0 lg:left-0 lg:h-auto lg:w-60 lg:flex-col lg:items-stretch lg:gap-0 lg:border-b-0 lg:border-r lg:bg-muted lg:px-3 lg:py-4 lg:backdrop-blur-none"
    >
      <NuxtLink
        to="/"
        class="flex items-center gap-2.5 rounded-md px-2 py-1 text-sm font-semibold tracking-tight text-highlighted focus-visible:outline-2 focus-visible:outline-primary"
      >
        <BrandMark :size="26" />
        <span>{{ t('common.appName') }}</span>
      </NuxtLink>

      <nav :aria-label="t('common.appName')" class="hidden lg:mt-6 lg:block lg:flex-1 lg:overflow-y-auto">
        <UNavigationMenu
          :items="linkGroups"
          orientation="vertical"
          highlight
          class="w-full"
          :ui="{ separator: 'my-3 bg-(--ui-border)', link: 'text-sm py-2' }"
        />
      </nav>

      <!-- Account / preferences -->
      <div class="ml-auto hidden items-center gap-1 lg:ml-0 lg:flex lg:flex-col lg:items-stretch lg:gap-2 lg:border-t lg:border-default lg:pt-3">
        <div class="flex items-center gap-1">
          <USelectMenu
            v-model="activeLanguage"
            :items="languageItems"
            value-key="value"
            label-key="label"
            :search-input="false"
            :aria-label="t('common.language')"
            data-testid="language-switcher"
            icon="i-heroicons-language"
            size="sm"
            color="neutral"
            variant="ghost"
            class="flex-1"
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
              <div class="size-8" />
            </template>
          </ClientOnly>
        </div>

        <div class="flex items-center gap-2 rounded-md px-2 py-1.5">
          <UAvatar
            v-if="user"
            :alt="user.email"
            size="xs"
            class="bg-accented text-toned"
          />
          <span
            v-if="user"
            class="min-w-0 flex-1 truncate font-mono text-xs text-muted"
            :title="user.email"
          >
            {{ user.email }}
          </span>
          <UButton
            color="neutral"
            variant="ghost"
            size="xs"
            icon="i-heroicons-arrow-right-start-on-rectangle"
            data-testid="logout-button"
            class="ml-auto shrink-0"
            @click="handleLogoutClick"
          >
            {{ t('common.logout') }}
          </UButton>
        </div>
      </div>

      <UButton
        icon="i-heroicons-bars-3"
        color="neutral"
        variant="ghost"
        size="md"
        class="ml-auto lg:hidden"
        :aria-label="t('common.view')"
        :aria-expanded="isMobileMenuOpen"
        @click="isMobileMenuOpen = true"
      />
    </header>

    <!-- Mobile drawer -->
    <USlideover v-model:open="isMobileMenuOpen" side="left" :title="t('common.appName')" class="max-w-72">
      <template #body>
        <div class="flex h-full flex-col gap-4">
          <UNavigationMenu
            :items="linkGroups"
            orientation="vertical"
            class="w-full"
            :ui="{ separator: 'my-3 bg-(--ui-border)', link: 'text-sm py-2.5' }"
          />
          <div class="mt-auto space-y-3 border-t border-default pt-4">
            <div class="flex items-center gap-1">
              <USelectMenu
                v-model="activeLanguage"
                :items="languageItems"
                value-key="value"
                label-key="label"
                :search-input="false"
                :aria-label="t('common.language')"
                icon="i-heroicons-language"
                size="sm"
                color="neutral"
                variant="ghost"
                class="flex-1"
              />
              <UButton
                :icon="isDark ? 'i-heroicons-moon' : 'i-heroicons-sun'"
                color="neutral"
                variant="ghost"
                size="sm"
                :aria-label="t('common.toggleTheme')"
                @click="isDark = !isDark"
              />
            </div>
            <p v-if="user" class="truncate px-2 font-mono text-xs text-muted" :title="user.email">{{ user.email }}</p>
            <UButton
              block
              color="neutral"
              variant="soft"
              size="sm"
              icon="i-heroicons-arrow-right-start-on-rectangle"
              @click="isMobileMenuOpen = false; handleLogoutClick()"
            >
              {{ t('common.logout') }}
            </UButton>
          </div>
        </div>
      </template>
    </USlideover>

    <!-- Logout confirmation -->
    <UModal v-model:open="isLogoutModalOpen" :title="t('common.logout')">
      <template #body>
        <p class="text-sm text-toned">
          {{ t('logout.confirm') }}
        </p>
      </template>
      <template #footer>
        <div class="flex w-full justify-end gap-2">
          <UButton color="neutral" variant="ghost" size="sm" @click="isLogoutModalOpen = false">
            {{ t('common.cancel') }}
          </UButton>
          <UButton color="error" size="sm" data-testid="logout-confirm-btn" @click="confirmLogout">
            {{ t('common.logout') }}
          </UButton>
        </div>
      </template>
    </UModal>

    <div class="lg:pl-60">
      <main id="main-content" tabindex="-1" class="mx-auto w-full max-w-6xl px-4 py-6 outline-none sm:px-6 lg:px-10 lg:py-10">
        <slot />
      </main>
    </div>
  </div>
</template>
