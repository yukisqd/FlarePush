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
    class="shadow-xs hover:shadow-md transition-all duration-200 border border-gray-200/80 dark:border-gray-800/80 rounded-xl"
  >
    <template #header>
      <div class="flex items-center justify-between px-6 py-4">
        <div class="flex items-center gap-2.5">
          <div class="flex items-center justify-center shrink-0 p-1.5 rounded-lg bg-orange-50 dark:bg-orange-950/60 text-orange-500">
            <UIcon name="i-heroicons-fire" class="w-5 h-5" />
          </div>
          <h3 class="text-base font-semibold tracking-tight text-gray-900 dark:text-white">
            {{ app.name }}
          </h3>
        </div>
        <UBadge
          :color="app.isActive ? 'success' : 'neutral'"
          variant="subtle"
          size="sm"
          class="font-medium"
        >
          {{ app.isActive ? t('app.card.active') : t('app.card.inactive') }}
        </UBadge>
      </div>
    </template>

    <div class="space-y-4 p-6">
      <div>
        <label class="text-xs font-medium text-gray-500 dark:text-gray-400 block mb-1.5">
          {{ t('app.card.projectId') }}
        </label>
        <div class="px-2.5 py-1.5 rounded-md bg-gray-50 dark:bg-gray-900 border border-gray-200/80 dark:border-gray-800 text-xs font-mono text-gray-800 dark:text-gray-200 truncate select-all">
          {{ app.firebaseProjectId }}
        </div>
      </div>

      <div class="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400 pt-3 border-t border-gray-100 dark:border-gray-800/80">
        <span>{{ t('app.card.registered') }}</span>
        <span class="font-mono text-gray-600 dark:text-gray-300">{{ formattedDate }}</span>
      </div>
    </div>

    <template #footer>
      <div class="flex items-center justify-between gap-2 px-6 py-4">
        <UButton
          size="xs"
          :color="app.isActive ? 'error' : 'success'"
          variant="soft"
          :loading="loading"
          @click="emit('toggle-status', app)"
        >
          {{ app.isActive ? 'Deactivate' : 'Activate' }}
        </UButton>

        <div class="flex items-center gap-1.5">
          <UButton
            size="xs"
            color="neutral"
            variant="ghost"
            icon="i-heroicons-pencil-square"
            @click="emit('edit', app)"
          >
            Edit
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
