<script setup lang="ts">
import { ref, onMounted } from 'vue';
import type { AppResponse, CreateNotificationInput } from '@flare/shared';
import { fetchApps } from '../../src/entities/app';
import { sendNotification } from '../../src/entities/notification';
import { NotificationComposer } from '../../src/widgets';

definePageMeta({
  middleware: ['auth'],
});

const apps = ref<AppResponse[]>([]);
const isLoadingApps = ref(true);
const isSubmitting = ref(false);
const errorMessage = ref('');
const successNotificationId = ref<string | null>(null);

const loadApps = async () => {
  try {
    isLoadingApps.value = true;
    errorMessage.value = '';
    apps.value = await fetchApps();
  } catch (err: any) {
    errorMessage.value =
      err?.data?.error?.message || err?.message || 'Failed to load applications';
  } finally {
    isLoadingApps.value = false;
  }
};

const handleSend = async (payload: CreateNotificationInput) => {
  try {
    isSubmitting.value = true;
    errorMessage.value = '';
    successNotificationId.value = null;

    const res = await sendNotification(payload);
    successNotificationId.value = res.notificationId;
  } catch (err: any) {
    errorMessage.value =
      err?.data?.error?.message || err?.message || 'Failed to send notification';
  } finally {
    isSubmitting.value = false;
  }
};

onMounted(() => {
  loadApps();
});
</script>

<template>
  <div class="space-y-6 max-w-7xl mx-auto">
    <div>
      <h1 class="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">
        Compose & Send Push Notification
      </h1>
      <p class="text-sm text-gray-500 dark:text-gray-400 mt-1">
        Select target applications and dispatch multicast push notifications across devices.
      </p>
    </div>

    <!-- Success Feedback Banner -->
    <div
      v-if="successNotificationId"
      class="p-4 rounded-lg bg-green-50 text-green-800 dark:bg-green-950/50 dark:text-green-300 border border-green-200 dark:border-green-900 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
    >
      <div class="flex items-center gap-3">
        <UIcon name="i-heroicons-check-circle" class="w-6 h-6 text-green-600 dark:text-green-400 flex-shrink-0" />
        <div>
          <p class="text-sm font-semibold">
            Notification queued for delivery!
          </p>
          <p class="text-xs text-green-700 dark:text-green-400">
            Reference ID: <span class="font-mono">{{ successNotificationId }}</span>. Delivery jobs dispatched to BullMQ.
          </p>
        </div>
      </div>
      <div class="flex items-center gap-2">
        <UButton
          to="/notifications"
          size="xs"
          color="green"
          variant="solid"
        >
          View History
        </UButton>
        <UButton
          size="xs"
          color="green"
          variant="ghost"
          @click="successNotificationId = null"
        >
          Dismiss
        </UButton>
      </div>
    </div>

    <!-- Error Alert -->
    <div
      v-if="errorMessage"
      class="p-4 rounded-lg bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-400 border border-red-200 dark:border-red-900 text-sm"
    >
      {{ errorMessage }}
    </div>

    <!-- Loading Apps State -->
    <div v-if="isLoadingApps" class="p-8 text-center text-sm text-gray-500 animate-pulse">
      Loading registered applications...
    </div>

    <!-- Notification Composer -->
    <NotificationComposer
      v-else
      :apps="apps"
      :loading="isSubmitting"
      @submit="handleSend"
    />
  </div>
</template>
