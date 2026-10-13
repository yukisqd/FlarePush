<script setup lang="ts">
import { ref, onMounted } from 'vue';
import type { AppResponse } from '@flare/shared';
import { fetchApps, updateApp, deleteApp, AppCard } from '../../src/entities/app';
import { AppModal } from '../../src/features/manage-apps';

definePageMeta({
  middleware: ['auth'],
});

const { t } = useI18n();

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
    alert(err?.data?.error?.message || err?.message || t('apps.statusChanged'));
  } finally {
    actionLoadingId.value = null;
  }
};

const handleDelete = async (app: AppResponse) => {
  if (!confirm(t('apps.confirmDelete', { name: app.name }))) {
    return;
  }

  try {
    actionLoadingId.value = app.id;
    await deleteApp(app.id);
    await loadApps();
  } catch (err: any) {
    alert(err?.data?.error?.message || err?.message || t('apps.deleted'));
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
        <h1 class="text-xl font-bold uppercase tracking-wider text-[#10101C] dark:text-[#F2F2F2]">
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
        <UIcon name="i-heroicons-squares-plus" class="w-6 h-6" />
      </div>
      <h3 class="text-sm font-bold uppercase tracking-wider text-[#10101C] dark:text-[#F2F2F2]">
        {{ t('apps.empty') }}
      </h3>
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
  </div>
</template>
