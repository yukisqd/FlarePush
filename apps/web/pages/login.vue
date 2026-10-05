<script setup lang="ts">
import { LoginRequestSchema, type LoginRequest } from '@flare/shared';
import { useAuth } from '../src/features/auth/useAuth';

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
  <div class="flex min-h-screen items-center justify-center bg-gray-50 p-4 dark:bg-gray-900">
    <UCard class="w-full max-w-md shadow-lg">
      <template #header>
        <div class="text-center">
          <h1 class="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">
            FlarePush Admin
          </h1>
          <p class="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Sign in to manage Firebase apps and notifications
          </p>
        </div>
      </template>

      <UForm :schema="LoginRequestSchema" :state="state" class="space-y-4" @submit="onSubmit">
        <UAlert
          v-if="error"
          color="red"
          variant="soft"
          icon="i-heroicons-exclamation-triangle"
          :title="error"
          class="mb-4"
        />

        <UFormGroup label="Email" name="email" required>
          <UInput
            v-model="state.email"
            type="email"
            placeholder="admin@flarepush.internal"
            icon="i-heroicons-envelope"
            autocomplete="email"
          />
        </UFormGroup>

        <UFormGroup label="Password" name="password" required>
          <UInput
            v-model="state.password"
            type="password"
            placeholder="••••••••"
            icon="i-heroicons-lock-closed"
            autocomplete="current-password"
          />
        </UFormGroup>

        <UButton
          type="submit"
          block
          color="primary"
          :loading="isLoading"
          class="mt-6"
        >
          Sign In
        </UButton>
      </UForm>
    </UCard>
  </div>
</template>
