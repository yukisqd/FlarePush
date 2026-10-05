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
  { key: 'maskedToken', label: 'Device Token (Masked)' },
  { key: 'platform', label: 'Platform' },
  { key: 'lastSeen', label: 'Last Seen' },
  { key: 'actions', label: 'Actions' },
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
  <div class="border border-gray-200 dark:border-gray-800 rounded-lg overflow-hidden bg-white dark:bg-gray-900">
    <UTable
      :columns="columns"
      :rows="devices"
      :loading="loading"
      :empty-state="{ icon: 'i-heroicons-device-phone-mobile', label: 'No devices registered for this application.' }"
    >
      <template #maskedToken-data="{ row }">
        <code class="px-2 py-1 rounded bg-gray-100 dark:bg-gray-800 text-xs font-mono text-gray-800 dark:text-gray-200">
          {{ row.maskedToken }}
        </code>
      </template>

      <template #platform-data="{ row }">
        <UBadge
          :color="getPlatformBadgeColor(row.platform)"
          variant="subtle"
          size="xs"
          class="capitalize"
        >
          {{ row.platform }}
        </UBadge>
      </template>

      <template #lastSeen-data="{ row }">
        <span class="text-xs text-gray-500 dark:text-gray-400">
          {{ formatDate(row.lastSeen) }}
        </span>
      </template>

      <template #actions-data="{ row }">
        <UButton
          size="xs"
          color="red"
          variant="ghost"
          icon="i-heroicons-trash"
          @click="emit('delete', row)"
        >
          Delete
        </UButton>
      </template>
    </UTable>
  </div>
</template>
