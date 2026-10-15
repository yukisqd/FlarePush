<script setup lang="ts">
import { ref, reactive, watch, computed } from 'vue';
import type { AppResponse } from '@flare/shared';
import { ServiceAccountJsonSchema } from '@flare/shared';

const { t } = useI18n();

const props = defineProps<{
  modelValue: boolean;
  appToEdit?: AppResponse | null;
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void;
  (e: 'saved'): void;
}>();

const isEdit = computed(() => !!props.appToEdit);

const form = reactive({
  name: '',
  serviceAccountJson: '',
});

const isSubmitting = ref(false);
const errorMessage = ref('');
const detectedProjectId = ref('');

// Watch for modal open / edit target change
watch(
  () => props.modelValue,
  (isOpen) => {
    if (isOpen) {
      errorMessage.value = '';
      if (props.appToEdit) {
        form.name = props.appToEdit.name;
        form.serviceAccountJson = '';
        detectedProjectId.value = props.appToEdit.firebaseProjectId;
      } else {
        form.name = '';
        form.serviceAccountJson = '';
        detectedProjectId.value = '';
      }
    } else {
      // Clear sensitive memory immediately on modal close
      form.serviceAccountJson = '';
      form.name = '';
      detectedProjectId.value = '';
      errorMessage.value = '';
    }
  }
);

// Auto-detect project_id when JSON changes
watch(
  () => form.serviceAccountJson,
  (val) => {
    if (!val || isEdit.value) return;
    try {
      const parsed = JSON.parse(val);
      const res = ServiceAccountJsonSchema.safeParse(parsed);
      if (res.success) {
        detectedProjectId.value = res.data.project_id;
        if (!form.name) {
          form.name = res.data.project_id;
        }
        errorMessage.value = '';
      }
    } catch {
      // Not valid JSON yet, do nothing
    }
  }
);

const handleFileUpload = (event: Event) => {
  const target = event.target as HTMLInputElement;
  const file = target.files?.[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (e) => {
    const text = e.target?.result as string;
    form.serviceAccountJson = text;
  };
  reader.readAsText(file);
};

const handleClose = () => {
  // Never keep raw JSON credentials
  form.serviceAccountJson = '';
  emit('update:modelValue', false);
};

const handleSubmit = async () => {
  errorMessage.value = '';
  isSubmitting.value = true;

  try {
    if (isEdit.value && props.appToEdit) {
      const { updateApp } = await import('../../../entities/app');
      await updateApp(props.appToEdit.id, { name: form.name });
    } else {
      const { createApp } = await import('../../../entities/app');
      await createApp({
        name: form.name,
        serviceAccountJson: form.serviceAccountJson,
      });
    }

    // Reset sensitive data immediately
    form.serviceAccountJson = '';
    emit('saved');
    handleClose();
  } catch (err: any) {
    const errorData = err?.data?.error;
    let msg = errorData?.message || err?.message || t('apps.saveFailed');
    if (errorData?.issues?.fieldErrors) {
      const details = Object.entries(errorData.issues.fieldErrors)
        .map(([field, errs]: [string, any]) => `${field}: ${errs.join(', ')}`)
        .join('; ');
      if (details) {
        msg = `${msg}: ${details}`;
      }
    }
    errorMessage.value = msg;
  } finally {
    isSubmitting.value = false;
  }
};
</script>

<template>
  <UModal
    :open="modelValue"
    :title="isEdit ? t('apps.editTitle') : t('apps.registerTitle')"
    @update:open="(v: boolean) => (v ? emit('update:modelValue', true) : handleClose())"
  >
    <template #body>
      <form @submit.prevent="handleSubmit" class="space-y-5">
        <div
          v-if="errorMessage"
          role="alert"
          aria-live="polite"
          class="p-4 text-sm text-red-600 bg-red-50 dark:bg-red-950/50 dark:text-red-400 rounded-xl border border-red-200 dark:border-red-900 font-medium"
        >
          {{ errorMessage }}
        </div>

        <UFormField :label="t('apps.name')" name="name" required>
          <UInput
            v-model="form.name"
            :placeholder="t('apps.namePlaceholder')"
            size="md"
            :disabled="isSubmitting"
            required
          />
        </UFormField>

        <template v-if="!isEdit">
          <UFormField
            :label="t('apps.serviceAccountLabel')"
            name="serviceAccountJson"
            :help="t('apps.serviceAccountHelp')"
            required
          >
            <div class="mb-2.5">
              <input
                type="file"
                accept=".json,application/json"
                :aria-label="t('apps.serviceAccountLabel')"
                class="block w-full text-xs text-gray-500 file:mr-4 file:py-2 file:px-3.5 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-primary-50 file:text-primary-700 hover:file:bg-primary-100 dark:file:bg-primary-950 dark:file:text-primary-300 cursor-pointer transition-colors"
                @change="handleFileUpload"
              />
            </div>

            <UTextarea
              v-model="form.serviceAccountJson"
              :rows="6"
              placeholder='{ "type": "service_account", "project_id": "…", "private_key": "…", "client_email": "…" }'
              class="font-mono text-xs"
              :disabled="isSubmitting"
              required
            />
          </UFormField>

          <div
            v-if="detectedProjectId"
            class="text-xs text-gray-600 dark:text-gray-300 bg-gray-50/80 dark:bg-gray-800/50 p-3.5 rounded-xl border border-gray-200 dark:border-gray-700 flex items-center gap-2"
          >
            <span>{{ t('apps.detectedProject') }}</span>
            <span class="font-mono font-bold text-primary-600 dark:text-primary-400">
              {{ detectedProjectId }}
            </span>
          </div>
        </template>

        <template v-else>
          <div class="text-xs text-gray-500 dark:text-gray-400 space-y-1.5 p-3.5 rounded-xl bg-gray-50/60 dark:bg-gray-800/40 border border-gray-100 dark:border-gray-800">
            <p>
              {{ t('apps.projectIdPrefix') }}
              <span class="font-mono font-semibold text-gray-800 dark:text-gray-200">
                {{ appToEdit?.firebaseProjectId }}
              </span>
            </p>
            <p class="text-gray-400">
              {{ t('apps.credentialsNote') }}
            </p>
          </div>
        </template>
      </form>
    </template>

    <template #footer>
      <div class="flex justify-end gap-2.5 w-full">
        <UButton
          color="neutral"
          variant="ghost"
          :disabled="isSubmitting"
          @click="handleClose"
        >
          {{ t('common.cancel') }}
        </UButton>
        <UButton
          color="primary"
          :loading="isSubmitting"
          @click="handleSubmit"
        >
          {{ isEdit ? t('common.saveChanges') : t('apps.registerProject') }}
        </UButton>
      </div>
    </template>
  </UModal>
</template>
