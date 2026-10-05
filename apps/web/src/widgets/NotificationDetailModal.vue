<script setup lang="ts">
import type { NotificationDetail } from '../entities/notification';

const props = defineProps<{
  modelValue: boolean;
  notification: NotificationDetail | null;
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void;
}>();

const getStatusBadge = (
  status?: string
): {
  color: 'green' | 'amber' | 'red' | 'blue';
  label: string;
  icon: string;
} => {
  switch (status?.toLowerCase()) {
    case 'completed':
      return { color: 'green', label: 'Completed', icon: 'i-heroicons-check-circle' };
    case 'partial':
      return { color: 'amber', label: 'Partial Success', icon: 'i-heroicons-exclamation-triangle' };
    case 'failed':
      return { color: 'red', label: 'Failed', icon: 'i-heroicons-x-circle' };
    case 'queued':
    default:
      return { color: 'blue', label: 'Queued', icon: 'i-heroicons-clock' };
  }
};
</script>

<template>
  <UModal :model-value="modelValue" @update:model-value="emit('update:modelValue', $event)">
    <UCard v-if="notification" class="w-full">
      <template #header>
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-2">
            <h3 class="text-base font-semibold text-gray-900 dark:text-white">
              Notification Delivery Breakdown
            </h3>
            <UBadge
              :color="getStatusBadge(notification.status).color"
              variant="subtle"
              size="xs"
              class="flex items-center gap-1"
            >
              <UIcon :name="getStatusBadge(notification.status).icon" class="w-3 h-3" />
              <span>{{ getStatusBadge(notification.status).label }}</span>
            </UBadge>
          </div>
          <UButton
            color="gray"
            variant="ghost"
            icon="i-heroicons-x-mark-20-solid"
            class="-my-1"
            @click="emit('update:modelValue', false)"
          />
        </div>
      </template>

      <div class="space-y-5">
        <!-- Message Summary -->
        <div class="p-3 bg-gray-50 dark:bg-gray-800/50 rounded-lg border border-gray-200 dark:border-gray-800 space-y-1">
          <h4 class="text-xs font-semibold text-gray-900 dark:text-white">
            {{ notification.title }}
          </h4>
          <p class="text-xs text-gray-600 dark:text-gray-300">
            {{ notification.body }}
          </p>
          <div v-if="notification.imageUrl" class="pt-1">
            <span class="text-[11px] text-gray-500">Image:</span>
            <a
              :href="notification.imageUrl"
              target="_blank"
              class="text-[11px] text-primary-600 underline ml-1 truncate inline-block max-w-xs"
            >
              {{ notification.imageUrl }}
            </a>
          </div>
        </div>

        <!-- Per-App Delivery Results -->
        <div>
          <h4 class="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-2">
            Target Applications & Outcomes
          </h4>

          <div
            v-if="notification.deliveries.length === 0"
            class="p-4 rounded border border-dashed border-gray-200 dark:border-gray-800 text-center text-xs text-gray-500"
          >
            Delivery jobs are queued in BullMQ. Results will appear once processed by workers.
          </div>

          <div v-else class="space-y-3">
            <div
              v-for="delivery in notification.deliveries"
              :key="delivery.id"
              class="p-3 rounded-lg border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 space-y-2"
            >
              <div class="flex items-center justify-between">
                <div>
                  <span class="text-xs font-semibold text-gray-900 dark:text-white">
                    {{ delivery.appName || 'Application' }}
                  </span>
                  <span v-if="delivery.firebaseProjectId" class="text-[11px] text-gray-500 font-mono ml-1.5">
                    ({{ delivery.firebaseProjectId }})
                  </span>
                </div>

                <div class="flex items-center gap-2 text-xs">
                  <span class="text-green-600 dark:text-green-400 font-semibold">
                    ✓ {{ delivery.successCount }} sent
                  </span>
                  <span
                    v-if="delivery.failureCount > 0"
                    class="text-red-500 font-semibold"
                  >
                    ✗ {{ delivery.failureCount }} failed
                  </span>
                </div>
              </div>

              <!-- Error details if failures occurred -->
              <div
                v-if="delivery.error"
                class="mt-2 p-2 bg-red-50/50 dark:bg-red-950/30 rounded border border-red-100 dark:border-red-900/50 text-xs text-red-600 dark:text-red-400 font-mono overflow-x-auto max-h-32"
              >
                <pre class="text-[11px]">{{ JSON.stringify(delivery.error, null, 2) }}</pre>
              </div>
            </div>
          </div>
        </div>
      </div>

      <template #footer>
        <div class="flex justify-end">
          <UButton
            color="gray"
            variant="solid"
            size="xs"
            @click="emit('update:modelValue', false)"
          >
            Close
          </UButton>
        </div>
      </template>
    </UCard>
  </UModal>
</template>
