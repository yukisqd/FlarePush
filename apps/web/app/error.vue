<script setup lang="ts">
const props = defineProps<{
  error: { statusCode?: number; message?: string } | null;
}>();

const { t } = useI18n();
</script>

<template>
  <div class="flex min-h-screen flex-col items-center justify-center p-4 text-center">
    <h1 class="text-2xl font-bold text-gray-900 dark:text-white [text-wrap:balance]">
      {{ t('error.title') }}
    </h1>
    <p class="mt-2 text-sm text-gray-500 dark:text-gray-400">
      {{ t('error.generic') }}
    </p>
    <p
      v-if="props.error?.statusCode"
      class="mt-1 font-mono text-xs text-gray-400"
    >
      {{ props.error.statusCode }}
    </p>
    <UButton class="mt-6" to="/" color="primary" data-testid="error-back-home">
      {{ t('error.backHome') }}
    </UButton>
  </div>
</template>
