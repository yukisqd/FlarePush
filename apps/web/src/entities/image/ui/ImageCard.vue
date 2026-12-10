<script setup lang="ts">
import type { ImagePublic } from '@flare/shared';
import { formatLocaleDateTime } from '../../../shared/lib/ui-locale';
import { formatImageSize, imageExpiresLabelArgs, isExpiringSoon, type UiImage } from '../model';

const props = defineProps<{
  image: UiImage;
  busy?: boolean;
}>();

const emit = defineEmits<{
  (e: 'pin', image: UiImage): void;
  (e: 'setExpiry', image: UiImage): void;
  (e: 'delete', image: UiImage): void;
}>();

const { t, locale } = useI18n();

const expiresArgs = computed(() => imageExpiresLabelArgs(props.image));
const expiringSoon = computed(() => isExpiringSoon(props.image.expiresAt));
</script>

<template>
  <UCard
    class="flex flex-col justify-between overflow-hidden"
    :ui="{ body: 'p-0 sm:p-0 flex flex-1 flex-col justify-between' }"
    :data-testid="`image-card-${image.id}`"
  >
    <div>
      <div class="aspect-video w-full bg-muted overflow-hidden relative border-b border-default">
        <img
          :src="image.url"
          :alt="image.key"
          width="320"
          height="180"
          class="w-full h-full object-cover"
          loading="lazy"
          @error="($event.target as HTMLImageElement).style.display = 'none'"
        />
        <div class="absolute inset-0 flex items-center justify-center text-dimmed pointer-events-none [img:not([style*='display: none'])+&]:hidden">
          <div class="text-center p-2">
            <UIcon name="i-heroicons-photo" class="size-6 mx-auto mb-1" aria-hidden="true" />
            <span class="text-xs">{{ t('images.loadError') }}</span>
          </div>
        </div>
      </div>

      <div class="space-y-1.5 px-4 pt-3">
        <div class="flex items-center justify-between gap-2">
          <span class="text-xs font-mono text-highlighted truncate" :title="image.key">
            {{ image.key }}
          </span>
          <UBadge
            v-if="image.pinned"
            color="primary"
            variant="subtle"
            size="sm"
            data-testid="image-card-pinned"
          >
            {{ t('images.pinned') }}
          </UBadge>
        </div>

        <div class="text-xs text-muted flex items-center gap-1.5 flex-wrap">
          <span
            v-if="!image.expiresAt"
            class="inline-flex items-center gap-1 text-primary text-xs font-medium"
          >
            <UIcon name="i-heroicons-shield-check" class="w-3.5 h-3.5" aria-hidden="true" />
            {{ t('images.expiresNever') }}
          </span>
          <span
            v-else-if="expiringSoon && new Date(image.expiresAt).getTime() <= Date.now()"
            class="inline-flex items-center gap-1 text-error font-medium text-xs"
          >
            <UIcon name="i-heroicons-exclamation-triangle" class="w-3.5 h-3.5" aria-hidden="true" />
            {{ t('images.expired') }}
          </span>
          <span
            v-else
            class="inline-flex items-center gap-1 text-warning font-medium text-xs"
          >
            <UIcon name="i-heroicons-clock" class="w-3.5 h-3.5" aria-hidden="true" />
            {{ t('images.expiresInHours', typeof expiresArgs === 'object' ? expiresArgs : { hours: 0 }) }} · {{ formatLocaleDateTime(image.expiresAt, locale) }}
          </span>
        </div>

        <div class="flex items-center justify-between text-xs text-muted pt-1">
          <span>{{ t('images.size') }}</span>
          <span class="font-mono tabular-nums text-toned">{{ formatImageSize(image.sizeBytes).replace(' ', '\u00A0') }}</span>
        </div>
      </div>
    </div>

    <div class="flex items-center justify-end gap-0.5 px-2 py-1.5 mt-3 border-t border-default">
      <UButton
        color="neutral"
        variant="ghost"
        size="xs"
        :icon="image.pinned ? 'i-heroicons-lock-open' : 'i-heroicons-lock-closed'"
        :title="image.pinned ? t('images.unpin') : t('images.pin')"
        :aria-label="image.pinned ? t('images.unpin') : t('images.pin')"
        :disabled="busy"
        data-testid="image-card-pin"
        @click="emit('pin', image)"
      />
      <UButton
        color="neutral"
        variant="ghost"
        size="xs"
        icon="i-heroicons-calendar"
        :title="t('images.setExpiry')"
        :aria-label="t('images.setExpiry')"
        :disabled="busy"
        data-testid="image-card-expiry"
        @click="emit('setExpiry', image)"
      />
      <UButton
        color="error"
        variant="ghost"
        size="xs"
        icon="i-heroicons-trash"
        :title="t('images.deleteImage')"
        :aria-label="t('images.deleteAria', { key: image.key })"
        :disabled="busy"
        data-testid="image-card-delete"
        @click="emit('delete', image)"
      />
    </div>
  </UCard>
</template>
