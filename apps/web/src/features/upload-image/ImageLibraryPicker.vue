<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import type { ImagePublic } from '@flare/shared';
import { fetchImages } from '../../entities/image';

const { t } = useI18n();

const emit = defineEmits<{
  select: [image: ImagePublic];
}>();

const isOpen = defineModel<boolean>('open', { default: false });
const images = ref<ImagePublic[]>([]);
const loading = ref(false);
const error = ref('');

const loadLibrary = async () => {
  loading.value = true;
  error.value = '';
  try {
    const res = await fetchImages({ limit: 60 });
    images.value = res.images;
  } catch (err: unknown) {
    error.value = extractErrorMessage(err, t('images.loadLibraryFailed'));
  } finally {
    loading.value = false;
  }
};

onMounted(() => {
  loadLibrary();
});

/** Type guard to safely extract message from unknown catch errors. */
function extractErrorMessage(err: unknown, fallback: string): string {
  if (err && typeof err === 'object') {
    const errorObj = err as { data?: { error?: { message?: string } }; message?: string };
    if (errorObj.data?.error?.message) {
      return errorObj.data.error.message;
    }
    if (typeof errorObj.message === 'string') {
      return errorObj.message;
    }
  }
  return fallback;
}

const formatExpiry = (img: ImagePublic) => {
  if (img.pinned) return t('images.pinned');
  if (!img.expiresAt) return t('images.expiresNever');
  const diffHours = Math.round((new Date(img.expiresAt).getTime() - Date.now()) / 3600000);
  if (diffHours <= 0) return t('images.expired');
  return t('images.expiresInHours', { hours: diffHours });
};

const selectImage = (img: ImagePublic) => {
  emit('select', img);
  isOpen.value = false;
};
</script>

<template>
  <UModal v-model:open="isOpen">
    <template #content>
      <div class="p-6 space-y-4" data-testid="image-picker">
        <div class="flex items-center justify-between">
          <h2 class="text-lg font-semibold">{{ $t('send.imageLibrary') }}</h2>
          <UButton icon="i-lucide-x" color="neutral" variant="ghost" size="sm" :aria-label="t('common.close')" @click="isOpen = false" />
        </div>

        <p class="text-sm text-gray-500 dark:text-gray-400">
          {{ $t('send.imageLibraryHelp') }}
        </p>

        <div v-if="loading" class="py-12 text-center text-sm text-gray-500">
          {{ $t('common.loading') }}
        </div>

        <div v-else-if="error" role="alert" aria-live="polite" class="py-6 text-center text-sm text-red-500">
          {{ error }}
        </div>

        <div v-else-if="images.length === 0" class="py-12 text-center text-sm text-gray-500" data-testid="image-picker-empty">
          {{ $t('send.pickerEmpty') }}
        </div>

        <div v-else class="grid grid-cols-3 gap-3 max-h-96 overflow-y-auto pr-1" role="list">
          <button
            v-for="img in images"
            :key="img.id"
            type="button"
            class="group relative border rounded-lg overflow-hidden cursor-pointer hover:border-primary-500 bg-gray-50 dark:bg-gray-800 text-left w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
            data-testid="image-picker-tile"
            @click="selectImage(img)"
          >
            <div class="aspect-video w-full bg-gray-100 dark:bg-gray-900 flex items-center justify-center overflow-hidden">
              <img
                :src="img.url"
                :alt="img.key"
                width="320"
                height="180"
                loading="lazy"
                class="object-cover w-full h-full group-hover:scale-105 transition-transform"
              />
            </div>
            <div class="p-2 text-xs truncate bg-white dark:bg-gray-800">
              <div class="font-medium truncate">{{ img.key }}</div>
              <div class="text-gray-400 dark:text-gray-500 text-[10px]">{{ formatExpiry(img) }}</div>
            </div>
          </button>
        </div>
      </div>
    </template>
  </UModal>
</template>
