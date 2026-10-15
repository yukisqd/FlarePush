<script setup lang="ts">
import { computed } from 'vue';
import type { AppResponse } from '@flare/shared';

const { t } = useI18n();

const props = defineProps<{
  modelValue: string[];
  apps: AppResponse[];
  disabled?: boolean;
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: string[]): void;
}>();

const activeApps = computed(() => props.apps.filter((a) => a.isActive));

const isAllSelected = computed(
  () =>
    activeApps.value.length > 0 &&
    activeApps.value.every((a) => props.modelValue.includes(a.id))
);

const toggleApp = (appId: string) => {
  if (props.disabled) return;
  const current = [...props.modelValue];
  const index = current.indexOf(appId);
  if (index > -1) {
    current.splice(index, 1);
  } else {
    current.push(appId);
  }
  emit('update:modelValue', current);
};

const selectAll = () => {
  if (props.disabled) return;
  emit('update:modelValue', activeApps.value.map((a) => a.id));
};

const deselectAll = () => {
  if (props.disabled) return;
  emit('update:modelValue', []);
};
</script>

<template>
  <div class="space-y-4">
    <!-- Header Toolbar with divider -->
    <div class="flex items-center justify-between pb-3 border-b border-[#D4D4DB] dark:border-[#2A2B2C]">
      <div>
        <label class="block text-xs font-bold uppercase tracking-wider text-[#10101C] dark:text-[#F2F2F2]">
          {{ t('send.targetApplications') }} <span class="text-red-500">*</span>
        </label>
        <p class="text-[11px] text-[#71717B] dark:text-[#A3A3A3] mt-0.5">
          {{ t('send.targetHint') }}
        </p>
      </div>

      <div class="flex items-center gap-1.5">
        <UButton
          size="xs"
          color="primary"
          variant="ghost"
          class="uppercase text-[11px] font-bold tracking-wider"
          :disabled="disabled || activeApps.length === 0 || isAllSelected"
          @click="selectAll"
        >
          {{ t('send.selectAll') }}
        </UButton>
        <span class="text-[#D4D4DB] dark:text-[#2A2B2C] text-xs" aria-hidden="true">|</span>
        <UButton
          size="xs"
          color="neutral"
          variant="ghost"
          class="uppercase text-[11px] font-bold tracking-wider"
          :disabled="disabled || modelValue.length === 0"
          @click="deselectAll"
        >
          {{ t('send.deselectAll') }}
        </UButton>
      </div>
    </div>

    <!-- Empty State -->
    <div
      v-if="apps.length === 0"
      class="p-6 border border-dashed border-[#D4D4DB] dark:border-[#2A2B2C] text-center text-xs uppercase tracking-wider text-[#71717B] bg-[#EDEDF5]/50 dark:bg-[#161718]/50"
    >
      {{ t('send.noApps') }}
    </div>

    <!-- App Cards Grid with Sharp Selection -->
    <div v-else class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
      <label
        v-for="app in apps"
        :key="app.id"
        class="group relative flex items-center p-3 border transition-colors duration-150 select-none"
        :class="[
          !app.isActive || disabled
            ? 'opacity-40 bg-[#EDEDF5] dark:bg-[#161718] border-[#D4D4DB] dark:border-[#2A2B2C] cursor-not-allowed'
            : modelValue.includes(app.id)
            ? 'border-[#0000F2] dark:border-[#4545FF] bg-[#0000F2]/10 dark:bg-[#4545FF]/10 ring-1 ring-[#0000F2] dark:ring-[#4545FF] cursor-pointer'
            : 'border-[#D4D4DB] dark:border-[#2A2B2C] hover:border-[#0000F2] dark:hover:border-[#4545FF] bg-white dark:bg-[#161718] cursor-pointer',
        ]"
      >
        <div class="flex items-center h-5 mr-3">
          <UCheckbox
            :model-value="modelValue.includes(app.id)"
            :disabled="!app.isActive || disabled"
            :data-testid="`app-selector-${app.id}`"
            :data-app-name="app.name"
            :aria-label="app.name"
            @update:model-value="app.isActive && toggleApp(app.id)"
          />
        </div>

        <div class="flex-1 min-w-0">
          <p
            class="text-xs font-bold uppercase tracking-wider truncate transition-colors"
            :class="[
              modelValue.includes(app.id)
                ? 'text-[#0000F2] dark:text-[#4545FF]'
                : 'text-[#10101C] dark:text-[#F2F2F2]'
            ]"
          >
            {{ app.name }}
          </p>
          <p
            class="text-[11px] font-mono truncate mt-0.5 text-[#71717B] dark:text-[#A3A3A3]"
          >
            {{ app.firebaseProjectId }}
          </p>
        </div>

        <UBadge
          v-if="!app.isActive"
          color="neutral"
          variant="solid"
          size="xs"
          class="ml-2 uppercase text-[9px] font-bold tracking-widest px-1.5 py-0.5"
        >
          {{ t('send.inactiveApp') }}
        </UBadge>
      </label>
    </div>

    <p
      v-if="modelValue.length === 0 && activeApps.length > 0"
      role="status"
      aria-live="polite"
      class="text-xs text-amber-600 dark:text-amber-400 flex items-center gap-1 font-semibold uppercase tracking-wider text-[11px]"
    >
      <UIcon name="i-heroicons-exclamation-triangle" class="w-4 h-4" aria-hidden="true" />
      {{ t('send.needOneApp') }}
    </p>
  </div>
</template>
