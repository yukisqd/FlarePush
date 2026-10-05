<script setup lang="ts">
import { computed } from 'vue';
import type { AppResponse } from '@flare/shared';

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
    <div class="flex items-center justify-between pb-3 border-b border-gray-200/80 dark:border-gray-800/80">
      <div>
        <label class="block text-sm font-semibold tracking-tight text-gray-900 dark:text-white">
          Target Applications <span class="text-red-500">*</span>
        </label>
        <p class="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
          Select one or more active Firebase projects to multicast this campaign.
        </p>
      </div>

      <div class="flex items-center gap-1.5">
        <UButton
          size="xs"
          color="primary"
          variant="ghost"
          :disabled="disabled || activeApps.length === 0 || isAllSelected"
          @click="selectAll"
        >
          Select All Active
        </UButton>
        <span class="text-gray-300 dark:text-gray-700 text-xs">|</span>
        <UButton
          size="xs"
          color="neutral"
          variant="ghost"
          :disabled="disabled || modelValue.length === 0"
          @click="deselectAll"
        >
          Deselect All
        </UButton>
      </div>
    </div>

    <!-- Empty State -->
    <div
      v-if="apps.length === 0"
      class="p-6 rounded-xl border border-dashed border-gray-200 dark:border-gray-800 text-center text-xs text-gray-500 bg-gray-50/50 dark:bg-gray-900/30"
    >
      No registered applications found. Please register an application first.
    </div>

    <!-- App Cards Grid with Indented Checkbox Row Layout -->
    <div v-else class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
      <div
        v-for="app in apps"
        :key="app.id"
        class="group relative flex items-center p-3.5 rounded-xl border transition-all duration-150 select-none cursor-pointer"
        :class="[
          !app.isActive
            ? 'opacity-50 bg-gray-100/70 dark:bg-gray-800/40 border-gray-200 dark:border-gray-800 cursor-not-allowed'
            : modelValue.includes(app.id)
            ? 'border-primary-500 bg-primary-50/80 dark:bg-primary-950/60 ring-1 ring-primary-500 shadow-xs'
            : 'border-gray-200 dark:border-gray-800 hover:border-gray-300 dark:hover:border-gray-700 bg-white dark:bg-gray-900 hover:bg-gray-50 dark:hover:bg-gray-800/60 shadow-xs',
        ]"
        @click="app.isActive && toggleApp(app.id)"
      >
        <div class="flex items-center h-5 mr-3" @click.stop>
          <UCheckbox
            :model-value="modelValue.includes(app.id)"
            :disabled="!app.isActive || disabled"
            :data-testid="`app-selector-${app.id}`"
            :data-app-name="app.name"
            @update:model-value="app.isActive && toggleApp(app.id)"
          />
        </div>

        <div class="flex-1 min-w-0">
          <p
            class="text-xs font-semibold truncate transition-colors"
            :class="[
              modelValue.includes(app.id)
                ? 'text-primary-950 dark:text-primary-100 font-bold'
                : 'text-gray-900 dark:text-gray-100 group-hover:text-primary-600 dark:group-hover:text-primary-400'
            ]"
          >
            {{ app.name }}
          </p>
          <p
            class="text-[11px] font-mono truncate mt-0.5"
            :class="[
              modelValue.includes(app.id)
                ? 'text-primary-800 dark:text-primary-300'
                : 'text-gray-500 dark:text-gray-400'
            ]"
          >
            {{ app.firebaseProjectId }}
          </p>
        </div>

        <UBadge
          v-if="!app.isActive"
          color="neutral"
          variant="solid"
          size="xs"
          class="ml-2 font-medium"
        >
          Inactive
        </UBadge>
      </div>
    </div>

    <p
      v-if="modelValue.length === 0 && activeApps.length > 0"
      class="text-xs text-amber-600 dark:text-amber-400 flex items-center gap-1 font-medium"
    >
      <UIcon name="i-heroicons-exclamation-triangle" class="w-4 h-4" />
      At least 1 active application must be selected.
    </p>
  </div>
</template>
