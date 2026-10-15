<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import type { AppResponse, CreateNotificationInput, TemplatePublic } from '@flare/shared';
import { fetchApps } from '../../../src/entities/app';
import { sendNotification } from '../../../src/entities/notification';
import { fetchTemplates } from '../../../src/entities/template';
import { NotificationComposer } from '../../../src/widgets';

definePageMeta({
  middleware: ['auth'],
});

const route = useRoute();
const { t } = useI18n();

const apps = ref<AppResponse[]>([]);
const templates = ref<TemplatePublic[]>([]);
const isLoadingApps = ref(true);
const isSubmitting = ref(false);
const errorMessage = ref('');
const successNotificationId = ref<string | null>(null);
const successSendAt = ref<string | null>(null);

const initialTemplateId = computed(() => (route.query.templateId as string) || undefined);

const loadApps = async () => {
  try {
    isLoadingApps.value = true;
    errorMessage.value = '';
    apps.value = await fetchApps();
    const tpl = await fetchTemplates({ limit: 100 });
    templates.value = tpl.templates;
  } catch (err: any) {
    errorMessage.value =
      err?.data?.error?.message || err?.message || t('apps.loadError');
  } finally {
    isLoadingApps.value = false;
  }
};

const handleSend = async (payload: CreateNotificationInput) => {
  try {
    isSubmitting.value = true;
    errorMessage.value = '';
    successNotificationId.value = null;
    successSendAt.value = null;

    const res = await sendNotification(payload);
    successNotificationId.value = res.notificationId;
    successSendAt.value = res.sendAt || null;
  } catch (err: any) {
    errorMessage.value =
      err?.data?.error?.message || err?.message || t('send.sendFailed');
  } finally {
    isSubmitting.value = false;
  }
};

onMounted(() => {
  loadApps();
});
</script>

<template>
  <div class="space-y-8 max-w-7xl mx-auto">
    <div class="pb-2 border-b border-gray-100 dark:border-gray-800/80">
      <h1 class="text-2xl font-bold tracking-tight text-gray-900 dark:text-white [text-wrap:balance]">
        {{ t('send.composeTitle') }}
      </h1>
      <p class="text-sm text-gray-500 dark:text-gray-400 mt-1">
        {{ t('send.composeSubtitle') }}
      </p>
    </div>

    <!-- Success Feedback Banner -->
    <div
      v-if="successNotificationId"
      role="status"
      aria-live="polite"
      class="p-5 rounded-xl bg-emerald-50 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-100 border border-emerald-200 dark:border-emerald-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 shadow-xs"
    >
      <div class="flex items-center gap-3.5">
        <UIcon name="i-heroicons-check-circle" class="w-6 h-6 text-emerald-600 dark:text-emerald-400 flex-shrink-0" aria-hidden="true" />
        <div>
          <p
            data-testid="dispatch-success"
            class="text-sm font-semibold tracking-tight text-emerald-950 dark:text-emerald-100"
          >
            {{ successSendAt ? t('send.successScheduled') : t('send.successQueued') }}
          </p>
          <p class="text-xs text-emerald-800 dark:text-emerald-300 mt-0.5">
            <template v-if="successSendAt">
              {{ t('send.successScheduledHint', { id: successNotificationId, sendAt: successSendAt }) }}
            </template>
            <template v-else>
              {{ t('send.successQueuedHint', { id: successNotificationId }) }}
            </template>
          </p>
        </div>
      </div>
      <div class="flex items-center gap-2">
        <UButton
          to="/notifications"
          size="sm"
          color="success"
          variant="solid"
          class="font-medium"
        >
          {{ t('send.viewHistory') }}
        </UButton>
        <UButton
          size="sm"
          color="success"
          variant="ghost"
          @click="successNotificationId = null; successSendAt = null"
        >
          {{ t('send.dismiss') }}
        </UButton>
      </div>
    </div>

    <!-- Error Alert -->
    <div
      v-if="errorMessage"
      role="alert"
      aria-live="polite"
      class="p-4 rounded-xl bg-red-50 text-red-900 dark:bg-red-950/60 dark:text-red-100 border border-red-200 dark:border-red-800 text-sm font-medium"
    >
      {{ errorMessage }}
    </div>

    <!-- Loading Apps State -->
    <div v-if="isLoadingApps" class="p-12 text-center text-sm text-gray-500 animate-pulse">
      {{ t('send.loadingApps') }}
    </div>

    <!-- Notification Composer -->
    <NotificationComposer
      v-else
      :apps="apps"
      :templates="templates"
      :initial-template-id="initialTemplateId"
      :loading="isSubmitting"
      @submit="handleSend"
    />
  </div>
</template>
