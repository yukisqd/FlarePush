<script setup lang="ts">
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
  <UCard class="shadow-sm hover:shadow transition-shadow">
    <template #header>
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2">
          <UIcon name="i-heroicons-fire" class="w-6 h-6 text-orange-500" />
          <h3 class="text-base font-semibold text-gray-900 dark:text-white">
            {{ app.name }}
          </h3>
        </div>
        <UBadge
          :color="app.isActive ? 'green' : 'gray'"
          variant="subtle"
          size="sm"
        >
          {{ app.isActive ? 'Active' : 'Inactive' }}
        </UBadge>
      </div>
    </template>

    <div class="space-y-3">
      <div>
        <label class="text-xs font-medium text-gray-500 dark:text-gray-400 block mb-1">
          Firebase Project ID
        </label>
        <code class="px-2 py-1 rounded bg-gray-100 dark:bg-gray-800 text-xs font-mono text-gray-700 dark:text-gray-300">
          {{ app.firebaseProjectId }}
        </code>
      </div>

      <div class="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400 pt-2 border-t border-gray-100 dark:border-gray-800">
        <span>Registered</span>
        <span>{{ formattedDate }}</span>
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

        <div class="flex items-center gap-1">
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
