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

const { t } = useI18n();
const toast = useToast();

const notifications = ref<any[]>([]);
const total = ref(0);
const isLoading = ref(true);
const cancellingId = ref<string | null>(null);
const errorMessage = ref('');

const isDetailOpen = ref(false);
const selectedNotification = ref<NotificationDetail | null>(null);

// Cancel modal state
const isCancelModalOpen = ref(false);
const itemToCancel = ref<any | null>(null);

const loadHistory = async () => {
  try {
    isLoading.value = true;
    errorMessage.value = '';
    const res = await fetchNotifications({ limit: 50, offset: 0 });
    notifications.value = res.notifications;
    total.value = res.total;
  } catch (err: any) {
    errorMessage.value =
      err?.data?.error?.message || err?.message || t('history.loadError');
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
    toast.add({
      title: err?.data?.error?.message || err?.message || t('history.detailError'),
      color: 'error',
    });
  }
};

const handleCancel = (item: any) => {
  itemToCancel.value = item;
  isCancelModalOpen.value = true;
};

const confirmCancel = async () => {
  if (!itemToCancel.value) return;
  const item = itemToCancel.value;
  isCancelModalOpen.value = false;

  try {
    cancellingId.value = item.id;
    await cancelScheduledNotification(item.id);
    toast.add({
      title: t('history.cancelled'),
      color: 'success',
    });
    await loadHistory();
  } catch (err: any) {
    toast.add({
      title: err?.data?.error?.message || err?.message || t('history.cancelFailed'),
      color: 'error',
    });
  } finally {
    cancellingId.value = null;
    itemToCancel.value = null;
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
        <h1 class="text-2xl font-bold tracking-tight text-gray-900 dark:text-white [text-wrap:balance]">
          {{ t('history.title') }}
        </h1>
        <p class="text-sm text-gray-500 dark:text-gray-400 mt-1">
          {{ t('history.subtitle') }}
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
          {{ t('history.refresh') }}
        </UButton>
        <UButton
          to="/notifications/send"
          icon="i-heroicons-paper-airplane"
          color="primary"
          size="sm"
        >
          {{ t('history.sendNotification') }}
        </UButton>
      </div>
    </div>

    <!-- Error Alert -->
    <div
      v-if="errorMessage"
      role="alert"
      aria-live="polite"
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

    <!-- Cancel Confirmation Modal -->
    <UModal v-model:open="isCancelModalOpen" :title="t('common.cancel')">
      <template #body>
        <p class="text-sm text-gray-600 dark:text-gray-300">
          {{ itemToCancel ? t('history.cancelConfirm', { title: itemToCancel.title }) : '' }}
        </p>
      </template>
      <template #footer>
        <div class="flex justify-end gap-2.5 w-full">
          <UButton color="neutral" variant="ghost" size="sm" @click="isCancelModalOpen = false">
            {{ t('common.close') }}
          </UButton>
          <UButton color="error" size="sm" @click="confirmCancel">
            {{ t('common.cancel') }}
          </UButton>
        </div>
      </template>
    </UModal>
  </div>
</template>
