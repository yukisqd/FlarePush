<script setup lang="ts">
import { ref, reactive, computed, watch } from 'vue';
import type { AppResponse, CreateNotificationInput, ImagePublic, TemplatePublic } from '@flare/shared';
import {
  CreateNotificationRequestSchema,
  IMAGE_CLEANUP_DEFAULT_HOURS,
  IMAGE_CLEANUP_PRESET_HOURS,
  IMAGE_MIME,
  PRESET_CUSTOM,
  PRESET_DATA_KEYS,
  PRESET_TOPICS,
  TopicSchema,
  type ImageCleanupPresetHour,
} from '@flare/shared';
import { templateToComposerFields } from '../entities/template';
import { remainingExpiryHours } from '../entities/image';
import { useImageUpload, ImageLibraryPicker } from '../features/upload-image';
import { useImageActions } from '../features/manage-images';
import AppSelector from './AppSelector.vue';

/** How one selected app is addressed. Never both. */
type TargetMode = 'tokens' | 'topic';

const { t } = useI18n();

const props = defineProps<{
  apps: AppResponse[];
  templates?: TemplatePublic[];
  initialTemplateId?: string;
  loading?: boolean;
}>();

const emit = defineEmits<{
  (e: 'submit', payload: CreateNotificationInput): void;
}>();

const form = reactive({
  title: '',
  body: '',
  imageUrl: '',
  appIds: [] as string[],
  dataEntries: [{ key: '', value: '', keyPreset: PRESET_CUSTOM }],
  sendAt: '', // datetime-local value (interpreted as UTC); empty = send now
});

// P3-C delivery mode per selected app. appId -> 'tokens' | 'topic'.
const targetModes = reactive<Record<string, TargetMode>>({});
// Topic name per app, only meaningful while that app's mode is 'topic'.
const targetTopics = reactive<Record<string, string>>({});
const topicPresets = reactive<Record<string, string>>({});
const topicErrors = reactive<Record<string, string>>({});

const formError = ref('');
const fieldErrors = ref<Record<string, string>>({});
const imageMode = ref<'upload' | 'url' | 'library'>('upload');
const previewBroken = ref(false);
const selectedFile = ref<File | null>(null);
const selectedTemplateId = ref<string | undefined>(props.initialTemplateId);

watch(
  () => props.initialTemplateId,
  (newId) => {
    if (newId) selectedTemplateId.value = newId;
  },
  { immediate: true }
);

// A library image can carry a deadline outside the preset list, so the hour
// value is not narrowed to `ImageCleanupPresetHour`.
const imageExpiresHours = ref<ImageCleanupPresetHour | 'never' | number>(IMAGE_CLEANUP_DEFAULT_HOURS);
const pickedImage = ref<ImagePublic | null>(null);
const libraryOpen = ref(false);

const { isUploading, uploadError, expiryWarning, uploadFile, clearUploadError, clearExpiryWarning } = useImageUpload();
const { setExpiry } = useImageActions();
const acceptMime = IMAGE_MIME.join(',');

/** Hours left on a picked library image, or null if it never expires. */
const pickedRemainingHours = computed(() => remainingExpiryHours(pickedImage.value?.expiresAt ?? null));

// A library image can carry a deadline set outside this control, so its exact
// remaining hours go in the list or USelect would render a value it has no
// item for.
const cleanupOptions = computed(() => [
  { value: 'never', label: t('send.imageExpiryNever') },
  ...[...new Set([...IMAGE_CLEANUP_PRESET_HOURS, pickedRemainingHours.value ?? 0])]
    .filter((h) => h > 0)
    .sort((a, b) => a - b)
    .map((h) => ({ value: h, label: t('send.imageExpiryOption', { hours: h }) })),
]);

/** The value seeded from the picked image, so selecting does not PATCH it back. */
const seededExpiry = ref<ImageCleanupPresetHour | 'never' | number>('never');

// Helper to add data entry
const addDataEntry = () => {
  form.dataEntries.push({ key: '', value: '', keyPreset: PRESET_CUSTOM });
};

