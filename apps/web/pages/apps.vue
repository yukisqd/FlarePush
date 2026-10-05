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
  <div class="space-y-6">
    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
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
        @click="handleCreate"
      >
        Add Application
      </UButton>
    </div>

    <!-- Error Alert -->
    <div
      v-if="errorMessage"
      class="p-4 rounded-md bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-400 border border-red-200 dark:border-red-900"
    >
      {{ errorMessage }}
    </div>

    <!-- Loading State -->
    <div v-if="isLoading" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      <UCard v-for="i in 3" :key="i" class="animate-pulse">
        <div class="h-4 bg-gray-200 dark:bg-gray-700 rounded w-1/2 mb-4"></div>
        <div class="h-3 bg-gray-100 dark:bg-gray-800 rounded w-3/4 mb-2"></div>
        <div class="h-3 bg-gray-100 dark:bg-gray-800 rounded w-1/4"></div>
      </UCard>
    </div>

    <!-- Empty State -->
    <div
      v-else-if="apps.length === 0"
      class="text-center py-12 px-4 border-2 border-dashed border-gray-200 dark:border-gray-800 rounded-lg"
    >
      <UIcon name="i-heroicons-squares-plus" class="w-12 h-12 mx-auto text-gray-400 mb-3" />
      <h3 class="text-base font-semibold text-gray-900 dark:text-white">
        No applications registered
      </h3>
      <p class="text-sm text-gray-500 dark:text-gray-400 max-w-sm mx-auto mt-1 mb-4">
        Register your first Firebase project by providing the service account JSON key to begin sending notifications.
      </p>
      <UButton
        icon="i-heroicons-plus"
        color="primary"
        variant="solid"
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
