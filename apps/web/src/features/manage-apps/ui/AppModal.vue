<script setup lang="ts">
import { ref, reactive, watch, computed } from 'vue';
import type { AppResponse, CreateAppRequest, UpdateAppRequest } from '@flare/shared';
import { ServiceAccountJsonSchema } from '@flare/shared';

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
    errorMessage.value =
      err?.data?.error?.message || err?.message || 'Failed to save application';
  } finally {
    isSubmitting.value = false;
  }
};
</script>

<template>
  <UModal :model-value="modelValue" @update:model-value="handleClose">
    <UCard>
      <template #header>
        <div class="flex items-center justify-between">
          <h3 class="text-base font-semibold leading-6 text-gray-900 dark:text-white">
            {{ isEdit ? 'Edit Application' : 'Register Firebase Application' }}
          </h3>
          <UButton
            color="gray"
            variant="ghost"
            icon="i-heroicons-x-mark-20-solid"
            class="-my-1"
            @click="handleClose"
          />
        </div>
      </template>

      <form @submit.prevent="handleSubmit" class="space-y-4">
        <div
          v-if="errorMessage"
          class="p-3 text-sm text-red-600 bg-red-50 dark:bg-red-950/50 dark:text-red-400 rounded-md border border-red-200 dark:border-red-900"
        >
          {{ errorMessage }}
        </div>

        <UFormGroup label="Application Name" name="name" required>
          <UInput
            v-model="form.name"
            placeholder="e.g. My App Production"
            :disabled="isSubmitting"
            required
          />
        </UFormGroup>

        <template v-if="!isEdit">
          <UFormGroup
            label="Service Account Key JSON"
            name="serviceAccountJson"
            help="Upload the Google service account JSON key file or paste its contents."
            required
          >
            <div class="mb-2">
              <input
                type="file"
                accept=".json,application/json"
                class="block w-full text-xs text-gray-500 file:mr-4 file:py-1.5 file:px-3 file:rounded file:border-0 file:text-xs file:font-semibold file:bg-primary-50 file:text-primary-700 hover:file:bg-primary-100 dark:file:bg-primary-950 dark:file:text-primary-300 cursor-pointer"
                @change="handleFileUpload"
              />
            </div>

            <UTextarea
              v-model="form.serviceAccountJson"
              :rows="6"
              placeholder='{ "type": "service_account", "project_id": "...", "private_key": "...", "client_email": "..." }'
              font="mono"
              :disabled="isSubmitting"
              required
            />
          </UFormGroup>

          <div
            v-if="detectedProjectId"
            class="text-xs text-gray-600 dark:text-gray-300 bg-gray-50 dark:bg-gray-800/50 p-2.5 rounded border border-gray-200 dark:border-gray-700"
          >
            Detected Project ID:
            <span class="font-mono font-medium text-primary-600 dark:text-primary-400">
              {{ detectedProjectId }}
            </span>
          </div>
        </template>

        <template v-else>
          <div class="text-xs text-gray-500 dark:text-gray-400 space-y-1">
            <p>
              Project ID:
              <span class="font-mono font-medium text-gray-700 dark:text-gray-300">
                {{ appToEdit?.firebaseProjectId }}
              </span>
            </p>
            <p class="text-gray-400">
              (Credentials are securely encrypted at rest and cannot be viewed in browser.)
            </p>
          </div>
        </template>

        <div class="flex justify-end gap-2 pt-4">
          <UButton
            color="gray"
            variant="ghost"
            :disabled="isSubmitting"
            @click="handleClose"
          >
            Cancel
          </UButton>
          <UButton
            type="submit"
            color="primary"
            :loading="isSubmitting"
          >
            {{ isEdit ? 'Save Changes' : 'Register Project' }}
          </UButton>
        </div>
      </form>
    </UCard>
  </UModal>
</template>
