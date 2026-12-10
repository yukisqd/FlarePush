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
    <div class="pb-2 border-b border-default">
      <h1 class="text-2xl font-semibold tracking-tight text-highlighted [text-wrap:balance]">
        {{ t('send.composeTitle') }}
      </h1>
      <p class="text-sm text-muted mt-1">
        {{ t('send.composeSubtitle') }}
      </p>
    </div>

    <!-- Success Feedback Banner -->
    <div
      v-if="successNotificationId"
      role="status"
      aria-live="polite"
      class="p-5 rounded-xl bg-success/10 text-success border border-success/25 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
    >
      <div class="flex items-center gap-3.5">
        <UIcon name="i-heroicons-check-circle" class="w-6 h-6 text-success flex-shrink-0" aria-hidden="true" />
        <div>
          <p
            data-testid="dispatch-success"
            class="text-sm font-semibold tracking-tight text-success"
          >
            {{ successSendAt ? t('send.successScheduled') : t('send.successQueued') }}
          </p>
          <p class="text-xs text-success mt-0.5">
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
          variant="subtle"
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
      class="p-4 rounded-xl bg-error/10 text-error border border-error/25 text-sm font-medium"
    >
      {{ errorMessage }}
    </div>

    <!-- Loading Apps State -->
    <div v-if="isLoadingApps" class="p-12 text-center text-sm text-muted animate-pulse">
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
