<script setup lang="ts">
import { ref, reactive, computed } from 'vue';
import type { AppResponse, CreateNotificationInput } from '@flare/shared';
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

// Helper to add data entry
const addDataEntry = () => {
  form.dataEntries.push({ key: '', value: '' });
};

// Helper to remove data entry
const removeDataEntry = (index: number) => {
  form.dataEntries.splice(index, 1);
};

const isValid = computed(() => {
  return (
    form.title.trim().length > 0 &&
    form.body.trim().length > 0 &&
    form.appIds.length > 0
  );
});

const handleSubmit = () => {
  formError.value = '';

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

  emit('submit', payload);
};
</script>

<template>
  <div class="grid grid-cols-1 lg:grid-cols-12 gap-8">
    <!-- Left column: Composition Form -->
    <div class="lg:col-span-7 space-y-6">
      <form @submit.prevent="handleSubmit" class="space-y-6">
        <div
          v-if="formError"
          class="p-4 rounded-md bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-400 border border-red-200 dark:border-red-900 text-sm"
        >
          {{ formError }}
        </div>

        <!-- Target App Selector -->
        <AppSelector
          v-model="form.appIds"
          :apps="apps"
          :disabled="loading"
        />

        <UCard>
          <div class="space-y-4">
            <UFormGroup label="Notification Title" name="title" required>
              <UInput
                v-model="form.title"
                placeholder="e.g. Flash Sale Alert! ⚡"
                maxlength="255"
                :disabled="loading"
                required
              />
            </UFormGroup>

            <UFormGroup label="Message Body" name="body" required>
              <UTextarea
                v-model="form.body"
                :rows="4"
                placeholder="Write your push notification message..."
                maxlength="4096"
                :disabled="loading"
                required
              />
            </UFormGroup>

            <UFormGroup
              label="Notification Image URL (Optional)"
              name="imageUrl"
              help="Public image URL (HTTPS) to display in the push notification."
            >
              <UInput
                v-model="form.imageUrl"
                placeholder="https://example.com/images/banner.jpg"
                type="url"
                :disabled="loading"
              />
            </UFormGroup>
          </div>
        </UCard>

        <!-- Custom Data Key-Value Pairs -->
        <UCard>
          <template #header>
            <div class="flex items-center justify-between">
              <h4 class="text-sm font-semibold text-gray-900 dark:text-white">
                Custom Data Payload (Optional)
              </h4>
              <UButton
                size="xs"
                color="gray"
                variant="ghost"
                icon="i-heroicons-plus"
                @click="addDataEntry"
              >
                Add Key
              </UButton>
            </div>
          </template>

          <div class="space-y-3">
            <div
              v-for="(entry, index) in form.dataEntries"
              :key="index"
              class="flex items-center gap-2"
            >
              <UInput
                v-model="entry.key"
                placeholder="key"
                size="xs"
                class="w-1/3"
                font="mono"
              />
              <UInput
                v-model="entry.value"
                placeholder="value"
                size="xs"
                class="flex-1"
                font="mono"
              />
              <UButton
                color="red"
                variant="ghost"
                icon="i-heroicons-trash"
                size="xs"
                @click="removeDataEntry(index)"
              />
            </div>
          </div>
        </UCard>

        <div class="flex justify-end pt-2">
          <UButton
            type="submit"
            color="primary"
            size="lg"
            icon="i-heroicons-paper-airplane"
            :loading="loading"
            :disabled="!isValid"
          >
            Dispatch Notification
          </UButton>
        </div>
      </form>
    </div>

    <!-- Right column: Live Notification Preview -->
    <div class="lg:col-span-5">
      <div class="sticky top-6 space-y-4">
        <h4 class="text-sm font-semibold text-gray-700 dark:text-gray-300">
          Device Notification Preview
        </h4>

        <!-- Mock Phone Notification Card -->
        <div class="border border-gray-300 dark:border-gray-700 rounded-2xl p-4 bg-gray-50/70 dark:bg-gray-800/50 shadow-sm space-y-3">
          <div class="flex items-center justify-between text-xs text-gray-500">
            <div class="flex items-center gap-1.5">
              <UIcon name="i-heroicons-bell" class="w-3.5 h-3.5 text-primary-500" />
              <span class="font-medium text-gray-700 dark:text-gray-300">FlarePush</span>
            </div>
            <span>Now</span>
          </div>

          <div class="space-y-1">
            <h5 class="text-sm font-semibold text-gray-900 dark:text-white leading-tight">
              {{ form.title || 'Notification Title' }}
            </h5>
            <p class="text-xs text-gray-600 dark:text-gray-300 leading-normal">
              {{ form.body || 'Your notification message preview will appear here as you type.' }}
            </p>
          </div>

          <div v-if="form.imageUrl" class="mt-2 rounded-lg overflow-hidden border border-gray-200 dark:border-gray-700 max-h-48 bg-gray-100">
            <img
              :src="form.imageUrl"
              alt="Notification image preview"
              class="w-full h-auto object-cover"
              @error="() => {}"
            />
          </div>
        </div>

        <div class="text-xs text-gray-500 dark:text-gray-400 bg-gray-100 dark:bg-gray-800/50 p-3 rounded-lg border border-gray-200 dark:border-gray-800">
          <p class="font-semibold text-gray-700 dark:text-gray-300 mb-1">Fan-out Delivery Mechanism:</p>
          <p>
            When submitted, a job is enqueued in BullMQ for each of the
            <span class="font-bold text-primary-600">{{ form.appIds.length }}</span> selected app(s).
            Workers automatically chunk recipient device tokens into batches of 500 and multicast via Firebase.
          </p>
        </div>
      </div>
    </div>
  </div>
</template>
