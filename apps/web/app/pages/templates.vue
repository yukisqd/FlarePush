<script setup lang="ts">
import { ref, onMounted } from 'vue';
import type { TemplatePublic } from '@flare/shared';
import {
  fetchTemplates,
  deleteTemplate,
  TemplateRow,
} from '../../src/entities/template';
import { TemplateModal } from '../../src/features/manage-templates';

definePageMeta({
  middleware: ['auth'],
});

const { t } = useI18n();
const toast = useToast();

const templates = ref<TemplatePublic[]>([]);
const isLoading = ref(true);
const isModalOpen = ref(false);
const templateToEdit = ref<TemplatePublic | null>(null);
const actionLoading = ref(false);
const errorMessage = ref('');

// Delete confirmation modal state
const isDeleteModalOpen = ref(false);
const templateToDelete = ref<TemplatePublic | null>(null);

const loadTemplates = async () => {
  try {
    isLoading.value = true;
    errorMessage.value = '';
    const res = await fetchTemplates({ limit: 100 });
    templates.value = res.templates;
  } catch (err: any) {
    errorMessage.value =
      err?.data?.error?.message || err?.message || t('templates.loadError');
  } finally {
    isLoading.value = false;
  }
};

const handleCreate = () => {
  templateToEdit.value = null;
  isModalOpen.value = true;
};

const handleEdit = (template: TemplatePublic) => {
  templateToEdit.value = template;
  isModalOpen.value = true;
};

const handleDelete = (template: TemplatePublic) => {
  templateToDelete.value = template;
  isDeleteModalOpen.value = true;
};

const confirmDelete = async () => {
  if (!templateToDelete.value) return;
  const template = templateToDelete.value;
  isDeleteModalOpen.value = false;

  try {
    actionLoading.value = true;
    await deleteTemplate(template.id);
    await loadTemplates();
    toast.add({
      title: t('templates.deleted'),
      color: 'success',
    });
  } catch (err: any) {
    toast.add({
      title: err?.data?.error?.message || err?.message || t('templates.deleted'),
      color: 'error',
    });
  } finally {
    actionLoading.value = false;
    templateToDelete.value = null;
  }
};

const handleUse = (template: TemplatePublic) => {
  navigateTo({
    path: '/notifications/send',
    query: { templateId: template.id },
  });
};

onMounted(() => {
  loadTemplates();
});
</script>

<template>
  <div class="space-y-8">
    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-gray-100 dark:border-gray-800/80">
      <div>
        <h1 class="text-2xl font-bold tracking-tight text-gray-900 dark:text-white [text-wrap:balance]">
          {{ t('templates.title') }}
        </h1>
        <p class="text-sm text-gray-500 dark:text-gray-400 mt-1">
          {{ t('templates.subtitle') }}
        </p>
      </div>

      <UButton
        icon="i-heroicons-plus"
        color="primary"
        size="md"
        @click="handleCreate"
      >
        {{ t('templates.create') }}
      </UButton>
    </div>

    <!-- Error Alert -->
    <div
      v-if="errorMessage"
      role="alert"
      aria-live="polite"
      class="p-4 rounded-xl bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-400 border border-red-200 dark:border-red-900"
    >
      {{ errorMessage }}
    </div>

    <!-- Loading State -->
    <div v-if="isLoading" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      <UCard v-for="i in 3" :key="i" class="animate-pulse rounded-xl border border-gray-200/80 dark:border-gray-800/80">
        <div class="h-4 bg-gray-200 dark:bg-gray-700 rounded w-1/2 mb-4"></div>
        <div class="h-3 bg-gray-100 dark:bg-gray-800 rounded w-3/4 mb-2"></div>
        <div class="h-3 bg-gray-100 dark:bg-gray-800 rounded w-1/4"></div>
      </UCard>
    </div>

    <!-- Empty State -->
    <div
      v-else-if="templates.length === 0"
      class="text-center py-16 px-6 border-2 border-dashed border-gray-200 dark:border-gray-800 rounded-2xl bg-gray-50/50 dark:bg-gray-900/30"
    >
      <div class="w-14 h-14 mx-auto mb-4 rounded-2xl bg-primary-50 dark:bg-primary-950/50 text-primary-500 flex items-center justify-center">
        <UIcon name="i-heroicons-document-duplicate" class="w-8 h-8" aria-hidden="true" />
      </div>
      <h2 class="text-lg font-semibold text-gray-900 dark:text-white">
        {{ t('templates.empty') }}
      </h2>
      <p class="text-sm text-gray-500 dark:text-gray-400 max-w-sm mx-auto mt-1.5 mb-6">
        {{ t('templates.emptyHint') }}
      </p>
      <UButton
        icon="i-heroicons-plus"
        color="primary"
        variant="solid"
        size="md"
        @click="handleCreate"
      >
        {{ t('templates.create') }}
      </UButton>
    </div>

    <!-- Templates Grid -->
    <div v-else class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      <TemplateRow
        v-for="template in templates"
        :key="template.id"
        :template="template"
        :loading="actionLoading"
        @edit="handleEdit"
        @delete="handleDelete"
        @use="handleUse"
      />
    </div>

    <!-- Create / Edit Modal -->
    <TemplateModal
      v-model="isModalOpen"
      :template-to-edit="templateToEdit"
      @saved="loadTemplates"
    />

    <!-- Delete Confirmation Modal -->
    <UModal v-model:open="isDeleteModalOpen" :title="t('common.delete')">
      <template #body>
        <p class="text-sm text-gray-600 dark:text-gray-300">
          {{ templateToDelete ? t('templates.confirmDelete', { name: templateToDelete.name }) : '' }}
        </p>
      </template>
      <template #footer>
        <div class="flex justify-end gap-2.5 w-full">
          <UButton color="neutral" variant="ghost" size="sm" @click="isDeleteModalOpen = false">
            {{ t('common.cancel') }}
          </UButton>
          <UButton color="error" size="sm" data-testid="template-delete-confirm-btn" @click="confirmDelete">
            {{ t('common.delete') }}
          </UButton>
        </div>
      </template>
    </UModal>
  </div>
</template>
