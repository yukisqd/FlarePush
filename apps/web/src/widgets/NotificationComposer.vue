<script setup lang="ts">
import { ref, reactive, computed, watch } from 'vue';
import type { AppResponse, CreateNotificationInput, TemplatePublic } from '@flare/shared';
import {
  CreateNotificationRequestSchema,
  IMAGE_MIME,
  TopicSchema,
} from '@flare/shared';
import { templateToComposerFields } from '../entities/template';
import { useImageUpload } from '../features/upload-image';
import AppSelector from './AppSelector.vue';

/** How one selected app is addressed. Never both. */
type TargetMode = 'tokens' | 'topic';

const props = defineProps<{
  apps: AppResponse[];
  templates?: TemplatePublic[];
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
  dataEntries: [{ key: '', value: '' }],
  sendAt: '', // datetime-local value (interpreted as UTC); empty = send now
});

// P3-C delivery mode per selected app. appId -> 'tokens' | 'topic'.
const targetModes = reactive<Record<string, TargetMode>>({});
// Topic name per app, only meaningful while that app's mode is 'topic'.
const targetTopics = reactive<Record<string, string>>({});
// Field-level topic errors, keyed by appId.
const topicErrors = reactive<Record<string, string>>({});

const formError = ref('');
const fieldErrors = ref<Record<string, string>>({});
const imageMode = ref<'upload' | 'url'>('upload');
const previewBroken = ref(false);
const selectedFile = ref<File | null>(null);
const selectedTemplateId = ref<string | undefined>(undefined);

const { isUploading, uploadError, uploadFile, clearUploadError } = useImageUpload();
const acceptMime = IMAGE_MIME.join(',');

// Helper to add data entry
const addDataEntry = () => {
  form.dataEntries.push({ key: '', value: '' });
};

// Helper to remove data entry
const removeDataEntry = (index: number) => {
  form.dataEntries.splice(index, 1);
};

const clearImage = () => {
  form.imageUrl = '';
  selectedFile.value = null;
  previewBroken.value = false;
  clearUploadError();
};

const onUrlInput = () => {
  previewBroken.value = false;
  if (fieldErrors.value.imageUrl) delete fieldErrors.value.imageUrl;
};

// Load a saved template into the composer. Fields remain editable after load;
// Send still dispatches via POST /api/v1/notifications as usual.
watch(selectedTemplateId, (id) => {
  if (!id) return;
  const template = (props.templates || []).find((t) => t.id === id);
  if (!template) return;
  const fields = templateToComposerFields(template);
  form.title = fields.title;
  form.body = fields.body;
  form.imageUrl = fields.imageUrl;
  form.dataEntries =
    fields.dataEntries.length > 0 ? fields.dataEntries : [{ key: '', value: '' }];
  if (fields.imageUrl) {
    imageMode.value = 'url';
  }
  previewBroken.value = false;
  fieldErrors.value = {};
  formError.value = '';
});

// A <input type="datetime-local"> yields a zoneless "YYYY-MM-DDTHH:mm" (sometimes
// with ":ss"). The composer labels the field UTC, so anchor it to Z explicitly
// rather than letting the engine read it as browser-local time.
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

watch(selectedFile, async (file) => {
  if (!file) return;
  previewBroken.value = false;
  const url = await uploadFile(file);
  if (url) {
    form.imageUrl = url;
    if (fieldErrors.value.imageUrl) delete fieldErrors.value.imageUrl;
  }
});

// Shared TopicSchema is the single source of truth for the charset; the
// composer only needs a boolean to gate the Send button.
const isTopicValid = (value: string): boolean => TopicSchema.safeParse(value).success;

