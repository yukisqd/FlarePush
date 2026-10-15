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
  <UCard class="hermes-shadow border border-[#D4D4DB] dark:border-[#2A2B2C] bg-white dark:bg-[#161718] p-4">
    <div class="flex items-start justify-between gap-4">
      <div class="min-w-0">
        <h2 class="text-xs font-bold uppercase tracking-wider text-[#10101C] dark:text-[#F2F2F2] truncate">
          {{ template.name }}
        </h2>
        <p class="text-xs font-semibold text-[#0000F2] dark:text-[#4545FF] mt-1 truncate">
          {{ template.title }}
        </p>
        <p class="text-xs text-[#71717B] dark:text-[#A3A3A3] mt-1 line-clamp-2 break-words">
          {{ template.body }}
        </p>
        <div class="flex items-center gap-2 mt-2.5">
          <span
            v-if="template.imageUrl"
            class="inline-flex items-center gap-1 text-[10px] uppercase font-semibold tracking-wider text-[#0000F2] dark:text-[#4545FF] bg-[#EDEDF5] dark:bg-[#1F2022] px-1.5 py-0.5 border border-[#D4D4DB] dark:border-[#2A2B2C]"
          >
            <UIcon name="i-heroicons-photo" class="w-3.5 h-3.5" aria-hidden="true" />
            {{ t('templates.imageAttached') }}
          </span>
          <span
            v-if="template.data && Object.keys(template.data).length > 0"
            class="inline-flex items-center gap-1 text-[10px] uppercase font-mono font-semibold tracking-wider text-[#71717B] dark:text-[#A3A3A3] bg-[#EDEDF5] dark:bg-[#1F2022] px-1.5 py-0.5 border border-[#D4D4DB] dark:border-[#2A2B2C]"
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
