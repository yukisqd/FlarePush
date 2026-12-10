<script setup lang="ts">
import { reactive } from 'vue';
import { LoginRequestSchema, type LoginRequest } from '@flare/shared';
import { useAuth } from '../../src/features/auth/useAuth';
import { BrandMark } from '../../src/shared/ui';

definePageMeta({
  layout: false,
});

const { login, isLoading, error } = useAuth();
const { t } = useI18n();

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
  <div class="relative flex min-h-screen items-center justify-center overflow-hidden bg-default p-4">
    <div class="bg-grid pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_at_center,black_20%,transparent_70%)]" aria-hidden="true" />
    <div class="pointer-events-none absolute left-1/2 top-1/3 size-[32rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/10 blur-3xl" aria-hidden="true" />

    <div class="relative w-full max-w-sm">
      <div class="mb-8 flex flex-col items-center text-center">
        <BrandMark :size="40" />
        <h1 class="mt-5 text-xl font-semibold tracking-tight text-highlighted [text-wrap:balance]">
          {{ t('login.title') }}
        </h1>
        <p class="mt-1.5 text-sm text-muted [text-wrap:pretty]">
          {{ t('login.subtitle') }}
        </p>
      </div>

      <div class="surface p-6 shadow-sm">
        <UForm :schema="LoginRequestSchema" :state="state" class="space-y-4" @submit="onSubmit">
          <UAlert
            v-if="error"
            color="error"
            variant="soft"
            icon="i-heroicons-exclamation-triangle"
            :title="error"
            class="mb-2"
            aria-live="polite"
          />

          <UFormField :label="t('login.email')" name="email" required>
            <UInput
              class="w-full"
              v-model="state.email"
              data-testid="login-email"
              type="email"
              placeholder="admin@flarepush.internal…"
              icon="i-heroicons-envelope"
              size="lg"
              autocomplete="email"
              :spellcheck="false"
            />
          </UFormField>

          <UFormField :label="t('login.password')" name="password" required>
            <UInput
              class="w-full"
              v-model="state.password"
              data-testid="login-password"
              type="password"
              placeholder="••••••••…"
              icon="i-heroicons-lock-closed"
              size="lg"
              autocomplete="current-password"
            />
          </UFormField>

          <UButton
            type="submit"
            block
            color="primary"
            size="lg"
            :loading="isLoading"
            class="mt-2"
            data-testid="login-submit"
          >
            {{ t('login.submit') }}
          </UButton>
        </UForm>
      </div>

      <p class="mt-6 text-center font-mono text-xs text-dimmed">{{ t('common.appName') }} · FCM</p>
    </div>
  </div>
</template>
