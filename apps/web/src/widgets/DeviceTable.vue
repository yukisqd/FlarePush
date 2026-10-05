<script setup lang="ts">
import type { DeviceResponse } from '@flare/shared';

const props = defineProps<{
  devices: DeviceResponse[];
  loading?: boolean;
}>();

const emit = defineEmits<{
  (e: 'delete', device: DeviceResponse): void;
}>();

const columns = [
  {
    key: 'maskedToken',
    label: 'Device Token (Masked)',
    class: 'w-6/12 min-w-[280px]',
  },
  {
    key: 'platform',
    label: 'Platform',
    class: 'w-36 min-w-[130px]',
  },
  {
    key: 'lastSeen',
    label: 'Last Seen',
    class: 'w-48 min-w-[160px]',
  },
  {
    key: 'actions',
    label: '',
    class: 'w-24 text-right',
  },
];

const getPlatformBadgeColor = (platform: string) => {
  switch (platform.toLowerCase()) {
    case 'android':
      return 'green';
    case 'ios':
      return 'blue';
    case 'web':
      return 'orange';
    default:
      return 'gray';
  }
};

const formatDate = (dateStr: string) => {
  try {
    return new Date(dateStr).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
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
      :rows="devices"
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
      :empty-state="{ icon: 'i-heroicons-device-phone-mobile', label: 'No devices registered for this application.' }"
    >
      <template #maskedToken-data="{ row }">
        <div class="py-1">
          <code class="px-2.5 py-1.5 rounded-md bg-gray-50 dark:bg-gray-800 text-xs font-mono text-gray-800 dark:text-gray-200 border border-gray-200/60 dark:border-gray-700/60 select-all">
            {{ row.maskedToken }}
          </code>
        </div>
      </template>

      <template #platform-data="{ row }">
        <div class="py-1">
          <UBadge
            :color="getPlatformBadgeColor(row.platform)"
            variant="subtle"
            size="sm"
            class="capitalize font-medium px-2.5 py-1"
          >
            {{ row.platform }}
          </UBadge>
        </div>
      </template>

      <template #lastSeen-data="{ row }">
        <span class="text-xs font-mono text-gray-500 dark:text-gray-400 whitespace-nowrap block py-1">
          {{ formatDate(row.lastSeen) }}
        </span>
      </template>

      <template #actions-data="{ row }">
        <div class="flex justify-end py-1">
          <UButton
            size="xs"
            color="red"
            variant="ghost"
            icon="i-heroicons-trash"
            class="hover:bg-red-50 dark:hover:bg-red-950/40"
            @click="emit('delete', row)"
          >
            Delete
          </UButton>
        </div>
      </template>
    </UTable>
  </div>
</template>
