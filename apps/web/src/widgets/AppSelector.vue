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
  <div class="space-y-3">
    <div class="flex items-center justify-between">
      <label class="block text-sm font-medium text-gray-700 dark:text-gray-300">
        Target Applications <span class="text-red-500">*</span>
      </label>
      <div class="flex items-center gap-2 text-xs">
        <button
          type="button"
          class="text-primary-600 hover:text-primary-700 dark:text-primary-400 font-medium cursor-pointer"
          :disabled="disabled || activeApps.length === 0"
          @click="selectAll"
        >
          Select All Active
        </button>
        <span class="text-gray-300 dark:text-gray-600">|</span>
        <button
          type="button"
          class="text-gray-500 hover:text-gray-700 dark:text-gray-400 font-medium cursor-pointer"
          :disabled="disabled || modelValue.length === 0"
          @click="deselectAll"
        >
          Deselect All
        </button>
      </div>
    </div>

    <div
      v-if="apps.length === 0"
      class="p-4 rounded-lg border border-dashed border-gray-200 dark:border-gray-800 text-center text-xs text-gray-500"
    >
      No registered applications found. Please register an application first.
    </div>

    <div v-else class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
      <div
        v-for="app in apps"
        :key="app.id"
        class="relative flex items-center p-3 rounded-lg border transition-all cursor-pointer select-none"
        :class="[
          !app.isActive
            ? 'opacity-50 bg-gray-50 dark:bg-gray-900 border-gray-200 dark:border-gray-800 cursor-not-allowed'
            : modelValue.includes(app.id)
            ? 'border-primary-500 bg-primary-50/50 dark:bg-primary-950/20 ring-1 ring-primary-500'
            : 'border-gray-200 dark:border-gray-800 hover:border-gray-300 dark:hover:border-gray-700 bg-white dark:bg-gray-900',
        ]"
        @click="app.isActive && toggleApp(app.id)"
      >
        <div class="flex items-center h-5">
          <input
            type="checkbox"
            :checked="modelValue.includes(app.id)"
            :disabled="!app.isActive || disabled"
            class="h-4 w-4 rounded border-gray-300 text-primary-600 focus:ring-primary-500"
          />
        </div>
        <div class="ml-3 flex-1 min-w-0">
          <p class="text-xs font-semibold text-gray-900 dark:text-white truncate">
            {{ app.name }}
          </p>
          <p class="text-[11px] text-gray-500 dark:text-gray-400 font-mono truncate">
            {{ app.firebaseProjectId }}
          </p>
        </div>
        <UBadge
          v-if="!app.isActive"
          color="gray"
          variant="subtle"
          size="xs"
          class="ml-2"
        >
          Inactive
        </UBadge>
      </div>
    </div>

    <p
      v-if="modelValue.length === 0 && activeApps.length > 0"
      class="text-xs text-amber-600 dark:text-amber-400"
    >
      At least 1 active application must be selected.
    </p>
  </div>
</template>
