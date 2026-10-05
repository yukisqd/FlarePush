<script setup lang="ts">
import { useAuth } from '../../src/features/auth/useAuth';

const { user, logout, fetchProfile } = useAuth();

onMounted(() => {
  if (!user.value) {
    fetchProfile();
  }
});

const links = [
  { label: 'Dashboard', icon: 'i-heroicons-home', to: '/' },
  { label: 'Apps', icon: 'i-heroicons-squares-2x2', to: '/apps' },
  { label: 'Send Push', icon: 'i-heroicons-paper-airplane', to: '/notifications/send' },
  { label: 'History', icon: 'i-heroicons-clock', to: '/notifications' },
  { label: 'Devices', icon: 'i-heroicons-device-phone-mobile', to: '/devices' },
];
</script>

<template>
  <div class="min-h-screen bg-gray-50 text-gray-900 dark:bg-gray-900 dark:text-gray-100 flex flex-col">
    <header class="border-b border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-950 sticky top-0 z-50">
      <div class="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div class="flex items-center space-x-8">
          <NuxtLink to="/" class="flex items-center space-x-2 text-xl font-bold tracking-tight text-primary-600 dark:text-primary-400">
            <span>🔥</span>
            <span>FlarePush</span>
          </NuxtLink>

          <UHorizontalNavigation :links="links" class="hidden md:flex border-b-0" />
        </div>

        <div class="flex items-center space-x-4">
          <span v-if="user" class="text-xs text-gray-500 dark:text-gray-400 hidden sm:inline">
            {{ user.email }}
          </span>

          <UButton
            color="gray"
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

    <main class="flex-1 mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <slot />
    </main>
  </div>
</template>
