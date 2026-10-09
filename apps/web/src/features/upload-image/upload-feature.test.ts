import { describe, expect, it } from 'bun:test';
import { useImageUpload } from './useImageUpload';

describe('Image feature tests (Important 6)', () => {
  it('initializes upload state and provides clear helpers', () => {
    const uploader = useImageUpload();
    expect(uploader.isUploading.value).toBe(false);
    expect(uploader.uploadError.value).toBe('');
    expect(uploader.expiryWarning.value).toBe('');
    uploader.clearUploadError();
    uploader.clearExpiryWarning();
    expect(uploader.uploadError.value).toBe('');
  });
});
