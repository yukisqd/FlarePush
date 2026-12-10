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
            variant="subtle"
            size="sm"
            class="flex items-center gap-1 text-xs font-semibold px-2 py-0.5"
          >
            <UIcon :name="statusBadge(notification.status).icon" class="w-3 h-3" aria-hidden="true" />
            <span>{{ statusBadge(notification.status).label }}</span>
          </UBadge>
        </div>

        <!-- Message Summary -->
        <div class="p-4 bg-muted border border-default space-y-1.5">
          <h3 class="text-xs font-semibold text-highlighted">
            {{ notification.title }}
          </h3>
          <p class="text-xs text-muted leading-relaxed">
            {{ notification.body }}
          </p>
          <div v-if="notification.imageUrl" class="pt-2 space-y-2">
            <img
              v-if="!imageBroken"
              :src="notification.imageUrl"
              :alt="t('history.imageAlt')"
              width="400"
              height="176"
              class="w-full max-h-44 object-cover border border-default bg-muted"
              loading="lazy"
              @error="imageBroken = true"
            />
            <div class="flex items-center gap-1 text-xs text-muted">
              <span class="font-semibold text-xs">{{ t('history.imageLabel') }}</span>
              <a
                :href="notification.imageUrl"
                target="_blank"
                rel="noopener noreferrer"
                class="text-primary hover:underline truncate inline-block max-w-sm font-mono"
              >
                {{ notification.imageUrl }}
              </a>
            </div>
          </div>
        </div>

        <!-- Delivery Targets (P3-C: all devices vs topic) -->
        <div v-if="notification.targets?.length">
          <h3 class="text-xs font-semibold text-muted mb-3">
            {{ t('history.deliveryTargets') }}
          </h3>
          <div class="flex flex-wrap gap-2">
            <UBadge
              v-for="target in notification.targets"
              :key="target.appId"
              :color="target.topic ? 'primary' : 'neutral'"
              variant="soft"
              size="sm"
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
          <h3 class="text-xs font-semibold text-muted mb-3">
            {{ t('history.deliveryResults') }}
          </h3>

          <div
            v-if="notification.deliveries.length === 0"
            class="p-6 rounded-xl border border-dashed border-default text-center text-xs text-muted bg-muted"
          >
            {{ t('history.deliveryPending') }}
          </div>

          <!-- Indented Delivery List -->
          <div v-else class="space-y-3.5 pl-3 border-l-2 border-primary/40">
            <div
              v-for="delivery in notification.deliveries"
              :key="delivery.id"
              class="p-4 rounded-xl border border-default bg-elevated space-y-2.5"
            >
              <div class="flex items-center justify-between">
                <div>
                  <span class="text-xs font-semibold text-highlighted">
                    {{ delivery.appName || t('history.appFallback') }}
                  </span>
                  <span v-if="topicForApp(delivery.appId)" class="text-xs font-mono ml-2 text-primary">
                    {{ t('history.targets') }}: {{ topicForApp(delivery.appId) }}
                  </span>
                  <span v-else class="text-xs ml-2 text-muted">
                    {{ t('history.allDevices') }}
                  </span>
                  <span v-if="delivery.firebaseProjectId" class="text-xs text-muted font-mono ml-2">
                    ({{ delivery.firebaseProjectId }})
                  </span>
                </div>

                <div class="flex items-center gap-3 text-xs font-mono tabular-nums">
                  <span class="text-success font-semibold">
                    <span aria-hidden="true">✓ </span>{{ t('history.sent', { count: delivery.successCount }) }}
                  </span>
                  <span
                    v-if="delivery.failureCount > 0"
                    class="text-error font-semibold"
                  >
                    <span aria-hidden="true">✗ </span>{{ t('history.failedCount', { count: delivery.failureCount }) }}
                  </span>
                </div>
              </div>

              <!-- Sanitized error details: code/message/masked token only -->
              <div
                v-if="delivery.error"
                class="mt-2.5 p-3 bg-error/10 rounded-lg border border-error/25 text-xs text-error max-h-36 overflow-y-auto"
              >
                <ul class="space-y-1.5 font-mono text-xs leading-relaxed">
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
          variant="subtle"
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
