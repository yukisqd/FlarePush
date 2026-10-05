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
      // User non-negotiable: Partial success is a status, not a green check!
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
    <UCard
      v-if="notification"
      :ui="{
        header: { padding: 'px-6 py-4.5' },
        body: { padding: 'p-6' },
        footer: { padding: 'px-6 py-4' },
      }"
      class="w-full rounded-2xl shadow-xl border border-gray-200/80 dark:border-gray-800/80"
    >
      <template #header>
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-3">
            <h3 class="text-base font-semibold tracking-tight text-gray-900 dark:text-white">
              Notification Delivery Breakdown
            </h3>
            <UBadge
              :color="getStatusBadge(notification.status).color"
              variant="subtle"
              size="xs"
              class="flex items-center gap-1 font-medium"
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

      <div class="space-y-6">
        <!-- Message Summary -->
        <div class="p-4 bg-gray-50/80 dark:bg-gray-800/50 rounded-xl border border-gray-200/80 dark:border-gray-800 space-y-1.5">
          <h4 class="text-xs font-bold text-gray-900 dark:text-white tracking-tight">
            {{ notification.title }}
          </h4>
          <p class="text-xs text-gray-600 dark:text-gray-300 leading-relaxed">
            {{ notification.body }}
          </p>
          <div v-if="notification.imageUrl" class="pt-1.5 flex items-center gap-1 text-[11px] text-gray-500">
            <span class="font-medium">Image:</span>
            <a
              :href="notification.imageUrl"
              target="_blank"
              class="text-primary-600 hover:text-primary-700 underline truncate inline-block max-w-sm font-mono"
            >
              {{ notification.imageUrl }}
            </a>
          </div>
        </div>

        <!-- Per-App Delivery Results -->
        <div>
          <h4 class="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-3">
            Target Applications & Multicast Outcomes
          </h4>

          <div
            v-if="notification.deliveries.length === 0"
            class="p-6 rounded-xl border border-dashed border-gray-200 dark:border-gray-800 text-center text-xs text-gray-500 bg-gray-50/40 dark:bg-gray-900/20"
          >
            Delivery jobs are queued in BullMQ. Results will appear once processed by workers.
          </div>

          <!-- Indented Delivery List -->
          <div v-else class="space-y-3.5 pl-3 border-l-2 border-primary-500/40">
            <div
              v-for="delivery in notification.deliveries"
              :key="delivery.id"
              class="p-4 rounded-xl border border-gray-200/80 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-xs space-y-2.5"
            >
              <div class="flex items-center justify-between">
                <div>
                  <span class="text-xs font-semibold text-gray-900 dark:text-white">
                    {{ delivery.appName || 'Application' }}
                  </span>
                  <span v-if="delivery.firebaseProjectId" class="text-[11px] text-gray-500 font-mono ml-2">
                    ({{ delivery.firebaseProjectId }})
                  </span>
                </div>

                <div class="flex items-center gap-3 text-xs font-mono">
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
                class="mt-2.5 p-3 bg-red-50/60 dark:bg-red-950/40 rounded-lg border border-red-200/80 dark:border-red-900/60 text-xs text-red-600 dark:text-red-400 font-mono overflow-x-auto max-h-36"
              >
                <pre class="text-[11px] leading-relaxed">{{ JSON.stringify(delivery.error, null, 2) }}</pre>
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
            size="sm"
            class="px-4 font-medium"
            @click="emit('update:modelValue', false)"
          >
            Close
          </UButton>
        </div>
      </template>
    </UCard>
  </UModal>
</template>
