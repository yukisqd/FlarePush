<script setup lang="ts">
import { ref, onMounted } from 'vue';
import type { ImagePublic } from '@flare/shared';
import { fetchImages } from '../../entities/image/api';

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
  } catch (err: any) {
    error.value = err?.data?.error?.message || err?.message || 'Failed to load library';
  } finally {
    loading.value = false;
  }
};

onMounted(() => {
  loadLibrary();
});

const formatExpiry = (img: ImagePublic) => {
  if (img.pinned) return 'Pinned';
  if (!img.expiresAt) return 'Never';
  const diffHours = Math.round((new Date(img.expiresAt).getTime() - Date.now()) / 3600000);
  if (diffHours <= 0) return 'Expired';
  return `Expires in ${diffHours} h`;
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
          <h3 class="text-lg font-semibold">{{ $t('send.imageLibrary') }}</h3>
          <UButton icon="i-lucide-x" color="neutral" variant="ghost" size="sm" @click="isOpen = false" />
        </div>

        <p class="text-sm text-gray-500 dark:text-gray-400">
          {{ $t('send.imageLibraryHelp') }}
        </p>

        <div v-if="loading" class="py-12 text-center text-sm text-gray-500">
          {{ $t('common.loading') }}
        </div>

        <div v-else-if="error" class="py-6 text-center text-sm text-red-500">
          {{ error }}
        </div>

        <div v-else-if="images.length === 0" class="py-12 text-center text-sm text-gray-500" data-testid="image-picker-empty">
          {{ $t('send.pickerEmpty') }}
        </div>

        <div v-else class="grid grid-cols-3 gap-3 max-h-96 overflow-y-auto pr-1">
          <div
            v-for="img in images"
            :key="img.id"
            class="group relative border rounded-lg overflow-hidden cursor-pointer hover:border-primary-500 bg-gray-50 dark:bg-gray-800"
            data-testid="image-picker-tile"
            @click="selectImage(img)"
          >
            <div class="aspect-video w-full bg-gray-100 dark:bg-gray-900 flex items-center justify-center overflow-hidden">
              <img :src="img.url" class="object-cover w-full h-full group-hover:scale-105 transition-transform" />
            </div>
            <div class="p-2 text-xs truncate bg-white dark:bg-gray-800">
              <div class="font-medium truncate">{{ img.key }}</div>
              <div class="text-gray-400 dark:text-gray-500 text-[10px]">{{ formatExpiry(img) }}</div>
            </div>
          </div>
        </div>
      </div>
    </template>
  </UModal>
</template>
