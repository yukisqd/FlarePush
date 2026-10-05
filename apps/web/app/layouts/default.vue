<script setup lang="ts">
import { computed, onMounted } from 'vue';
import { useAuth } from '../../src/features/auth/useAuth';

const { user, logout, fetchProfile } = useAuth();
const colorMode = useColorMode();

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

const links = [
  { label: 'Dashboard', icon: 'i-heroicons-home', to: '/' },
  { label: 'Apps', icon: 'i-heroicons-squares-2x2', to: '/apps' },
  { label: 'Send Push', icon: 'i-heroicons-paper-airplane', to: '/notifications/send' },
  { label: 'Templates', icon: 'i-heroicons-document-duplicate', to: '/templates' },
  { label: 'History', icon: 'i-heroicons-clock', to: '/notifications' },
  { label: 'Devices', icon: 'i-heroicons-device-phone-mobile', to: '/devices' },
];
</script>

<template>
  <div class="min-h-screen bg-gray-50/60 text-gray-900 dark:bg-gray-950 dark:text-gray-100 flex flex-col font-sans">
    <header class="border-b border-gray-200/80 bg-white/90 dark:border-gray-800/80 dark:bg-gray-950/90 backdrop-blur-md sticky top-0 z-50 transition-colors">
      <div class="mx-auto flex h-16 max-w-7xl items-center justify-between px-6 sm:px-8">
        <div class="flex items-center space-x-8">
          <NuxtLink to="/" class="flex items-center space-x-2.5 text-xl font-bold tracking-tight text-primary-600 dark:text-primary-400 transition-opacity hover:opacity-90">
            <span class="text-2xl">🔥</span>
            <span class="font-extrabold tracking-tight">FlarePush</span>
          </NuxtLink>

          <UNavigationMenu :items="links" class="hidden md:flex font-medium" />
        </div>

        <div class="flex items-center space-x-3">
          <ClientOnly>
            <UButton
              :icon="isDark ? 'i-heroicons-moon' : 'i-heroicons-sun'"
              color="neutral"
              variant="ghost"
              size="sm"
              aria-label="Toggle Theme"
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
            @click="logout"
          >
            Logout
          </UButton>
        </div>
      </div>
    </header>

    <main class="flex-1 mx-auto w-full max-w-7xl px-6 py-8 sm:px-8 sm:py-10">
      <slot />
    </main>
  </div>
</template>
