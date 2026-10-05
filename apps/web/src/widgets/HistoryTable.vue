<script setup lang="ts">
import { computed } from 'vue';

const props = defineProps<{
  notifications: any[];
  loading?: boolean;
}>();

const emit = defineEmits<{
  (e: 'view-detail', notification: any): void;
}>();

const columns = [
  { key: 'notification', label: 'Notification' },
  { key: 'status', label: 'Status' },
  { key: 'targets', label: 'Target Applications' },
  { key: 'stats', label: 'Delivery Stats' },
  { key: 'createdAt', label: 'Sent At' },
  { key: 'actions', label: 'Actions' },
];

const getStatusBadge = (
  status: string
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

const formatDate = (dateStr: string) => {
  try {
    return new Date(dateStr).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return dateStr;
  }
};
</script>

<template>
  <div class="border border-gray-200 dark:border-gray-800 rounded-lg overflow-hidden bg-white dark:bg-gray-900">
    <UTable
      :columns="columns"
      :rows="notifications"
      :loading="loading"
      :empty-state="{ icon: 'i-heroicons-paper-airplane', label: 'No notifications dispatched yet.' }"
    >
      <!-- Title & Body -->
      <template #notification-data="{ row }">
        <div class="max-w-xs sm:max-w-sm truncate">
          <div class="font-semibold text-xs text-gray-900 dark:text-white truncate">
            {{ row.title }}
          </div>
          <div class="text-xs text-gray-500 dark:text-gray-400 truncate mt-0.5">
            {{ row.body }}
          </div>
        </div>
      </template>

      <!-- Status Badge -->
      <template #status-data="{ row }">
        <UBadge
          :color="getStatusBadge(row.status).color"
          variant="subtle"
          size="xs"
          class="flex items-center gap-1 w-fit"
        >
          <UIcon :name="getStatusBadge(row.status).icon" class="w-3.5 h-3.5" />
          <span>{{ getStatusBadge(row.status).label }}</span>
        </UBadge>
      </template>

      <!-- Target Apps -->
      <template #targets-data="{ row }">
        <div class="flex flex-wrap gap-1 max-w-xs">
          <UBadge
            v-for="app in (row.targetApps || [])"
            :key="app.id"
            color="gray"
            variant="soft"
            size="xs"
          >
            {{ app.name }}
          </UBadge>
          <span v-if="!row.targetApps?.length" class="text-xs text-gray-400">
            {{ row.targetAppIds?.length || 0 }} app(s)
          </span>
        </div>
      </template>

      <!-- Delivery Stats -->
      <template #stats-data="{ row }">
        <div class="flex items-center gap-2 text-xs">
          <span class="inline-flex items-center gap-1 text-green-600 dark:text-green-400 font-medium">
            <UIcon name="i-heroicons-arrow-up-right" class="w-3.5 h-3.5" />
            {{ row.totalSuccess || 0 }}
          </span>
          <span
            v-if="row.totalFailure > 0"
            class="inline-flex items-center gap-1 text-red-500 font-medium"
          >
            <UIcon name="i-heroicons-arrow-down-right" class="w-3.5 h-3.5" />
            {{ row.totalFailure }}
          </span>
        </div>
      </template>

      <!-- Created At -->
      <template #createdAt-data="{ row }">
        <span class="text-xs text-gray-500 dark:text-gray-400">
          {{ formatDate(row.createdAt) }}
        </span>
      </template>

      <!-- Actions -->
      <template #actions-data="{ row }">
        <UButton
          size="xs"
          color="gray"
          variant="ghost"
          icon="i-heroicons-chart-bar"
          @click="emit('view-detail', row)"
        >
          Details
        </UButton>
      </template>
    </UTable>
  </div>
</template>
