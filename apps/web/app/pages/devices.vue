<script setup lang="ts">
import { ref, reactive, watch, computed, onMounted } from 'vue';
import type { AppResponse, DeviceResponse, DevicePlatform } from '@flare/shared';
import { fetchApps } from '../../src/entities/app';
import { fetchDevices, registerDevice, deleteDevice } from '../../src/entities/device';
import { DeviceTable } from '../../src/widgets';

definePageMeta({
  middleware: ['auth'],
});

const apps = ref<AppResponse[]>([]);
const selectedAppId = ref<string>('');
const selectedPlatform = ref<string>('all');
const devices = ref<DeviceResponse[]>([]);
const totalDevices = ref(0);
const isLoading = ref(false);
const errorMessage = ref('');
const currentPage = ref(0);
const pageSize = 20;

const pageCount = computed(() => Math.max(1, Math.ceil(totalDevices.value / pageSize)));
const rangeStart = computed(() =>
  totalDevices.value === 0 ? 0 : currentPage.value * pageSize + 1
);
const rangeEnd = computed(() =>
  Math.min((currentPage.value + 1) * pageSize, totalDevices.value)
);

// Registration modal state
const isModalOpen = ref(false);
const isSubmitting = ref(false);
const modalError = ref('');
const registerForm = reactive({
  token: '',
  platform: 'android' as DevicePlatform,
});

const { t } = useI18n();

// Platform names are proper nouns and stay the same in Ukrainian; the
// "All Platforms" label is translated.
const platformOptions = computed(() => [
  { label: t('devices.allPlatforms'), value: 'all' },
  { label: t('devices.android'), value: 'android' },
  { label: t('devices.ios'), value: 'ios' },
  { label: t('devices.web'), value: 'web' },
]);

const loadApps = async () => {
  try {
    const list = await fetchApps();
    apps.value = list;
    if (list.length > 0 && list[0] && !selectedAppId.value) {
      selectedAppId.value = list[0].id;
    }
  } catch (err: any) {
    errorMessage.value = err?.data?.error?.message || err?.message || t('apps.loadError');
  }
};

const loadDevices = async () => {
  if (!selectedAppId.value) {
    devices.value = [];
    totalDevices.value = 0;
    return;
  }

  try {
    isLoading.value = true;
    errorMessage.value = '';
    const res = await fetchDevices({
      appId: selectedAppId.value,
      platform: selectedPlatform.value === 'all' ? undefined : selectedPlatform.value,
      limit: pageSize,
      offset: currentPage.value * pageSize,
    });
    devices.value = res.devices;
    totalDevices.value = res.total;
  } catch (err: any) {
    errorMessage.value = err?.data?.error?.message || err?.message || t('devices.loadError');
  } finally {
    isLoading.value = false;
  }
};

watch(selectedAppId, () => {
  currentPage.value = 0;
  loadDevices();
});

watch(selectedPlatform, () => {
  currentPage.value = 0;
  loadDevices();
});

const goToPage = (page: number) => {
  if (page < 0 || page >= pageCount.value || page === currentPage.value) return;
  currentPage.value = page;
  loadDevices();
};

const handleDelete = async (device: DeviceResponse) => {
  if (!confirm(t('devices.confirmDelete', { token: device.maskedToken }))) {
    return;
  }

  try {
    await deleteDevice(device.id);
    // If the last row of a later page was removed, step back so the view is not empty.
    if (devices.value.length <= 1 && currentPage.value > 0) {
      currentPage.value -= 1;
    }
    await loadDevices();
  } catch (err: any) {
    alert(err?.data?.error?.message || err?.message || t('devices.deleted'));
  }
};

const openRegisterModal = () => {
  registerForm.token = '';
  registerForm.platform = 'android';
  modalError.value = '';
  isModalOpen.value = true;
};

const handleRegisterSubmit = async () => {
  if (!selectedAppId.value) return;
  modalError.value = '';
  isSubmitting.value = true;

  try {
    await registerDevice({
      appId: selectedAppId.value,
      token: registerForm.token,
      platform: registerForm.platform,
    });
    // Immediately clear token from memory
    registerForm.token = '';
    isModalOpen.value = false;
    // New tokens sort first (lastSeen desc), so return to the first page.
    currentPage.value = 0;
    await loadDevices();
  } catch (err: any) {
    modalError.value = err?.data?.error?.message || err?.message || t('devices.registerFailed');
  } finally {
    isSubmitting.value = false;
  }
};

onMounted(async () => {
  await loadApps();
  await loadDevices();
});
</script>

