<script setup lang="ts">
import { ref, reactive, computed, watch } from 'vue';
import type { AppResponse, CreateNotificationInput } from '@flare/shared';
import { CreateNotificationRequestSchema, IMAGE_MIME } from '@flare/shared';
import { useImageUpload } from '../features/upload-image';
import AppSelector from './AppSelector.vue';

const props = defineProps<{
  apps: AppResponse[];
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
});

const formError = ref('');
const fieldErrors = ref<Record<string, string>>({});
const imageMode = ref<'upload' | 'url'>('upload');
const previewBroken = ref(false);
const selectedFile = ref<File | null>(null);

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

watch(selectedFile, async (file) => {
  if (!file) return;
  previewBroken.value = false;
  const url = await uploadFile(file);
  if (url) {
    form.imageUrl = url;
    if (fieldErrors.value.imageUrl) delete fieldErrors.value.imageUrl;
  }
});

const isValid = computed(() => {
  return (
    form.title.trim().length > 0 &&
    form.body.trim().length > 0 &&
    form.appIds.length > 0
  );
});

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

  const payload: CreateNotificationInput = {
    title: form.title.trim(),
    body: form.body.trim(),
    imageUrl: form.imageUrl.trim() || undefined,
    data: dataRecord,
    appIds: form.appIds,
  };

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
    const appErr = fields.appIds;
    formError.value =
      appErr ||
      fields.title ||
      fields.body ||
      fields.imageUrl ||
      fields.data ||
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
            :loading="loading"
            :disabled="!isValid"
          >
            Dispatch Notification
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
