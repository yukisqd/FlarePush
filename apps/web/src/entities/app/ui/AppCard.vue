<script setup lang="ts">
import { computed } from 'vue';
import type { AppResponse } from '@flare/shared';

const props = defineProps<{
  app: AppResponse;
  loading?: boolean;
}>();

const emit = defineEmits<{
  (e: 'toggle-status', app: AppResponse): void;
  (e: 'edit', app: AppResponse): void;
  (e: 'delete', app: AppResponse): void;
}>();

const formattedDate = computed(() => {
  try {
    return new Date(props.app.createdAt).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return props.app.createdAt;
  }
});
</script>

<template>
  <UCard
    :ui="{
      header: { padding: 'px-6 py-4.5' },
      body: { padding: 'p-6' },
      footer: { padding: 'px-6 py-4' },
    }"
    class="shadow-xs hover:shadow-md transition-all duration-200 border border-gray-200/80 dark:border-gray-800/80 rounded-xl"
  >
    <template #header>
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2.5">
          <div class="p-1.5 rounded-lg bg-orange-50 dark:bg-orange-950/60 text-orange-500">
            <UIcon name="i-heroicons-fire" class="w-5 h-5" />
          </div>
          <h3 class="text-base font-semibold tracking-tight text-gray-900 dark:text-white">
            {{ app.name }}
          </h3>
        </div>
        <UBadge
          :color="app.isActive ? 'green' : 'gray'"
          variant="subtle"
          size="sm"
          class="font-medium"
        >
          {{ app.isActive ? 'Active' : 'Inactive' }}
        </UBadge>
      </div>
    </template>

    <div class="space-y-4">
      <div>
        <label class="text-xs font-medium text-gray-500 dark:text-gray-400 block mb-1.5">
          Firebase Project ID
        </label>
        <div class="px-2.5 py-1.5 rounded-md bg-gray-50 dark:bg-gray-900 border border-gray-200/80 dark:border-gray-800 text-xs font-mono text-gray-800 dark:text-gray-200 truncate select-all">
          {{ app.firebaseProjectId }}
        </div>
      </div>

      <div class="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400 pt-3 border-t border-gray-100 dark:border-gray-800/80">
        <span>Registered</span>
        <span class="font-mono text-gray-600 dark:text-gray-300">{{ formattedDate }}</span>
      </div>
    </div>

    <template #footer>
      <div class="flex items-center justify-between gap-2">
        <UButton
          size="xs"
          :color="app.isActive ? 'red' : 'green'"
          variant="soft"
          :loading="loading"
          @click="emit('toggle-status', app)"
        >
          {{ app.isActive ? 'Deactivate' : 'Activate' }}
        </UButton>

        <div class="flex items-center gap-1.5">
          <UButton
            size="xs"
            color="gray"
            variant="ghost"
            icon="i-heroicons-pencil-square"
            @click="emit('edit', app)"
          >
            Edit
          </UButton>
          <UButton
            size="xs"
            color="red"
            variant="ghost"
            icon="i-heroicons-trash"
            @click="emit('delete', app)"
          />
        </div>
      </div>
    </template>
  </UCard>
</template>
