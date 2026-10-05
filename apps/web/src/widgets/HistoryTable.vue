<script setup lang="ts">
const props = defineProps<{
  notifications: any[];
  loading?: boolean;
}>();

const emit = defineEmits<{
  (e: 'view-detail', notification: any): void;
}>();

const columns = [
  {
    key: 'notification',
    label: 'Notification',
    class: 'w-5/12 min-w-[280px]',
  },
  {
    key: 'status',
    label: 'Status',
    class: 'w-36 min-w-[130px]',
  },
  {
    key: 'targets',
    label: 'Target Applications',
    class: 'w-48 min-w-[180px]',
  },
  {
    key: 'stats',
    label: 'Delivery Stats',
    class: 'w-40 min-w-[140px]',
  },
  {
    key: 'createdAt',
    label: 'Sent At',
    class: 'w-40 min-w-[140px]',
  },
  {
    key: 'actions',
    label: '',
    class: 'w-24 text-right',
  },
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
  <div class="border border-gray-200/80 dark:border-gray-800/80 rounded-2xl overflow-hidden bg-white dark:bg-gray-900 shadow-xs">
    <UTable
      :columns="columns"
      :rows="notifications"
      :loading="loading"
      :ui="{
        wrapper: 'relative overflow-x-auto',
        base: 'min-w-full table-fixed',
        divide: 'divide-y divide-gray-200/80 dark:divide-gray-800/80',
        thead: 'bg-gray-50/80 dark:bg-gray-900/60',
        tbody: 'divide-y divide-gray-100 dark:divide-gray-800/60',
        th: {
          padding: 'px-6 py-4',
          font: 'font-semibold text-xs tracking-wider uppercase text-gray-500 dark:text-gray-400',
        },
        td: {
          padding: 'px-6 py-4.5',
          color: 'text-gray-700 dark:text-gray-300',
          size: 'text-xs',
        },
      }"
      :empty-state="{ icon: 'i-heroicons-paper-airplane', label: 'No notifications dispatched yet.' }"
    >
      <!-- Title & Body -->
      <template #notification-data="{ row }">
        <div class="space-y-1 pr-6 max-w-sm py-1">
          <div class="font-semibold text-sm text-gray-900 dark:text-white leading-snug truncate">
            {{ row.title }}
          </div>
          <div class="text-xs text-gray-500 dark:text-gray-400 leading-relaxed line-clamp-2">
            {{ row.body }}
          </div>
        </div>
      </template>

      <!-- Status Badge -->
      <template #status-data="{ row }">
        <div class="py-1">
          <UBadge
            :color="getStatusBadge(row.status).color"
            variant="subtle"
            size="sm"
            class="flex items-center gap-1.5 w-fit font-medium px-2.5 py-1"
          >
            <UIcon :name="getStatusBadge(row.status).icon" class="w-3.5 h-3.5" />
            <span>{{ getStatusBadge(row.status).label }}</span>
          </UBadge>
        </div>
      </template>

      <!-- Target Apps -->
      <template #targets-data="{ row }">
        <div class="flex flex-wrap items-center gap-1.5 py-1 max-w-xs">
          <UBadge
            v-for="app in (row.targetApps || [])"
            :key="app.id"
            color="gray"
            variant="soft"
            size="xs"
            class="font-medium px-2 py-0.5"
          >
            {{ app.name }}
          </UBadge>
          <span v-if="!row.targetApps?.length" class="text-xs text-gray-400 font-mono">
            {{ row.targetAppIds?.length || 0 }} app(s)
          </span>
        </div>
      </template>

      <!-- Delivery Stats -->
      <template #stats-data="{ row }">
        <div class="flex items-center gap-3 text-xs font-mono py-1">
          <span class="inline-flex items-center gap-1.5 text-green-600 dark:text-green-400 font-semibold bg-green-50/70 dark:bg-green-950/40 px-2 py-1 rounded-md">
            <UIcon name="i-heroicons-arrow-up-right" class="w-3.5 h-3.5" />
            {{ row.totalSuccess || 0 }}
          </span>
          <span
            v-if="row.totalFailure > 0"
            class="inline-flex items-center gap-1.5 text-red-500 font-semibold bg-red-50/70 dark:bg-red-950/40 px-2 py-1 rounded-md"
          >
            <UIcon name="i-heroicons-arrow-down-right" class="w-3.5 h-3.5" />
            {{ row.totalFailure }}
          </span>
        </div>
      </template>

      <!-- Created At -->
      <template #createdAt-data="{ row }">
        <span class="text-xs font-mono text-gray-500 dark:text-gray-400 whitespace-nowrap block py-1">
          {{ formatDate(row.createdAt) }}
        </span>
      </template>

      <!-- Actions -->
      <template #actions-data="{ row }">
        <div class="flex justify-end py-1">
          <UButton
            size="xs"
            color="gray"
            variant="ghost"
            icon="i-heroicons-chart-bar"
            class="font-medium hover:bg-gray-100 dark:hover:bg-gray-800"
            @click="emit('view-detail', row)"
          >
            Details
          </UButton>
        </div>
      </template>
    </UTable>
  </div>
</template>
