<script setup lang="ts">
import { reactive } from 'vue';
import { LoginRequestSchema, type LoginRequest } from '@flare/shared';
import { useAuth } from '../../src/features/auth/useAuth';

definePageMeta({
  layout: false,
});

const { login, isLoading, error } = useAuth();

const state = reactive<LoginRequest>({
  email: '',
  password: '',
});

async function onSubmit() {
  try {
    await login(state);
  } catch {
    // Handled in composable error state
  }
}
</script>

<template>
  <div class="flex min-h-screen items-center justify-center bg-gray-50/60 p-4 dark:bg-gray-950 font-sans">
    <UCard
      class="w-full max-w-md shadow-xl rounded-2xl border border-gray-200/80 dark:border-gray-800/80 bg-white dark:bg-gray-900"
    >
      <template #header>
        <div class="text-center p-8 pb-4">
          <div class="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-primary-50 dark:bg-primary-950/60 text-primary-500 mb-3 text-2xl">
            🔥
          </div>
          <h1 class="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">
            FlarePush Admin
          </h1>
          <p class="mt-1.5 text-xs text-gray-500 dark:text-gray-400">
            Sign in to manage Firebase apps and notifications
          </p>
        </div>
      </template>

      <div class="p-8 pt-4">
        <UForm :schema="LoginRequestSchema" :state="state" class="space-y-5" @submit="onSubmit">
          <UAlert
            v-if="error"
            color="error"
            variant="soft"
            icon="i-heroicons-exclamation-triangle"
            :title="error"
            class="mb-4 rounded-xl"
          />

          <UFormField label="Email" name="email" required>
            <UInput
              v-model="state.email"
              type="email"
              placeholder="admin@flarepush.internal"
              icon="i-heroicons-envelope"
              size="md"
              autocomplete="email"
            />
          </UFormField>

          <UFormField label="Password" name="password" required>
            <UInput
              v-model="state.password"
              type="password"
              placeholder="••••••••"
              icon="i-heroicons-lock-closed"
              size="md"
              autocomplete="current-password"
            />
          </UFormField>

          <UButton
            type="submit"
            block
            color="primary"
            size="lg"
            :loading="isLoading"
            class="mt-6 font-semibold"
          >
            Sign In
          </UButton>
        </UForm>
      </div>
    </UCard>
  </div>
</template>