const isValid = computed(() => {
  return (
    form.title.trim().length > 0 &&
    form.body.trim().length > 0 &&
    form.appIds.length > 0 &&
    // Send stays disabled until EVERY selected app has a usable delivery mode.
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
  }
};

const modeItems = [
  { label: 'All devices', value: 'tokens' },
  { label: 'Topic', value: 'topic' },
];

/** Copy one topic name onto every selected app that is in topic mode. */
const applyTopicToAll = (value: string) => {
  for (const appId of form.appIds) {
    if (targetModes[appId] === 'topic') {
      targetTopics[appId] = value;
      delete topicErrors[appId];
    }
  }
};

// Source topic for the "apply to all" helper: the first app already in topic
// mode. Exposed as a computed so the template never needs a non-null assertion.
const firstTopicValue = computed(() => {
  const source = form.appIds.find((id) => targetModes[id] === 'topic');
  return source ? targetTopics[source] || '' : '';
});

const applyTopicToAllSelected = () => applyTopicToAll(firstTopicValue.value);

const onTopicInput = (appId: string) => {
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
        'Enter a valid topic name (letters, numbers, - _ . ~ %)';
      ok = false;
    }
  }
  return ok;
};

const handleSubmit = () => {
  formError.value = '';
  fieldErrors.value = {};

  if (form.appIds.length === 0) {
    formError.value = 'Please select at least 1 active target application';
    return;
  }

  // Convert data entries to key-value record
  const dataRecord: Record<string, string> = {};
  for (const entry of form.dataEntries) {
    const k = entry.key.trim();
    if (k) {
      dataRecord[k] = entry.value;
    }
  }

  if (!validateTopics()) {
    formError.value =
      'Each app set to Topic needs a valid topic name (letters, numbers, - _ . ~ %).';
    return;
  }

  // P3-C: one delivery target per selected app. topic omitted => all tokens.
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

  // Optional scheduled send: interpret the datetime-local value as UTC.
  // Empty means send immediately (sendAt omitted, existing path).
  if (form.sendAt.trim()) {
    const sendAtDate = parseUtcLocalInput(form.sendAt);
    if (!sendAtDate) {
      fieldErrors.value = { sendAt: 'Invalid date and time' };
      formError.value = 'Please pick a valid future date and time, or clear the field to send now.';
      return;
    }
    if (sendAtDate.getTime() <= Date.now() - 60_000) {
      fieldErrors.value = { sendAt: 'Scheduled time must be in the future' };
      formError.value = 'Scheduled time must be in the future. Clear the field to send now.';
      return;
    }
    payload.sendAt = sendAtDate.toISOString();
  }

  // Validate against the shared zod schema (single source of truth).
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
      'Please fix the highlighted fields before sending.';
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

          <!-- P3-C: per-app delivery mode. A target is EITHER all stored tokens
               of that app OR one FCM topic on that app, never both. -->
          <div
            v-if="form.appIds.length > 0"
            class="mt-5 pt-5 border-t border-gray-200/80 dark:border-gray-800/80 space-y-4"
          >
            <div class="flex items-start justify-between gap-4">
              <div>
                <label class="block text-sm font-semibold tracking-tight text-gray-900 dark:text-white">
                  Delivery Mode
                </label>
                <p class="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                  Per app: multicast to all its device tokens, or send to one FCM topic.
                  Topic names are scoped to each Firebase project.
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
                Apply first topic to all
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
                help="Topic name without the /topics/ prefix. Letters, numbers, - _ . ~ %"
              >
                <UInput
                  :model-value="targetTopics[appId] || ''"
                  placeholder="e.g. news.v2"
                  size="sm"
                  class="font-mono"
                  :data-testid="`composer-topic-input-${appId}`"
                  :disabled="loading"
                  @update:model-value="targetTopics[appId] = $event; onTopicInput(appId)"
                />
              </UFormField>
            </div>
          </div>
        </UCard>

        <!-- Message Details Card -->
        <UCard
          class="shadow-xs rounded-xl border border-gray-200/80 dark:border-gray-800/80"
        >
          <template #header>
            <h3 class="text-base font-semibold tracking-tight text-gray-900 dark:text-white">
              Message Content
            </h3>
            <p class="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
              Specify the primary alert title, body text, and optional banner image.
            </p>
          </template>

          <div class="space-y-6 p-6 sm:p-7">
            <UFormField
              v-if="templates && templates.length > 0"
              label="Load template"
              name="template"
              help="Select a saved template to pre-fill title, body, image and data. Fields stay editable."
            >
              <USelectMenu
                v-model="selectedTemplateId"
                :items="templates"
                value-key="id"
                label-key="name"
                placeholder="Choose a template (optional)"
                :search-input="false"
                :disabled="loading"
              />
            </UFormField>
            <UFormField label="Notification Title" name="title" required help="Keep under 50 characters for best display on mobile screens." :error="fieldErrors.title">
              <UInput
                v-model="form.title"
                placeholder="e.g. Flash Sale Alert! ⚡"
                maxlength="255"
                size="md"
                :disabled="loading"
                required
              />
            </UFormField>

            <UFormField label="Message Body" name="body" required help="The main body text displayed when the push alert is received." :error="fieldErrors.body">
              <UTextarea
                v-model="form.body"
                :rows="4"
                placeholder="Write your push notification message..."
                maxlength="4096"
                size="md"
                :disabled="loading"
                required
              />
            </UFormField>

            <UFormField
              label="Notification Image (Optional)"
              name="imageUrl"
              help="Upload PNG/JPG/WEBP (max 1MB) or paste a public HTTPS image URL."
              :error="fieldErrors.imageUrl || uploadError"
            >
              <div class="space-y-3">
                <div class="flex items-center gap-1.5">
                  <UButton
                    size="xs"
                    :color="imageMode === 'upload' ? 'primary' : 'neutral'"
                    :variant="imageMode === 'upload' ? 'solid' : 'ghost'"
                    :disabled="loading"
                    @click="imageMode = 'upload'"
                  >
                    Upload file
                  </UButton>
                  <UButton
                    size="xs"
                    :color="imageMode === 'url' ? 'primary' : 'neutral'"
                    :variant="imageMode === 'url' ? 'solid' : 'ghost'"
                    :disabled="loading"
                    @click="imageMode = 'url'"
                  >
                    Paste URL
                  </UButton>
                </div>

                <UFileUpload
                  v-if="imageMode === 'upload'"
                  v-model="selectedFile"
                  :accept="acceptMime"
                  variant="button"
                  :label="isUploading ? 'Uploading…' : 'Choose image'"
                  :disabled="loading || isUploading"
                />

                <UInput
                  v-else
                  v-model="form.imageUrl"
                  placeholder="https://example.com/images/banner.jpg"
                  type="url"
                  size="md"
                  :disabled="loading"
                  @input="onUrlInput"
                />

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
                    @click="clearImage"
                  >
                    Remove
                  </UButton>
                </div>
              </div>
            </UFormField>

            <UFormField
              label="Send at (UTC)"
              name="sendAt"
              help="Leave empty to send immediately. Pick a future time to schedule delivery."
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
                <h4 class="text-base font-semibold tracking-tight text-gray-900 dark:text-white">
                  Custom Data Payload (Optional)
                </h4>
                <p class="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                  Arbitrary key-value strings delivered silently in the FCM data packet.
                </p>
              </div>
              <UButton
                size="xs"
                color="primary"
                variant="soft"
                icon="i-heroicons-plus"
                @click="addDataEntry"
              >
                Add Key
              </UButton>
            </div>
          </template>

          <!-- Hierarchical Indented Sub-panel -->
          <div class="p-5 rounded-xl border-l-4 border-primary-500 bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-800 ml-1 space-y-3.5">
            <div
              v-if="form.dataEntries.length === 0"
              class="text-xs text-gray-500 dark:text-gray-400 text-center py-2"
            >
              No custom payload keys added. Click "Add Key" to attach custom data parameters.
            </div>

            <div
              v-for="(entry, index) in form.dataEntries"
              :key="index"
              class="flex items-center gap-3"
            >
              <UInput
                v-model="entry.key"
                placeholder="key (e.g. screen_id)"
                size="sm"
                class="w-1/3 font-mono text-xs"
              />
              <UInput
                v-model="entry.value"
                placeholder="value (e.g. promo_99)"
                size="sm"
                class="flex-1 font-mono text-xs"
              />
              <UButton
                color="error"
                variant="ghost"
                icon="i-heroicons-trash"
                size="sm"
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
            {{ form.sendAt ? 'Schedule Notification' : 'Dispatch Notification' }}
          </UButton>
        </div>
      </form>
    </div>

    <!-- Right column: Live Notification Preview -->
    <div class="md:col-span-5">
      <div class="sticky top-24 space-y-5">
        <div class="flex items-center justify-between pb-1">
          <h4 class="text-sm font-semibold tracking-tight text-gray-800 dark:text-gray-200">
            Device Notification Preview
          </h4>
          <span class="text-xs text-gray-500 dark:text-gray-400">Live Simulation</span>
        </div>

        <!-- Simulated Phone Notification Card with generous inner padding -->
        <div class="border border-gray-200 dark:border-gray-800 rounded-2xl p-5 bg-white dark:bg-gray-900 shadow-sm space-y-3.5">
          <div class="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
            <div class="flex items-center gap-2">
              <div class="flex items-center justify-center shrink-0 p-1 rounded-md bg-primary-50 dark:bg-primary-950/60 text-primary-600 dark:text-primary-400">
                <UIcon name="i-heroicons-bell" class="w-4 h-4" />
              </div>
              <span class="font-semibold text-gray-900 dark:text-gray-100">FlarePush</span>
            </div>
            <span class="font-mono text-[11px] text-gray-400 dark:text-gray-500">Now</span>
          </div>

          <div class="space-y-1.5 pt-1">
            <h5 class="text-sm font-bold tracking-tight text-gray-900 dark:text-gray-100 leading-snug break-words">
              {{ form.title || 'Notification Title' }}
            </h5>
            <p class="text-xs text-gray-600 dark:text-gray-300 leading-relaxed break-words whitespace-pre-wrap">
              {{ form.body || 'Your notification message preview will appear here in real-time as you compose it.' }}
            </p>
          </div>

          <div v-if="form.imageUrl && !previewBroken" class="mt-3 rounded-xl overflow-hidden border border-gray-200 dark:border-gray-800 max-h-48 bg-gray-100 dark:bg-gray-800">
            <img
              :src="form.imageUrl"
              alt="Notification image preview"
              class="w-full h-auto object-cover"
              @error="previewBroken = true"
            />
          </div>
          <div
            v-else-if="form.imageUrl && previewBroken"
            class="mt-3 rounded-xl border border-dashed border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50 p-4 flex items-center gap-2.5 text-xs text-gray-500 dark:text-gray-400"
          >
            <UIcon name="i-heroicons-photo" class="w-5 h-5 shrink-0" />
            <span>Image failed to load. Check the URL or replace the file.</span>
          </div>
        </div>

        <!-- Fan-out callout panel with indented callout styling -->
        <div class="text-xs text-gray-700 dark:text-gray-300 bg-primary-50/50 dark:bg-primary-950/40 p-4 rounded-xl border border-primary-200/80 dark:border-primary-900/60 space-y-1.5">
          <div class="flex items-center gap-1.5 font-semibold text-gray-900 dark:text-gray-100">
            <UIcon name="i-heroicons-information-circle" class="w-4 h-4 text-primary-600 dark:text-primary-400" />
            <span>Fan-out Multicast Architecture:</span>
          </div>
          <p class="leading-relaxed">
            When submitted, a background job is enqueued in BullMQ for each of the
            <span class="font-bold text-primary-700 dark:text-primary-300 font-mono">{{ form.appIds.length }}</span> selected application(s).
            Workers automatically batch recipient device tokens into chunks of 500 and multicast via Firebase Cloud Messaging.
          </p>
        </div>
      </div>
    </div>
  </div>
</template>
