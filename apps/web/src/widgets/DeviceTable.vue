<script setup lang="ts">
import { computed } from 'vue';
import type { TableColumn } from '@nuxt/ui';
import type { DeviceResponse } from '@flare/shared';
import { formatLocaleDateTime } from '../shared/lib/ui-locale';

const props = defineProps<{
  devices: DeviceResponse[];
  loading?: boolean;
}>();

const emit = defineEmits<{
  (e: 'delete', device: DeviceResponse): void;
}>();

const { t, locale } = useI18n();

// Reactive, not a constant: column headers must follow a locale switch.
const columns = computed<TableColumn<DeviceResponse>[]>(() => [
  {
    accessorKey: 'maskedToken',
    header: t('devices.tokenHeader'),
  },
  {
    accessorKey: 'platform',
    header: t('devices.platformHeader'),
  },
  {
    accessorKey: 'lastSeen',
    header: t('devices.lastSeenHeader'),
  },
  {
    id: 'actions',
  },
]);

const getPlatformBadgeColor = (platform: string): 'success' | 'info' | 'warning' | 'neutral' => {
  switch (platform.toLowerCase()) {
    case 'android':
      return 'success';
    case 'ios':
      return 'info';
    case 'web':
      return 'warning';
    default:
      return 'neutral';
  }
};

const formatDate = (dateStr: string) =>
  formatLocaleDateTime(dateStr, locale.value);
</script>

<template>
  <div class="border border-default rounded-xl overflow-hidden bg-elevated">
    <UTable
      :data="devices"
      :columns="columns"
      :loading="loading"
    >
      <template #maskedToken-cell="{ row }">
        <div class="py-1">
          <code class="px-2.5 py-1.5 rounded-md bg-muted text-xs font-mono text-toned border border-default select-all">
            <span data-testid="device-token-cell">{{ row.original.maskedToken }}</span>
          </code>
        </div>
      </template>

      <template #platform-cell="{ row }">
        <div class="py-1">
          <UBadge
            :color="getPlatformBadgeColor(row.original.platform)"
            variant="subtle"
            size="sm"
            class="capitalize font-medium px-2.5 py-1"
          >
            {{ row.original.platform }}
          </UBadge>
        </div>
      </template>

      <template #lastSeen-cell="{ row }">
        <span class="text-xs font-mono tabular-nums text-muted whitespace-nowrap block py-1">
          {{ formatDate(row.original.lastSeen) }}
        </span>
      </template>

      <template #actions-cell="{ row }">
        <div class="flex justify-end py-1">
          <UButton
            size="xs"
            color="error"
            variant="ghost"
            icon="i-heroicons-trash"
            class="hover:bg-error/10"
            :aria-label="t('devices.deleteAria', { token: row.original.maskedToken })"
            @click="emit('delete', row.original)"
          >
            {{ t('common.delete') }}
          </UButton>
        </div>
      </template>

      <template #empty>
        <div class="flex flex-col items-center justify-center gap-2 py-10 text-sm text-muted">
          <UIcon name="i-heroicons-device-phone-mobile" class="w-6 h-6" aria-hidden="true" />
          <span>{{ t('devices.emptyDevices') }}</span>
        </div>
      </template>
    </UTable>
  </div>
</template>
