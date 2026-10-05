import { describe, expect, it, mock } from 'bun:test';
import { IMAGE_MAX_BYTES } from '@flare/shared';
import {
  UploadFailedError,
  UploadService,
  UploadValidationError,
  type StorageWriter,
  type UploadConfig,
} from './upload.service';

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
