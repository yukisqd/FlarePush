<script setup lang="ts">
import { ImageManagerTable } from '../../src/widgets';

definePageMeta({ middleware: ['auth'] });

const { t } = useI18n();
</script>

<template>
  <div class="space-y-5">
    <div>
      <h1 class="text-xl font-semibold tracking-tight text-highlighted [text-wrap:balance]">
        {{ t('images.title') }}
      </h1>
      <p class="text-sm text-muted mt-1">
        {{ t('images.subtitle') }}
      </p>
    </div>
    <ImageManagerTable />
  </div>
</template>
