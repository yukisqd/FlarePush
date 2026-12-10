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
    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-default">
      <div>
        <h1 class="text-xl font-semibold text-highlighted [text-wrap:balance]">
          {{ t('apps.title') }}
        </h1>
        <p class="text-xs text-muted mt-1">
          {{ t('apps.subtitle') }}
        </p>
      </div>

      <UButton
        icon="i-heroicons-plus"
        color="primary"
        size="md"
        class="text-xs font-semibold"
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
      class="p-4 bg-error/10 text-error border border-error/25"
    >
      {{ errorMessage }}
    </div>

    <!-- Loading State -->
    <div v-if="isLoading" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      <UCard v-for="i in 3" :key="i" class="animate-pulse">
        <div class="h-4 bg-accented w-1/2 mb-4"></div>
        <div class="h-3 bg-accented w-3/4 mb-2"></div>
        <div class="h-3 bg-accented w-1/4"></div>
      </UCard>
    </div>

    <!-- Empty State -->
    <div
      v-else-if="apps.length === 0"
      class="text-center py-16 px-6 border-2 border-dashed border-default bg-muted"
    >
      <div class="w-12 h-12 mx-auto mb-4 bg-primary text-white flex items-center justify-center">
        <UIcon name="i-heroicons-squares-plus" class="w-6 h-6" aria-hidden="true" />
      </div>
      <h2 class="text-sm font-semibold text-highlighted">
        {{ t('apps.empty') }}
      </h2>
      <p class="text-xs text-muted max-w-sm mx-auto mt-1.5 mb-6">
        {{ t('apps.emptyHint') }}
      </p>
      <UButton
        icon="i-heroicons-plus"
        color="primary"
        variant="subtle"
        size="md"
        class="text-xs font-semibold"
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
        <p class="text-sm text-toned">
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
