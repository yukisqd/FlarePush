<script setup lang="ts">
import { ref, onMounted, computed } from 'vue';
import type { ImagePublic } from '@flare/shared';
import { IMAGE_CLEANUP_PRESET_HOURS } from '@flare/shared';
import { fetchImages } from '../../src/entities/image';
import { useImageActions } from '../../src/features/manage-images/useImageActions';
import { ImageCard } from '../../src/entities/image';

const { t } = useI18n();

const images = ref<ImagePublic[]>([]);
const total = ref(0);
const offset = ref(0);
const limit = 24;
const isLoading = ref(true);
const loadError = ref('');
const syncing = ref(false);
const syncResult = ref('');

const statusFilter = ref<'all' | 'expiring' | 'pinned'>('all');

const expiryTarget = ref<ImagePublic | null>(null);
const expiryModalOpen = computed({
  get: () => expiryTarget.value !== null,
  set: (val: boolean) => {
    if (!val) expiryTarget.value = null;
  },
});
const expiryChoice = ref<string>('24');

const { pendingIds, errorMessage, setExpiry, togglePin, remove, sync } = useImageActions();

const filterParams = computed(() => {
  const params: { limit: number; offset: number; expiring?: boolean; pinned?: boolean } = {
    limit,
    offset: offset.value,
  };
  if (statusFilter.value === 'expiring') params.expiring = true;
  if (statusFilter.value === 'pinned') params.pinned = true;
  return params;
});

const load = async () => {
  try {
    isLoading.value = true;
    loadError.value = '';
    const res = await fetchImages(filterParams.value);
    images.value = res.images;
    total.value = res.total;
  } catch (err: unknown) {
    const errorObj = err as { data?: { error?: { message?: string } }; message?: string };
    loadError.value = errorObj.data?.error?.message || errorObj.message || t('images.loadError');
  } finally {
    isLoading.value = false;
  }
};

onMounted(() => {
  load();
});

const handleSync = async () => {
  syncing.value = true;
  syncResult.value = '';
  const res = await sync();
  syncing.value = false;
  if (res) {
    syncResult.value = t('images.syncResult', { imported: res.imported, total: res.total });
    await load();
  }
};

const handleFilterChange = () => {
  offset.value = 0;
  load();
};

const handlePin = async (image: ImagePublic) => {
  const updated = await togglePin(image);
  if (updated) {
    const idx = images.value.findIndex((img) => img.id === image.id);
    if (idx !== -1) {
      images.value[idx] = updated;
    }
  }
};

const handleOpenExpiry = (image: ImagePublic) => {
  expiryTarget.value = image;
  expiryChoice.value = image.expiresAt ? '24' : 'never';
};

const handleSaveExpiry = async () => {
  if (!expiryTarget.value) return;
  const hours = expiryChoice.value === 'never' ? null : Number(expiryChoice.value);
  const updated = await setExpiry(expiryTarget.value.id, hours);
  if (updated) {
    const idx = images.value.findIndex((img) => img.id === expiryTarget.value?.id);
    if (idx !== -1) {
      images.value[idx] = updated;
    }
    expiryTarget.value = null;
  }
};

const handleDelete = async (image: ImagePublic) => {
  if (!confirm(t('images.deleteConfirm'))) return;
  const success = await remove(image);
  if (success) {
    images.value = images.value.filter((img) => img.id !== image.id);
    total.value = Math.max(0, total.value - 1);
  }
};

