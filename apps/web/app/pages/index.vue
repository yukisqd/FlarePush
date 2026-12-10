<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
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

const quickActions = computed(() => [
  { label: t('dashboard.quickSend'), icon: 'i-heroicons-paper-airplane', to: '/notifications/send' },
  { label: t('nav.devices'), icon: 'i-heroicons-device-phone-mobile', to: '/devices' },
  { label: t('nav.templates'), icon: 'i-heroicons-document-duplicate', to: '/templates' },
]);
</script>

<template>
  <div class="space-y-8">
    <!-- Header -->
    <div class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 class="text-2xl font-semibold tracking-tight text-highlighted [text-wrap:balance]">
          {{ t('dashboard.title') }}
        </h1>
        <p class="mt-1 text-sm text-muted">
          {{ t('dashboard.subtitle') }}
        </p>
      </div>

      <div class="flex items-center gap-2">
        <UButton to="/apps" color="neutral" variant="outline" icon="i-heroicons-squares-plus">
          {{ t('nav.apps') }}
        </UButton>
        <UButton to="/notifications/send" color="primary" icon="i-heroicons-paper-airplane">
          {{ t('nav.sendPush') }}
        </UButton>
      </div>
    </div>

    <!-- KPI strip -->
    <div class="surface grid grid-cols-1 divide-y divide-default sm:grid-cols-3 sm:divide-x sm:divide-y-0">
      <div class="p-5">
        <p class="flex items-center gap-2 text-sm text-muted">
          <UIcon name="i-heroicons-squares-2x2" class="size-4" aria-hidden="true" />
          {{ t('dashboard.totalApps') }}
        </p>
        <USkeleton v-if="isLoading" class="mt-3 h-8 w-16" />
        <p v-else class="mt-2 font-mono text-3xl font-semibold tracking-tight text-highlighted tabular-nums">
          {{ totalApps }}
        </p>
        <p class="mt-1 flex items-center gap-1.5 text-xs text-muted">
          <span class="size-1.5 rounded-full bg-success" aria-hidden="true" />
          {{ activeAppsCount }} {{ t('apps.active').toLowerCase() }}
        </p>
      </div>

      <div class="p-5">
        <p class="flex items-center gap-2 text-sm text-muted">
          <UIcon name="i-heroicons-paper-airplane" class="size-4" aria-hidden="true" />
          {{ t('dashboard.totalSends') }}
        </p>
        <USkeleton v-if="isLoading" class="mt-3 h-8 w-16" />
        <p v-else class="mt-2 font-mono text-3xl font-semibold tracking-tight text-highlighted tabular-nums">
          {{ totalNotifications }}
        </p>
        <NuxtLink to="/notifications" class="mt-1 inline-flex text-xs text-primary hover:underline">
          {{ t('dashboard.viewAllHistory') }} &rarr;
        </NuxtLink>
      </div>

      <div class="flex flex-col gap-1 p-3">
        <NuxtLink
          v-for="action in quickActions"
          :key="action.to"
          :to="action.to"
          class="group flex items-center gap-3 rounded-md px-2 py-2 text-sm text-toned transition-colors hover:bg-muted hover:text-highlighted"
        >
          <UIcon :name="action.icon" class="size-4 text-muted group-hover:text-primary" aria-hidden="true" />
          <span class="flex-1">{{ action.label }}</span>
          <UIcon name="i-heroicons-arrow-up-right" class="size-3.5 text-dimmed opacity-0 transition-opacity group-hover:opacity-100" aria-hidden="true" />
        </NuxtLink>
      </div>
    </div>

    <!-- Recent activity -->
    <section class="space-y-3" aria-labelledby="recent-sends-heading">
      <div class="flex items-center justify-between gap-2">
        <h2 id="recent-sends-heading" class="text-sm font-semibold text-highlighted">
          {{ t('dashboard.recentSends') }}
        </h2>
        <UButton
          to="/notifications"
          color="neutral"
          variant="link"
          size="sm"
          trailing-icon="i-heroicons-arrow-right"
        >
          {{ t('dashboard.viewAllHistory') }}
        </UButton>
      </div>

      <HistoryTable
        :notifications="recentNotifications"
        :loading="isLoading"
        @view-detail="handleViewDetail"
      />
    </section>

    <NotificationDetailModal
      v-model="isDetailOpen"
      :notification="selectedNotification"
    />
  </div>
</template>
