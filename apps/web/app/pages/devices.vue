<script setup lang="ts">
import { ref, reactive, watch, onMounted } from 'vue';
import type { AppResponse, DeviceResponse, DevicePlatform } from '@flare/shared';
import { fetchApps } from '../src/entities/app';
import { fetchDevices, registerDevice, deleteDevice } from '../src/entities/device';
import { DeviceTable } from '../src/widgets';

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

// Registration modal state
const isModalOpen = ref(false);
const isSubmitting = ref(false);
const modalError = ref('');
const registerForm = reactive({
  token: '',
  platform: 'android' as DevicePlatform,
});

const platformOptions = [
  { label: 'All Platforms', value: 'all' },
  { label: 'Android', value: 'android' },
  { label: 'iOS', value: 'ios' },
  { label: 'Web', value: 'web' },
];

const loadApps = async () => {
  try {
    const list = await fetchApps();
    apps.value = list;
    if (list.length > 0 && list[0] && !selectedAppId.value) {
      selectedAppId.value = list[0].id;
    }
  } catch (err: any) {
    errorMessage.value = err?.data?.error?.message || err?.message || 'Failed to load applications';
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
      limit: 50,
      offset: 0,
    });
    devices.value = res.devices;
    totalDevices.value = res.total;
  } catch (err: any) {
    errorMessage.value = err?.data?.error?.message || err?.message || 'Failed to load devices';
  } finally {
    isLoading.value = false;
  }
};

watch(selectedAppId, () => {
  loadDevices();
});

watch(selectedPlatform, () => {
  loadDevices();
});

const handleDelete = async (device: DeviceResponse) => {
  if (!confirm(`Are you sure you want to remove token ${device.maskedToken}?`)) {
    return;
  }

  try {
    await deleteDevice(device.id);
    await loadDevices();
  } catch (err: any) {
    alert(err?.data?.error?.message || err?.message || 'Failed to delete device');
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
    await loadDevices();
  } catch (err: any) {
    modalError.value = err?.data?.error?.message || err?.message || 'Failed to register device';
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
          Device Tokens
        </h1>
        <p class="text-sm text-gray-500 dark:text-gray-400 mt-1">
          Registered device tokens per application. Raw tokens are masked for security.
        </p>
      </div>

      <UButton
        v-if="apps.length > 0"
        icon="i-heroicons-plus"
        color="primary"
        size="md"
        @click="openRegisterModal"
      >
        Register Device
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
          Selected Application
        </label>
        <USelectMenu
          v-model="selectedAppId"
          :options="apps"
          value-attribute="id"
          option-attribute="name"
          placeholder="Select an application"
        />
      </div>

      <div class="w-48">
        <label class="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">
          Platform Filter
        </label>
        <USelectMenu
          v-model="selectedPlatform"
          :options="platformOptions"
          value-attribute="value"
          option-attribute="label"
        />
      </div>

      <div class="sm:ml-auto self-end text-xs text-gray-500 dark:text-gray-400 pb-2 font-medium">
        Total Tokens: <span class="font-bold text-gray-900 dark:text-white font-mono">{{ totalDevices }}</span>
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
        No applications available
      </h3>
      <p class="text-sm text-gray-500 dark:text-gray-400 max-w-sm mx-auto mt-1.5 mb-6">
        You must register at least one Firebase application before managing device tokens.
      </p>
      <UButton to="/apps" color="primary" size="md">
        Go to Applications
      </UButton>
    </div>

    <!-- Device List Table -->
    <div v-else>
      <DeviceTable
        :devices="devices"
        :loading="isLoading"
        @delete="handleDelete"
      />
    </div>

    <!-- Register Device Modal (Admin) -->
    <UModal v-model="isModalOpen">
      <UCard
        :ui="{
          header: { padding: 'px-6 py-4.5' },
          body: { padding: 'p-6' },
        }"
      >
        <template #header>
          <div class="flex items-center justify-between">
            <h3 class="text-base font-semibold text-gray-900 dark:text-white">
              Register Test Device Token
            </h3>
            <UButton
              color="gray"
              variant="ghost"
              icon="i-heroicons-x-mark-20-solid"
              class="-my-1"
              @click="isModalOpen = false"
            />
          </div>
        </template>

        <form @submit.prevent="handleRegisterSubmit" class="space-y-5">
          <div
            v-if="modalError"
            class="p-3 text-sm text-red-600 bg-red-50 dark:bg-red-950/50 dark:text-red-400 rounded-lg border border-red-200 dark:border-red-900"
          >
            {{ modalError }}
          </div>

          <UFormGroup label="FCM Registration Token" name="token" required>
            <UTextarea
              v-model="registerForm.token"
              :rows="3"
              placeholder="Paste FCM registration token (min 10 characters)"
              class="font-mono text-xs"
              required
            />
          </UFormGroup>

          <UFormGroup label="Device Platform" name="platform" required>
            <USelectMenu
              v-model="registerForm.platform"
              :options="['android', 'ios', 'web']"
            />
          </UFormGroup>

          <div class="flex justify-end gap-2.5 pt-4 border-t border-gray-100 dark:border-gray-800">
            <UButton
              color="gray"
              variant="ghost"
              :disabled="isSubmitting"
              @click="isModalOpen = false"
            >
              Cancel
            </UButton>
            <UButton
              type="submit"
              color="primary"
              :loading="isSubmitting"
            >
              Register Token
            </UButton>
          </div>
        </form>
      </UCard>
    </UModal>
  </div>
</template>
