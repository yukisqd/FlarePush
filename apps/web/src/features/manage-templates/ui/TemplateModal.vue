<script setup lang="ts">
import { ref, reactive, watch, computed } from 'vue';
import type { TemplatePublic } from '@flare/shared';
import { UpsertTemplateBodySchema } from '@flare/shared';

const { t } = useI18n();

const props = defineProps<{
  modelValue: boolean;
  templateToEdit?: TemplatePublic | null;
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void;
  (e: 'saved'): void;
}>();

const isEdit = computed(() => !!props.templateToEdit);

const form = reactive({
  name: '',
  title: '',
  body: '',
  imageUrl: '',
  dataEntries: [{ key: '', value: '' }] as Array<{ key: string; value: string }>,
});

const isSubmitting = ref(false);
const errorMessage = ref('');
const fieldErrors = ref<Record<string, string>>({});

watch(
  () => props.modelValue,
  (isOpen) => {
    if (isOpen) {
      errorMessage.value = '';
      fieldErrors.value = {};
      if (props.templateToEdit) {
        form.name = props.templateToEdit.name;
        form.title = props.templateToEdit.title;
        form.body = props.templateToEdit.body;
        form.imageUrl = props.templateToEdit.imageUrl || '';
        const entries = Object.entries(props.templateToEdit.data || {});
        form.dataEntries =
          entries.length > 0
            ? entries.map(([key, value]) => ({ key, value }))
            : [{ key: '', value: '' }];
      } else {
        form.name = '';
        form.title = '';
        form.body = '';
        form.imageUrl = '';
        form.dataEntries = [{ key: '', value: '' }];
      }
    }
  }
);

const addDataEntry = () => {
  form.dataEntries.push({ key: '', value: '' });
};

const removeDataEntry = (index: number) => {
  form.dataEntries.splice(index, 1);
};

const handleClose = () => {
  emit('update:modelValue', false);
};

const handleSubmit = async () => {
  errorMessage.value = '';
  fieldErrors.value = {};
  isSubmitting.value = true;

  try {
    const dataRecord: Record<string, string> = {};
    for (const entry of form.dataEntries) {
      const k = entry.key.trim();
      if (k) {
        dataRecord[k] = entry.value;
      }
    }

    const payload = {
      name: form.name.trim(),
      title: form.title.trim(),
      body: form.body.trim(),
      imageUrl: form.imageUrl.trim() || undefined,
      data: dataRecord,
    };

    const parsed = UpsertTemplateBodySchema.safeParse(payload);
    if (!parsed.success) {
      const flat = parsed.error.flatten();
      const fields: Record<string, string> = {};
      for (const [key, messages] of Object.entries(flat.fieldErrors)) {
        if (messages && messages.length > 0 && messages[0]) {
          fields[key] = messages[0];
        }
      }
      fieldErrors.value = fields;
      errorMessage.value =
        fields.name || fields.title || fields.body || fields.imageUrl || fields.data ||
        t('templates.fixErrors');
      return;
    }

    const { createTemplate, updateTemplate } = await import('../../../entities/template');
    if (isEdit.value && props.templateToEdit) {
      await updateTemplate(props.templateToEdit.id, parsed.data);
    } else {
      await createTemplate(parsed.data);
    }

    emit('saved');
    handleClose();
  } catch (err: any) {
    const errorData = err?.data?.error;
    let msg = errorData?.message || err?.message || t('templates.saveFailed');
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
    :title="isEdit ? t('templates.editTitle') : t('templates.createTitle')"
    @update:open="(v: boolean) => (v ? emit('update:modelValue', true) : handleClose())"
  >
    <template #body>
      <form class="space-y-5" @submit.prevent="handleSubmit">
        <div
          v-if="errorMessage"
          role="alert"
          aria-live="polite"
          class="p-4 text-sm text-red-600 bg-red-50 dark:bg-red-950/50 dark:text-red-400 rounded-xl border border-red-200 dark:border-red-900 font-medium"
        >
          {{ errorMessage }}
        </div>

        <UFormField :label="t('templates.name')" name="name" required :error="fieldErrors.name">
          <UInput
            v-model="form.name"
            :placeholder="t('templates.namePlaceholder')"
            maxlength="255"
            size="md"
            :disabled="isSubmitting"
            required
          />
        </UFormField>

        <UFormField :label="t('templates.title_')" name="title" required :error="fieldErrors.title">
          <UInput
            v-model="form.title"
            :placeholder="t('templates.titlePlaceholder')"
            maxlength="255"
            size="md"
            :disabled="isSubmitting"
            required
          />
        </UFormField>

        <UFormField :label="t('templates.body')" name="body" required :error="fieldErrors.body">
          <UTextarea
            v-model="form.body"
            :rows="4"
            :placeholder="t('templates.bodyPlaceholder')"
            maxlength="4096"
            size="md"
            :disabled="isSubmitting"
            required
          />
        </UFormField>

        <UFormField
          :label="t('templates.imageUrl')"
          name="imageUrl"
          :help="t('templates.imageHelp')"
          :error="fieldErrors.imageUrl"
        >
          <UInput
            v-model="form.imageUrl"
            :placeholder="t('templates.imagePlaceholder')"
            type="url"
            size="md"
            :disabled="isSubmitting"
          />
        </UFormField>

        <div>
          <div class="flex items-center justify-between mb-2">
            <span class="text-sm font-medium text-gray-700 dark:text-gray-200">
              {{ t('templates.customData') }}
            </span>
            <UButton
              size="xs"
              color="primary"
              variant="soft"
              icon="i-heroicons-plus"
              @click="addDataEntry"
            >
              {{ t('templates.addKey') }}
            </UButton>
          </div>
          <div class="space-y-2.5">
            <div
              v-for="(entry, index) in form.dataEntries"
              :key="index"
              class="flex items-center gap-2"
            >
              <UInput
                v-model="entry.key"
                :placeholder="t('templates.keyPlaceholder')"
                size="sm"
                class="w-1/3 font-mono text-xs"
              />
              <UInput
                v-model="entry.value"
                :placeholder="t('templates.valuePlaceholder')"
                size="sm"
                class="flex-1 font-mono text-xs"
              />
              <UButton
                color="error"
                variant="ghost"
                icon="i-heroicons-trash"
                size="sm"
                :aria-label="t('send.removeDataEntryAria')"
                @click="removeDataEntry(index)"
              />
            </div>
          </div>
        </div>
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
          {{ isEdit ? t('templates.saveChanges') : t('templates.createTitle') }}
        </UButton>
      </div>
    </template>
  </UModal>
</template>
