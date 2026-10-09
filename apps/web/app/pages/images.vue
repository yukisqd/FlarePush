<script setup lang="ts">
import { ImageManagerTable } from '../../src/widgets';

definePageMeta({ middleware: ['auth'] });

const { t } = useI18n();
</script>

<template>
  <div class="space-y-5">
    <div>
      <h2 class="text-xl font-semibold tracking-tight text-gray-900 dark:text-white">{{ t('images.title') }}</h2>
      <p class="text-sm text-gray-500 dark:text-gray-400 mt-1">{{ t('images.subtitle') }}</p>
    </div>
    <ImageManagerTable />
  </div>
</template>
