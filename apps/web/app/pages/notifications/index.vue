<script setup lang="ts">
import { ref, onMounted } from 'vue';
import {
  fetchNotifications,
  fetchNotificationDetail,
  cancelScheduledNotification,
  type NotificationDetail,
} from '../../../src/entities/notification';
import { HistoryTable, NotificationDetailModal } from '../../../src/widgets';

definePageMeta({
  middleware: ['auth'],
});

const notifications = ref<any[]>([]);
const total = ref(0);
const isLoading = ref(true);
const cancellingId = ref<string | null>(null);
const errorMessage = ref('');

const isDetailOpen = ref(false);
const selectedNotification = ref<NotificationDetail | null>(null);

const loadHistory = async () => {
  try {
    isLoading.value = true;
    errorMessage.value = '';
    const res = await fetchNotifications({ limit: 50, offset: 0 });
    notifications.value = res.notifications;
    total.value = res.total;
  } catch (err: any) {
    errorMessage.value =
      err?.data?.error?.message || err?.message || 'Failed to load notification history';
  } finally {
    isLoading.value = false;
  }
};

const handleViewDetail = async (item: any) => {
  try {
    const res = await fetchNotificationDetail(item.id);
    selectedNotification.value = res.notification;
    isDetailOpen.value = true;
  } catch (err: any) {
    alert(err?.data?.error?.message || err?.message || 'Failed to load notification detail');
  }
};

const handleCancel = async (item: any) => {
  if (!confirm(`Cancel the scheduled notification "${item.title}"? It will not be sent.`)) {
    return;
  }
  try {
    cancellingId.value = item.id;
    await cancelScheduledNotification(item.id);
    await loadHistory();
  } catch (err: any) {
    alert(err?.data?.error?.message || err?.message || 'Failed to cancel scheduled notification');
  } finally {
    cancellingId.value = null;
  }
};

onMounted(() => {
  loadHistory();
});
</script>

<template>
  <div class="space-y-8 max-w-7xl mx-auto">
    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-gray-100 dark:border-gray-800/80">
      <div>
        <h1 class="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">
          Notification History
        </h1>
        <p class="text-sm text-gray-500 dark:text-gray-400 mt-1">
          Chronological audit trail of sent notifications, targets, and delivery outcomes.
        </p>
      </div>

      <div class="flex items-center gap-2.5">
        <UButton
          icon="i-heroicons-arrow-path"
          color="neutral"
          variant="ghost"
          size="sm"
          :loading="isLoading"
          @click="loadHistory"
        >
          Refresh
        </UButton>
        <UButton
          to="/notifications/send"
          icon="i-heroicons-paper-airplane"
          color="primary"
          size="sm"
        >
          Send Notification
        </UButton>
      </div>
    </div>

    <!-- Error Alert -->
    <div
      v-if="errorMessage"
      class="p-4 rounded-xl bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-400 border border-red-200 dark:border-red-900 text-sm"
    >
      {{ errorMessage }}
    </div>

    <!-- History Table Widget -->
    <HistoryTable
      :notifications="notifications"
      :loading="isLoading"
      :cancelling-id="cancellingId"
      @view-detail="handleViewDetail"
      @cancel="handleCancel"
    />

    <!-- Detail Modal Widget -->
    <NotificationDetailModal
      v-model="isDetailOpen"
      :notification="selectedNotification"
    />
  </div>
</template>
