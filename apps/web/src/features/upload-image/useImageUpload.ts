import { ref } from 'vue';
import { IMAGE_MAX_BYTES, IMAGE_MIME } from '@flare/shared';
import { uploadImage } from './api';

export function useImageUpload() {
  const isUploading = ref(false);
  const uploadError = ref('');
  const expiryWarning = ref('');

  const clearUploadError = () => {
    uploadError.value = '';
  };

  const clearExpiryWarning = () => {
    expiryWarning.value = '';
  };

  const uploadFile = async (
    file: File | null | undefined,
    options: { expiresInHours?: number } = {},
  ): Promise<string | null> => {
    uploadError.value = '';
    expiryWarning.value = '';
    if (!file) return null;

    if (!(IMAGE_MIME as readonly string[]).includes(file.type)) {
      uploadError.value = `Unsupported image type. Allowed: ${IMAGE_MIME.join(', ')}`;
      return null;
    }
    if (file.size > IMAGE_MAX_BYTES) {
      uploadError.value = `Image exceeds the ${IMAGE_MAX_BYTES} byte size limit`;
      return null;
    }

    isUploading.value = true;
    try {
      const res = await uploadImage(file, options);
      return res.url;
    } catch (err: any) {
      uploadError.value =
        err?.data?.error?.message || err?.message || 'Image upload failed';
      return null;
    } finally {
      isUploading.value = false;
    }
  };

  return {
    isUploading,
    uploadError,
    expiryWarning,
    clearUploadError,
    clearExpiryWarning,
    uploadFile,
  };
}
