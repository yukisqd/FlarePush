<script setup lang="ts">
import { ref, onMounted } from 'vue';
import type { AppResponse } from '@flare/shared';
import { fetchApps, updateApp, deleteApp, AppCard } from '../src/entities/app';
import { AppModal } from '../src/features/manage-apps';

definePageMeta({
  middleware: ['auth'],
});

const apps = ref<AppResponse[]>([]);
const isLoading = ref(true);
const actionLoadingId = ref<string | null>(null);
const isModalOpen = ref(false);
const appToEdit = ref<AppResponse | null>(null);
const errorMessage = ref('');

const loadApps = async () => {
  try {
    isLoading.value = true;
    errorMessage.value = '';
    apps.value = await fetchApps();
  } catch (err: any) {
    errorMessage.value = err?.data?.error?.message || err?.message || 'Failed to load applications';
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
    alert(err?.data?.error?.message || err?.message || 'Failed to update application status');
  } finally {
    actionLoadingId.value = null;
  }
};

const handleDelete = async (app: AppResponse) => {
  if (!confirm(`Are you sure you want to delete application "${app.name}"? This cannot be undone.`)) {
    return;
  }

  try {
    actionLoadingId.value = app.id;
    await deleteApp(app.id);
    await loadApps();
  } catch (err: any) {
    alert(err?.data?.error?.message || err?.message || 'Failed to delete application');
  } finally {
    actionLoadingId.value = null;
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
        <h1 class="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">
          Firebase Applications
        </h1>
        <p class="text-sm text-gray-500 dark:text-gray-400 mt-1">
          Manage registered Firebase projects and encrypted service accounts.
        </p>
      </div>

      <UButton
        icon="i-heroicons-plus"
        color="primary"
        size="md"
        @click="handleCreate"
      >
        Add Application
      </UButton>
    </div>

    <!-- Error Alert -->
    <div
      v-if="errorMessage"
      class="p-4 rounded-xl bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-400 border border-red-200 dark:border-red-900"
    >
      {{ errorMessage }}
    </div>

    <!-- Loading State -->
    <div v-if="isLoading" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      <UCard v-for="i in 3" :key="i" :ui="{ body: { padding: 'p-6' } }" class="animate-pulse rounded-xl border border-gray-200/80 dark:border-gray-800/80">
        <div class="h-4 bg-gray-200 dark:bg-gray-700 rounded w-1/2 mb-4"></div>
        <div class="h-3 bg-gray-100 dark:bg-gray-800 rounded w-3/4 mb-2"></div>
        <div class="h-3 bg-gray-100 dark:bg-gray-800 rounded w-1/4"></div>
      </UCard>
    </div>

    <!-- Empty State -->
    <div
      v-else-if="apps.length === 0"
      class="text-center py-16 px-6 border-2 border-dashed border-gray-200 dark:border-gray-800 rounded-2xl bg-gray-50/50 dark:bg-gray-900/30"
    >
      <div class="w-14 h-14 mx-auto mb-4 rounded-2xl bg-primary-50 dark:bg-primary-950/50 text-primary-500 flex items-center justify-center">
        <UIcon name="i-heroicons-squares-plus" class="w-8 h-8" />
      </div>
      <h3 class="text-lg font-semibold text-gray-900 dark:text-white">
        No applications registered
      </h3>
      <p class="text-sm text-gray-500 dark:text-gray-400 max-w-sm mx-auto mt-1.5 mb-6">
        Register your first Firebase project by providing the service account JSON key to begin sending notifications.
      </p>
      <UButton
        icon="i-heroicons-plus"
        color="primary"
        variant="solid"
        size="md"
        @click="handleCreate"
      >
        Register Project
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
  </div>
</template>
