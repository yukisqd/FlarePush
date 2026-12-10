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
  <UCard class="bg-elevated p-4">
    <div class="flex items-start justify-between gap-4">
      <div class="min-w-0">
        <h2 class="text-xs font-semibold text-highlighted truncate">
          {{ template.name }}
        </h2>
        <p class="text-xs font-semibold text-primary mt-1 truncate">
          {{ template.title }}
        </p>
        <p class="text-xs text-muted mt-1 line-clamp-2 break-words">
          {{ template.body }}
        </p>
        <div class="flex items-center gap-2 mt-2.5">
          <span
            v-if="template.imageUrl"
            class="inline-flex items-center gap-1 text-xs font-semibold text-primary bg-muted px-1.5 py-0.5 border border-default"
          >
            <UIcon name="i-heroicons-photo" class="w-3.5 h-3.5" aria-hidden="true" />
            {{ t('templates.imageAttached') }}
          </span>
          <span
            v-if="template.data && Object.keys(template.data).length > 0"
            class="inline-flex items-center gap-1 text-xs font-mono font-semibold text-muted bg-muted px-1.5 py-0.5 border border-default"
          >
            <UIcon name="i-heroicons-code-bracket" class="w-3.5 h-3.5" aria-hidden="true" />
            {{ t('templates.dataKeys', { count: Object.keys(template.data).length }) }}
          </span>
        </div>
      </div>

      <div class="flex shrink-0 items-center gap-1">
        <UButton
          color="primary"
          variant="ghost"
          size="xs"
          icon="i-heroicons-paper-airplane"
          :title="t('templates.loadIntoComposer')"
          :aria-label="t('templates.loadIntoComposer')"
          :disabled="loading"
          @click="emit('use', template)"
        />
        <UButton
          color="neutral"
          variant="ghost"
          size="xs"
          icon="i-heroicons-pencil-square"
          :title="t('templates.editTemplate')"
          :aria-label="t('templates.editTemplate')"
          :disabled="loading"
          @click="emit('edit', template)"
        />
        <UButton
          color="error"
          variant="ghost"
          size="xs"
          icon="i-heroicons-trash"
          :title="t('templates.deleteTemplate')"
          :aria-label="t('templates.deleteAria', { name: template.name })"
          :disabled="loading"
          @click="emit('delete', template)"
        />
      </div>
    </div>
  </UCard>
</template>