const filterItems = computed(() => [
  { label: 'All', value: 'all' },
  { label: 'Expiring Soon', value: 'expiring' },
  { label: 'Pinned', value: 'pinned' },
]);
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-gray-100 dark:border-gray-800/80">
      <div class="flex items-center gap-3">
        <USelectMenu
          v-model="statusFilter"
          :items="filterItems"
          value-key="value"
          label-key="label"
          size="sm"
          class="w-40"
          @update:model-value="handleFilterChange"
        />
      </div>

      <div class="flex items-center gap-3">
        <span v-if="syncResult" class="text-xs text-green-600 dark:text-green-400 font-medium">
          {{ syncResult }}
        </span>
        <UButton
          icon="i-heroicons-arrow-path"
          color="neutral"
          variant="outline"
          size="sm"
          :loading="syncing"
          data-testid="images-sync"
          @click="handleSync"
        >
          {{ t('images.sync') }}
        </UButton>
      </div>
    </div>

    <!-- Error Alerts -->
    <div
      v-if="errorMessage || loadError"
      class="p-4 rounded-xl bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-400 border border-red-200 dark:border-red-900 text-sm"
    >
      {{ errorMessage || loadError }}
    </div>

    <!-- Loading State -->
    <div v-if="isLoading" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
      <UCard v-for="i in 4" :key="i" class="animate-pulse rounded-xl border border-gray-200/80 dark:border-gray-800/80">
        <div class="aspect-video bg-gray-200 dark:bg-gray-700 rounded-lg mb-4"></div>
        <div class="h-4 bg-gray-200 dark:bg-gray-700 rounded w-1/2 mb-2"></div>
        <div class="h-3 bg-gray-100 dark:bg-gray-800 rounded w-3/4"></div>
      </UCard>
    </div>

    <!-- Empty State -->
    <div
      v-else-if="images.length === 0"
      class="text-center py-20 px-6 border-2 border-dashed border-gray-200 dark:border-gray-800 rounded-2xl bg-gray-50/50 dark:bg-gray-900/30"
    >
      <div class="w-14 h-14 mx-auto mb-4 rounded-2xl bg-primary-50 dark:bg-primary-950/50 text-primary-500 flex items-center justify-center">
        <UIcon name="i-heroicons-photo" class="w-8 h-8" />
      </div>
      <h3 class="text-lg font-semibold text-gray-900 dark:text-white">
        {{ t('images.empty') }}
      </h3>
      <div class="mt-6">
        <UButton
          icon="i-heroicons-arrow-path"
          color="primary"
          variant="solid"
          size="md"
          :loading="syncing"
          data-testid="images-sync"
          @click="handleSync"
        >
          {{ t('images.sync') }}
        </UButton>
      </div>
    </div>

    <!-- Images Grid -->
    <div v-else class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
      <ImageCard
        v-for="image in images"
        :key="image.id"
        :image="image"
        :busy="pendingIds.has(image.id)"
        @pin="handlePin"
        @set-expiry="handleOpenExpiry"
        @delete="handleDelete"
      />
    </div>

    <!-- Expiry Modal -->
    <UModal v-model:open="expiryModalOpen">
      <template #content>
        <div class="p-6 space-y-4">
          <h3 class="text-base font-semibold text-gray-900 dark:text-white">
            {{ t('images.expiryTitle') }}
          </h3>
          <p class="text-xs text-gray-500 dark:text-gray-400">
            {{ t('images.expiryHelp') }}
          </p>

          <div class="space-y-2">
            <label class="text-xs font-medium text-gray-700 dark:text-gray-300">
              {{ t('images.setExpiry') }}
            </label>
            <USelect
              v-model="expiryChoice"
              :items="[
                { label: t('images.clearExpiry'), value: 'never' },
                ...IMAGE_CLEANUP_PRESET_HOURS.map((h) => ({ label: t('images.expiresInHours', { hours: h }), value: String(h) }))
              ]"
              value-key="value"
              label-key="label"
              data-testid="image-expiry-select"
            />
          </div>

          <div class="flex justify-end gap-3 pt-4 border-t border-gray-100 dark:border-gray-800">
            <UButton color="neutral" variant="ghost" size="sm" @click="expiryTarget = null">
              {{ t('common.cancel') }}
            </UButton>
            <UButton color="primary" size="sm" data-testid="image-expiry-save" @click="handleSaveExpiry">
              {{ t('common.save') }}
            </UButton>
          </div>
        </div>
      </template>
    </UModal>
  </div>
</template>
