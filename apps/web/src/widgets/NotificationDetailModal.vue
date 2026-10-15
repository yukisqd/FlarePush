<script setup lang="ts">
import { ref, watch } from 'vue';
import type { NotificationStatus } from '@flare/shared';
import type { NotificationDetail } from '../entities/notification';

const props = defineProps<{
  modelValue: boolean;
  notification: NotificationDetail | null;
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void;
}>();

type StatusBadge = {
  color: 'success' | 'warning' | 'error' | 'info' | 'neutral';
  label: string;
  icon: string;
};

// Exhaustive over the shared vocabulary, so adding a status to
// NOTIFICATION_STATUSES is a compile error until it gets a badge here.
// No 'completed' alias: 'sent' is the one all-success terminal state.
// Colours and icons are language-neutral; only the label is translated.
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

const { t } = useI18n();

function statusBadge(status?: string): StatusBadge {
  const key = (status?.toLowerCase() ?? 'queued') as NotificationStatus;
  const style = STATUS_BADGE_STYLE[key] ?? STATUS_BADGE_STYLE.queued;
  return { ...style, label: t(`status.${key}`) };
}

// P3-C: the snapshotted topic for an app target, or null for all-tokens.
const topicForApp = (appId: string): string | null => {
  const target = props.notification?.targets?.find((t) => t.appId === appId);
  return target?.topic ?? null;
};

const appNameFor = (appId: string): string =>
  props.notification?.targetApps?.find((a) => a.id === appId)?.name || appId;

type SanitizedFailure = {
  token: string;
  code?: string;
  message?: string;
};

/**
 * Render only safe failure fields (code/message/masked token).
 * Never renders a raw `token` key even if a future backend includes one.
 */
const sanitizeFailures = (error: unknown): SanitizedFailure[] => {
  const list = Array.isArray(error) ? error : error ? [error] : [];
  return list
    .filter((e): e is Record<string, unknown> => typeof e === 'object' && e !== null)
    .map((e) => ({
      token:
        typeof e.maskedToken === 'string'
          ? e.maskedToken
          : typeof e.token === 'string'
            ? '****' + String(e.token).slice(-6)
            : '—',
      code: typeof e.code === 'string' ? e.code : undefined,
      message: typeof e.message === 'string' ? e.message : undefined,
    }));
};

const imageBroken = ref(false);
watch(
  () => props.notification?.id,
  () => {
    imageBroken.value = false;
  }
);
</script>