const onDataKeyPresetChange = (index: number, value: string) => {
  const entry = form.dataEntries[index];
  if (!entry) return;
  entry.keyPreset = value;
  if (value !== PRESET_CUSTOM) {
    entry.key = value;
  }
};

const removeDataEntry = (index: number) => {
  form.dataEntries.splice(index, 1);
};

const clearImage = () => {
  form.imageUrl = '';
  selectedFile.value = null;
  pickedImage.value = null;
  libraryOpen.value = false;
  previewBroken.value = false;
  clearUploadError();
  clearExpiryWarning();
};

const onUrlInput = () => {
  previewBroken.value = false;
  pickedImage.value = null;
  if (fieldErrors.value.imageUrl) delete fieldErrors.value.imageUrl;
};

watch(selectedTemplateId, (id) => {
  if (!id) return;
  const template = (props.templates || []).find((t) => t.id === id);
  if (!template) return;
  const fields = templateToComposerFields(template);
  form.title = fields.title;
  form.body = fields.body;
  form.imageUrl = fields.imageUrl;
  form.dataEntries =
    fields.dataEntries.length > 0
      ? fields.dataEntries.map((e) => ({ ...e, keyPreset: PRESET_CUSTOM }))
      : [{ key: '', value: '', keyPreset: PRESET_CUSTOM }];
  if (fields.imageUrl) {
    imageMode.value = 'url';
  }
  pickedImage.value = null;
  previewBroken.value = false;
  fieldErrors.value = {};
  formError.value = '';
});

