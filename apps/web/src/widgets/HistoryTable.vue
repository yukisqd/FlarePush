<script setup lang="ts">
import { computed } from 'vue';
import type { TableColumn } from '@nuxt/ui';
import type { NotificationStatus } from '@flare/shared';
import { formatLocaleDateTime } from '../shared/lib/ui-locale';

type HistoryRow = {
  id: string;
  title: string;
  body: string;
  status: string;
  imageUrl?: string | null;
  sendAt?: string | null;
  cancelledAt?: string | null;
  targetApps?: { id: string; name: string; topic?: string | null }[];
  targetAppIds?: string[];
  totalSuccess?: number;
  totalFailure?: number;
  createdAt: string;
};

const props = defineProps<{
  notifications: HistoryRow[];
  loading?: boolean;
  cancellingId?: string | null;
}>();

const emit = defineEmits<{
  (e: 'view-detail', notification: HistoryRow): void;
  (e: 'cancel', notification: HistoryRow): void;
}>();

const { t, locale } = useI18n();

// Reactive, not a constant: column headers must follow a locale switch.
const columns = computed<TableColumn<HistoryRow>[]>(() => [
  {
    id: 'image',
    header: '',
  },
  {
    accessorKey: 'title',
    header: t('history.notification'),
  },
  {
    accessorKey: 'status',
    header: t('common.status'),
  },
  {
    id: 'targets',
    header: t('send.targetApplications'),
  },
  {
    id: 'stats',
    header: t('history.stats'),
  },
  {
    accessorKey: 'createdAt',
    header: t('history.created'),
  },
  {
    id: 'actions',
  },
]);

type StatusBadge = {
  color: 'success' | 'warning' | 'error' | 'info' | 'neutral';
  label: string;
  icon: string;
};

// Exhaustive over the shared vocabulary, so adding a status to
// NOTIFICATION_STATUSES is a compile error until it gets a badge here.
// No 'completed' alias: 'sent' is the one all-success terminal state.
//
// Colours and icons are language-neutral; only the label is translated, which
// keeps the vocabulary exhaustiveness check while allowing i18n.
const STATUS_BADGE_STYLE: Record<
  NotificationStatus,
  { color: StatusBadge['color']; icon: string }
> = {
  queued: { color: 'info', icon: 'i-heroicons-clock' },
  scheduled: { color: 'info', icon: 'i-heroicons-clock' },
  sent: { color: 'success', icon: 'i-heroicons-check-circle' },
  partial: {
    // User non-negotiable: Partial success is a status, not a green check!
    color: 'warning',
    icon: 'i-heroicons-exclamation-triangle',
  },
  failed: { color: 'error', icon: 'i-heroicons-x-circle' },
  cancelled: { color: 'neutral', icon: 'i-heroicons-no-symbol' },
};

const getStatusBadge = (status: string): StatusBadge => {
  const key = (status?.toLowerCase() ?? 'queued') as NotificationStatus;
  const style = STATUS_BADGE_STYLE[key] ?? STATUS_BADGE_STYLE.queued;
  return { ...style, label: t(`status.${key}`) };
};

// Created timestamps follow the active locale (uk-UA renders DD.MM.YYYY).
const formatDate = (dateStr: string) =>
  formatLocaleDateTime(dateStr, locale.value);

// sendAt is entered and interpreted as UTC, so it must be READ back as UTC.
// formatDate() renders browser-local time, which would silently shift the
// delivery instant for any operator not on UTC.
const formatUtcDate = (dateStr: string) => {
  try {
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return dateStr;
    return `${d.toISOString().slice(0, 16).replace('T', ' ')} UTC`;
  } catch {
    return dateStr;
  }
};
</script>