<template>
  <UModal
    :open="modelValue"
    :title="t('history.modalTitle')"
    @update:open="(v: boolean) => emit('update:modelValue', v)"
  >
    <template #body>
      <div v-if="notification" class="space-y-6">
        <div class="flex items-center gap-2">
          <UBadge
            :color="statusBadge(notification.status).color"
            variant="solid"
            size="xs"
            class="flex items-center gap-1 uppercase text-[10px] font-bold tracking-widest px-2 py-0.5"
          >
            <UIcon :name="statusBadge(notification.status).icon" class="w-3 h-3" aria-hidden="true" />
            <span>{{ statusBadge(notification.status).label }}</span>
          </UBadge>
        </div>

        <!-- Message Summary -->
        <div class="p-4 bg-[#EDEDF5] dark:bg-[#161718] border border-[#D4D4DB] dark:border-[#2A2B2C] space-y-1.5">
          <h3 class="text-xs font-bold uppercase tracking-wider text-[#10101C] dark:text-[#F2F2F2]">
            {{ notification.title }}
          </h3>
          <p class="text-xs text-[#71717B] dark:text-[#A3A3A3] leading-relaxed">
            {{ notification.body }}
          </p>
          <div v-if="notification.imageUrl" class="pt-2 space-y-2">
            <img
              v-if="!imageBroken"
              :src="notification.imageUrl"
              :alt="t('history.imageAlt')"
              width="400"
              height="176"
              class="w-full max-h-44 object-cover border border-[#D4D4DB] dark:border-[#2A2B2C] bg-[#EDEDF5] dark:bg-[#1F2022]"
              loading="lazy"
              @error="imageBroken = true"
            />
            <div class="flex items-center gap-1 text-[11px] text-[#71717B] dark:text-[#A3A3A3]">
              <span class="font-bold uppercase tracking-wider text-[10px]">{{ t('history.imageLabel') }}</span>
              <a
                :href="notification.imageUrl"
                target="_blank"
                rel="noopener noreferrer"
                class="text-[#0000F2] dark:text-[#4545FF] hover:underline truncate inline-block max-w-sm font-mono"
              >
                {{ notification.imageUrl }}
              </a>
            </div>
          </div>
        </div>

        <!-- Delivery Targets (P3-C: all devices vs topic) -->
        <div v-if="notification.targets?.length">
          <h3 class="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-3">
            {{ t('history.deliveryTargets') }}
          </h3>
          <div class="flex flex-wrap gap-2">
            <UBadge
              v-for="target in notification.targets"
              :key="target.appId"
              :color="target.topic ? 'primary' : 'neutral'"
              variant="soft"
              size="xs"
              class="font-medium"
            >
              {{ appNameFor(target.appId) }}
              <span
                v-if="target.topic"
                class="font-mono ml-1"
                data-testid="detail-target-topic"
                :data-topic="target.topic"
              >
                · Topic: {{ target.topic }}
              </span>
              <span v-else class="ml-1 opacity-70" data-testid="detail-target-tokens">
                · {{ t('history.allDevices') }}
              </span>
            </UBadge>
          </div>
        </div>

        <!-- Per-App Delivery Results -->
        <div>
          <h3 class="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-3">
            {{ t('history.deliveryResults') }}
          </h3>

          <div
            v-if="notification.deliveries.length === 0"
            class="p-6 rounded-xl border border-dashed border-gray-200 dark:border-gray-800 text-center text-xs text-gray-500 bg-gray-50/40 dark:bg-gray-900/20"
          >
            {{ t('history.deliveryPending') }}
          </div>

          <!-- Indented Delivery List -->
          <div v-else class="space-y-3.5 pl-3 border-l-2 border-primary-500/40">
            <div
              v-for="delivery in notification.deliveries"
              :key="delivery.id"
              class="p-4 rounded-xl border border-gray-200/80 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-xs space-y-2.5"
            >
              <div class="flex items-center justify-between">
                <div>
                  <span class="text-xs font-semibold text-gray-900 dark:text-white">
                    {{ delivery.appName || t('history.appFallback') }}
                  </span>
                  <span v-if="topicForApp(delivery.appId)" class="text-[11px] font-mono ml-2 text-primary-600 dark:text-primary-400">
                    {{ t('history.targets') }}: {{ topicForApp(delivery.appId) }}
                  </span>
                  <span v-else class="text-[11px] ml-2 text-gray-500">
                    {{ t('history.allDevices') }}
                  </span>
                  <span v-if="delivery.firebaseProjectId" class="text-[11px] text-gray-500 font-mono ml-2">
                    ({{ delivery.firebaseProjectId }})
                  </span>
                </div>

                <div class="flex items-center gap-3 text-xs font-mono tabular-nums">
                  <span class="text-green-600 dark:text-green-400 font-semibold">
                    <span aria-hidden="true">✓ </span>{{ t('history.sent', { count: delivery.successCount }) }}
                  </span>
                  <span
                    v-if="delivery.failureCount > 0"
                    class="text-red-500 font-semibold"
                  >
                    <span aria-hidden="true">✗ </span>{{ t('history.failedCount', { count: delivery.failureCount }) }}
                  </span>
                </div>
              </div>

              <!-- Sanitized error details: code/message/masked token only -->
              <div
                v-if="delivery.error"
                class="mt-2.5 p-3 bg-red-50/60 dark:bg-red-950/40 rounded-lg border border-red-200/80 dark:border-red-900/60 text-xs text-red-600 dark:text-red-400 max-h-36 overflow-y-auto"
              >
                <ul class="space-y-1.5 font-mono text-[11px] leading-relaxed">
                  <li
                    v-for="(failure, idx) in sanitizeFailures(delivery.error)"
                    :key="idx"
                    class="break-words"
                  >
                    <span class="font-semibold">{{ failure.token }}</span>
                    <span v-if="failure.code"> · {{ failure.code }}</span>
                    <span v-if="failure.message"> — {{ failure.message }}</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>
    </template>

    <template #footer>
      <div class="flex justify-end w-full">
        <UButton
          color="neutral"
          variant="solid"
          size="sm"
          class="px-4 font-medium"
          @click="emit('update:modelValue', false)"
        >
          {{ t('common.close') }}
        </UButton>
      </div>
    </template>
  </UModal>
</template>
