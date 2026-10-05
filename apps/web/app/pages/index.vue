<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { fetchApps } from '../../src/entities/app';
import { fetchNotifications, fetchNotificationDetail, type NotificationDetail } from '../../src/entities/notification';
import { HistoryTable, NotificationDetailModal } from '../../src/widgets';

definePageMeta({
  middleware: ['auth'],
});

const { t } = useI18n();

const totalApps = ref(0);
const activeAppsCount = ref(0);
const totalNotifications = ref(0);
const recentNotifications = ref<any[]>([]);
const isLoading = ref(true);

const isDetailOpen = ref(false);
const selectedNotification = ref<NotificationDetail | null>(null);

const loadDashboardData = async () => {
  try {
    isLoading.value = true;
    const [appsList, notifsRes] = await Promise.all([
      fetchApps(),
      fetchNotifications({ limit: 5, offset: 0 }),
    ]);

    totalApps.value = appsList.length;
    activeAppsCount.value = appsList.filter((a) => a.isActive).length;
    totalNotifications.value = notifsRes.total;
    recentNotifications.value = notifsRes.notifications;
  } catch (err) {
    console.error('Failed to load dashboard statistics:', err);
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
    alert(err?.data?.error?.message || err?.message || t('history.detailError'));
  }
};

onMounted(() => {
  loadDashboardData();
});
</script>

<template>
  <div class="space-y-10 max-w-7xl mx-auto">
    <!-- Header -->
    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-gray-100 dark:border-gray-800/80">
      <div>
        <h1 class="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">
          {{ t('dashboard.title') }}
        </h1>
        <p class="text-sm text-gray-500 dark:text-gray-400 mt-1">
          {{ t('dashboard.subtitle') }}
        </p>
      </div>

      <div class="flex items-center gap-2.5">
        <UButton
          to="/apps"
          color="neutral"
          variant="ghost"
          icon="i-heroicons-squares-plus"
          size="md"
        >
          {{ t('nav.apps') }}
        </UButton>
        <UButton
          to="/notifications/send"
          color="primary"
          icon="i-heroicons-paper-airplane"
          size="md"
        >
          {{ t('nav.sendPush') }}
        </UButton>
      </div>
    </div>

    <!-- Stats Grid -->
    <div class="grid grid-cols-1 sm:grid-cols-3 gap-6">
      <UCard class="shadow-xs hover:shadow-sm transition-shadow border border-gray-200/80 dark:border-gray-800/80 rounded-2xl">
        <div class="flex items-center gap-4">
          <div class="flex items-center justify-center shrink-0 p-3.5 bg-orange-50 dark:bg-orange-950/50 rounded-xl text-orange-600 dark:text-orange-400 ring-1 ring-orange-500/10">
            <UIcon name="i-heroicons-fire" class="w-6 h-6" />
          </div>
          <div>
            <p class="text-xs text-gray-500 dark:text-gray-400 font-medium">{{ t('dashboard.totalApps') }}</p>
            <h3 class="text-2xl font-bold tracking-tight text-gray-900 dark:text-white mt-0.5">
              {{ totalApps }}
            </h3>
            <p class="text-[11px] font-medium text-green-600 dark:text-green-400 mt-0.5">
              {{ activeAppsCount }} {{ t('apps.active').toLowerCase() }}
            </p>
          </div>
        </div>
      </UCard>

      <UCard class="shadow-xs hover:shadow-sm transition-shadow border border-gray-200/80 dark:border-gray-800/80 rounded-2xl">
        <div class="flex items-center gap-4">
          <div class="flex items-center justify-center shrink-0 p-3.5 bg-primary-50 dark:bg-primary-950/50 rounded-xl text-primary-600 dark:text-primary-400 ring-1 ring-primary-500/10">
            <UIcon name="i-heroicons-paper-airplane" class="w-6 h-6" />
          </div>
          <div>
            <p class="text-xs text-gray-500 dark:text-gray-400 font-medium">{{ t('dashboard.totalDevices') }}</p>
            <h3 class="text-2xl font-bold tracking-tight text-gray-900 dark:text-white mt-0.5">
              {{ totalNotifications }}
            </h3>
            <p class="text-[11px] text-gray-400 mt-0.5">{{ t('dashboard.quickSend') }}</p>
          </div>
        </div>
      </UCard>

      <UCard class="shadow-xs hover:shadow-sm transition-shadow border border-gray-200/80 dark:border-gray-800/80 rounded-2xl">
        <div class="flex items-center gap-4">
          <div class="flex items-center justify-center shrink-0 p-3.5 bg-blue-50 dark:bg-blue-950/50 rounded-xl text-blue-600 dark:text-blue-400 ring-1 ring-blue-500/10">
            <UIcon name="i-heroicons-device-phone-mobile" class="w-6 h-6" />
          </div>
          <div>
            <p class="text-xs text-gray-500 dark:text-gray-400 font-medium">{{ t('devices.title') }}</p>
            <h3 class="text-2xl font-bold tracking-tight text-gray-900 dark:text-white mt-0.5">
              {{ t('devices.platform') }}
            </h3>
            <NuxtLink to="/devices" class="text-[11px] text-primary-600 hover:text-primary-700 dark:text-primary-400 hover:underline mt-0.5 block font-medium">
              {{ t('devices.title') }} &rarr;
            </NuxtLink>
          </div>
        </div>
      </UCard>
    </div>

    <!-- Recent Activity Section with Distinct Header & Spacing -->
    <div class="space-y-4 pt-2">
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-1">
        <div>
          <h2 class="text-lg font-bold tracking-tight text-gray-900 dark:text-white">
            {{ t('dashboard.recentSends') }}
          </h2>
          <p class="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
            {{ t('dashboard.subtitle') }}
          </p>
        </div>
        <UButton
          to="/notifications"
          color="primary"
          variant="ghost"
          size="sm"
          trailing-icon="i-heroicons-arrow-right"
          class="font-medium self-start sm:self-auto"
        >
          {{ t('dashboard.viewAllHistory') }}
        </UButton>
      </div>

      <HistoryTable
        :notifications="recentNotifications"
        :loading="isLoading"
        @view-detail="handleViewDetail"
      />
    </div>

    <!-- Detail Modal -->
    <NotificationDetailModal
      v-model="isDetailOpen"
      :notification="selectedNotification"
    />
  </div>
</template>
