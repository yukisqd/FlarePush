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
  <UCard class="rounded-xl border border-gray-200/80 dark:border-gray-800/80 flex flex-col justify-between overflow-hidden" :data-testid="`image-card-${image.id}`">
    <div>
      <div class="aspect-video w-full bg-gray-100 dark:bg-gray-800 rounded-lg overflow-hidden relative border border-gray-200/60 dark:border-gray-700/60 mb-3">
        <img
          :src="image.url"
          :alt="image.key"
          class="w-full h-full object-cover"
          loading="lazy"
          @error="($event.target as HTMLImageElement).style.display = 'none'"
        />
        <div class="absolute inset-0 flex items-center justify-center text-gray-400 dark:text-gray-500 pointer-events-none border border-dashed border-gray-300 dark:border-gray-700 rounded-lg [img:not([style*='display: none'])+&]:hidden">
          <div class="text-center p-2">
            <UIcon name="i-heroicons-photo" class="w-8 h-8 mx-auto mb-1 opacity-50" />
            <span class="text-[11px]">{{ t('images.loadError') }}</span>
          </div>
        </div>
      </div>

      <div class="space-y-1.5">
        <div class="flex items-center justify-between gap-2">
          <span class="text-xs font-mono text-gray-500 dark:text-gray-400 truncate" :title="image.key">
            {{ image.key }}
          </span>
          <UBadge
            v-if="image.pinned"
            color="primary"
            variant="subtle"
            size="xs"
            class="font-medium px-2 py-0.5"
            data-testid="image-card-pinned"
          >
            {{ t('images.pinned') }}
          </UBadge>
        </div>

        <div class="text-xs text-gray-700 dark:text-gray-300 flex items-center gap-1.5 flex-wrap">
          <span
            v-if="!image.expiresAt"
            class="inline-flex items-center gap-1 text-gray-500 dark:text-gray-400"
          >
            <UIcon name="i-heroicons-shield-check" class="w-3.5 h-3.5 text-primary-500" />
            {{ t('images.expiresNever') }}
          </span>
          <span
            v-else-if="expiringSoon && new Date(image.expiresAt).getTime() <= Date.now()"
            class="inline-flex items-center gap-1 text-red-600 dark:text-red-400 font-medium"
          >
            <UIcon name="i-heroicons-exclamation-triangle" class="w-3.5 h-3.5" />
            {{ t('images.expired') }}
          </span>
          <span
            v-else
            class="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-medium"
          >
            <UIcon name="i-heroicons-clock" class="w-3.5 h-3.5" />
            {{ t('images.expiresInHours', typeof expiresArgs === 'object' ? expiresArgs : { hours: 0 }) }} · {{ formatLocaleDateTime(image.expiresAt, locale) }}
          </span>
        </div>

        <div class="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400 pt-1">
          <span>{{ t('images.size') }}</span>
          <span class="font-mono">{{ formatImageSize(image.sizeBytes) }}</span>
        </div>
      </div>
    </div>

    <div class="flex items-center justify-end gap-1 pt-3 mt-3 border-t border-gray-100 dark:border-gray-800">
      <UButton
        color="neutral"
        variant="ghost"
        size="xs"
        :icon="image.pinned ? 'i-heroicons-lock-open' : 'i-heroicons-lock-closed'"
        :title="image.pinned ? t('images.unpin') : t('images.pin')"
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
        :disabled="busy"
        data-testid="image-card-delete"
        @click="emit('delete', image)"
      />
    </div>
  </UCard>
</template>