<template>
  <div class="border border-gray-200/80 dark:border-gray-800/80 rounded-2xl overflow-hidden bg-white dark:bg-gray-900 shadow-xs">
    <UTable
      :data="notifications"
      :columns="columns"
      :loading="loading"
    >
      <!-- Image Thumbnail -->
      <template #image-cell="{ row }">
        <div class="py-1 pr-1">
          <img
            v-if="row.original.imageUrl"
            :src="row.original.imageUrl || ''"
            alt=""
            width="44"
            height="44"
            class="w-11 h-11 object-cover border border-[#D4D4DB] dark:border-[#2A2B2C] bg-[#EDEDF5] dark:bg-[#1F2022]"
            loading="lazy"
            @error="($event.target as HTMLImageElement).style.display = 'none'"
          />
          <div
            v-else
            class="w-11 h-11 border border-dashed border-[#D4D4DB] dark:border-[#2A2B2C] flex items-center justify-center text-[#71717B] dark:text-[#A3A3A3]"
          >
            <UIcon name="i-heroicons-photo" class="w-5 h-5" aria-hidden="true" />
          </div>
        </div>
      </template>

      <!-- Title & Body -->
      <template #title-cell="{ row }">
        <div class="space-y-1 pr-6 max-w-sm py-1">
          <div class="font-bold text-xs uppercase tracking-wider text-[#10101C] dark:text-[#F2F2F2] leading-snug truncate">
            {{ row.original.title }}
          </div>
          <div class="text-xs text-[#71717B] dark:text-[#A3A3A3] leading-relaxed line-clamp-2">
            {{ row.original.body }}
          </div>
        </div>
      </template>

      <!-- Status Badge -->
      <template #status-cell="{ row }">
        <div class="py-1">
          <UBadge
            :color="getStatusBadge(row.original.status).color"
            variant="solid"
            size="sm"
            class="flex items-center gap-1.5 w-fit uppercase text-[10px] font-bold tracking-widest px-2 py-0.5"
            data-testid="history-status-badge"
            :data-status="row.original.status"
          >
            <UIcon :name="getStatusBadge(row.original.status).icon" class="w-3.5 h-3.5" aria-hidden="true" />
            <span>{{ getStatusBadge(row.original.status).label }}</span>
          </UBadge>
        </div>
      </template>

      <!-- Target Apps -->
      <template #targets-cell="{ row }">
        <div class="flex flex-wrap items-center gap-1.5 py-1 max-w-xs">
          <UBadge
            v-for="app in (row.original.targetApps || [])"
            :key="app.id"
            :color="app.topic ? 'primary' : 'neutral'"
            variant="soft"
            size="xs"
            class="font-medium px-2 py-0.5"
            :title="app.topic ? `FCM topic: ${app.topic}` : 'All stored device tokens'"
          >
            <span data-testid="history-target-app" :data-app-id="app.id">
              {{ app.name }}
              <span
                v-if="app.topic"
                class="font-mono ml-1 opacity-80"
                data-testid="history-target-topic"
                :data-topic="app.topic"
              >
                · {{ app.topic }}
              </span>
              <span v-else class="ml-1 opacity-70" data-testid="history-target-tokens">
                · {{ $t('history.allDevices') }}
              </span>
            </span>
          </UBadge>
          <span v-if="!row.original.targetApps?.length" class="text-xs text-gray-400 font-mono tabular-nums">
            {{ t('history.appCount', { count: row.original.targetAppIds?.length || 0 }) }}
          </span>
        </div>
      </template>

      <!-- Delivery Stats -->
      <template #stats-cell="{ row }">
        <div class="flex items-center gap-3 text-xs font-mono tabular-nums py-1">
          <span class="inline-flex items-center gap-1.5 text-green-600 dark:text-green-400 font-semibold bg-green-50/70 dark:bg-green-950/40 px-2 py-1 rounded-md">
            <UIcon name="i-heroicons-arrow-up-right" class="w-3.5 h-3.5" aria-hidden="true" />
            {{ row.original.totalSuccess || 0 }}
          </span>
          <span
            v-if="(row.original.totalFailure || 0) > 0"
            class="inline-flex items-center gap-1.5 text-red-500 font-semibold bg-red-50/70 dark:bg-red-950/40 px-2 py-1 rounded-md"
          >
            <UIcon name="i-heroicons-arrow-down-right" class="w-3.5 h-3.5" aria-hidden="true" />
            {{ row.original.totalFailure }}
          </span>
        </div>
      </template>

      <!-- Created At -->
      <template #createdAt-cell="{ row }">
        <span class="text-xs font-mono tabular-nums text-gray-500 dark:text-gray-400 whitespace-nowrap block py-1">
          {{ formatDate(row.original.createdAt) }}
        </span>
        <span
          v-if="row.original.sendAt"
          class="text-[11px] font-mono tabular-nums text-primary-600 dark:text-primary-400 whitespace-nowrap block"
        >
          <span data-testid="history-send-at"><span aria-hidden="true">⏰ </span>{{ formatUtcDate(row.original.sendAt) }}</span>
        </span>
      </template>

      <!-- Actions -->
      <template #actions-cell="{ row }">
        <div class="flex justify-end gap-1 py-1">
          <UButton
            v-if="row.original.status === 'scheduled'"
            size="xs"
            color="error"
            variant="ghost"
            icon="i-heroicons-no-symbol"
            class="font-medium"
            data-testid="history-cancel"
            :data-notification-id="row.original.id"
            :loading="cancellingId === row.original.id"
            :disabled="loading"
            @click="emit('cancel', row.original)"
          >
            {{ t('common.cancel') }}
          </UButton>
          <UButton
            size="xs"
            color="neutral"
            variant="ghost"
            icon="i-heroicons-chart-bar"
            class="font-medium hover:bg-gray-100 dark:hover:bg-gray-800"
            data-testid="history-view-detail"
            :aria-label="t('common.details')"
            @click="emit('view-detail', row.original)"
          >
            {{ t('common.details') }}
          </UButton>
        </div>
      </template>

      <template #empty>
        <div class="flex flex-col items-center justify-center gap-2 py-10 text-sm text-gray-500 dark:text-gray-400">
          <UIcon name="i-heroicons-paper-airplane" class="w-6 h-6" aria-hidden="true" />
          <span>{{ t('history.emptyNotifications') }}</span>
        </div>
      </template>
    </UTable>
  </div>
</template>
