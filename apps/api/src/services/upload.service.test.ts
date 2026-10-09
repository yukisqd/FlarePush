import { describe, expect, it, mock } from 'bun:test';
import { IMAGE_MAX_BYTES } from '@flare/shared';
import {
  UploadFailedError,
  UploadService,
  UploadValidationError,
  type StorageWriter,
  type UploadConfig,
} from './upload.service';
import type { ImageService } from './image.service';
import type { ImageEntity } from '../repositories/image.repository';

const testConfig: UploadConfig = {
  endpoint: 'https://s3.example.com',
  bucket: 'flarepush-test',
  accessKeyId: 'test-key',
  secretAccessKey: 'test-secret',
  region: 'us-east-1',
};

function makeWriter() {
  const calls: Array<{ key: string; size: number; contentType: string }> = [];
  const writer: StorageWriter = {
    putObject: mock(async (key: string, bytes: Uint8Array, contentType: string) => {
      calls.push({ key, size: bytes.byteLength, contentType });
    }),
    deleteObject: mock(async (_key: string) => {}),
  };
  return { writer, calls };
}

describe('UploadService (Unit)', () => {
  it('rejects unsupported mime types before touching S3', async () => {
    const { writer, calls } = makeWriter();
    const service = new UploadService(writer, testConfig);

    await expect(
      service.uploadImage({
        bytes: new Uint8Array([1, 2, 3]),
        contentType: 'application/x-msdownload',
        size: 3,
      })
    ).rejects.toBeInstanceOf(UploadValidationError);
    expect(calls.length).toBe(0);
  });

  it('rejects empty/unknown content types before touching S3', async () => {
    const { writer, calls } = makeWriter();
    const service = new UploadService(writer, testConfig);

    await expect(
      service.uploadImage({
        bytes: new Uint8Array([1, 2, 3]),
        contentType: '',
        size: 3,
      })
    ).rejects.toBeInstanceOf(UploadValidationError);
    expect(calls.length).toBe(0);
  });

  it('rejects oversized images before touching S3', async () => {
    const { writer, calls } = makeWriter();
    const service = new UploadService(writer, testConfig);

    await expect(
      service.uploadImage({
        bytes: new Uint8Array(0),
        contentType: 'image/png',
        size: IMAGE_MAX_BYTES + 1,
      })
    ).rejects.toBeInstanceOf(UploadValidationError);
    expect(calls.length).toBe(0);
  });

  it('uploads valid png with random notifications/ key and returns public URL', async () => {
    const { writer, calls } = makeWriter();
    const service = new UploadService(writer, testConfig);
    const bytes = new Uint8Array([137, 80, 78, 71]);

    const result = await service.uploadImage({
      bytes,
      contentType: 'image/png',
      size: bytes.byteLength,
    });

    expect(calls.length).toBe(1);
    expect(calls[0].key).toMatch(/^notifications\/[0-9a-f-]{36}\.png$/);
    expect(calls[0].contentType).toBe('image/png');
    expect(result.url).toBe(
      `https://s3.example.com/flarepush-test/${calls[0].key}`
    );
  });

  it('fails fast with UPLOAD_FAILED when S3 env is missing and leaks no secrets', async () => {
    const { writer, calls } = makeWriter();
    const saved = {
      endpoint: process.env.S3_ENDPOINT,
      bucket: process.env.S3_BUCKET,
      accessKey: process.env.S3_ACCESS_KEY,
      secret: process.env.S3_SECRET_KEY,
    };
    delete process.env.S3_ENDPOINT;
    delete process.env.S3_BUCKET;
    delete process.env.S3_ACCESS_KEY;
    delete process.env.S3_SECRET_KEY;
    try {
      const service = new UploadService(writer);
      const err = await service
        .uploadImage({
          bytes: new Uint8Array([1]),
          contentType: 'image/webp',
          size: 1,
        })
        .then(
          () => null,
          (e: unknown) => e
        );
      expect(err).toBeInstanceOf(UploadFailedError);
      expect(calls.length).toBe(0);
      expect(String((err as Error).message)).not.toContain('minioadmin');
    } finally {
      if (saved.endpoint !== undefined) process.env.S3_ENDPOINT = saved.endpoint;
      if (saved.bucket !== undefined) process.env.S3_BUCKET = saved.bucket;
      if (saved.accessKey !== undefined) process.env.S3_ACCESS_KEY = saved.accessKey;
      if (saved.secret !== undefined) process.env.S3_SECRET_KEY = saved.secret;
    }
  });

  it('maps storage outages to UPLOAD_FAILED without leaking internals', async () => {
    const failing: StorageWriter = {
      putObject: mock(async () => {
        throw new Error('socket hang up to internal-host:9000');
      }),
      deleteObject: mock(async () => {}),
    };
    const service = new UploadService(failing, testConfig);

    const err = await service
      .uploadImage({
        bytes: new Uint8Array([1]),
        contentType: 'image/jpeg',
        size: 1,
      })
      .then(
        () => null,
        (e: unknown) => e
      );
    expect(err).toBeInstanceOf(UploadFailedError);
    expect(String((err as Error).message)).not.toContain('internal-host');
  });
});

