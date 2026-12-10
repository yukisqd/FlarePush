<script setup lang="ts">
import { computed, ref } from 'vue';
import type { AppResponse } from '@flare/shared';

const { t } = useI18n();

const props = defineProps<{
  modelValue: string[];
  apps: AppResponse[];
  disabled?: boolean;
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: string[]): void;
}>();

const activeApps = computed(() => props.apps.filter((a) => a.isActive));

// Client-side filter so long app lists stay usable. Selection is unaffected:
// hidden apps keep their checked state.
const query = ref('');
const visibleApps = computed(() => {
  const q = query.value.trim().toLowerCase();
  if (!q) return props.apps;
  return props.apps.filter(
    (a) => a.name.toLowerCase().includes(q) || a.firebaseProjectId.toLowerCase().includes(q)
  );
});

const isAllSelected = computed(
  () =>
    activeApps.value.length > 0 &&
    activeApps.value.every((a) => props.modelValue.includes(a.id))
);

const toggleApp = (appId: string) => {
  if (props.disabled) return;
  const current = [...props.modelValue];
  const index = current.indexOf(appId);
  if (index > -1) {
    current.splice(index, 1);
  } else {
    current.push(appId);
  }
  emit('update:modelValue', current);
};

const selectAll = () => {
  if (props.disabled) return;
  emit('update:modelValue', activeApps.value.map((a) => a.id));
};

const deselectAll = () => {
  if (props.disabled) return;
  emit('update:modelValue', []);
};
</script>

<template>
  <div class="space-y-4">
    <!-- Header Toolbar with divider -->
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <p class="block text-sm font-semibold text-highlighted">
          {{ t('send.targetApplications') }} <span class="text-error" aria-hidden="true">*</span>
          <span v-if="modelValue.length" class="ml-2 font-mono text-xs font-normal text-primary tabular-nums">{{ modelValue.length }}/{{ activeApps.length }}</span>
        </p>
        <p class="text-xs text-muted mt-0.5">
          {{ t('send.targetHint') }}
        </p>
      </div>

      <div class="flex items-center gap-1.5">
        <UButton
          size="xs"
          color="primary"
          variant="ghost"
          class="text-xs"
          :disabled="disabled || activeApps.length === 0 || isAllSelected"
          @click="selectAll"
        >
          {{ t('send.selectAll') }}
        </UButton>
        <span class="h-3 w-px bg-accented" aria-hidden="true" />
        <UButton
          size="xs"
          color="neutral"
          variant="ghost"
          class="text-xs"
          :disabled="disabled || modelValue.length === 0"
          @click="deselectAll"
        >
          {{ t('send.deselectAll') }}
        </UButton>
      </div>
    </div>

    <!-- Empty State -->
    <div
      v-if="apps.length === 0"
      class="rounded-lg border border-dashed border-default p-6 text-center text-sm text-muted"
    >
      {{ t('send.noApps') }}
    </div>

    <UInput
      v-if="apps.length > 6"
      v-model="query"
      icon="i-heroicons-magnifying-glass"
      size="sm"
      :placeholder="`${t('common.search')}…`"
      :aria-label="t('common.search')"
      class="w-full"
    />

    <!-- App grid: capped height, scrolls past ~4 rows -->
    <div v-if="apps.length > 0" class="-mx-1 max-h-80 overflow-y-auto px-1 py-1">
    <div class="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
      <label
        v-for="app in visibleApps"
        :key="app.id"
        class="group relative flex items-center rounded-lg border px-3 py-2.5 transition-colors duration-150 select-none"
        :class="[ !app.isActive || disabled ? 'opacity-40 bg-muted border-default cursor-not-allowed' : modelValue.includes(app.id) ? 'border-primary/60 bg-primary/10 cursor-pointer' : 'border-default hover:border-accented bg-elevated cursor-pointer', ]"
      >
        <div class="flex items-center h-5 mr-3">
          <UCheckbox
            :model-value="modelValue.includes(app.id)"
            :disabled="!app.isActive || disabled"
            :data-testid="`app-selector-${app.id}`"
            :data-app-name="app.name"
            :aria-label="app.name"
            @update:model-value="app.isActive && toggleApp(app.id)"
          />
        </div>

        <div class="flex-1 min-w-0">
          <p
            class="text-sm font-medium truncate transition-colors"
            :class="[ modelValue.includes(app.id) ? 'text-primary' : 'text-highlighted' ]"
          >
            {{ app.name }}
          </p>
          <p
            class="text-xs font-mono truncate mt-0.5 text-muted"
          >
            {{ app.firebaseProjectId }}
          </p>
        </div>

        <UBadge
          v-if="!app.isActive"
          color="neutral"
          variant="subtle"
          size="sm"
          class="ml-2"
        >
          {{ t('send.inactiveApp') }}
        </UBadge>
      </label>
    </div>
    <p v-if="visibleApps.length === 0" class="py-6 text-center text-sm text-muted">{{ t('common.none') }}</p>
    </div>

    <p
      v-if="modelValue.length === 0 && activeApps.length > 0"
      role="status"
      aria-live="polite"
      class="flex items-center gap-1.5 text-xs text-warning"
    >
      <UIcon name="i-heroicons-exclamation-triangle" class="size-4" aria-hidden="true" />
      {{ t('send.needOneApp') }}
    </p>
  </div>
</template>