const parseUtcLocalInput = (value: string): Date | null => {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const withSeconds = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(trimmed)
    ? trimmed
    : /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(trimmed)
      ? `${trimmed}:00`
      : trimmed;
  const parsed = new Date(`${withSeconds}Z`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const pickedExpiry = (): number | undefined =>
  imageExpiresHours.value === 'never' ? undefined : imageExpiresHours.value;

watch(selectedFile, async (file) => {
  if (!file) return;
  previewBroken.value = false;
  pickedImage.value = null;
  const url = await uploadFile(file, { expiresInHours: pickedExpiry() });
  if (url) {
    form.imageUrl = url;
    if (fieldErrors.value.imageUrl) delete fieldErrors.value.imageUrl;
  }
});

const onLibrarySelect = async (image: ImagePublic) => {
  form.imageUrl = image.url;
  pickedImage.value = image;
  // Selecting reuses the row as-is: its existing deadline wins over this
  // control's default. Only an explicit change below re-arms it.
  seededExpiry.value = image.expiresAt
    ? (pickedRemainingHours.value ?? 'never')
    : 'never';
  imageExpiresHours.value = seededExpiry.value;
  previewBroken.value = false;
  libraryOpen.value = false;
  if (fieldErrors.value.imageUrl) delete fieldErrors.value.imageUrl;
  clearExpiryWarning();
};

watch(imageExpiresHours, async (hours) => {
  const image = pickedImage.value;
  if (!image || hours === seededExpiry.value) return;
  const next = hours === 'never' ? null : hours;
  if (next === null && !image.expiresAt) return;
  const updated = await setExpiry(image.id, next);
  if (!updated) return;
  pickedImage.value = updated;
  seededExpiry.value = hours;
  form.imageUrl = updated.url;
});

const isTopicValid = (value: string): boolean => TopicSchema.safeParse(value).success;

const isValid = computed(() => {
  return (
    form.title.trim().length > 0 &&
    form.body.trim().length > 0 &&
    form.appIds.length > 0 &&
    form.appIds.every((appId) => {
      if (targetModes[appId] !== 'topic') return true;
      return isTopicValid(targetTopics[appId] || '');
    })
  );
});

const appName = (appId: string): string =>
  props.apps.find((a) => a.id === appId)?.name || appId;

const setTargetMode = (appId: string, mode: TargetMode) => {
  targetModes[appId] = mode;
  delete topicErrors[appId];
  if (mode === 'tokens') {
    delete targetTopics[appId];
    delete topicPresets[appId];
  }
};

const modeItems = [
  { label: t('send.modeAllDevices'), value: 'tokens' },
  { label: t('send.modeTopic'), value: 'topic' },
];

const topicPresetItems = computed(() => [
  ...PRESET_TOPICS.map((topic) => ({ label: topic, value: topic })),
  { label: t('common.other'), value: PRESET_CUSTOM },
]);

const dataKeyPresetItems = computed(() => [
  ...PRESET_DATA_KEYS.map((key) => ({ label: key, value: key })),
  { label: t('common.other'), value: PRESET_CUSTOM },
]);

const topicPresetFor = (appId: string) => topicPresets[appId] ?? PRESET_CUSTOM;

const onTopicPresetChange = (appId: string, value: string) => {
  topicPresets[appId] = value;
  if (value !== PRESET_CUSTOM) {
    targetTopics[appId] = value;
  }
  delete topicErrors[appId];
};

const applyTopicToAll = (value: string, preset: string) => {
  for (const appId of form.appIds) {
    if (targetModes[appId] === 'topic') {
      targetTopics[appId] = value;
      topicPresets[appId] = preset;
      delete topicErrors[appId];
    }
  }
};

const firstTopicValue = computed(() => {
  const source = form.appIds.find((id) => targetModes[id] === 'topic');
  return source ? targetTopics[source] || '' : '';
});

const firstTopicPreset = computed(() => {
  const source = form.appIds.find((id) => targetModes[id] === 'topic');
  return source ? topicPresetFor(source) : PRESET_CUSTOM;
});

const applyTopicToAllSelected = () =>
  applyTopicToAll(firstTopicValue.value, firstTopicPreset.value);

const onTopicInput = (appId: string) => {
  topicPresets[appId] = PRESET_CUSTOM;
  delete topicErrors[appId];
};

const validateTopics = (): boolean => {
  let ok = true;
  for (const appId of form.appIds) {
    if (targetModes[appId] !== 'topic') continue;
    const result = TopicSchema.safeParse(targetTopics[appId] || '');
    if (!result.success) {
      topicErrors[appId] =
        result.error.issues[0]?.message ||
        t('send.topicError');
      ok = false;
    }
  }
  return ok;
};

const handleSubmit = () => {
  formError.value = '';
  fieldErrors.value = {};

  if (form.appIds.length === 0) {
    formError.value = t('send.needApp');
    return;
  }

  const dataRecord: Record<string, string> = {};
  for (const entry of form.dataEntries) {
    const k = entry.key.trim();
    if (k) {
      dataRecord[k] = entry.value;
    }
  }

  if (!validateTopics()) {
    formError.value =
      t('send.fixTopic');
    return;
  }

  const targets = form.appIds.map((appId) =>
    targetModes[appId] === 'topic'
      ? { appId, topic: TopicSchema.parse(targetTopics[appId]).trim() }
      : { appId }
  );

  const payload: CreateNotificationInput = {
    title: form.title.trim(),
    body: form.body.trim(),
    imageUrl: form.imageUrl.trim() || undefined,
    data: dataRecord,
    targets,
  };

  if (form.sendAt.trim()) {
    const sendAtDate = parseUtcLocalInput(form.sendAt);
    if (!sendAtDate) {
      fieldErrors.value = { sendAt: t('send.invalidDateField') };
      formError.value = t('send.invalidDate');
      return;
    }
    if (sendAtDate.getTime() <= Date.now() - 60_000) {
      fieldErrors.value = { sendAt: t('send.futureOnly') };
      formError.value = t('send.futureOnly');
      return;
    }
    payload.sendAt = sendAtDate.toISOString();
  }

  const parsed = CreateNotificationRequestSchema.safeParse(payload);
  if (!parsed.success) {
    const flat = parsed.error.flatten();
    const fields: Record<string, string> = {};
    for (const [key, messages] of Object.entries(flat.fieldErrors)) {
      if (messages && messages.length > 0 && messages[0]) {
        fields[key] = messages[0];
      }
    }
    fieldErrors.value = fields;
    formError.value =
      fields.targets ||
      fields.title ||
      fields.body ||
      fields.imageUrl ||
      fields.data ||
      fields.sendAt ||
      t('send.fixErrors');
    return;
  }

  emit('submit', parsed.data);
};
</script>

<template>
  <div class="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
    <!-- Left column: Composition Form -->
    <div class="md:col-span-7 space-y-6">
      <form @submit.prevent="handleSubmit" class="space-y-6">
        <div
          v-if="formError"
          role="alert"
          aria-live="polite"
          class="p-4 rounded-xl bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-400 border border-red-200 dark:border-red-900 text-sm font-medium"
        >
          {{ formError }}
        </div>

        <!-- Target App Selector -->
        <UCard class="shadow-xs rounded-xl border border-gray-200/80 dark:border-gray-800/80">
          <AppSelector
            v-model="form.appIds"
            :apps="apps"
            :disabled="loading"
          />

          <div
            v-if="form.appIds.length > 0"
            class="mt-5 pt-5 border-t border-gray-200/80 dark:border-gray-800/80 space-y-4"
          >
            <div class="flex items-start justify-between gap-4">
              <div>
                <label class="block text-sm font-semibold tracking-tight text-gray-900 dark:text-white">
                  {{ t('send.deliveryMode') }}
                </label>
                <p class="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                  {{ t('send.deliveryModeHint') }}
                </p>
              </div>
              <UButton
                v-if="form.appIds.some((id) => targetModes[id] === 'topic')"
                size="xs"
                color="neutral"
                variant="ghost"
                icon="i-heroicons-swatch"
                :disabled="loading"
                @click="applyTopicToAllSelected"
              >
                {{ t('send.applyTopicToAll') }}
              </UButton>
            </div>

            <div
              v-for="appId in form.appIds"
              :key="appId"
              class="rounded-xl border border-gray-200/80 dark:border-gray-800/80 bg-gray-50/60 dark:bg-gray-900/40 p-3.5 space-y-3"
            >
              <div class="flex items-center justify-between gap-3">
                <p class="text-xs font-semibold text-gray-900 dark:text-100 truncate">
                  {{ appName(appId) }}
                </p>
                <URadioGroup
                  :model-value="targetModes[appId] || 'tokens'"
                  :items="modeItems"
                  value-key="value"
                  label-key="label"
                  orientation="horizontal"
                  size="sm"
                  class="shrink-0"
                  :disabled="loading"
                  :name="`target-mode-${appId}`"
                  :data-testid="`composer-target-mode-${appId}`"
                  @update:model-value="setTargetMode(appId, $event as TargetMode)"
                />
              </div>

              <UFormField
                v-if="targetModes[appId] === 'topic'"
                :name="`topic-${appId}`"
                :error="topicErrors[appId]"
                :help="t('send.topicLabel')"
              >
                <div class="space-y-2">
                  <USelectMenu
                    :model-value="topicPresetFor(appId)"
                    :items="topicPresetItems"
                    value-key="value"
                    label-key="label"
                    :search-input="false"
                    :placeholder="t('send.topicSelectPlaceholder')"
                    :disabled="loading"
                    class="font-mono"
                    :data-testid="`composer-topic-preset-${appId}`"
                    @update:model-value="onTopicPresetChange(appId, $event as string)"
                  />

                  <UInput
                    v-if="topicPresetFor(appId) === PRESET_CUSTOM"
                    :model-value="targetTopics[appId] || ''"
                    :placeholder="t('send.topicPlaceholder')"
                    size="sm"
                    class="font-mono"
                    :data-testid="`composer-topic-input-${appId}`"
                    :disabled="loading"
                    @update:model-value="targetTopics[appId] = $event; onTopicInput(appId)"
                  />
                </div>
              </UFormField>
            </div>
          </div>
        </UCard>

        <!-- Message Details Card -->
        <UCard
          class="shadow-xs rounded-xl border border-gray-200/80 dark:border-gray-800/80"
        >
          <template #header>
            <h2 class="text-base font-semibold tracking-tight text-gray-900 dark:text-white">
              {{ t('send.messageContent') }}
            </h2>
            <p class="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
              {{ t('send.messageContentHint') }}
            </p>
          </template>

          <div class="space-y-6 p-6 sm:p-7">
            <UFormField
              v-if="templates && templates.length > 0"
              :label="t('send.loadTemplate')"
              name="template"
              :help="t('send.loadTemplateHint')"
            >
              <USelectMenu
                v-model="selectedTemplateId"
                :items="templates"
                value-key="id"
                label-key="name"
                :placeholder="t('send.templatePlaceholder')"
                :search-input="false"
                :disabled="loading"
              />
            </UFormField>
            <UFormField :label="t('send.notificationTitle')" name="title" required :help="t('send.titleHint')" :error="fieldErrors.title">
              <UInput
                v-model="form.title"
                data-testid="composer-title"
                :placeholder="t('send.titlePlaceholder')"
                maxlength="255"
                size="md"
                :disabled="loading"
                required
              />
            </UFormField>

            <UFormField :label="t('send.messageBody')" name="body" required :help="t('send.bodyHint')" :error="fieldErrors.body">
              <UTextarea
                v-model="form.body"
                data-testid="composer-body"
                :rows="4"
                :placeholder="t('send.bodyPlaceholder')"
                maxlength="4096"
                size="md"
                :disabled="loading"
                required
              />
            </UFormField>

            <UFormField
              :label="t('send.image')"
              name="imageUrl"
              :help="t('send.imageHelp')"
              :error="fieldErrors.imageUrl || uploadError || expiryWarning"
            >
              <div class="space-y-3">
                <div class="flex items-center gap-1.5 flex-wrap">
                  <UButton
                    size="xs"
                    :color="imageMode === 'upload' ? 'primary' : 'neutral'"
                    :variant="imageMode === 'upload' ? 'solid' : 'ghost'"
                    :disabled="loading"
                    @click="imageMode = 'upload'"
                  >
                    {{ t('send.imageUpload') }}
                  </UButton>
                  <UButton
                    size="xs"
                    :color="imageMode === 'library' ? 'primary' : 'neutral'"
                    :variant="imageMode === 'library' ? 'solid' : 'ghost'"
                    :disabled="loading"
                    data-testid="composer-image-mode-library"
                    @click="imageMode = 'library'"
                  >
                    {{ t('send.imageLibrary') }}
                  </UButton>
                  <UButton
                    size="xs"
                    :color="imageMode === 'url' ? 'primary' : 'neutral'"
                    :variant="imageMode === 'url' ? 'solid' : 'ghost'"
                    :disabled="loading"
                    @click="imageMode = 'url'"
                  >
                    {{ t('send.imageUrl') }}
                  </UButton>
                </div>

                <UFileUpload
                  v-if="imageMode === 'upload'"
                  v-model="selectedFile"
                  :accept="acceptMime"
                  variant="button"
                  :label="isUploading ? t('send.uploading') : t('send.chooseImage')"
                  :disabled="loading || isUploading"
                />

                <div v-else-if="imageMode === 'library'">
                  <UButton
                    size="md"
                    color="neutral"
                    variant="outline"
                    icon="i-heroicons-photo"
                    :disabled="loading"
                    @click="libraryOpen = true"
                  >
                    {{ pickedImage ? pickedImage.key : t('send.chooseImage') }}
                  </UButton>
                  <ImageLibraryPicker v-model:open="libraryOpen" @select="onLibrarySelect" />
                </div>

                <UInput
                  v-else-if="imageMode === 'url'"
                  v-model="form.imageUrl"
                  :placeholder="t('send.imageUrlPlaceholder')"
                  type="url"
                  size="md"
                  :disabled="loading"
                  @input="onUrlInput"
                />

                <!-- Expiry selector rendered when imageMode !== 'url' -->
                <div v-if="imageMode !== 'url'" class="pt-2 space-y-1.5">
                  <label for="composer-image-expiry" class="block text-xs font-medium text-gray-700 dark:text-gray-300">
                    {{ t('send.imageExpiry') }}
                  </label>
                  <USelect
                    id="composer-image-expiry"
                    v-model="imageExpiresHours"
                    :items="cleanupOptions"
                    value-key="value"
                    label-key="label"
                    size="sm"
                    data-testid="composer-image-expiry"
                    :disabled="loading"
                  />
                  <p class="text-[11px] text-gray-500 dark:text-gray-400">
                    {{ t('send.imageExpiryHelp') }}
                  </p>
                </div>

                <div
                  v-if="form.imageUrl"
                  class="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-gray-50 dark:bg-gray-800/60 border border-gray-200 dark:border-gray-700"
                >
                  <span class="text-[11px] font-mono text-gray-600 dark:text-gray-300 truncate">
                    {{ form.imageUrl }}
                  </span>
                  <UButton
                    size="xs"
                    color="error"
                    variant="ghost"
                    icon="i-heroicons-x-mark"
                    :disabled="loading"
                    :aria-label="t('send.removeImage')"
                    @click="clearImage"
                  >
                    {{ t('send.removeImage') }}
                  </UButton>
                </div>
              </div>
            </UFormField>

            <UFormField
              :label="t('send.sendAt')"
              name="sendAt"
              :help="t('send.sendAtHint')"
              :error="fieldErrors.sendAt"
            >
              <UInput
                v-model="form.sendAt"
                type="datetime-local"
                size="md"
                data-testid="composer-send-at"
                :disabled="loading"
              />
            </UFormField>
          </div>
        </UCard>

        <!-- Custom Data Key-Value Pairs Card with Indented Sub-panel -->
        <UCard
          class="shadow-xs rounded-xl border border-gray-200/80 dark:border-gray-800/80"
        >
          <template #header>
            <div class="flex items-center justify-between">
              <div>
                <h2 class="text-base font-semibold tracking-tight text-gray-900 dark:text-white">
                  {{ t('send.customData') }}
                </h2>
                <p class="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                  {{ t('send.customDataHint') }}
                </p>
              </div>
              <UButton
                size="xs"
                color="primary"
                variant="soft"
                icon="i-heroicons-plus"
                @click="addDataEntry"
              >
                {{ t('common.addKey') }}
              </UButton>
            </div>
          </template>

          <div class="p-5 rounded-xl border-l-4 border-primary-500 bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-800 ml-1 space-y-3.5">
            <div
              v-if="form.dataEntries.length === 0"
              class="text-xs text-gray-500 dark:text-gray-400 text-center py-2"
            >
              {{ t('send.noDataEntries') }}
            </div>

            <div
              v-for="(entry, index) in form.dataEntries"
              :key="index"
              class="flex flex-wrap items-center gap-3"
            >
              <USelectMenu
                v-model="entry.keyPreset"
                :items="dataKeyPresetItems"
                value-key="value"
                label-key="label"
                :search-input="false"
                :placeholder="t('send.dataKeySelectPlaceholder')"
                size="sm"
                class="w-44 shrink-0 font-mono text-xs"
                :data-testid="`composer-data-key-preset-${index}`"
                @update:model-value="onDataKeyPresetChange(index, $event as string)"
              />
              <UInput
                v-if="entry.keyPreset === PRESET_CUSTOM"
                v-model="entry.key"
                :placeholder="t('send.dataKeyPlaceholder')"
                size="sm"
                class="w-44 shrink-0 font-mono text-xs"
                :data-testid="`composer-data-key-${index}`"
                @update:model-value="entry.keyPreset = PRESET_CUSTOM"
              />
              <UInput
                v-model="entry.value"
                :placeholder="t('send.dataValuePlaceholder')"
                size="sm"
                class="min-w-40 flex-1 font-mono text-xs"
                :data-testid="`composer-data-value-${index}`"
              />
              <UButton
                color="error"
                variant="ghost"
                icon="i-heroicons-trash"
                size="sm"
                :aria-label="t('send.removeDataEntryAria')"
                :data-testid="`composer-data-remove-${index}`"
                @click="removeDataEntry(index)"
              />
            </div>
          </div>
        </UCard>

        <div class="flex justify-end pt-3">
          <UButton
            type="submit"
            color="primary"
            size="xl"
            icon="i-heroicons-paper-airplane"
            class="px-8 shadow-sm font-semibold"
            data-testid="composer-submit"
            :data-mode="form.sendAt ? 'schedule' : 'immediate'"
            :loading="loading"
            :disabled="!isValid"
          >
            {{ form.sendAt ? t('send.scheduleNotification') : t('send.dispatchNotification') }}
          </UButton>
        </div>
      </form>
    </div>

    <!-- Right column: Live Notification Preview -->
    <div class="md:col-span-5">
      <div class="sticky top-24 space-y-5">
        <div class="flex items-center justify-between pb-1">
          <h2 class="text-sm font-semibold tracking-tight text-gray-800 dark:text-gray-200">
            {{ t('send.devicePreview') }}
          </h2>
          <span class="text-xs text-gray-500 dark:text-gray-400">{{ t('send.livePreview') }}</span>
        </div>

        <div class="border border-[#D4D4DB] dark:border-[#2A2B2C] p-5 bg-white dark:bg-[#161718] hermes-shadow space-y-3.5">
          <div class="flex items-center justify-between text-xs text-[#71717B] dark:text-[#A3A3A3]">
            <div class="flex items-center gap-2">
              <div class="flex items-center justify-center shrink-0 w-6 h-6 bg-[#0000F2] text-white">
                <UIcon name="i-heroicons-bell" class="w-3.5 h-3.5" aria-hidden="true" />
              </div>
              <span class="font-bold uppercase tracking-wider text-xs text-[#10101C] dark:text-[#F2F2F2]">{{ t('common.appName') }}</span>
            </div>
            <span class="font-mono text-[11px] uppercase tracking-wider text-[#71717B] dark:text-[#A3A3A3]">NOW</span>
          </div>

          <div class="space-y-1.5 pt-1">
            <h3 class="text-sm font-bold tracking-tight text-[#10101C] dark:text-[#F2F2F2] leading-snug break-words">
              {{ form.title || t('send.notificationTitle') }}
            </h3>
            <p class="text-xs text-[#71717B] dark:text-[#A3A3A3] leading-relaxed break-words whitespace-pre-wrap">
              {{ form.body || t('send.previewPlaceholder') }}
            </p>
          </div>

          <div v-if="form.imageUrl && !previewBroken" class="mt-3 overflow-hidden border border-[#D4D4DB] dark:border-[#2A2B2C] max-h-48 bg-[#EDEDF5] dark:bg-[#1F2022]">
            <img
              :src="form.imageUrl"
              :alt="t('history.imageAlt')"
              width="400"
              height="200"
              class="w-full h-auto max-h-48 object-cover"
              data-testid="composer-preview-image"
              @error="previewBroken = true"
            />
          </div>
          <div
            v-else-if="form.imageUrl && previewBroken"
            class="mt-3 border border-dashed border-[#D4D4DB] dark:border-[#2A2B2C] bg-[#EDEDF5] dark:bg-[#1F2022] p-4 flex items-center gap-2.5 text-xs text-[#71717B] dark:text-[#A3A3A3]"
          >
            <UIcon name="i-heroicons-photo" class="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>{{ t('send.imageFailedLoad') }}</span>
          </div>
        </div>

        <div class="text-xs text-[#10101C] dark:text-[#F2F2F2] bg-[#EDEDF5] dark:bg-[#161718] p-4 border border-[#D4D4DB] dark:border-[#2A2B2C] space-y-1.5">
          <div class="flex items-center gap-1.5 font-bold uppercase tracking-wider text-[11px] text-[#0000F2] dark:text-[#4545FF]">
            <UIcon name="i-heroicons-information-circle" class="w-4 h-4" aria-hidden="true" />
            <span>{{ t('send.fanoutTitle') }}</span>
          </div>
          <p class="leading-relaxed text-xs text-[#71717B] dark:text-[#A3A3A3]">
            {{ t('send.fanoutDescription', { count: form.appIds.length }) }}
          </p>
        </div>
      </div>
    </div>
  </div>
</template>
