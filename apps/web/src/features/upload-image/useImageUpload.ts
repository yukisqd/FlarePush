import { ref } from 'vue';
import { IMAGE_MAX_BYTES, IMAGE_MIME } from '@flare/shared';
import { uploadImage } from './api';

export function useImageUpload() {
  const isUploading = ref(false);
  const uploadError = ref('');

  const clearUploadError = () => {
    uploadError.value = '';
  };

  /**
   * Client-side pre-check (mirrors shared constants) + upload.
   * Returns the public image URL on success, null on failure (see uploadError).
   */
  const uploadFile = async (file: File | null | undefined): Promise<string | null> => {
    uploadError.value = '';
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
      const res = await uploadImage(file);
      return res.url;
    } catch (err: any) {
      uploadError.value =
        err?.data?.error?.message || err?.message || 'Image upload failed';
      return null;
    } finally {
      isUploading.value = false;
    }
  };

  return { isUploading, uploadError, uploadFile, clearUploadError };
}
