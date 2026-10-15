<script setup lang="ts">
import { ref, onMounted, computed } from 'vue';
import type { ImagePublic } from '@flare/shared';
import { IMAGE_CLEANUP_PRESET_HOURS } from '@flare/shared';
import { fetchImages, mapImagePublicToUiImage, type UiImage } from '../entities/image';
import { useImageActions } from '../features/manage-images';
import { ImageCard } from '../entities/image';

const { t } = useI18n();

const images = ref<UiImage[]>([]);
const total = ref(0);
const offset = ref(0);
const limit = 24;
const isLoading = ref(true);
const loadError = ref('');
const syncing = ref(false);
const syncResult = ref('');

const statusFilter = ref<'all' | 'expiring' | 'pinned'>('all');

const expiryTarget = ref<UiImage | null>(null);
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
    images.value = res.images.map(mapImagePublicToUiImage);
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

const totalPages = computed(() => Math.max(1, Math.ceil(total.value / limit)));
const currentPage = computed(() => Math.floor(offset.value / limit) + 1);

const handlePrevPage = () => {
  if (offset.value >= limit) {
    offset.value -= limit;
    load();
  }
};

const handleNextPage = () => {
  if (offset.value + limit < total.value) {
    offset.value += limit;
    load();
  }
};

const handlePin = async (image: UiImage) => {
  const updated = await togglePin(image as unknown as ImagePublic);
  if (updated) {
    const mapped = mapImagePublicToUiImage(updated);
    const idx = images.value.findIndex((img) => img.id === image.id);
    if (idx !== -1) {
      images.value[idx] = mapped;
    }
  }
};

const handleOpenExpiry = (image: UiImage) => {
  expiryTarget.value = image;
  expiryChoice.value = image.expiresAt ? '24' : 'never';
};

const handleSaveExpiry = async () => {
  if (!expiryTarget.value) return;
  const hours = expiryChoice.value === 'never' ? null : Number(expiryChoice.value);
  const updated = await setExpiry(expiryTarget.value.id, hours);
  if (updated) {
    const mapped = mapImagePublicToUiImage(updated);
    const idx = images.value.findIndex((img) => img.id === expiryTarget.value?.id);
    if (idx !== -1) {
      images.value[idx] = mapped;
    }
    expiryTarget.value = null;
  }
};

const deleteTarget = ref<UiImage | null>(null);
const deleteModalOpen = computed({
  get: () => deleteTarget.value !== null,
  set: (val: boolean) => {
    if (!val) deleteTarget.value = null;
  },
});
const isDeleting = ref(false);

const handleDelete = (image: UiImage) => {
  deleteTarget.value = image;
};

const confirmDelete = async () => {
  if (!deleteTarget.value) return;
  isDeleting.value = true;
  try {
    const success = await remove(deleteTarget.value as unknown as ImagePublic);
    if (success) {
      images.value = images.value.filter((img) => img.id !== deleteTarget.value?.id);
      total.value = Math.max(0, total.value - 1);
      if (images.value.length === 0 && offset.value > 0) {
        offset.value = Math.max(0, offset.value - limit);
        load();
      }
    }
  } finally {
    isDeleting.value = false;
    deleteTarget.value = null;
  }
};

const filterItems = computed(() => [
  { label: t('images.filters.all'), value: 'all' },
  { label: t('images.filters.expiringOnly'), value: 'expiring' },
  { label: t('images.filters.pinnedOnly'), value: 'pinned' },
]);
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-gray-100 dark:border-gray-800/80">
      <div class="flex items-center gap-3 flex-wrap">
        <USelectMenu
          v-model="statusFilter"
          :items="filterItems"
          value-key="value"
          label-key="label"
          size="sm"
          class="w-44"
          @update:model-value="handleFilterChange"
        />
      </div>

      <div class="flex items-center gap-3">
        <span v-if="syncResult" role="status" aria-live="polite" class="text-xs text-green-600 dark:text-green-400 font-medium">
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
      role="alert"
      aria-live="polite"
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
        <UIcon name="i-heroicons-photo" class="w-8 h-8" aria-hidden="true" />
      </div>
      <h2 class="text-lg font-semibold text-gray-900 dark:text-white">
        {{ t('images.empty') }}
      </h2>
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
    <div v-else class="space-y-6">
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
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

      <!-- Pagination Controls -->
      <div v-if="total > limit" class="flex items-center justify-between pt-4 border-t border-gray-100 dark:border-gray-800/80">
        <div class="text-xs font-mono tabular-nums text-gray-500 dark:text-gray-400">
          {{ t('images.page', { current: currentPage, total: totalPages }) }}
        </div>
        <div class="flex items-center gap-2">
          <UButton
            color="neutral"
            variant="outline"
            size="sm"
            :disabled="offset === 0"
            @click="handlePrevPage"
          >
            {{ t('images.prev') }}
          </UButton>
          <UButton
            color="neutral"
            variant="outline"
            size="sm"
            :disabled="offset + limit >= total"
            @click="handleNextPage"
          >
            {{ t('images.next') }}
          </UButton>
        </div>
      </div>
    </div>

    <!-- Expiry Modal -->
    <UModal v-model:open="expiryModalOpen">
      <template #content>
        <div class="p-6 space-y-4">
          <h2 class="text-base font-semibold text-gray-900 dark:text-white">
            {{ t('images.expiryTitle') }}
          </h2>
          <p class="text-xs text-gray-500 dark:text-gray-400">
            {{ t('images.expiryHelp') }}
          </p>

          <div v-if="expiryTarget?.pinned && expiryChoice === 'never'" class="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 text-xs flex items-start gap-2">
            <UIcon name="i-heroicons-information-circle" class="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{{ t('images.pinnedNote') }}</span>
          </div>

          <div class="space-y-2">
            <label for="image-expiry-select" class="text-xs font-medium text-gray-700 dark:text-gray-300">
              {{ t('images.setExpiry') }}
            </label>
            <USelect
              id="image-expiry-select"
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

    <!-- Delete Confirmation Modal -->
    <UModal v-model:open="deleteModalOpen">
      <template #content>
        <div class="p-6 space-y-4">
          <h2 class="text-base font-semibold text-gray-900 dark:text-white">
            {{ t('images.deleteConfirm') }}
          </h2>
          <p v-if="deleteTarget" class="text-xs text-gray-500 dark:text-gray-400 font-mono break-all">
            {{ deleteTarget.key || deleteTarget.id }}
          </p>
          <div class="flex justify-end gap-3 pt-4 border-t border-gray-100 dark:border-gray-800">
            <UButton color="neutral" variant="ghost" size="sm" @click="deleteTarget = null">
              {{ t('common.cancel') }}
            </UButton>
            <UButton color="error" size="sm" :loading="isDeleting" data-testid="image-confirm-delete" @click="confirmDelete">
              {{ t('common.delete') }}
            </UButton>
          </div>
        </div>
      </template>
    </UModal>
  </div>
</template>
