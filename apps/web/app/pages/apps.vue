<script setup lang="ts">
import { ref, onMounted } from 'vue';
import type { AppResponse } from '@flare/shared';
import { fetchApps, updateApp, deleteApp, AppCard } from '../../src/entities/app';
import { AppModal } from '../../src/features/manage-apps';

definePageMeta({
  middleware: ['auth'],
});

const { t } = useI18n();
const toast = useToast();

const apps = ref<AppResponse[]>([]);
const isLoading = ref(true);
const actionLoadingId = ref<string | null>(null);
const isModalOpen = ref(false);
const appToEdit = ref<AppResponse | null>(null);
const errorMessage = ref('');

// Delete confirmation modal state
const isDeleteModalOpen = ref(false);
const appToDelete = ref<AppResponse | null>(null);

const loadApps = async () => {
  try {
    isLoading.value = true;
    errorMessage.value = '';
    apps.value = await fetchApps();
  } catch (err: any) {
    errorMessage.value = err?.data?.error?.message || err?.message || t('apps.loadError');
  } finally {
    isLoading.value = false;
  }
};

const handleCreate = () => {
  appToEdit.value = null;
  isModalOpen.value = true;
};

const handleEdit = (app: AppResponse) => {
  appToEdit.value = app;
  isModalOpen.value = true;
};

const handleToggleStatus = async (app: AppResponse) => {
  try {
    actionLoadingId.value = app.id;
    await updateApp(app.id, { isActive: !app.isActive });
    await loadApps();
  } catch (err: any) {
    toast.add({
      title: err?.data?.error?.message || err?.message || t('apps.statusChanged'),
      color: 'error',
    });
  } finally {
    actionLoadingId.value = null;
  }
};

const handleDelete = (app: AppResponse) => {
  appToDelete.value = app;
  isDeleteModalOpen.value = true;
};

const confirmDelete = async () => {
  if (!appToDelete.value) return;
  const app = appToDelete.value;
  isDeleteModalOpen.value = false;

  try {
    actionLoadingId.value = app.id;
    await deleteApp(app.id);
    await loadApps();
    toast.add({
      title: t('apps.deleted'),
      color: 'success',
    });
  } catch (err: any) {
    toast.add({
      title: err?.data?.error?.message || err?.message || t('apps.deleted'),
      color: 'error',
    });
  } finally {
    actionLoadingId.value = null;
    appToDelete.value = null;
  }
};

onMounted(() => {
  loadApps();
});
</script>

<template>
  <div class="space-y-8">
    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-gray-100 dark:border-gray-800/80">
      <div>
        <h1 class="text-xl font-bold uppercase tracking-wider text-[#10101C] dark:text-[#F2F2F2] [text-wrap:balance]">
          {{ t('apps.title') }}
        </h1>
        <p class="text-xs text-[#71717B] dark:text-[#A3A3A3] mt-1">
          {{ t('apps.subtitle') }}
        </p>
      </div>

      <UButton
        icon="i-heroicons-plus"
        color="primary"
        size="md"
        class="uppercase text-xs font-bold tracking-wider"
        @click="handleCreate"
      >
        {{ t('apps.add') }}
      </UButton>
    </div>

    <!-- Error Alert -->
    <div
      v-if="errorMessage"
      role="alert"
      aria-live="polite"
      class="p-4 bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-400 border border-red-200 dark:border-red-900"
    >
      {{ errorMessage }}
    </div>

    <!-- Loading State -->
    <div v-if="isLoading" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      <UCard v-for="i in 3" :key="i" class="animate-pulse border border-[#D4D4DB] dark:border-[#2A2B2C]">
        <div class="h-4 bg-gray-200 dark:bg-gray-700 w-1/2 mb-4"></div>
        <div class="h-3 bg-gray-100 dark:bg-gray-800 w-3/4 mb-2"></div>
        <div class="h-3 bg-gray-100 dark:bg-gray-800 w-1/4"></div>
      </UCard>
    </div>

    <!-- Empty State -->
    <div
      v-else-if="apps.length === 0"
      class="text-center py-16 px-6 border-2 border-dashed border-[#D4D4DB] dark:border-[#2A2B2C] bg-[#EDEDF5]/50 dark:bg-[#161718]/50"
    >
      <div class="w-12 h-12 mx-auto mb-4 bg-[#0000F2] text-white flex items-center justify-center">
        <UIcon name="i-heroicons-squares-plus" class="w-6 h-6" aria-hidden="true" />
      </div>
      <h2 class="text-sm font-bold uppercase tracking-wider text-[#10101C] dark:text-[#F2F2F2]">
        {{ t('apps.empty') }}
      </h2>
      <p class="text-xs text-[#71717B] dark:text-[#A3A3A3] max-w-sm mx-auto mt-1.5 mb-6">
        {{ t('apps.emptyHint') }}
      </p>
      <UButton
        icon="i-heroicons-plus"
        color="primary"
        variant="solid"
        size="md"
        class="uppercase text-xs font-bold tracking-wider"
        @click="handleCreate"
      >
        {{ t('apps.add') }}
      </UButton>
    </div>

    <!-- Apps Grid -->
    <div v-else class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      <AppCard
        v-for="app in apps"
        :key="app.id"
        :app="app"
        :loading="actionLoadingId === app.id"
        @toggle-status="handleToggleStatus"
        @edit="handleEdit"
        @delete="handleDelete"
      />
    </div>

    <!-- Add / Edit Modal -->
    <AppModal
      v-model="isModalOpen"
      :app-to-edit="appToEdit"
      @saved="loadApps"
    />

    <!-- Delete Confirmation Modal -->
    <UModal v-model:open="isDeleteModalOpen" :title="t('common.delete')">
      <template #body>
        <p class="text-sm text-gray-600 dark:text-gray-300">
          {{ appToDelete ? t('apps.confirmDelete', { name: appToDelete.name }) : '' }}
        </p>
      </template>
      <template #footer>
        <div class="flex justify-end gap-2.5 w-full">
          <UButton color="neutral" variant="ghost" size="sm" @click="isDeleteModalOpen = false">
            {{ t('common.cancel') }}
          </UButton>
          <UButton color="error" size="sm" data-testid="app-delete-confirm-btn" @click="confirmDelete">
            {{ t('common.delete') }}
          </UButton>
        </div>
      </template>
    </UModal>
  </div>
</template>
