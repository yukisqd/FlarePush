import { ref } from 'vue';
import type { ImagePublic } from '@flare/shared';
import { expiresInHoursToIso } from '../../entities/image';
import { deleteImage, syncImages, updateImage } from '../../entities/image';

/**
 * Per-row mutations for the image manager. Each returns the updated row so the
 * caller can splice it into its own list instead of re-fetching the page, and
 * returns null on failure so a failed action never leaves the UI claiming it
 * succeeded.
 */
export function useImageActions() {
  const pendingIds = ref<Set<string>>(new Set());
  const errorMessage = ref('');

  const track = async <T,>(id: string, run: () => Promise<T>): Promise<T | null> => {
    pendingIds.value = new Set(pendingIds.value).add(id);
    errorMessage.value = '';
    try {
      return await run();
    } catch (err: any) {
      errorMessage.value = err?.data?.error?.message || err?.message || 'Action failed';
      return null;
    } finally {
      const next = new Set(pendingIds.value);
      next.delete(id);
      pendingIds.value = next;
    }
  };

  return {
    pendingIds,
    errorMessage,
    /** null clears the deadline. `number` arms a new one. */
    setExpiry: (id: string, expiresInHours: number | null) =>
      track(id, async () =>
        updateImage(id, { expiresAt: expiresInHours === null ? null : expiresInHoursToIso(expiresInHours) }),
      ),
    togglePin: (image: ImagePublic) =>
      track(image.id, async () => updateImage(image.id, { pinned: !image.pinned })),
    remove: (image: ImagePublic) => track(image.id, async () => {
      await deleteImage(image.id);
      return true;
    }),
    sync: async () => {
      errorMessage.value = '';
      try {
        return await syncImages();
      } catch (err: any) {
        errorMessage.value = err?.data?.error?.message || err?.message || 'Sync failed';
        return null;
      }
    },
  };
}