describe('UploadService with an images row', () => {
  function makeRecordingWriter() {
    const deleted: string[] = [];
    const writer: StorageWriter = {
      putObject: mock(async () => {}),
      deleteObject: mock(async (key: string) => { deleted.push(key); }),
    };
    return { writer, deleted };
  }

  const createdRow = (over: Record<string, unknown> = {}): ImageEntity => ({
    id: '55555555-5555-4555-8555-555555555555',
    key: '', url: '', contentType: 'image/png', sizeBytes: 4,
    expiresAt: null as Date | null, pinned: false,
    createdAt: new Date(), updatedAt: new Date(), ...over,
  });

  it('returns the created row alongside the url', async () => {
    const { writer } = makeRecordingWriter();
    const recordUploadMock = mock(async (input: Parameters<ImageService['recordUpload']>[0]) => createdRow(input));
    const images = { recordUpload: recordUploadMock } as unknown as ImageService;
    const service = new UploadService(writer, testConfig, () => images);

    const res = await service.uploadImage({ bytes: new Uint8Array([1]), contentType: 'image/png', size: 1 });
    expect(res.image.id).toBe('55555555-5555-4555-8555-555555555555');
    expect(res.url).toStartWith('https://s3.example.com/flarepush-test/notifications/');
  });

  it('forwards expiresInHours as an absolute deadline', async () => {
    const { writer } = makeRecordingWriter();
    const recordUploadMock = mock(async (input: Parameters<ImageService['recordUpload']>[0]) => createdRow(input));
    const images = { recordUpload: recordUploadMock } as unknown as ImageService;
    const service = new UploadService(writer, testConfig, () => images);

    const before = Date.now();
    await service.uploadImage({ bytes: new Uint8Array([1]), contentType: 'image/png', size: 1 }, { expiresInHours: 6 });

    expect(recordUploadMock).toHaveBeenCalledTimes(1);
    const callInput = recordUploadMock.mock.calls[0][0];
    expect(callInput.expiresAt).toBeInstanceOf(Date);
    const expiresAtDate = callInput.expiresAt as Date;
    expect(expiresAtDate.getTime()).toBeGreaterThanOrEqual(before + 6 * 3_600_000 - 1000);
    expect(expiresAtDate.getTime()).toBeLessThanOrEqual(Date.now() + 6 * 3_600_000);
  });

  it('passes expiresAt null when no interval is chosen, so the image is kept forever', async () => {
    const { writer } = makeRecordingWriter();
    const recordUploadMock = mock(async (input: Parameters<ImageService['recordUpload']>[0]) => createdRow(input));
    const images = { recordUpload: recordUploadMock } as unknown as ImageService;
    const service = new UploadService(writer, testConfig, () => images);

    await service.uploadImage({ bytes: new Uint8Array([1]), contentType: 'image/png', size: 1 });
    expect(recordUploadMock).toHaveBeenCalledTimes(1);
    const callInput = recordUploadMock.mock.calls[0][0];
    expect(callInput.expiresAt).toBeNull();
  });

  it('deletes the object and throws UPLOAD_FAILED when the row insert fails', async () => {
    // An orphaned object is invisible until someone runs Sync, which is a worse
    // failure than a failed upload the operator can see and retry.
    const deleted: string[] = [];
    const putKeys: string[] = [];
    const writer: StorageWriter = {
      putObject: mock(async (key: string) => { putKeys.push(key); }),
      deleteObject: mock(async (key: string) => { deleted.push(key); }),
    };
    const images = { recordUpload: mock(async () => { throw new Error('unique violation'); }) } as unknown as ImageService;
    const service = new UploadService(writer, testConfig, () => images);

    await expect(
      service.uploadImage({ bytes: new Uint8Array([1]), contentType: 'image/png', size: 1 }),
    ).rejects.toBeInstanceOf(UploadFailedError);
    expect(deleted).toEqual(putKeys);
    expect(deleted).toHaveLength(1);
    expect(deleted[0]).toMatch(/^notifications\/[0-9a-f-]{36}\.png$/);
  });

  it('still validates mime and size before touching S3 or the database', async () => {
    const putObjectMock = mock(async () => {});
    const writer: StorageWriter = {
      putObject: putObjectMock,
      deleteObject: mock(async () => {}),
    };
    const recordUploadMock = mock(async (input: Parameters<ImageService['recordUpload']>[0]) => createdRow(input));
    const images = { recordUpload: recordUploadMock } as unknown as ImageService;
    const service = new UploadService(writer, testConfig, () => images);

    await expect(
      service.uploadImage({ bytes: new Uint8Array([1]), contentType: 'image/gif', size: 1 }, { expiresInHours: 24 }),
    ).rejects.toBeInstanceOf(UploadValidationError);

    expect(putObjectMock).not.toHaveBeenCalled();
    expect(recordUploadMock).not.toHaveBeenCalled();
  });
});
