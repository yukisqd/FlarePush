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

const templates = ref<TemplatePublic[]>([]);
const isLoading = ref(true);
const isModalOpen = ref(false);
const templateToEdit = ref<TemplatePublic | null>(null);
const actionLoading = ref(false);
const errorMessage = ref('');

const loadTemplates = async () => {
  try {
    isLoading.value = true;
    errorMessage.value = '';
    const res = await fetchTemplates({ limit: 100 });
    templates.value = res.templates;
  } catch (err: any) {
    errorMessage.value =
      err?.data?.error?.message || err?.message || 'Failed to load templates';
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

const handleDelete = async (template: TemplatePublic) => {
  if (!confirm(`Delete template "${template.name}"? This cannot be undone.`)) {
    return;
  }
  try {
    actionLoading.value = true;
    await deleteTemplate(template.id);
    await loadTemplates();
  } catch (err: any) {
    alert(err?.data?.error?.message || err?.message || 'Failed to delete template');
  } finally {
    actionLoading.value = false;
  }
};

const handleUse = () => {
  navigateTo('/notifications/send');
};

onMounted(() => {
  loadTemplates();
});
</script>

<template>
  <div class="space-y-8">
    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-gray-100 dark:border-gray-800/80">
      <div>
        <h1 class="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">
          Notification Templates
        </h1>
        <p class="text-sm text-gray-500 dark:text-gray-400 mt-1">
          Save reusable title, body, image and data payloads. Load them in the composer to send.
        </p>
      </div>

      <UButton
        icon="i-heroicons-plus"
        color="primary"
        size="md"
        @click="handleCreate"
      >
        New Template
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
        <UIcon name="i-heroicons-document-duplicate" class="w-8 h-8" />
      </div>
      <h3 class="text-lg font-semibold text-gray-900 dark:text-white">
        No templates yet
      </h3>
      <p class="text-sm text-gray-500 dark:text-gray-400 max-w-sm mx-auto mt-1.5 mb-6">
        Save your first reusable notification to skip retyping titles, bodies and payloads.
      </p>
      <UButton
        icon="i-heroicons-plus"
        color="primary"
        variant="solid"
        size="md"
        @click="handleCreate"
      >
        Create Template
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
  </div>
</template>
