<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { fetchApps } from '../../src/entities/app';
import { fetchNotifications, fetchNotificationDetail, type NotificationDetail } from '../../src/entities/notification';
import { HistoryTable, NotificationDetailModal } from '../../src/widgets';

definePageMeta({
  middleware: ['auth'],
});

const { t } = useI18n();
const toast = useToast();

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
    toast.add({
      title: err?.data?.error?.message || err?.message || t('history.detailError'),
      color: 'error',
    });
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
        <h1 class="text-2xl font-bold tracking-tight text-gray-900 dark:text-white [text-wrap:balance]">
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
      <UCard class="hermes-shadow hover:border-[#0000F2] dark:hover:border-[#4545FF] transition-colors border border-[#D4D4DB] dark:border-[#2A2B2C] bg-white dark:bg-[#161718] p-5">
        <div class="flex items-center gap-4">
          <div class="flex items-center justify-center shrink-0 w-11 h-11 bg-[#0000F2] text-white">
            <UIcon name="i-heroicons-squares-2x2" class="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <p class="text-[11px] font-bold uppercase tracking-wider text-[#71717B] dark:text-[#A3A3A3]">{{ t('dashboard.totalApps') }}</p>
            <p class="text-2xl font-bold tracking-tight text-[#10101C] dark:text-[#F2F2F2] mt-0.5 font-mono tabular-nums">
              {{ totalApps }}
            </p>
            <p class="text-[10px] font-bold uppercase tracking-widest text-[#0000F2] dark:text-[#4545FF] mt-0.5">
              {{ activeAppsCount }} {{ t('apps.active').toUpperCase() }}
            </p>
          </div>
        </div>
      </UCard>

      <UCard class="hermes-shadow hover:border-[#0000F2] dark:hover:border-[#4545FF] transition-colors border border-[#D4D4DB] dark:border-[#2A2B2C] bg-white dark:bg-[#161718] p-5">
        <div class="flex items-center gap-4">
          <div class="flex items-center justify-center shrink-0 w-11 h-11 bg-[#0000F2] text-white">
            <UIcon name="i-heroicons-paper-airplane" class="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <p class="text-[11px] font-bold uppercase tracking-wider text-[#71717B] dark:text-[#A3A3A3]">{{ t('dashboard.totalDevices') }}</p>
            <p class="text-2xl font-bold tracking-tight text-[#10101C] dark:text-[#F2F2F2] mt-0.5 font-mono tabular-nums">
              {{ totalNotifications }}
            </p>
            <p class="text-[10px] font-bold uppercase tracking-wider text-[#71717B] dark:text-[#A3A3A3] mt-0.5">{{ t('dashboard.quickSend') }}</p>
          </div>
        </div>
      </UCard>

      <UCard class="hermes-shadow hover:border-[#0000F2] dark:hover:border-[#4545FF] transition-colors border border-[#D4D4DB] dark:border-[#2A2B2C] bg-white dark:bg-[#161718] p-5">
        <div class="flex items-center gap-4">
          <div class="flex items-center justify-center shrink-0 w-11 h-11 bg-[#0000F2] text-white">
            <UIcon name="i-heroicons-device-phone-mobile" class="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <p class="text-[11px] font-bold uppercase tracking-wider text-[#71717B] dark:text-[#A3A3A3]">{{ t('devices.title') }}</p>
            <p class="text-xl font-bold uppercase tracking-tight text-[#10101C] dark:text-[#F2F2F2] mt-0.5">
              {{ t('devices.platform') }}
            </p>
            <NuxtLink to="/devices" class="text-[10px] uppercase font-bold tracking-wider text-[#0000F2] hover:text-[#000091] dark:text-[#4545FF] hover:underline mt-0.5 block">
              {{ t('devices.title') }} &rarr;
            </NuxtLink>
          </div>
        </div>
      </UCard>
    </div>

    <!-- Recent Activity Section with Distinct Header & Spacing -->
    <div class="space-y-4 pt-2">
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-1 border-b border-[#D4D4DB] dark:border-[#2A2B2C]">
        <div>
          <h2 class="text-base font-bold uppercase tracking-wider text-[#10101C] dark:text-[#F2F2F2]">
            {{ t('dashboard.recentSends') }}
          </h2>
          <p class="text-xs text-[#71717B] dark:text-[#A3A3A3] mt-0.5">
            {{ t('dashboard.subtitle') }}
          </p>
        </div>
        <UButton
          to="/notifications"
          color="primary"
          variant="ghost"
          size="sm"
          trailing-icon="i-heroicons-arrow-right"
          class="uppercase text-xs font-bold tracking-wider self-start sm:self-auto"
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
