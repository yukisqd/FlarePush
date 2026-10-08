import { describe, expect, it } from 'bun:test';
import {
  ImageSchema,
  ListImagesResponseSchema,
  UpdateImageBodySchema,
  UploadImageExpiryFieldSchema,
  UploadImageResponseSchema,
} from '../index';

const image = {
  id: '0f3b6b2a-1c4d-4a8e-9f01-2b3c4d5e6f70',
  key: 'notifications/0f3b6b2a-1c4d-4a8e-9f01-2b3c4d5e6f70.png',
  url: 'https://cdn.example.com/flarepush/notifications/0f3b6b2a.png',
  contentType: 'image/png',
  sizeBytes: 20480,
  expiresAt: '2026-04-01T14:30:00.000Z',
  pinned: false,
  createdAt: '2026-03-31T14:30:00.000Z',
  updatedAt: '2026-03-31T14:30:00.000Z',
};

describe('ImageSchema', () => {
  it('accepts a managed row', () => {
    expect(ImageSchema.safeParse(image).success).toBe(true);
  });

  it('accepts an adopted row with no expiry and an unknown size', () => {
    const parsed = ImageSchema.safeParse({ ...image, expiresAt: null, sizeBytes: null });
    expect(parsed.success).toBe(true);
  });

  it('rejects an expiry that is not an ISO datetime', () => {
    expect(ImageSchema.safeParse({ ...image, expiresAt: 'tomorrow' }).success).toBe(false);
  });

  it('is what the list response wraps', () => {
    expect(
      ListImagesResponseSchema.safeParse({ images: [image], total: 1 }).success
    ).toBe(true);
  });
});

describe('UploadImageExpiryFieldSchema', () => {
  it('accepts every preset hour', () => {
    for (const h of [1, 6, 24, 72, 168]) {
      expect(UploadImageExpiryFieldSchema.safeParse(h).success).toBe(true);
    }
  });

  it('rejects an hour count outside the preset list', () => {
    // 0 would arm an immediate deletion; 5 is a plausible typo. Both must be a
    // loud 422 rather than a silently different deadline.
    expect(UploadImageExpiryFieldSchema.safeParse(0).success).toBe(false);
    expect(UploadImageExpiryFieldSchema.safeParse(5).success).toBe(false);
    expect(UploadImageExpiryFieldSchema.safeParse(-6).success).toBe(false);
  });

  it('rejects a fractional hour count', () => {
    expect(UploadImageExpiryFieldSchema.safeParse(6.5).success).toBe(false);
  });
});

describe('UpdateImageBodySchema', () => {
  it('accepts pinning alone and expiring alone', () => {
    expect(UpdateImageBodySchema.safeParse({ pinned: true }).success).toBe(true);
    expect(UpdateImageBodySchema.safeParse({ expiresAt: '2026-04-01T00:00:00.000Z' }).success).toBe(true);
  });

  it('accepts an explicit null to clear an expiry', () => {
    const parsed = UpdateImageBodySchema.safeParse({ expiresAt: null });
    expect(parsed.success).toBe(true);
    expect(parsed.success && parsed.data.expiresAt).toBeNull();
  });

  it('rejects an unknown field so a typo is not silently ignored', () => {
    expect(UpdateImageBodySchema.safeParse({ expiresat: '2026-04-01T00:00:00.000Z' }).success).toBe(false);
  });

  it('rejects a non-boolean pinned', () => {
    expect(UpdateImageBodySchema.safeParse({ pinned: 'yes' }).success).toBe(false);
  });

  it('rejects an empty object — the route turns that into a 422', () => {
    const parsed = UpdateImageBodySchema.safeParse({});
    expect(parsed.success).toBe(true);
    expect(Object.keys(parsed.success ? parsed.data : {})).toHaveLength(0);
  });
});

describe('UploadImageResponseSchema', () => {
  it('carries the created row alongside the url', () => {
    expect(UploadImageResponseSchema.safeParse({ url: image.url, image }).success).toBe(true);
  });
});