<template>
  <div class="space-y-8 max-w-7xl mx-auto">
    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-gray-100 dark:border-gray-800/80">
      <div>
        <h1 class="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">
          {{ t('devices.title') }}
        </h1>
        <p class="text-sm text-gray-500 dark:text-gray-400 mt-1">
          {{ t('devices.subtitle') }}
        </p>
      </div>

      <UButton
        v-if="apps.length > 0"
        icon="i-heroicons-plus"
        color="primary"
        size="md"
        @click="openRegisterModal"
      >
        {{ t('devices.register') }}
      </UButton>
    </div>

    <!-- Error Alert -->
    <div
      v-if="errorMessage"
      class="p-4 rounded-xl bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-400 border border-red-200 dark:border-red-900 text-sm"
    >
      {{ errorMessage }}
    </div>

    <!-- App Filter and Controls -->
    <div v-if="apps.length > 0" class="flex flex-wrap items-center gap-5 bg-gray-50/80 dark:bg-gray-900/60 p-5 rounded-xl border border-gray-200/80 dark:border-gray-800">
      <div class="w-72">
        <label class="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">
          {{ t('devices.selectedApplication') }}
        </label>
        <USelectMenu
          v-model="selectedAppId"
          :items="apps"
          value-key="id"
          label-key="name"
          :placeholder="t('devices.selectAppPlaceholder')"
          data-testid="devices-app-select"
          :search-input="false"
        />
      </div>

      <div class="w-48">
        <label class="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">
          {{ t('devices.platformFilter') }}
        </label>
        <USelectMenu
          v-model="selectedPlatform"
          :items="platformOptions"
          value-key="value"
          label-key="label"
          :search-input="false"
        />
      </div>

      <div class="sm:ml-auto self-end text-xs text-gray-500 dark:text-gray-400 pb-2 font-medium">
        {{ t('devices.totalTokens') }}: <span class="font-bold text-gray-900 dark:text-white font-mono">{{ totalDevices }}</span>
      </div>
    </div>

    <!-- Empty apps state -->
    <div
      v-if="apps.length === 0 && !isLoading"
      class="text-center py-16 px-6 border-2 border-dashed border-gray-200 dark:border-gray-800 rounded-2xl bg-gray-50/50 dark:bg-gray-900/30"
    >
      <div class="w-14 h-14 mx-auto mb-4 rounded-2xl bg-primary-50 dark:bg-primary-950/50 text-primary-500 flex items-center justify-center">
        <UIcon name="i-heroicons-device-phone-mobile" class="w-8 h-8" />
      </div>
      <h3 class="text-lg font-semibold text-gray-900 dark:text-white">
        {{ t('devices.noAppsTitle') }}
      </h3>
      <p class="text-sm text-gray-500 dark:text-gray-400 max-w-sm mx-auto mt-1.5 mb-6">
        {{ t('devices.noAppsHint') }}
      </p>
      <UButton to="/apps" color="primary" size="md">
        {{ t('devices.goToApps') }}
      </UButton>
    </div>

    <!-- Device List Table -->
    <div v-else>
      <DeviceTable
        :devices="devices"
        :loading="isLoading"
        @delete="handleDelete"
      />

      <!-- Pagination -->
      <div
        v-if="totalDevices > pageSize"
        class="flex items-center justify-between mt-4 px-1"
      >
        <p class="text-xs text-gray-500 dark:text-gray-400 font-mono">
          {{ t('devices.showing', { from: rangeStart, to: rangeEnd, total: totalDevices }) }}
        </p>
        <div class="flex items-center gap-2">
          <UButton
            size="xs"
            color="neutral"
            variant="soft"
            icon="i-heroicons-chevron-left"
            :disabled="currentPage === 0 || isLoading"
            @click="goToPage(currentPage - 1)"
          >
            {{ t('devices.prev') }}
          </UButton>
          <span class="text-xs text-gray-500 dark:text-gray-400 font-mono">
            {{ t('devices.page', { current: currentPage + 1, total: pageCount }) }}
          </span>
          <UButton
            size="xs"
            color="neutral"
            variant="soft"
            icon="i-heroicons-chevron-right"
            :disabled="currentPage + 1 >= pageCount || isLoading"
            @click="goToPage(currentPage + 1)"
          >
            {{ t('devices.next') }}
          </UButton>
        </div>
      </div>
    </div>

    <!-- Register Device Modal (Admin) -->
    <UModal
      v-model:open="isModalOpen"
      :title="t('devices.modalTitle')"
    >
      <template #body>
        <form @submit.prevent="handleRegisterSubmit" class="space-y-5">
          <div
            v-if="modalError"
            class="p-3 text-sm text-red-600 bg-red-50 dark:bg-red-950/50 dark:text-red-400 rounded-lg border border-red-200 dark:border-red-900"
          >
            {{ modalError }}
          </div>

          <UFormField :label="t('devices.tokenLabel')" name="token" required>
            <UTextarea
              v-model="registerForm.token"
              :rows="3"
              :placeholder="t('devices.tokenPlaceholder')"
              class="font-mono text-xs"
              required
            />
          </UFormField>

          <UFormField :label="t('devices.platformLabel')" name="platform" required>
            <USelectMenu
              v-model="registerForm.platform"
              :items="['android', 'ios', 'web']"
              :search-input="false"
            />
          </UFormField>
        </form>
      </template>

      <template #footer>
        <div class="flex justify-end gap-2.5 w-full">
          <UButton
            color="neutral"
            variant="ghost"
            :disabled="isSubmitting"
            @click="isModalOpen = false"
          >
            {{ t('common.cancel') }}
          </UButton>
          <UButton
            color="primary"
            :loading="isSubmitting"
            @click="handleRegisterSubmit"
          >
            {{ t('devices.registerToken') }}
          </UButton>
        </div>
      </template>
    </UModal>
  </div>
</template>
