<script setup lang="ts">
import { computed } from 'vue';
import type { AppResponse } from '@flare/shared';
import { formatLocaleDate } from '../../../shared/lib/ui-locale';

const props = defineProps<{
  app: AppResponse;
  loading?: boolean;
}>();

const { t, locale } = useI18n();

const emit = defineEmits<{
  (e: 'toggle-status', app: AppResponse): void;
  (e: 'edit', app: AppResponse): void;
  (e: 'delete', app: AppResponse): void;
}>();

const formattedDate = computed(() =>
  formatLocaleDate(props.app.createdAt, locale.value)
);
</script>

<template>
  <UCard
    class="transition-shadow duration-150 hover:ring-accented"
    :ui="{ header: 'px-4 py-3 sm:px-4', body: 'px-4 py-4 sm:px-4 sm:py-4', footer: 'px-2 py-2 sm:px-2' }"
  >
    <template #header>
      <div class="flex items-center justify-between gap-3">
        <div class="flex min-w-0 items-center gap-2.5">
          <div class="flex items-center justify-center shrink-0 size-7 rounded-md bg-primary/10 text-primary">
            <UIcon name="i-heroicons-squares-2x2" class="w-4 h-4" aria-hidden="true" />
          </div>
          <h2 class="truncate text-sm font-semibold text-highlighted">
            {{ app.name }}
          </h2>
        </div>
        <span class="flex shrink-0 items-center gap-1.5 text-xs" :class="app.isActive ? 'text-success' : 'text-muted'">
          <span class="size-1.5 rounded-full" :class="app.isActive ? 'bg-success' : 'bg-(--ui-text-dimmed)'" aria-hidden="true" />
          {{ app.isActive ? t('app.card.active') : t('app.card.inactive') }}
        </span>
      </div>
    </template>

    <div class="space-y-3">
      <div>
        <p class="text-xs text-muted mb-1">
          {{ t('app.card.projectId') }}
        </p>
        <div class="rounded-md bg-muted px-2.5 py-1.5 text-xs font-mono text-toned truncate select-all">
          {{ app.firebaseProjectId }}
        </div>
      </div>

      <div class="flex items-center justify-between text-xs text-muted">
        <span>{{ t('app.card.registered') }}</span>
        <span class="font-mono tabular-nums text-toned">{{ formattedDate }}</span>
      </div>
    </div>

    <template #footer>
      <div class="flex items-center justify-between gap-2">
        <UButton
          size="xs"
          :color="app.isActive ? 'neutral' : 'primary'"
          :variant="app.isActive ? 'ghost' : 'soft'"
          :loading="loading"
          class="text-xs"
          @click="emit('toggle-status', app)"
        >
          {{ app.isActive ? t('apps.deactivate') : t('apps.activate') }}
        </UButton>

        <div class="flex items-center gap-1">
          <UButton
            size="xs"
            color="neutral"
            variant="ghost"
            icon="i-heroicons-pencil-square"
            class="text-xs"
            @click="emit('edit', app)"
          >
            {{ t('common.edit') }}
          </UButton>
          <UButton
            size="xs"
            color="error"
            variant="ghost"
            icon="i-heroicons-trash"
            :aria-label="t('app.card.deleteAppAria')"
            @click="emit('delete', app)"
          />
        </div>
      </div>
    </template>
  </UCard>
</template>
