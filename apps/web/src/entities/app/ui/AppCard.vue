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
    class="hermes-shadow hover:border-[#0000F2] dark:hover:border-[#4545FF] transition-colors duration-150 border border-[#D4D4DB] dark:border-[#2A2B2C] bg-white dark:bg-[#161718]"
  >
    <template #header>
      <div class="flex items-center justify-between px-5 py-3.5 border-b border-[#D4D4DB] dark:border-[#2A2B2C]">
        <div class="flex items-center gap-2.5">
          <div class="flex items-center justify-center shrink-0 w-7 h-7 bg-[#0000F2] text-white">
            <UIcon name="i-heroicons-squares-2x2" class="w-4 h-4" aria-hidden="true" />
          </div>
          <h2 class="text-sm font-bold uppercase tracking-wider text-[#10101C] dark:text-[#F2F2F2]">
            {{ app.name }}
          </h2>
        </div>
        <UBadge
          :color="app.isActive ? 'primary' : 'neutral'"
          variant="solid"
          size="sm"
          class="uppercase text-[10px] font-bold tracking-widest px-2 py-0.5"
        >
          {{ app.isActive ? t('app.card.active') : t('app.card.inactive') }}
        </UBadge>
      </div>
    </template>

    <div class="space-y-4 p-5">
      <div>
        <label class="text-[11px] font-bold uppercase tracking-wider text-[#71717B] dark:text-[#A3A3A3] block mb-1.5">
          {{ t('app.card.projectId') }}
        </label>
        <div class="px-2.5 py-1.5 bg-[#EDEDF5] dark:bg-[#1F2022] border border-[#D4D4DB] dark:border-[#2A2B2C] text-xs font-mono text-[#10101C] dark:text-[#F2F2F2] truncate select-all">
          {{ app.firebaseProjectId }}
        </div>
      </div>

      <div class="flex items-center justify-between text-xs text-[#71717B] dark:text-[#A3A3A3] pt-3 border-t border-[#D4D4DB] dark:border-[#2A2B2C]">
        <span class="uppercase tracking-wider text-[11px] font-medium">{{ t('app.card.registered') }}</span>
        <span class="font-mono tabular-nums text-[#10101C] dark:text-[#F2F2F2]">{{ formattedDate }}</span>
      </div>
    </div>

    <template #footer>
      <div class="flex items-center justify-between gap-2 px-5 py-3 border-t border-[#D4D4DB] dark:border-[#2A2B2C] bg-[#EDEDF5]/40 dark:bg-[#1F2022]/40">
        <UButton
          size="xs"
          :color="app.isActive ? 'error' : 'primary'"
          variant="outline"
          :loading="loading"
          class="uppercase text-[11px] font-bold tracking-wider"
          @click="emit('toggle-status', app)"
        >
          {{ app.isActive ? t('apps.deactivate') : t('apps.activate') }}
        </UButton>

        <div class="flex items-center gap-1.5">
          <UButton
            size="xs"
            color="neutral"
            variant="ghost"
            icon="i-heroicons-pencil-square"
            class="uppercase text-[11px] font-bold tracking-wider"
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
