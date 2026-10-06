<script setup lang="ts">
import type { TemplatePublic } from '@flare/shared';

const { t } = useI18n();

defineProps<{
  template: TemplatePublic;
  loading?: boolean;
}>();

const emit = defineEmits<{
  (e: 'edit', template: TemplatePublic): void;
  (e: 'delete', template: TemplatePublic): void;
  (e: 'use', template: TemplatePublic): void;
}>();
</script>

<template>
  <UCard class="rounded-xl border border-gray-200/80 dark:border-gray-800/80">
    <div class="flex items-start justify-between gap-4">
      <div class="min-w-0">
        <h3 class="text-sm font-semibold tracking-tight text-gray-900 dark:text-white truncate">
          {{ template.name }}
        </h3>
        <p class="text-xs font-medium text-gray-700 dark:text-gray-300 mt-1 truncate">
          {{ template.title }}
        </p>
        <p class="text-xs text-gray-500 dark:text-gray-400 mt-1 line-clamp-2 break-words">
          {{ template.body }}
        </p>
        <div class="flex items-center gap-2 mt-2">
          <span
            v-if="template.imageUrl"
            class="inline-flex items-center gap-1 text-[11px] text-gray-500 dark:text-gray-400"
          >
            <UIcon name="i-heroicons-photo" class="w-3.5 h-3.5" />
            {{ t('templates.imageAttached') }}
          </span>
          <span
            v-if="template.data && Object.keys(template.data).length > 0"
            class="inline-flex items-center gap-1 text-[11px] text-gray-500 dark:text-gray-400 font-mono"
          >
            <UIcon name="i-heroicons-code-bracket" class="w-3.5 h-3.5" />
            {{ t('templates.dataKeys', { count: Object.keys(template.data).length }) }}
          </span>
        </div>
      </div>

      <div class="flex shrink-0 items-center gap-1">
        <UButton
          color="neutral"
          variant="ghost"
          size="xs"
          icon="i-heroicons-paper-airplane"
          :title="t('templates.loadIntoComposer')"
          :disabled="loading"
          @click="emit('use', template)"
        />
        <UButton
          color="neutral"
          variant="ghost"
          size="xs"
          icon="i-heroicons-pencil-square"
          :title="t('templates.editTemplate')"
          :disabled="loading"
          @click="emit('edit', template)"
        />
        <UButton
          color="error"
          variant="ghost"
          size="xs"
          icon="i-heroicons-trash"
          :title="t('templates.deleteTemplate')"
          :disabled="loading"
          @click="emit('delete', template)"
        />
      </div>
    </div>
  </UCard>
</template>
